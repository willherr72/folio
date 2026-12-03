use super::*;
use lopdf::{dictionary,Document,Object,Stream};
#[path="../tests/support/protected_fixture.rs"]mod protected_fixture;

fn fixture(text:&str,unit:f32)->Vec<u8>{
    let mut pdf=Document::with_version("1.7");let parent=pdf.new_object_id();
    let font=pdf.add_object(dictionary!{"Type"=>"Font","Subtype"=>"Type1","BaseFont"=>"Helvetica"});
    let content=pdf.add_object(Stream::new(dictionary!{},format!("BT /F1 12 Tf 30 330 Td ({text}) Tj ET BT /F1 12 Tf 30 130 Td (Alpha hidden) Tj ET").into_bytes()));
    let page=pdf.add_object(dictionary!{"Type"=>"Page","Parent"=>parent,"UserUnit"=>Object::Real(unit),"MediaBox"=>vec![0.into(),0.into(),400.into(),500.into()],"Resources"=>dictionary!{"Font"=>dictionary!{"F1"=>font}},"Contents"=>content});
    pdf.objects.insert(parent,dictionary!{"Type"=>"Pages","Count"=>1,"Kids"=>vec![Object::Reference(page)]}.into());let root=pdf.add_object(dictionary!{"Type"=>"Catalog","Pages"=>parent});pdf.trailer.set("Root",root);crate::pdf_output::save(&mut pdf).unwrap()
}
fn runtime()->WorkerRuntime{WorkerRuntime::new(&PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("resources/pdfium/pdfium.dll"),Arc::new(FontRegistry::new())).unwrap()}
fn source(rt:&mut WorkerRuntime,unit:f32)->DocumentInfo{rt.register_generated_document(fixture("Alpha",unit),"Authored.pdf").unwrap()}
fn page(source:&str,id:&str,unit:f32)->PagePlan{PagePlan{id:id.into(),source_id:source.into(),page_index:0,width:400.*unit,height:500.*unit,rotation:90,crop:Some(AnnotationRect{x:10.*unit,y:100.*unit,width:380.*unit,height:150.*unit}),overlays:vec![]}}
fn added(text:&str)->Overlay{Overlay::Text(TextOverlay{id:"added".into(),x:40.,y:200.,text:text.into(),font_size:12.,font_name:TextFont::Helvetica,font_id:None,shaping:None,area:None,color:"#123456".into(),rotation:0})}
fn intent(query:&str,replacement:&str)->WorkspaceReplacementIntent{WorkspaceReplacementIntent{query:query.into(),replacement:replacement.into(),options:Default::default(),preserve_case:false,selected:None,scope_page_id:None,scope_page_ids:None}}
fn plan(rt:&mut WorkerRuntime,pages:&[PagePlan],intent:&WorkspaceReplacementIntent)->EngineResult<WorkspaceReplacementPlan>{rt.plan_workspace_replacement(pages,intent,&Default::default())}

#[test]
fn workspace_replacement_preserves_case_in_source_and_added_text() {
    let mut rt=runtime();
    let original=fixture("draft Draft DRAFT dRaFt",1.);
    let info=rt.register_generated_document(original.clone(),"Authored.pdf").unwrap();
    let mut current=page(&info.id,"page",1.);
    current.overlays.push(added("DRAFT Draft draft dRaFt"));
    let pages=[current];
    let mut request=intent("draft","brief");
    request.preserve_case=true;
    let plan=plan(&mut rt,&pages,&request).unwrap();
    assert!(plan.preserve_case && plan.can_apply);
    assert_eq!(plan.selected_count,8);
    assert_eq!(plan.native_edits[0].edit.replacement,"brief Brief BRIEF brief");
    assert_eq!(plan.overlay_edits[0].text.as_deref(),Some("BRIEF Brief brief brief"));
    let saved=rt.preview_workspace_replacement(&pages,&plan,&Default::default()).unwrap();
    assert_eq!(saved.sources.len(),1);
    assert!(rt.extract_text(&saved.sources[0].document.id,0).unwrap().contains("brief Brief BRIEF brief"));
    assert_eq!(saved.overlays[0].text.as_deref(),Some("BRIEF Brief brief brief"));
    let source=rt.document(&info.id).unwrap().bytes().unwrap();
    assert_eq!(source.as_ref(),original.as_slice());
    request.options.match_case=true;
    assert!(rt.plan_workspace_replacement(&pages,&request,&Default::default()).is_err());
}

#[test]
fn workspace_replacement_marks_exact_noops_in_pdf_and_added_text() {
    let mut rt=runtime();
    let info=rt.register_generated_document(fixture("draft dRaFt",1.),"Authored.pdf").unwrap();
    let mut current=page(&info.id,"page",1.);
    current.overlays.push(added("DRAFT dRaFt"));
    let pages=[current];
    let mut request=intent("draft","draft");
    request.preserve_case=true;
    let planned=plan(&mut rt,&pages,&request).unwrap();
    assert!(planned.can_apply);
    assert_eq!(planned.selected_count,4);
    let rows=serde_json::to_value(&planned.pages[0].matches).unwrap();
    let rows=rows.as_array().unwrap();
    assert_eq!(rows.iter().map(|row|row.get("unchanged").and_then(|value|value.as_bool())).collect::<Vec<_>>(),
        [Some(true),None,Some(true),None]);
    assert_eq!(planned.native_edits[0].edit.replacement,"draft draft");
    assert_eq!(planned.overlay_edits[0].text.as_deref(),Some("DRAFT draft"));

    request.selected=Some(vec![WorkspaceReplacementSelection{page_id:"page".into(),match_index:0},
        WorkspaceReplacementSelection{page_id:"page".into(),match_index:2}]);
    let noops=plan(&mut rt,&pages,&request).unwrap();
    assert!(!noops.can_apply && noops.blocked_count==0 && noops.affected_page_ids.is_empty());
}

#[test]
fn workspace_whole_text_piece_removal_exports_its_verified_paragraph_range() {
    let mut rt = runtime();
    let info = source(&mut rt, 1.);
    let pages = [page(&info.id, "page", 1.)];
    let result = plan(&mut rt, &pages, &intent("Alpha", "")).unwrap();
    assert!(!result.can_apply);
    assert!(result.native_edits.is_empty());
    assert_eq!(result.blocked_count, 1);
    let matches = &result.pages[0].matches;
    assert_eq!(matches.len(), 1);
    let [span] = matches[0].paragraph_spans.as_slice() else {
        panic!("Expected one verified source text span");
    };
    assert_eq!((span.object_index, span.start, span.end), (0, 0, 5));
    assert!(serde_json::to_value(&matches[0]).unwrap().get("blockerCode").is_none());
}

