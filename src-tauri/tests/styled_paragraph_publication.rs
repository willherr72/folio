use folio_engine::{AnnotationRect,ExportRequest,PagePlan,ParagraphAlignment,ParagraphFormatting,PdfEngine,StyledParagraphLayoutRequest,StyledParagraphRun};
use lopdf::{dictionary,Document,Object,Stream};
use std::path::{Path,PathBuf};
fn engine()->PdfEngine{PdfEngine::start(PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("resources/pdfium/pdfium.dll")).unwrap()}
fn fixture(path:&Path,rotation:i32,extra:&str){
 let mut pdf=Document::with_version("1.7");let pages=pdf.new_object_id();
 let plain=pdf.add_object(dictionary!{"Type"=>"Font","Subtype"=>"Type1","BaseFont"=>"Courier"});
 let bold=pdf.add_object(dictionary!{"Type"=>"Font","Subtype"=>"Type1","BaseFont"=>"Helvetica-Bold"});
 let stream=pdf.add_object(Stream::new(dictionary!{},format!("BT /F1 12 Tf 50 500 Td (One ) Tj ET BT /F2 20 Tf 0 .5 0 rg 95 500 Td (Two) Tj ET BT /F1 12 Tf 0 0 0 rg 50 100 Td (Neighbor) Tj ET {extra}").into_bytes()));
 let note=pdf.add_object(dictionary!{"Type"=>"Annot","Subtype"=>"Text","Rect"=>vec![300.into(),100.into(),318.into(),118.into()],"Contents"=>Object::string_literal("Keep note"),"NM"=>Object::string_literal("mixed-note"),"T"=>Object::string_literal("Reviewer"),"F"=>4});
 let page=pdf.add_object(dictionary!{"Type"=>"Page","Parent"=>pages,"MediaBox"=>vec![0.into(),0.into(),500.into(),600.into()],"CropBox"=>vec![10.into(),20.into(),490.into(),580.into()],"Rotate"=>rotation,"Resources"=>dictionary!{"Font"=>dictionary!{"F1"=>plain,"F2"=>bold}},"Contents"=>stream,"Annots"=>vec![note.into()]});
 pdf.objects.insert(pages,dictionary!{"Type"=>"Pages","Kids"=>vec![page.into()],"Count"=>1}.into());let root=pdf.add_object(dictionary!{"Type"=>"Catalog","Pages"=>pages});pdf.trailer.set("Root",root);pdf.save(path).unwrap();
}
fn run(text:&str,style_id:usize)->StyledParagraphRun{StyledParagraphRun{text:text.into(),style_id}}

fn paragraph_next_to_link(path: &Path) -> (Document, lopdf::ObjectId) {
    fixture(path, 0, "");
    let mut pdf = Document::load(path).unwrap();
    let page_id = pdf.get_pages()[&1];
    let text = pdf.add_object(Stream::new(dictionary! {}, b"BT /F1 12 Tf 60 500 Td (Old) Tj ET".to_vec()));
    let link = pdf.add_object(dictionary! {
        "Type" => "Annot", "Subtype" => "Link",
        "Rect" => vec![100.into(), 493.into(), 175.into(), 515.into()],
        "Border" => vec![0.into(), 0.into(), 0.into()],
        "Dest" => vec![Object::Reference(page_id), Object::Name(b"Fit".to_vec())],
    });
    let page = pdf.get_dictionary_mut(page_id).unwrap();
    page.set("Contents", text);
    page.set("Annots", vec![Object::Reference(link)]);
    pdf.save(path).unwrap();
    (pdf, link)
}

#[test]
fn uniform_paragraph_checks_saved_link_against_replacement_ink() {
    let engine = engine();
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("uniform-next-to-link.pdf");
    let (pdf, link) = paragraph_next_to_link(&path);
    let original = std::fs::read(&path).unwrap();
    let source = engine.open_document(&path).unwrap();
    let selection = engine.suggest_occurrence_text_paragraph(&source.id, 0, 0, "Old").unwrap();
    let bounds = AnnotationRect { width: 150., height: 40., ..selection.bounds };
    let formatting = ParagraphFormatting::default();
    let occurrence_preview = |replacement: &str, bounds: &AnnotationRect| {
        engine.preview_text_paragraph_occurrence(
            &source.id, &[0], 0, &selection.object_indices, &selection.text,
            replacement, bounds, &formatting,
        )
    };
    let error = occurrence_preview("Old with words", &bounds).unwrap_err();
    assert!(error.to_string().contains("neighboring annotation or form field"), "{error}");
    let error = engine.preview_text_paragraph(
        &source.id, 0, &selection.object_indices, &selection.text, "Old with words", &bounds,
    ).unwrap_err();
    assert!(error.to_string().contains("neighboring annotation or form field"), "{error}");

    // The frame overlaps the link, but the short replacement does not.
    let clear = occurrence_preview("New", &bounds).unwrap();
    engine.close_document(&clear.document.id).unwrap();
    let wrapped = occurrence_preview(
        "Old with new", &AnnotationRect { width: 34., height: 50., ..bounds },
    ).unwrap();
    let saved = temp.path().join("uniform-wrapped-next-to-link.pdf");
    export(&engine, &wrapped.document, &saved);
    let reopened = engine.open_document(&saved).unwrap();
    let text = engine.extract_text(&reopened.id, 0).unwrap();
    assert_eq!(text.lines().map(str::trim).collect::<Vec<_>>(), ["Old", "with", "new"]);
    let saved = Document::load(&saved).unwrap();
    let page_id = saved.get_pages()[&1];
    let page = saved.get_dictionary(page_id).unwrap();
    let annots = saved.dereference(page.get(b"Annots").unwrap()).unwrap().1.as_array().unwrap();
    let output_link = saved.dereference(&annots[0]).unwrap().1.as_dict().unwrap();
    assert_eq!(output_link.get(b"Rect").unwrap(), pdf.get_dictionary(link).unwrap().get(b"Rect").unwrap());
    assert_eq!(output_link.get(b"Dest").unwrap().as_array().unwrap()[0].as_reference().unwrap(), page_id);
    assert_eq!(std::fs::read(&path).unwrap(), original);
    for id in [&reopened.id, &wrapped.document.id, &source.id] { engine.close_document(id).unwrap(); }
}

