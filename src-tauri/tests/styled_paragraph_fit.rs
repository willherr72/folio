// Tests share the process engine and explicitly remove registered fonts.
static REGISTRY:std::sync::Mutex<()>=std::sync::Mutex::new(());
use folio_engine::{PdfEngine,StyledParagraphLayoutRequest,StyledParagraphRun,StyledParagraphStyleChange,ParagraphAlignment};
use lopdf::{dictionary, Document, Object, Stream};
use pdfium_render::prelude::{PdfPageObjectsCommon, PdfPoints, Pdfium};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::path::{Path,PathBuf};
fn root()->PathBuf{PathBuf::from(env!("CARGO_MANIFEST_DIR"))}
fn engine()->PdfEngine{PdfEngine::start(root().join("resources/pdfium/pdfium.dll")).unwrap()}
fn fixture(path:&Path,rotation:i32,highlight:bool,blocked:bool){
 let mut pdf=Document::with_version("1.7");let pages=pdf.new_object_id();let font=pdf.add_object(dictionary!{"Type"=>"Font","Subtype"=>"Type1","BaseFont"=>"Courier"});
 let mark=if highlight{"q 1 1 0 rg 48 696 18 16 re f Q "}else{""};let obstacles=if blocked{" q 0 .5 .5 rg 66 697 8 20 re f 49 660 100 36 re f Q"}else{""};
 let content=pdf.add_object(Stream::new(dictionary!{},format!("{mark}BT /F1 12 Tf 50 700 Td (AA) Tj ET BT /F1 12 Tf 50 100 Td (Neighbor) Tj ET{obstacles}").into_bytes()));let page=pdf.add_object(dictionary!{"Type"=>"Page","Parent"=>pages,"MediaBox"=>vec![0.into(),0.into(),600.into(),800.into()],"CropBox"=>vec![10.into(),20.into(),590.into(),780.into()],"Rotate"=>rotation,"Resources"=>dictionary!{"Font"=>dictionary!{"F1"=>font}},"Contents"=>content});pdf.objects.insert(pages,dictionary!{"Type"=>"Pages","Kids"=>vec![page.into()],"Count"=>1}.into());let catalog=pdf.add_object(dictionary!{"Type"=>"Catalog","Pages"=>pages});pdf.trailer.set("Root",catalog);pdf.save(path).unwrap();
}
fn request(e:&PdfEngine,id:&str,index:usize)->StyledParagraphLayoutRequest{let s=e.inspect_styled_paragraph(id,0,&[index]).unwrap();StyledParagraphLayoutRequest{baseline_anchor:None,object_indices:s.object_indices,expected_text:s.text,runs:s.runs,style_changes:vec![],bounds:s.bounds,alignment:ParagraphAlignment::Left,line_spacing:1.2}}
#[test]
fn longer_drafts_fit_at_all_rotations_without_changing_the_text_anchor_or_source(){
 let _registry=REGISTRY.lock().unwrap_or_else(|error|error.into_inner());
 let e=engine();let dir=tempfile::tempdir().unwrap();let path=dir.path().join("fit.pdf");
 for rotation in [0,90,180,270]{fixture(&path,rotation,false,false);let source=e.open_document(&path).unwrap();let bytes=e.source_bytes(&source.id).unwrap();let mut draft=request(&e,&source.id,0);let before=e.layout_styled_paragraph(&source.id,0,&draft).unwrap();assert_eq!(e.fit_styled_paragraph(&source.id,0,&draft).unwrap(),draft.bounds);
  draft.runs=vec![StyledParagraphRun{text:"AA BB CC DD EE FF".into(),style_id:0}];assert!(e.layout_styled_paragraph(&source.id,0,&draft).is_err());let fitted=e.fit_styled_paragraph(&source.id,0,&draft).unwrap();assert_ne!(fitted,draft.bounds);draft.bounds=fitted;
  let layout=e.layout_styled_paragraph(&source.id,0,&draft).unwrap();assert_eq!(layout.pdf_bounds[0],before.pdf_bounds[0]);assert_eq!(layout.pdf_bounds[3],before.pdf_bounds[3]);assert_eq!(layout.lines.len(),1);assert_eq!(e.fit_styled_paragraph(&source.id,0,&draft).unwrap(),draft.bounds);let preview=e.preview_styled_paragraph(&source.id,0,&draft).unwrap();e.close_document(&preview.id).unwrap();assert_eq!(e.source_bytes(&source.id).unwrap(),bytes);assert_eq!(std::fs::read(&path).unwrap(),bytes.as_ref());e.close_document(&source.id).unwrap();
 }
}
#[test]
fn crop_constrained_fit_reflows_inside_rotated_physical_pages() {
    use folio_engine::AnnotationRect;

    let _registry = REGISTRY.lock().unwrap_or_else(|error| error.into_inner());
    let engine = engine();
    let directory = tempfile::tempdir().unwrap();
    for (rotation, unit, [x, y, width, height]) in [
        (0, 1.0, [30., 55., 78., 75.]),
        (90, 1.7, [630., 30., 75., 78.]),
        (180, 1.0, [472., 630., 78., 75.]),
        (270, 1.7, [55., 472., 75., 78.]),
    ] {
        let path = directory.path().join(format!("crop-{rotation}.pdf"));
        fixture(&path, rotation, false, false);
        let mut pdf = Document::load(&path).unwrap();
        let page = pdf.get_pages()[&1];
        pdf.get_dictionary_mut(page).unwrap().set("UserUnit", lopdf::Object::Real(unit));
        pdf.save(&path).unwrap();
        let source = engine.open_document(&path).unwrap();
        let bytes = std::fs::read(&path).unwrap();
        let mut draft = request(&engine, &source.id, 0);
        draft.baseline_anchor = engine.inspect_occurrence_styled_paragraph(&source.id, 0, &[0])
            .unwrap().baseline_anchor;
        assert!(draft.baseline_anchor.is_some());
        let original = engine.layout_occurrence_styled_paragraph(&source.id, 0, &draft).unwrap();
        let crop = AnnotationRect { x:x*unit, y:y*unit, width:width*unit, height:height*unit };
        let contained = |bounds: &AnnotationRect| bounds.x >= crop.x && bounds.y >= crop.y
            && bounds.x + bounds.width <= crop.x + crop.width
            && bounds.y + bounds.height <= crop.y + crop.height;
        assert!(contained(&draft.bounds));
        draft.runs[0].text = "AA BB CC DD EE FF".into();
        let unrestricted = engine.fit_occurrence_styled_paragraph(&source.id, 0, &draft).unwrap();
        assert!(!contained(&unrestricted));
        assert!(engine.fit_occurrence_styled_paragraph_within(&source.id, 0, &draft, Some(&draft.bounds)).is_err());
        draft.bounds = engine.fit_occurrence_styled_paragraph_within(&source.id, 0, &draft, Some(&crop)).unwrap();
        assert!(contained(&draft.bounds));
        let layout = engine.layout_occurrence_styled_paragraph(&source.id, 0, &draft).unwrap();
        assert_eq!(layout.lines.len(), 2);
        assert!((layout.lines[0].baseline - original.lines[0].baseline).abs() < 0.002);
        let preview = engine.preview_styled_paragraph_occurrence(&source.id, &[0], 0, &draft).unwrap();
        engine.close_document(&preview.document.id).unwrap();
        assert_eq!(engine.source_bytes(&source.id).unwrap().as_ref(), bytes);
        assert_eq!(std::fs::read(&path).unwrap(), bytes);
        engine.close_document(&source.id).unwrap();
    }
}
#[test]
fn fitting_current_substitution_size_and_highlight_uses_the_current_draft(){
 let _registry=REGISTRY.lock().unwrap_or_else(|error|error.into_inner());
 let e=engine();let dir=tempfile::tempdir().unwrap();let path=dir.path().join("marked.pdf");for rotation in [0,90,180,270]{fixture(&path,rotation,true,false);let source=e.open_document(&path).unwrap();let bytes=e.source_bytes(&source.id).unwrap();let font=e.fonts().register(std::fs::read(root().join("../tests/fixtures/corpus/fonts/DejaVuSerif.ttf")).unwrap()).unwrap();let mut draft=request(&e,&source.id,1);
 draft.runs=vec![StyledParagraphRun{text:"Café marked words".into(),style_id:0}];draft.style_changes=vec![StyledParagraphStyleChange{style_id:0,source_style_id:0,font_size:Some(18.),color:Some("#993366".into()),font_id:Some(font.id.clone())}];draft.line_spacing=1.5;
 assert!(e.layout_styled_paragraph(&source.id,0,&draft).is_err());draft.bounds=e.fit_styled_paragraph(&source.id,0,&draft).unwrap();let preview=e.preview_styled_paragraph(&source.id,0,&draft).unwrap();let runs=e.list_text_runs(&preview.id,0).unwrap().runs;let marked=runs.iter().find(|r|r.text.contains("Café")).unwrap();let s=e.suggest_styled_paragraph(&preview.id,0,marked.object_index,&marked.text).unwrap();assert_eq!(s.text,"Café marked words");assert_eq!(s.styles[0].font_size,18.);assert_eq!(s.styles[0].color,"#993366");assert_eq!(s.styles[0].background_color.as_deref(),Some("#FFFF00"));assert_eq!(s.line_spacing,Some(1.5));assert_eq!(e.source_bytes(&source.id).unwrap(),bytes);e.close_document(&preview.id).unwrap();e.close_document(&source.id).unwrap();e.fonts().remove(&font.id).unwrap();}
}
#[test]
fn blocked_and_invalid_requests_do_not_produce_a_fitted_area(){
 let _registry=REGISTRY.lock().unwrap_or_else(|error|error.into_inner());
 let e=engine();let dir=tempfile::tempdir().unwrap();let path=dir.path().join("blocked.pdf");fixture(&path,0,false,true);let source=e.open_document(&path).unwrap();let bytes=e.source_bytes(&source.id).unwrap();let mut draft=request(&e,&source.id,0);draft.runs=vec![StyledParagraphRun{text:"AA BB CC DD EE FF".into(),style_id:0}];assert!(e.fit_styled_paragraph(&source.id,0,&draft).is_err());
 for case in 0..4{let mut bad=draft.clone();match case{0=>bad.expected_text="stale".into(),1=>bad.bounds.width=f32::NAN,2=>bad.runs[0].style_id=63,_=>bad.runs[0].text="Ω".into()};assert!(e.fit_styled_paragraph(&source.id,0,&bad).is_err());}
 assert_eq!(e.source_bytes(&source.id).unwrap(),bytes);assert_eq!(std::fs::read(&path).unwrap(),bytes.as_ref());e.close_document(&source.id).unwrap();
}

