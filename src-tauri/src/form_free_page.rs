//! Negative discovery only. Never authorizes native form traversal or mutation.
use super::*;

const MAX_PROBE_INPUT:usize=8*1024*1024;
const MAX_TREE_NODES:usize=100_000;

fn type_name<'a>(doc:&'a Document,dict:&'a Dictionary)->Option<&'a [u8]> {
    doc.dereference(dict.get(b"Type").ok()?).ok()?.1.as_name().ok()
}

/// Prove the raw selected-page mapping without relying on repair heuristics or
/// lopdf's iterator (which can omit indirect /Type names).
pub(crate) fn canonical_pages(doc:&Document,count:usize)->Option<Vec<ObjectId>> {
    if count==0 || count>MAX_TREE_NODES || doc.objects.len()>MAX_TREE_NODES {return None;}
    let catalog_id=doc.trailer.get(b"Root").ok()?.as_reference().ok()?;
    let catalog=doc.objects.get(&catalog_id)?.as_dict().ok()?;
    if type_name(doc,catalog)!=Some(b"Catalog".as_slice()) {return None;}
    let root=catalog.get(b"Pages").ok()?.as_reference().ok()?;
    fn visit(doc:&Document,id:ObjectId,parent:Option<ObjectId>,depth:usize,seen:&mut HashSet<ObjectId>,leaves:&mut Vec<ObjectId>,limit:usize)->Option<usize> {
        if depth>64 || seen.len()>=MAX_TREE_NODES || !seen.insert(id) {return None;}
        // Page-tree reference aliases are uncertain, rather than additional nodes.
        let dict=doc.objects.get(&id)?.as_dict().ok()?;
        match parent {
            Some(parent)=>if dict.get(b"Parent").ok()?.as_reference().ok()?!=parent {return None;},
            None=>if dict.has(b"Parent") {return None;},
        }
        match type_name(doc,dict)? {
            b"Page"=>{
                if dict.has(b"Kids") || dict.has(b"Count") || leaves.len()>=limit {return None;}
                leaves.push(id);Some(1)
            }
            b"Pages"=>{
                let kids=doc.dereference(dict.get(b"Kids").ok()?).ok()?.1.as_array().ok()?;
                if kids.len()>MAX_TREE_NODES {return None;}
                let expected=usize::try_from(dict.get(b"Count").ok()?.as_i64().ok()?).ok()?;
                let mut found=0usize;
                for kid in kids {
                    found=found.checked_add(visit(doc,kid.as_reference().ok()?,Some(id),depth+1,seen,leaves,limit)?)?;
                    if found>limit {return None;}
                }
                (found==expected).then_some(found)
            }
            _=>None,
        }
    }
    let mut seen=HashSet::new();let mut leaves=Vec::new();
    if visit(doc,root,None,0,&mut seen,&mut leaves,count)?!=count {return None;}
    // Damaged/detached page dictionaries could be repaired differently by the
    // renderer. Such documents keep the full pre-existing discovery path.
    for (id,object) in &doc.objects {
        let dict=match object {Object::Dictionary(dict)=>dict,Object::Stream(stream)=>&stream.dict,_=>continue};
        if dict.has(b"Type") {
            let name=type_name(doc,dict)?;
            if matches!(name,b"Page"|b"Pages") && !seen.contains(id) {return None;}
        }
    }
    Some(leaves)
}

fn canonical_page(doc:&Document,index:usize,count:usize)->Option<ObjectId> {
    if index>=count {return None;}
    canonical_pages(doc,count)?.get(index).copied()
}

pub(crate) fn proves_form_free_page(bytes:&[u8],page_index:usize,native_count:usize)->EngineResult<bool> {
    if bytes.len()>MAX_PROBE_INPUT {return Ok(false);}
    let doc=crate::request_parse::read(bytes,crate::request_parse::Policy::Compatible16)
        .map_err(|_|refused("document cannot be safely inspected"))?;
    let Some(page)=canonical_page(&doc,page_index,native_count) else {return Ok(false);};
    let mut guard=Guard{doc:&doc,bytes:0,operations:0,visits:0,active:HashSet::new(),copies:CopyBudget::default()};
    let _resources=guard.page_resources(page)?;
    let mut data=Vec::new();
    if let Ok(contents)=doc.get_dictionary(page).map_err(|_|refused("invalid page"))?.get(b"Contents") {
        guard.page_content(contents,&mut data,0)?;
    }
    // Strict grammar, inline-image refusal and all existing local work budgets.
    // Any invocation, including missing/image resources, takes the full path.
    Ok(!guard.operations(data)?.operations.iter().any(|op|op.operator=="Do"))
}