#[test]
fn styled_paragraph_fits_around_a_saved_link_and_refuses_overlapping_ink() {
    let engine = engine();
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("paragraph-next-to-link.pdf");
    let (pdf, link) = paragraph_next_to_link(&path);
    let original = std::fs::read(&path).unwrap();
    let source = engine.open_document(&path).unwrap();
    let selection = engine.suggest_occurrence_styled_paragraph(&source.id, 0, 0, "Old").unwrap();
    let initial = selection.bounds;
    let mut draft = StyledParagraphLayoutRequest {
        object_indices: selection.object_indices,
        expected_text: selection.text,
        runs: vec![run("Old with words", 0)],
        style_changes: vec![],
        bounds: AnnotationRect { width: 150., height: 40., ..initial.clone() },
        alignment: ParagraphAlignment::Left,
        line_spacing: 1.2,
        baseline_anchor: None,
    };
    let error = engine.preview_styled_paragraph_occurrence(&source.id, &[0], 0, &draft).unwrap_err();
    assert!(error.to_string().contains("neighboring annotation or form field"), "{error}");

    let long = std::mem::replace(&mut draft.runs, vec![run("New", 0)]);
    assert_eq!(engine.fit_occurrence_styled_paragraph(&source.id, 0, &draft).unwrap(), draft.bounds);
    let clear = engine.preview_styled_paragraph_occurrence(&source.id, &[0], 0, &draft).unwrap();
    engine.close_document(&clear.document.id).unwrap();
    draft.runs = long;
    draft.bounds = engine.fit_occurrence_styled_paragraph(&source.id, 0, &draft).unwrap();
    assert_eq!((draft.bounds.x, draft.bounds.y), (initial.x, initial.y));
    assert!(draft.bounds.x + draft.bounds.width < 90., "{:?}", draft.bounds);
    let fitted = engine.preview_styled_paragraph_occurrence(&source.id, &[0], 0, &draft).unwrap();
    let saved = temp.path().join("fitted-next-to-link.pdf");
    export(&engine, &fitted.document, &saved);
    let reopened = engine.open_document(&saved).unwrap();
    let result = engine.extract_text(&reopened.id, 0).unwrap();
    assert_eq!(result.split_whitespace().collect::<Vec<_>>(), ["Old", "with", "words"]);
    assert!(result.lines().count() > 1);
    let saved = Document::load(&saved).unwrap();
    let output_page = saved.get_pages()[&1];
    let annots = saved.dereference(saved.get_dictionary(output_page).unwrap().get(b"Annots").unwrap()).unwrap().1.as_array().unwrap();
    let output_link = saved.dereference(&annots[0]).unwrap().1.as_dict().unwrap();
    assert_eq!(output_link.get(b"Rect").unwrap(), pdf.get_dictionary(link).unwrap().get(b"Rect").unwrap());
    assert_eq!(output_link.get(b"Dest").unwrap().as_array().unwrap()[0].as_reference().unwrap(), output_page);
    assert_eq!(std::fs::read(&path).unwrap(), original);
    for id in [&reopened.id, &fitted.document.id, &source.id] { engine.close_document(id).unwrap(); }
}

#[test]
fn fit_recovers_oversized_frames_beside_text_and_above_artwork() {
    let engine = engine();
    let temp = tempfile::tempdir().unwrap();
    for (name, beside, below) in [
        ("beside", true, false), ("above", false, true), ("corner", true, true), ("floating-side", true, true),
    ] {
        let floating_side = name == "floating-side";
        let path = temp.path().join(format!("{name}.pdf"));
        let (mut pdf, _) = paragraph_next_to_link(&path);
        let mut content = b"BT /F1 12 Tf 60 500 Td (Old) Tj ET".to_vec();
        if floating_side {
            content.extend_from_slice(b" BT /F1 12 Tf 115 482 Td (RIGHT) Tj ET");
        } else if beside {
            content.extend_from_slice(b" BT /F1 30 Tf 115 499 Td (RIGHT) Tj ET");
        }
        if below {
            content.extend_from_slice(b" q 0 .5 .5 rg 50 425 125 8 re f Q");
        }
        let content = pdf.add_object(Stream::new(dictionary! {}, content));
        let page = pdf.get_pages()[&1];
        let page = pdf.get_dictionary_mut(page).unwrap();
        page.set("Contents", content);
        page.remove(b"Annots");
        if floating_side {
            page.set("CropBox", vec![10.into(), 20.into(), 210.into(), 580.into()]);
        }
        pdf.save(&path).unwrap();
        let original = std::fs::read(&path).unwrap();
        let source = engine.open_document(&path).unwrap();
        let selection = engine.inspect_occurrence_styled_paragraph(&source.id, 0, &[0]).unwrap();
        let original_bounds = selection.bounds.clone();
        let edited = if floating_side { "Old Old Old Old Old Old Old" } else { "Old Old Old" };
        let mut request = StyledParagraphLayoutRequest {
            object_indices: selection.object_indices,
            expected_text: selection.text,
            runs: vec![run(edited, 0)],
            style_changes: vec![],
            bounds: AnnotationRect { width: 150., height: 100., ..selection.bounds },
            alignment: ParagraphAlignment::Left,
            line_spacing: 1.2,
            baseline_anchor: selection.baseline_anchor,
        };
        let error = engine.preview_styled_paragraph_occurrence(&source.id, &[0], 0, &request).unwrap_err();
        let expected = if beside { "overlap neighboring text" } else { "overlaps graphics" };
        assert!(error.to_string().contains(expected), "{name}: {error}");
        if floating_side {
            let mut manual = request.clone();
            manual.bounds.width = 54.;
            manual.bounds.height = 70.;
            let works = engine.preview_styled_paragraph_occurrence(&source.id, &[0], 0, &manual).unwrap();
            engine.close_document(&works.document.id).unwrap();
        }
        let wide = request.bounds.width;
        let tall = request.bounds.height;
        request.bounds = engine.fit_occurrence_styled_paragraph(&source.id, 0, &request).unwrap();
        assert_eq!(request.bounds.x, original_bounds.x, "{name}");
        assert_eq!(request.bounds.y, original_bounds.y, "{name}");
        if beside { assert!(request.bounds.width < wide, "{name}: {:?}", request.bounds); }
        if below { assert!(request.bounds.height < tall, "{name}: {:?}", request.bounds); }
        let laid_out = engine.layout_occurrence_styled_paragraph(&source.id, 0, &request).unwrap();
        assert_eq!(laid_out.lines[0].baseline, 500., "{name}");
        let fitted = engine.preview_styled_paragraph_occurrence(&source.id, &[0], 0, &request).unwrap();
        let saved = temp.path().join(format!("saved-{name}.pdf"));
        export(&engine, &fitted.document, &saved);
        let reopened = engine.open_document(&saved).unwrap();
        let runs = engine.list_occurrence_text_runs(&reopened.id, 0).unwrap().runs;
        let text = runs.iter().map(|r| r.text.trim()).collect::<Vec<_>>().join(" ");
        assert_eq!(text, if beside { format!("{edited} RIGHT") } else { edited.into() });
        assert_eq!(std::fs::read(&path).unwrap(), original);
        for id in [&reopened.id, &fitted.document.id, &source.id] { engine.close_document(id).unwrap(); }
    }
}