#[test]
fn workspace_replacement_reports_the_reason_for_an_attributed_unsupported_run() {
    let mut rt = runtime();
    let mut pdf = Document::load_mem(&fixture("Alpha", 1.)).unwrap();
    let page_id = pdf.get_pages()[&1];
    let stream_id = pdf.get_page_contents(page_id)[0];
    let stream = pdf.get_object_mut(stream_id).unwrap().as_stream_mut().unwrap();
    let content = String::from_utf8(stream.get_plain_content().unwrap()).unwrap();
    stream.set_plain_content(content.replacen("(Alpha) Tj", "1 Tr (Alpha) Tj", 1).into_bytes());
    let bytes = crate::pdf_output::save(&mut pdf).unwrap();
    let info = rt.register_generated_document(bytes, "Stroked.pdf").unwrap();
    let pages = [page(&info.id, "page", 1.)];
    let result = plan(&mut rt, &pages, &intent("Alpha", "Beta")).unwrap();
    let [row] = result.pages[0].matches.as_slice() else {
        panic!("Expected one visible match");
    };
    assert_eq!(row.blocker.as_deref(), Some("Invisible, clipped, stroked, or transparent text is not supported."));
    assert!(row.blocker_code.is_none());
    assert_eq!(result.blocked_count, 1);
    assert!(!result.can_apply && result.native_edits.is_empty());
}

#[test]
fn workspace_replacement_exports_font_blocker_and_routed_spans_for_checked_matches() {
    let mut rt=runtime();
    let info=rt.register_generated_document(fixture("Alpha Alpha",1.),"Authored.pdf").unwrap();
    let pages=[page(&info.id,"page",1.)];
    let result=plan(&mut rt,&pages,&intent("Alpha","Ω")).unwrap();
    let rows=&result.pages[0].matches;
    assert_eq!(rows.len(),2);
    for (row,start) in rows.iter().zip([0,6]) {
        let json=serde_json::to_value(row).unwrap();
        assert_eq!(json["blockerCode"],"missingFontCharacter");
        assert!(json["blocker"].as_str().unwrap().contains("U+03A9"));
        assert_eq!(json["paragraphSpans"],serde_json::json!([{ "objectIndex":0, "start":start, "end":start+5 }]));
    }
}

#[test]
fn workspace_replacement_split_match_identity_survives_object_renumbering() {
    let mut rt = runtime();
    let request = intent("Alpha Beta", "New text");
    let mut results = Vec::new();
    for (heading, second_x, expected) in [
        ("BT /F1 12 Tf 30 420 Td (Heading) Tj ET ", 62, vec![1, 2]),
        ("", 62, vec![0, 1]),
        ("", 65, vec![0, 1]),
    ] {
        let mut pdf = Document::load_mem(&fixture("Unused", 1.)).unwrap();
        let id = pdf.get_pages()[&1];
        let content = pdf.get_page_contents(id)[0];
        let operators = format!("{heading}BT /F1 12 Tf 30 330 Td (Alpha ) Tj ET BT /F1 12 Tf {second_x} 330 Td (Beta) Tj ET");
        pdf.get_object_mut(content).unwrap().as_stream_mut().unwrap()
            .set_plain_content(operators.into_bytes());
        let bytes = crate::pdf_output::save(&mut pdf).unwrap();
        let info = rt.register_generated_document(bytes, "Split phrase.pdf").unwrap();
        let pages = [page(&info.id, "page", 1.)];
        let checked = plan(&mut rt, &pages, &request).unwrap();
        let row = &checked.pages[0].matches[0];
        assert!(!checked.can_apply);
        assert_eq!(row.paragraph_spans.len(), 2);
        let json = serde_json::to_value(row).unwrap();
        assert_eq!(json["matchIdentity"]["objectIndices"], serde_json::json!(expected));
        results.push(json["matchIdentity"]["key"].as_str().unwrap().to_owned());
    }
    assert_eq!(results[0], results[1]);
    assert_ne!(results[1], results[2]);
}

#[test]
fn workspace_replacement_match_identity_survives_renumbering_of_untouched_text() {
    let mut rt=runtime();
    let info=rt.register_generated_document(fixture("Alpha Alpha",1.),"Authored.pdf").unwrap();
    let mut original=page(&info.id,"page",1.);
    original.crop=None;
    original.overlays.push(added("Alpha annotation"));
    let mut request=intent("Alpha","New");
    request.selected=Some(vec![WorkspaceReplacementSelection{page_id:original.id.clone(),match_index:0}]);
    let before=plan(&mut rt,std::slice::from_ref(&original),&request).unwrap();
    let previous=serde_json::to_value(&before.pages[0].matches).unwrap();
    assert_eq!(previous.as_array().unwrap().len(),4);
    assert_eq!(previous[0]["matchIdentity"]["objectIndex"],0);
    assert_eq!(previous[2]["matchIdentity"]["objectIndex"],1);
    assert_eq!(previous[3]["overlayId"],"added");
    let result=rt.preview_workspace_replacement(std::slice::from_ref(&original),&before,&Default::default()).unwrap();
    let source=&result.sources[0];
    original.source_id=source.document.id.clone();
    original.page_index=source.page_indices[0];
    request.selected=Some(vec![]);
    let after=plan(&mut rt,&[original],&request).unwrap();
    let current=serde_json::to_value(&after.pages[0].matches).unwrap();
    assert_eq!(current.as_array().unwrap().len(),3);
    assert_ne!(previous[1]["matchIdentity"]["key"],current[0]["matchIdentity"]["key"]);
    for (old,new) in [(2,1),(3,2)] {
        assert!(previous[old]["matchIdentity"]["key"].is_string());
        assert_eq!(previous[old]["matchIdentity"]["key"],current[new]["matchIdentity"]["key"]);
    }
}

#[test]
fn workspace_replacement_refusal_reports_the_checked_matches_in_its_source_piece(){
    let mut rt=runtime();
    for (text,count) in [("Alpha",1),("Alpha Alpha",2)] {
        let info=rt.register_generated_document(fixture(text,1.),"Authored.pdf").unwrap();
        let mut page=page(&info.id,"one",1.);
        page.crop.as_mut().unwrap().width=110.;
        let pages=[page];
        let request=intent("Alpha",&"Long ".repeat(18));
        let checked=plan(&mut rt,&pages,&request).unwrap();
        assert!(checked.can_apply);
        assert_eq!(checked.selected_count,count);
        let before=rt.documents.len();
        let failure=rt.preview_workspace_replacement(&pages,&checked,&Default::default()).unwrap_err().to_string();
        assert!(failure.starts_with("invalid request: Could not replace text on page 1."),"{failure}");
        let expected=if count==1 {" (Checked match 1.)"}else{" (Checked matches 1, 2.)"};
        assert!(failure.ends_with(expected),"{failure}");
        assert_eq!(rt.documents.len(),before);
    }
}

