//! Bounded read-only source Link annotation inspection for the reader.

use super::{dict,optional,resolve,Budget,Import,PdfValue};
use crate::{EngineError,EngineResult};
use lopdf::{Dictionary,Document,Object};
use serde::Serialize;
use std::collections::HashMap;

const MAX_RESPONSE:usize=256*1024;
#[derive(Debug,Serialize)]
#[serde(rename_all="camelCase")]
pub(crate) struct RawPageLinks {
    pub links:Vec<RawLink>,
    pub unsupported_count:usize,
    pub hidden_count:usize,
}
#[derive(Debug,Serialize)]
#[serde(rename_all="camelCase")]
pub(crate) struct RawLink {
    pub annotation_index:usize,
    /// PDF user-space rectangle, normalized left/bottom/right/top.
    pub bounds:[f32;4],
    /// Convex cyclic quadrilaterals, without a repeated closing point.
    pub quadrilaterals:Vec<[f32;8]>,
    pub destination:PdfValue,
}
fn bad(message:&str)->EngineError {EngineError::InvalidRequest(format!("PDF reader links: {message}"))}
fn number(doc:&Document,v:&Object)->EngineResult<f32> {
    let value=resolve(doc,v)?.as_float().map_err(|_|bad("invalid coordinate"))?;
    if !value.is_finite()||value.abs()>1_000_000_000. {return Err(bad("coordinate exceeds limits"));}
    Ok(value)
}
fn flags(doc:&Document,a:&Dictionary)->EngineResult<i64> {
    let value=optional(doc,a,b"F")?.map(|v|resolve(doc,v)?.as_i64().map_err(|_|bad("invalid annotation flags"))).transpose()?.unwrap_or(0);
    if !(0..=u32::MAX as i64).contains(&value){return Err(bad("invalid annotation flags"));}Ok(value)
}
fn rectangle(doc:&Document,a:&Dictionary)->EngineResult<[f32;4]> {
    let a=resolve(doc,a.get(b"Rect").map_err(|_|bad("missing rectangle"))?)?.as_array().map_err(|_|bad("invalid rectangle"))?;
    if a.len()!=4{return Err(bad("invalid rectangle"));}
    let values=a.iter().map(|v|number(doc,v)).collect::<EngineResult<Vec<_>>>()?;
    let r=[values[0].min(values[2]),values[1].min(values[3]),values[0].max(values[2]),values[1].max(values[3])];
    if r[0]>=r[2]||r[1]>=r[3]{return Err(bad("empty rectangle"));}Ok(r)
}
fn quadrilaterals(doc:&Document,a:&Dictionary,r:[f32;4])->EngineResult<Vec<[f32;8]>> {
    let Some(v)=optional(doc,a,b"QuadPoints")? else{return Ok(vec![]);};
    let values=resolve(doc,v)?.as_array().map_err(|_|bad("invalid link quadrilaterals"))?;
    if values.is_empty()||values.len()%8!=0||values.len()>32*8{return Err(bad("invalid link quadrilateral count"));}
    let mut result=Vec::new();
    for values in values.chunks_exact(8){
        let mut points=Vec::with_capacity(4);
        for pair in values.chunks_exact(2){
            let p=(number(doc,&pair[0])? as f64,number(doc,&pair[1])? as f64);
            if p.0<(r[0] as f64)||p.0>(r[2] as f64)||p.1<(r[1] as f64)||p.1>(r[3] as f64){return Err(bad("link quadrilateral exceeds its rectangle"));}
            points.push(p);
        }
        let center=(points.iter().map(|p|p.0).sum::<f64>()/4.,points.iter().map(|p|p.1).sum::<f64>()/4.);
        points.sort_by(|a,b|(a.1-center.1).atan2(a.0-center.0).total_cmp(&(b.1-center.1).atan2(b.0-center.0)));
        let mut sign=0.;
        for i in 0..4{
            let (a,b,c)=(points[i],points[(i+1)%4],points[(i+2)%4]);
            let cross=(b.0-a.0)*(c.1-b.1)-(b.1-a.1)*(c.0-b.0);
            if cross.abs()<=0.000001||sign!=0.&&cross.signum()!=sign{return Err(bad("degenerate link quadrilateral"));}sign=cross.signum();
        }
        let mut quad=[0.;8];for (pair,p)in quad.chunks_exact_mut(2).zip(points){pair[0]=p.0 as f32;pair[1]=p.1 as f32;}result.push(quad);
    }
    Ok(result)
}
fn local_destination<'a>(doc:&'a Document,mut value:&'a Object,import:&Import<'a>,lookup_budget:&mut Budget)->EngineResult<&'a Object> {
    // Validate the fixed destination grammar before the general bookmark-value
    // importer can walk or allocate an arbitrary malformed operand graph.
    for _ in 0..32 {
        value=resolve(doc,value)?;
        match value {
            Object::Name(name)=>{
                lookup_budget.take(name.len(),0)?;
                value=import.legacy_named.get(name).copied().ok_or_else(||bad("unresolved destination name"))?;
            }
            Object::String(name,_)=>{
                lookup_budget.take(name.len(),0)?;
                value=import.string_named.get(name).copied().ok_or_else(||bad("unresolved destination name"))?;
            }
            Object::Dictionary(d)=>value=d.get(b"D").map_err(|_|bad("missing named destination"))?,
            Object::Array(a)=>{
                if !(2..=6).contains(&a.len()){return Err(bad("invalid destination length"));}
                let mode=resolve(doc,&a[1])?.as_name().map_err(|_|bad("invalid destination view"))?;
                let count=match mode{b"Fit"|b"FitB"=>2,b"FitH"|b"FitBH"|b"FitV"|b"FitBV"=>3,b"XYZ"=>5,b"FitR"=>6,_=>return Err(bad("unsupported destination view"))};
                if a.len()!=count{return Err(bad("invalid destination arity"));}
                for arg in &a[2..]{
                    if !matches!(resolve(doc,arg)?,Object::Null|Object::Integer(_)|Object::Real(_)){return Err(bad("invalid destination scalar"));}
                }
                return Ok(value);
            }
            _=>return Err(bad("invalid local destination")),
        }
    }
    Err(bad("destination name chain exceeds limits"))
}
fn destination<'a>(doc:&'a Document,a:&'a Dictionary,import:&mut Import<'a>,lookup_budget:&mut Budget)->EngineResult<PdfValue> {
    if optional(doc,a,b"AA")?.is_some(){return Err(bad("additional actions are unsupported"));}
    let direct=optional(doc,a,b"Dest")?;let action=optional(doc,a,b"A")?;
    let value=match (direct,action){
        (Some(v),None)=>v,
        (None,Some(v))=>{
            let action=dict(doc,v)?;
            if optional(doc,action,b"Next")?.is_some(){return Err(bad("chained actions are unsupported"));}
            let s=resolve(doc,action.get(b"S").map_err(|_|bad("missing action type"))?)?;
            if !s.as_name().is_ok_and(|s|s==b"GoTo"){return Err(bad("external or unsupported action"));}
            action.get(b"D").map_err(|_|bad("missing destination"))?
        }
        _=>return Err(bad("missing or conflicting destination")),
    };
    let value=local_destination(doc,value,import,lookup_budget)?;
    // Namespace inspection has its own bounded lifetime. Every now-validated
    // destination has at most six scalar values and a fresh transient budget;
    // a failed neighbor or full namespace cannot poison later valid links.
    let namespace_budget=std::mem::take(&mut import.budget);
    let imported=import.destination(value,0);
    import.budget=namespace_budget;
    let value=imported?;
    let PdfValue::Array(values)=&value else{return Err(bad("invalid destination"));};
    let Some(PdfValue::Name(mode))=values.get(1) else{return Err(bad("missing view"));};
    for v in &values[2..]{
        let n=match v{PdfValue::Null=>continue,PdfValue::Integer(v)=>*v as f64,PdfValue::Real(v)=>*v as f64,_=>return Err(bad("invalid destination coordinate"))};
        if !n.is_finite()||n.abs()>1_000_000_000.{return Err(bad("destination coordinate exceeds limits"));}
    }
    if mode==b"XYZ"{
        let zoom=match &values[4]{PdfValue::Null=>0.,PdfValue::Integer(v)=>*v as f64,PdfValue::Real(v)=>*v as f64,_=>unreachable!()};
        if !(0. ..=10_000.).contains(&zoom){return Err(bad("invalid destination zoom"));}
    }
    if mode==b"FitR"{
        let mut n=Vec::new();for v in &values[2..]{n.push(match v{PdfValue::Integer(v)=>*v as f64,PdfValue::Real(v)=>*v as f64,_=>return Err(bad("invalid destination rectangle"))});}
        if n[0]>=n[2]||n[1]>=n[3]{return Err(bad("empty destination rectangle"));}
    }
    Ok(value)
}
pub(crate) fn read(doc:&Document,page_index:usize)->EngineResult<RawPageLinks> {
    let pages=doc.get_pages();
    if pages.len()>10_000{return Err(bad("page count exceeds limits"));}
    let page=*pages.values().nth(page_index).ok_or_else(||bad("missing source page"))?;
    let page=doc.get_dictionary(page).map_err(|_|bad("invalid source page"))?;
    let mut result=RawPageLinks{links:vec![],unsupported_count:0,hidden_count:0};
    let Some(v)=optional(doc,page,b"Annots")? else{return Ok(result);};
    let annotations=resolve(doc,v)?.as_array().map_err(|_|bad("invalid page annotations"))?;
    if annotations.len()>100_000{return Err(bad("annotation count exceeds limits"));}
    // Broken unrelated named metadata must not disable direct local links.
    // An empty namespace fallback still refuses every unresolved named target.
    let mut import=Import::new(doc).unwrap_or_else(|_|Import{doc,pages:pages.iter().enumerate().map(|(i,(_,id))|(*id,i.to_string())).collect(),legacy_named:HashMap::new(),string_named:HashMap::new(),budget:Budget::default()});
    // Admit queried bytes before hashing, including aliases and failed lookups.
    // This page-wide budget is separate from namespace storage and from the
    // per-destination importer; exhaustion leaves direct neighbors usable.
    let mut lookup_budget=Budget::default();
    let mut encoded=128usize;
    for (annotation_index,v)in annotations.iter().enumerate(){
        let a=match dict(doc,v){Ok(a)=>a,Err(_)=>{result.unsupported_count+=1;continue;}};
        let kind=optional(doc,a,b"Subtype").and_then(|v|v.map(|v|resolve(doc,v)).transpose());
        match kind{Ok(Some(v))if v.as_name().is_ok_and(|v|v==b"Link")=>{},Ok(_)=>continue,Err(_)=>{result.unsupported_count+=1;continue;}}
        let flags=match flags(doc,a){Ok(v)=>v,Err(_)=>{result.unsupported_count+=1;continue;}};
        if flags&35!=0{result.hidden_count+=1;continue;}
        let parsed=(||{
            if flags&(8|16|256)!=0{return Err(bad("fixed geometry or toggle visibility link is unsupported"));}
            if optional(doc,a,b"OC")?.is_some(){return Err(bad("optional-content link visibility is unsupported"));}
            let bounds=rectangle(doc,a)?;let quadrilaterals=quadrilaterals(doc,a,bounds)?;
            Ok(RawLink{annotation_index,bounds,quadrilaterals,destination:destination(doc,a,&mut import,&mut lookup_budget)?})
        })();
        match parsed{
            Ok(link)=>{
                if result.links.len()>=1000{return Err(bad("link count exceeds limits"));}
                encoded=encoded.checked_add(serde_json::to_vec(&link).map_err(|_|bad("link cannot be serialized"))?.len()+1).ok_or_else(||bad("response exceeds limits"))?;
                if encoded>MAX_RESPONSE{return Err(bad("response exceeds limits"));}result.links.push(link);
            }
            Err(_)=>result.unsupported_count+=1,
        }
    }
    if serde_json::to_vec(&result).map_err(|_|bad("response cannot be serialized"))?.len()>MAX_RESPONSE{return Err(bad("response exceeds limits"));}
    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;
    use lopdf::{dictionary, Dictionary, Document, Object, ObjectId};

    fn fixture() -> (Document, ObjectId, ObjectId) {
        let mut d=Document::with_version("1.7");
        let pages=d.new_object_id();
        let first=d.add_object(dictionary!{"Type"=>"Page","Parent"=>pages,"MediaBox"=>vec![0.into(),0.into(),612.into(),792.into()]});
        let second=d.add_object(dictionary!{"Type"=>"Page","Parent"=>pages,"MediaBox"=>vec![0.into(),0.into(),612.into(),792.into()]});
        d.objects.insert(pages,dictionary!{"Type"=>"Pages","Count"=>2,"Kids"=>vec![first.into(),second.into()]}.into());
        let root=d.add_object(dictionary!{"Type"=>"Catalog","Pages"=>pages});d.trailer.set("Root",root);
        (d,first,second)
    }
    fn dest(page:ObjectId)->Object {vec![page.into(),Object::Name(b"XYZ".to_vec()),72.into(),720.into(),Object::Null].into()}
    fn link(destination:Object)->Dictionary {dictionary!{"Subtype"=>"Link","Rect"=>vec![70.into(),700.into(),320.into(),735.into()],"Dest"=>destination}}
    fn add(d:&mut Document,page:ObjectId,a:Dictionary)->ObjectId {
        let id=d.add_object(a);let p=d.get_dictionary_mut(page).unwrap();
        if !p.has(b"Annots"){p.set("Annots",Vec::<Object>::new());}
        p.get_mut(b"Annots").unwrap().as_array_mut().unwrap().push(id.into());id
    }
    #[test]
    fn direct_and_goto_links_resolve_page_identity_without_mutating_source() {
        let (mut d,p,target)=fixture();add(&mut d,p,dictionary!{"Subtype"=>"Text"});
        add(&mut d,p,link(dest(target)));
        let mut a=link(Object::Null);a.remove(b"Dest");a.set("A",dictionary!{"S"=>"GoTo","D"=>dest(target)});add(&mut d,p,a);
        let before=format!("{:?}",d.objects);let r=read(&d,0).unwrap();
        assert_eq!(r.links.len(),2);assert_eq!(r.links[0].annotation_index,1);
        assert_eq!(r.links[0].bounds,[70.,700.,320.,735.]);
        assert!(matches!(&r.links[0].destination,super::super::PdfValue::Array(a) if matches!(&a[0],super::super::PdfValue::Page(p) if p=="1")));
        assert_eq!(format!("{:?}",d.objects),before);assert_eq!(r.unsupported_count,0);
    }
    #[test]
    fn name_and_string_destination_namespaces_remain_distinct() {
        let (mut d,p,target)=fixture();let value=dest(target);
        d.catalog_mut().unwrap().set("Dests",dictionary!{"same"=>value});
        d.catalog_mut().unwrap().set("Names",dictionary!{"Dests"=>dictionary!{"Names"=>vec![Object::string_literal("same"),vec![p.into(),Object::Name(b"Fit".to_vec())].into()]}});
        add(&mut d,p,link(Object::Name(b"same".to_vec())));add(&mut d,p,link(Object::string_literal("same")));
        let r=read(&d,0).unwrap();assert_eq!(r.links.len(),2);assert_ne!(r.links[0].destination,r.links[1].destination);
    }
    #[test]
    fn invalid_and_external_neighbors_do_not_hide_valid_links() {
        let (mut d,p,target)=fixture();
        for kind in ["URI","JavaScript","GoToR"] {let mut a=link(Object::Null);a.remove(b"Dest");a.set("A",dictionary!{"S"=>kind,"D"=>dest(target)});add(&mut d,p,a);}
        add(&mut d,p,link(Object::Name(b"missing".to_vec())));
        let mut both=link(dest(target));both.set("A",dictionary!{"S"=>"GoTo","D"=>dest(target)});add(&mut d,p,both);
        let mut next=link(Object::Null);next.remove(b"Dest");next.set("A",dictionary!{"S"=>"GoTo","D"=>dest(target),"Next"=>dictionary!{"S"=>"JavaScript"}});add(&mut d,p,next);
        add(&mut d,p,link(dest(target)));let r=read(&d,0).unwrap();assert_eq!(r.links.len(),1);assert_eq!(r.unsupported_count,6);
    }
    #[test]
    fn hidden_flags_and_malformed_quads_never_create_active_regions() {
        let (mut d,p,target)=fixture();
        for flags in [1,2,32] {let mut a=link(dest(target));a.set("F",flags);add(&mut d,p,a);}
        let mut a=link(dest(target));a.set("QuadPoints",vec![70.into(),735.into(),320.into(),735.into(),70.into(),700.into(),320.into(),700.into()]);add(&mut d,p,a);
        let mut a=link(dest(target));a.set("QuadPoints",vec![1.into()]);add(&mut d,p,a);
        let mut a=link(dest(target));a.set("Rect",vec![0.into(),0.into(),Object::Real(f32::INFINITY),1.into()]);add(&mut d,p,a);
        let r=read(&d,0).unwrap();assert_eq!(r.links.len(),1);assert_eq!(r.links[0].quadrilaterals.len(),1);assert_eq!(r.hidden_count,3);assert_eq!(r.unsupported_count,2);
    }
    #[test]
    fn broken_named_tree_leaves_direct_destination_usable() {
        let (mut d,p,target)=fixture();let cyclic=d.new_object_id();d.objects.insert(cyclic,dictionary!{"Kids"=>vec![cyclic.into()]}.into());
        d.catalog_mut().unwrap().set("Names",dictionary!{"Dests"=>cyclic});
        add(&mut d,p,link(Object::string_literal("broken")));add(&mut d,p,link(dest(target)));
        let r=read(&d,0).unwrap();assert_eq!(r.links.len(),1);assert_eq!(r.unsupported_count,1);
    }
    #[test]
    fn all_supported_views_and_indirect_annotation_metadata_are_read() {
        let (mut d,p,target)=fixture();
        for (mode,args) in [("Fit",vec![]),("FitB",vec![]),("FitH",vec![Object::Null]),("FitBH",vec![720.into()]),("FitV",vec![72.into()]),("FitBV",vec![Object::Null]),("XYZ",vec![Object::Null,Object::Null,0.into()]),("FitR",vec![10.into(),20.into(),200.into(),300.into()])] {
            let mut values=vec![target.into(),Object::Name(mode.as_bytes().to_vec())];values.extend(args);let mut a=link(values.into());
            let subtype=d.add_object(Object::Name(b"Link".to_vec()));a.set("Subtype",subtype);let rect=d.add_object(a.get(b"Rect").unwrap().clone());a.set("Rect",rect);add(&mut d,p,a);
        }
        assert_eq!(read(&d,0).unwrap().links.len(),8);
    }
    #[test]
    fn bounded_page_link_count_refuses_instead_of_returning_partial_results() {
        let (mut d,p,target)=fixture();let id=add(&mut d,p,link(dest(target)));
        d.get_dictionary_mut(p).unwrap().set("Annots",vec![Object::Reference(id);1001]);assert!(read(&d,0).is_err());
        d.get_dictionary_mut(p).unwrap().set("Annots",vec![Object::Reference(id);100001]);assert!(read(&d,0).is_err());
        assert!(read(&d,2).is_err());
    }
    #[test]
    fn deeply_invalid_destination_does_not_poison_the_next_valid_link() {
        let (mut d,p,target)=fixture();
        let giant=Object::Array(vec![Object::Null;100001]);
        let malformed=Object::Array(vec![target.into(),Object::Name(b"XYZ".to_vec()),giant,720.into(),Object::Null]);
        add(&mut d,p,link(malformed));add(&mut d,p,link(dest(target)));
        let r=read(&d,0).unwrap();assert_eq!(r.links.len(),1,"malformed neighbor must not poison valid destination budget");assert_eq!(r.unsupported_count,1);
    }
    #[test]
    fn optional_and_toggle_visibility_links_stay_inactive_but_readonly_links_work() {
        let (mut d,p,target)=fixture();
        let group=d.add_object(dictionary!{"Type"=>"OCG","Name"=>Object::string_literal("Hidden links")});
        d.catalog_mut().unwrap().set("OCProperties",dictionary!{"OCGs"=>vec![group.into()],"D"=>dictionary!{"OFF"=>vec![group.into()]}});
        let mut optional=link(dest(target));optional.set("OC",group);add(&mut d,p,optional);
        for flags in [8,16,256]{let mut a=link(dest(target));a.set("F",flags);add(&mut d,p,a);}
        let mut readonly=link(dest(target));readonly.set("F",64|128);add(&mut d,p,readonly);
        let mut ordinary=link(dest(target));ordinary.set("OC",Object::Null);add(&mut d,p,ordinary);
        let r=read(&d,0).unwrap();assert_eq!(r.links.len(),2,"unsupported visibility must not become active keyboard targets");assert_eq!(r.unsupported_count,4);assert_eq!(r.hidden_count,0);
    }
    #[test]
    fn full_bounded_namespace_does_not_exhaust_a_direct_links_budget() {
        let (mut d,p,target)=fixture();let mut names=Dictionary::new();
        for i in 0..100_000{names.set(format!("n{i}"),Object::Null);}
        d.catalog_mut().unwrap().set("Dests",names);add(&mut d,p,link(dest(target)));
        let r=read(&d,0).unwrap();assert_eq!(r.links.len(),1);assert_eq!(r.unsupported_count,0);
    }
    #[test]
    fn nonfinite_zoom_empty_views_and_degenerate_regions_are_inactive() {
        let (mut d,p,target)=fixture();
        for values in [vec![target.into(),Object::Name(b"XYZ".to_vec()),72.into(),720.into(),Object::Real(f32::NAN)],vec![target.into(),Object::Name(b"XYZ".to_vec()),72.into(),720.into(),(-1).into()],vec![target.into(),Object::Name(b"FitR".to_vec()),20.into(),20.into(),10.into(),30.into()]]{add(&mut d,p,link(values.into()));}
        let mut a=link(dest(target));a.set("QuadPoints",vec![70.into(),700.into(),71.into(),701.into(),72.into(),702.into(),73.into(),703.into()]);add(&mut d,p,a);
        add(&mut d,p,link(dest(target)));let r=read(&d,0).unwrap();assert_eq!(r.links.len(),1);assert_eq!(r.unsupported_count,4);
    }
    #[test]
    fn complete_serialized_page_response_has_a_bounded_budget() {
        let (mut d,p,target)=fixture();let mut a=link(dest(target));
        let quad:Vec<Object>=vec![70.into(),700.into(),320.into(),700.into(),320.into(),735.into(),70.into(),735.into()];
        a.set("QuadPoints",std::iter::repeat_n(quad,32).flatten().collect::<Vec<_>>());let id=add(&mut d,p,a);
        d.get_dictionary_mut(p).unwrap().set("Annots",vec![Object::Reference(id);1000]);
        assert!(read(&d,0).is_err(),"return no partial page when the response exceeds 256 KiB");
    }

    #[test]
    fn repeated_destination_lookup_bytes_are_bounded_without_hiding_direct_neighbors() {
        for string in [false,true] {
            let (mut d,p,target)=fixture();let key=vec![b'x';super::super::MAX_BYTES/4];
            let query=if string{Object::String(key.clone(),lopdf::StringFormat::Literal)}else{Object::Name(key.clone())};
            if string {d.catalog_mut().unwrap().set("Names",dictionary!{"Dests"=>dictionary!{"Names"=>vec![query.clone(),dest(target)]}});}
            else {let mut names=Dictionary::new();names.set(key,dest(target));d.catalog_mut().unwrap().set("Dests",names);}
            let operand=d.add_object(query);let id=add(&mut d,p,link(operand.into()));
            d.get_dictionary_mut(p).unwrap().set("Annots",vec![Object::Reference(id);9]);add(&mut d,p,link(dest(target)));
            let r=read(&d,0).unwrap();assert_eq!(r.links.len(),5,"only four MiB of lookup hashing is allowed per page; string={string}");assert_eq!(r.unsupported_count,5);
        }
    }
    #[test]
    fn destination_aliases_charge_each_namespace_lookup_and_oversized_neighbors_stay_inactive() {
        let (mut d,p,target)=fixture();let key=vec![b'x';super::super::MAX_BYTES/4-8];let other=vec![b'y';key.len()];
        let mut names=Dictionary::new();names.set("alias",Object::Name(key.clone()));names.set(key,Object::String(other.clone(),lopdf::StringFormat::Literal));d.catalog_mut().unwrap().set("Dests",names);
        d.catalog_mut().unwrap().set("Names",dictionary!{"Dests"=>dictionary!{"Names"=>vec![Object::String(other,lopdf::StringFormat::Literal),dest(target)]}});
        let id=add(&mut d,p,link(Object::Name(b"alias".to_vec())));d.get_dictionary_mut(p).unwrap().set("Annots",vec![Object::Reference(id);9]);
        for string in [false,true] {
            let huge=vec![b'z';super::super::MAX_BYTES+1];let query=if string{Object::String(huge,lopdf::StringFormat::Literal)}else{Object::Name(huge)};
            let operand=d.add_object(query);let id=add(&mut d,p,link(operand.into()));
            // add() inserted the first reference; append three for four total.
            d.get_dictionary_mut(p).unwrap().get_mut(b"Annots").unwrap().as_array_mut().unwrap().extend(std::iter::repeat_n(Object::Reference(id),3));
        }
        add(&mut d,p,link(dest(target)));let r=read(&d,0).unwrap();
        assert_eq!(r.links.len(),3,"each alias lookup counts toward the page budget, including Name-to-String chains");assert_eq!(r.unsupported_count,15);
    }

}