#[test]
fn fit_uses_the_clearance_between_staggered_obstacles() {
    let engine = engine();
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("staggered-artwork.pdf");
    let (mut pdf, _) = paragraph_next_to_link(&path);
    let content = pdf.add_object(Stream::new(
        dictionary! {},
        b"BT /F1 12 Tf 60 500 Td (Old) Tj ET \
          q 0 .5 .5 rg 95 425 100 8 re f 118 472 77 22 re f Q".to_vec(),
    ));
    let page = pdf.get_pages()[&1];
    let page = pdf.get_dictionary_mut(page).unwrap();
    page.set("Contents", content);
    page.set("CropBox", vec![10.into(), 390.into(), 210.into(), 580.into()]);
    page.remove(b"Annots");
    pdf.save(&path).unwrap();
    let original = std::fs::read(&path).unwrap();

    let source = engine.open_document(&path).unwrap();
    let selection = engine.inspect_occurrence_styled_paragraph(&source.id, 0, &[0]).unwrap();
    let replacement = "Old Old Old Old Old Old Old Old Old Old";
    let mut draft = StyledParagraphLayoutRequest {
        object_indices: selection.object_indices,
        expected_text: selection.text,
        runs: vec![run(replacement, 0)],
        style_changes: vec![],
        bounds: AnnotationRect { width: 150., height: 100., ..selection.bounds.clone() },
        alignment: ParagraphAlignment::Left,
        line_spacing: 1.2,
        baseline_anchor: selection.baseline_anchor,
    };
    let mut manual = draft.clone();
    manual.bounds.width = 54.;
    manual.bounds.height = 70.;
    let known_fit = engine.preview_styled_paragraph_occurrence(&source.id, &[0], 0, &manual).unwrap();
    engine.close_document(&known_fit.document.id).unwrap();

    draft.bounds = engine.fit_occurrence_styled_paragraph(&source.id, 0, &draft).unwrap();
    assert_eq!(draft.bounds.x, selection.bounds.x);
    let layout = engine.layout_occurrence_styled_paragraph(&source.id, 0, &draft).unwrap();
    assert_eq!(layout.lines[0].baseline, 500.);
    let fit = engine.preview_styled_paragraph_occurrence(&source.id, &[0], 0, &draft).unwrap();
    let saved = temp.path().join("saved.pdf");
    export(&engine, &fit.document, &saved);
    let reopened = engine.open_document(&saved).unwrap();
    let text = engine.extract_text(&reopened.id, 0).unwrap();
    assert_eq!(text.split_whitespace().collect::<Vec<_>>().join(" "), replacement);
    assert_eq!(std::fs::read(&path).unwrap(), original);
    for id in [&reopened.id, &fit.document.id, &source.id] { engine.close_document(id).unwrap(); }
}

#[test]
fn fit_finds_an_intermediate_width_and_height_from_a_clear_initial_area() {
    let engine = engine();
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("stepped-margin.pdf");
    let (mut pdf, _) = paragraph_next_to_link(&path);
    let content = pdf.add_object(Stream::new(
        dictionary! {},
        b"BT /F1 12 Tf 60 500 Td (Old) Tj ET \
          q 0 .5 .5 rg 85 412 110 18 re f 116 462 79 28 re f Q".to_vec(),
    ));
    let page = pdf.get_pages()[&1];
    let page = pdf.get_dictionary_mut(page).unwrap();
    page.set("Contents", content);
    page.set("CropBox", vec![10.into(), 405.into(), 210.into(), 580.into()]);
    page.remove(b"Annots");
    pdf.save(&path).unwrap();
    let original = std::fs::read(&path).unwrap();
    let source = engine.open_document(&path).unwrap();
    let selection = engine.inspect_occurrence_styled_paragraph(&source.id, 0, &[0]).unwrap();
    let replacement = "Old Old Old Old Old Old Old Old Old Old";
    let mut draft = StyledParagraphLayoutRequest {
        object_indices: selection.object_indices,
        expected_text: selection.text,
        runs: vec![run(replacement, 0)],
        style_changes: vec![],
        bounds: selection.bounds.clone(),
        alignment: ParagraphAlignment::Left,
        line_spacing: 1.2,
        baseline_anchor: selection.baseline_anchor,
    };
    let mut manual = draft.clone();
    manual.bounds.width = 54.;
    manual.bounds.height = 70.;
    let known_fit = engine.preview_styled_paragraph_occurrence(&source.id, &[0], 0, &manual).unwrap();
    engine.close_document(&known_fit.document.id).unwrap();

    draft.bounds = engine.fit_occurrence_styled_paragraph(&source.id, 0, &draft).unwrap();
    assert_eq!(draft.bounds.x, selection.bounds.x);
    assert!(draft.bounds.width > 50. && draft.bounds.width <= 56.);
    assert!(draft.bounds.height > 50. && draft.bounds.height <= 78.);
    let layout = engine.layout_occurrence_styled_paragraph(&source.id, 0, &draft).unwrap();
    assert_eq!(layout.lines[0].baseline, 500.);
    let preview = engine.preview_styled_paragraph_occurrence(&source.id, &[0], 0, &draft).unwrap();
    let saved = temp.path().join("saved.pdf");
    export(&engine, &preview.document, &saved);
    let reopened = engine.open_document(&saved).unwrap();
    let text = engine.extract_text(&reopened.id, 0).unwrap();
    assert_eq!(text.split_whitespace().collect::<Vec<_>>().join(" "), replacement);
    assert_eq!(std::fs::read(&path).unwrap(), original);
    for id in [&reopened.id, &preview.document.id, &source.id] {
        engine.close_document(id).unwrap();
    }
}