#[test]
fn workspace_replacement_refusal_ignores_unchanged_matches_in_the_failed_run(){
    let mut rt=runtime();
    let info=rt.register_generated_document(fixture("ALPHA alpha",1.),"Authored.pdf").unwrap();
    let mut page=page(&info.id,"one",1.);
    let original=rt.list_transaction_text_runs(&info.id,0,true).unwrap().runs[0].bounds.clone();
    let crop=page.crop.as_mut().unwrap();
    crop.width=original.x+original.width+1.-crop.x;
    let pages=[page];
    let checked=plan(&mut rt,&pages,&intent("alpha","ALPHA")).unwrap();
    assert!(checked.can_apply);
    assert_eq!((checked.selected_count,checked.blocked_count),(2,0));
    let before=rt.documents.len();
    let failure=rt.preview_workspace_replacement(&pages,&checked,&Default::default()).unwrap_err().to_string();
    assert!(failure.starts_with("invalid request: Could not replace text on page 1."),"{failure}");
    assert!(failure.ends_with(" (Checked match 2.)"),"{failure}");
    assert_eq!(rt.documents.len(),before);
}

#[test]
fn workspace_replacement_plans_visible_imported_duplicate_and_added_matches_without_mutation(){
    let mut rt=runtime();let a=source(&mut rt,1.);let b=source(&mut rt,1.7);let before=rt.documents.len();
    let mut pages=vec![page(&a.id,"first",1.),page(&b.id,"imported",1.7),page(&a.id,"duplicate",1.)];pages[0].overlays.push(added("Alpha added"));
    let before_reads=super::super::replacement_plan::PAGE_READS.with(|reads|reads.get());
    let p=plan(&mut rt,&pages,&intent("Alpha","New")).unwrap();assert!(p.can_apply);assert_eq!(p.pages.len(),3);assert_eq!(p.selected_count,4);assert_eq!(p.blocked_count,0);assert_eq!(p.native_edits.len(),3);assert_eq!(p.overlay_edits.len(),1);
    assert_eq!(super::super::replacement_plan::PAGE_READS.with(|reads|reads.get())-before_reads,3);
    assert_eq!(p.pages[0].matches.len(),2);assert_eq!(p.pages[0].matches[1].overlay_id.as_deref(),Some("added"));assert!((p.pages[1].matches[0].rects[0].x-51.).abs()<1.);
    let source_spans=&p.pages[0].matches[0].paragraph_spans;
    assert_eq!(source_spans.len(),1);
    assert_eq!((source_spans[0].object_index,source_spans[0].start,source_spans[0].end),(0,0,5));
    assert!(p.pages[0].matches[1].paragraph_spans.is_empty());
    assert_eq!(rt.documents.len(),before);let json=serde_json::to_value(&p).unwrap();assert!(json.get("nativeEdits").is_none()&&json.get("binding").is_none()&&json.get("overlayEdits").is_none());
    assert_eq!(json["pages"][0]["matches"][0]["snippet"],serde_json::json!({"before":"","matched":"Alpha","after":""}));
    assert_eq!(json["pages"][1]["matches"][0]["snippet"]["matched"],"Alpha");
    assert_eq!(json["pages"][0]["matches"][1]["snippet"]["after"]," added");
}
#[test]
fn workspace_replacement_scope_binds_to_one_occurrence_of_the_same_source_page() {
    let mut rt=runtime();let info=source(&mut rt,1.);
    let pages=vec![page(&info.id,"original",1.),page(&info.id,"duplicate",1.)];
    let mut scoped=intent("Alpha","New");scoped.scope_page_id=Some("duplicate".into());
    let p=plan(&mut rt,&pages,&scoped).unwrap();
    assert!(p.can_apply);assert_eq!(p.pages.len(),1);assert_eq!(p.pages[0].page_id,"duplicate");
    assert_eq!(p.affected_page_ids,["duplicate"]);
    let result=rt.preview_workspace_replacement(&pages,&p,&Default::default()).unwrap();
    let candidate=&result.sources[0];
    let text=|rt:&mut WorkerRuntime,index|rt.list_transaction_text_runs(&candidate.document.id,index,true).unwrap().runs[0].text.clone();
    assert_eq!(text(&mut rt,candidate.page_indices[0]),"Alpha");
    assert_eq!(text(&mut rt,candidate.page_indices[1]),"New");
    scoped.selected=Some(vec![WorkspaceReplacementSelection{page_id:"original".into(),match_index:0}]);
    assert!(plan(&mut rt,&pages,&scoped).is_err());
    scoped.selected=None;scoped.scope_page_id=Some("missing".into());
    assert!(plan(&mut rt,&pages,&scoped).is_err());
}
#[test]
fn workspace_replacement_range_preserves_order_and_rejects_invalid_scope() {
    let mut rt=runtime();let info=source(&mut rt,1.);
    let pages=vec![page(&info.id,"first",1.),page(&info.id,"skip",1.),page(&info.id,"last",1.)];
    let mut scoped=intent("Alpha","New");scoped.scope_page_ids=Some(vec!["last".into(),"first".into()]);
    let p=plan(&mut rt,&pages,&scoped).unwrap();
    assert!(p.can_apply);assert_eq!(p.affected_page_ids,["first","last"]);
    assert_eq!(p.pages.iter().map(|page|page.page_id.as_str()).collect::<Vec<_>>(),["first","last"]);
    scoped.selected=Some(vec![WorkspaceReplacementSelection{page_id:"skip".into(),match_index:0}]);
    assert!(plan(&mut rt,&pages,&scoped).is_err());scoped.selected=None;
    scoped.scope_page_id=Some("first".into());
    assert!(plan(&mut rt,&pages,&scoped).is_err());scoped.scope_page_id=None;
    for ids in [vec![],vec!["first","first"],vec!["missing"]]{
        scoped.scope_page_ids=Some(ids.into_iter().map(String::from).collect());
        assert!(plan(&mut rt,&pages,&scoped).is_err());
    }
}
#[test]
fn workspace_replacement_blocks_all_selected_failures_and_allows_explicit_subset(){
    let mut rt=runtime();let info=source(&mut rt,1.);let mut pages=vec![page(&info.id,"one",1.)];pages[0].overlays.push(added("Alpha"));
    let p=plan(&mut rt,&pages,&intent("Alpha","")).unwrap();assert!(!p.can_apply);assert_eq!(p.blocked_count,1);assert!(p.native_edits.is_empty()&&p.overlay_edits.is_empty());
    let mut chosen=intent("Alpha","");chosen.selected=Some(vec![WorkspaceReplacementSelection{page_id:"one".into(),match_index:1}]);
    let p=plan(&mut rt,&pages,&chosen).unwrap();assert!(p.can_apply);assert_eq!(p.overlay_edits[0].text,None);assert!(!p.pages[0].matches[0].selected);
    chosen.selected=Some(vec![WorkspaceReplacementSelection{page_id:"one".into(),match_index:2}]);assert!(plan(&mut rt,&pages,&chosen).is_err());
    chosen.selected=Some(vec![WorkspaceReplacementSelection{page_id:"foreign".into(),match_index:0}]);assert!(plan(&mut rt,&pages,&chosen).is_err());
}
#[test]
fn workspace_replacement_blocks_added_text_overflow_and_allows_a_checked_subset() {
    let mut rt = runtime();
    let info = source(&mut rt, 1.);
    let mut pages = [page(&info.id, "whole", 1.), page(&info.id, "cropped", 1.)];
    pages[1].crop.as_mut().unwrap().width = 65.;
    for page in &mut pages {
        page.overlays.push(added("Token"));
    }
    let before = rt.documents.len();
    let mut request = intent("Token", "Token with added words");
    let blocked = plan(&mut rt, &pages, &request).unwrap();
    assert_eq!(blocked.selected_count, 2);
    assert_eq!(blocked.blocked_count, 1);
    assert!(!blocked.can_apply && blocked.overlay_edits.is_empty() && blocked.affected_page_ids.is_empty());
    assert_eq!(blocked.pages[1].matches[0].blocker.as_deref(), Some("The replacement would extend outside the visible page."));
    assert!(rt.preview_workspace_replacement(&pages, &blocked, &Default::default()).is_err());
    assert_eq!(rt.documents.len(), before);

    request.selected = Some(vec![WorkspaceReplacementSelection { page_id: "whole".into(), match_index: 0 }]);
    let subset = plan(&mut rt, &pages, &request).unwrap();
    assert_eq!(subset.affected_page_ids, ["whole"]);
    let result = rt.preview_workspace_replacement(&pages, &subset, &Default::default()).unwrap();
    assert_eq!(result.overlays[0].text.as_deref(), Some("Token with added words"));

    request.replacement = "New".into();
    request.selected = None;
    let fitting = plan(&mut rt, &pages, &request).unwrap();
    assert!(fitting.can_apply);
    assert_eq!(fitting.overlay_edits.len(), 2);
    assert!(fitting.overlay_edits.iter().all(|edit| edit.text.as_deref() == Some("New")));
    assert_eq!(pages[1].overlays, [added("Token")]);

    pages[1].overlays[0] = added("I Tail");
    let mut shift = intent("I", "Wide");
    shift.options.whole_words = true;
    let shifted = plan(&mut rt, &pages[1..], &shift).unwrap();
    assert_eq!(shifted.selected_count, 1);
    assert_eq!(shifted.blocked_count, 1, "the replacement fits, but moves the tail past the crop");
}

