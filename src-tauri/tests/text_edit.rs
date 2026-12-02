use folio_engine::{ExportRequest, PagePlan, PdfEngine};
use std::path::{Path, PathBuf};

fn engine() -> PdfEngine {
    PdfEngine::start(PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("resources/pdfium/pdfium.dll"))
        .unwrap()
}

fn fixture(path: &Path, font: &str, stream: &str, rotation: u16) {
    let mut doc = lopdf::Document::with_version("1.7");
    let pages = doc.new_object_id();
    let font = doc.add_object(
        lopdf::dictionary! {"Type" => "Font", "Subtype" => "Type1", "BaseFont" => font},
    );
    let content = doc.add_object(lopdf::Stream::new(
        lopdf::dictionary! {},
        stream.as_bytes().to_vec(),
    ));
    let page = doc.add_object(lopdf::dictionary! {
        "Type" => "Page", "Parent" => pages, "MediaBox" => vec![0.into(),0.into(),300.into(),400.into()],
        "CropBox" => vec![40.into(),50.into(),240.into(),350.into()], "Rotate" => rotation as i64,
        "Resources" => lopdf::dictionary! {"Font" => lopdf::dictionary! {"F1" => font}}, "Contents" => content
    });
    doc.objects.insert(
        pages,
        lopdf::dictionary! {"Type"=>"Pages", "Kids"=>vec![page.into()], "Count"=>1}.into(),
    );
    let root = doc.add_object(lopdf::dictionary! {"Type"=>"Catalog", "Pages"=>pages});
    doc.trailer.set("Root", root);
    doc.save(path).unwrap();
}

fn plan(source: &folio_engine::DocumentInfo) -> ExportRequest {
    ExportRequest {
        flatten: false,
        pages: vec![PagePlan {
            crop: None,
            id: "page".into(),
            source_id: source.id.clone(),
            page_index: 0,
            width: source.pages[0].width,
            height: source.pages[0].height,
            rotation: 0,
            overlays: vec![],
        }],
    }
}

#[test]
fn single_line_text_respects_workspace_crop_in_physical_displayed_axes() {
    use folio_engine::AnnotationRect;

    let temp = tempfile::tempdir().unwrap();
    let engine = engine();
    for rotation in [0, 90, 180, 270] {
        let path = temp.path().join(format!("workspace-crop-{rotation}.pdf"));
        fixture(&path, "Courier", "BT /F1 12 Tf 60 300 Td (Old content) Tj ET", rotation);
        let mut pdf = lopdf::Document::load(&path).unwrap();
        let page = pdf.get_pages()[&1];
        pdf.get_dictionary_mut(page).unwrap().set("UserUnit", lopdf::Object::Real(1.7));
        pdf.save(&path).unwrap();
        let bytes = std::fs::read(&path).unwrap();
        let source = engine.open_document(&path).unwrap();
        let run = engine.list_occurrence_text_runs(&source.id, 0).unwrap().runs.remove(0);
        let crop = AnnotationRect { x:run.bounds.x-1., y:run.bounds.y-1., width:run.bounds.width+2., height:run.bounds.height+2. };
        let full = engine.replace_text_occurrence(&source.id, &[0], 0, 0, &run.text, "Old content plus", None).unwrap();
        engine.close_document(&full.document.id).unwrap();
        let overflow = engine.replace_text_occurrence_within(&source.id, &[0], 0, 0, &run.text, "Old content plus", None, Some(&crop)).unwrap_err();
        assert!(overflow.to_string().contains("outside the visible page"), "{rotation}: {overflow}");
        let edited = engine.replace_text_occurrence_within(&source.id, &[0], 0, 0, &run.text, "Old", None, Some(&crop)).unwrap();
        assert_eq!(engine.list_occurrence_text_runs(&edited.document.id, 0).unwrap().runs[0].text, "Old");
        engine.close_document(&edited.document.id).unwrap();
        assert_eq!(engine.source_bytes(&source.id).unwrap().as_ref(), bytes);
        engine.close_document(&source.id).unwrap();
    }
}
#[test]
fn table_row_growth_keeps_the_following_cell_fixed_after_save_and_reopen() {
    let temp = tempfile::tempdir().unwrap();
    let source_path = temp.path().join("table-row.pdf");
    let reference_path = temp.path().join("table-reference.pdf");
    let stream = "0 G 0.25 w 122 291 m 122 309 l S BT /F1 10 Tf 60 300 Td (123   Tail) Tj ET";
    fixture(&source_path, "Courier", stream, 0);
    fixture(&reference_path, "Courier", &stream.replace("(123   Tail) Tj", "[(0123 ) 600 (  Tail)] TJ"), 0);
    let engine = engine();
    let source = engine.open_document(&source_path).unwrap();
    let reference = engine.open_document(&reference_path).unwrap();
    let original = std::fs::read(&source_path).unwrap();
    let original_run = engine.list_occurrence_text_runs(&source.id, 0).unwrap().runs.remove(0);
    let edited = engine.replace_text_occurrence(&source.id, &[0], 0,
        original_run.object_index, &original_run.text, "0123   Tail", None).unwrap();
    let saved = temp.path().join("table-edited.pdf");
    std::fs::write(&saved, engine.source_bytes(&edited.document.id).unwrap()).unwrap();
    let reopened = engine.open_document(&saved).unwrap();
    let run = engine.list_occurrence_text_runs(&reopened.id, 0).unwrap().runs.remove(0);
    assert_eq!(run.source_text.as_deref().unwrap_or(&run.text), "0123   Tail");
    for width in [200, 400] {
        assert_eq!(engine.render_page(&reopened.id, 0, width).unwrap(), engine.render_page(&reference.id, 0, width).unwrap());
    }
    let again = engine.replace_text_occurrence(&reopened.id, &[0], 0, run.object_index, &run.text, "123   Tail", None).unwrap();
    assert_eq!(engine.render_page(&again.document.id, 0, 400).unwrap(), engine.render_page(&source.id, 0, 400).unwrap());
    let error = engine.replace_text_occurrence(&source.id, &[0], 0,
        original_run.object_index, &original_run.text, "000123   Tail", None).unwrap_err();
    assert!(matches!(error, folio_engine::EngineError::TableColumnFitUnavailable), "{error}");
    assert_eq!(std::fs::read(&source_path).unwrap(), original);
}

#[test]
fn cropped_courier_table_growth_preserves_the_following_column() {
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("cropped-courier.pdf");
    let original_text = "Part   1       End";
    let replacement = "Part   1234567       End";
    fixture(&path, "Courier", &format!("BT /F1 12 Tf 52 300 Td ({original_text}) Tj ET"), 0);
    let engine = engine();
    let original = engine.open_document(&path).unwrap();
    let run = engine.list_occurrence_text_runs(&original.id, 0).unwrap().runs.remove(0);
    let edited = engine.replace_text_occurrence(&original.id, &[0], 0, run.object_index,
        &run.text, replacement, None).unwrap();
    let updated = engine.list_occurrence_text_runs(&edited.document.id, 0).unwrap().runs.remove(0);
    assert_eq!(updated.source_text.as_deref().unwrap_or(&updated.text), replacement);
    let restored = engine.replace_text_occurrence(&edited.document.id, &[0], 0, updated.object_index,
        &updated.text, original_text, None).unwrap();
    assert_eq!(engine.render_page(&original.id, 0, 1000).unwrap(),
        engine.render_page(&restored.document.id, 0, 1000).unwrap());
}

#[test]
fn compressed_table_gaps_keep_literal_spaces_in_fewer_positioning_steps() {
    let temp = tempfile::tempdir().unwrap();
    let engine = engine();
    for (font, value, expected_steps) in [
        ("Helvetica", "1234", 3),
        ("Times-Roman", "1234", 3),
        ("Courier", "1234567", 5),
    ] {
        let path = temp.path().join(format!("{font}.pdf"));
        let old = "Part   1       End";
        let replacement = format!("Part   {value}       End");
        fixture(&path, font, &format!("BT /F1 12 Tf 29 302 Td ({old}) Tj ET"), 0);
        let mut pdf = lopdf::Document::load(&path).unwrap();
        let page = pdf.get_pages()[&1];
        pdf.get_dictionary_mut(page).unwrap().remove(b"CropBox");
        pdf.save(&path).unwrap();
        let original = engine.open_document(&path).unwrap();
        let run = engine.list_occurrence_text_runs(&original.id, 0).unwrap().runs.remove(0);
        let edited = engine.replace_text_occurrence(&original.id, &[0], 0, run.object_index,
            &run.text, &replacement, None).unwrap();
        let bytes = engine.source_bytes(&edited.document.id).unwrap();
        let pdf = lopdf::Document::load_mem(bytes.as_ref()).unwrap();
        let page = pdf.get_pages()[&1];
        let content = lopdf::content::Content::decode(&pdf.get_page_content(page)).unwrap();
        let show = content.operations.iter().find(|op| op.operator == "TJ").unwrap();
        let operands = show.operands[0].as_array().unwrap();
        let literal: Vec<_> = operands.iter().filter_map(|value| value.as_str().ok())
            .flatten().copied().collect();
        assert_eq!(literal, replacement.as_bytes(), "{font}");
        assert_eq!(operands.iter().filter(|value| value.as_float().is_ok()).count(), expected_steps, "{font}");

        let updated = engine.list_occurrence_text_runs(&edited.document.id, 0).unwrap().runs.remove(0);
        let restored = engine.replace_text_occurrence(&edited.document.id, &[0], 0, updated.object_index,
            &updated.text, old, None).unwrap();
        assert_eq!(engine.render_page(&restored.document.id, 0, 400).unwrap(),
            engine.render_page(&original.id, 0, 400).unwrap(), "{font}");
    }
}

#[test]
fn dense_table_cell_growth_keeps_the_literal_spaces() {
    let path = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../tests/fixtures/corpus/dense-tables.pdf");
    let engine = engine();
    let source = engine.open_document(&path).unwrap();
    let run = engine.list_occurrence_text_runs(&source.id, 0).unwrap().runs.into_iter()
        .find(|run| run.text.starts_with("001-01-01")).unwrap();
    let original = run.source_text.as_deref().unwrap_or(&run.text);
    let replacement = format!("0{original}");
    let edited = engine.replace_text_occurrence(&source.id, &[0, 1, 2], 0,
        run.object_index, &run.text, &replacement, None).unwrap();
    let after = engine.list_occurrence_text_runs(&edited.document.id, 0).unwrap().runs.into_iter()
        .find(|run| run.text.starts_with("0001-01-01")).unwrap();
    assert_eq!(after.source_text.as_deref().unwrap_or(&after.text), replacement);
}

