//! Public authored RGB image invocations, including repeated shared Form content.
use lopdf::{dictionary, Document, Object, Stream};
use std::path::Path;

pub fn fixture(path:&Path,rotation:i32,unit:f32,count:usize){
    let mut pdf=Document::with_version("1.7");let pages=pdf.new_object_id();
    let image=pdf.add_object(Stream::new(dictionary!{"Type"=>"XObject","Subtype"=>"Image","Width"=>2,"Height"=>2,"ColorSpace"=>"DeviceRGB","BitsPerComponent"=>8},
        vec![255,0,0,0,255,0,0,0,255,255,255,0]));
    let shared=pdf.add_object(Stream::new(dictionary!{"Type"=>"XObject","Subtype"=>"Form","BBox"=>vec![0.into(),0.into(),1.into(),1.into()],"Resources"=>dictionary!{"XObject"=>dictionary!{"Im"=>image}}},b"/Im Do".to_vec()));
    let font=pdf.add_object(dictionary!{"Type"=>"Font","Subtype"=>"Type1","BaseFont"=>"Helvetica"});
    let resources=dictionary!{"XObject"=>dictionary!{"Im"=>image,"Shared"=>shared},"Font"=>dictionary!{"F1"=>font}};
    let content=(0..count).map(|i|format!("q 24 0 0 24 {} {} cm /{} Do Q\n",20+(i%5)*32,140i32-(i/5)as i32*28,if i==0{"Im"}else{"Shared"})).collect::<String>();
    let first_content=pdf.add_object(Stream::new(dictionary!{},content.into_bytes()));
    let sibling_content=pdf.add_object(Stream::new(dictionary!{},b"BT /F1 12 Tf 20 180 Td (Sibling page) Tj ET q 40 0 0 40 20 60 cm /Im Do Q".to_vec()));
    let first=pdf.add_object(dictionary!{"Type"=>"Page","Parent"=>pages,"MediaBox"=>vec![0.into(),0.into(),200.into(),200.into()],"Rotate"=>rotation,"UserUnit"=>unit,"Resources"=>resources.clone(),"Contents"=>first_content});
    let sibling=pdf.add_object(dictionary!{"Type"=>"Page","Parent"=>pages,"MediaBox"=>vec![0.into(),0.into(),200.into(),200.into()],"Resources"=>resources,"Contents"=>sibling_content});
    pdf.objects.insert(pages,Object::Dictionary(dictionary!{"Type"=>"Pages","Count"=>2,"Kids"=>vec![first.into(),sibling.into()]}));
    let catalog=pdf.add_object(dictionary!{"Type"=>"Catalog","Pages"=>pages});pdf.trailer.set("Root",catalog);pdf.save(path).unwrap();
}

pub fn add_graph(path:&Path){
    let mut pdf=Document::load(path).unwrap();let pages=pdf.get_pages();let first=pages[&1];let sibling=pages[&2];
    let root=pdf.trailer.get(b"Root").unwrap().as_reference().unwrap();
    let resources=pdf.get_dictionary(sibling).unwrap().get(b"Resources").unwrap().as_dict().unwrap().clone();
    let font=resources.get(b"Font").unwrap().as_dict().unwrap().get(b"F1").unwrap().clone();
    let appearance=pdf.add_object(Stream::new(dictionary!{"Type"=>"XObject","Subtype"=>"Form","BBox"=>vec![0.into(),0.into(),100.into(),20.into()],"Resources"=>dictionary!{"Font"=>dictionary!{"F1"=>font.clone()}}},b"q 1 1 1 rg 0 0 100 20 re f 0 g BT /F1 10 Tf 2 6 Td (Original) Tj ET Q".to_vec()));
    let widget=pdf.add_object(dictionary!{"Type"=>"Annot","Subtype"=>"Widget","FT"=>"Tx","T"=>Object::string_literal("Answer"),"V"=>Object::string_literal("Original"),"Rect"=>vec![20.into(),20.into(),120.into(),40.into()],"P"=>sibling,"DA"=>Object::string_literal("/F1 10 Tf 0 g"),"AP"=>dictionary!{"N"=>appearance}});
    let link=pdf.add_object(dictionary!{"Type"=>"Annot","Subtype"=>"Link","Rect"=>vec![140.into(),20.into(),190.into(),40.into()],"P"=>sibling,"Border"=>vec![0.into(),0.into(),0.into()],"A"=>dictionary!{"S"=>"GoTo","D"=>vec![first.into(),Object::Name(b"Fit".to_vec())]}});
    pdf.get_dictionary_mut(sibling).unwrap().set("Annots",vec![widget.into(),link.into()]);
    let form=pdf.add_object(dictionary!{"Fields"=>vec![widget.into()],"DR"=>dictionary!{"Font"=>dictionary!{"F1"=>font}},"DA"=>Object::string_literal("/F1 10 Tf 0 g"),"NeedAppearances"=>false});
    let outlines=pdf.new_object_id();let bookmark=pdf.add_object(dictionary!{"Title"=>Object::string_literal("Image page"),"Parent"=>outlines,"Dest"=>vec![first.into(),Object::Name(b"XYZ".to_vec()),0.into(),200.into(),Object::Null]});
    pdf.objects.insert(outlines,Object::Dictionary(dictionary!{"Type"=>"Outlines","Count"=>1,"First"=>bookmark,"Last"=>bookmark}));
    let structure=pdf.new_object_id();let span=pdf.add_object(dictionary!{"Type"=>"StructElem","S"=>"Span","P"=>structure,"Pg"=>sibling,"K"=>0});
    let parents=pdf.add_object(dictionary!{"Nums"=>vec![0.into(),Object::Array(vec![span.into()])]});
    pdf.objects.insert(structure,Object::Dictionary(dictionary!{"Type"=>"StructTreeRoot","K"=>vec![span.into()],"ParentTree"=>parents}));
    let content=pdf.get_dictionary(sibling).unwrap().get(b"Contents").unwrap().as_reference().unwrap();
    let bytes=pdf.get_object_mut(content).unwrap().as_stream_mut().unwrap();
    bytes.content=b"/Span <</MCID 0>> BDC BT /F1 12 Tf 20 180 Td (Sibling page) Tj ET EMC q 40 0 0 40 20 60 cm /Im Do Q".to_vec();bytes.dict.set("Length",bytes.content.len()as i64);
    pdf.get_dictionary_mut(sibling).unwrap().set("StructParents",0);
    let catalog=pdf.get_dictionary_mut(root).unwrap();catalog.set("AcroForm",form);catalog.set("Outlines",outlines);catalog.set("StructTreeRoot",structure);catalog.set("MarkInfo",dictionary!{"Marked"=>true});catalog.set("Lang",Object::string_literal("en-US"));catalog.set("OpenAction",dictionary!{"S"=>"GoTo","D"=>vec![sibling.into(),Object::Name(b"Fit".to_vec())]});
    let info=pdf.add_object(dictionary!{"Title"=>Object::string_literal("Automation source graph")});pdf.trailer.set("Info",info);pdf.save(path).unwrap();
}