#[test]
fn combined_fit_can_grow_down_before_widening() {
    let engine = engine();
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("artwork-below-and-right.pdf");
    let (mut pdf, _) = paragraph_next_to_link(&path);
    let contents = pdf.add_object(Stream::new(
        dictionary! {},
        b"BT /F1 12 Tf 60 500 Td (Old) Tj ET q 0 .5 .5 rg 119 422 60 61 re f Q".to_vec(),
    ));
    let page = pdf.get_pages()[&1];
    let page = pdf.get_dictionary_mut(page).unwrap();
    page.set("Contents", contents);
    page.set("CropBox", vec![10.into(), 425.into(), 175.into(), 580.into()]);
    page.remove(b"Annots");
    pdf.save(&path).unwrap();
    let original = std::fs::read(&path).unwrap();

    let source = engine.open_document(&path).unwrap();
    let selection = engine.inspect_occurrence_styled_paragraph(&source.id, 0, &[0]).unwrap();
    let replacement = "Old Old Old Old Old Old Old Old Old Old";
    let mut draft = StyledParagraphLayoutRequest {
        object_indices: selection.object_indices,
        expected_text: selection.text,
        runs: vec![run(replacement, 0)],
        style_changes: vec![],
        bounds: AnnotationRect { width: 30., height: 20., ..selection.bounds },
        alignment: ParagraphAlignment::Left,
        line_spacing: 1.2,
        baseline_anchor: selection.baseline_anchor,
    };
    let mut manual = draft.clone();
    manual.bounds.width = 54.;
    manual.bounds.height = 75.;
    let known_fit = engine.preview_styled_paragraph_occurrence(&source.id, &[0], 0, &manual).unwrap();
    engine.close_document(&known_fit.document.id).unwrap();

    let fitted = engine.fit_occurrence_styled_paragraph(&source.id, 0, &draft).unwrap();
    assert_eq!(fitted.x, draft.bounds.x);
    assert!(fitted.width > draft.bounds.width && fitted.width < 59.);
    assert!(fitted.height > draft.bounds.height);
    draft.bounds = fitted;
    let layout = engine.layout_occurrence_styled_paragraph(&source.id, 0, &draft).unwrap();
    assert_eq!(layout.lines[0].baseline, 500.);
    let preview = engine.preview_styled_paragraph_occurrence(&source.id, &[0], 0, &draft).unwrap();
    let saved = temp.path().join("saved.pdf");
    export(&engine, &preview.document, &saved);
    let reopened = engine.open_document(&saved).unwrap();
    let text = engine.extract_text(&reopened.id, 0).unwrap();
    assert_eq!(text.split_whitespace().collect::<Vec<_>>().join(" "), replacement);
    assert_eq!(engine.render_page(&preview.document.id, 0, 600).unwrap(), engine.render_page(&reopened.id, 0, 600).unwrap());
    assert_eq!(std::fs::read(&path).unwrap(), original);
    for id in [&reopened.id, &preview.document.id, &source.id] { engine.close_document(id).unwrap(); }
}

#[test]
fn fit_wraps_a_tall_run_below_the_source_baseline_headroom() {
    use folio_engine::StyledParagraphStyleChange;

    let engine = engine();
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("small-first-line-near-crop.pdf");
    let (mut pdf, _) = paragraph_next_to_link(&path);
    let page = pdf.get_pages()[&1];
    let page = pdf.get_dictionary_mut(page).unwrap();
    page.set("CropBox", vec![10.into(), 390.into(), 210.into(), 512.into()]);
    page.remove(b"Annots");
    pdf.save(&path).unwrap();
    let original = std::fs::read(&path).unwrap();

    let source = engine.open_document(&path).unwrap();
    let selection = engine.inspect_occurrence_styled_paragraph(&source.id, 0, &[0]).unwrap();
    let mut draft = StyledParagraphLayoutRequest {
        object_indices: selection.object_indices,
        expected_text: selection.text,
        runs: vec![run("Old ", 0), run("big", 1)],
        style_changes: vec![StyledParagraphStyleChange {
            style_id: 1, source_style_id: 0, font_size: Some(28.), color: None, font_id: None,
        }],
        bounds: AnnotationRect { width: 105., height: 20., ..selection.bounds },
        alignment: ParagraphAlignment::Left,
        line_spacing: 1.2,
        baseline_anchor: selection.baseline_anchor,
    };
    let mut manual = draft.clone();
    manual.bounds.width = 58.;
    manual.bounds.height = 85.;
    let known_fit = engine.preview_styled_paragraph_occurrence(&source.id, &[0], 0, &manual).unwrap();
    engine.close_document(&known_fit.document.id).unwrap();

    let fitted = engine.fit_occurrence_styled_paragraph(&source.id, 0, &draft).unwrap();
    assert_eq!(fitted.x, draft.bounds.x);
    assert!(fitted.width < draft.bounds.width && fitted.height > draft.bounds.height);
    draft.bounds = fitted;
    let layout = engine.layout_occurrence_styled_paragraph(&source.id, 0, &draft).unwrap();
    assert_eq!(layout.lines.len(), 2);
    assert_eq!(layout.lines[0].baseline, 500.);
    let preview = engine.preview_styled_paragraph_occurrence(&source.id, &[0], 0, &draft).unwrap();
    let saved = temp.path().join("mixed-size.pdf");
    export(&engine, &preview.document, &saved);
    let reopened = engine.open_document(&saved).unwrap();
    let runs = engine.list_occurrence_text_runs(&reopened.id, 0).unwrap().runs;
    let styles = runs.iter().map(|run| (run.text.trim(), run.font_size)).collect::<Vec<_>>();
    assert_eq!(styles, [("Old", 12.), ("big", 28.)]);
    assert_eq!(engine.render_page(&preview.document.id, 0, 600).unwrap(), engine.render_page(&reopened.id, 0, 600).unwrap());
    assert_eq!(std::fs::read(&path).unwrap(), original);
    for id in [&reopened.id, &preview.document.id, &source.id] { engine.close_document(id).unwrap(); }
}