#[test]
fn later_table_fields_keep_neighbors_and_refuse_overprinting_rules() {
    let path = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../tests/fixtures/corpus/dense-tables.pdf");
    let temp = tempfile::tempdir().unwrap();
    let engine = engine();
    let source = engine.open_document(&path).unwrap();
    let mut current = source.id.clone();
    for (column, grow) in [(4, true), (7, true), (4, false)] {
        let run = engine.list_occurrence_text_runs(&current, 0).unwrap().runs.into_iter()
            .find(|run| run.text.starts_with("001-01-01")).unwrap();
        let original = run.source_text.as_deref().unwrap_or(&run.text);
        let field = format!("001-01-{column:02}");
        let wider = format!("0{field}");
        let replacement = if grow { original.replace(&field, &wider) } else { original.replace(&wider, &field) };
        assert_ne!(replacement, original);
        let result = engine.replace_text_occurrence(&current, &[0,1,2], 0,
            run.object_index, &run.text, &replacement, None).unwrap();
        let saved = temp.path().join(format!("field-{column}-{grow}.pdf"));
        std::fs::write(&saved, engine.source_bytes(&result.document.id).unwrap()).unwrap();
        current = engine.open_document(&saved).unwrap().id;
        let reopened = engine.list_occurrence_text_runs(&current, 0).unwrap().runs.into_iter()
            .find(|run| run.text.starts_with("001-01-01")).unwrap();
        assert_eq!(reopened.source_text.as_deref().unwrap_or(&reopened.text), replacement);
    }
    let run = engine.list_occurrence_text_runs(&current, 0).unwrap().runs.into_iter()
        .find(|run| run.text.starts_with("001-01-01")).unwrap();
    let original = run.source_text.as_deref().unwrap_or(&run.text);
    for field in ["001-01-02", "001-01-08"] {
        let replacement = original.replace(field, &format!("0{field}"));
        let error = engine.replace_text_occurrence(&current, &[0,1,2], 0,
            run.object_index, &run.text, &replacement, None).unwrap_err();
        assert!(error.to_string().contains("overlap neighboring graphics"), "{error}");
    }
}

#[test]
fn gridless_table_overflow_keeps_the_next_column_fixed() {
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("gridless-table.pdf");
    fixture(&path, "Courier", "BT /F1 10 Tf 60 300 Td (Part   1   End) Tj 0 -22 Td (Item   2   Tag) Tj ET", 0);
    let engine = engine();
    let source = engine.open_document(&path).unwrap();
    let original = std::fs::read(&path).unwrap();
    let run = engine.list_occurrence_text_runs(&source.id, 0).unwrap().runs.remove(0);
    let error = engine.replace_text_occurrence(&source.id, &[0], 0,
        run.object_index, &run.text, "Part   1234   End", None).unwrap_err();
    assert!(error.to_string().contains("would move the following column"), "{error}");
    assert_eq!(engine.source_bytes(&source.id).unwrap().as_ref(), original);
    let edit = engine.replace_text_occurrence(&source.id, &[0], 0,
        run.object_index, &run.text, "Part   123   End", None).unwrap();
    let edited = engine.list_occurrence_text_runs(&edit.document.id, 0).unwrap().runs;
    assert_eq!(edited[0].source_text.as_deref().unwrap_or(&edited[0].text), "Part   123   End");
    assert_eq!(edited[1].source_text.as_deref().unwrap_or(&edited[1].text), "Item   2   Tag");
    let error = engine.replace_text_occurrence(&edit.document.id, &[0], 0,
        edited[0].object_index, &edited[0].text, "Part   1234   End", None).unwrap_err();
    assert!(error.to_string().contains("would move the following column"), "{error}");
    assert_eq!(std::fs::read(&path).unwrap(), original);
}

#[test]
fn formatted_table_numbers_keep_the_following_column_in_place() {
    let temp = tempfile::tempdir().unwrap();
    let engine = engine();
    for (name, old, fitting, overwide) in [
        ("negative", "-9", "-19", "-1239"),
        ("positive", "+9", "+19", "+1239"),
        ("accounting", "($9)", "($19)", "($1239)"),
        ("currency", "$-9", "$-19", "$-1239"),
        ("percentage", "9%", "19%", "1239%"),
        ("euro", "€9", "€19", "€1239"),
        ("pounds", "9£", "19£", "1239£"),
        ("duration", "9:00", "19:00", "1239:00"),
        ("currency-code-prefix", "USD 9", "USD 19", "USD 1239"),
        ("currency-code-suffix", "9 GBP", "19 GBP", "1239 GBP"),
        ("spaced-euro", "€ 9", "€ 19", "€ 1239"),
        ("spaced-percent", "9 %", "19 %", "1239 %"),
        ("space-grouped", "9 000", "19 000", "1 239 000"),
        ("space-grouped-decimal", "9 000,5", "19 000,5", "1 239 000,5"),
        ("nbsp-grouped", "9\u{a0}000", "19\u{a0}000", "1\u{a0}239\u{a0}000"),
        ("nbsp-currency", "USD\u{a0}9", "USD\u{a0}19", "USD\u{a0}1239"),
    ] {
        let source = temp.path().join(format!("{name}.pdf"));
        let reference = temp.path().join(format!("{name}-reference.pdf"));
        let hex = |text: &str| text.chars().map(|ch| match ch {
            '€' => 0x80,
            '£' => 0xa3,
            '\u{a0}' => 0xa0,
            ch if ch.is_ascii() => ch as u8,
            _ => unreachable!(),
        }).map(|byte| format!("{byte:02x}")).collect::<String>();
        for (path, show) in [
            (&source, format!("<{}> Tj", hex(&format!("Part   {old}   End")))),
            (&reference, format!("[<{}> 600 <456e64>] TJ", hex(&format!("Part   {fitting}   ")))),
        ] {
            fixture(path, "Courier", &format!("BT /F1 10 Tf 60 300 Td {show} ET"), 0);
            let mut pdf = lopdf::Document::load(path).unwrap();
            let font = pdf.objects.values_mut().filter_map(|object| object.as_dict_mut().ok())
                .find(|dict| dict.get(b"BaseFont").is_ok()).unwrap();
            font.set("Encoding", "WinAnsiEncoding");
            pdf.save(path).unwrap();
        }
        let source = engine.open_document(&source).unwrap();
        let reference = engine.open_document(&reference).unwrap();
        let run = engine.list_occurrence_text_runs(&source.id, 0).unwrap().runs.remove(0);
        assert!(run.supported, "{name}: {:?}", run.reason);
        let refusal = engine.replace_text_occurrence(&source.id, &[0], 0, run.object_index,
            &run.text, &format!("Part   {overwide}   End"), None).unwrap_err();
        assert!(matches!(refusal, folio_engine::EngineError::TableColumnFitUnavailable), "{name}: {refusal}");
        let changed = engine.replace_text_occurrence(&source.id, &[0], 0, run.object_index,
            &run.text, &format!("Part   {fitting}   End"), None).unwrap();
        if old.contains('\u{a0}') {
            let saved = temp.path().join(format!("{name}-saved.pdf"));
            std::fs::write(&saved, engine.source_bytes(&changed.document.id).unwrap()).unwrap();
            let reopened = engine.open_document(&saved).unwrap();
            let run = engine.list_occurrence_text_runs(&reopened.id, 0).unwrap().runs.remove(0);
            assert!(run.supported, "{name}: {:?}", run.reason);
            assert_eq!(run.source_text.as_deref().unwrap_or(&run.text), format!("Part   {fitting}   End"));
            let restored = engine.replace_text_occurrence(&reopened.id, &[0], 0, run.object_index,
                &run.text, &format!("Part   {old}   End"), None).unwrap();
            assert_eq!(engine.render_page(&restored.document.id, 0, 400).unwrap(),
                engine.render_page(&source.id, 0, 400).unwrap(), "{name}");
        }
        for width in [200, 400] {
            assert_eq!(engine.render_page(&changed.document.id, 0, width).unwrap(),
                engine.render_page(&reference.id, 0, width).unwrap(), "{name}");
        }
    }
}

#[test]
fn last_table_field_can_grow_between_disconnected_rules() {
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("last-field.pdf");
    let reference = temp.path().join("last-field-reference.pdf");
    let stream = "0 G 0.25 w 60 285 m 155 285 l 60 315 m 155 315 l S BT /F1 10 Tf 60 300 Td (Label   123) Tj ET";
    fixture(&path, "Courier", stream, 0);
    fixture(&reference, "Courier", &stream.replace("Label   123", "Label   0123"), 0);
    let engine = engine();
    let source = engine.open_document(&path).unwrap();
    let expected = engine.open_document(&reference).unwrap();
    let run = engine.list_occurrence_text_runs(&source.id, 0).unwrap().runs.remove(0);
    let edit = engine.replace_text_occurrence(&source.id, &[0], 0,
        run.object_index, &run.text, "Label   0123", None).unwrap();
    assert_eq!(engine.render_page(&edit.document.id, 0, 400).unwrap(),
        engine.render_page(&expected.id, 0, 400).unwrap());
}

#[test]
fn table_edit_refuses_to_paint_over_a_rule_in_the_column_gap() {
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("column-rule.pdf");
    fixture(&path, "Courier", "0 G 0.25 w 82 291 m 82 309 l 122 291 m 122 309 l S BT /F1 10 Tf 60 300 Td (123   Tail) Tj ET", 0);
    let engine = engine();
    let source = engine.open_document(&path).unwrap();
    let run = engine.list_occurrence_text_runs(&source.id, 0).unwrap().runs.remove(0);
    let error = engine.replace_text_occurrence(&source.id, &[0], 0,
        run.object_index, &run.text, "0123   Tail", None).unwrap_err();
    assert!(error.to_string().contains("overlap neighboring graphics"), "{error}");
}