fn digest(bytes: &[u8]) -> String {
    Sha256::digest(bytes).iter().map(|byte| format!("{byte:02x}")).collect()
}

fn paragraph_memory(pdf: &Document) -> (lopdf::ObjectId, Value) {
    let page = pdf.get_pages()[&1];
    let bytes = pdf.get_dictionary(page).unwrap().get(b"FolioStyledParagraphs")
        .unwrap().as_str().unwrap();
    (page, serde_json::from_slice(bytes).unwrap())
}

#[test]
fn archived_v2_unchanged_save_preserves_bytes_and_paint_order() {
    use folio_engine::automation::{execute, Request};

    let _registry = REGISTRY.lock().unwrap_or_else(|error| error.into_inner());
    let engine = engine();
    let dir = tempfile::tempdir().unwrap();
    let input = root().join("../tests/fixtures/paragraphs/legacy-highlight-v2.pdf");
    let original = std::fs::read(&input).unwrap();
    // The archived Courier has no embedded font program. Its v2 hint can be
    // rejected when the renderer's geometry differs from the author's.
    assert_eq!(digest(&original), "5e6e00d80f7e0b01c134865403dedefd064f0a61d8ce74414b84afb4924488c0");

    let text = execute(&engine, Request::InspectText { input: input.clone(), page: 1, offset: 0 }, None).unwrap();
    let seed = text["runs"].as_array().unwrap().iter()
        .find(|run| run["text"].as_str().unwrap().contains("Café")).unwrap();
    let selection_id = seed["selectionId"].as_str().unwrap().to_owned();
    let inspected = execute(&engine, Request::InspectParagraph {
        input: input.clone(), page: 1, selection_id,
    }, None).unwrap();
    assert_eq!(inspected["paragraph"]["text"], "AA  Café word again  CC");

    let request_file = dir.path().join("request.json");
    std::fs::write(&request_file, serde_json::to_vec(&json!({
        "page": 1, "seedSelectionId": seed["selectionId"], "paragraphId": inspected["paragraphId"],
        "runs": inspected["paragraph"]["runs"], "fit": true,
    })).unwrap()).unwrap();
    let preview = execute(&engine, Request::PreviewParagraph {
        input: input.clone(), request_file, parent: dir.path().to_path_buf(),
    }, None).unwrap();
    let candidate = Path::new(preview["candidate"].as_str().unwrap());
    assert!(std::fs::read(candidate).unwrap() == original, "Unchanged preview rewrote the archive");

    let output = dir.path().join("saved.pdf");
    execute(&engine, Request::SaveTextPreview {
        input: candidate.parent().unwrap().to_path_buf(),
        manifest_hash: preview["manifestSha256"].as_str().unwrap().to_owned(),
        output: output.clone(),
    }, None).unwrap();
    let saved = std::fs::read(&output).unwrap();
    assert!(saved == original, "Unchanged save rewrote the archive");

    // Read the saved paint and all six shows in PDF order, including the
    // space-only 24 pt Courier fragment that text extraction can omit.
    let pdf = Document::load_mem(&saved).unwrap();
    let (page, memory) = paragraph_memory(&pdf);
    assert_eq!(memory["version"], 2);
    let record = &memory["paragraphs"][0];
    assert_eq!(record["spacing"], 1.2);
    assert!(record.get("native_ink").is_none());
    let content = pdf.get_and_decode_page_content(page).unwrap();
    let paint_and_shows: Vec<_> = content.operations.iter()
        .filter(|op| matches!(op.operator.as_str(), "f" | "Tj")).collect();
    let operators: Vec<_> = paint_and_shows.iter().map(|op| op.operator.as_str()).collect();
    assert_eq!(operators, ["Tj", "f", "Tj", "Tj", "Tj", "Tj", "Tj"]);
    assert_eq!(paint_and_shows[0].operands[0].as_str().unwrap(), b"Neighbor");
    assert_eq!(paint_and_shows[4].operands[0].as_str().unwrap(), b" ");
    let fragments = record["fragments"].as_array().unwrap();
    assert_eq!(fragments.len(), 5);
    for (show, fragment) in paint_and_shows[2..].iter().zip(fragments) {
        assert_eq!(digest(show.operands[0].as_str().unwrap()), fragment["digest"].as_str().unwrap());
    }

    let source = engine.open_document(&input).unwrap();
    let reopened = engine.open_document(&output).unwrap();
    assert!(engine.render_page(&source.id, 0, 900).unwrap()
        == engine.render_page(&reopened.id, 0, 900).unwrap(), "Unchanged save changed pixels");
    assert!(std::fs::read(&input).unwrap() == original, "Archived source changed");
    engine.close_document(&reopened.id).unwrap();
    engine.close_document(&source.id).unwrap();
}

