use super::*;
use lopdf::{dictionary,Document,Object,Stream};

fn fixture()->Document {
    let mut pdf=Document::with_version("1.7");let pages=pdf.new_object_id();
    let content=pdf.add_object(Stream::new(dictionary!{},b"0 0 10 10 re f".to_vec()));
    let mut kids=vec![];
    for _ in 0..2 {
        kids.push(Object::Reference(pdf.add_object(dictionary!{"Type"=>"Page","Parent"=>pages,"Contents"=>content})));
    }
    pdf.objects.insert(pages,dictionary!{"Type"=>"Pages","Count"=>2,"Kids"=>kids,"MediaBox"=>vec![0.into(),0.into(),612.into(),792.into()],"Resources"=>dictionary!{}}.into());
    let root=pdf.add_object(dictionary!{"Type"=>"Catalog","Pages"=>pages});pdf.trailer.set("Root",root);pdf
}
fn bytes(pdf:&mut Document)->Vec<u8> {crate::pdf_output::save(pdf).unwrap()}
fn root(pdf:&Document)->lopdf::ObjectId {pdf.trailer.get(b"Root").unwrap().as_reference().unwrap()}
fn page_root(pdf:&Document)->lopdf::ObjectId {pdf.get_dictionary(root(pdf)).unwrap().get(b"Pages").unwrap().as_reference().unwrap()}

#[test]
fn page_admission_accepts_canonical_inheritance_and_indirect_types() {
    let mut pdf=fixture();assert!(eligible(&bytes(&mut pdf),2));
    let ids=pdf.get_pages();
    let page_name=pdf.add_object(Object::Name(b"Page".to_vec()));
    for id in ids.values(){pdf.get_dictionary_mut(*id).unwrap().set("Type",page_name);}
    assert!(eligible(&bytes(&mut pdf),2));
    assert!(!eligible(&bytes(&mut pdf),1));assert!(!eligible(&bytes(&mut pdf),0));
}

#[test]
fn page_admission_keeps_every_annotation_and_form_variant_on_full_path() {
    for location in ["page","parent","catalog-form","catalog-xfa"] {
        for value in [Object::Null,Object::Array(vec![]),Object::Integer(3),Object::Reference((999,0))] {
            let mut pdf=fixture();let page=pdf.get_pages()[&1];
            let (id,key)=match location {
                "page"=>(page,"Annots"),"parent"=>(page_root(&pdf),"Annots"),
                "catalog-form"=>(root(&pdf),"AcroForm"),_=>(root(&pdf),"XFA"),
            };
            pdf.get_dictionary_mut(id).unwrap().set(key,value);
            assert!(!eligible(&bytes(&mut pdf),2),"{location}");
        }
    }
    let mut pdf=fixture();let page=pdf.get_pages()[&1];
    let annotation=pdf.add_object(dictionary!{"Type"=>"Annot","Subtype"=>"Text","Rect"=>vec![10.into(),10.into(),30.into(),30.into()],"Contents"=>Object::string_literal("retain native note")});
    let annotations=pdf.add_object(vec![Object::Reference(annotation)]);
    pdf.get_dictionary_mut(page).unwrap().set("Annots",annotations);
    assert!(!eligible(&bytes(&mut pdf),2));
}

#[test]
fn page_admission_declines_damaged_mapping_and_probe_limits() {
    for damage in ["count","parent","alias","duplicate","cycle","detached","type"] {
        let mut pdf=fixture();let pages=page_root(&pdf);let order=pdf.get_pages();let page=order[&1];
        match damage {
            "count"=>pdf.get_dictionary_mut(pages).unwrap().set("Count",3),
            "parent"=>pdf.get_dictionary_mut(page).unwrap().set("Parent",page),
            "alias"=>{let alias=pdf.add_object(Object::Reference(page));pdf.get_dictionary_mut(pages).unwrap().set("Kids",vec![Object::Reference(alias),Object::Reference(order[&2])]);},
            "duplicate"=>pdf.get_dictionary_mut(pages).unwrap().set("Kids",vec![Object::Reference(page),Object::Reference(page)]),
            "cycle"=>pdf.get_dictionary_mut(pages).unwrap().set("Kids",vec![Object::Reference(pages)]),
            "detached"=>{pdf.add_object(pdf.get_dictionary(page).unwrap().clone());},
            _=>pdf.get_dictionary_mut(page).unwrap().set("Type",Object::Reference((999,0))),
        }
        assert!(!eligible(&bytes(&mut pdf),2),"{damage}");
    }
    assert!(!eligible(b"",2));assert!(!eligible(b"not a PDF",2));
    assert!(!eligible(&vec![0;8*1024*1024+1],2));
    let mut pdf=fixture();assert!(!eligible(&bytes(&mut pdf),100_001));
    let order=pdf.get_pages();let page=order[&1];let old_parent=page_root(&pdf);
    pdf.objects.remove(&order[&2]);pdf.objects.remove(&old_parent);
    let mut child=page;
    for _ in 0..66 {
        let parent=pdf.add_object(dictionary!{"Type"=>"Pages","Count"=>1,"Kids"=>vec![Object::Reference(child)]});
        pdf.get_dictionary_mut(child).unwrap().set("Parent",parent);child=parent;
    }
    let root=root(&pdf);pdf.get_dictionary_mut(root).unwrap().set("Pages",child);
    assert!(!eligible(&bytes(&mut pdf),1));
    let mut pdf=fixture();
    while pdf.objects.len()<=100_000 {pdf.add_object(Object::Null);}
    assert!(!eligible(&bytes(&mut pdf),2));
}