#[test]
fn complete_source_text_cannot_grow_into_a_saved_link() {
    use lopdf::{dictionary, Object};

    let temp = tempfile::tempdir().unwrap();
    let engine = engine();
    let path = temp.path().join("text-next-to-link.pdf");
    fixture(&path, "Courier", "BT /F1 12 Tf 60 300 Td (Old) Tj ET", 0);
    let mut pdf = lopdf::Document::load(&path).unwrap();
    let page = pdf.get_pages()[&1];
    let rect = pdf.add_object(Object::Array(vec![100.into(), 294.into(), 175.into(), 314.into()]));
    let link = pdf.add_object(dictionary! {
        "Type" => "Annot", "Subtype" => "Link", "Rect" => rect,
        "Border" => vec![0.into(), 0.into(), 0.into()],
        "Dest" => vec![lopdf::Object::Reference(page), lopdf::Object::Name(b"Fit".to_vec())],
    });
    let annots = pdf.add_object(Object::Array(vec![Object::Reference(link)]));
    pdf.get_dictionary_mut(page).unwrap().set("Annots", annots);
    pdf.save(&path).unwrap();
    let original = std::fs::read(&path).unwrap();
    let source = engine.open_document(&path).unwrap();
    let run = engine.list_occurrence_text_runs(&source.id, 0).unwrap().runs.remove(0);
    let replace = |text| engine.replace_text_occurrence(&source.id, &[0], 0, run.object_index, &run.text, text, None);
    let error = replace("Old with words").unwrap_err();
    assert!(error.to_string().contains("overlap a neighboring annotation or form field"), "{error}");

    let changed = replace("New").unwrap();
    let saved = temp.path().join("short-replacement.pdf");
    engine.export_pdf(plan(&changed.document), &saved).unwrap();
    let reopened = engine.open_document(&saved).unwrap();
    assert_eq!(engine.extract_text(&reopened.id, 0).unwrap().trim(), "New");
    let output = lopdf::Document::load(&saved).unwrap();
    let output_page = output.get_pages()[&1];
    let original_link = pdf.get_dictionary(link).unwrap();
    let page = output.get_dictionary(output_page).unwrap();
    let links = output.dereference(page.get(b"Annots").unwrap()).unwrap().1.as_array().unwrap();
    assert_eq!(links.len(), 1);
    let saved_link = output.dereference(&links[0]).unwrap().1.as_dict().unwrap();
    for key in [b"Subtype".as_slice(), b"Border"] {
        assert_eq!(saved_link.get(key).unwrap(), original_link.get(key).unwrap());
    }
    let rect = |pdf: &lopdf::Document, link: &lopdf::Dictionary| {
        pdf.dereference(link.get(b"Rect").unwrap()).unwrap().1.clone()
    };
    assert_eq!(rect(&output, saved_link), rect(&pdf, original_link));
    assert_eq!(saved_link.get(b"Dest").unwrap().as_array().unwrap()[0].as_reference().unwrap(), output_page);
    assert_eq!(std::fs::read(&path).unwrap(), original);
    for id in [&reopened.id, &changed.document.id, &source.id] { engine.close_document(id).unwrap(); }
}

#[test]
fn complete_source_edits_preserve_nonpainting_text_font_selection() {
    let temp = tempfile::tempdir().unwrap();
    let engine = engine();
    let source_path = temp.path().join("font-preamble.pdf");
    fixture(
        &source_path,
        "Courier",
        "BT /Preamble 12 Tf 14.4 TL ET BT /F1 12 Tf 60 300 Td (Old content) Tj ET BT /F1 12 Tf 60 270 Td (Neighbor) Tj ET",
        0,
    );
    let mut original = lopdf::Document::load(&source_path).unwrap();
    let page = original.get_pages()[&1];
    let preamble_font = lopdf::dictionary! {"Type"=>"Font", "Subtype"=>"Type1", "BaseFont"=>"Helvetica"};
    let font_id = original.add_object(preamble_font.clone());
    original.get_dictionary_mut(page).unwrap().get_mut(b"Resources").unwrap().as_dict_mut().unwrap()
        .get_mut(b"Font").unwrap().as_dict_mut().unwrap().set("Preamble", font_id);
    original.save(&source_path).unwrap();
    let source_bytes = std::fs::read(&source_path).unwrap();
    let original_content = lopdf::content::Content::decode(&original.get_page_content(page)).unwrap().operations;
    let mut source = engine.open_document(&source_path).unwrap();
    for (cycle, text) in ["New content", "New content too"].into_iter().enumerate() {
        let runs = engine.list_occurrence_text_runs(&source.id, 0).unwrap().runs;
        let selected = runs.iter().find(|run| run.text.contains("content")).unwrap();
        let edited = engine.replace_text_occurrence(&source.id, &[0], 0, selected.object_index, &selected.text, text, None).unwrap();
        let output = temp.path().join(format!("edited-{cycle}.pdf"));
        engine.export_pdf(plan(&edited.document), &output).unwrap();
        let saved = lopdf::Document::load(&output).unwrap();
        let page = saved.get_pages()[&1];
        let resources = saved.get_dictionary(page).unwrap().get(b"Resources").unwrap();
        let resources = saved.dereference(resources).unwrap().1.as_dict().unwrap();
        let fonts = saved.dereference(resources.get(b"Font").unwrap()).unwrap().1.as_dict().unwrap();
        let value = fonts.get(b"Preamble").expect("the nonpainting block's font resource must survive");
        assert_eq!(saved.dereference(value).unwrap().1.as_dict().unwrap(), &preamble_font);
        let content = lopdf::content::Content::decode(&saved.get_page_content(page)).unwrap().operations;
        assert_eq!(content.len(), original_content.len());
        for (index, (before, after)) in original_content.iter().zip(&content).enumerate() {
            assert_eq!(before.operator, after.operator);
            if index == 7 {
                assert_eq!(after.operands[0].as_str().unwrap(), text.as_bytes());
            } else {
                assert_eq!(before.operands, after.operands);
            }
        }
        engine.close_document(&source.id).unwrap();
        engine.close_document(&edited.document.id).unwrap();
        source = engine.open_document(&output).unwrap();
        assert_eq!(engine.list_occurrence_text_runs(&source.id, 0).unwrap().runs[0].text, text);
    }
    assert_eq!(std::fs::read(&source_path).unwrap(), source_bytes);
}

#[test]
fn overlap_is_reported_before_contextual_neighbor_extraction_changes() {
    let temp = tempfile::tempdir().unwrap();
    let engine = engine();
    for rotation in [0, 90, 180, 270] {
        for occurrence in [false, true] {
            let path = temp.path().join(format!("duplicate-overlap-{rotation}-{occurrence}.pdf"));
            // Inserting "this" paints the same glyphs at the neighbor's origin.
            // PDFium suppresses duplicate glyphs in contextual extraction, so
            // an unchanged neighbor can appear to lose text before collision
            // diagnostics have run. The PDF must still be refused for overlap.
            fixture(&path, "Helvetica",
                "BT /F1 12 Tf 60 300 Td (Old) Tj ET BT /F1 12 Tf 82.008 300 Td (this Neighbor) Tj ET BT /F1 12 Tf 60 270 Td (Below) Tj ET",
                rotation);
            let source = engine.open_document(&path).unwrap();
            let original = engine.source_bytes(&source.id).unwrap();
            let disk_original = std::fs::read(&path).unwrap();
            let before = engine.list_occurrence_text_runs(&source.id, 0).unwrap().runs;
            let run = before.iter().find(|run| run.text.trim() == "Old").unwrap();
            let error = if occurrence {
                engine.replace_text_occurrence(&source.id, &[0], 0, run.object_index,
                    &run.text, "Old this", None).unwrap_err().to_string()
            } else {
                engine.replace_text(&source.id, 0, run.object_index, &run.text, "Old this")
                    .unwrap_err().to_string()
            };
            assert!(error.contains("overlap neighboring text"), "{rotation}/{occurrence}: {error}");
            assert!(error.contains("Use paragraph editing"), "{error}");
            assert_eq!(engine.source_bytes(&source.id).unwrap(), original);
            assert_eq!(std::fs::read(&path).unwrap(), disk_original);

            let edited = if occurrence {
                engine.replace_text_occurrence(&source.id, &[0], 0, run.object_index,
                    &run.text, "O", None).unwrap().document
            } else {
                engine.replace_text(&source.id, 0, run.object_index, &run.text, "O").unwrap()
            };
            let after = engine.list_occurrence_text_runs(&edited.id, 0).unwrap().runs;
            for neighbor in before.iter().filter(|r| r.object_index != run.object_index) {
                let unchanged = after.iter().find(|r| r.object_index == neighbor.object_index).unwrap();
                assert_eq!(unchanged.text, neighbor.text);
                assert_eq!(unchanged.bounds, neighbor.bounds);
                assert_eq!(unchanged.font_name, neighbor.font_name);
                assert_eq!(unchanged.font_size, neighbor.font_size);
            }
            assert_eq!(engine.source_bytes(&source.id).unwrap(), original);
            engine.close_document(&edited.id).unwrap();
            engine.close_document(&source.id).unwrap();
        }
    }
}

#[test]
fn split_line_edits_reject_overlap_but_allow_generated_reader_spaces() {
    let temp = tempfile::tempdir().unwrap();
    let engine = engine();
    let path = temp.path().join("split-line.pdf");
    fixture(
        &path,
        "Helvetica",
        "BT /F1 12 Tf 0.001 Tc 60 300 Td (Old wor) Tj 42.679 0 Td (ds Neighbor) Tj ET",
        0,
    );
    let source = engine.open_document(&path).unwrap();
    let original = engine.source_bytes(&source.id).unwrap();
    let run = engine
        .list_text_runs(&source.id, 0)
        .unwrap()
        .runs
        .into_iter()
        .find(|r| r.text.starts_with("Old wor"))
        .unwrap();
    let error = engine
        .replace_text(
            &source.id,
            0,
            run.object_index,
            &run.text,
            &run.text.replace("Old", "Old this"),
        )
        .unwrap_err()
        .to_string();
    assert!(error.contains("overlap neighboring text"), "{error}");
    assert!(error.contains("does not reflow"), "{error}");
    assert_eq!(engine.source_bytes(&source.id).unwrap(), original);
    // Shortening adds a generated reading separator, not an authored space.
    // It must succeed without changing the adjacent positioned show.
    let before = engine.list_text_runs(&source.id, 0).unwrap().runs;
    let changed = engine
        .replace_text(&source.id, 0, run.object_index, &run.text, "Old")
        .unwrap();
    let after = engine.list_text_runs(&changed.id, 0).unwrap().runs;
    assert_eq!(after[0].source_text.as_deref().unwrap_or(&after[0].text), "Old");
    assert_eq!(after[1].text, before[1].text);
    assert_eq!(after[1].bounds, before[1].bounds);
    assert_eq!(after[1].font_name, before[1].font_name);
    assert_eq!(after[1].font_size, before[1].font_size);
    assert_eq!(engine.source_bytes(&source.id).unwrap(), original);
    engine.close_document(&changed.id).unwrap();
    engine.close_document(&source.id).unwrap();
}

