use folio_engine::cli;
use serde_json::Value;
use std::{ffi::OsString,path::{Path,PathBuf}};
#[path="support/automation_image_fixture.rs"]mod image_fixture;
#[path="support/protected_fixture.rs"]mod protected_fixture;

fn root()->PathBuf{PathBuf::from(env!("CARGO_MANIFEST_DIR")).parent().unwrap().to_owned()}
fn invoke(args:Vec<OsString>)->(i32,Vec<u8>,Vec<u8>){let(mut out,mut err)=(Vec::new(),Vec::new());let code=cli::run(args,std::io::empty(),&mut out,&mut err);(code,out,err)}
fn inspect(path:&Path,page:&str,offset:&str)->(i32,Vec<u8>,Vec<u8>){invoke(vec!["inspect-images".into(),path.as_os_str().to_owned(),"--page".into(),page.into(),"--offset".into(),offset.into(),"--engine".into(),root().join("src-tauri/resources/pdfium/pdfium.dll").into_os_string()])}
fn success(reply:(i32,Vec<u8>,Vec<u8>))->Value{assert_eq!(reply.0,0,"{}",String::from_utf8_lossy(&reply.2));assert!(reply.2.is_empty());let value:Value=serde_json::from_slice(&reply.1).unwrap();assert_eq!(value["ok"],true);value["result"].clone()}

#[test]
fn authorized_image_catalog_works_without_loading_pdfium(){
    let path=root().join("tests/fixtures/image-assets/rgb-tiny.png");
    let result=success(invoke(vec!["images".into(),"--image".into(),path.clone().into_os_string(),"--image".into(),path.into_os_string()]));
    let images=result["images"].as_array().unwrap();assert_eq!(images.len(),1);assert_eq!(images[0]["inputIndexes"],serde_json::json!([1,2]));
    assert_eq!(images[0]["mimeType"],"image/png");assert_eq!(images[0]["imageId"].as_str().unwrap().len(),64);
}

#[test]
fn fresh_cli_engines_keep_stable_distinct_source_image_ids_and_physical_geometry(){
    let folder=tempfile::tempdir().unwrap();let path=folder.path().join("source.pdf");image_fixture::fixture(&path,90,1.7,3);
    let original=std::fs::read(&path).unwrap();let first=success(inspect(&path,"1","0"));let second=success(inspect(&path,"1","0"));
    assert_eq!(first,second);assert_eq!(first["coordinateSpace"],"displayed-page-points");assert_eq!(first["totalImages"],3);
    assert!(first["nextOffset"].is_null());assert_eq!(first["width"],340.);assert_eq!(first["height"],340.);
    let images=first["images"].as_array().unwrap();assert_eq!(images.len(),3);
    let ids=images.iter().map(|r|r["selectionId"].as_str().unwrap()).collect::<std::collections::BTreeSet<_>>();assert_eq!(ids.len(),3);
    for value in images{assert!(value["selectionId"].as_str().unwrap().starts_with("image-v1-"));assert_eq!(value["pixelWidth"],2);assert!(value.get("objectPath").is_none());assert!((value["bounds"]["width"].as_f64().unwrap()-40.8).abs()<0.001);}
    assert_eq!(std::fs::read(&path).unwrap(),original);
    assert_eq!(success(inspect(&path,"1","3"))["images"],serde_json::json!([]));
    for(page,offset)in[("0","0"),("3","0"),("1","4")] {assert_ne!(inspect(&path,page,offset).0,0);}
}

#[test]
fn image_inspection_paginates_without_silently_losing_shared_occurrences(){
    let folder=tempfile::tempdir().unwrap();let path=folder.path().join("many.pdf");image_fixture::fixture(&path,0,1.,26);
    let first=success(inspect(&path,"1","0"));assert_eq!(first["totalImages"],26);assert_eq!(first["images"].as_array().unwrap().len(),25);assert_eq!(first["nextOffset"],25);
    let last=success(inspect(&path,"1","25"));assert_eq!(last["images"].as_array().unwrap().len(),1);assert!(last["nextOffset"].is_null());
    let id=last["images"][0]["selectionId"].as_str().unwrap();assert!(!first["images"].as_array().unwrap().iter().any(|r|r["selectionId"]==id));
}

#[test]
fn catalog_and_inspection_reject_malformed_or_unrelated_arguments(){
    for args in [vec!["images"],vec!["images","--font","x"],vec!["images","--image"],
        vec!["inspect-images","x.pdf"],vec!["inspect-images","x.pdf","--page","1","--font","x"],
        vec!["inspect-images","x.pdf","--page","1","--page","2"],
        vec!["inspect-images","x.pdf","--page","1","--offset","100001"]]{
        let reply=invoke(args.into_iter().map(OsString::from).collect());assert_eq!(reply.0,2);assert!(reply.1.is_empty());
    }
    let mut args=vec![OsString::from("images")];let image=root().join("tests/fixtures/image-assets/rgb-tiny.png");
    for _ in 0..17{args.push("--image".into());args.push(image.clone().into_os_string());}
    assert_eq!(invoke(args).0,2);
}

#[test]
fn inspection_retains_native_permissions_and_original_ciphertext(){
    let folder=tempfile::tempdir().unwrap();let path=folder.path().join("protected.pdf");image_fixture::fixture(&path,0,1.,3);
    let plain=std::fs::read(&path).unwrap();
    for (rights,allowed)in[(lopdf::encryption::Permissions::PRINTABLE,false),(lopdf::encryption::Permissions::MODIFIABLE,true)]{
        let bytes=protected_fixture::encrypt(&plain,rights);std::fs::write(&path,&bytes).unwrap();
        let args=vec![OsString::from("inspect-images"),path.clone().into_os_string(),"--page".into(),"1".into(),"--engine".into(),root().join("src-tauri/resources/pdfium/pdfium.dll").into_os_string(),"--password-stdin".into()];
        let(mut out,mut err)=(Vec::new(),Vec::new());let code=cli::run(args,b"reader\n".as_slice(),&mut out,&mut err);
        if allowed{assert_eq!(success((code,out,err))["totalImages"],3);}else{assert_eq!(code,1);assert!(out.is_empty());let failure:Value=serde_json::from_slice(&err).unwrap();assert_eq!(failure["error"]["code"],"permission_denied");}
        assert_eq!(std::fs::read(&path).unwrap(),bytes);
    }
}

#[test]
fn source_only_metadata_changes_invalidate_image_selections(){
    let folder=tempfile::tempdir().unwrap();let path=folder.path().join("source.pdf");image_fixture::fixture(&path,0,1.,3);
    let first=success(inspect(&path,"1","0"));let mut pdf=lopdf::Document::load(&path).unwrap();
    let info=pdf.add_object(lopdf::dictionary!{"Title"=>lopdf::Object::string_literal("Changed source metadata")});pdf.trailer.set("Info",info);pdf.save(&path).unwrap();
    let after=success(inspect(&path,"1","0"));assert_ne!(first["sourceFingerprint"],after["sourceFingerprint"]);
    for i in 0..3{assert_eq!(first["images"][i]["bounds"],after["images"][i]["bounds"]);assert_ne!(first["images"][i]["selectionId"],after["images"][i]["selectionId"]);}
}
