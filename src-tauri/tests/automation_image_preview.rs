use folio_engine::{cli,PdfEngine};
use serde_json::{json,Value};
use sha2::{Digest,Sha256};
use std::{ffi::OsString,fs,path::{Path,PathBuf}};
#[path="support/automation_image_fixture.rs"]mod fixture;
#[path="support/protected_fixture.rs"]mod protected;

fn root()->PathBuf{PathBuf::from(env!("CARGO_MANIFEST_DIR")).parent().unwrap().to_owned()}
fn engine()->PdfEngine{PdfEngine::start(root().join("src-tauri/resources/pdfium/pdfium.dll")).unwrap()}
fn invoke(mut args:Vec<OsString>,password:Option<&str>)->(i32,Vec<u8>,Vec<u8>){
    args.extend([OsString::from("--engine"),root().join("src-tauri/resources/pdfium/pdfium.dll").into_os_string()]);
    let mut input=Vec::new();if let Some(p)=password{args.push("--password-stdin".into());input.extend_from_slice(p.as_bytes());input.push(b'\n');}
    let(mut out,mut err)=(Vec::new(),Vec::new());let code=cli::run(args,input.as_slice(),&mut out,&mut err);(code,out,err)
}
fn ok(reply:(i32,Vec<u8>,Vec<u8>))->Value{assert_eq!(reply.0,0,"{}",String::from_utf8_lossy(&reply.2));assert!(reply.2.is_empty());let v:Value=serde_json::from_slice(&reply.1).unwrap();assert_eq!(v["ok"],true);v["result"].clone()}
fn inspect(path:&Path,password:Option<&str>)->Value{ok(invoke(vec!["inspect-images".into(),path.as_os_str().to_owned(),"--page".into(),"1".into()],password))}
fn transform()->Value{json!({"deltaX":0,"deltaY":0,"scaleX":1,"scaleY":1,"rotationDegrees":0})}
fn edit(id:&Value,action:Value)->Value{json!({"version":1,"page":1,"selectionId":id,"action":action})}
fn preview(source:&Path,request:&Value,parent:&Path,image:Option<&Path>,password:Option<&str>)->(i32,Vec<u8>,Vec<u8>){
    let request_path=parent.join("edit.json");fs::write(&request_path,serde_json::to_vec(request).unwrap()).unwrap();
    let mut args=vec!["preview-image".into(),source.as_os_str().to_owned(),"--request".into(),request_path.into_os_string(),"--out-dir".into(),parent.as_os_str().to_owned()];
    if let Some(image)=image{args.extend(["--image".into(),image.as_os_str().to_owned()]);}invoke(args,password)
}
fn save(bundle:&Value,path:&Path)->Value{ok(invoke(vec!["save-text-preview".into(),bundle["folder"].as_str().unwrap().into(),"--manifest-sha256".into(),bundle["manifestSha256"].as_str().unwrap().into(),"--out".into(),path.as_os_str().to_owned()],None))}
fn assert_pages(e:&PdfEngine,actual:&Path,expected:&Path){
    if let Some(output)=std::env::var_os("FOLIO_IMAGE_AUDIT_OUTPUT") {
        let output=PathBuf::from(output);let name=format!("{}-{}",actual.parent().unwrap().file_name().unwrap().to_string_lossy(),actual.file_stem().unwrap().to_string_lossy());
        fs::write(output.join(format!("{name}.output.pdf")),fs::read(actual).unwrap()).unwrap();
        fs::write(output.join(format!("{name}.expected.pdf")),fs::read(expected).unwrap()).unwrap();
    }
    let a=e.open_document(actual).unwrap();let z=e.open_document(expected).unwrap();for page in 0..2{for width in [680,1360]{assert!(e.render_page(&a.id,page,width).unwrap()==e.render_page(&z.id,page,width).unwrap(),"page {page}/width {width}: {actual:?}");}}e.close_document(&a.id).unwrap();e.close_document(&z.id).unwrap();
}
fn expected_transform(source:&Path,path:&Path,rotation:i32){
    let mut pdf=lopdf::Document::load(source).unwrap();let page=pdf.get_pages()[&1];
    let mut content=lopdf::content::Content::decode_strict(&pdf.get_page_content_with_limit(page,1024*1024).unwrap()).unwrap();
    let (sin,cos)=(-30f64).to_radians().sin_cos();let(a,b,c,d)=(24.*0.7*cos,24.*0.7*sin,-24.*0.8*sin,24.*0.8*cos);
    let(dx,dy)=match rotation{0=>(10.,5.),90=>(-5.,10.),180=>(-10.,-5.),270=>(5.,-10.),_=>unreachable!()};
    content.operations[5].operands=vec![a.into(),b.into(),c.into(),d.into(),(52.+(24.-a-c)/2.+dx).into(),(140.+(24.-b-d)/2.+dy).into()];
    let id=pdf.add_object(lopdf::Stream::new(lopdf::dictionary!{},content.encode().unwrap()));pdf.get_dictionary_mut(page).unwrap().set("Contents",id);pdf.save(path).unwrap();
}