#[test]
fn page_admission_fallback_preserves_native_note_and_source_lifetime() {
    let path=PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("resources/pdfium/pdfium.dll");
    let mut runtime=WorkerRuntime::new(&path,Arc::new(FontRegistry::new())).unwrap();
    let mut pdf=fixture();let page=pdf.get_pages()[&1];
    let note=pdf.add_object(dictionary!{"Type"=>"Annot","Subtype"=>"Text","Rect"=>vec![10.into(),10.into(),30.into(),30.into()],"Contents"=>Object::string_literal("retain native note")});
    pdf.get_dictionary_mut(page).unwrap().set("Annots",vec![Object::Reference(note)]);
    let input=bytes(&mut pdf);assert!(!eligible(&input,2));
    let identity=std::env::temp_dir().join(format!("folio-admission-{}.pdf",Uuid::new_v4()));
    let source=runtime.open_bytes(input.clone(),identity.clone(),identity,true,true,false,OpenSecurity::Authenticated(None)).unwrap();
    assert_eq!(source.pages.len(),2);
    assert_eq!((source.pages[0].width,source.pages[0].height),(612.,792.));
    let notes=runtime.list_native_comments(&source.id).unwrap();
    assert_eq!(notes.len(),1);assert_eq!(notes[0].text,"retain native note");
    assert_eq!(runtime.document(&source.id).unwrap().bytes().unwrap().as_ref(),input);
    runtime.close_document(&source.id).unwrap();assert!(runtime.document(&source.id).is_err());
}

#[test]
fn page_admission_native_dimensions_match_loaded_pages_and_leave_input_unchanged() {
    let path=PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("resources/pdfium/pdfium.dll");
    let runtime=WorkerRuntime::new(&path,Arc::new(FontRegistry::new())).unwrap();
    let mut pdf=fixture();let original_pages=pdf.get_pages();let parent=page_root(&pdf);
    let mut ids=vec![];
    for unit in [1f32,1.7,2.5] {for rotation in [0,90,180,270] {for offset in [false,true] {
        let page=pdf.add_object(dictionary!{"Type"=>"Page","Parent"=>parent,"Rotate"=>rotation,"UserUnit"=>unit});
        if offset {
            let dict=pdf.get_dictionary_mut(page).unwrap();
            dict.set("MediaBox",vec![(-100).into(),(-50).into(),512.into(),742.into()]);
            dict.set("CropBox",vec![(-80).into(),(-30).into(),480.into(),700.into()]);
        }
        ids.push(Object::Reference(page));
    }}}
    for id in original_pages.values(){pdf.objects.remove(id);}
    pdf.get_dictionary_mut(parent).unwrap().set("Count",ids.len() as i64);
    pdf.get_dictionary_mut(parent).unwrap().set("Kids",ids);
    let input=bytes(&mut pdf);let pristine=input.clone();
    let document=runtime.pdfium.load_pdf_from_reader(Cursor::new(input.clone()),None).unwrap();
    let fast=sizes(&input,&document).expect("canonical annotation-free source uses lightweight native size queries");
    assert_eq!(fast.len(),24);
    for (index,info) in fast.iter().enumerate() {
        let page=document.pages().get(page_index_i32(index).unwrap()).unwrap();
        let expected=page_geometry(&page).unwrap().displayed_size();
        assert_eq!((info.width,info.height),(expected.width,expected.height),"page {index}");
        assert!(info.overlays.is_empty());
    }
    assert_eq!(input,pristine);
    assert!(sizes(b"not a PDF",&document).is_none());
    let mut other=fixture();assert!(sizes(&bytes(&mut other),&document).is_none());
}