#[test]
fn workspace_replacement_checks_italic_ink_against_a_saved_pdf_crop() {
    let mut rt = runtime();
    for (width, blocked) in [(136, true), (145, false)] {
        let mut pdf = Document::load_mem(&fixture("Alpha", 1.)).unwrap();
        let page_id = pdf.get_pages()[&1];
        pdf.get_dictionary_mut(page_id).unwrap().set("CropBox", vec![
            Object::Integer(0), Object::Integer(354), Object::Integer(width), Object::Integer(500),
        ]);
        let info = rt.register_generated_document(crate::pdf_output::save(&mut pdf).unwrap(), "Saved crop.pdf").unwrap();
        assert_eq!((info.pages[0].width, info.pages[0].height), (width as f32, 146.));
        let mut page = page(&info.id, "saved-crop", 1.);
        page.crop = None;
        page.width = info.pages[0].width;
        page.height = info.pages[0].height;
        let Overlay::Text(mut text) = added("i") else { unreachable!() };
        text.font_name = TextFont::HelveticaOblique;
        text.font_size = 48.;
        text.x = 120.;
        text.y = 48.;
        page.overlays.push(Overlay::Text(text));
        let pages = [page];
        let mut request = intent("i", "f");
        request.options.whole_words = true;
        let planned = plan(&mut rt, &pages, &request).unwrap();
        assert_eq!(planned.selected_count, 1);
        assert_eq!(planned.blocked_count, usize::from(blocked));
        assert_eq!(planned.can_apply, !blocked);
        let preview = rt.preview_workspace_replacement(&pages, &planned, &Default::default());
        if blocked {
            assert_eq!(planned.pages[0].matches[0].blocker.as_deref(), Some("The replacement would extend outside the visible page."));
            assert!(preview.is_err());
        } else {
            assert_eq!(preview.unwrap().overlays[0].text.as_deref(), Some("f"));
        }
    }
}

#[test]
fn workspace_replacement_respects_the_saved_page_boundary_after_reopen() {
    let mut rt = runtime();
    let mut pdf = Document::load_mem(&fixture("Alpha", 1.)).unwrap();
    let page_id = pdf.get_pages()[&1];
    pdf.get_dictionary_mut(page_id).unwrap().set("CropBox", vec![10.into(), 250.into(), 45.into(), 500.into()]);
    let info = rt.register_generated_document(crate::pdf_output::save(&mut pdf).unwrap(), "Reopened crop.pdf").unwrap();
    let mut cropped = page(&info.id, "reopened", 1.);
    cropped.crop = None;
    cropped.width = info.pages[0].width;
    cropped.height = info.pages[0].height;
    assert_eq!((cropped.width, cropped.height), (35., 250.));
    let Overlay::Text(mut text) = added("Alpha\nAlpha") else { unreachable!() };
    text.x = 20.;
    text.y = 240.;
    cropped.overlays.push(Overlay::Text(text));
    let uncropped = source(&mut rt, 1.);
    let pages = [cropped, page(&uncropped.id, "whole", 1.)];
    let mut request = intent("Alpha", "I");

    let blocked = plan(&mut rt, &pages, &request).unwrap();
    assert_eq!(blocked.pages[0].matches.len(), 2, "completely hidden matches should be absent");
    assert_eq!(blocked.selected_count, 3);
    assert_eq!(blocked.blocked_count, 2);
    assert!(!blocked.can_apply);
    for row in &blocked.pages[0].matches {
        assert_eq!(row.blocker.as_deref(), Some("Part of this match is outside the visible page crop."));
        assert!(row.paragraph_spans.is_empty() && row.snippet.is_none());
    }

    request.selected = Some(vec![WorkspaceReplacementSelection { page_id: "whole".into(), match_index: 0 }]);
    let checked = plan(&mut rt, &pages, &request).unwrap();
    assert!(checked.can_apply);
    assert_eq!(checked.affected_page_ids, ["whole"]);
    let preview = rt.preview_workspace_replacement(&pages, &checked, &Default::default()).unwrap();
    assert_eq!(preview.sources.len(), 1);
    assert_eq!(preview.sources[0].source_id, uncropped.id);
    assert!(preview.overlays.is_empty());
}