const LEGACY_LINES: [(&str, f32); 2] = [("Marked alpha", 450.), ("Marked beta", 432.)];

fn legacy_highlight_control() -> Document {
    let mut pdf = Document::with_version("1.7");
    let pages = pdf.new_object_id();
    let font = pdf.add_object(dictionary! {"Type" => "Font", "Subtype" => "Type1", "BaseFont" => "Courier"});
    let neighbor = "BT /F1 12 Tf 1 0 0 1 50 100 Tm (Neighbor) Tj ET\n";
    let paragraph: String = LEGACY_LINES.iter().map(|(text, y)| {
        format!("q BT /F1 12 Tf 0 Tc 0 Tw 100 Tz 0 Ts 0 Tr 0 0 0 rg 1 0 0 1 100 {y} Tm ({text}) Tj ET Q\n")
    }).collect();
    let content = pdf.add_object(Stream::new(dictionary! {}, format!("{neighbor}{paragraph}").into_bytes()));
    let page = pdf.add_object(dictionary! {
        "Type" => "Page", "Parent" => pages, "MediaBox" => vec![0.into(), 0.into(), 600.into(), 800.into()],
        "Resources" => dictionary! {"Font" => dictionary! {"F1" => font}}, "Contents" => content,
    });
    pdf.objects.insert(pages, dictionary! {"Type" => "Pages", "Kids" => vec![page.into()], "Count" => 1}.into());
    let catalog = pdf.add_object(dictionary! {"Type" => "Catalog", "Pages" => pages});
    pdf.trailer.set("Root", catalog);

    // Author geometry from the PDFium-bound source font and character boxes.
    // Folio's layout, fit, and replay code never provide the expected values.
    let mut bytes = Vec::new();
    pdf.save_to(&mut bytes).unwrap();
    let pdfium = Pdfium::default();
    let measured = pdfium.load_pdf_from_byte_slice(&bytes, None).unwrap();
    let measured_page = measured.pages().get(0).unwrap();
    let first = measured_page.objects().get(1).unwrap();
    let ascent = first.as_text_object().unwrap().font().ascent(PdfPoints::new(12.)).unwrap().value;
    let text_page = measured_page.text().unwrap();
    let mut paint = String::new();
    for index in [1, 2] {
        let object = measured_page.objects().get(index).unwrap();
        let chars = text_page.chars_for_object(object.as_text_object().unwrap()).unwrap();
        let mut boxes = chars.iter().filter(|ch| !ch.unicode_char().unwrap().is_whitespace())
            .map(|ch| ch.tight_bounds().unwrap());
        let first = boxes.next().unwrap();
        let (mut left, mut bottom, mut right, mut top) =
            (first.left().value, first.bottom().value, first.right().value, first.top().value);
        for bounds in boxes {
            left = left.min(bounds.left().value);
            bottom = bottom.min(bounds.bottom().value);
            right = right.max(bounds.right().value);
            top = top.max(bounds.top().value);
        }
        bottom -= 2.;
        right += 1.;
        top += 2.;
        paint.push_str(&format!("q 1 1 0 rg {left} {bottom} {} {} re f Q\n", right - left, top - bottom));
    }
    pdf.change_page_content(page, format!("{neighbor}{paint}{paragraph}").into_bytes()).unwrap();
    let logical_text = LEGACY_LINES.map(|(text, _)| text).join("\n");
    let fragments = LEGACY_LINES.map(|(text, y)| json!({
        "font": "Courier", "program": null, "size": 12, "color": [0, 0, 0, 255],
        "origin": [100., y], "digest": digest(text.as_bytes()),
    }));
    let memory = json!({"version": 2, "paragraphs": [{
        "bounds": [100., 400., 300., LEGACY_LINES[0].1 + ascent], "alignment": "left", "spacing": 1.5,
        "runs": [{"text": logical_text, "styleId": 0}],
        "styles": [{"resource": b"F1", "sample": b"A", "size": 12, "color": [0, 0, 0, 255], "background_id": 0}],
        "fragments": fragments,
        "backgrounds": [{"color": [255, 255, 0], "padding": [0, 2, 1, 2]}],
    }]});
    pdf.get_dictionary_mut(page).unwrap().set("FolioStyledParagraphs",
        Object::string_literal(serde_json::to_vec(&memory).unwrap()));
    pdf
}