#[test]
fn fit_can_wrap_new_words_below_the_link_on_the_original_label() {
    let engine = engine();
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("wide-link-over-label.pdf");
    let (mut pdf, link) = paragraph_next_to_link(&path);
    let rect = vec![58.into(), 498.into(), 130.into(), 511.into()];
    pdf.get_dictionary_mut(link).unwrap().set("Rect", rect.clone());
    pdf.save(&path).unwrap();
    let original = std::fs::read(&path).unwrap();

    let source = engine.open_document(&path).unwrap();
    let selection = engine.inspect_occurrence_styled_paragraph(&source.id, 0, &[0]).unwrap();
    let mut draft = StyledParagraphLayoutRequest {
        object_indices: selection.object_indices,
        expected_text: selection.text,
        runs: vec![run("Old New", 0)],
        style_changes: vec![],
        bounds: AnnotationRect { width: 150., height: 40., ..selection.bounds },
        alignment: ParagraphAlignment::Left,
        line_spacing: 1.2,
        baseline_anchor: selection.baseline_anchor,
    };
    let error = engine.preview_styled_paragraph_occurrence(&source.id, &[0], 0, &draft).unwrap_err();
    assert!(error.to_string().contains("neighboring annotation or form field"), "{error}");
    let mut manual = draft.clone();
    manual.bounds.width = 40.;
    let control = engine.preview_styled_paragraph_occurrence(&source.id, &[0], 0, &manual).unwrap();
    engine.close_document(&control.document.id).unwrap();

    draft.bounds = engine.fit_occurrence_styled_paragraph(&source.id, 0, &draft).unwrap();
    let layout = engine.layout_occurrence_styled_paragraph(&source.id, 0, &draft).unwrap();
    assert_eq!(layout.lines.len(), 2);
    assert_eq!(layout.lines[0].baseline, 500.);
    let preview = engine.preview_styled_paragraph_occurrence(&source.id, &[0], 0, &draft).unwrap();
    let saved = temp.path().join("linked-label.pdf");
    export(&engine, &preview.document, &saved);
    let reopened = engine.open_document(&saved).unwrap();
    let text = engine.extract_text(&reopened.id, 0).unwrap();
    assert_eq!(text.lines().map(str::trim).collect::<Vec<_>>(), ["Old", "New"]);
    let result = Document::load(&saved).unwrap();
    let page_id = result.get_pages()[&1];
    let annotations = result.get_dictionary(page_id).unwrap().get(b"Annots").unwrap();
    let annotations = result.dereference(annotations).unwrap().1.as_array().unwrap();
    assert_eq!(annotations.len(), 1);
    let saved_link = result.dereference(&annotations[0]).unwrap().1.as_dict().unwrap();
    assert_eq!(saved_link.get(b"Rect").unwrap().as_array().unwrap(), &rect);
    assert_eq!(saved_link.get(b"Dest").unwrap().as_array().unwrap()[0].as_reference().unwrap(), page_id);
    assert_eq!(std::fs::read(&path).unwrap(), original);
    for id in [&reopened.id, &preview.document.id, &source.id] { engine.close_document(id).unwrap(); }
}

#[test]
fn styled_fit_preserves_a_link_on_the_original_label_while_avoiding_the_next_link() {
    let engine = engine();
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("linked-label-next-to-link.pdf");
    let (mut pdf, neighbor) = paragraph_next_to_link(&path);
    let page = pdf.get_pages()[&1];
    let label = pdf.add_object(dictionary! {
        "Type" => "Annot", "Subtype" => "Link",
        "Rect" => vec![58.into(), 499.into(), 85.into(), 510.into()],
        "Border" => vec![0.into(), 0.into(), 0.into()],
        "Dest" => vec![Object::Reference(page), Object::Name(b"FitH".to_vec()), 480.into()],
    });
    pdf.get_dictionary_mut(page).unwrap().set("Annots", vec![Object::Reference(neighbor), Object::Reference(label)]);
    pdf.save(&path).unwrap();
    let original = std::fs::read(&path).unwrap();
    let source = engine.open_document(&path).unwrap();
    let selection = engine.suggest_occurrence_styled_paragraph(&source.id, 0, 0, "Old").unwrap();
    let mut draft = StyledParagraphLayoutRequest {
        object_indices: selection.object_indices,
        expected_text: selection.text,
        runs: vec![run("Old Old Old", 0)],
        style_changes: vec![],
        bounds: AnnotationRect { width: 150., height: 50., ..selection.bounds },
        alignment: ParagraphAlignment::Left,
        line_spacing: 1.2,
        baseline_anchor: selection.baseline_anchor,
    };
    let error = engine.preview_styled_paragraph_occurrence(&source.id, &[0], 0, &draft).unwrap_err();
    assert!(error.to_string().contains("neighboring annotation or form field"), "{error}");
    let manual = StyledParagraphLayoutRequest {
        bounds: AnnotationRect { width: 36., ..draft.bounds.clone() },
        ..draft.clone()
    };
    let manually_wrapped = engine.preview_styled_paragraph_occurrence(&source.id, &[0], 0, &manual).unwrap();
    engine.close_document(&manually_wrapped.document.id).unwrap();

    draft.bounds = engine.fit_occurrence_styled_paragraph(&source.id, 0, &draft).unwrap();
    assert_eq!(draft.bounds.x, manual.bounds.x);
    assert!(draft.bounds.x + draft.bounds.width < 90., "{:?}", draft.bounds);
    let fitted = engine.preview_styled_paragraph_occurrence(&source.id, &[0], 0, &draft).unwrap();
    let saved = temp.path().join("fitted-with-both-links.pdf");
    export(&engine, &fitted.document, &saved);
    let reopened = engine.open_document(&saved).unwrap();
    let text = engine.extract_text(&reopened.id, 0).unwrap();
    assert_eq!(text.lines().map(str::trim).collect::<Vec<_>>(), ["Old", "Old", "Old"]);

    let saved = Document::load(&saved).unwrap();
    let output_page = saved.get_pages()[&1];
    let annots = saved.dereference(saved.get_dictionary(output_page).unwrap().get(b"Annots").unwrap()).unwrap().1.as_array().unwrap();
    assert_eq!(annots.len(), 2);
    for (annot, input) in annots.iter().zip([neighbor, label]) {
        let actual = saved.dereference(annot).unwrap().1.as_dict().unwrap();
        let expected = pdf.get_dictionary(input).unwrap();
        assert_eq!(actual.get(b"Rect").unwrap(), expected.get(b"Rect").unwrap());
        let dest = actual.get(b"Dest").unwrap().as_array().unwrap();
        assert_eq!(dest[0].as_reference().unwrap(), output_page);
        assert_eq!(dest[1..], expected.get(b"Dest").unwrap().as_array().unwrap()[1..]);
    }
    assert_eq!(std::fs::read(&path).unwrap(), original);
    for id in [&reopened.id, &fitted.document.id, &source.id] { engine.close_document(id).unwrap(); }
}

