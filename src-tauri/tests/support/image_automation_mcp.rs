use super::*;
#[path="automation_image_fixture.rs"]mod fixture;
#[path="protected_fixture.rs"]mod protected;

fn identity()->Value{json!({"deltaX":0,"deltaY":0,"scaleX":1,"scaleY":1,"rotationDegrees":0})}

#[test]
fn image_request_ids_and_protocol_errors_stay_bounded_in_both_protocols(){
    for legacy in [false,true]{
        let t=tempfile::tempdir().unwrap();let source=t.path().join("source.pdf");fixture::fixture(&source,0,1.,3);let out=t.path().join("out");std::fs::create_dir(&out).unwrap();let mut s=Session::start(&source,&out);
        if legacy{s.send(json!({"jsonrpc":"2.0","id":0,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"image-id-test","version":"1"}}}));s.receive();s.send(json!({"jsonrpc":"2.0","method":"notifications/initialized"}));}
        for id in ["x".repeat(300000),"é\\\"".repeat(45000),"x".repeat(64*1024-1)]{
            let mut params=json!({"name":"folio_list_images","arguments":{}});if !legacy{params["_meta"]=meta();}let request=json!({"jsonrpc":"2.0","id":id,"method":"tools/call","params":params});assert!(serde_json::to_vec(&request).unwrap().len()<512*1024);s.send(request);let reply=s.receive();assert!(reply["id"].is_null());assert_eq!(reply["error"]["code"],-32600);assert!(serde_json::to_vec(&reply).unwrap().len()+1<=256*1024);
        }
        let accepted="x".repeat(64*1024-2);let mut params=json!({"name":"folio_inspect_images","arguments":{"documentId":"document-1","page":0}});if !legacy{params["_meta"]=meta();}s.send(json!({"jsonrpc":"2.0","id":accepted,"method":"tools/call","params":params}));let reply=s.receive();assert_eq!(reply["id"],accepted);assert_eq!(reply["result"]["isError"],true);assert!(serde_json::to_vec(&reply).unwrap().len()+1<=256*1024);
        let params=json!({"name":"folio_list_images","arguments":{},"_meta":{"io.modelcontextprotocol/protocolVersion":"x".repeat(300000),"io.modelcontextprotocol/clientCapabilities":{}}});s.send(json!({"jsonrpc":"2.0","id":42,"method":"tools/call","params":params}));let reply=s.receive();assert_eq!(reply["id"],42);assert!(reply.get("error").is_some());assert!(serde_json::to_vec(&reply).unwrap().len()+1<=256*1024);
        assert_eq!(success(invoke(&mut s,99,"folio_list_images",json!({}),legacy))["images"],json!([]));s.stop();assert_eq!(std::fs::read_dir(&out).unwrap().count(),0);
    }
}
fn invoke(s:&mut Session,id:u32,name:&str,args:Value,legacy:bool)->Value{
    if legacy{s.send(json!({"jsonrpc":"2.0","id":id,"method":"tools/call","params":{"name":name,"arguments":args}}));let r=s.receive();assert_eq!(r["id"],id);r}else{call(s,id,name,args)}
}