#[test]
fn printer_graphics_defaults_are_preserved_by_stream_edits() {
    use lopdf::{dictionary, Object};
    let temp = tempfile::tempdir().unwrap();
    let engine = engine();
    let substitute = engine
        .fonts()
        .register(
            std::fs::read(
                PathBuf::from(env!("CARGO_MANIFEST_DIR"))
                    .join("../tests/fixtures/corpus/fonts/DejaVuSerif.ttf"),
            )
            .unwrap(),
        )
        .unwrap();
    for (key, value, supported) in [
        ("OP", Object::Boolean(false), true),
        ("op", Object::Boolean(false), true),
        ("OPM", Object::Integer(1), true),
        ("SA", Object::Boolean(false), true),
        ("SM", Object::Real(0.02), true),
        ("OP", Object::Boolean(true), false),
        ("op", Object::Boolean(true), false),
        ("OPM", Object::Integer(2), false),
        ("SA", Object::Boolean(true), false),
        ("SM", Object::Real(-0.1), false),
    ] {
        let path = temp.path().join("printer.pdf");
        fixture(
            &path,
            "Helvetica",
            "/Printer gs BT /F1 16 Tf 60 300 Td (Old) Tj 0 -40 Td (Neighbor) Tj ET",
            0,
        );
        let mut pdf = lopdf::Document::load(&path).unwrap();
        let mut state = dictionary! {"Type"=>"ExtGState"};
        state.set(key, value.clone());
        let state_id = pdf.add_object(state);
        let page_id = *pdf.get_pages().values().next().unwrap();
        pdf.get_dictionary_mut(page_id)
            .unwrap()
            .get_mut(b"Resources")
            .unwrap()
            .as_dict_mut()
            .unwrap()
            .set("ExtGState", dictionary! {"Printer"=>state_id});
        pdf.save(&path).unwrap();
        let original = std::fs::read(&path).unwrap();
        let source = engine.open_document(&path).unwrap();
        let runs = engine.list_text_runs(&source.id, 0).unwrap();
        assert_eq!(
            runs.runs[0].supported, supported,
            "{key}: {:?}",
            runs.runs[0].reason
        );
        assert!(!runs.runs[0].can_substitute);
        assert!(engine
            .replace_text_with_font(
                &source.id,
                0,
                runs.runs[0].object_index,
                "Old",
                "New",
                Some(&substitute.id)
            )
            .is_err());
        let edited = engine.replace_text(&source.id, 0, runs.runs[0].object_index, "Old", "New");
        if supported {
            let edited = edited.unwrap();
            let bytes = engine.source_bytes(&edited.id).unwrap();
            let saved = lopdf::Document::load_mem(&bytes).unwrap();
            assert!(saved
                .objects
                .values()
                .filter_map(|o| o.as_dict().ok())
                .any(|d| d.get(key.as_bytes()).ok() == Some(&value)));
            assert!(engine.extract_text(&edited.id, 0).unwrap().contains("New"));
            engine.close_document(&edited.id).unwrap();
        } else {
            assert!(edited.is_err());
        }
        assert_eq!(std::fs::read(&path).unwrap(), original);
        engine.close_document(&source.id).unwrap();
    }
    engine.fonts().remove(&substitute.id).unwrap();
}

#[test]
fn longer_replacements_use_free_space_preserving_style_and_source_for_all_rotations() {
    let temp = tempfile::tempdir().unwrap();
    let engine = engine();
    for rotation in [0, 90, 180, 270] {
        let path = temp.path().join(format!("longer-{rotation}.pdf"));
        fixture(
            &path,
            "Helvetica",
            "BT /F1 16 Tf 60 300 Td (Old) Tj 0 -40 Td (Neighbor) Tj ET",
            rotation,
        );
        let file_bytes = std::fs::read(&path).unwrap();
        let source = engine.open_document(&path).unwrap();
        let bytes = engine.source_bytes(&source.id).unwrap();
        let before = engine.list_text_runs(&source.id, 0).unwrap();
        let run = &before.runs[0];
        let edited = engine
            .replace_text(&source.id, 0, run.object_index, "Old", "Longer replacement")
            .unwrap();
        let after = engine.list_text_runs(&edited.id, 0).unwrap();
        let changed = &after.runs[0];
        assert_eq!(changed.text, "Longer replacement");
        assert_eq!(changed.font_name, run.font_name);
        assert_eq!(changed.font_size, run.font_size);
        assert!(
            changed.bounds.width * changed.bounds.height > run.bounds.width * run.bounds.height
        );
        assert_eq!(after.runs[1].text, before.runs[1].text);
        assert_eq!(engine.source_bytes(&source.id).unwrap(), bytes);
        assert_eq!(std::fs::read(&path).unwrap(), file_bytes);
        assert!(engine.extract_text(&source.id, 0).unwrap().contains("Old"));
        let output = temp.path().join(format!("longer-export-{rotation}.pdf"));
        engine.export_pdf(plan(&edited), &output).unwrap();
        let reopened = engine.open_document(&output).unwrap();
        assert!(engine
            .extract_text(&reopened.id, 0)
            .unwrap()
            .contains("Longer replacement"));
        for id in [source.id, edited.id, reopened.id] {
            engine.close_document(&id).unwrap();
        }
    }
}

#[test]
fn replacement_rejects_new_or_increased_text_overlap_and_crop_overflow() {
    let temp = tempfile::tempdir().unwrap();
    let engine = engine();
    for rotation in [0, 90, 180, 270] {
        for (name, stream, old, replacement, reason) in [
            (
                "same-line-neighbor",
                "BT /F1 16 Tf 60 300 Td (Old ) Tj ET BT /F1 16 Tf 120 300 Td (Neighbor) Tj ET",
                "Old",
                "Longer replacement ",
                "overlap neighboring text",
            ),
            (
                "neighbor",
                "BT /F1 16 Tf 0 1 -1 0 120 295 Tm (II) Tj ET BT /F1 16 Tf 60 300 Td (Old) Tj ET",
                "Old",
                "Longer replacement",
                "overlap neighboring text",
            ),
            (
                "existing-overlap",
                "BT /F1 16 Tf 0 1 -1 0 90 295 Tm (II) Tj ET BT /F1 16 Tf 60 300 Td (Old ) Tj ET",
                "Old",
                "Old extended ",
                "overlap neighboring text",
            ),
            (
                "crop",
                "BT /F1 16 Tf 200 300 Td (Old) Tj ET",
                "Old",
                "Longer replacement",
                "outside the visible page",
            ),
        ] {
            let path = temp.path().join(format!("{name}-{rotation}.pdf"));
            fixture(&path, "Helvetica", stream, rotation);
            let source = engine.open_document(&path).unwrap();
            let bytes = engine.source_bytes(&source.id).unwrap();
            let run = engine
                .list_text_runs(&source.id, 0)
                .unwrap()
                .runs
                .into_iter()
                .find(|run| run.text.trim() == old)
                .unwrap();
            let error = engine
                .replace_text(&source.id, 0, run.object_index, &run.text, replacement)
                .unwrap_err()
                .to_string();
            assert!(error.contains(reason), "{name} {rotation}: {error}");
            assert_eq!(engine.source_bytes(&source.id).unwrap(), bytes);
            engine.close_document(&source.id).unwrap();
        }
    }
}

fn graphic_fixture(path: &Path, graphic: &str, before_text: bool, image: bool) {
    let text = "BT /F1 16 Tf 60 300 Td (Old) Tj ET";
    let stream = if before_text {
        format!("{graphic} {text}")
    } else {
        format!("{text} {graphic}")
    };
    fixture(path, "Helvetica", &stream, 0);
    if image {
        let mut pdf = lopdf::Document::load(path).unwrap();
        let image = pdf.add_object(lopdf::Stream::new(
            lopdf::dictionary! {
                "Type" => "XObject", "Subtype" => "Image", "Width" => 2, "Height" => 1,
                "ColorSpace" => "DeviceRGB", "BitsPerComponent" => 8
            },
            vec![200, 210, 220, 30, 40, 50],
        ));
        let page = *pdf.get_pages().values().next().unwrap();
        pdf.get_object_mut(page)
            .unwrap()
            .as_dict_mut()
            .unwrap()
            .get_mut(b"Resources")
            .unwrap()
            .as_dict_mut()
            .unwrap()
            .set("XObject", lopdf::dictionary! {"Im1" => image});
        pdf.save(path).unwrap();
    }
}

#[test]
fn pattern_filled_page_rectangle_in_a_separate_stream_is_rejected() {
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("pattern-background.pdf");
    fixture(&path, "Helvetica", "BT /F1 16 Tf 60 300 Td (Old) Tj ET", 0);
    let mut pdf = lopdf::Document::load(&path).unwrap();
    let pattern = pdf.add_object(lopdf::Stream::new(
        lopdf::dictionary! {
            "Type" => "Pattern", "PatternType" => 1, "PaintType" => 1, "TilingType" => 1,
            "BBox" => vec![0.into(), 0.into(), 300.into(), 400.into()],
            "XStep" => 300, "YStep" => 400, "Resources" => lopdf::dictionary! {}
        },
        b"1 0 0 rg 120 299 30 20 re f".to_vec(),
    ));
    let background = pdf.add_object(lopdf::Stream::new(
        lopdf::dictionary! {},
        b"q /Pattern cs /P1 scn 0 0 300 400 re f Q".to_vec(),
    ));
    let page = *pdf.get_pages().values().next().unwrap();
    let page = pdf.get_object_mut(page).unwrap().as_dict_mut().unwrap();
    let text = page.get(b"Contents").unwrap().clone();
    page.set("Contents", vec![background.into(), text]);
    page.get_mut(b"Resources")
        .unwrap()
        .as_dict_mut()
        .unwrap()
        .set("Pattern", lopdf::dictionary! {"P1" => pattern});
    pdf.save(&path).unwrap();
    let engine = engine();
    let source = engine.open_document(&path).unwrap();
    let bytes = engine.source_bytes(&source.id).unwrap();
    let run = engine.list_text_runs(&source.id, 0).unwrap().runs.remove(0);
    let error = engine
        .replace_text(&source.id, 0, run.object_index, "Old", "Longer replacement")
        .unwrap_err()
        .to_string();
    assert!(error.contains("pattern"), "{error}");
    assert_eq!(engine.source_bytes(&source.id).unwrap(), bytes);
    engine.close_document(&source.id).unwrap();
}

