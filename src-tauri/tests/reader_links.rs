use folio_engine::{ExportRequest,PagePlan,PdfEngine};
use lopdf::{dictionary,Document,Object,ObjectId,Stream};
use std::{fs,path::{Path,PathBuf}};
#[path="support/protected_fixture.rs"]mod protected_fixture;

fn engine()->PdfEngine{PdfEngine::start(PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("resources/pdfium/pdfium.dll")).unwrap()}
fn fixture(rotation:i64)->Vec<u8>{
 let mut d=Document::with_version("1.7");let tree=d.new_object_id();let mut pages=Vec::new();
 for index in 0..2{
  let contents=d.add_object(Stream::new(dictionary!{},b"q Q".to_vec()));
  let crop:Vec<Object>=if index==0{vec![(-10).into(),20.into(),190.into(),320.into()]}else{vec![10.into(),30.into(),210.into(),330.into()]};
  pages.push(d.add_object(dictionary!{"Type"=>"Page","Parent"=>tree,"MediaBox"=>vec![(-100).into(),(-100).into(),400.into(),500.into()],"CropBox"=>crop,"Rotate"=>rotation,"UserUnit"=>Object::Real(if index==0{1.7}else{2.5}),"Resources"=>dictionary!{},"Contents"=>contents}));
 }
 let target=pages[1];let mut annots=Vec::new();
 let destinations:Vec<(&str,Vec<Object>)>=vec![("XYZ",vec![40.into(),170.into(),Object::Null]),("XYZ",vec![Object::Null,170.into(),Object::Null]),("FitH",vec![170.into()]),("FitV",vec![40.into()]),("FitR",vec![20.into(),80.into(),120.into(),180.into()]),("Fit",vec![])];
 for (mode,args)in destinations{
  let mut dest=vec![target.into(),Object::Name(mode.as_bytes().to_vec())];dest.extend(args);
  let a=d.add_object(dictionary!{"Type"=>"Annot","Subtype"=>"Link","Rect"=>vec![20.into(),150.into(),60.into(),180.into()],"Dest"=>dest,"Border"=>vec![0.into(),0.into(),0.into()]});annots.push(a.into());
 }
 d.get_dictionary_mut(pages[0]).unwrap().set("Annots",annots);
 d.objects.insert(tree,dictionary!{"Type"=>"Pages","Kids"=>pages.iter().copied().map(Object::Reference).collect::<Vec<_>>(),"Count"=>2}.into());
 let root=d.add_object(dictionary!{"Type"=>"Catalog","Pages"=>tree});d.trailer.set("Root",root);let mut bytes=Vec::new();d.save_to(&mut bytes).unwrap();bytes
}
fn near(a:f32,b:f32){assert!((a-b).abs()<0.001,"{a} differs from independently authored {b}");}
fn record(name:&str,input:&[u8],reply:&impl serde::Serialize,output:Option<&[u8]>){
 if let Some(root)=std::env::var_os("FOLIO_READER_LINK_OUTPUT"){
  let root=PathBuf::from(root);fs::create_dir_all(&root).unwrap();
  let mut files=vec![(root.join(format!("{name}.source.pdf")),input.to_vec()),(root.join(format!("{name}.inspection.json")),serde_json::to_vec_pretty(reply).unwrap())];
  if let Some(bytes)=output{files.push((root.join(format!("{name}.saved.pdf")),bytes.to_vec()));}
  for(p,bytes)in files{assert!(!p.exists());fs::write(p,bytes).unwrap();}
 }
}
#[test]
fn regions_and_destinations_use_their_own_physical_units_at_every_rotation(){
 let e=engine();let temp=tempfile::tempdir().unwrap();
 for(rotation,region,point)in[(0,[30.,140.,70.,170.],[30.,160.]),(90,[130.,30.,160.,70.],[140.,30.]),(180,[130.,130.,170.,160.],[170.,140.]),(270,[140.,130.,170.,170.],[160.,170.])]{
  let original=fixture(rotation);let path=temp.path().join(format!("r{rotation}.pdf"));fs::write(&path,&original).unwrap();let doc=e.open_document(&path).unwrap();
  let reply=e.list_page_links(&doc.id,0).unwrap();assert_eq!(reply.links.len(),6);
  let link=&reply.links[0];assert_eq!(link.target.page_index,1);assert_eq!(link.regions.len(),1);
  let xs=link.regions[0].iter().map(|p|p.x).collect::<Vec<_>>();let ys=link.regions[0].iter().map(|p|p.y).collect::<Vec<_>>();
  near(xs.iter().copied().fold(f32::INFINITY,f32::min),region[0]*1.7);near(ys.iter().copied().fold(f32::INFINITY,f32::min),region[1]*1.7);
  near(xs.iter().copied().fold(f32::NEG_INFINITY,f32::max),region[2]*1.7);near(ys.iter().copied().fold(f32::NEG_INFINITY,f32::max),region[3]*1.7);
  let p=link.target.point.as_ref().unwrap();near(p.x.unwrap(),point[0]*2.5);near(p.y.unwrap(),point[1]*2.5);
  record(&format!("geometry-{rotation}"),&original,&reply,None);
  assert_eq!(fs::read(&path).unwrap(),original);assert_eq!(e.source_bytes(&doc.id).unwrap().as_ref(),original.as_slice());
  assert!(e.list_page_links(&doc.id,2).is_err());e.close_document(&doc.id).unwrap();assert!(e.list_page_links(&doc.id,0).is_err());
 }
 assert!(e.list_page_links("unknown-source",0).is_err());
}
#[test]
fn null_axes_fit_edges_and_rectangles_preserve_destination_meaning(){
 let e=engine();let temp=tempfile::tempdir().unwrap();let path=temp.path().join("views.pdf");fs::write(&path,fixture(90)).unwrap();let doc=e.open_document(&path).unwrap();let r=e.list_page_links(&doc.id,0).unwrap();
 let p=r.links[1].target.point.as_ref().unwrap();near(p.x.unwrap(),350.);assert!(p.y.is_none());
 let p=r.links[2].target.point.as_ref().unwrap();near(p.x.unwrap(),350.);near(p.y.unwrap(),0.);
 let p=r.links[3].target.point.as_ref().unwrap();near(p.x.unwrap(),750.);near(p.y.unwrap(),75.);
 let area=r.links[4].target.rect.as_ref().unwrap();near(area.x,125.);near(area.y,25.);near(area.width,250.);near(area.height,250.);
 assert!(r.links[5].target.point.is_none()&&r.links[5].target.rect.is_none());e.close_document(&doc.id).unwrap();
}
#[test]
fn read_only_internal_navigation_does_not_require_copy_or_edit_permission(){
 let e=engine();let temp=tempfile::tempdir().unwrap();let original=protected_fixture::encrypt(&fixture(0),lopdf::encryption::Permissions::empty());let path=temp.path().join("protected.pdf");fs::write(&path,&original).unwrap();
 let doc=e.open_document_with_password(&path,"reader").unwrap();let rights=doc.protection.as_ref().unwrap();assert!(!rights.permissions.copy_content&&!rights.permissions.edit_content);
 let r=e.list_page_links(&doc.id,0).unwrap();assert_eq!(r.links.len(),6);assert_eq!(fs::read(&path).unwrap(),original);record("protected-reader",&original,&r,None);e.close_document(&doc.id).unwrap();
}
#[test]
fn ordinary_save_reopen_retains_internal_destinations_and_geometry(){
 let e=engine();let temp=tempfile::tempdir().unwrap();let original=fixture(270);let path=temp.path().join("original.pdf");fs::write(&path,&original).unwrap();let doc=e.open_document(&path).unwrap();let before=e.list_page_links(&doc.id,0).unwrap();
 let pages=doc.pages.iter().enumerate().map(|(i,p)|PagePlan{id:format!("p{i}"),source_id:doc.id.clone(),page_index:i,width:p.width,height:p.height,rotation:0,crop:None,overlays:vec![]}).collect();
 let saved=temp.path().join("saved.pdf");e.export_pdf(ExportRequest{pages,flatten:false},&saved).unwrap();let reopened=e.open_document(&saved).unwrap();let after=e.list_page_links(&reopened.id,0).unwrap();assert_eq!(serde_json::to_value(&before).unwrap(),serde_json::to_value(&after).unwrap());
 record("save-reopen",&original,&after,Some(&fs::read(saved).unwrap()));assert_eq!(fs::read(path).unwrap(),original);e.close_document(&doc.id).unwrap();e.close_document(&reopened.id).unwrap();
}