#[test]
fn workspace_replacement_crop_measures_italic_ink_past_the_advance() {
    let mut rt = runtime();
    let info = source(&mut rt, 1.);
    let mut page = page(&info.id, "italic", 1.);
    page.crop = Some(AnnotationRect { x: 0., y: 0., width: 136., height: 146. });
    let Overlay::Text(mut text) = added("i") else { unreachable!() };
    text.font_name = TextFont::HelveticaOblique;
    text.font_size = 48.;
    text.x = 120.;
    text.y = 48.;
    page.overlays.push(Overlay::Text(text));
    let mut pages = [page];
    let mut request = intent("i", "f");
    request.options.whole_words = true;
    let clipped = plan(&mut rt, &pages, &request).unwrap();
    assert_eq!(clipped.selected_count, 1);
    assert_eq!(clipped.blocked_count, 1);
    assert!(!clipped.can_apply);
    assert_eq!(clipped.pages[0].matches[0].blocker.as_deref(), Some("The replacement would extend outside the visible page."));

    pages[0].crop.as_mut().unwrap().width = 145.;
    let fitting = plan(&mut rt, &pages, &request).unwrap();
    assert!(fitting.can_apply);
    let result = rt.preview_workspace_replacement(&pages, &fitting, &Default::default()).unwrap();
    assert_eq!(result.overlays[0].text.as_deref(), Some("f"));
}

#[test]
fn workspace_replacement_crop_keeps_previously_hidden_text_in_place() {
    let mut rt = runtime();
    let unit = 1.7;
    let info = source(&mut rt, unit);
    let mut page = page(&info.id, "rotated", unit);
    page.crop = Some(AnnotationRect { x:20.*unit, y:100.*unit, width:70.*unit, height:130.*unit });
    let Overlay::Text(mut text) = added("Old\nHidden") else { unreachable!() };
    text.x = 40.*unit;
    text.y = 200.*unit;
    text.font_size *= unit;
    text.rotation = 90;
    // The second line protrudes to the left in source-display coordinates.
    page.overlays.push(Overlay::Text(text));
    let pages = [page];
    let fitting = plan(&mut rt, &pages, &intent("Old", "New")).unwrap();
    assert!(fitting.can_apply);
    assert_eq!(fitting.overlay_edits[0].text.as_deref(), Some("New\nHidden"));
    let overflowing = plan(&mut rt, &pages, &intent("Old", "Old with extra words")).unwrap();
    assert_eq!(overflowing.blocked_count, 1);
    assert!(!overflowing.can_apply);
}

#[test]
fn workspace_replacement_crop_blocks_partly_visible_native_and_added_matches() {
    let mut rt = runtime();
    for unit in [1., 1.7] {
        let info = source(&mut rt, unit);
        let mut cropped = page(&info.id, "cropped", unit);
        cropped.crop.as_mut().unwrap().width = 43. * unit;
        let Overlay::Text(mut text) = added("Alpha") else { unreachable!() };
        text.x *= unit;
        text.y *= unit;
        text.font_size *= unit;
        cropped.overlays.push(Overlay::Text(text));
        let whole = page(&info.id, "whole", unit);
        let pages = [cropped, whole];
        let before = rt.documents.len();
        let mut request = intent("Alpha", "I");
        let blocked = plan(&mut rt, &pages, &request).unwrap();
        assert_eq!(blocked.selected_count, 3);
        assert_eq!(blocked.blocked_count, 2);
        assert!(!blocked.can_apply && blocked.native_edits.is_empty() && blocked.overlay_edits.is_empty());
        assert!(blocked.affected_page_ids.is_empty());
        for row in &blocked.pages[0].matches {
            assert_eq!(row.blocker.as_deref(), Some("Part of this match is outside the visible page crop."));
            assert!(row.paragraph_spans.is_empty() && row.snippet.is_none());
        }
        assert!(rt.preview_workspace_replacement(&pages, &blocked, &Default::default()).is_err());
        assert_eq!(rt.documents.len(), before);

        request.selected = Some(vec![WorkspaceReplacementSelection { page_id: "whole".into(), match_index: 0 }]);
        let subset = plan(&mut rt, &pages, &request).unwrap();
        assert!(subset.can_apply);
        assert_eq!(subset.affected_page_ids, ["whole"]);
        assert!(subset.pages[0].matches.iter().all(|row| !row.selected && row.blocker.is_some()));
        let result = rt.preview_workspace_replacement(&pages, &subset, &Default::default()).unwrap();
        let source = &result.sources[0];
        assert!(result.overlays.is_empty());
        for (occurrence, expected) in [(0, "Alpha"), (1, "I")] {
            let runs = rt.list_transaction_text_runs(&source.document.id, source.page_indices[occurrence], true).unwrap();
            assert_eq!(runs.runs[0].text, expected);
            assert_eq!(runs.runs[1].text, "Alpha hidden");
        }
    }
}