#[test]
fn replacement_respects_graphics_and_allows_page_backgrounds() {
    let temp = tempfile::tempdir().unwrap();
    let engine = engine();
    let mut unexpected_successes = Vec::new();
    for (name, graphic, before_text, image, allowed) in [
        (
            "page-border-with-interior-box",
            "0 0 300 400 re 120 299 30 20 re S",
            true,
            false,
            false,
        ),
        (
            "page-with-filled-interior-hole",
            "0 0 300 400 re 120 299 30 20 re f*",
            true,
            false,
            false,
        ),
        (
            "page-sized-trapezoid",
            "0 0 m 300 0 l 240 400 l 0 400 l h f",
            true,
            false,
            false,
        ),
        (
            "background-implicitly-closed-rectangle",
            "0 0 m 300 0 l 300 400 l 0 400 l f",
            true,
            false,
            true,
        ),
        (
            "background-explicit-closed-rectangle",
            "0 0 m 300 0 l 300 400 l 0 400 l h f",
            true,
            false,
            true,
        ),
        (
            "background-transformed-rectangle",
            "q 200 0 0 300 40 50 cm 0 0 1 1 re f Q",
            true,
            false,
            true,
        ),
        (
            "page-sized-skewed-rectangle",
            "q 1 0 0.2 1 0 0 cm 0 0 300 400 re f Q",
            true,
            false,
            false,
        ),
        (
            "thin-line",
            "0.2 w 120 299 m 120 320 l S",
            false,
            false,
            false,
        ),
        (
            "existing-graphic-overlap",
            "0.2 0.3 0.4 rg 80 299 40 20 re f",
            false,
            false,
            false,
        ),
        (
            "drawing",
            "0.2 0.3 0.4 rg 120 299 30 20 re f",
            false,
            false,
            false,
        ),
        (
            "drawing-before",
            "0.2 0.3 0.4 rg 120 299 30 20 re f",
            true,
            false,
            false,
        ),
        (
            "image",
            "q 30 0 0 20 120 299 cm /Im1 Do Q",
            false,
            true,
            false,
        ),
        (
            "image-before",
            "q 30 0 0 20 120 299 cm /Im1 Do Q",
            true,
            true,
            false,
        ),
        (
            "background-drawing",
            "0.8 0.9 1 rg 0 0 300 400 re f 0 0 0 rg",
            true,
            false,
            true,
        ),
        (
            "page-sized-nonuniform-image",
            "q 300 0 0 400 0 0 cm /Im1 Do Q",
            true,
            true,
            false,
        ),
        (
            "foreground-page",
            "0.8 0.9 1 rg 0 0 300 400 re f",
            false,
            false,
            false,
        ),
    ] {
        let path = temp.path().join(format!("{name}.pdf"));
        graphic_fixture(&path, graphic, before_text, image);
        let source = engine.open_document(&path).unwrap();
        let bytes = engine.source_bytes(&source.id).unwrap();
        let run = engine.list_text_runs(&source.id, 0).unwrap().runs.remove(0);
        let result =
            engine.replace_text(&source.id, 0, run.object_index, "Old", "Longer replacement");
        if allowed {
            let edited = result.unwrap_or_else(|error| panic!("{name}: {error}"));
            assert!(engine
                .extract_text(&edited.id, 0)
                .unwrap()
                .contains("Longer replacement"));
            engine.close_document(&edited.id).unwrap();
        } else if let Ok(edited) = result {
            unexpected_successes.push(name);
            engine.close_document(&edited.id).unwrap();
        } else {
            let error = result.unwrap_err().to_string();
            assert!(
                error.contains("overlap neighboring graphics"),
                "{name}: {error}"
            );
        }
        assert_eq!(engine.source_bytes(&source.id).unwrap(), bytes);
        engine.close_document(&source.id).unwrap();
    }
    assert!(
        unexpected_successes.is_empty(),
        "Allowed graphics collisions: {unexpected_successes:?}"
    );
}

#[test]
fn replacement_changes_real_pdf_text_and_preserves_source_for_all_latin_base_fonts_and_rotations() {
    let temp = tempfile::tempdir().unwrap();
    let engine = engine();
    for font in [
        "Helvetica",
        "Helvetica-Bold",
        "Helvetica-Oblique",
        "Helvetica-BoldOblique",
        "Times-Roman",
        "Times-Bold",
        "Times-Italic",
        "Times-BoldItalic",
        "Courier",
        "Courier-Bold",
        "Courier-Oblique",
        "Courier-BoldOblique",
    ] {
        for rotation in [0, 90, 180, 270] {
            let path = temp.path().join(format!("{font}-{rotation}.pdf"));
            fixture(
                &path,
                font,
                "BT /F1 16 Tf 60 300 Td (Original words) Tj 0 -40 Td (Neighbor) Tj ET",
                rotation,
            );
            let original = engine.open_document(&path).unwrap();
            let original_bytes = engine.source_bytes(&original.id).unwrap();
            let runs = engine.list_text_runs(&original.id, 0).unwrap();
            let run = runs
                .runs
                .iter()
                .find(|r| r.text == "Original words")
                .unwrap();
            assert!(run.supported, "{font} {rotation}: {:?}", run.reason);
            let changed = engine
                .replace_text(&original.id, 0, run.object_index, &run.text, "Edited")
                .unwrap();
            assert_ne!(changed.id, original.id);
            assert_eq!(changed.pages.len(), 1);
            assert_eq!(engine.source_bytes(&original.id).unwrap(), original_bytes);
            assert!(engine
                .extract_text(&original.id, 0)
                .unwrap()
                .contains("Original words"));
            let output = temp.path().join("edited.pdf");
            engine.export_pdf(plan(&changed), &output).unwrap();
            let reopened = engine.open_document(&output).unwrap();
            let text = engine.extract_text(&reopened.id, 0).unwrap();
            assert!(
                text.contains("Edited") && text.contains("Neighbor") && !text.contains("Original"),
                "{text}"
            );
            assert!(engine
                .list_text_runs(&reopened.id, 0)
                .unwrap()
                .runs
                .iter()
                .any(|r| r.text == "Edited" && r.supported));
            assert!(engine.export_pdf(plan(&changed), &path).is_err());
            for id in [original.id, changed.id, reopened.id] {
                engine.close_document(&id).unwrap();
            }
        }
    }
}

#[test]
fn unsupported_layouts_fonts_and_invalid_replacements_leave_source_unchanged() {
    let temp = tempfile::tempdir().unwrap();
    let engine = engine();
    for (font, stream) in [
        ("CustomFont", "BT /F1 16 Tf 60 300 Td (Original) Tj ET"),
        (
            "Helvetica",
            "BT /F1 16 Tf 0 0 0 1 60 300 Tm (Original) Tj ET",
        ),
        (
            "Helvetica",
            "BT /F1 16 Tf 1000 0.2 0 1 60 300 Tm (Original) Tj ET",
        ),
        ("Helvetica", "BT /F1 16 Tf 3 Tr 60 300 Td (Original) Tj ET"),
        (
            "Helvetica",
            "q 60 299 20 20 re W n BT /F1 16 Tf 60 300 Td (Original) Tj ET Q",
        ),
    ] {
        let path = temp.path().join("unsupported.pdf");
        fixture(&path, font, stream, 0);
        let original = engine.open_document(&path).unwrap();
        let runs = engine.list_text_runs(&original.id, 0).unwrap();
        assert!(runs.runs.iter().all(|r| !r.supported), "{stream}: {runs:?}");
        assert!(engine
            .replace_text(&original.id, 0, 0, "Original", "Edit")
            .is_err());
        engine.close_document(&original.id).unwrap();
    }
    let path = temp.path().join("valid.pdf");
    fixture(
        &path,
        "Helvetica",
        "BT /F1 16 Tf 60 300 Td (Original) Tj ET",
        0,
    );
    let original = engine.open_document(&path).unwrap();
    let bytes = engine.source_bytes(&original.id).unwrap();
    for replacement in [
        "",
        "\n",
        "non-ascii é",
        "An excessively wide replacement that does not fit",
    ] {
        assert!(
            engine
                .replace_text(&original.id, 0, 0, "Original", replacement)
                .is_err(),
            "{replacement}"
        );
        assert_eq!(engine.source_bytes(&original.id).unwrap(), bytes);
    }
    assert!(engine
        .replace_text(&original.id, 0, 0, "stale", "Edit")
        .is_err());
    assert!(engine
        .replace_text(&original.id, 0, 999, "Original", "Edit")
        .is_err());
    engine.close_document(&original.id).unwrap();
}

#[test]
fn custom_font_encodings_are_explained_and_rejected() {
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("encoding.pdf");
    fixture(
        &path,
        "Helvetica",
        "BT /F1 16 Tf 60 300 Td (Original) Tj ET",
        0,
    );
    let mut pdf = lopdf::Document::load(&path).unwrap();
    for object in pdf.objects.values_mut() {
        if let Ok(dict) = object.as_dict_mut() {
            if dict.has(b"BaseFont") {
                dict.set("Encoding",lopdf::dictionary! {"Type"=>"Encoding", "BaseEncoding"=>"WinAnsiEncoding", "Differences"=>vec![65.into(),lopdf::Object::Name(b"Z".to_vec())]});
            }
        }
    }
    pdf.save(&path).unwrap();
    let engine = engine();
    let source = engine.open_document(&path).unwrap();
    let runs = engine.list_text_runs(&source.id, 0).unwrap();
    assert!(!runs.runs[0].supported);
    assert!(runs.runs[0].reason.as_ref().unwrap().contains("encoding"));
    assert!(engine
        .replace_text(&source.id, 0, 0, "Original", "Edit")
        .is_err());
    engine.close_document(&source.id).unwrap();
}