#[test]
fn public_graph_fixture_is_sound_before_image_edits(){let t=tempfile::tempdir().unwrap();let p=t.path().join("source.pdf");fixture::fixture(&p,0,1.,3);fixture::add_graph(&p);fixture::assert_graph(&p);assert_eq!(inspect(&p,None)["totalImages"],3);}

#[test]
fn image_publication_does_not_authorize_tagged_content_or_generic_page_grafting(){
    let t=tempfile::tempdir().unwrap();let e=engine();
    for case in 0..6 {
        let parent=t.path().join(format!("ownership{case}"));fs::create_dir(&parent).unwrap();
        let source=parent.join("source.pdf");fixture::fixture(&source,0,1.,3);fixture::add_graph(&source);
        let mut pdf=lopdf::Document::load(&source).unwrap();let page=pdf.get_pages()[&1];
        match case {
            0=>{pdf.get_dictionary_mut(page).unwrap().set("StructParents",1);},
            1=>{let resources=pdf.get_dictionary(page).unwrap().get(b"Resources").unwrap().as_dict().unwrap();let id=resources.get(b"XObject").unwrap().as_dict().unwrap().get(b"Shared").unwrap().as_reference().unwrap();let s=pdf.get_object_mut(id).unwrap().as_stream_mut().unwrap();s.content=b"/Figure <</MCID 1>> BDC /Im Do EMC".to_vec();s.dict.set("Length",s.content.len()as i64);},
            2=>{let resources=pdf.get_dictionary(page).unwrap().get(b"Resources").unwrap().as_dict().unwrap();let id=resources.get(b"XObject").unwrap().as_dict().unwrap().get(b"Im").unwrap().as_reference().unwrap();pdf.get_object_mut(id).unwrap().as_stream_mut().unwrap().dict.set("StructParent",1);},
            3=>{let root=pdf.catalog().unwrap().get(b"StructTreeRoot").unwrap().as_reference().unwrap();let span=pdf.get_dictionary(root).unwrap().get(b"K").unwrap().as_array().unwrap()[0].as_reference().unwrap();pdf.get_dictionary_mut(span).unwrap().set("Pg",page);},
            5=>{
                use lopdf::{dictionary,Object,Stream};
                let image=pdf.add_object(Stream::new(dictionary!{"Type"=>"XObject","Subtype"=>"Image","Width"=>1,"Height"=>1,"ColorSpace"=>"DeviceRGB","BitsPerComponent"=>8,"StructParent"=>7},vec![80,40,160]));
                let sibling=pdf.get_pages()[&2];
                for target in [page,sibling]{pdf.get_dictionary_mut(target).unwrap().get_mut(b"Resources").unwrap().as_dict_mut().unwrap().get_mut(b"XObject").unwrap().as_dict_mut().unwrap().set("TaggedSibling",image);}
                let bytes=pdf.get_page_content_with_limit(sibling,1024*1024).unwrap();let mut painted=bytes;painted.extend_from_slice(b" q 10 0 0 10 160 100 cm /TaggedSibling Do Q");let content=pdf.add_object(Stream::new(dictionary!{},painted));pdf.get_dictionary_mut(sibling).unwrap().set("Contents",content);
                let root=pdf.catalog().unwrap().get(b"StructTreeRoot").unwrap().as_reference().unwrap();
                let figure=pdf.add_object(dictionary!{"Type"=>"StructElem","S"=>"Figure","P"=>root,"Pg"=>sibling,"K"=>dictionary!{"Type"=>"OBJR","Pg"=>sibling,"Obj"=>image}});
                pdf.get_dictionary_mut(root).unwrap().get_mut(b"K").unwrap().as_array_mut().unwrap().push(figure.into());
                let parents=pdf.get_dictionary(root).unwrap().get(b"ParentTree").unwrap().as_reference().unwrap();pdf.get_dictionary_mut(parents).unwrap().get_mut(b"Nums").unwrap().as_array_mut().unwrap().extend([Object::Integer(7),figure.into()]);
            },
            _=>{},
        }
        pdf.save(&source).unwrap();let original=fs::read(&source).unwrap();
        if case==4 {
            let incoming=parent.join("incoming.pdf");fixture::fixture(&incoming,0,1.,3);
            let a=e.open_document(&source).unwrap();let b=e.open_document(&incoming).unwrap();
            assert!(e.replace_page_content(&a.id,0,&b.id,0).is_err());
            e.close_document(&a.id).unwrap();e.close_document(&b.id).unwrap();
        }else{
            let selected=inspect(&source,None);let request=edit(&selected["images"][1]["selectionId"],json!({"kind":"transform","transform":transform()}));
            let result=preview(&source,&request,&parent,None,None);assert_eq!(result.0,1,"ownership case{case}");
            assert_eq!(fs::read_dir(&parent).unwrap().count(),2,"ownership case{case} published a bundle");
        }
        assert_eq!(fs::read(&source).unwrap(),original);
    }
}