#[test]
fn image_tools_are_discoverable_and_accept_only_declared_capabilities(){
    let t=tempfile::tempdir().unwrap();let source=t.path().join("source.pdf");fixture::fixture(&source,0,1.,3);let out=t.path().join("out");std::fs::create_dir(&out).unwrap();let mut s=Session::start(&source,&out);
    let listed=s.request(1,"tools/list",json!({}));let tools=listed["result"]["tools"].as_array().unwrap();
    for (name,read_only) in [("folio_list_images",true),("folio_inspect_images",true),("folio_preview_image",false)]{
        let tool=tools.iter().find(|v|v["name"]==name).expect("image tool must be advertised");assert_eq!(tool["annotations"]["readOnlyHint"],read_only);assert_eq!(tool["inputSchema"]["additionalProperties"],false);
    }
    assert_eq!(success(call(&mut s,2,"folio_list_images",json!({})))["images"],json!([]));
    for (i,args) in [json!({"documentId":"document-1","page":1,"path":"arbitrary.pdf"}),json!({"documentId":"document-1","page":1,"password":"secret"}),json!({"documentId":"document-1","page":1,"offset":5001}),json!({"documentId":"document-1","page":null})].into_iter().enumerate(){let reply=call(&mut s,10+i as u32,"folio_inspect_images",args);assert_eq!(reply["result"]["isError"],true,"case{i}: {reply}");assert_eq!(reply["result"]["structuredContent"]["error"]["code"],"invalid_arguments");}
    let inspected=success(call(&mut s,20,"folio_inspect_images",json!({"documentId":"document-1","page":1})));assert_eq!(inspected["totalImages"],3);
    for (i,action) in [json!({"kind":"replace","imageId":"0".repeat(64),"fitMode":"fit"}),json!({"kind":"transform","transform":{"deltaX":0,"deltaY":0,"scaleX":0,"scaleY":1,"rotationDegrees":0}}),json!({"kind":"remove","path":"untrusted.png"})].into_iter().enumerate(){
        let response=call(&mut s,30+i as u32,"folio_preview_image",json!({"documentId":"document-1","version":1,"page":1,"selectionId":inspected["images"][1]["selectionId"],"action":action}));assert!(response.get("error").is_some()||response["result"]["isError"]==true,"case{i}: {response}");
    }
    assert_eq!(success(call(&mut s,40,"folio_list_documents",json!({})))["previews"],json!([]));s.stop();assert_eq!(std::fs::read_dir(&out).unwrap().count(),0);
}

#[test]
fn image_asset_snapshots_apply_reinspect_and_save_across_both_protocols(){
    for legacy in [false,true]{
        let t=tempfile::tempdir().unwrap();let source=t.path().join("source.pdf");fixture::fixture(&source,90,1.7,3);fixture::add_graph(&source);let original=std::fs::read(&source).unwrap();let out=t.path().join("out");std::fs::create_dir(&out).unwrap();let asset=t.path().join("authorized.png");image::RgbaImage::from_pixel(4,2,image::Rgba([40,80,160,128])).save(&asset).unwrap();
        let mut s=Session::start_asset_options(&[&source],&out,&[],&[&asset],None);
        if legacy{s.send(json!({"jsonrpc":"2.0","id":0,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"image-test","version":"1"}}}));assert_eq!(s.receive()["result"]["protocolVersion"],"2025-11-25");s.send(json!({"jsonrpc":"2.0","method":"notifications/initialized"}));}
        let catalog=success(invoke(&mut s,1,"folio_list_images",json!({}),legacy));assert_eq!(catalog["images"][0]["inputIndexes"],json!([1]));let image_id=&catalog["images"][0]["imageId"];
        std::fs::write(&asset,b"changed after session authorization").unwrap();std::fs::remove_file(&asset).unwrap();
        let before=success(invoke(&mut s,2,"folio_inspect_images",json!({"documentId":"document-1","page":1}),legacy));let selection=&before["images"][1]["selectionId"];
        let preview=success(invoke(&mut s,3,"folio_preview_image",json!({"documentId":"document-1","version":1,"page":1,"selectionId":selection,"action":{"kind":"replace","imageId":image_id,"fitMode":"fit"}}),legacy));assert_eq!(preview["selectionId"],*selection);assert_eq!(preview["image"]["replacementAsset"]["imageId"],*image_id);assert!(preview.get("oldText").is_none());let first_png=preview["after"].as_str().unwrap().to_owned();
        let applied=success(invoke(&mut s,4,"folio_apply_preview",json!({"previewId":preview["previewId"]}),legacy));let after=success(invoke(&mut s,5,"folio_inspect_images",json!({"documentId":applied["documentId"],"page":1}),legacy));assert_eq!(after["totalImages"],3);assert_ne!(after["images"][1]["selectionId"],*selection);
        assert_eq!(success(invoke(&mut s,6,"folio_inspect_images",json!({"documentId":"document-1","page":1}),legacy)),before);
        let stale=invoke(&mut s,7,"folio_preview_image",json!({"documentId":applied["documentId"],"version":1,"page":1,"selectionId":selection,"action":{"kind":"remove"}}),legacy);assert_eq!(stale["result"]["isError"],true);
        let next=success(invoke(&mut s,8,"folio_preview_image",json!({"documentId":applied["documentId"],"version":1,"page":1,"selectionId":after["images"][1]["selectionId"],"action":{"kind":"transform","transform":{"deltaX":10,"deltaY":0,"scaleX":1,"scaleY":1,"rotationDegrees":0}}}),legacy));let saved=success(invoke(&mut s,9,"folio_save_preview",json!({"previewId":next["previewId"]}),legacy));assert_eq!(saved["sha256"],next["candidateSha256"]);if let Some(root)=std::env::var_os("FOLIO_IMAGE_AUDIT_OUTPUT"){let root=std::path::PathBuf::from(root);let name=if legacy{"mcp-legacy"}else{"mcp-modern"};std::fs::write(root.join(format!("{name}.source.pdf")),&original).unwrap();std::fs::write(root.join(format!("{name}.output.pdf")),std::fs::read(saved["path"].as_str().unwrap()).unwrap()).unwrap();}fixture::assert_graph(Path::new(saved["path"].as_str().unwrap()));
        success(invoke(&mut s,10,"folio_close_document",json!({"documentId":applied["documentId"]}),legacy));let again=success(invoke(&mut s,11,"folio_apply_preview",json!({"previewId":next["previewId"]}),legacy));assert_ne!(again["documentId"],applied["documentId"]);
        success(invoke(&mut s,12,"folio_discard_preview",json!({"previewId":preview["previewId"]}),legacy));assert!(!Path::new(&first_png).exists());let last_png=next["after"].as_str().unwrap().to_owned();s.stop();assert!(!Path::new(&last_png).exists());assert!(Path::new(saved["path"].as_str().unwrap()).exists());assert_eq!(std::fs::read(&source).unwrap(),original);
    }
}