#[test]
fn equivalent_encoding_dictionary_allows_existing_text_edits() {
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("equivalent.pdf");
    fixture(&path, "Helvetica", "BT /F1 16 Tf 60 300 Td (Original) Tj 0 -40 Td (Neighbor) Tj ET", 0);
    let mut pdf = lopdf::Document::load(&path).unwrap();
    for object in pdf.objects.values_mut() {
        if let Ok(dict) = object.as_dict_mut() {
            if dict.has(b"BaseFont") {
                dict.set("Encoding", lopdf::dictionary! {"Type"=>"Encoding", "BaseEncoding"=>"WinAnsiEncoding", "Differences"=>vec![65.into(),lopdf::Object::Name(b"A".to_vec())]});
            }
        }
    }
    pdf.save(&path).unwrap();
    let original = std::fs::read(&path).unwrap();
    let engine = engine();
    let source = engine.open_document(&path).unwrap();
    let runs = engine.list_text_runs(&source.id, 0).unwrap();
    assert!(runs.runs[0].supported, "{:?}", runs.runs[0].reason);
    let changed = engine.replace_text(&source.id, 0, runs.runs[0].object_index, &runs.runs[0].text, "Edited").unwrap();
    let after = engine.list_text_runs(&changed.id, 0).unwrap();
    assert_eq!(after.runs[0].text, "Edited");
    assert_eq!(after.runs[1].text, runs.runs[1].text);
    assert_eq!(after.runs[1].bounds, runs.runs[1].bounds);
    assert_eq!(std::fs::read(&path).unwrap(), original);
    engine.close_document(&changed.id).unwrap();
    engine.close_document(&source.id).unwrap();
}

#[test]
fn edits_preserve_colored_text_and_every_pixel_outside_the_changed_run() {
    let temp = tempfile::tempdir().unwrap();
    let engine = engine();
    for rotation in [0, 90, 180, 270] {
        let path = temp.path().join(format!("appearance-{rotation}.pdf"));
        fixture(&path,"Helvetica","0.2 0.6 0.8 rg 50 100 170 100 re f 0.7 0.1 0.2 rg BT /F1 16 Tf 60 300 Td (Original words) Tj 0 -40 Td (Neighbor) Tj ET",rotation);
        let source = engine.open_document(&path).unwrap();
        let runs = engine.list_text_runs(&source.id, 0).unwrap();
        let run = &runs.runs[0];
        let changed = engine
            .replace_text(&source.id, 0, run.object_index, &run.text, "Edited")
            .unwrap();
        let before = image::load_from_memory(&engine.render_page(&source.id, 0, 600).unwrap())
            .unwrap()
            .to_rgb8();
        let after = image::load_from_memory(&engine.render_page(&changed.id, 0, 600).unwrap())
            .unwrap()
            .to_rgb8();
        let scale = 600.0 / source.pages[0].width;
        let bounds = &run.bounds;
        let mut differences = 0;
        for (x, y, pixel) in before.enumerate_pixels() {
            if pixel != after.get_pixel(x, y) {
                differences += 1;
                assert!(
                    (x as f32) >= bounds.x * scale - 3.0
                        && (x as f32) <= (bounds.x + bounds.width) * scale + 3.0
                        && (y as f32) >= bounds.y * scale - 3.0
                        && (y as f32) <= (bounds.y + bounds.height) * scale + 3.0,
                    "changed pixel outside edited run at {x},{y} for {rotation}"
                );
            }
        }
        assert!(differences > 20);
        let second = engine
            .replace_text(&changed.id, 0, run.object_index, "Edited", "Edit")
            .unwrap();
        assert!(engine.export_pdf(plan(&second), &path).is_err());
        let bytes = engine.source_bytes(&second.id).unwrap();
        let snapshot = temp.path().join("snapshot.pdf");
        std::fs::write(&snapshot, bytes.as_ref()).unwrap();
        let recovered = engine.open_document(&snapshot).unwrap();
        assert!(engine
            .extract_text(&recovered.id, 0)
            .unwrap()
            .contains("Edit"));
        for id in [source.id, changed.id, second.id, recovered.id] {
            engine.close_document(&id).unwrap();
        }
    }
}

#[test]
fn editing_one_page_keeps_other_pages_and_imported_annotations_independent() {
    let temp = tempfile::tempdir().unwrap();
    let engine = engine();
    let path = temp.path().join("two-pages.pdf");
    fixture(
        &path,
        "Helvetica",
        "BT /F1 16 Tf 60 300 Td (Original words) Tj ET",
        0,
    );
    let mut pdf = lopdf::Document::load(&path).unwrap();
    let page_id = *pdf.get_pages().values().next().unwrap();
    let page = pdf.get_object(page_id).unwrap().clone();
    let second = pdf.add_object(page);
    let parent = pdf
        .get_object(page_id)
        .unwrap()
        .as_dict()
        .unwrap()
        .get(b"Parent")
        .unwrap()
        .as_reference()
        .unwrap();
    let pages = pdf.get_object_mut(parent).unwrap().as_dict_mut().unwrap();
    pages.set("Kids", vec![page_id.into(), second.into()]);
    pages.set("Count", 2);
    pdf.save(&path).unwrap();
    let source = engine.open_document(&path).unwrap();
    let changed = engine
        .replace_text(&source.id, 1, 0, "Original words", "Edited")
        .unwrap();
    assert_eq!(changed.pages.len(), 1);
    for index in [0, 1] {
        assert!(engine
            .extract_text(&source.id, index)
            .unwrap()
            .contains("Original words"));
    }
    let mut request = plan(&source);
    request.pages[0]
        .overlays
        .push(folio_engine::Overlay::Comment(
            folio_engine::CommentOverlay {
                id: "comment".into(),
                x: 10.0,
                y: 10.0,
                text: "Keep comment".into(),
                color: "#336699".into(),
            },
        ));
    let annotated = temp.path().join("annotated.pdf");
    engine.export_pdf(request, &annotated).unwrap();
    let imported = engine.open_document(&annotated).unwrap();
    assert!(imported.pages[0].overlays.is_empty());
    assert_eq!(engine.list_native_comments(&imported.id).unwrap()[0].text,"Keep comment");
    let edited = engine
        .replace_text(&imported.id, 0, 0, "Original words", "Edited")
        .unwrap();
    assert!(edited.pages[0].overlays.is_empty());
    let mut request = plan(&edited);
    request.pages[0].overlays = imported.pages[0].overlays.clone();
    let final_path = temp.path().join("final.pdf");
    engine.export_pdf(request, &final_path).unwrap();
    let reopened = engine.open_document(&final_path).unwrap();
    assert!(reopened.pages[0].overlays.is_empty());
    assert_eq!(engine.list_native_comments(&reopened.id).unwrap()[0].text,"Keep comment");
    assert!(engine
        .extract_text(&reopened.id, 0)
        .unwrap()
        .contains("Edited"));
    for id in [source.id, changed.id, imported.id, edited.id, reopened.id] {
        engine.close_document(&id).unwrap();
    }
}

#[test]
fn listing_dense_pages_returns_candidates_without_applying_edits() {
    let temp = tempfile::tempdir().unwrap();
    let engine = engine();
    let path = temp.path().join("dense.pdf");
    let stream = (0..400)
        .map(|index| {
            format!(
                "BT /F1 8 Tf {} {} Td (Run {index}) Tj ET\n",
                45 + index % 8 * 24,
                60 + index / 8 * 5
            )
        })
        .collect::<String>();
    fixture(&path, "Helvetica", &stream, 0);
    let source = engine.open_document(&path).unwrap();
    let bytes = engine.source_bytes(&source.id).unwrap();
    let started = std::time::Instant::now();
    let runs = engine.list_text_runs(&source.id, 0).unwrap();
    eprintln!("Listed 400 runs in {:?}", started.elapsed());
    assert_eq!(runs.runs.len(), 400);
    assert!(runs.runs.iter().all(|run| run.supported));
    assert_eq!(engine.source_bytes(&source.id).unwrap(), bytes);
    engine.close_document(&source.id).unwrap();
}

#[test]
fn hidden_optional_content_inside_edited_bounds_is_rejected_before_page_copy() {
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("optional-content.pdf");
    fixture(&path,"Helvetica","BT /F1 16 Tf 60 300 Td (Original words) Tj ET /OC /Layer BDC 1 0 0 rg 65 302 20 5 re f EMC",0);
    let mut pdf = lopdf::Document::load(&path).unwrap();
    let oc = pdf.add_object(
        lopdf::dictionary! {"Type"=>"OCG", "Name"=>lopdf::Object::string_literal("Hidden")},
    );
    let catalog = pdf.trailer.get(b"Root").unwrap().as_reference().unwrap();
    pdf.get_object_mut(catalog).unwrap().as_dict_mut().unwrap().set("OCProperties",lopdf::dictionary! {
        "OCGs"=>vec![oc.into()], "D"=>lopdf::dictionary! {"BaseState"=>"ON", "OFF"=>vec![oc.into()], "Order"=>vec![oc.into()]}
    });
    let page = *pdf.get_pages().values().next().unwrap();
    pdf.get_object_mut(page)
        .unwrap()
        .as_dict_mut()
        .unwrap()
        .get_mut(b"Resources")
        .unwrap()
        .as_dict_mut()
        .unwrap()
        .set("Properties", lopdf::dictionary! {"Layer"=>oc});
    pdf.save(&path).unwrap();
    let engine = engine();
    let source = engine.open_document(&path).unwrap();
    let bytes = engine.source_bytes(&source.id).unwrap();
    let runs = engine.list_text_runs(&source.id, 0).unwrap();
    assert!(runs.runs.is_empty() || runs.runs.iter().all(|run| !run.supported));
    let reason = runs.reason.or_else(|| runs.runs[0].reason.clone()).unwrap();
    assert!(reason.contains("optional content"), "{reason}");
    assert!(engine
        .replace_text(&source.id, 0, 0, "Original words", "Edited")
        .is_err());
    assert_eq!(engine.source_bytes(&source.id).unwrap(), bytes);
    engine.close_document(&source.id).unwrap();
}