fn inspect_legacy_control(engine: &PdfEngine, id: &str) -> folio_engine::StyledParagraphSelection {
    let seed = engine.list_text_runs(id, 0).unwrap().runs.into_iter()
        .find(|run| run.text == LEGACY_LINES[0].0).unwrap();
    engine.suggest_styled_paragraph(id, 0, seed.object_index, &seed.text).unwrap()
}

#[test]
fn exact_v2_highlight_replay_rejects_baseline_and_paint_drift() {
    let _registry = REGISTRY.lock().unwrap_or_else(|error| error.into_inner());
    let engine = engine();
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("control.pdf");
    let mut control = legacy_highlight_control();
    let (page, memory) = paragraph_memory(&control);
    control.save(&path).unwrap();
    let original = std::fs::read(&path).unwrap();
    let source = engine.open_document(&path).unwrap();
    let selection = inspect_legacy_control(&engine, &source.id);
    assert_eq!(selection.line_spacing, Some(1.5));
    assert_eq!(selection.bounds.width, 200.);
    assert_eq!(selection.styles[0].background_color.as_deref(), Some("#FFFF00"));
    let draft = StyledParagraphLayoutRequest {
        baseline_anchor: None, object_indices: selection.object_indices, expected_text: selection.text,
        runs: selection.runs, style_changes: vec![], bounds: selection.bounds,
        alignment: selection.alignment.unwrap(), line_spacing: selection.line_spacing.unwrap(),
    };
    let layout = engine.layout_styled_paragraph(&source.id, 0, &draft).unwrap();
    assert_eq!(layout.pdf_bounds, serde_json::from_value::<[f32; 4]>(memory["paragraphs"][0]["bounds"].clone()).unwrap());
    assert_eq!(layout.lines.iter().map(|line| line.baseline).collect::<Vec<_>>(),
        LEGACY_LINES.map(|(_, y)| y));
    let preview = engine.preview_styled_paragraph(&source.id, 0, &draft).unwrap();
    assert!(engine.render_page(&preview.id, 0, 900).unwrap()
        == engine.render_page(&source.id, 0, 900).unwrap(), "Exact v2 replay changed pixels");
    let result = Document::load_mem(&engine.source_bytes(&preview.id).unwrap()).unwrap();
    let (_, replayed) = paragraph_memory(&result);
    assert_eq!(replayed["version"], 2);
    let record = &replayed["paragraphs"][0];
    assert_eq!(record["spacing"], 1.5);
    assert!(record.get("native_ink").is_none());

    let mut drifted_baseline = control.clone();
    let mut drifted_memory = memory;
    let top = &mut drifted_memory["paragraphs"][0]["bounds"][3];
    *top = json!(top.as_f64().unwrap() + 0.4475);
    drifted_baseline.get_dictionary_mut(page).unwrap().set("FolioStyledParagraphs",
        Object::string_literal(serde_json::to_vec(&drifted_memory).unwrap()));
    let mut drifted_paint = control;
    let mut content = drifted_paint.get_and_decode_page_content(page).unwrap();
    let rectangle = content.operations.iter_mut().find(|op| op.operator == "re").unwrap();
    let width = &mut rectangle.operands[2];
    *width = Object::Real(width.as_float().unwrap() + 0.125);
    drifted_paint.change_page_content(page, content.encode().unwrap()).unwrap();
    for (name, mut pdf) in [("baseline", drifted_baseline), ("paint", drifted_paint)] {
        let drifted_path = dir.path().join(format!("{name}-drift.pdf"));
        pdf.save(&drifted_path).unwrap();
        let drifted = engine.open_document(&drifted_path).unwrap();
        let fallback = inspect_legacy_control(&engine, &drifted.id);
        // Fallback can infer a soft break where the v2 draft stored a hard break.
        assert!(
            fallback.text.split_whitespace().eq(draft.expected_text.split_whitespace()),
            "{name} drift changed the extracted words: {:?}", fallback.text,
        );
        assert!(
            fallback.bounds.width < draft.bounds.width - 10.,
            "{name} drift retained the stored frame",
        );
        engine.close_document(&drifted.id).unwrap();
    }
    assert!(std::fs::read(&path).unwrap() == original, "Control source changed");
    engine.close_document(&preview.id).unwrap();
    engine.close_document(&source.id).unwrap();
}