#[test]
fn direct_standard_fonts_survive_styled_and_uniform_paragraph_edits() {
    let engine = engine();
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("direct-fonts.pdf");
    fixture(&path, 0, "");
    let mut pdf = Document::load(&path).unwrap();
    let page = pdf.get_pages()[&1];
    let mut resources = pdf.get_dictionary(page).unwrap().get(b"Resources").unwrap().as_dict().unwrap().clone();
    let mut fonts = resources.get(b"Font").unwrap().as_dict().unwrap().clone();
    for name in [b"F1", b"F2"] {
        let font = pdf.dereference(fonts.get(name).unwrap()).unwrap().1.clone();
        fonts.set(name.to_vec(), font);
    }
    resources.set("Font", fonts.clone());
    pdf.get_dictionary_mut(page).unwrap().set("Resources", resources);
    pdf.save(&path).unwrap();
    let original = std::fs::read(&path).unwrap();
    let source = engine.open_document(&path).unwrap();

    let uniform = engine.inspect_text_paragraph(&source.id, 0, &[0]).unwrap();
    let rect = AnnotationRect { x: 40., y: 60., width: 40., height: 40. };
    let uniform_edit = engine.preview_text_paragraph(&source.id, 0, &[0], &uniform.text, "New", &rect).unwrap();
    let uniform_runs = engine.list_text_runs(&uniform_edit.id, 0).unwrap().runs;
    assert!(uniform_runs.iter().any(|run| run.text.trim() == "New" && run.font_name == "Courier"));

    let selected = engine.inspect_occurrence_styled_paragraph(&source.id, 0, &[0, 1]).unwrap();
    assert_eq!(selected.text, "One Two");
    let mapping = engine.map_paragraph_draft(&source.id, 0, &[0, 1], &selected.text, 1, "Two", true).unwrap();
    assert_eq!((mapping.paragraph_start, mapping.paragraph_end), (4, 7));
    let mut draft = request(0);
    draft.runs = vec![run("New ", 0), run("words", 1)];
    let edited = engine.preview_styled_paragraph_occurrence(&source.id, &[0], 0, &draft).unwrap();
    let saved = temp.path().join("saved-direct-fonts.pdf");
    export(&engine, &edited.document, &saved);
    let published = Document::load(&saved).unwrap();
    let page = published.get_pages()[&1];
    let resources = published.get_page_resources(page).unwrap().0.unwrap();
    let saved_fonts = published.dereference(resources.get(b"Font").unwrap()).unwrap().1.as_dict().unwrap();
    for name in [b"F1", b"F2"] {
        assert_eq!(saved_fonts.get(name).unwrap(), fonts.get(name).unwrap());
    }
    let reopened = engine.open_document(&saved).unwrap();
    let runs = engine.list_occurrence_text_runs(&reopened.id, 0).unwrap().runs;
    let bold = runs.iter().find(|run| run.text.trim() == "words").unwrap();
    assert_eq!(bold.font_name, "Helvetica-Bold");
    let restored = engine.suggest_occurrence_styled_paragraph(&reopened.id, 0, bold.object_index, &bold.text).unwrap();
    assert_eq!(restored.runs, draft.runs);
    assert_eq!(restored.bounds, draft.bounds);
    assert!(runs.iter().any(|run| run.text == "Neighbor" && run.font_name == "Courier"));
    assert_eq!(std::fs::read(&path).unwrap(), original);
    for id in [&source.id, &uniform_edit.id, &edited.document.id, &reopened.id] {
        engine.close_document(id).unwrap();
    }

    // Remap a byte the source doesn't use. A font name and matching source
    // pixels alone must not authorize edits with this unproved encoding.
    let source_page = pdf.get_pages()[&1];
    let resources = pdf.get_dictionary_mut(source_page).unwrap().get_mut(b"Resources").unwrap().as_dict_mut().unwrap();
    let fonts = resources.get_mut(b"Font").unwrap().as_dict_mut().unwrap();
    let font = fonts.get_mut(b"F1").unwrap().as_dict_mut().unwrap();
    font.set("Encoding", dictionary! {
        "BaseEncoding"=>"WinAnsiEncoding",
        "Differences"=>vec![Object::Integer(65),Object::Name(b"Z".to_vec())],
    });
    let custom = temp.path().join("custom-direct-encoding.pdf");
    pdf.save(&custom).unwrap();
    let opened = engine.open_document(&custom).unwrap();
    assert!(engine.inspect_occurrence_styled_paragraph(&opened.id, 0, &[0,1]).is_err());
    assert!(engine.inspect_text_paragraph(&opened.id, 0, &[0]).is_err());
    engine.close_document(&opened.id).unwrap();
}