#[test]
fn shared_image_transform_preview_save_reopen_preserves_full_source_graph(){
    let t=tempfile::tempdir().unwrap();let e=engine();
    for rotation in [0,90,180,270]{
        let parent=t.path().join(format!("r{rotation}"));fs::create_dir(&parent).unwrap();let source=parent.join("source.pdf");fixture::fixture(&source,rotation,1.7,3);fixture::add_graph(&source);let bytes=fs::read(&source).unwrap();
        let before=inspect(&source,None);let request=edit(&before["images"][1]["selectionId"],json!({"kind":"transform","transform":{"deltaX":17,"deltaY":-8.5,"scaleX":0.7,"scaleY":0.8,"rotationDegrees":30}}));
        let bundle=ok(preview(&source,&request,&parent,None,None));let manifest:Value=serde_json::from_slice(&fs::read(Path::new(bundle["folder"].as_str().unwrap()).join("manifest.json")).unwrap()).unwrap();assert_eq!(manifest["version"],7);assert_eq!(manifest["image"]["action"]["kind"],request["action"]["kind"]);for key in ["deltaX","deltaY","scaleX","scaleY","rotationDegrees"]{assert_eq!(manifest["image"]["action"]["transform"][key].as_f64(),request["action"]["transform"][key].as_f64());}
        let output=parent.join("edited.pdf");save(&bundle,&output);let golden=parent.join("golden.pdf");expected_transform(&source,&golden,rotation);assert_pages(&e,&output,&golden);fixture::assert_graph(&output);assert_eq!(fs::read(&source).unwrap(),bytes);
    }
}

fn expected_action(source:&Path,path:&Path,kind:&str){
    use lopdf::{content::{Content,Operation},dictionary,Object,Stream};
    let mut pdf=lopdf::Document::load(source).unwrap();let page=pdf.get_pages()[&1];let mut content=Content::decode_strict(&pdf.get_page_content_with_limit(page,1024*1024).unwrap()).unwrap();
    if kind=="remove" {content.operations.drain(4..8);}else if kind=="crop"{
        let draw=content.operations[6].clone();content.operations.splice(6..7,[Operation::new("q",vec![]),Operation::new("re",vec![0.25.into(),0.25.into(),0.5.into(),0.5.into()]),Operation::new("W",vec![]),Operation::new("n",vec![]),draw,Operation::new("Q",vec![])]);
    }else{
        let mask=pdf.add_object(Stream::new(dictionary!{"Type"=>"XObject","Subtype"=>"Image","Width"=>4,"Height"=>2,"BitsPerComponent"=>8,"ColorSpace"=>"DeviceGray","Interpolate"=>false},vec![128;8]));
        let image=pdf.add_object(Stream::new(dictionary!{"Type"=>"XObject","Subtype"=>"Image","Width"=>4,"Height"=>2,"BitsPerComponent"=>8,"ColorSpace"=>"DeviceRGB","Interpolate"=>false,"SMask"=>mask},[40u8,80,160].repeat(8)));
        pdf.get_dictionary_mut(page).unwrap().get_mut(b"Resources").unwrap().as_dict_mut().unwrap().get_mut(b"XObject").unwrap().as_dict_mut().unwrap().set("Authored",image);
        let matrix:[f64;6]=match kind{"fit"=>[1.,0.,0.,0.5,0.,0.25],"fill"=>[2.,0.,0.,1.,-0.5,0.],"stretch"=>[1.,0.,0.,1.,0.,0.],_=>unreachable!()};
        content.operations.splice(6..7,[Operation::new("q",vec![]),Operation::new("re",vec![0.into(),0.into(),1.into(),1.into()]),Operation::new("W",vec![]),Operation::new("n",vec![]),Operation::new("cm",matrix.into_iter().map(|n|Object::Real(n as f32)).collect()),Operation::new("Do",vec![Object::Name(b"Authored".to_vec())]),Operation::new("Q",vec![])]);
    }
    let id=pdf.add_object(Stream::new(dictionary!{},content.encode().unwrap()));pdf.get_dictionary_mut(page).unwrap().set("Contents",id);pdf.save(path).unwrap();
}