#[test]
fn native_ink_memory_replays_after_font_release_and_rejects_changed_measurement_flags(){
 let _registry=REGISTRY.lock().unwrap_or_else(|error|error.into_inner());
 let e=engine();let dir=tempfile::tempdir().unwrap();let path=dir.path().join("native-ink.pdf");fixture(&path,0,true,false);let source=e.open_document(&path).unwrap();let font=e.fonts().register(std::fs::read(root().join("../tests/fixtures/corpus/fonts/DejaVuSerif.ttf")).unwrap()).unwrap();let mut draft=request(&e,&source.id,1);draft.runs[0].text="Café marked words".into();draft.style_changes=vec![StyledParagraphStyleChange{style_id:0,source_style_id:0,font_size:Some(18.),color:None,font_id:Some(font.id.clone())}];draft.line_spacing=1.5;draft.bounds=e.fit_styled_paragraph(&source.id,0,&draft).unwrap();let preview=e.preview_styled_paragraph(&source.id,0,&draft).unwrap();let bytes=e.source_bytes(&preview.id).unwrap();let pixels=e.render_page(&preview.id,0,900).unwrap();e.fonts().remove(&font.id).unwrap();
 let saved=dir.path().join("saved.pdf");std::fs::write(&saved,&bytes).unwrap();let reopened=e.open_document(&saved).unwrap();let run=e.list_text_runs(&reopened.id,0).unwrap().runs.into_iter().find(|r|r.text.contains("Café")).unwrap();let s=e.suggest_styled_paragraph(&reopened.id,0,run.object_index,&run.text).unwrap();assert_eq!(s.line_spacing,Some(1.5));let replay=StyledParagraphLayoutRequest{baseline_anchor:None,object_indices:s.object_indices,expected_text:s.text,runs:s.runs,style_changes:vec![],bounds:s.bounds,alignment:s.alignment.unwrap(),line_spacing:s.line_spacing.unwrap()};let repeated=e.preview_styled_paragraph(&reopened.id,0,&replay).unwrap();assert!(e.render_page(&repeated.id,0,900).unwrap()==pixels,"Native-ink replay changed pixels");
 let pdf=Document::load_mem(&bytes).unwrap();let page=*pdf.get_pages().get(&1).unwrap();let metadata:serde_json::Value=serde_json::from_slice(pdf.get_dictionary(page).unwrap().get(b"FolioStyledParagraphs").unwrap().as_str().unwrap()).unwrap();assert_eq!(metadata["version"],5);assert_eq!(metadata["paragraphs"][0]["native_ink"],true);assert_eq!(metadata["paragraphs"][0]["text_alignment"],true);
 for case in 0..2{let mut pdf=pdf.clone();let mut value=metadata.clone();if case==0{value["paragraphs"][0]["native_ink"]=serde_json::json!(false);}else{value["version"]=serde_json::json!(2);}pdf.get_dictionary_mut(page).unwrap().set("FolioStyledParagraphs",lopdf::Object::string_literal(serde_json::to_vec(&value).unwrap()));let path=dir.path().join(format!("forged-{case}.pdf"));pdf.save(&path).unwrap();let bad=e.open_document(&path).unwrap();let r=e.list_text_runs(&bad.id,0).unwrap().runs.into_iter().find(|r|r.text.contains("Café")).unwrap();if let Ok(s)=e.suggest_styled_paragraph(&bad.id,0,r.object_index,&r.text){assert_eq!(s.line_spacing,None);}e.close_document(&bad.id).unwrap();}
 for id in [&source.id,&preview.id,&reopened.id,&repeated.id]{e.close_document(id).unwrap();}
}

