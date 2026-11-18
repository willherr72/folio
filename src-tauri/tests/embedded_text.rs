use folio_engine::{DocumentInfo, ExportRequest, PagePlan, PdfEngine};
use lopdf::{dictionary, Document, Object, Stream};
use std::{
    fs,
    path::{Path, PathBuf},
    sync::Mutex,
};
static TEST_LOCK: Mutex<()> = Mutex::new(());

fn engine() -> PdfEngine {
    PdfEngine::start(PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("resources/pdfium/pdfium.dll"))
        .unwrap()
}
fn fixture_path(name: &str) -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("../tests/fixtures/embedded-text")
        .join(name)
}
fn request(source: &DocumentInfo) -> ExportRequest {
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
fn cid_fixture(path: &Path, rotation: u16) {
    cid_fixture_with_space(path, rotation, true);
}
fn cid_fixture_with_space(path: &Path, rotation: u16, include_space: bool) {
    let bytes = fs::read(fixture_path("DejaVuSerif-subset.ttf")).unwrap();
    let face = ttf_parser::Face::parse(&bytes, 0).unwrap();
    let mut chars: Vec<char> = "Old Cafe Edit café Neighbor safe ".chars().collect();
    chars.sort();
    chars.dedup();
    if !include_space { chars.retain(|c| *c != ' '); }
    let mut map = vec![0u8; 512];
    let mut widths = Vec::new();
    let mut unicode=String::from("/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def /CMapName /Fixture def /CMapType 2 def 1 begincodespacerange <0000> <FFFF> endcodespacerange\n");
    unicode.push_str(&format!("{} beginbfchar\n", chars.len()));
    for character in chars {
        let gid = face.glyph_index(character).unwrap();
        let code = character as usize;
        map[code * 2..code * 2 + 2].copy_from_slice(&gid.0.to_be_bytes());
        widths.extend([
            Object::Integer(code as i64),
            Object::Array(vec![Object::Real(
                face.glyph_hor_advance(gid).unwrap() as f32 * 1000.0 / face.units_per_em() as f32,
            )]),
        ]);
        unicode.push_str(&format!("<{code:04X}> <{code:04X}>\n"));
    }
    unicode.push_str("endbfchar endcmap CMapName currentdict /CMap defineresource pop end end");
    let mut pdf = Document::with_version("1.7");
    let pages = pdf.new_object_id();
    let font_file = pdf.add_object(Stream::new(
        dictionary! {"Length1"=>bytes.len() as i64},
        bytes,
    ));
    let descriptor=pdf.add_object(dictionary!{"Type"=>"FontDescriptor","FontName"=>"ABCDEF+DejaVuSerif","Flags"=>32,"FontBBox"=>vec![(-1000).into(),(-1000).into(),2000.into(),2000.into()],"ItalicAngle"=>0,"Ascent"=>1000,"Descent"=>-300,"CapHeight"=>800,"StemV"=>80,"FontFile2"=>font_file});
    let map = pdf.add_object(Stream::new(dictionary! {}, map));
    let unicode = pdf.add_object(Stream::new(dictionary! {}, unicode.into_bytes()));
    let descendant=pdf.add_object(dictionary!{"Type"=>"Font","Subtype"=>"CIDFontType2","BaseFont"=>"ABCDEF+DejaVuSerif","CIDSystemInfo"=>dictionary!{"Registry"=>Object::string_literal("Adobe"),"Ordering"=>Object::string_literal("Identity"),"Supplement"=>0},"FontDescriptor"=>descriptor,"DW"=>0,"W"=>widths,"CIDToGIDMap"=>map});
    let font=pdf.add_object(dictionary!{"Type"=>"Font","Subtype"=>"Type0","BaseFont"=>"ABCDEF+DejaVuSerif","Encoding"=>"Identity-H","DescendantFonts"=>vec![descendant.into()],"ToUnicode"=>unicode});
    let neighbor =
        pdf.add_object(dictionary! {"Type"=>"Font","Subtype"=>"Type1","BaseFont"=>"Helvetica"});
    let content=pdf.add_object(Stream::new(dictionary!{},b"BT /F1 16 Tf 0.2 0.4 0.6 rg 1 0 0 1 30 300 Tm <004F006C0064> Tj ET BT /F2 16 Tf 0 g 1 0 0 1 30 240 Tm (Neighbor) Tj ET".to_vec()));
    let page=pdf.add_object(dictionary!{"Type"=>"Page","Parent"=>pages,"MediaBox"=>vec![0.into(),0.into(),300.into(),400.into()],"Rotate"=>rotation as i64,"Resources"=>dictionary!{"Font"=>dictionary!{"F1"=>font,"F2"=>neighbor}},"Contents"=>content});
    pdf.objects.insert(
        pages,
        dictionary! {"Type"=>"Pages","Kids"=>vec![page.into()],"Count"=>1}.into(),
    );
    let root = pdf.add_object(dictionary! {"Type"=>"Catalog","Pages"=>pages});
    pdf.trailer.set("Root", root);
    pdf.save(path).unwrap();
}

fn subset_separator_fixture(path: &Path, rotation: u16) {
    cid_fixture_with_space(path, rotation, false);
    let mut pdf = Document::load(path).unwrap();
    let page = *pdf.get_pages().values().next().unwrap();
    let content = String::from_utf8(pdf.get_page_content(page)).unwrap().replace("30 240 Tm", "150 300 Tm");
    let stream = pdf.add_object(Stream::new(dictionary!{}, content.into_bytes()));
    pdf.get_dictionary_mut(page).unwrap().set("Contents", stream);
    pdf.save(path).unwrap();
}

fn font_programs(bytes: &[u8]) -> Vec<Vec<u8>> {
    let pdf = Document::load_mem(bytes).unwrap();
    let mut programs:Vec<_> = pdf.objects.values().filter_map(|v|v.as_dict().ok())
        .filter_map(|d|d.get(b"FontFile2").ok())
        .map(|v|pdf.dereference(v).unwrap().1.as_stream().unwrap().get_plain_content().unwrap()).collect();
    programs.sort();programs.dedup();programs
}

fn sparse_simple_fixture(path: &Path, source_text: &str) {
    cid_fixture(path, 0);
    let mut pdf = Document::load(path).unwrap();
    let page = pdf.get_pages()[&1];
    let fonts = pdf.get_dictionary(page).unwrap().get(b"Resources").unwrap().as_dict().unwrap()
        .get(b"Font").unwrap().as_dict().unwrap();
    let font_id = fonts.get(b"F1").unwrap().as_reference().unwrap();
    let font = pdf.get_dictionary(font_id).unwrap();
    let child = font.get(b"DescendantFonts").unwrap().as_array().unwrap()[0].as_reference().unwrap();
    let descriptor = pdf.get_dictionary(child).unwrap().get(b"FontDescriptor").unwrap().clone();
    let bytes = fs::read(fixture_path("DejaVuSerif-subset.ttf")).unwrap();
    let face = ttf_parser::Face::parse(&bytes, 0).unwrap();
    let mut widths = vec![Object::Integer(0); 256];
    for c in ['O', 'd'] {
        widths[c as usize] = Object::Real(face.glyph_hor_advance(face.glyph_index(c).unwrap()).unwrap() as f32 * 1000.0 / face.units_per_em() as f32);
    }
    pdf.objects.insert(font_id, dictionary! {"Type"=>"Font", "Subtype"=>"TrueType",
        "BaseFont"=>"ABCDEF+DejaVuSerif", "Encoding"=>"WinAnsiEncoding",
        "FirstChar"=>0, "LastChar"=>255, "Widths"=>widths, "FontDescriptor"=>descriptor}.into());
    let content = pdf.add_object(Stream::new(dictionary!{}, format!(
        "BT /F1 16 Tf 1 0 0 1 30 300 Tm ({source_text}) Tj ET BT /F2 16 Tf 1 0 0 1 30 240 Tm (Neighbor) Tj ET").into_bytes()));
    pdf.get_dictionary_mut(page).unwrap().set("Contents", content);
    pdf.save(path).unwrap();
}

#[test]
fn sparse_winansi_edits_proven_codes_but_refuses_unproven_source_and_replacement() {
    let _guard = TEST_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let temp = tempfile::tempdir().unwrap();
    let engine = engine();
    for text in ["Od", "Ol"] {
        let path = temp.path().join(format!("sparse-{text}.pdf"));
        sparse_simple_fixture(&path, text);
        let source = engine.open_document(&path).unwrap();
        let original = engine.source_bytes(&source.id).unwrap();
        let runs = engine.list_occurrence_text_runs(&source.id, 0).unwrap().runs;
        let run = &runs[0];
        assert_eq!(run.text, text);
        assert_eq!(run.supported, text == "Od", "{run:?}");
        if text == "Od" {
            let edit = engine.replace_text_occurrence(&source.id, &[0], 0, run.object_index, text, "Odd", None).unwrap();
            let after = engine.list_occurrence_text_runs(&edit.document.id, 0).unwrap().runs;
            assert_eq!(after[0].text, "Odd");
            assert_eq!(after[0].font_name, run.font_name);
            assert_eq!(after[1].text, runs[1].text);
            assert_eq!(after[1].bounds, runs[1].bounds);
            assert_eq!(font_programs(&engine.source_bytes(&edit.document.id).unwrap()), font_programs(&original));
            engine.close_document(&edit.document.id).unwrap();
            assert!(engine.replace_text_occurrence(&source.id, &[0], 0, run.object_index, text, "Ol", None).is_err());
        } else {
            assert!(engine.replace_text_occurrence(&source.id, &[0], 0, run.object_index, text, "Od", None).is_err());
        }
        assert_eq!(engine.source_bytes(&source.id).unwrap(), original);
        engine.close_document(&source.id).unwrap();
    }
}

fn shared_program_fixture(path: &Path, different_parent: bool, positioned: bool, collision: bool) {
    cid_fixture(path, 0);
    let mut pdf = Document::load(path).unwrap();
    let page = pdf.get_pages()[&1];
    let cid_id = pdf.get_dictionary(page).unwrap().get(b"Resources").unwrap().as_dict().unwrap()
        .get(b"Font").unwrap().as_dict().unwrap().get(b"F1").unwrap().as_reference().unwrap();
    let cid = pdf.get_dictionary(cid_id).unwrap().clone();
    let child = cid.get(b"DescendantFonts").unwrap().as_array().unwrap()[0].as_reference().unwrap();
    let descriptor = pdf.get_dictionary(child).unwrap().get(b"FontDescriptor").unwrap().clone();
    let bytes = fs::read(fixture_path("DejaVuSerif-subset.ttf")).unwrap();
    let face = ttf_parser::Face::parse(&bytes, 0).unwrap();
    let mut widths = vec![Object::Integer(0); 256];
    let mut chars: Vec<char> = "Old Edit café ".chars().collect();
    chars.sort(); chars.dedup();
    let mut cmap = format!("1 begincodespacerange <00> <FF> endcodespacerange {} beginbfchar\n", chars.len());
    for c in chars {
        let code = c as usize;
        widths[code] = Object::Real(face.glyph_hor_advance(face.glyph_index(c).unwrap()).unwrap() as f32 * 1000.0 / face.units_per_em() as f32);
        cmap.push_str(&format!("<{code:02X}> <{code:04X}>\n"));
    }
    cmap.push_str("endbfchar");
    let unicode = pdf.add_object(Stream::new(dictionary!{}, cmap.into_bytes()));
    let simple = pdf.add_object(dictionary!{"Type"=>"Font", "Subtype"=>"TrueType",
        "BaseFont"=>"ABCDEF+DejaVuSerif", "Encoding"=>"WinAnsiEncoding",
        "FirstChar"=>0, "LastChar"=>255, "Widths"=>widths, "FontDescriptor"=>descriptor,
        "ToUnicode"=>unicode});
    if different_parent { pdf.get_dictionary_mut(cid_id).unwrap().set("BaseFont", "Different Parent Name"); }
    if collision {
        // Same native identity/program but an invalid resource mapping cannot
        // borrow the neighboring valid resource's proof.
        let broken = pdf.add_object(Stream::new(dictionary!{}, b"not a cmap".to_vec()));
        let mut alias = cid.clone(); alias.set("ToUnicode", broken);
        let alias = pdf.add_object(alias);
        pdf.get_dictionary_mut(page).unwrap().get_mut(b"Resources").unwrap().as_dict_mut().unwrap()
            .get_mut(b"Font").unwrap().as_dict_mut().unwrap().set("F4", alias);
    }
    pdf.get_dictionary_mut(page).unwrap().get_mut(b"Resources").unwrap().as_dict_mut().unwrap()
        .get_mut(b"Font").unwrap().as_dict_mut().unwrap().set("F3", simple);
    let cid_show = if positioned { "[<004F> -15 <006C0064>] TJ" } else { "<004F006C0064> Tj" };
    let simple_show = if positioned { "[(O) -15 (ld)] TJ" } else { "(Old) Tj" };
    let content = pdf.add_object(Stream::new(dictionary!{}, format!(
        "BT /F1 16 Tf 1 0 0 1 30 300 Tm {cid_show} ET BT /F2 16 Tf 1 0 0 1 30 240 Tm (Neighbor) Tj ET BT /F3 16 Tf 1 0 0 1 30 180 Tm {simple_show} ET").into_bytes()));
    pdf.get_dictionary_mut(page).unwrap().set("Contents", content);
    pdf.save(path).unwrap();
}

#[test]
fn renderer_identity_distinguishes_same_program_simple_and_cid_resources() {
    use folio_engine::{ParagraphAlignment, StyledParagraphLayoutRequest};
    let _guard = TEST_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let temp = tempfile::tempdir().unwrap(); let engine = engine();
    for different_parent in [false, true] { for positioned in [false, true] {
        let label = format!("identity-{different_parent}-{positioned}");
        let path = temp.path().join(format!("{label}.pdf"));
        shared_program_fixture(&path, different_parent, positioned, false);
        let source = engine.open_document(&path).unwrap();
        let original = engine.source_bytes(&source.id).unwrap();
        let before = engine.list_occurrence_text_runs(&source.id, 0).unwrap().runs;
        assert_eq!(before.len(), 3);
        assert_eq!(before[0].font_name, "ABCDEF+DejaVuSerif");
        assert_eq!(before[2].font_name, "DejaVuSerif");
        assert_eq!(font_programs(&original).len(), 1);
        for index in [0, 2] {
            let run = &before[index];
            assert!(run.supported, "{label}: {run:?}");
            assert_eq!(run.source_text.as_deref().unwrap_or(&run.text), "Old");
            for paragraph in [false, true] {
                let edited = if paragraph {
                    let selection = engine.inspect_styled_paragraph(&source.id, 0, &[run.object_index]).unwrap();
                    let mut draft = StyledParagraphLayoutRequest { baseline_anchor:None,object_indices:selection.object_indices,
                        expected_text:selection.text, runs:selection.runs, style_changes:vec![], bounds:selection.bounds,
                        alignment:ParagraphAlignment::Left, line_spacing:1.2 };
                    draft.runs[0].text = "Edit".into();
                    draft.bounds.width = 100.; draft.bounds.height = 40.;
                    engine.preview_styled_paragraph_occurrence(&source.id, &[0], 0, &draft).unwrap().document
                } else {
                    engine.replace_text_occurrence(&source.id, &[0], 0, run.object_index, &run.text, "Edit", None).unwrap().document
                };
                let saved = temp.path().join(format!("{label}-{index}-{paragraph}.pdf"));
                engine.export_pdf(request(&edited), &saved).unwrap();
                let reopened = engine.open_document(&saved).unwrap();
                let after = engine.list_occurrence_text_runs(&reopened.id, 0).unwrap().runs;
                let changed = after.iter().find(|r| r.text.trim() == "Edit").unwrap();
                assert_eq!(changed.font_name, run.font_name);
                let neighbor = after.iter().find(|r| r.text == "Neighbor").unwrap();
                assert_eq!(neighbor.bounds, before[1].bounds);
                let untouched = after.iter().find(|r| r.text.trim() == "Old").unwrap();
                assert_eq!(untouched.bounds, before[2 - index].bounds);
                assert_eq!(font_programs(&fs::read(&saved).unwrap()), font_programs(&original));
                if let Some(root) = std::env::var_os("FOLIO_FONT_IDENTITY_ARTIFACTS") {
                    let root = PathBuf::from(root); fs::create_dir_all(&root).unwrap();
                    for file in [&path, &saved] { fs::copy(file, root.join(file.file_name().unwrap())).unwrap(); }
                }
                engine.close_document(&reopened.id).unwrap(); engine.close_document(&edited.id).unwrap();
            }
        }
        assert_eq!(engine.source_bytes(&source.id).unwrap(), original);
        assert_eq!(fs::read(&path).unwrap(), original.as_ref());
        engine.close_document(&source.id).unwrap();
    }}
}

#[test]
fn renderer_identity_collision_does_not_borrow_a_valid_mapping() {
    let _guard = TEST_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let temp = tempfile::tempdir().unwrap(); let path = temp.path().join("collision.pdf");
    shared_program_fixture(&path, false, false, true);
    let engine = engine(); let source = engine.open_document(&path).unwrap();
    let original = engine.source_bytes(&source.id).unwrap();
    let run = engine.list_occurrence_text_runs(&source.id, 0).unwrap().runs.remove(0);
    assert!(!run.supported);
    assert!(engine.replace_text_occurrence(&source.id, &[0], 0, run.object_index, &run.text, "Edit", None).is_err());
    assert_eq!(engine.source_bytes(&source.id).unwrap(), original);
    engine.close_document(&source.id).unwrap();
}

#[test]
fn renderer_identity_rejects_two_valid_but_different_repertoires() {
    let _guard = TEST_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let temp = tempfile::tempdir().unwrap(); let engine = engine();
    for mode in [0, 1, 2] {
        let path = temp.path().join(format!("valid-collision-{mode}.pdf"));
        shared_program_fixture(&path, false, false, false);
        let mut pdf = Document::load(&path).unwrap();
        let page = pdf.get_pages()[&1];
        let id = pdf.get_dictionary(page).unwrap().get(b"Resources").unwrap().as_dict().unwrap()
            .get(b"Font").unwrap().as_dict().unwrap().get(b"F1").unwrap().as_reference().unwrap();
        let mut alias = pdf.get_dictionary(id).unwrap().clone();
        let map_id = alias.get(b"ToUnicode").unwrap().as_reference().unwrap();
        let text = String::from_utf8(pdf.get_object(map_id).unwrap().as_stream().unwrap().get_plain_content().unwrap()).unwrap();
        let count = text.lines().find(|line| line.ends_with("beginbfchar")).unwrap().split_whitespace().next().unwrap().parse::<usize>().unwrap();
        assert!(text.contains("<0066> <0066>\n"));
        let text = text.replace("<0066> <0066>\n", "").replace(&format!("{count} beginbfchar"), &format!("{} beginbfchar", count-1));
        let shorter = pdf.add_object(Stream::new(dictionary!{}, text.into_bytes()));
        alias.set("ToUnicode", shorter);
        if mode == 1 { pdf.objects.insert(id, alias.into()); }
        else if mode == 2 {
            let alias = pdf.add_object(alias);
            pdf.get_dictionary_mut(page).unwrap().get_mut(b"Resources").unwrap().as_dict_mut().unwrap()
                .get_mut(b"Font").unwrap().as_dict_mut().unwrap().set("F4", alias);
        }
        pdf.save(&path).unwrap();
        let source = engine.open_document(&path).unwrap();
        let original = engine.source_bytes(&source.id).unwrap();
        let run = engine.list_occurrence_text_runs(&source.id, 0).unwrap().runs.remove(0);
        assert_eq!(run.supported, mode != 2, "mode {mode}: {run:?}");
        if mode == 2 {
            assert!(run.reason.as_deref().unwrap().contains("ambiguous PDF font mappings"));
            assert!(engine.replace_text_occurrence(&source.id, &[0], 0, run.object_index, &run.text, "Edit", None).is_err());
        }
        assert_eq!(engine.source_bytes(&source.id).unwrap(), original);
        engine.close_document(&source.id).unwrap();
    }
}

#[test]
fn renderer_identity_allows_explicit_substitution_with_a_different_cid_parent_name() {
    let _guard = TEST_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let temp = tempfile::tempdir().unwrap(); let path = temp.path().join("substitute-parent.pdf");
    shared_program_fixture(&path, true, false, false);
    let engine = engine(); let source = engine.open_document(&path).unwrap();
    let original = engine.source_bytes(&source.id).unwrap();
    let before = engine.list_occurrence_text_runs(&source.id, 0).unwrap().runs;
    let font_bytes = fs::read(PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../tests/fixtures/corpus/fonts/DejaVuSerif.ttf")).unwrap();
    let font = engine.fonts().register(font_bytes).unwrap();
    let edited = engine.replace_text_occurrence(&source.id, &[0], 0, before[0].object_index, &before[0].text, "Cafè edit", Some(&font.id)).unwrap();
    engine.fonts().remove(&font.id).unwrap();
    let saved = temp.path().join("substituted.pdf");
    engine.export_pdf(request(&edited.document), &saved).unwrap();
    let reopened = engine.open_document(&saved).unwrap();
    let after = engine.list_occurrence_text_runs(&reopened.id, 0).unwrap().runs;
    assert_eq!(after[0].text, "Cafè edit");
    assert!(after[0].supported, "{:?}", after[0].reason);
    assert_eq!(after[1].bounds, before[1].bounds);
    assert_eq!(after[1].text, before[1].text);
    assert_eq!(after[2].bounds, before[2].bounds);
    assert_eq!(after[2].text, before[2].text);
    assert_eq!(engine.source_bytes(&source.id).unwrap(), original);
    for id in [&reopened.id, &edited.document.id, &source.id] { engine.close_document(id).unwrap(); }
}

#[test]
fn subset_without_space_mapping_edits_real_text_despite_generated_separator() {
    let _guard = TEST_LOCK.lock().unwrap_or_else(|error| error.into_inner());
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("subset-no-space.pdf");
    subset_separator_fixture(&path, 0);
    let engine = engine();
    let source = engine.open_document(&path).unwrap();
    let original = engine.source_bytes(&source.id).unwrap();
    let run = engine.list_occurrence_text_runs(&source.id, 0).unwrap().runs.remove(0);
    assert_eq!(run.text, "Old ");
    assert_eq!(run.source_text.as_deref(), Some("Old"));
    assert!(run.supported, "Verified source text must be eligible: {:?}", run.reason);
    let legacy = engine.replace_text(&source.id, 0, run.object_index, &run.text, "Edit").unwrap();
    let complete = engine.replace_text_occurrence(&source.id, &[0], 0, run.object_index, &run.text, "Edit", None).unwrap();
    for id in [&legacy.id, &complete.document.id] {
        let after = engine.list_occurrence_text_runs(id, 0).unwrap().runs;
        assert!(after[0].supported, "{:?}", after[0].reason);
        assert_eq!(after[0].source_text.as_deref().unwrap_or(&after[0].text), "Edit");
        assert_eq!(after[0].font_name, run.font_name);
        assert_eq!(after[1].text, "Neighbor");
        engine.close_document(id).unwrap();
    }
    let missing = engine.replace_text(&source.id, 0, run.object_index, &run.text, "Edit ").unwrap_err().to_string();
    assert!(missing.contains("U+0020"), "{missing}");
    assert_eq!(engine.source_bytes(&source.id).unwrap(), original);
    engine.close_document(&source.id).unwrap();
}

#[test]
fn subset_source_eligibility_preserves_saved_rotations_font_and_reediting() {
    let _guard = TEST_LOCK.lock().unwrap_or_else(|error| error.into_inner());
    let temp = tempfile::tempdir().unwrap();
    let engine = engine();
    for rotation in [0,90,180,270] {
        let path = temp.path().join(format!("source-{rotation}.pdf"));
        subset_separator_fixture(&path, rotation);
        let original_file = fs::read(&path).unwrap();
        let source = engine.open_document(&path).unwrap();
        let original = engine.source_bytes(&source.id).unwrap();
        let before = engine.list_occurrence_text_runs(&source.id, 0).unwrap().runs;
        let run = &before[0];assert!(run.supported && run.can_substitute);
        let legacy = engine.replace_text(&source.id,0,run.object_index,&run.text,"Edit").unwrap();
        let complete = engine.replace_text_occurrence(&source.id,&[0],0,run.object_index,&run.text,"Edit",None).unwrap();
        for (route,edited) in [("legacy",legacy),("complete",complete.document)] {
            let output = temp.path().join(format!("saved-{rotation}-{route}.pdf"));
            engine.export_pdf(request(&edited), &output).unwrap();
            assert_eq!(font_programs(&fs::read(&output).unwrap()),font_programs(&original_file));
            let reopened = engine.open_document(&output).unwrap();
            let after = engine.list_occurrence_text_runs(&reopened.id,0).unwrap().runs;
            assert!(after[0].supported);assert_eq!(after[0].source_text.as_deref().unwrap_or(&after[0].text),"Edit");
            assert_eq!(after[1].text,before[1].text);assert_eq!(after[1].bounds,before[1].bounds);
            let restored = engine.replace_text_occurrence(&reopened.id,&[0],0,after[0].object_index,&after[0].text,"Old",None).unwrap();
            let restored_path=temp.path().join(format!("restored-{rotation}-{route}.pdf"));
            engine.export_pdf(request(&restored.document), &restored_path).unwrap();
            if let Some(root)=std::env::var_os("FOLIO_SUBSET_ARTIFACTS") {
                let root=PathBuf::from(root);fs::create_dir_all(&root).unwrap();
                for p in [&path,&output,&restored_path] { fs::copy(p,root.join(p.file_name().unwrap())).unwrap(); }
            }
            for id in [&edited.id,&reopened.id,&restored.document.id] {engine.close_document(id).unwrap();}
        }
        assert_eq!(engine.source_bytes(&source.id).unwrap(), original);
        assert_eq!(fs::read(&path).unwrap(),original_file);
        engine.close_document(&source.id).unwrap();
    }
}

#[test]
fn subset_source_eligibility_allows_explicit_substitution_for_real_missing_space() {
    let _guard = TEST_LOCK.lock().unwrap_or_else(|error| error.into_inner());
    let temp=tempfile::tempdir().unwrap();let engine=engine();
    let font_bytes=fs::read(PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../tests/fixtures/corpus/fonts/DejaVuSerif.ttf")).unwrap();
    let font=engine.fonts().register(font_bytes.clone()).unwrap();
    for rotation in [0,90,180,270] {
        let path=temp.path().join(format!("source-{rotation}.pdf"));subset_separator_fixture(&path,rotation);
        let source=engine.open_document(&path).unwrap();let original=engine.source_bytes(&source.id).unwrap();
        let run=engine.list_occurrence_text_runs(&source.id,0).unwrap().runs.remove(0);
        let legacy=engine.replace_text_with_font(&source.id,0,run.object_index,&run.text,"Edit ",Some(&font.id)).unwrap();
        let complete=engine.replace_text_occurrence(&source.id,&[0],0,run.object_index,&run.text,"Edit ",Some(&font.id)).unwrap();
        for (route,edited) in [("legacy",legacy),("complete",complete.document)] {
            let output=temp.path().join(format!("substituted-{rotation}-{route}.pdf"));
            engine.export_pdf(request(&edited),&output).unwrap();
            assert!(font_programs(&fs::read(&output).unwrap()).contains(&font_bytes));
            let reopened=engine.open_document(&output).unwrap();
            let after=engine.list_occurrence_text_runs(&reopened.id,0).unwrap().runs;
            assert!(after[0].supported);assert_eq!(after[0].source_text.as_deref().unwrap_or(&after[0].text),"Edit ");
            assert_eq!(after[1].source_text.as_deref().unwrap_or(&after[1].text),"Neighbor");
            if let Some(root)=std::env::var_os("FOLIO_SUBSET_ARTIFACTS") {
                let root=PathBuf::from(root);fs::create_dir_all(&root).unwrap();
                fs::copy(&output,root.join(output.file_name().unwrap())).unwrap();
            }
            engine.close_document(&reopened.id).unwrap();engine.close_document(&edited.id).unwrap();
        }
        assert_eq!(engine.source_bytes(&source.id).unwrap(),original);engine.close_document(&source.id).unwrap();
    }
}

#[test]
fn subset_paragraph_inspection_uses_source_characters_not_generated_space() {
    let _guard = TEST_LOCK.lock().unwrap_or_else(|error| error.into_inner());
    let temp=tempfile::tempdir().unwrap();let path=temp.path().join("paragraph-subset.pdf");
    subset_separator_fixture(&path,0);let engine=engine();let source=engine.open_document(&path).unwrap();
    let original=engine.source_bytes(&source.id).unwrap();
    let selection=engine.inspect_text_paragraph(&source.id,0,&[0]).unwrap();
    assert_eq!(selection.text,"Old");
    let styled=engine.inspect_styled_paragraph(&source.id,0,&[0]).unwrap();
    assert_eq!(styled.text,"Old");
    assert_eq!(engine.source_bytes(&source.id).unwrap(),original);
    engine.close_document(&source.id).unwrap();
}

#[test]
fn subset_styled_paragraph_publication_uses_verified_output_operands() {
    let _guard = TEST_LOCK.lock().unwrap_or_else(|error| error.into_inner());
    let temp=tempfile::tempdir().unwrap();let path=temp.path().join("paragraph-subset.pdf");
    subset_separator_fixture(&path,0);let engine=engine();let source=engine.open_document(&path).unwrap();
    let selection=engine.inspect_styled_paragraph(&source.id,0,&[0]).unwrap();
    let mut draft=folio_engine::StyledParagraphLayoutRequest {
        baseline_anchor:None,object_indices:selection.object_indices,expected_text:selection.text,runs:selection.runs,
        style_changes:vec![],bounds:selection.bounds,alignment:folio_engine::ParagraphAlignment::Left,line_spacing:1.2,
    };
    draft.runs[0].text="Edit".into();
    draft.bounds=engine.fit_styled_paragraph(&source.id,0,&draft).unwrap();
    let mut missing=draft.clone();missing.runs[0].text="Edit Old".into();
    assert!(engine.preview_styled_paragraph(&source.id,0,&missing).unwrap_err().to_string().contains("U+0020"));
    assert!(engine.preview_text_paragraph(&source.id,0,&[0],"Old","Edit Old",&draft.bounds).unwrap_err().to_string().contains("U+0020"));
    let edited=engine.preview_styled_paragraph(&source.id,0,&draft).unwrap();
    let after=engine.list_text_runs(&edited.id,0).unwrap().runs;
    let run=after.iter().find(|run|run.text.trim()=="Edit").unwrap();
    assert_eq!(engine.inspect_styled_paragraph(&edited.id,0,&[run.object_index]).unwrap().text,"Edit");
    engine.close_document(&edited.id).unwrap();engine.close_document(&source.id).unwrap();
}

#[test]
fn direct_embedded_cid_font_supports_single_run_discovery_and_saved_edits() {
    let _guard = TEST_LOCK.lock().unwrap_or_else(|error| error.into_inner());
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("direct-single.pdf");
    direct_cid_fixture(&path);
    let original = fs::read(&path).unwrap();
    let engine = engine();
    let opened = engine.open_document(&path).unwrap();
    let runs = engine.list_occurrence_text_runs(&opened.id, 0).unwrap().runs;
    assert!(runs[0].supported, "{:?}", runs[0].reason);
    let edited = engine.replace_text_occurrence(&opened.id, &[0], 0, runs[0].object_index, &runs[0].text, "Edit", None).unwrap();
    let output = temp.path().join("direct-single-saved.pdf");
    engine.export_pdf(request(&edited.document), &output).unwrap();
    let saved = fs::read(&output).unwrap();
    let pdf = Document::load_mem(&saved).unwrap();
    let resources = pdf.get_page_resources(pdf.get_pages()[&1]).unwrap().0.unwrap();
    let fonts = pdf.dereference(resources.get(b"Font").unwrap()).unwrap().1.as_dict().unwrap();
    assert!(matches!(fonts.get(b"F1").unwrap(), Object::Dictionary(_)));
    assert_eq!(font_programs(&saved), font_programs(&original));
    let reopened = engine.open_document(&output).unwrap();
    let changed = engine.list_occurrence_text_runs(&reopened.id, 0).unwrap().runs;
    assert_eq!(changed[0].text.trim(), "Edit");
    assert!(changed[0].supported && changed[0].is_embedded);
    assert_eq!(changed[0].font_name, runs[0].font_name);
    assert_eq!(changed[1].bounds, runs[1].bounds);
    let repeated = engine.replace_text_occurrence(&reopened.id, &[0], 0, changed[0].object_index, &changed[0].text, "Old", None).unwrap();
    assert_eq!(engine.render_page(&opened.id, 0, 800).unwrap(), engine.render_page(&repeated.document.id, 0, 800).unwrap());
    assert!(engine.replace_text_occurrence(&reopened.id, &[0], 0, changed[0].object_index, &changed[0].text, "Ω", None).is_err());
    assert_eq!(fs::read(&path).unwrap(), original);
    for id in [&opened.id, &edited.document.id, &reopened.id, &repeated.document.id] {
        engine.close_document(id).unwrap();
    }
}

fn direct_cid_fixture(path: &Path) -> Document {
    cid_fixture(path, 0);
    let mut pdf = Document::load(path).unwrap();
    let page = pdf.get_pages()[&1];
    let font = pdf.get_dictionary(page).unwrap().get(b"Resources").unwrap().as_dict().unwrap()
        .get(b"Font").unwrap().as_dict().unwrap().get(b"F1").unwrap().as_reference().unwrap();
    let dictionary = pdf.objects.remove(&font).unwrap();
    pdf.get_dictionary_mut(page).unwrap().get_mut(b"Resources").unwrap().as_dict_mut().unwrap()
        .get_mut(b"Font").unwrap().as_dict_mut().unwrap().set("F1", dictionary);
    pdf.save(path).unwrap();
    pdf
}

#[test]
fn direct_embedded_cid_font_survives_paragraph_publication_and_replay() {
    use folio_engine::{ParagraphAlignment, StyledParagraphLayoutRequest};

    let _guard = TEST_LOCK.lock().unwrap_or_else(|error| error.into_inner());
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("direct-cid.pdf");
    let mut pdf = direct_cid_fixture(&path);
    let page = pdf.get_pages()[&1];
    let original = fs::read(&path).unwrap();
    let engine = engine();
    let source = engine.open_document(&path).unwrap();
    let selected = engine.inspect_occurrence_styled_paragraph(&source.id, 0, &[0]).unwrap();
    assert_eq!(selected.text, "Old");
    let mut draft = StyledParagraphLayoutRequest {
        baseline_anchor: selected.baseline_anchor,
        object_indices: selected.object_indices,
        expected_text: selected.text,
        runs: selected.runs,
        style_changes: vec![],
        bounds: selected.bounds,
        alignment: ParagraphAlignment::Left,
        line_spacing: 1.2,
    };
    draft.runs[0].text = "Edit café".into();
    draft.bounds = engine.fit_occurrence_styled_paragraph(&source.id, 0, &draft).unwrap();
    let edited = engine.preview_styled_paragraph_occurrence(&source.id, &[0], 0, &draft).unwrap();
    let saved_path = temp.path().join("direct-cid-saved.pdf");
    engine.export_pdf(request(&edited.document), &saved_path).unwrap();
    let saved = fs::read(&saved_path).unwrap();
    let published = Document::load_mem(&saved).unwrap();
    let resources = published.get_page_resources(published.get_pages()[&1]).unwrap().0.unwrap();
    let fonts = published.dereference(resources.get(b"Font").unwrap()).unwrap().1.as_dict().unwrap();
    assert!(matches!(fonts.get(b"F1").unwrap(), Object::Dictionary(_)));
    assert_eq!(font_programs(&saved), font_programs(&original));

    let reopened = engine.open_document(&saved_path).unwrap();
    let runs = engine.list_occurrence_text_runs(&reopened.id, 0).unwrap().runs;
    let edited_run = runs.iter().find(|run| run.text.trim() == "Edit café").unwrap();
    assert!(edited_run.is_embedded);
    let restored = engine.suggest_occurrence_styled_paragraph(&reopened.id, 0, edited_run.object_index, &edited_run.text).unwrap();
    assert_eq!(restored.runs, draft.runs);
    assert_eq!(restored.bounds, draft.bounds);
    assert!(runs.iter().any(|run| run.text.trim() == "Neighbor"));
    assert_eq!(fs::read(&path).unwrap(), original);
    if let Some(root) = std::env::var_os("FOLIO_SUBSET_PARAGRAPH_ARTIFACTS") {
        let root = PathBuf::from(root);
        fs::create_dir_all(&root).unwrap();
        for file in [&path, &saved_path] {
            fs::copy(file, root.join(file.file_name().unwrap())).unwrap();
        }
    }
    for id in [&source.id, &edited.document.id, &reopened.id] {
        engine.close_document(id).unwrap();
    }

    // Keep a verified resource with the same program alongside the malformed
    // one. A digest/name match alone must not admit the selected dictionary.
    let direct = pdf.get_dictionary(page).unwrap().get(b"Resources").unwrap().as_dict().unwrap()
        .get(b"Font").unwrap().as_dict().unwrap().get(b"F1").unwrap().clone();
    let verified_alias = pdf.add_object(direct);
    let invalid_map = pdf.add_object(Stream::new(dictionary! {}, b"invalid CMap".to_vec()));
    let fonts = pdf.get_dictionary_mut(page).unwrap().get_mut(b"Resources").unwrap().as_dict_mut().unwrap()
        .get_mut(b"Font").unwrap().as_dict_mut().unwrap();
    fonts.get_mut(b"F1").unwrap().as_dict_mut().unwrap().set("ToUnicode", invalid_map);
    fonts.set("VerifiedAlias", verified_alias);
    let bad_path = temp.path().join("direct-cid-unverified.pdf");
    pdf.save(&bad_path).unwrap();
    let bad = engine.open_document(&bad_path).unwrap();
    let runs = engine.list_occurrence_text_runs(&bad.id, 0).unwrap().runs;
    let run = runs.iter().find(|run| run.is_embedded).unwrap();
    assert!(!run.supported, "{run:?}");
    assert!(engine.replace_text_occurrence(&bad.id, &[0], 0, run.object_index, &run.text, "Edit", None).is_err());
    assert!(engine.inspect_occurrence_styled_paragraph(&bad.id, 0, &[0]).is_err());
    engine.close_document(&bad.id).unwrap();
}

#[test]
fn subset_paragraph_modes_preserve_fonts_neighbors_and_saved_replay_in_rotations() {
    use folio_engine::{AnnotationRect,ParagraphAlignment,StyledParagraphLayoutRequest,StyledParagraphRun};
    let _guard = TEST_LOCK.lock().unwrap_or_else(|error| error.into_inner());
    let temp=tempfile::tempdir().unwrap();let engine=engine();
    for rotation in [0,90,180,270] { for styled in [false,true] {
        let mode=if styled {"styled"} else {"uniform"};
        let path=temp.path().join(format!("source-{rotation}-{mode}.pdf"));subset_separator_fixture(&path,rotation);
        let source=engine.open_document(&path).unwrap();let original=engine.source_bytes(&source.id).unwrap();
        let before=engine.list_text_runs(&source.id,0).unwrap().runs;
        assert_eq!(engine.suggest_text_paragraph(&source.id,0,0,&before[0].text).unwrap().text,"Old");
        assert_eq!(engine.suggest_styled_paragraph(&source.id,0,0,&before[0].text).unwrap().text,"Old");
        let (x,y,width,height)=match rotation {0=>(30.,80.,100.,60.),90=>(260.,30.,60.,100.),180=>(170.,260.,100.,60.),270=>(80.,170.,60.,100.),_=>unreachable!()};
        let area=AnnotationRect{x,y,width,height};
        let edited=if styled {
            let draft=StyledParagraphLayoutRequest{baseline_anchor:None,object_indices:vec![0],expected_text:"Old".into(),runs:vec![StyledParagraphRun{text:"Edit".into(),style_id:0}],style_changes:vec![],bounds:area.clone(),alignment:ParagraphAlignment::Left,line_spacing:1.2};
            engine.preview_styled_paragraph(&source.id,0,&draft).unwrap()
        } else {engine.preview_text_paragraph(&source.id,0,&[0],"Old","Edit",&area).unwrap()};
        let saved=temp.path().join(format!("saved-{rotation}-{mode}.pdf"));engine.export_pdf(request(&edited),&saved).unwrap();
        let reopened=engine.open_document(&saved).unwrap();let after=engine.list_text_runs(&reopened.id,0).unwrap().runs;
        assert_eq!(font_programs(&fs::read(&saved).unwrap()),font_programs(&original));
        let neighbor=after.iter().find(|run|run.text.trim()=="Neighbor").unwrap();assert_eq!(neighbor.bounds,before[1].bounds);assert_eq!(neighbor.font_name,before[1].font_name);
        let run=after.iter().find(|run|run.text.trim()=="Edit").unwrap();assert_eq!(run.font_name,before[0].font_name);
        let replay=if styled {
            let s=engine.suggest_styled_paragraph(&reopened.id,0,run.object_index,&run.text).unwrap();assert_eq!(s.text,"Edit");assert_eq!(s.bounds,area);
            let draft=StyledParagraphLayoutRequest{baseline_anchor:None,object_indices:s.object_indices,expected_text:s.text,runs:s.runs,style_changes:vec![],bounds:s.bounds,alignment:s.alignment.unwrap(),line_spacing:s.line_spacing.unwrap()};
            engine.preview_styled_paragraph(&reopened.id,0,&draft).unwrap()
        } else {
            let s=engine.suggest_text_paragraph(&reopened.id,0,run.object_index,&run.text).unwrap();assert_eq!(s.text,"Edit");assert_eq!(s.bounds,area);
            engine.preview_text_paragraph(&reopened.id,0,&s.object_indices,&s.text,&s.text,&s.bounds).unwrap()
        };
        assert!(engine.render_page(&reopened.id,0,800).unwrap()==engine.render_page(&replay.id,0,800).unwrap(),"Replay pixels: {rotation} {mode}");
        let repeated=temp.path().join(format!("repeated-{rotation}-{mode}.pdf"));engine.export_pdf(request(&replay),&repeated).unwrap();
        if let Some(root)=std::env::var_os("FOLIO_SUBSET_PARAGRAPH_ARTIFACTS") {let root=PathBuf::from(root);fs::create_dir_all(&root).unwrap();for file in [&path,&saved,&repeated] {fs::copy(file,root.join(file.file_name().unwrap())).unwrap();}}
        assert_eq!(engine.source_bytes(&source.id).unwrap(),original);assert_eq!(fs::read(&path).unwrap(),original.as_ref());
        for id in [&source.id,&edited.id,&reopened.id,&replay.id] {engine.close_document(id).unwrap();}
    }}
}

#[test]
fn subset_source_eligibility_retains_appearance_and_missing_code_refusals() {
    let _guard = TEST_LOCK.lock().unwrap_or_else(|error| error.into_inner());
    let temp = tempfile::tempdir().unwrap();let engine=engine();
    for case in ["stroke","transparent","singular","actual-space","unverified-font"] {
        let path=temp.path().join(format!("{case}.pdf"));subset_separator_fixture(&path,0);
        let mut pdf=Document::load(&path).unwrap();let page=*pdf.get_pages().values().next().unwrap();
        let mut content=String::from_utf8(pdf.get_page_content(page)).unwrap();
        match case {
            "stroke"=>content=content.replacen("BT /F1","BT 2 Tr /F1",1),
            "transparent"=>{
                content=content.replacen("BT /F1","/Fade gs BT /F1",1);
                pdf.get_dictionary_mut(page).unwrap().get_mut(b"Resources").unwrap().as_dict_mut().unwrap()
                    .set("ExtGState",dictionary!{"Fade"=>dictionary!{"ca"=>0.5,"CA"=>0.5}});
            },
            "singular"=>content=content.replacen("1 0 0 1 30 300 Tm","0 0 0 1 30 300 Tm",1),
            "actual-space"=>content=content.replacen("004F006C0064","004F0020006C0064",1),
            "unverified-font"=>{
                let id=pdf.get_dictionary(page).unwrap().get(b"Resources").unwrap().as_dict().unwrap()
                    .get(b"Font").unwrap().as_dict().unwrap().get(b"F1").unwrap().as_reference().unwrap();
                pdf.get_dictionary_mut(id).unwrap().remove(b"ToUnicode");
            },
            _=>unreachable!(),
        }
        let stream=pdf.add_object(Stream::new(dictionary!{},content.into_bytes()));
        pdf.get_dictionary_mut(page).unwrap().set("Contents",stream);pdf.save(&path).unwrap();
        let source=engine.open_document(&path).unwrap();let original=engine.source_bytes(&source.id).unwrap();
        let run=engine.list_occurrence_text_runs(&source.id,0).unwrap().runs.remove(0);
        assert!(!run.supported,"{case}: {run:?}");
        assert!(engine.replace_text_occurrence(&source.id,&[0],0,run.object_index,&run.text,"Edit",None).is_err(),"{case}");
        assert!(engine.inspect_text_paragraph(&source.id,0,&[run.object_index]).is_err(),"uniform {case}");
        assert!(engine.inspect_styled_paragraph(&source.id,0,&[run.object_index]).is_err(),"styled {case}");
        assert_eq!(engine.source_bytes(&source.id).unwrap(),original);
        engine.close_document(&source.id).unwrap();
    }
}

#[test]
fn generated_separator_with_verified_cid_font_preserves_real_operand_text() {
    let _guard = TEST_LOCK.lock().unwrap_or_else(|error| error.into_inner());
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("cid-separator.pdf");
    cid_fixture(&path, 0);
    let mut pdf = Document::load(&path).unwrap();
    let page = *pdf.get_pages().values().next().unwrap();
    let content = String::from_utf8(pdf.get_page_content(page)).unwrap()
        .replace("30 240 Tm", "150 300 Tm");
    let stream = pdf.add_object(Stream::new(dictionary!{}, content.into_bytes()));
    pdf.get_dictionary_mut(page).unwrap().set("Contents", stream);
    pdf.save(&path).unwrap();
    let engine = engine();
    let source = engine.open_document(&path).unwrap();
    let original = engine.source_bytes(&source.id).unwrap();
    let run = engine.list_occurrence_text_runs(&source.id, 0).unwrap().runs.remove(0);
    assert_eq!(run.text, "Old ");
    assert_eq!(run.source_text.as_deref(), Some("Old"));
    assert!(run.supported, "{:?}", run.reason);
    let edited = engine.replace_text_occurrence(&source.id, &[0], 0, run.object_index, &run.text, "Edit", None).unwrap();
    let after = engine.list_occurrence_text_runs(&edited.document.id, 0).unwrap().runs;
    assert_eq!(after[0].source_text.as_deref().unwrap_or(&after[0].text), "Edit");
    assert_eq!(after[0].font_name, run.font_name);
    assert_eq!(after[1].text, "Neighbor");
    assert_eq!(engine.source_bytes(&source.id).unwrap(), original);
    engine.close_document(&edited.document.id).unwrap();
    engine.close_document(&source.id).unwrap();
}

#[test]
fn oversized_embedded_operand_does_not_hide_or_block_a_valid_neighbor() {
    let _guard = TEST_LOCK.lock().unwrap_or_else(|error| error.into_inner());
    let temp = tempfile::tempdir().unwrap();
    let engine = engine();
    for positioned in [false, true] {
        let path = temp.path().join(format!("oversized-{positioned}.pdf"));
        cid_fixture(&path, 0);
        let mut pdf = Document::load(&path).unwrap();
        let page = *pdf.get_pages().values().next().unwrap();
        let hex = "004F".repeat(5000);
        let show = if positioned { format!("[<{}> 0 <{}>] TJ", &hex[..10000], &hex[10000..]) } else { format!("<{hex}> Tj") };
        let content = format!("BT /F1 0.01 Tf 1 0 0 1 20 300 Tm {show} ET BT /F2 12 Tf 1 0 0 1 30 240 Tm (Neighbor) Tj ET");
        let stream = pdf.add_object(Stream::new(dictionary!{}, content.into_bytes()));
        pdf.get_dictionary_mut(page).unwrap().set("Contents", stream);
        pdf.save(&path).unwrap();
        let source = engine.open_document(&path).unwrap();
        let original = engine.source_bytes(&source.id).unwrap();
        let before = engine.list_occurrence_text_runs(&source.id, 0).unwrap().runs;
        assert_eq!(before.len(), 2);
        assert!(!before[0].supported);
        assert!(before[0].source_text.is_none());
        assert!(before[1].supported, "{:?}", before[1].reason);
        let edited = engine.replace_text_occurrence(&source.id, &[0], 0, before[1].object_index, &before[1].text, "safe", None).unwrap();
        let after = engine.list_occurrence_text_runs(&edited.document.id, 0).unwrap().runs;
        assert_eq!(after[0].text, before[0].text);
        assert_eq!(after[0].bounds, before[0].bounds);
        assert_eq!(after[1].text, "safe");
        assert_eq!(engine.source_bytes(&source.id).unwrap(), original);
        engine.close_document(&edited.document.id).unwrap();
        engine.close_document(&source.id).unwrap();
    }
}

#[test]
fn verified_cid_subset_reuses_original_font_through_edit_export_and_undo_sources() {
    let _guard = TEST_LOCK.lock().unwrap_or_else(|error| error.into_inner());
    let temp = tempfile::tempdir().unwrap();
    let engine = engine();
    for rotation in [0, 90, 180, 270] {
        let path = temp.path().join(format!("cid-{rotation}.pdf"));
        cid_fixture(&path, rotation);
        let original = fs::read(&path).unwrap();
        let source = engine.open_document(&path).unwrap();
        let runs = engine.list_text_runs(&source.id, 0).unwrap();
        assert!(runs.runs[0].supported, "{:?}", runs.runs[0].reason);
        let edited = engine
            .replace_text(&source.id, 0, 0, "Old", "Edit café")
            .unwrap();
        let after = engine.list_text_runs(&edited.id, 0).unwrap();
        assert_eq!(after.runs[0].text, "Edit café");
        assert_eq!(after.runs[0].font_name, runs.runs[0].font_name);
        assert_eq!(after.runs[0].font_size, 16.0);
        assert_eq!(after.runs[1].text, "Neighbor");
        let output = temp.path().join(format!("edited-{rotation}.pdf"));
        engine.export_pdf(request(&edited), &output).unwrap();
        let reopened = engine.open_document(&output).unwrap();
        assert!(engine
            .extract_text(&reopened.id, 0)
            .unwrap()
            .contains("Edit café"));
        assert_eq!(fs::read(&path).unwrap(), original);
        assert!(engine.extract_text(&source.id, 0).unwrap().contains("Old"));
        assert!(engine
            .extract_text(&edited.id, 0)
            .unwrap()
            .contains("Edit café"));
        for id in [source.id, edited.id, reopened.id] {
            engine.close_document(&id).unwrap();
        }
    }
}

#[test]
fn real_reportlab_simple_subset_preserves_accented_text_and_missing_subset_glyph_is_precise() {
    let _guard = TEST_LOCK.lock().unwrap_or_else(|error| error.into_inner());
    let engine = engine();
    let source = engine
        .open_document(fixture_path("reportlab-subset.pdf"))
        .unwrap();
    let runs = engine.list_text_runs(&source.id, 0).unwrap();
    assert!(runs.runs[0].supported, "{:?}", runs.runs[0].reason);
    let edited = engine
        .replace_text(&source.id, 0, 0, "Café old", "Café edit")
        .unwrap();
    assert!(engine
        .extract_text(&edited.id, 0)
        .unwrap()
        .contains("Café edit"));
    let error = engine
        .replace_text(&source.id, 0, 0, "Café old", "Cafè old")
        .unwrap_err()
        .to_string();
    assert!(
        error.contains("U+00E8") && error.contains("substitute"),
        "{error}"
    );
    for id in [source.id, edited.id] {
        engine.close_document(&id).unwrap();
    }
}

#[test]
fn explicit_substitute_preserves_style_order_and_embeds_independent_source_bytes() {
    let _guard = TEST_LOCK.lock().unwrap_or_else(|error| error.into_inner());
    let engine = engine();
    let source = engine
        .open_document(fixture_path("reportlab-subset.pdf"))
        .unwrap();
    let original = engine.source_bytes(&source.id).unwrap();
    let before = engine.list_text_runs(&source.id, 0).unwrap();
    let font_bytes = fs::read(
        PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            .join("../tests/fixtures/corpus/fonts/DejaVuSerif.ttf"),
    )
    .unwrap();
    let font = engine.fonts().register(font_bytes.clone()).unwrap();
    let edited = engine
        .replace_text_with_font(&source.id, 0, 0, "Café old", "Cafè edit", Some(&font.id))
        .unwrap();
    engine.fonts().remove(&font.id).unwrap();
    let after = engine.list_text_runs(&edited.id, 0).unwrap();
    assert_eq!(after.runs[0].text, "Cafè edit");
    assert_eq!(after.runs[0].font_size, before.runs[0].font_size);
    assert!(
        after.runs[0].is_embedded && after.runs[0].supported,
        "{:?}",
        after.runs[0].reason
    );
    assert_eq!(after.runs[1].text, before.runs[1].text);
    assert_eq!(after.runs[1].bounds, before.runs[1].bounds);
    let bytes = engine.source_bytes(&edited.id).unwrap();
    let pdf = Document::load_mem(&bytes).unwrap();
    assert!(pdf
        .objects
        .values()
        .filter_map(|value| value.as_dict().ok())
        .filter_map(|dict| dict.get(b"FontFile2").ok())
        .any(|value| {
            let stream = pdf.dereference(value).unwrap().1.as_stream().unwrap();
            let data = if stream.dict.has(b"Filter") {
                stream
                    .decompressed_content_with_limit(16 * 1024 * 1024)
                    .unwrap()
            } else {
                stream.content.clone()
            };
            data == font_bytes
        }));
    let next = engine
        .replace_text(&edited.id, 0, 0, "Cafè edit", "Cafè safe")
        .unwrap();
    assert!(engine
        .extract_text(&next.id, 0)
        .unwrap()
        .contains("Cafè safe"));
    assert_eq!(engine.source_bytes(&source.id).unwrap(), original);
    assert!(engine
        .extract_text(&source.id, 0)
        .unwrap()
        .contains("Café old"));
    assert!(engine
        .extract_text(&edited.id, 0)
        .unwrap()
        .contains("Cafè edit"));
    let temp = tempfile::tempdir().unwrap();
    let output = temp.path().join("substituted.pdf");
    engine.export_pdf(request(&edited), &output).unwrap();
    let reopened = engine.open_document(&output).unwrap();
    assert!(engine
        .extract_text(&reopened.id, 0)
        .unwrap()
        .contains("Cafè edit"));
    for id in [source.id, edited.id, next.id, reopened.id] {
        engine.close_document(&id).unwrap();
    }
}

#[test]
fn unverifiable_embedded_mappings_are_refused_without_source_mutation() {
    let _guard = TEST_LOCK.lock().unwrap_or_else(|error| error.into_inner());
    let temp = tempfile::tempdir().unwrap();
    let engine = engine();
    for kind in [
        "missing-unicode",
        "duplicate-unicode",
        "ligature",
        "wrong-glyph",
        "wrong-width",
        "huge-range",
        "odd-glyph-map",
        "overlapping-codespaces",
    ] {
        let path = temp.path().join(format!("{kind}.pdf"));
        cid_fixture(&path, 0);
        let mut pdf = Document::load(&path).unwrap();
        let font = *pdf
            .objects
            .iter()
            .find(|(_, value)| {
                value.as_dict().is_ok_and(|dict| {
                    dict.get(b"Subtype").and_then(Object::as_name).ok() == Some(b"Type0")
                })
            })
            .unwrap()
            .0;
        let unicode = pdf
            .get_dictionary(font)
            .unwrap()
            .get(b"ToUnicode")
            .unwrap()
            .as_reference()
            .unwrap();
        match kind {
            "missing-unicode" => {
                pdf.get_dictionary_mut(font).unwrap().remove(b"ToUnicode");
            }
            "duplicate-unicode" | "ligature" | "huge-range" | "overlapping-codespaces" => {
                let stream = pdf
                    .get_object_mut(unicode)
                    .unwrap()
                    .as_stream_mut()
                    .unwrap();
                let mut content = String::from_utf8(stream.content.clone()).unwrap();
                content = match kind {
                    "duplicate-unicode" => content.replace("<006C> <006C>", "<006C> <004F>"),
                    "ligature" => content.replace("<006C> <006C>", "<006C> <00660069>"),
                    "overlapping-codespaces" => content.replace(
                        "1 begincodespacerange <0000> <FFFF>",
                        "2 begincodespacerange <0000> <FFFF> <0000> <FFFF>",
                    ),
                    _ => content
                        .replace("beginbfchar", "beginbfrange")
                        .replace("<0020> <0020>", "<00000000> <FFFFFFFF> <0000>"),
                };
                stream.set_content(content.into_bytes());
            }
            "wrong-width" => {
                let child = pdf
                    .objects
                    .values_mut()
                    .filter_map(|value| value.as_dict_mut().ok())
                    .find(|dict| {
                        dict.get(b"Subtype").and_then(Object::as_name).ok() == Some(b"CIDFontType2")
                    })
                    .unwrap();
                child.get_mut(b"W").unwrap().as_array_mut().unwrap()[1] =
                    Object::Array(vec![9000.into()]);
            }
            "wrong-glyph" | "odd-glyph-map" => {
                let map = pdf
                    .objects
                    .values()
                    .filter_map(|value| value.as_dict().ok())
                    .find_map(|dict| dict.get(b"CIDToGIDMap").ok())
                    .unwrap()
                    .as_reference()
                    .unwrap();
                let stream = pdf.get_object_mut(map).unwrap().as_stream_mut().unwrap();
                if kind == "odd-glyph-map" {
                    stream.content.pop();
                } else {
                    stream.content[0x4f * 2..0x4f * 2 + 2].copy_from_slice(&1u16.to_be_bytes());
                }
                stream.dict.set("Length", stream.content.len() as i64);
            }
            _ => unreachable!(),
        }
        pdf.save(&path).unwrap();
        let source = engine.open_document(&path).unwrap();
        let bytes = engine.source_bytes(&source.id).unwrap();
        let runs = engine.list_text_runs(&source.id, 0).unwrap();
        assert!(!runs.runs[0].supported, "{kind}: {:?}", runs.runs[0]);
        assert!(!runs.runs[0].can_substitute, "{kind}");
        assert!(
            engine
                .replace_text(&source.id, 0, 0, &runs.runs[0].text, "Edit")
                .is_err(),
            "{kind}"
        );
        assert_eq!(engine.source_bytes(&source.id).unwrap(), bytes, "{kind}");
        engine.close_document(&source.id).unwrap();
    }
}

#[test]
fn substitution_preserves_rotation_pixels_and_rejects_invalid_font_references_and_overflow() {
    let _guard = TEST_LOCK.lock().unwrap_or_else(|error| error.into_inner());
    let engine = engine();
    let temp = tempfile::tempdir().unwrap();
    let font = engine
        .fonts()
        .register(
            fs::read(
                PathBuf::from(env!("CARGO_MANIFEST_DIR"))
                    .join("../tests/fixtures/corpus/fonts/DejaVuSerif.ttf"),
            )
            .unwrap(),
        )
        .unwrap();
    for rotation in [0, 90, 180, 270] {
        let path = temp.path().join(format!("substitution-{rotation}.pdf"));
        cid_fixture(&path, rotation);
        let source = engine.open_document(&path).unwrap();
        let before_runs = engine.list_text_runs(&source.id, 0).unwrap();
        assert!(before_runs.runs[0].is_embedded && before_runs.runs[0].can_substitute);
        for (replacement, font_id) in [
            ("Edit", "missing-font"),
            ("Edit 漢", font.id.as_str()),
            (
                "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM",
                font.id.as_str(),
            ),
        ] {
            assert!(engine
                .replace_text_with_font(&source.id, 0, 0, "Old", replacement, Some(font_id))
                .is_err());
        }
        let changed = engine
            .replace_text_with_font(&source.id, 0, 0, "Old", "Cafè", Some(&font.id))
            .unwrap();
        let after_runs = engine.list_text_runs(&changed.id, 0).unwrap();
        let before = image::load_from_memory(&engine.render_page(&source.id, 0, 600).unwrap())
            .unwrap()
            .to_rgb8();
        let after = image::load_from_memory(&engine.render_page(&changed.id, 0, 600).unwrap())
            .unwrap()
            .to_rgb8();
        let a = &before_runs.runs[0].bounds;
        let b = &after_runs.runs[0].bounds;
        let bounds = [
            a.x.min(b.x),
            a.y.min(b.y),
            (a.x + a.width).max(b.x + b.width),
            (a.y + a.height).max(b.y + b.height),
        ];
        let scale = 600.0 / source.pages[0].width;
        let mut differences = 0;
        for (x, y, pixel) in before.enumerate_pixels() {
            if pixel != after.get_pixel(x, y) {
                differences += 1;
                assert!(
                    x as f32 >= bounds[0] * scale - 3.0
                        && x as f32 <= bounds[2] * scale + 3.0
                        && y as f32 >= bounds[1] * scale - 3.0
                        && y as f32 <= bounds[3] * scale + 3.0,
                    "pixel outside selected bounds {rotation}: {x},{y}"
                );
            }
        }
        assert!(differences > 20);
        engine.close_document(&source.id).unwrap();
        engine.close_document(&changed.id).unwrap();
    }
}

#[test]
fn winansi_unicode_subtables_must_agree_even_for_a_new_replacement_character() {
    let _guard = TEST_LOCK.lock().unwrap_or_else(|error| error.into_inner());
    let temp = tempfile::tempdir().unwrap();
    let engine = engine();
    for (kind, omit_unicode) in [
        ("subset", false),
        ("conflicting-cmap", false),
        ("missing-cmap", false),
        ("subset", true),
        ("conflicting-cmap", true),
        ("missing-cmap", true),
    ] {
        let conflicting = kind != "subset";
        let path = temp.path().join(format!("winansi-{kind}.pdf"));
        cid_fixture(&path, 0);
        let mut pdf = Document::load(&path).unwrap();
        let font = *pdf
            .objects
            .iter()
            .find(|(_, value)| {
                value.as_dict().is_ok_and(|dict| {
                    dict.get(b"Subtype").and_then(Object::as_name).ok() == Some(b"Type0")
                })
            })
            .unwrap()
            .0;
        let child = pdf
            .objects
            .values()
            .filter_map(|value| value.as_dict().ok())
            .find(|dict| {
                dict.get(b"Subtype").and_then(Object::as_name).ok() == Some(b"CIDFontType2")
            })
            .unwrap()
            .clone();
        let program = fs::read(fixture_path(&format!("DejaVuSerif-{kind}.ttf"))).unwrap();
        let face = ttf_parser::Face::parse(&program, 0).unwrap();
        let widths: Vec<Object> = (0..256)
            .map(|code| {
                face.glyph_index(char::from_u32(code).unwrap())
                    .and_then(|gid| face.glyph_hor_advance(gid))
                    .map(|width| Object::Real(width as f32 * 1000.0 / face.units_per_em() as f32))
                    .unwrap_or(0.into())
            })
            .collect();
        let chars: Vec<_> = (32..256)
            .filter(|code| face.glyph_index(char::from_u32(*code).unwrap()).is_some())
            .collect();
        let mut cmap = format!(
            "1 begincodespacerange <00> <FF> endcodespacerange {} beginbfchar\n",
            chars.len()
        );
        for code in chars {
            cmap.push_str(&format!("<{code:02X}> <{code:04X}>\n"));
        }
        cmap.push_str("endbfchar");
        let unicode = pdf.add_object(Stream::new(dictionary! {}, cmap.into_bytes()));
        let file = pdf
            .dereference(child.get(b"FontDescriptor").unwrap())
            .unwrap()
            .1
            .as_dict()
            .unwrap()
            .get(b"FontFile2")
            .unwrap()
            .as_reference()
            .unwrap();
        pdf.get_object_mut(file)
            .unwrap()
            .as_stream_mut()
            .unwrap()
            .set_content(program);
        pdf.objects.insert(font,dictionary!{"Type"=>"Font","Subtype"=>"TrueType","BaseFont"=>"ABCDEF+DejaVuSerif","Encoding"=>"WinAnsiEncoding","FontDescriptor"=>child.get(b"FontDescriptor").unwrap().clone(),"FirstChar"=>0,"LastChar"=>255,"Widths"=>widths,"ToUnicode"=>unicode}.into());
        if omit_unicode {
            pdf.get_dictionary_mut(font).unwrap().remove(b"ToUnicode");
        }
        let page = *pdf.get_pages().values().next().unwrap();
        let content = pdf
            .get_dictionary(page)
            .unwrap()
            .get(b"Contents")
            .unwrap()
            .as_reference()
            .unwrap();
        let stream = pdf
            .get_object_mut(content)
            .unwrap()
            .as_stream_mut()
            .unwrap();
        stream.set_content(
            String::from_utf8(stream.content.clone())
                .unwrap()
                .replace("<004F006C0064>", "(Old)")
                .into_bytes(),
        );
        pdf.save(&path).unwrap();
        let source = engine.open_document(&path).unwrap();
        let runs = engine.list_text_runs(&source.id, 0).unwrap();
        assert_eq!(
            runs.runs[0].supported, !conflicting,
            "{:?}",
            runs.runs[0].reason
        );
        if conflicting {
            assert!(runs.runs[0]
                .reason
                .as_ref()
                .unwrap()
                .contains("conflicting Unicode"));
            assert!(engine
                .replace_text(&source.id, 0, 0, "Old", "Edit")
                .is_err());
        } else {
            let edited = engine
                .replace_text(&source.id, 0, 0, "Old", "Edit")
                .unwrap();
            engine.close_document(&edited.id).unwrap();
        }
        engine.close_document(&source.id).unwrap();
    }
}

#[test]
fn standard_text_can_substitute_and_marked_content_retains_a_clear_refusal() {
    let _guard = TEST_LOCK.lock().unwrap_or_else(|error| error.into_inner());
    let temp = tempfile::tempdir().unwrap();
    let engine = engine();
    let font = engine
        .fonts()
        .register(
            fs::read(
                PathBuf::from(env!("CARGO_MANIFEST_DIR"))
                    .join("../tests/fixtures/corpus/fonts/DejaVuSerif.ttf"),
            )
            .unwrap(),
        )
        .unwrap();
    for marked in [false, true] {
        let path = temp.path().join(format!("standard-{marked}.pdf"));
        cid_fixture(&path, 0);
        let mut pdf = Document::load(&path).unwrap();
        let page = *pdf.get_pages().values().next().unwrap();
        let content = pdf
            .get_dictionary(page)
            .unwrap()
            .get(b"Contents")
            .unwrap()
            .as_reference()
            .unwrap();
        let stream = pdf
            .get_object_mut(content)
            .unwrap()
            .as_stream_mut()
            .unwrap();
        let text = "BT /F2 16 Tf 0.2 0.4 0.6 rg 1 0 0 1 30 300 Tm (Old) Tj ET";
        stream.set_content(
            if marked {
                format!("/Span BMC {text} EMC")
            } else {
                text.into()
            }
            .into_bytes(),
        );
        pdf.save(&path).unwrap();
        let source = engine.open_document(&path).unwrap();
        let runs = engine.list_text_runs(&source.id, 0).unwrap();
        assert!(runs.runs[0].supported);
        assert!(!runs.runs[0].is_embedded);
        assert_eq!(runs.runs[0].can_substitute, !marked);
        let edited = engine.replace_text_with_font(&source.id, 0, 0, "Old", "Cafè", Some(&font.id));
        if marked {
            assert!(edited.unwrap_err().to_string().contains("marked-content"));
        } else {
            let edited = edited.unwrap();
            assert!(engine.extract_text(&edited.id, 0).unwrap().contains("Cafè"));
            engine.close_document(&edited.id).unwrap();
        }
        engine.close_document(&source.id).unwrap();
    }
    engine.fonts().remove(&font.id).unwrap();
}

#[test]
fn type3_font_without_extractable_program_does_not_hide_standard_text_candidates() {
    let _guard = TEST_LOCK.lock().unwrap_or_else(|error| error.into_inner());
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("type3.pdf");
    cid_fixture(&path, 0);
    let mut pdf = Document::load(&path).unwrap();
    let glyph = pdf.add_object(Stream::new(
        dictionary! {},
        b"600 0 0 0 500 700 d1 0 0 500 700 re f".to_vec(),
    ));
    let font=pdf.add_object(dictionary!{"Type"=>"Font","Subtype"=>"Type3","FontBBox"=>vec![0.into(),0.into(),500.into(),700.into()],"FontMatrix"=>vec![0.001.into(),0.into(),0.into(),0.001.into(),0.into(),0.into()],"CharProcs"=>dictionary!{"O"=>glyph,"l"=>glyph,"d"=>glyph},"Encoding"=>dictionary!{"Type"=>"Encoding","Differences"=>vec![79.into(),Object::Name(b"O".to_vec()),100.into(),Object::Name(b"d".to_vec()),108.into(),Object::Name(b"l".to_vec())]},"FirstChar"=>79,"LastChar"=>108,"Widths"=>vec![Object::Integer(600);30],"Resources"=>dictionary!{}});
    let page = *pdf.get_pages().values().next().unwrap();
    pdf.get_dictionary_mut(page)
        .unwrap()
        .get_mut(b"Resources")
        .unwrap()
        .as_dict_mut()
        .unwrap()
        .get_mut(b"Font")
        .unwrap()
        .as_dict_mut()
        .unwrap()
        .set("F3", font);
    let content = pdf
        .get_dictionary(page)
        .unwrap()
        .get(b"Contents")
        .unwrap()
        .as_reference()
        .unwrap();
    let stream = pdf
        .get_object_mut(content)
        .unwrap()
        .as_stream_mut()
        .unwrap();
    stream.set_content(b"BT /F3 16 Tf 1 0 0 1 30 300 Tm (Old) Tj ET BT /F2 16 Tf 1 0 0 1 30 240 Tm (Neighbor) Tj ET".to_vec());
    pdf.save(&path).unwrap();
    let engine = engine();
    let source = engine.open_document(&path).unwrap();
    let runs = engine.list_text_runs(&source.id, 0).unwrap();
    assert!(runs.runs.iter().any(|run| !run.supported));
    // The page's custom Type3 encoding keeps the existing conservative page
    // gate, but unsupported font-data access must not abort run enumeration.
    assert!(runs.runs.iter().any(|run| run.text == "Neighbor"));
    engine.close_document(&source.id).unwrap();
}

#[test]
fn positioned_cid_segments_preserve_complete_codes_and_original_font() {
    let _guard = TEST_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let temp = tempfile::tempdir().unwrap();
    let engine = engine();
    for rotation in [0, 90, 180, 270] {
        let path = temp.path().join(format!("positioned-cid-{rotation}.pdf"));
        cid_fixture(&path, rotation);
        let mut pdf = Document::load(&path).unwrap();
        let page = *pdf.get_pages().values().next().unwrap();
        let data = pdf.get_page_content(page);
        let data = String::from_utf8(data)
            .unwrap()
            .replace("<004F006C0064> Tj", "[<004F> 30 <006C0064>] TJ");
        let stream = pdf.add_object(Stream::new(dictionary! {}, data.into_bytes()));
        pdf.get_dictionary_mut(page)
            .unwrap()
            .set("Contents", stream);
        pdf.save(&path).unwrap();
        let source = engine.open_document(&path).unwrap();
        let original = engine.source_bytes(&source.id).unwrap();
        let run = engine.list_text_runs(&source.id, 0).unwrap().runs.remove(0);
        for replacement in ["Old", "Edit café", "Ed"] {
            let edited = engine
                .replace_text(&source.id, 0, run.object_index, "Old", replacement)
                .unwrap();
            let after = engine.list_text_runs(&edited.id, 0).unwrap();
            assert_eq!(after.runs[0].text, replacement);
            assert_eq!(after.runs[0].font_name, run.font_name);
            let output = temp.path().join("cid-edited.pdf");
            engine.export_pdf(request(&edited), &output).unwrap();
            let reopened = engine.open_document(&output).unwrap();
            assert!(engine
                .extract_text(&reopened.id, 0)
                .unwrap()
                .contains(replacement));
            assert_eq!(engine.source_bytes(&source.id).unwrap(), original);
            engine.close_document(&reopened.id).unwrap();
            engine.close_document(&edited.id).unwrap();
        }
        engine.close_document(&source.id).unwrap();
    }
}