fn request(rotation:i32)->StyledParagraphLayoutRequest{
 let b=match rotation{0=>[40.,60.,180.,200.],90=>[300.,40.,200.,180.],180=>[260.,300.,180.,200.],270=>[60.,260.,200.,180.],_=>unreachable!()};
 StyledParagraphLayoutRequest{baseline_anchor: None,style_changes:vec![],object_indices:vec![0,1],expected_text:"One Two".into(),runs:vec![run("pre",0),run("fix ",1),run("word alpha beta gamma\n",0),run("bold",1)],bounds:AnnotationRect{x:b[0],y:b[1],width:b[2],height:b[3]},alignment:ParagraphAlignment::Justify,line_spacing:1.2}
}
fn export(e:&PdfEngine,source:&folio_engine::DocumentInfo,path:&Path){
 e.export_pdf(ExportRequest{flatten:false,pages:vec![PagePlan{crop: None,id:"page".into(),source_id:source.id.clone(),page_index:0,width:source.pages[0].width,height:source.pages[0].height,rotation:0,overlays:vec![]}]},path).unwrap();
}
#[test]
fn publishes_source_styles_and_preserves_neighbors_notes_and_original_through_save(){
 let e=engine();let temp=tempfile::tempdir().unwrap();
 for rotation in [0,90,180,270]{
  let path=temp.path().join("input.pdf");fixture(&path,rotation,"");let bytes=std::fs::read(&path).unwrap();let source=e.open_document(&path).unwrap();
  let original=e.list_text_runs(&source.id,0).unwrap().runs;let neighbor=original.iter().find(|r|r.text=="Neighbor").unwrap();
  let edited=e.preview_styled_paragraph(&source.id,0,&request(rotation)).unwrap();
  assert_eq!(e.list_native_comments(&edited.id).unwrap()[0].text,"Keep note");
  let output=temp.path().join("saved.pdf");export(&e,&edited,&output);let reopened=e.open_document(&output).unwrap();
  for id in [&edited.id,&reopened.id]{
   let runs=e.list_text_runs(id,0).unwrap().runs;let kept=runs.iter().find(|r|r.text=="Neighbor").unwrap();assert_eq!(kept.bounds,neighbor.bounds);assert_eq!(kept.font_name,neighbor.font_name);
   let bold=runs.iter().find(|r|r.text.trim()=="bold").unwrap();assert_eq!(bold.font_name,"Helvetica-Bold");assert_eq!(bold.font_size,20.);
   assert!(runs.iter().any(|r|r.text=="pre"&&r.font_name=="Courier"&&r.font_size==12.));assert!(!runs.iter().any(|r|r.text=="One"||r.text=="Two"));
   assert_eq!(e.list_native_comments(id).unwrap()[0].text,"Keep note");
  }
  assert_eq!(e.render_page(&edited.id,0,700).unwrap(),e.render_page(&reopened.id,0,700).unwrap());
  assert_eq!(e.source_bytes(&source.id).unwrap().as_ref(),bytes.as_slice());assert_eq!(std::fs::read(&path).unwrap(),bytes);
  for id in [&source.id,&edited.id,&reopened.id]{e.close_document(id).unwrap();}
 }
}
#[test]
fn refuses_graphics_text_collisions_and_invalid_requests_without_source_changes(){
 let e=engine();let temp=tempfile::tempdir().unwrap();let path=temp.path().join("refuse.pdf");
 for extra in ["q 1 0 0 rg 50 430 60 30 re f Q","BT /F1 12 Tf 50 430 Td (Blocking text) Tj ET"]{
  fixture(&path,0,extra);let source=e.open_document(&path).unwrap();let bytes=e.source_bytes(&source.id).unwrap();let error=e.preview_styled_paragraph(&source.id,0,&request(0)).unwrap_err().to_string();assert!(error.contains("overlap"),"{error}");assert_eq!(e.source_bytes(&source.id).unwrap(),bytes);e.close_document(&source.id).unwrap();
 }
 fixture(&path,0,"");let source=e.open_document(&path).unwrap();let bytes=e.source_bytes(&source.id).unwrap();
 let mut bad=request(0);bad.runs[0].style_id=77;assert!(e.preview_styled_paragraph(&source.id,0,&bad).is_err());
 let mut bad=request(0);bad.expected_text="stale".into();assert!(e.preview_styled_paragraph(&source.id,0,&bad).is_err());
 let mut bad=request(0);bad.bounds.height=5.;assert!(e.preview_styled_paragraph(&source.id,0,&bad).is_err());
 assert_eq!(e.source_bytes(&source.id).unwrap(),bytes);e.close_document(&source.id).unwrap();
}
#[test]
fn embedded_and_standard_fragments_publish_with_original_encoding_and_fonts(){
 let e=engine();let temp=tempfile::tempdir().unwrap();let path=temp.path().join("embedded.pdf");
 let mut pdf=Document::load(PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../tests/fixtures/embedded-text/reportlab-subset.pdf")).unwrap();let page=*pdf.get_pages().get(&1).unwrap();
 let stream=pdf.add_object(Stream::new(dictionary!{},b"BT /F2+0 16 Tf 1 0 0 1 30 300 Tm (Caf\x01) Tj ET BT /F1 12 Tf 1 0 0 1 90 300 Tm (mix) Tj ET BT /F1 12 Tf 30 60 Td (Neighbor) Tj ET".to_vec()));pdf.get_dictionary_mut(page).unwrap().set("Contents",stream);pdf.save(&path).unwrap();
 let source=e.open_document(&path).unwrap();let before=e.source_bytes(&source.id).unwrap();let selected=e.inspect_styled_paragraph(&source.id,0,&[0,1]).unwrap();
 let mut value=StyledParagraphLayoutRequest{baseline_anchor: None,style_changes:vec![],object_indices:vec![0,1],expected_text:selected.text,runs:vec![run("Café ",0),run("mix\n\n",1),run("old",0)],bounds:AnnotationRect{x:20.,y:60.,width:200.,height:150.},alignment:ParagraphAlignment::Right,line_spacing:1.2};
 let edited=e.preview_styled_paragraph(&source.id,0,&value).unwrap();
 value.runs[0].text="Cafè".into();assert!(e.preview_styled_paragraph(&source.id,0,&value).is_err());assert_eq!(e.source_bytes(&source.id).unwrap(),before);
 e.close_document(&source.id).unwrap(); // Embedded output must own its font/source bytes.
 let output=temp.path().join("saved.pdf");export(&e,&edited,&output);let reopened=e.open_document(&output).unwrap();
 let runs=e.list_text_runs(&reopened.id,0).unwrap().runs;assert!(runs.iter().any(|r|r.text.trim()=="Café"&&r.is_embedded&&r.font_size==16.));assert!(runs.iter().any(|r|r.text=="old"&&r.is_embedded));assert!(runs.iter().any(|r|r.text=="Neighbor"));
 for id in [&edited.id,&reopened.id]{e.close_document(id).unwrap();}
}
#[test]
fn whitespace_fragments_and_hard_breaks_survive_publication(){
 let e=engine();let temp=tempfile::tempdir().unwrap();let path=temp.path().join("spaces.pdf");fixture(&path,0,"");let source=e.open_document(&path).unwrap();
 let mut value=request(0);value.runs=vec![run("alpha ",0),run(" ",1),run("beta gamma\n\n",0),run("bold  ",1)];
 let edited=e.preview_styled_paragraph(&source.id,0,&value).unwrap();let bytes=e.source_bytes(&edited.id).unwrap();let pdf=Document::load_mem(&bytes).unwrap();let page=*pdf.get_pages().get(&1).unwrap();
 let content=lopdf::content::Content::decode(&pdf.get_page_content(page)).unwrap();
 assert!(content.operations.iter().any(|op|op.operator=="Tj"&&op.operands[0].as_str().ok()==Some(&b" "[..])));
 assert!(content.operations.iter().any(|op|op.operator=="Tj"&&op.operands[0].as_str().ok()==Some(&b"bold  "[..])));
 let output=temp.path().join("saved.pdf");export(&e,&edited,&output);let reopened=e.open_document(&output).unwrap();assert_eq!(e.render_page(&edited.id,0,600).unwrap(),e.render_page(&reopened.id,0,600).unwrap());
 for id in [&source.id,&edited.id,&reopened.id]{e.close_document(id).unwrap();}
}
#[path="support/protected_fixture.rs"]
mod protected_fixture;
#[test]
fn protected_publication_keeps_rights_credentials_and_original_path_guard(){
 let e=engine();let temp=tempfile::tempdir().unwrap();let path=temp.path().join("protected.pdf");
 for writable in [false,true]{
  fixture(&path,0,"");let rights=if writable{lopdf::encryption::Permissions::MODIFIABLE}else{lopdf::encryption::Permissions::PRINTABLE};let original=protected_fixture::encrypt(&std::fs::read(&path).unwrap(),rights);std::fs::write(&path,&original).unwrap();
  let source=e.open_document_with_password(&path,"reader").unwrap();
  if writable{
   let edited=e.preview_styled_paragraph(&source.id,0,&request(0)).unwrap();assert_eq!(edited.protection,source.protection);assert!(e.extract_text(&edited.id,0).is_err());
   let plan=PagePlan{crop: None,id:"p".into(),source_id:edited.id.clone(),page_index:0,width:edited.pages[0].width,height:edited.pages[0].height,rotation:0,overlays:vec![]};
   assert!(e.export_pdf(ExportRequest{pages:vec![plan],flatten:false},&path).is_err());let output=temp.path().join("saved.pdf");export(&e,&edited,&output);
   for password in ["reader","owner"]{let unlocked=folio_engine::protection::unlock_pdf(&std::fs::read(&output).unwrap(),Some(password)).unwrap();let pdf=Document::load_mem(&unlocked.bytes).unwrap();assert!(pdf.extract_text(&[1]).unwrap().contains("bold"));}
   e.close_document(&edited.id).unwrap();
  }else{assert!(e.preview_styled_paragraph(&source.id,0,&request(0)).is_err());}
  assert_eq!(std::fs::read(&path).unwrap(),original);e.close_document(&source.id).unwrap();
 }
}
#[test]
fn normalized_effective_sizes_and_admitted_repeat_edits_keep_source_fonts(){
 let e=engine();let temp=tempfile::tempdir().unwrap();let path=temp.path().join("scaled.pdf");fixture(&path,0,"");
 let mut pdf=Document::load(&path).unwrap();let page=*pdf.get_pages().get(&1).unwrap();let stream=pdf.add_object(Stream::new(dictionary!{},b"BT /F1 6 Tf 2 0 0 2 50 500 Tm (One ) Tj ET BT /F2 20 Tf 0 .5 0 rg 95 500 Td (Two) Tj ET BT /F1 12 Tf 50 100 Td (Neighbor) Tj ET".to_vec()));pdf.get_dictionary_mut(page).unwrap().set("Contents",stream);pdf.save(&path).unwrap();
 let source=e.open_document(&path).unwrap();let mut current=source.clone();
 for text in ["Changed ","Short ","Again "]{
  let runs=e.list_text_runs(&current.id,0).unwrap().runs;let indices=runs.iter().filter(|r|r.text!="Neighbor").map(|r|r.object_index).collect::<Vec<_>>();let selection=e.inspect_styled_paragraph(&current.id,0,&indices).unwrap();let mut value=request(0);value.object_indices=indices;value.expected_text=selection.text;value.runs=vec![run(text,0),run("Bold",1)];value.alignment=ParagraphAlignment::Left;
  let next=e.preview_styled_paragraph(&current.id,0,&value).unwrap();assert!(e.list_text_runs(&next.id,0).unwrap().runs.iter().any(|r|r.text.trim()==text.trim()&&r.font_size==12.));
  if current.id!=source.id{e.close_document(&current.id).unwrap();}current=next;
 }
 e.close_document(&current.id).unwrap();e.close_document(&source.id).unwrap();
}
#[test]
fn publication_keeps_alias_and_distinct_same_name_resource_bindings(){
 let e=engine();let temp=tempfile::tempdir().unwrap();let path=temp.path().join("aliases.pdf");fixture(&path,0,"");let mut pdf=Document::load(&path).unwrap();let page=*pdf.get_pages().get(&1).unwrap();
 let distinct=pdf.add_object(dictionary!{"Type"=>"Font","Subtype"=>"Type1","BaseFont"=>"Courier"});
 let fonts=pdf.get_dictionary_mut(page).unwrap().get_mut(b"Resources").unwrap().as_dict_mut().unwrap().get_mut(b"Font").unwrap().as_dict_mut().unwrap();let original=fonts.get(b"F1").unwrap().clone();fonts.set("Alias",original);fonts.set("F3",distinct);
 let stream=pdf.add_object(Stream::new(dictionary!{},b"BT /Alias 12 Tf 50 500 Td (A ) Tj ET BT /F1 12 Tf 70 500 Td (B ) Tj ET BT /F3 12 Tf 90 500 Td (C) Tj ET".to_vec()));pdf.get_dictionary_mut(page).unwrap().set("Contents",stream);pdf.save(&path).unwrap();
 let source=e.open_document(&path).unwrap();let selected=e.inspect_styled_paragraph(&source.id,0,&[0,1,2]).unwrap();assert_eq!(selected.styles.len(),2);assert_eq!(selected.styles[0].object_indices,[0,1]);
 let mut value=request(0);value.object_indices=vec![0,1,2];value.expected_text=selected.text;value.runs=vec![run("Alias ",0),run("Distinct",1)];
 let edited=e.preview_styled_paragraph(&source.id,0,&value).unwrap();let bytes=e.source_bytes(&edited.id).unwrap();let output=Document::load_mem(&bytes).unwrap();let page=*output.get_pages().get(&1).unwrap();let content=lopdf::content::Content::decode(&output.get_page_content(page)).unwrap();let mut font=vec![];let mut seen=Vec::new();
 for op in content.operations {if op.operator=="Tf"{font=op.operands[0].as_name().unwrap().to_vec();}if op.operator=="Tj"{seen.push((op.operands[0].as_str().unwrap().to_vec(),font.clone()));}}
 assert!(seen.contains(&(b"Alias ".to_vec(),b"Alias".to_vec())));assert!(seen.contains(&(b"Distinct".to_vec(),b"F3".to_vec())));
 let saved=temp.path().join("saved.pdf");export(&e,&edited,&saved);let reopened=e.open_document(&saved).unwrap();assert!(e.extract_text(&reopened.id,0).unwrap().contains("Distinct"));
 for id in [&source.id,&edited.id,&reopened.id]{e.close_document(id).unwrap();}
}
#[test]
fn mixed_cursor_removals_keep_a_relative_following_show_at_its_original_position(){
 let e=engine();let temp=tempfile::tempdir().unwrap();let path=temp.path().join("relative.pdf");fixture(&path,0,"");let mut pdf=Document::load(&path).unwrap();let page=*pdf.get_pages().get(&1).unwrap();
 let stream=pdf.add_object(Stream::new(dictionary!{},b"BT /F1 12 Tf .25 Tc .5 Tw 50 500 Td [(One ) -30] TJ /F2 20 Tf (Two ) Tj /F1 12 Tf (Neighbor) Tj ET".to_vec()));pdf.get_dictionary_mut(page).unwrap().set("Contents",stream);pdf.save(&path).unwrap();
 let source=e.open_document(&path).unwrap();let before=e.list_text_runs(&source.id,0).unwrap().runs;let neighbor=before.iter().find(|r|r.text=="Neighbor").unwrap();let selection=e.inspect_styled_paragraph(&source.id,0,&[0,1]).unwrap();
 let mut value=request(0);value.expected_text=selection.text;value.bounds=AnnotationRect{x:200.,y:200.,width:180.,height:150.};
 let edited=e.preview_styled_paragraph(&source.id,0,&value).unwrap();let after=e.list_text_runs(&edited.id,0).unwrap().runs;let actual=after.iter().find(|r|r.text=="Neighbor").unwrap();
 for (a,b) in [(actual.bounds.x,neighbor.bounds.x),(actual.bounds.y,neighbor.bounds.y),(actual.bounds.width,neighbor.bounds.width),(actual.bounds.height,neighbor.bounds.height)]{assert!((a-b).abs()<0.001,"{a} != {b}");}
 e.close_document(&edited.id).unwrap();e.close_document(&source.id).unwrap();
}