pub fn assert_graph(path:&Path){
    let pdf=Document::load(path).unwrap();let pages=pdf.get_pages();assert_eq!(pages.len(),2);let first=pages[&1];let sibling=pages[&2];
    let catalog=pdf.catalog().unwrap();assert_eq!(catalog.get(b"Lang").unwrap().as_str().unwrap(),b"en-US");
    let root=pdf.get_dictionary(catalog.get(b"StructTreeRoot").unwrap().as_reference().unwrap()).unwrap();
    let span_id=root.get(b"K").unwrap().as_array().unwrap()[0].as_reference().unwrap();let span=pdf.get_dictionary(span_id).unwrap();assert_eq!(span.get(b"Pg").unwrap().as_reference().unwrap(),sibling);assert_eq!(span.get(b"K").unwrap().as_i64().unwrap(),0);
    let parent=pdf.get_dictionary(root.get(b"ParentTree").unwrap().as_reference().unwrap()).unwrap();let nums=parent.get(b"Nums").unwrap().as_array().unwrap();assert_eq!(nums[1].as_array().unwrap()[0].as_reference().unwrap(),span_id);
    let outlines=pdf.get_dictionary(catalog.get(b"Outlines").unwrap().as_reference().unwrap()).unwrap();let item=pdf.get_dictionary(outlines.get(b"First").unwrap().as_reference().unwrap()).unwrap();assert_eq!(item.get(b"Title").unwrap().as_str().unwrap(),b"Image page");assert_eq!(item.get(b"Dest").unwrap().as_array().unwrap()[0].as_reference().unwrap(),first);
    let form=pdf.get_dictionary(catalog.get(b"AcroForm").unwrap().as_reference().unwrap()).unwrap();let fields=form.get(b"Fields").unwrap().as_array().unwrap();assert_eq!(fields.len(),1);let widget_id=fields[0].as_reference().unwrap();let widget=pdf.get_dictionary(widget_id).unwrap();assert_eq!(widget.get(b"T").unwrap().as_str().unwrap(),b"Answer");assert_eq!(widget.get(b"V").unwrap().as_str().unwrap(),b"Original");assert_eq!(widget.get(b"P").unwrap().as_reference().unwrap(),sibling);
    let annotations=pdf.get_dictionary(sibling).unwrap().get(b"Annots").unwrap().as_array().unwrap();assert!(annotations.iter().any(|v|v.as_reference().ok()==Some(widget_id)));
    let link=annotations.iter().filter_map(|v|pdf.get_dictionary(v.as_reference().ok()?).ok()).find(|d|d.get(b"Subtype").ok().and_then(|v|v.as_name().ok())==Some(b"Link".as_slice())).unwrap();assert_eq!(link.get(b"A").unwrap().as_dict().unwrap().get(b"D").unwrap().as_array().unwrap()[0].as_reference().unwrap(),first);
    assert_eq!(catalog.get(b"OpenAction").unwrap().as_dict().unwrap().get(b"D").unwrap().as_array().unwrap()[0].as_reference().unwrap(),sibling);
    let info=pdf.get_dictionary(pdf.trailer.get(b"Info").unwrap().as_reference().unwrap()).unwrap();assert_eq!(info.get(b"Title").unwrap().as_str().unwrap(),b"Automation source graph");
}