#[test]
fn image_preview_apply_preserves_launch_credentials_and_reader_restrictions(){
    let t=tempfile::tempdir().unwrap();let plain=t.path().join("plain.pdf");fixture::fixture(&plain,0,1.,3);fixture::add_graph(&plain);let original=std::fs::read(&plain).unwrap();
    for writable in [true,false]{
        let dir=t.path().join(if writable{"write"}else{"read"});std::fs::create_dir(&dir).unwrap();let source=dir.join("source.pdf");let bytes=protected::encrypt(&original,if writable{lopdf::encryption::Permissions::MODIFIABLE}else{lopdf::encryption::Permissions::PRINTABLE});std::fs::write(&source,&bytes).unwrap();let out=dir.join("out");std::fs::create_dir(&out).unwrap();let credentials=dir.join("credentials.json");std::fs::write(&credentials,b"[\"reader\"]").unwrap();let mut s=Session::start_asset_options(&[&source],&out,&[],&[],Some(&credentials));
        let selected=call(&mut s,1,"folio_inspect_images",json!({"documentId":"document-1","page":1}));
        if writable{let selected=success(selected);let bundle=success(call(&mut s,2,"folio_preview_image",json!({"documentId":"document-1","version":1,"page":1,"selectionId":selected["images"][1]["selectionId"],"action":{"kind":"transform","transform":identity()}})));let saved=success(call(&mut s,3,"folio_save_preview",json!({"previewId":bundle["previewId"]})));assert_eq!(std::fs::read(saved["path"].as_str().unwrap()).unwrap(),bytes);let applied=success(call(&mut s,4,"folio_apply_preview",json!({"previewId":bundle["previewId"]})));assert_eq!(success(call(&mut s,5,"folio_inspect_images",json!({"documentId":applied["documentId"],"page":1})))["totalImages"],3);
        }else{assert_eq!(selected["result"]["isError"],true);}
        s.stop();assert_eq!(std::fs::read(&source).unwrap(),bytes);
    }
}