#[test]
fn shared_image_crop_uncrop_and_removal_keep_siblings_and_source_graph(){
    let t=tempfile::tempdir().unwrap();let e=engine();let parent=t.path().join("adjust");fs::create_dir(&parent).unwrap();let source=parent.join("source.pdf");fixture::fixture(&source,0,1.,3);fixture::add_graph(&source);let bytes=fs::read(&source).unwrap();
    let selected=inspect(&source,None);let request=edit(&selected["images"][1]["selectionId"],json!({"kind":"adjust","transform":transform(),"crop":{"left":0.25,"top":0.25,"right":0.75,"bottom":0.75}}));
    let bundle=ok(preview(&source,&request,&parent,None,None));let cropped=parent.join("cropped.pdf");save(&bundle,&cropped);let golden=parent.join("crop-golden.pdf");expected_action(&source,&golden,"crop");assert_pages(&e,&cropped,&golden);fixture::assert_graph(&cropped);
    let after=inspect(&cropped,None);assert_eq!(after["totalImages"],3);assert_ne!(after["images"][1]["selectionId"],selected["images"][1]["selectionId"]);assert_eq!(after["images"][1]["crop"]["left"],0.25);
    let request=edit(&after["images"][1]["selectionId"],json!({"kind":"adjust","transform":transform(),"crop":{"left":0,"top":0,"right":1,"bottom":1}}));
    let bundle=ok(preview(&cropped,&request,&parent,None,None));let uncropped=parent.join("uncropped.pdf");save(&bundle,&uncropped);assert_pages(&e,&uncropped,&source);fixture::assert_graph(&uncropped);
    let selected=inspect(&uncropped,None);let request=edit(&selected["images"][1]["selectionId"],json!({"kind":"remove"}));let bundle=ok(preview(&uncropped,&request,&parent,None,None));let removed=parent.join("removed.pdf");save(&bundle,&removed);expected_action(&source,&golden,"remove");assert_pages(&e,&removed,&golden);assert_eq!(inspect(&removed,None)["totalImages"],2);fixture::assert_graph(&removed);assert_eq!(fs::read(&source).unwrap(),bytes);
}

#[test]
fn authorized_alpha_replacement_fit_fill_and_stretch_are_occurrence_specific(){
    let t=tempfile::tempdir().unwrap();let e=engine();let asset=t.path().join("replacement.png");image::RgbaImage::from_pixel(4,2,image::Rgba([40,80,160,128])).save(&asset).unwrap();let asset_bytes=fs::read(&asset).unwrap();let image_id=Sha256::digest(&asset_bytes).iter().map(|b|format!("{b:02x}")).collect::<String>();
    for mode in ["fit","fill","stretch"]{
        let parent=t.path().join(mode);fs::create_dir(&parent).unwrap();let source=parent.join("source.pdf");fixture::fixture(&source,0,1.,3);fixture::add_graph(&source);let bytes=fs::read(&source).unwrap();let selected=inspect(&source,None);
        let request=edit(&selected["images"][1]["selectionId"],json!({"kind":"replace","imageId":image_id,"fitMode":mode}));let bundle=ok(preview(&source,&request,&parent,Some(&asset),None));assert_eq!(bundle["image"]["replacementAsset"]["imageId"],image_id);assert_eq!(bundle["image"]["replacementAsset"]["hasAlpha"],true);
        let output=parent.join("replaced.pdf");save(&bundle,&output);let golden=parent.join("golden.pdf");expected_action(&source,&golden,mode);assert_pages(&e,&output,&golden);fixture::assert_graph(&output);assert_eq!(inspect(&output,None)["totalImages"],3);assert_eq!(fs::read(&source).unwrap(),bytes);
    }
    assert_eq!(fs::read(&asset).unwrap(),asset_bytes);
}