#[test]
#[ignore = "Opt-in integration uses installed Node/Vite to build the real editor request"]
fn editor_normalized_legacy_runs_and_unused_palette_keep_exact_legacy_replay(){
 let _registry=REGISTRY.lock().unwrap_or_else(|error|error.into_inner());
 use std::io::Write;
 use std::process::{Command,Stdio};
 let e=engine();let dir=tempfile::tempdir().unwrap();let control=legacy_highlight_control();
 for case in 0..2{
  let mut pdf=control.clone();let (page,mut m)=paragraph_memory(&pdf);
  let p=&mut m["paragraphs"][0];
  if case==0{let runs=p["runs"].as_array_mut().unwrap();let mut second=runs[0].clone();let text=runs[0]["text"].as_str().unwrap().to_string();let split=text.find(' ').unwrap()+1;runs[0]["text"]=text[..split].into();second["text"]=text[split..].into();runs.insert(1,second);}
  else{let styles=p["styles"].as_array_mut().unwrap();styles.insert(0,styles[0].clone());for run in p["runs"].as_array_mut().unwrap(){run["styleId"]=(run["styleId"].as_u64().unwrap()+1).into();}}
  pdf.get_dictionary_mut(page).unwrap().set("FolioStyledParagraphs",lopdf::Object::string_literal(serde_json::to_vec(&m).unwrap()));let path=dir.path().join(format!("normalized-{case}.pdf"));pdf.save(&path).unwrap();let source=e.open_document(&path).unwrap();let pixels=e.render_page(&source.id,0,900).unwrap();let s=inspect_legacy_control(&e,&source.id);assert_eq!(s.line_spacing,Some(1.5),"Equivalent legacy metadata must replay");
  let mut child=Command::new("node").arg("scripts/styled-request-test-helper.mjs").current_dir(root().join("..")).stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::piped()).spawn().unwrap();child.stdin.take().unwrap().write_all(&serde_json::to_vec(&s).unwrap()).unwrap();let output=child.wait_with_output().unwrap();assert!(output.status.success(),"Editor bridge failed: {}",String::from_utf8_lossy(&output.stderr));let draft:StyledParagraphLayoutRequest=serde_json::from_slice(&output.stdout).unwrap();
  if case==0{assert_ne!(draft.runs,s.runs);}else{assert!(!draft.style_changes.is_empty());}
  assert_eq!(e.fit_styled_paragraph(&source.id, 0, &draft).unwrap(), draft.bounds);
  let preview = e.preview_styled_paragraph(&source.id, 0, &draft).unwrap();
  let result = Document::load_mem(&e.source_bytes(&preview.id).unwrap()).unwrap();
  let page = result.get_pages()[&1];
  let metadata: serde_json::Value = serde_json::from_slice(
      result.get_dictionary(page).unwrap().get(b"FolioStyledParagraphs").unwrap().as_str().unwrap(),
  ).unwrap();
  let record = &metadata["paragraphs"][0];
  // Explicit baseline persistence can raise the schema version while keeping
  // the source's legacy font metrics, alignment, and ink policy.
  assert!(record["first_baseline"].is_number());
  for policy in ["native_ink", "text_alignment", "ink_vertical", "occurrence_metrics"] {
      assert!(record.get(policy).is_none_or(|flag| flag == false), "Replayed with {policy}: {record}");
  }
  assert!(e.render_page(&preview.id, 0, 900).unwrap() == pixels, "Normalized legacy no-op changed pixels");
  e.close_document(&preview.id).unwrap();
  e.close_document(&source.id).unwrap();
 }
}