#[test]
fn recovery_restores_derived_text_bytes_and_overlays_after_original_is_removed() {
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("original.pdf");
    fixture(
        &path,
        "Helvetica",
        "BT /F1 16 Tf 60 300 Td (Original words) Tj ET",
        90,
    );
    let engine = engine();
    let original = engine.open_document(&path).unwrap();
    let derived = engine
        .replace_text(&original.id, 0, 0, "Original words", "Edited")
        .unwrap();
    let derived_bytes = engine.source_bytes(&derived.id).unwrap();
    engine.close_document(&original.id).unwrap();
    std::fs::remove_file(&path).unwrap();

    let overlays = serde_json::json!([
        {"type":"comment","id":"comment","x":20,"y":30,"text":"Keep editable comment","color":"#336699"},
        {"type":"text","id":"note","x":40,"y":50,"text":"Keep editable note","fontSize":14,"color":"#123456","rotation":0}
    ]);
    let workspace = serde_json::json!({"version":1,"activeId":"tab","tabs":[{
        "id":"tab","savedDigest":"before edit","dirty":true,"zoom":125,
        "scrollPosition":{"top":55,"left":0},
        "document":{"name":"original.pdf","selectedPageId":"stable-page","selectedOverlayId":"comment","pages":[{
            "id":"stable-page","sourceId":derived.id,"pageIndex":0,
            "width":derived.pages[0].width,"height":derived.pages[0].height,"rotation":270,"overlays":overlays
        }]}
    }]});
    let root = temp.path().join("recovery");
    let store = folio_engine::RecoveryStore::new(root.clone()).unwrap();
    store.save(&engine, workspace).unwrap();
    let snapshots: Vec<_> = std::fs::read_dir(root.join("sources"))
        .unwrap()
        .map(|entry| entry.unwrap().path())
        .collect();
    assert_eq!(snapshots.len(), 1);
    let stored = std::fs::read(&snapshots[0]).unwrap();
    assert!(stored.starts_with(b"FOLIO-SEALED-"));
    assert_eq!(
        folio_engine::private_storage::unseal(
            folio_engine::private_storage::Purpose::Source,
            &stored,
            512 * 1024 * 1024,
        )
        .unwrap(),
        derived_bytes.as_ref()
    );
    engine.close_document(&derived.id).unwrap();
    drop(store);

    let store = folio_engine::RecoveryStore::new(root).unwrap();
    let restored = store.load(&engine).unwrap().expect("saved workspace");
    let tab = &restored["tabs"][0];
    let page = &tab["document"]["pages"][0];
    let restored_id = page["sourceId"].as_str().unwrap();
    assert_ne!(restored_id, derived.id);
    let text = engine.extract_text(restored_id, 0).unwrap();
    assert!(text.contains("Edited"));
    assert!(!text.contains("Original words"));
    assert!(!text.contains("Keep editable note"));
    assert_eq!(engine.source_bytes(restored_id).unwrap(), derived_bytes);
    assert_eq!(page["id"], "stable-page");
    assert_eq!(page["pageIndex"], 0);
    assert_eq!(page["rotation"], 270);
    assert_eq!(page["overlays"], overlays);
    assert_eq!(tab["dirty"], true);
    assert_eq!(tab["zoom"], 125);
    let request: ExportRequest =
        serde_json::from_value(serde_json::json!({"pages":[page]})).unwrap();
    assert!(engine.export_pdf(request.clone(), &path).is_err());
    let output = temp.path().join("recovered.pdf");
    engine.export_pdf(request, &output).unwrap();
    let reopened = engine.open_document(&output).unwrap();
    assert!(engine
        .extract_text(&reopened.id, 0)
        .unwrap()
        .contains("Edited"));
    assert_eq!(reopened.pages[0].overlays.len(), 1);
    assert_eq!(engine.list_native_comments(&reopened.id).unwrap().len(),1);
    engine.close_document(&reopened.id).unwrap();
    engine.close_document(restored_id).unwrap();
}

#[test]
fn replacement_fit_depends_on_glyph_width_and_preserves_text_state_or_rejects_it() {
    let temp = tempfile::tempdir().unwrap();
    let engine = engine();
    for (index, stream, old, new) in [
        (0, "BT /F1 16 Tf 60 300 Td (WWWW) Tj ET", "WWWW", "iiiiiiii"),
        (1, "BT /F1 16 Tf 60 300 Td (Words) Tj ET", "Words", "Words"),
        (
            2,
            "BT /F1 16 Tf 2 Tc 60 300 Td (Original) Tj ET",
            "Original",
            "Edited",
        ),
        (
            3,
            "BT /F1 16 Tf 5 Tw 60 300 Td (Original words) Tj ET",
            "Original words",
            "Edited words",
        ),
        (
            4,
            "BT /F1 16 Tf 3 Ts 60 300 Td (Original words) Tj ET",
            "Original words",
            "Edited",
        ),
    ] {
        let path = temp.path().join(format!("state-{index}.pdf"));
        fixture(&path, "Helvetica", stream, 0);
        let source = engine.open_document(&path).unwrap();
        let bytes = engine.source_bytes(&source.id).unwrap();
        let changed = engine.replace_text(&source.id, 0, 0, old, new);
        assert_eq!(
            changed.is_ok(),
            true,
            "text state fixture {index}: {changed:?}"
        );
        if let Ok(changed) = changed {
            assert!(engine.extract_text(&changed.id, 0).unwrap().contains(new));
            engine.close_document(&changed.id).unwrap();
        }
        assert_eq!(engine.source_bytes(&source.id).unwrap(), bytes);
        engine.close_document(&source.id).unwrap();
    }
}

#[test]
fn positioned_single_runs_preserve_text_state_and_affine_transforms() {
    let temp = tempfile::tempdir().unwrap();
    let engine = engine();
    let mut failures = Vec::new();
    for (name, state, matrix, show) in [
        (
            "rotation",
            "",
            "0.8660254 0.5 -0.5 0.8660254 90 180",
            "(Old words) Tj",
        ),
        ("scale", "", "1.2 0 0 0.8 70 250", "(Old words) Tj"),
        ("shear", "", "1 0.2 0.15 1 70 250", "(Old words) Tj"),
        (
            "horizontal-scale",
            "75 Tz",
            "1 0 0 1 70 250",
            "(Old words) Tj",
        ),
        ("rise", "6 Ts", "1 0 0 1 70 250", "(Old words) Tj"),
        (
            "character-spacing",
            "0.5 Tc",
            "1 0 0 1 70 250",
            "(Old words) Tj",
        ),
        ("word-spacing", "2 Tw", "1 0 0 1 70 250", "(Old words) Tj"),
        (
            "negative-spacing",
            "-0.3 Tc",
            "1 0 0 1 70 250",
            "(Old words) Tj",
        ),
        ("tj", "", "1 0 0 1 70 250", "[(Old) 35 ( words)] TJ"),
    ] {
        for rotation in [0, 90, 180, 270] {
            let path = temp.path().join(format!("{name}-{rotation}.pdf"));
            fixture(&path, "Helvetica", &format!("q BT /F1 12 Tf {state} {matrix} Tm {show} ET Q BT /F1 12 Tf 70 110 Td (Neighbor) Tj ET"), rotation);
            let source = engine.open_document(&path).unwrap();
            let original = engine.source_bytes(&source.id).unwrap();
            let runs = engine.list_text_runs(&source.id, 0).unwrap();
            let run = &runs.runs[0];
            for replacement in [run.text.as_str(), "New words", "More new words", "Hi"] {
                match engine.replace_text(&source.id, 0, run.object_index, &run.text, replacement) {
                    Ok(edited) => {
                        let reference_path = temp.path().join("reference.pdf");
                        let reference_show = if name == "tj" && replacement.len() > 3 {
                            format!("[({}) 35 ({})] TJ", &replacement[..3], &replacement[3..])
                        } else {
                            format!("({replacement}) Tj")
                        };
                        fixture(&reference_path,"Helvetica",&format!("q BT /F1 12 Tf {state} {matrix} Tm {reference_show} ET Q BT /F1 12 Tf 70 110 Td (Neighbor) Tj ET"),rotation);
                        let reference = engine.open_document(&reference_path).unwrap();
                        assert_eq!(
                            engine.render_page(&edited.id, 0, 600).unwrap(),
                            engine.render_page(&reference.id, 0, 600).unwrap(),
                            "{name}/{rotation}/{replacement} raster"
                        );
                        let actual_text = engine.page_text(&edited.id, 0).unwrap();
                        let reference_text = engine.page_text(&reference.id, 0).unwrap();
                        assert_eq!(
                            serde_json::to_value(actual_text).unwrap(),
                            serde_json::to_value(reference_text).unwrap(),
                            "{name}/{rotation}/{replacement} geometry"
                        );
                        let exported = temp.path().join("exported.pdf");
                        engine.export_pdf(plan(&edited), &exported).unwrap();
                        let reopened = engine.open_document(&exported).unwrap();
                        assert_eq!(
                            engine.render_page(&reopened.id, 0, 600).unwrap(),
                            engine.render_page(&reference.id, 0, 600).unwrap()
                        );
                        if let Some(root) = std::env::var_os("FOLIO_POSITIONED_ARTIFACTS") {
                            let root = PathBuf::from(root);
                            std::fs::create_dir_all(&root).unwrap();
                            let case =
                                format!("{name}-{rotation}-{}", replacement.replace(' ', "_"));
                            std::fs::copy(&path, root.join(format!("{case}-original.pdf")))
                                .unwrap();
                            std::fs::copy(
                                &reference_path,
                                root.join(format!("{case}-reference.pdf")),
                            )
                            .unwrap();
                            std::fs::copy(&exported, root.join(format!("{case}-exported.pdf")))
                                .unwrap();
                        }
                        engine.close_document(&reopened.id).unwrap();
                        engine.close_document(&reference.id).unwrap();
                        let after = engine.list_text_runs(&edited.id, 0).unwrap();
                        assert_eq!(after.runs[0].text, replacement, "{name}");
                        assert_eq!(after.runs[1].text, "Neighbor");
                        assert_eq!(after.runs[1].bounds, runs.runs[1].bounds);
                        assert_eq!(engine.source_bytes(&source.id).unwrap(), original);
                        engine.close_document(&edited.id).unwrap();
                    }
                    Err(e) => failures.push(format!("{name}/{rotation}/{replacement}: {e}")),
                }
            }
            engine.close_document(&source.id).unwrap();
        }
    }
    assert!(failures.is_empty(), "{}", failures.join("\n"));
}

#[test]
fn adjacent_relative_shows_keep_legacy_neighbor_positions() {
    let temp = tempfile::tempdir().unwrap();
    let engine = engine();
    let path = temp.path().join("relative.pdf");
    fixture(
        &path,
        "Helvetica",
        "BT /F1 12 Tf 60 300 Td (WWWW) Tj (Neighbor) Tj ET",
        0,
    );
    let source = engine.open_document(&path).unwrap();
    let before = engine.list_text_runs(&source.id, 0).unwrap();
    let changed = engine
        .replace_text(
            &source.id,
            0,
            before.runs[0].object_index,
            &before.runs[0].text,
            "WWWM",
        )
        .unwrap();
    let after = engine.list_text_runs(&changed.id, 0).unwrap();
    assert_eq!(after.runs[1].bounds, before.runs[1].bounds);
    assert_eq!(after.runs[1].text, before.runs[1].text);
}