#[test]
fn image_noop_retains_ciphertext_and_does_not_bypass_native_permissions(){
    let t=tempfile::tempdir().unwrap();let plain=t.path().join("plain.pdf");fixture::fixture(&plain,0,1.,3);fixture::add_graph(&plain);let original=fs::read(&plain).unwrap();
    for writable in [true,false]{let parent=t.path().join(if writable{"write"}else{"read"});fs::create_dir(&parent).unwrap();let source=parent.join("protected.pdf");let rights=if writable{lopdf::encryption::Permissions::MODIFIABLE}else{lopdf::encryption::Permissions::PRINTABLE};let bytes=protected::encrypt(&original,rights);fs::write(&source,&bytes).unwrap();
        // An owner-inspected ID is not permission to edit with a reader credential.
        let selected=inspect(&source,Some("owner"));let request=edit(&selected["images"][1]["selectionId"],json!({"kind":"transform","transform":transform()}));
        let reply=preview(&source,&request,&parent,None,Some("reader"));
        if writable{let bundle=ok(reply);let output=parent.join("noop.pdf");save(&bundle,&output);assert_eq!(fs::read(&output).unwrap(),bytes);}else{assert_eq!(reply.0,1);let error:Value=serde_json::from_slice(&reply.2).unwrap();assert_eq!(error["error"]["code"],"permission_denied");assert_eq!(fs::read_dir(&parent).unwrap().count(),2);}
        assert_eq!(fs::read(&source).unwrap(),bytes);
    }
}

#[test]
fn malformed_stale_and_unauthorized_image_requests_publish_no_bundle(){
    let t=tempfile::tempdir().unwrap();let source=t.path().join("source.pdf");fixture::fixture(&source,0,1.,3);let selected=inspect(&source,None);
    let base=edit(&selected["images"][1]["selectionId"],json!({"kind":"transform","transform":transform()}));
    for case in 0..10{let parent=t.path().join(format!("bad{case}"));fs::create_dir(&parent).unwrap();let mut request=base.clone();match case{0=>request["version"]=json!(2),1=>request["extra"]=json!(true),2=>request["action"]["transform"]["scaleX"]=json!(0),3=>request["action"]["extra"]=json!(true),4=>request["selectionId"]=json!(format!("image-v1-{}","0".repeat(64))),5=>request["page"]=json!(2),6=>request["action"]=json!({"kind":"adjust","transform":transform(),"crop":{"left":0,"top":0,"right":0,"bottom":1}}),7=>request["action"]=json!({"kind":"replace","imageId":"0".repeat(64),"fitMode":"stretch"}),8=>request["action"]=Value::Null,_=>request["action"]=json!({"kind":"remove","path":"untrusted.png"})}
        let reply=preview(&source,&request,&parent,None,None);assert_eq!(reply.0,1,"case{case}:{}",String::from_utf8_lossy(&reply.2));assert!(reply.1.is_empty());assert_eq!(fs::read_dir(&parent).unwrap().count(),1,"case{case} published partial state");
    }
}