#[test]
fn unmarked_full_font_ink_replays_after_registry_release_with_blank_lines(){
 let _registry=REGISTRY.lock().unwrap_or_else(|error|error.into_inner());
 let e=engine();let dir=tempfile::tempdir().unwrap();
 for rotation in [0,90,180,270]{for (text,spacing) in [("Café\n\ngyp\n",0.8),("Café\ngyp",1.)]{
  let path=dir.path().join("plain.pdf");fixture(&path,rotation,false,false);
  let mut pdf=Document::load(&path).unwrap();let page=*pdf.get_pages().get(&1).unwrap();pdf.get_dictionary_mut(page).unwrap().set("UserUnit",lopdf::Object::Real(1.7));pdf.save(&path).unwrap();
  let source=e.open_document(&path).unwrap();let original=e.source_bytes(&source.id).unwrap();
  let font=e.fonts().register(std::fs::read(root().join("../tests/fixtures/corpus/fonts/DejaVuSerif.ttf")).unwrap()).unwrap();
  let mut draft=request(&e,&source.id,0);draft.runs=vec![StyledParagraphRun{text:text.into(),style_id:0}];
  draft.style_changes=vec![StyledParagraphStyleChange{style_id:0,source_style_id:0,font_size:Some(18.),color:None,font_id:Some(font.id.clone())}];
  draft.bounds=folio_engine::AnnotationRect{x:150.,y:150.,width:250.,height:250.};draft.line_spacing=spacing;
  let layout=e.layout_styled_paragraph(&source.id,0,&draft).unwrap();if spacing==0.8{assert_eq!(layout.lines.len(),4);assert!(layout.lines[1].ascent>layout.lines[2].ascent);}
  else{assert_eq!(layout.lines.len(),2);assert!(((layout.lines[0].baseline-layout.lines[1].baseline)*1.7-18.).abs()<0.001,"full-font ink must preserve requested18physical pt leading");}
  let preview=e.preview_styled_paragraph(&source.id,0,&draft).unwrap();let saved=dir.path().join("saved.pdf");std::fs::write(&saved,e.source_bytes(&preview.id).unwrap()).unwrap();
  e.fonts().remove(&font.id).unwrap();let reopened=e.open_document(&saved).unwrap();
  let pdf=Document::load(&saved).unwrap();let page=*pdf.get_pages().get(&1).unwrap();let meta:serde_json::Value=serde_json::from_slice(pdf.get_dictionary(page).unwrap().get(b"FolioStyledParagraphs").unwrap().as_str().unwrap()).unwrap();assert_eq!(meta["version"],5);assert_eq!(meta["paragraphs"][0]["ink_vertical"],true);assert_eq!(meta["paragraphs"][0]["native_ink"],true);assert!(meta["paragraphs"][0].get("backgrounds").is_none());
  let ids=e.list_text_runs(&reopened.id,0).unwrap().runs.into_iter().filter(|r|r.text.trim()!="Neighbor").map(|r|r.object_index).collect::<Vec<_>>();let s=e.inspect_styled_paragraph(&reopened.id,0,&ids).unwrap();assert_eq!(s.text,text);for (a,b) in [s.bounds.x,s.bounds.y,s.bounds.width,s.bounds.height].into_iter().zip([draft.bounds.x,draft.bounds.y,draft.bounds.width,draft.bounds.height]){assert!((a-b).abs()<0.001,"physical display round trip: {a} vs {b}");}
  let again=StyledParagraphLayoutRequest{baseline_anchor:None,object_indices:s.object_indices,expected_text:s.text,runs:s.runs,style_changes:vec![],bounds:s.bounds,alignment:s.alignment.unwrap(),line_spacing:s.line_spacing.unwrap()};
  assert_eq!(e.layout_styled_paragraph(&reopened.id,0,&again).unwrap(),layout);let repeated=e.preview_styled_paragraph(&reopened.id,0,&again).unwrap();
  assert_eq!(e.render_page(&preview.id,0,900).unwrap(),e.render_page(&repeated.id,0,900).unwrap());assert_eq!(e.source_bytes(&source.id).unwrap(),original);assert_eq!(std::fs::read(&path).unwrap(),original.as_ref());
  for id in [&source.id,&preview.id,&reopened.id,&repeated.id]{e.close_document(id).unwrap();}
 }}
}