#[cfg(test)]
mod tests {
    use super::*;
    use lopdf::dictionary;
    fn fixture()->Document {
        let mut doc=Document::with_version("1.7");let pages=doc.new_object_id();
        let stream=doc.add_object(Stream::new(dictionary!{},b"q Q".to_vec()));
        let mut kids=vec![];
        for _ in 0..2 {kids.push(Object::Reference(doc.add_object(dictionary!{"Type"=>"Page","Parent"=>pages,"MediaBox"=>vec![0.into(),0.into(),100.into(),100.into()],"Contents"=>stream})));}
        doc.objects.insert(pages,dictionary!{"Type"=>"Pages","Count"=>2,"Kids"=>kids,"Resources"=>dictionary!{}}.into());
        let root=doc.add_object(dictionary!{"Type"=>"Catalog","Pages"=>pages});doc.trailer.set("Root",root);doc
    }
    fn check(doc:&mut Document,index:usize,count:usize)->bool {
        let mut bytes=vec![];doc.save_to(&mut bytes).unwrap();proves_form_free_page(&bytes,index,count).unwrap_or(false)
    }
    #[test]
    fn empty_form_probe_accepts_canonical_indirect_types_and_inherited_resources() {
        let mut doc=fixture();assert!(check(&mut doc,0,2));
        let page=*doc.get_pages().values().next().unwrap();
        let name=doc.add_object(Object::Name(b"Page".to_vec()));doc.get_dictionary_mut(page).unwrap().set("Type",name);
        assert!(check(&mut doc,0,2));assert!(check(&mut doc,1,2));
        assert!(!check(&mut doc,0,1));assert!(!check(&mut doc,usize::MAX,2));
    }
    #[test]
    fn empty_form_probe_declines_ambiguous_or_damaged_page_trees() {
        for damage in ["count","parent","duplicate","detached","alias","cycle"] {
            let mut doc=fixture();let order=doc.get_pages();let page=order[&1];
            let pages=doc.get_dictionary(page).unwrap().get(b"Parent").unwrap().as_reference().unwrap();
            match damage {
                "count"=>doc.get_dictionary_mut(pages).unwrap().set("Count",3),
                "parent"=>doc.get_dictionary_mut(page).unwrap().set("Parent",page),
                "duplicate"=>doc.get_dictionary_mut(pages).unwrap().set("Kids",vec![Object::Reference(page),Object::Reference(page)]),
                "detached"=>{doc.add_object(doc.get_dictionary(page).unwrap().clone());},
                "alias"=>{let alias=doc.add_object(Object::Reference(page));doc.get_dictionary_mut(pages).unwrap().set("Kids",vec![Object::Reference(alias),Object::Reference(order[&2])]);},
                "cycle"=>doc.get_dictionary_mut(pages).unwrap().set("Kids",vec![Object::Reference(pages)]),
                _=>unreachable!(),
            }
            assert!(!check(&mut doc,0,2),"{damage}");
        }
    }
    #[test]
    fn empty_form_probe_declines_invocations_inline_images_and_invalid_content() {
        for content in [b"/Missing Do".as_slice(),b"BI /W 1 /H 1 /BPC 8 /CS /RGB ID x EI",b"q (unterminated"] {
            let mut doc=fixture();let page=doc.get_pages()[&1];let stream=doc.add_object(Stream::new(dictionary!{},content.to_vec()));
            doc.get_dictionary_mut(page).unwrap().set("Contents",stream);assert!(!check(&mut doc,0,2));
            assert!(check(&mut doc,1,2),"Only the selected content is inspected");
        }
        assert!(!proves_form_free_page(&vec![0;MAX_PROBE_INPUT+1],0,1).unwrap());
    }
    #[test]
    fn empty_form_probe_does_not_follow_unrelated_cyclic_form_programs() {
        let mut doc=fixture();let pages=doc.get_pages();let form=doc.new_object_id();
        let resources=dictionary!{"XObject"=>dictionary!{"F"=>form}};
        doc.objects.insert(form,Stream::new(dictionary!{"Subtype"=>"Form","BBox"=>vec![0.into(),0.into(),10.into(),10.into()],"Resources"=>resources.clone()},b"/F Do".to_vec()).into());
        let content=doc.add_object(Stream::new(dictionary!{},b"/F Do".to_vec()));
        let page=doc.get_dictionary_mut(pages[&2]).unwrap();page.set("Resources",resources);page.set("Contents",content);
        assert!(check(&mut doc,0,2));assert!(!check(&mut doc,1,2));
        let mut bytes=vec![];doc.save_to(&mut bytes).unwrap();assert!(super::super::preflight(&bytes).unwrap_err().to_string().contains("cyclic form"));
    }
    #[test]
    fn empty_form_probe_keeps_selected_operation_budget() {
        let mut doc=fixture();let page=doc.get_pages()[&2];
        let content=doc.add_object(Stream::new(dictionary!{},b"q\n".repeat(MAX_OPERATIONS+1)));
        doc.get_dictionary_mut(page).unwrap().set("Contents",content);
        assert!(check(&mut doc,0,2));
        assert!(!check(&mut doc,1,2),"A no-invocation page still has a bounded parser");
    }
}