#[test]
fn workspace_replacement_measures_each_page_without_serializing_the_growing_plan() {
    let mut rt=runtime();
    let info=source(&mut rt,1.);
    let pages=(0..40).map(|i|page(&info.id,&format!("occurrence-\"{i}"),1.)).collect::<Vec<_>>();
    let mut request=intent("Alpha","NŁw");
    request.selected=Some(vec![WorkspaceReplacementSelection{page_id:pages[39].id.clone(),match_index:0}]);
    PLANNING_PAGE_SERIALIZATIONS.with(|count|count.set(0));
    let plan=plan(&mut rt,&pages,&request).unwrap();
    assert_eq!(plan.pages.len(),40);
    assert_eq!(plan.affected_page_ids,[pages[39].id.clone()]);
    assert!(plan.can_apply);
    assert!(plan.pages.iter().all(|page|page.matches[0].snippet.is_some()));
    let measured_pages=PLANNING_PAGE_SERIALIZATIONS.with(std::cell::Cell::get);
    assert_eq!(measured_pages,pages.len(),"Each page should be measured only once when the plan fits.");
}
#[test]
fn workspace_replacement_plan_budget_counts_json_separators_escapes_and_the_exact_limit() {
    let mut rt=runtime();
    let info=source(&mut rt,1.);
    let pages=[page(&info.id,"one\"é",1.),page(&info.id,"two\\",1.)];
    let mut plan=plan(&mut rt,&pages,&intent("Alpha","New")).unwrap();
    let initial_size=serde_json::to_vec(&plan).unwrap().len();
    let mut budget=PlanJsonBudget::default();
    for page in std::mem::take(&mut plan.pages){budget.push_page(&mut plan,page);}
    for id in std::mem::take(&mut plan.affected_page_ids){budget.push_affected(&mut plan,id);}
    assert_eq!(plan.pages.len(),2);
    assert_eq!(plan.affected_page_ids.len(),2);
    plan.replacement.push_str(&"x".repeat(MAX_PLAN_BYTES-initial_size));
    assert_eq!(bounded(&plan,MAX_PLAN_BYTES).unwrap().len(),MAX_PLAN_BYTES);
    assert!(budget.fits(&mut plan));
    plan.replacement.push('x');
    assert!(bounded(&plan,MAX_PLAN_BYTES).is_err());
    assert!(!budget.fits(&mut plan));

    budget.check(&mut plan).unwrap();
    assert!(!budget.details.match_identities()&&budget.details.snippets()&&budget.details.paragraph_spans());
    assert!(plan.pages.iter().all(|page|page.matches[0].match_identity.is_none()));
    assert!(budget.fits(&mut plan));
    assert!(bounded(&plan,MAX_PLAN_BYTES).is_ok());
}
#[test]
fn workspace_replacement_keeps_paragraph_spans_when_match_identities_exceed_the_budget(){
    let mut rt=runtime();let info=source(&mut rt,1.);
    let mut p=plan(&mut rt,&[page(&info.id,"one",1.)],&intent("Alpha","New")).unwrap();
    let row=&mut p.pages[0].matches[0];
    let identity=row.match_identity.take().unwrap();
    let expected=serde_json::to_value(&row.paragraph_spans).unwrap();
    assert!(row.snippet.is_some());
    let exact_without_identity=json_size(&p).unwrap();
    p.replacement.push_str(&"x".repeat(MAX_PLAN_BYTES-exact_without_identity));
    assert_eq!(json_size(&p).unwrap(),MAX_PLAN_BYTES);
    p.pages[0].matches[0].match_identity=Some(identity);
    assert!(json_size(&p).is_err());

    let mut budget=PlanJsonBudget::default();
    budget.remeasure_pages(&p.pages);
    budget.affected_bytes=json_size(&p.affected_page_ids).unwrap()-2;
    budget.check(&mut p).unwrap();
    let row=&p.pages[0].matches[0];
    assert!(row.match_identity.is_none());
    assert!(row.snippet.is_some());
    assert_eq!(serde_json::to_value(&row.paragraph_spans).unwrap(),expected);
    assert_eq!(json_size(&p).unwrap(),MAX_PLAN_BYTES);
    assert!(p.can_apply);
    assert_eq!(p.native_edits.len(),1);
}
#[test]
fn workspace_replacement_keeps_the_plan_when_optional_handoff_data_exceeds_its_limit(){
    let mut rt=runtime();let info=source(&mut rt,1.);
    let mut p=plan(&mut rt,&[page(&info.id,"one",1.)],&intent("Alpha","New")).unwrap();
    let spans=std::mem::take(&mut p.pages[0].matches[0].paragraph_spans);
    p.pages[0].matches[0].match_identity=None;
    let snippet=p.pages[0].matches[0].snippet.take().unwrap();
    let original_size=serde_json::to_vec(&p).unwrap().len();
    let row=&mut p.pages[0].matches[0];
    row.blocker=Some("x".repeat(4*1024*1024-original_size-12));
    assert!(bounded(&p,4*1024*1024).is_ok());
    p.pages[0].matches[0].snippet=Some(snippet);
    assert!(bounded(&p,4*1024*1024).is_err());
    let mut budget=PlanJsonBudget::default();
    budget.remeasure_pages(&p.pages);
    budget.affected_bytes=json_size(&p.affected_page_ids).unwrap()-2;
    budget.check(&mut p).unwrap();
    assert!(!budget.details.snippets()&&budget.details.paragraph_spans()&&p.pages[0].matches[0].snippet.is_none());
    p.pages[0].matches[0].paragraph_spans=spans;
    assert!(bounded(&p,4*1024*1024).is_err());
    budget.remeasure_pages(&p.pages);
    budget.check(&mut p).unwrap();
    assert!(!budget.details.paragraph_spans()&&p.pages[0].matches[0].paragraph_spans.is_empty());
    assert!(p.pages[0].matches[0].blocker.is_some());
    p.replacement.push_str("more than the remaining space in the response");
    assert!(budget.check(&mut p).is_err());
}
#[test]
fn workspace_replacement_snippet_stops_at_the_visible_crop_and_line_break() {
    let mut rt=runtime();let info=rt.register_generated_document(fixture("Hidden Alpha stays",1.),"Authored.pdf").unwrap();
    let mut pages=vec![page(&info.id,"one",1.)];
    let p=plan(&mut rt,&pages,&intent("alpha","New")).unwrap();
    let snippet=serde_json::to_value(&p.pages[0].matches[0].snippet).unwrap();
    assert_eq!(snippet,serde_json::json!({"before":"Hidden ","matched":"Alpha","after":" stays"}));
    let left=p.pages[0].matches[0].rects[0].x;
    let crop=pages[0].crop.as_mut().unwrap();
    let right=crop.x+crop.width;
    crop.x=left-0.1;
    crop.width=right-crop.x;
    let cropped=plan(&mut rt,&pages,&intent("alpha","New")).unwrap();
    let snippet=serde_json::to_value(&cropped.pages[0].matches[0].snippet).unwrap();
    assert_eq!(snippet,serde_json::json!({"before":"","matched":"Alpha","after":" stays"}));
}
#[test]
fn workspace_replacement_visible_ordinals_skip_earlier_cropped_matches(){
    let mut rt=runtime();let info=source(&mut rt,1.7);
    let mut page=page(&info.id,"one",1.7);
    let crop=page.crop.as_mut().unwrap();
    crop.y=600.;crop.height=75.;
    let mut intent=intent("Alpha","New");
    intent.selected=Some(vec![WorkspaceReplacementSelection{page_id:"one".into(),match_index:0}]);
    let plan=plan(&mut rt,&[page],&intent).unwrap();
    assert!(plan.can_apply);assert_eq!(plan.selected_count,1);
    assert_eq!(plan.pages[0].matches.len(),1);
    assert_eq!(plan.pages[0].matches[0].match_index,0);
    assert_eq!(plan.native_edits[0].edit.expected_text,"Alpha hidden");
    assert_eq!(plan.native_edits[0].edit.replacement,"New hidden");
}
#[test]
fn workspace_replacement_reuses_the_source_parse_only_during_the_check(){
    let mut rt=runtime();
    let mut pdf=Document::load_mem(&fixture("Alpha",1.)).unwrap();
    pdf.add_object(Stream::new(dictionary!{},vec![b' ';80*1024]));
    let source=crate::pdf_output::save(&mut pdf).unwrap();
    assert!(source.len()>64*1024);
    let length=source.len();
    let info=rt.register_generated_document(source,"Padded.pdf").unwrap();
    let pages=vec![page(&info.id,"one",1.),page(&info.id,"two",1.),page(&info.id,"three",1.)];
    let check=|rt:&mut WorkerRuntime|{
        crate::request_parse::TEST_PARSE_COUNT.with(|counter|counter.set(Some((length,0))));
        let result=plan(rt,&pages,&intent("Alpha","New"));
        let parses=crate::request_parse::TEST_PARSE_COUNT.with(|counter|counter.replace(None).unwrap().1);
        assert_eq!(result.unwrap().selected_count,3);
        parses
    };
    let first=check(&mut rt);let second=check(&mut rt);
    assert!((1..=3).contains(&first)&&(1..=3).contains(&second),"whole-source parses by check: {first}, {second}");
}
#[test]
fn workspace_replacement_preview_reuses_original_source_parses_across_edits(){
    let mut rt=runtime();
    let mut pdf=Document::load_mem(&fixture("Alpha",1.)).unwrap();
    pdf.add_object(Stream::new(dictionary!{},vec![b' ';80*1024]));
    let source=crate::pdf_output::save(&mut pdf).unwrap();
    let length=source.len();
    assert!(length>64*1024);
    let info=rt.register_generated_document(source.clone(),"Padded.pdf").unwrap();
    let pages=(0..8).map(|index|page(&info.id,&format!("p{index}"),1.)).collect::<Vec<_>>();
    let before=rt.documents.len();
    let plan=plan(&mut rt,&pages,&intent("Alpha","New")).unwrap();
    assert_eq!(plan.native_edits.len(),pages.len());

    for _ in 0..2 {
        crate::request_parse::TEST_PARSE_COUNT.with(|counter|counter.set(Some((length,0))));
        let result=rt.preview_workspace_replacement(&pages,&plan,&Default::default());
        let parses=crate::request_parse::TEST_PARSE_COUNT.with(|counter|counter.replace(None).unwrap().1);
        let result=result.unwrap();
        let candidate=&result.sources[0];
        assert_eq!(candidate.page_indices.len(),pages.len());
        assert_eq!(candidate.page_indices.iter().copied().collect::<HashSet<_>>().len(),pages.len());
        for index in &candidate.page_indices {
            assert!(rt.list_transaction_text_runs(&candidate.document.id,*index,true).unwrap().runs[0].text.starts_with("New"));
        }
        assert_eq!(rt.document(&info.id).unwrap().bytes().unwrap().as_ref(),source.as_slice());
        rt.discard_unpublished_source(&candidate.document.id);
        assert_eq!(rt.documents.len(),before);
        assert!((1..=6).contains(&parses),"original-length parses during one preview: {parses}");
    }
}
#[test]
fn workspace_replacement_overlay_unicode_literal_multiline_and_page_qualified_ids(){
    let mut rt=runtime();let info=source(&mut rt,1.);let mut pages=vec![page(&info.id,"one",1.),page(&info.id,"two",1.)];
    for p in &mut pages{p.overlays.push(added("Before CAFÉ\nAfter"));}
    let mut chosen=intent("café","$&\\1");chosen.options.whole_words=true;chosen.selected=Some(vec![WorkspaceReplacementSelection{page_id:"two".into(),match_index:0}]);
    let p=plan(&mut rt,&pages,&chosen).unwrap();assert!(p.can_apply);assert_eq!(p.overlay_edits.len(),1);assert_eq!(p.overlay_edits[0].page_id,"two");assert_eq!(p.overlay_edits[0].text.as_deref(),Some("Before $&\\1\nAfter"));
    let original=pages[1].overlays[0].clone();let result=rt.preview_workspace_replacement(&pages,&p,&Default::default()).unwrap();assert!(result.sources.is_empty());assert_eq!(result.overlays.len(),1);assert_eq!(pages[1].overlays[0],original);
}
#[test]
fn workspace_replacement_rebinds_preview_to_model_and_preserves_original_bytes(){
    let mut rt=runtime();let info=source(&mut rt,1.);let pages=vec![page(&info.id,"one",1.),page(&info.id,"duplicate",1.)];let before=rt.documents.len();let bytes=rt.document(&info.id).unwrap().bytes().unwrap().as_ref().to_vec();
    let mut chosen=intent("Alpha","New");chosen.selected=Some(vec![WorkspaceReplacementSelection{page_id:"duplicate".into(),match_index:0}]);let p=plan(&mut rt,&pages,&chosen).unwrap();
    let mut stale=pages.clone();stale[0].rotation=180;assert!(rt.preview_workspace_replacement(&stale,&p,&Default::default()).is_err());
    let result=rt.preview_workspace_replacement(&pages,&p,&Default::default()).unwrap();assert_eq!(result.sources.len(),1);let candidate=&result.sources[0];assert_eq!(candidate.page_indices.len(),2);assert_ne!(candidate.page_indices[0],candidate.page_indices[1]);
    let text=|rt:&mut WorkerRuntime,index|rt.list_transaction_text_runs(&candidate.document.id,index,true).unwrap().runs.into_iter().map(|r|r.text).collect::<Vec<_>>().join("|");
    assert!(text(&mut rt,candidate.page_indices[0]).starts_with("Alpha"));assert!(text(&mut rt,candidate.page_indices[1]).starts_with("New"));
    assert_eq!(rt.document(&info.id).unwrap().bytes().unwrap().as_ref(),bytes.as_slice());rt.discard_unpublished_source(&candidate.document.id);assert_eq!(rt.documents.len(),before);
}
#[test]
fn workspace_replacement_refuses_overlay_growth_outside_page_and_keeps_blocked_rows(){
    let mut rt=runtime();let info=source(&mut rt,1.);let mut pages=vec![page(&info.id,"one",1.)];pages[0].overlays.push(added("Find"));
    let p=plan(&mut rt,&pages,&intent("Find",&"Long ".repeat(100))).unwrap();assert!(!p.can_apply);assert_eq!(p.blocked_count,1);assert!(p.pages[0].matches[0].blocker.is_some());assert!(p.overlay_edits.is_empty());
}
#[test]
fn workspace_replacement_noop_empty_selection_cancel_and_ambiguous_model_are_safe(){
    let mut rt=runtime();let info=source(&mut rt,1.);let pages=vec![page(&info.id,"one",1.)];
    assert!(!plan(&mut rt,&pages,&intent("Alpha","Alpha")).unwrap().can_apply);
    let mut chosen=intent("Alpha","New");chosen.selected=Some(vec![]);assert!(!plan(&mut rt,&pages,&chosen).unwrap().can_apply);
    let control=crate::ReplacementPlanningControl::default();control.cancel();assert!(rt.plan_workspace_replacement(&pages,&intent("Alpha","New"),&control).is_err());
    assert!(plan(&mut rt,&[pages[0].clone(),pages[0].clone()],&intent("Alpha","New")).is_err());
    let mut invalid=pages.clone();invalid[0].width=401.;assert!(plan(&mut rt,&invalid,&intent("Alpha","New")).is_err());
}
#[test]
fn workspace_replacement_aggregate_limits_clear_every_executable_change(){
    let mut rt=runtime();let info=source(&mut rt,1.);let pages=(0..33).map(|i|page(&info.id,&format!("p{i}"),1.)).collect::<Vec<_>>();
    let p=plan(&mut rt,&pages,&intent("Alpha","New")).unwrap();assert!(!p.can_apply);assert!(p.batch_blocker.is_some());assert!(p.native_edits.is_empty()&&p.overlay_edits.is_empty());
}
#[test]
fn workspace_replacement_public_preview_keeps_fractional_physical_dimensions(){
    let dir=tempfile::tempdir().unwrap();let path=dir.path().join("Physical.pdf");std::fs::write(&path,fixture("Alpha",1.7)).unwrap();
    let engine=PdfEngine::start(PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("resources/pdfium/pdfium.dll")).unwrap();let info=engine.open_document(&path).unwrap();let pages=vec![page(&info.id,"one",1.7)];
    let p=engine.plan_workspace_replacement(&pages,&intent("Alpha","New"),Default::default()).unwrap();let result=engine.preview_workspace_replacement(&pages,&p,Default::default()).unwrap();
    assert_eq!(result.sources.len(),1);let candidate=&result.sources[0];assert!((candidate.document.pages[0].width-680.).abs()<0.01);assert!((candidate.document.pages[0].height-850.).abs()<0.01);
    engine.close_document(&candidate.document.id).unwrap();engine.close_document(&info.id).unwrap();
}
#[test]
fn workspace_replacement_added_text_uses_annotation_rights_independently_of_native_edit_rights(){
    use lopdf::encryption::Permissions;
    let dir=tempfile::tempdir().unwrap();let engine=PdfEngine::start(PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("resources/pdfium/pdfium.dll")).unwrap();
    for rights in [Permissions::all()&!Permissions::MODIFIABLE,Permissions::all()&!Permissions::ANNOTABLE,Permissions::all()&!Permissions::COPYABLE]{
        let path=dir.path().join(format!("{}.pdf",rights.bits()));std::fs::write(&path,protected_fixture::encrypt(&fixture("Alpha",1.),rights)).unwrap();let info=engine.open_document_with_password(&path,"reader").unwrap();
        let mut pages=vec![page(&info.id,"one",1.)];pages[0].crop=None;pages[0].overlays.push(added("Alpha"));
        let mut chosen=intent("Alpha","New");chosen.selected=Some(vec![WorkspaceReplacementSelection{page_id:"one".into(),match_index:2}]);
        let p=engine.plan_workspace_replacement(&pages,&chosen,Default::default());
        if !rights.contains(Permissions::COPYABLE){assert!(p.is_err());}else{let p=p.unwrap();assert_eq!(p.can_apply,rights.contains(Permissions::ANNOTABLE));if p.can_apply{let result=engine.preview_workspace_replacement(&pages,&p,Default::default()).unwrap();assert!(result.sources.is_empty());assert_eq!(result.overlays.len(),1);}}
        engine.close_document(&info.id).unwrap();
    }
}
#[cfg(feature="shaped-text")]
#[test]
fn workspace_replacement_shaped_unicode_and_saved_area_overflow_use_native_layout(){
    let mut rt=runtime();let info=source(&mut rt,1.);let font=rt.fonts.register(std::fs::read(PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../tests/fixtures/shaped-text/DejaVuSans.ttf")).unwrap()).unwrap();
    let mut pages=vec![page(&info.id,"one",1.)];let Overlay::Text(mut text)=added("😀 Straße ος")else{unreachable!()};text.font_id=Some(font.id);text.shaping=Some(TextShaping{version:1,direction:ShapingDirection::Ltr,ligatures:true});pages[0].overlays.push(Overlay::Text(text.clone()));
    let p=plan(&mut rt,&pages,&intent("STRASSE","Road")).unwrap();assert!(p.can_apply);assert_eq!(p.overlay_edits[0].text.as_deref(),Some("😀 Road ος"));
    text.text="Fit".into();text.area=Some(TextAreaSettings{version:1,width:100.,height:40.,inset:2.,line_spacing:1.2,alignment:TextAreaAlignment::Left});pages[0].overlays[0]=Overlay::Text(text);
    let p=plan(&mut rt,&pages,&intent("Fit",&"Words ".repeat(50))).unwrap();assert!(!p.can_apply);assert_eq!(p.blocked_count,1);assert!(p.pages[0].matches[0].blocker.is_some());
}
#[test]
fn workspace_replacement_counts_added_objects_and_rejects_invalid_selected_pairs(){
    let mut rt=runtime();let info=source(&mut rt,1.);let mut pages=vec![page(&info.id,"one",1.)];
    pages[0].overlays=(0..65).map(|i|{let Overlay::Text(mut text)=added("Find")else{unreachable!()};text.id=format!("added{i}");Overlay::Text(text)}).collect();
    let p=plan(&mut rt,&pages,&intent("Find","New")).unwrap();assert!(!p.can_apply);assert!(p.overlay_edits.is_empty());assert!(p.batch_blocker.is_some());
    let selection=WorkspaceReplacementSelection{page_id:"one".into(),match_index:0};let mut chosen=intent("Find","New");chosen.selected=Some(vec![selection.clone(),selection]);assert!(plan(&mut rt,&pages,&chosen).is_err());
}