#[test]
fn image_manifest_and_file_tampering_are_rejected_without_overwriting(){
    let t=tempfile::tempdir().unwrap();let source=t.path().join("source.pdf");fixture::fixture(&source,0,1.,3);let selected=inspect(&source,None);let request=edit(&selected["images"][1]["selectionId"],json!({"kind":"transform","transform":transform()}));
    let bundle=ok(preview(&source,&request,t.path(),None,None));let folder=Path::new(bundle["folder"].as_str().unwrap());let path=folder.join("manifest.json");let bytes=fs::read(&path).unwrap();let original:Value=serde_json::from_slice(&bytes).unwrap();let output=t.path().join("bad.pdf");
    for case in 0..12{let mut value=original.clone();match case{0=>value["version"]=json!(1),1=>{value.as_object_mut().unwrap().remove("image");},2=>value["image"]=Value::Null,3=>value["image"]["action"]["transform"]["scaleY"]=json!(0),4=>value["image"]["oldImage"]["pixelWidth"]=json!(0),5=>value["oldText"]=json!("unrelated"),6=>value["replacement"]=json!("unrelated"),7=>value["form"]=json!({"oldValue":{"kind":"toggle","checked":false},"value":{"kind":"toggle","checked":true}}),8=>value["image"]["oldImage"]["corners"][0]["extra"]=json!(true),9=>value["selectionId"]=json!(format!("text-v1-{}","a".repeat(64))),10=>value["version"]=json!(6),_=>value["image"]["replacementAsset"]=Value::Null}
        let encoded=serde_json::to_vec(&value).unwrap();fs::write(&path,&encoded).unwrap();let hash=Sha256::digest(&encoded).iter().map(|b|format!("{b:02x}")).collect::<String>();let reply=invoke(vec!["save-text-preview".into(),folder.as_os_str().to_owned(),"--manifest-sha256".into(),hash.into(),"--out".into(),output.as_os_str().to_owned()],None);assert_eq!(reply.0,1,"mutation{case}");assert!(!output.exists());
    }
    fs::write(&path,&bytes).unwrap();fs::write(folder.join("after.png"),b"changed preview image").unwrap();let reply=invoke(vec!["save-text-preview".into(),folder.as_os_str().to_owned(),"--manifest-sha256".into(),bundle["manifestSha256"].as_str().unwrap().into(),"--out".into(),output.as_os_str().to_owned()],None);assert_eq!(reply.0,1);assert!(!output.exists());
}

#[test]
fn image_request_byte_limit_is_checked_before_bundle_publication(){
    let t=tempfile::tempdir().unwrap();let source=t.path().join("source.pdf");fixture::fixture(&source,0,1.,3);let selected=inspect(&source,None);let request=edit(&selected["images"][1]["selectionId"],json!({"kind":"transform","transform":transform()}));
    let mut bytes=serde_json::to_vec(&request).unwrap();bytes.resize(32*1024,b' ');
    for extra in [false,true]{let parent=t.path().join(if extra{"oversize"}else{"exact"});fs::create_dir(&parent).unwrap();let file=parent.join("edit.json");if extra{bytes.push(b' ');}fs::write(&file,&bytes).unwrap();let result=invoke(vec!["preview-image".into(),source.as_os_str().to_owned(),"--request".into(),file.into_os_string(),"--out-dir".into(),parent.as_os_str().to_owned()],None);if extra{assert_eq!(result.0,1);assert_eq!(fs::read_dir(&parent).unwrap().count(),1);}else{ok(result);}}
}

#[cfg(windows)]
#[test]
fn image_preview_save_preserves_native_non_unicode_parent_paths(){
    use std::os::windows::ffi::OsStringExt;
    let t=tempfile::tempdir().unwrap();let mut name:Vec<u16>="native-".encode_utf16().collect();name.push(0xd800);let parent=t.path().join(OsString::from_wide(&name));fs::create_dir(&parent).unwrap();let source=parent.join("source.pdf");fixture::fixture(&source,0,1.,3);let original=fs::read(&source).unwrap();let selected=inspect(&source,None);let request=edit(&selected["images"][1]["selectionId"],json!({"kind":"transform","transform":transform()}));let bundle=ok(preview(&source,&request,&parent,None,None));assert!(bundle["folder"].is_null());assert_eq!(bundle["folderNative"]["encoding"],"windows-utf16");let units:Vec<u16>=bundle["folderNative"]["units"].as_array().unwrap().iter().map(|n|n.as_u64().unwrap()as u16).collect();let folder=PathBuf::from(OsString::from_wide(&units));let output=parent.join("saved.pdf");let saved=ok(invoke(vec!["save-text-preview".into(),folder.into_os_string(),"--manifest-sha256".into(),bundle["manifestSha256"].as_str().unwrap().into(),"--out".into(),output.as_os_str().to_owned()],None));assert!(saved["path"].is_null());assert_eq!(saved["pathNative"]["encoding"],"windows-utf16");assert_eq!(fs::read(output).unwrap(),original);assert_eq!(fs::read(source).unwrap(),original);
}