#[test]
fn explicit_gaps_keep_their_character_slots_for_shorter_and_longer_text() {
    let temp = tempfile::tempdir().unwrap();
    let engine = engine();
    for (replacement, expected) in [
        ("WWWW", "[25 (WW) -20 10 (WW) 45] TJ"),
        ("iiiiii", "[25 (ii) -20 10 (ii) 45 (ii)] TJ"),
        ("i", "[25 (i)] TJ"),
        ("ii", "[25 (ii)] TJ"),
    ] {
        let path = temp.path().join("gaps.pdf");
        let stream = "BT /F1 12 Tf 1 0.2 0.1 1 70 250 Tm [25 (WW) -20 10 (WW) 45] TJ ET";
        fixture(&path, "Helvetica", stream, 0);
        let source = engine.open_document(&path).unwrap();
        let run = engine.list_text_runs(&source.id, 0).unwrap().runs.remove(0);
        let edited = engine
            .replace_text(&source.id, 0, run.object_index, "WWWW", replacement)
            .unwrap();
        let reference_path = temp.path().join("reference.pdf");
        fixture(
            &reference_path,
            "Helvetica",
            &format!("BT /F1 12 Tf 1 0.2 0.1 1 70 250 Tm {expected} ET"),
            0,
        );
        let reference = engine.open_document(&reference_path).unwrap();
        assert_eq!(
            engine.render_page(&edited.id, 0, 600).unwrap(),
            engine.render_page(&reference.id, 0, 600).unwrap()
        );
        assert_eq!(
            serde_json::to_value(engine.page_text(&edited.id, 0).unwrap()).unwrap(),
            serde_json::to_value(engine.page_text(&reference.id, 0).unwrap()).unwrap()
        );
        for id in [source.id, edited.id, reference.id] {
            engine.close_document(&id).unwrap();
        }
    }
}

#[test]
fn replacement_preserves_text_state_not_visible_in_the_original_string() {
    let temp = tempfile::tempdir().unwrap();
    let engine = engine();
    for (name, original, replacement, expected) in [
        (
            "dormant-character-space",
            "2 Tc (W) Tj",
            "WWW",
            "2 Tc (WWW) Tj",
        ),
        (
            "dormant-word-space",
            "5 Tw (Old) Tj",
            "New words",
            "5 Tw (New words) Tj",
        ),
        (
            "dormant-trailing-gap",
            "[(W) 100] TJ",
            "WW",
            "[(W) 100 (W)] TJ",
        ),
    ] {
        let path = temp.path().join(format!("{name}.pdf"));
        fixture(
            &path,
            "Helvetica",
            &format!("BT /F1 12 Tf 70 250 Td {original} ET"),
            0,
        );
        let source = engine.open_document(&path).unwrap();
        let run = engine.list_text_runs(&source.id, 0).unwrap().runs.remove(0);
        let edited = engine
            .replace_text(&source.id, 0, run.object_index, &run.text, replacement)
            .unwrap();
        let reference_path = temp.path().join("reference.pdf");
        fixture(
            &reference_path,
            "Helvetica",
            &format!("BT /F1 12 Tf 70 250 Td {expected} ET"),
            0,
        );
        let reference = engine.open_document(&reference_path).unwrap();
        let actual = engine.page_text(&edited.id, 0).unwrap();
        let control = engine.page_text(&reference.id, 0).unwrap();
        assert_eq!(
            serde_json::to_value(actual).unwrap(),
            serde_json::to_value(control).unwrap(),
            "{name}"
        );
        assert_eq!(
            engine.render_page(&edited.id, 0, 600).unwrap(),
            engine.render_page(&reference.id, 0, 600).unwrap(),
            "{name}"
        );
        for id in [source.id, edited.id, reference.id] {
            engine.close_document(&id).unwrap();
        }
    }
}

#[test]
fn positioned_shorthand_split_streams_and_relative_neighbor_refusal() {
    let temp = tempfile::tempdir().unwrap();
    let engine = engine();
    for (name, stream, old, replacement, allowed) in [
        (
            "quote",
            "BT /F1 12 Tf 20 TL 70 270 Td 2 0.5 (Old words) \" ET",
            "Old words",
            "New words",
            true,
        ),
        (
            "relative",
            "BT /F1 12 Tf 0.2 Tc 70 250 Td (WWWW) Tj (Neighbor) Tj ET",
            "WWWW",
            "WMWM",
            false,
        ),
        (
            "overflow",
            "BT /F1 12 Tf 0 1 -1 0 70 330 Tm (Hi) Tj ET",
            "Hi",
            "This replacement extends outside",
            false,
        ),
    ] {
        let path = temp.path().join(format!("{name}.pdf"));
        fixture(&path, "Helvetica", stream, 0);
        let source = engine.open_document(&path).unwrap();
        let bytes = engine.source_bytes(&source.id).unwrap();
        let run = engine
            .list_text_runs(&source.id, 0)
            .unwrap()
            .runs
            .into_iter()
            .find(|r| r.text == old)
            .unwrap();
        let edited = engine.replace_text(&source.id, 0, run.object_index, old, replacement);
        assert_eq!(edited.is_ok(), allowed, "{name}: {edited:?}");
        if let Ok(edited) = edited {
            let reference_path = temp.path().join("reference.pdf");
            fixture(
                &reference_path,
                "Helvetica",
                &stream.replace(old, replacement),
                0,
            );
            let reference = engine.open_document(&reference_path).unwrap();
            assert_eq!(
                engine.render_page(&edited.id, 0, 600).unwrap(),
                engine.render_page(&reference.id, 0, 600).unwrap()
            );
            engine.close_document(&reference.id).unwrap();
            engine.close_document(&edited.id).unwrap();
        }
        assert_eq!(engine.source_bytes(&source.id).unwrap(), bytes);
        engine.close_document(&source.id).unwrap();
    }
    let path = temp.path().join("split.pdf");
    fixture(&path, "Helvetica", "", 0);
    let mut pdf = lopdf::Document::load(&path).unwrap();
    let page = *pdf.get_pages().values().next().unwrap();
    let a = pdf.add_object(lopdf::Stream::new(
        lopdf::dictionary! {},
        b"BT /F1 12 Tf 0.5 Tc 70 250 Td ".to_vec(),
    ));
    let b = pdf.add_object(lopdf::Stream::new(
        lopdf::dictionary! {},
        b"(Old words) Tj ET".to_vec(),
    ));
    pdf.get_dictionary_mut(page).unwrap().set(
        "Contents",
        vec![lopdf::Object::Reference(a), lopdf::Object::Reference(b)],
    );
    pdf.save(&path).unwrap();
    let source = engine.open_document(&path).unwrap();
    let edited = engine
        .replace_text(&source.id, 0, 0, "Old words", "New words")
        .unwrap();
    let reference_path = temp.path().join("reference.pdf");
    fixture(
        &reference_path,
        "Helvetica",
        "BT /F1 12 Tf 0.5 Tc 70 250 Td (New words) Tj ET",
        0,
    );
    let reference = engine.open_document(&reference_path).unwrap();
    assert_eq!(
        engine.render_page(&edited.id, 0, 600).unwrap(),
        engine.render_page(&reference.id, 0, 600).unwrap()
    );
}

#[test]
fn ambiguous_positioned_operators_and_deep_state_leave_source_unchanged() {
    let temp = tempfile::tempdir().unwrap();
    let engine = engine();
    for (name, stream) in [
        (
            "empty-show",
            "BT /F1 12 Tf 0.5 Tc 70 250 Td (Old) Tj () Tj ET".to_string(),
        ),
        (
            "deep-state",
            format!(
                "{} BT /F1 12 Tf 0.5 Tc 70 250 Td (Old) Tj ET {}",
                "q ".repeat(65),
                "Q ".repeat(65)
            ),
        ),
    ] {
        let path = temp.path().join(format!("{name}.pdf"));
        fixture(&path, "Helvetica", &stream, 0);
        let source = engine.open_document(&path).unwrap();
        let bytes = engine.source_bytes(&source.id).unwrap();
        let error = engine
            .replace_text(&source.id, 0, 0, "Old", "New")
            .unwrap_err();
        assert!(
            error.to_string().contains("mapped uniquely") || error.to_string().contains("nesting"),
            "{name}: {error}"
        );
        assert_eq!(engine.source_bytes(&source.id).unwrap(), bytes);
        assert_eq!(std::fs::read(&path).unwrap().as_slice(), bytes.as_ref());
    }
}

#[test]
fn repeated_positioned_edits_bound_pdf_objects_and_release_old_sources() {
    let temp = tempfile::tempdir().unwrap();
    let engine = engine();
    let path = temp.path().join("repeated.pdf");
    fixture(
        &path,
        "Helvetica",
        "BT /F1 12 Tf 0.5 Tc 70 250 Td (Old words) Tj ET",
        0,
    );
    let original = std::fs::read(&path).unwrap();
    let mut source = engine.open_document(&path).unwrap();
    let mut expected = "Old words";
    let mut counts = Vec::new();
    let mut lengths = Vec::new();
    for n in 0..20 {
        let next = if n % 2 == 0 { "New words" } else { "Old words" };
        let edited = engine
            .replace_text(&source.id, 0, 0, expected, next)
            .unwrap();
        let bytes = engine.source_bytes(&edited.id).unwrap();
        let pdf = lopdf::Document::load_mem(&bytes).unwrap();
        counts.push(pdf.objects.len());
        lengths.push(bytes.len());
        engine.close_document(&source.id).unwrap();
        assert!(engine.source_bytes(&source.id).is_err());
        source = edited;
        expected = next;
    }
    assert!(
        counts.windows(2).all(|pair| pair[0] == pair[1]),
        "PDF object growth: {counts:?}"
    );
    assert_eq!(std::fs::read(&path).unwrap(), original);
    engine.close_document(&source.id).unwrap();
    if let Some(root) = std::env::var_os("FOLIO_POSITIONED_ARTIFACTS") {
        let root = PathBuf::from(root);
        std::fs::create_dir_all(&root).unwrap();
        std::fs::write(root.join("repeated-edits.json"),serde_json::to_vec_pretty(&serde_json::json!({"edits":20,"pdfObjectCounts":counts,"pdfByteLengths":lengths,"closedSourcesUnavailable":true})).unwrap()).unwrap();
    }
}
