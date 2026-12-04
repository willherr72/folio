#[path = "support/private_tempdir.rs"]
mod private_tempdir;
use serde_json::Value;
#[path = "support/review_inspection.rs"]
mod review_inspection;

#[test]
fn preview_comment_subject_saves_and_clears_without_changing_the_thread() {
    let dir = tempfile::tempdir().unwrap();
    let input = dir.path().join("notes.pdf");
    let bytes = review_inspection::fixture(0, "Original reply");
    std::fs::write(&input, &bytes).unwrap();
    let page = &[OsStr::new("--page"), OsStr::new("1")];
    let original = success(invoke("inspect-comments", &input, page, None));
    let request = dir.path().join("subject.json");
    let mut source = input.clone();
    let mut notes = original.clone();
    for (name, subject) in [("set.pdf", "  Révision 日本語  "), ("clear.pdf", "")] {
        let action = serde_json::json!({"kind":"setSubject","subject":subject});
        std::fs::write(&request, serde_json::to_vec(&serde_json::json!({
            "page":1,"selectionId":notes["items"][0]["selectionId"],"action":action
        })).unwrap()).unwrap();
        let preview = success(invoke("preview-comment", &source, &[
            OsStr::new("--request"),request.as_os_str(),OsStr::new("--out-dir"),dir.path().as_os_str()
        ], None));
        assert_eq!(preview["commentAction"]["subject"], subject.trim());
        assert_eq!(
            std::fs::read(preview["before"].as_str().unwrap()).unwrap(),
            std::fs::read(preview["after"].as_str().unwrap()).unwrap(),
        );
        source = dir.path().join(name);
        success(invoke("save-text-preview", std::path::Path::new(preview["folder"].as_str().unwrap()), &[
            OsStr::new("--manifest-sha256"),OsStr::new(preview["manifestSha256"].as_str().unwrap()),
            OsStr::new("--out"),source.as_os_str()
        ], None));
        notes = success(invoke("inspect-comments", &source, page, None));
        let expected = if subject.is_empty() { Value::Null } else { serde_json::json!(subject.trim()) };
        assert_eq!(notes["items"][0]["subject"], expected);
        for field in ["text", "author", "bounds", "markup"] {
            assert_eq!(notes["items"][0][field], original["items"][0][field]);
        }
        assert_eq!(notes["items"][1]["text"], "Original reply");
        assert_eq!(notes["items"][1]["replyTo"], notes["items"][0]["annotationIndex"]);
        assert_eq!(notes["items"][2], original["items"][2]);
    }
    assert_eq!(std::fs::read(input).unwrap(), bytes);
}

#[test]
fn preview_comment_creates_at_displayed_points_on_cropped_pages() {
    use serde_json::json;
    use std::{fs, path::Path};

    let fixture = review_inspection::fixture(0, "Other page");
    let page_arg = &[OsStr::new("--page"), OsStr::new("2")];
    // The raw upper-left corner of the NoRotate annotation maps to (46, 72)
    // after accounting for the crop, clockwise page rotation and UserUnit.
    for (rotation, size, raw_rect, rect_origin) in [
        (0, (480.0, 360.0), [53., 164., 73., 184.], (46.0, 72.0)),
        (90, (360.0, 480.0), [66., 43., 86., 63.], (6.0, 72.0)),
        (180, (480.0, 360.0), [247., 56., 267., 76.], (6.0, 32.0)),
        (270, (360.0, 480.0), [234., 177., 254., 197.], (46.0, 32.0)),
    ] {
        let dir = tempfile::tempdir().unwrap();
        let source = dir.path().join("cropped.pdf");
        let mut pdf = lopdf::Document::load_mem(&fixture).unwrap();
        let page = pdf.get_pages()[&2];
        let page = pdf.get_dictionary_mut(page).unwrap();
        page.set(
            "CropBox",
            vec![30.into(), 40.into(), 270.into(), 220.into()],
        );
        page.set("Rotate", rotation);
        page.set("UserUnit", 2);
        pdf.save(&source).unwrap();
        let original = fs::read(&source).unwrap();
        let start = success(invoke("inspect-comments", &source, page_arg, None));
        assert_eq!(
            (&start["width"], &start["height"]),
            (&json!(size.0), &json!(size.1))
        );
        assert_eq!(start["totalItems"], 0);

        let request = dir.path().join("create.json");
        fs::write(
            &request,
            json!({
                "page": 2, "selectionId": start["createSelectionId"],
                "action": {"kind": "create", "text": "Check cropped page",
                    "position": {"x": 46, "y": 72}, "subject": "  Révision 日本語  "}
            })
            .to_string(),
        )
        .unwrap();
        let preview = success(invoke(
            "preview-comment",
            &source,
            &[
                OsStr::new("--request"),
                request.as_os_str(),
                OsStr::new("--out-dir"),
                dir.path().as_os_str(),
            ],
            None,
        ));
        assert_eq!(preview["commentAction"]["subject"], "Révision 日本語");
        assert_ne!(
            fs::read(preview["before"].as_str().unwrap()).unwrap(),
            fs::read(preview["after"].as_str().unwrap()).unwrap(),
            "preview at {rotation} degrees",
        );

        let output = dir.path().join("saved.pdf");
        success(invoke(
            "save-text-preview",
            Path::new(preview["folder"].as_str().unwrap()),
            &[
                OsStr::new("--manifest-sha256"),
                OsStr::new(preview["manifestSha256"].as_str().unwrap()),
                OsStr::new("--out"),
                output.as_os_str(),
            ],
            None,
        ));
        let saved_bytes = fs::read(&output).unwrap();
        assert_eq!(
            saved_bytes,
            fs::read(preview["candidate"].as_str().unwrap()).unwrap()
        );
        let pdf = lopdf::Document::load_mem(&saved_bytes).unwrap();
        let annotations = pdf.get_page_annotations(pdf.get_pages()[&2]).unwrap();
        assert_eq!(annotations.len(), 1);
        let annotation = annotations[0];
        assert_eq!(
            annotation.get(b"Subtype").unwrap().as_name().unwrap(),
            b"Text"
        );
        assert_ne!(annotation.get(b"F").unwrap().as_i64().unwrap() & 16, 0);
        let rect = annotation
            .get(b"Rect")
            .unwrap()
            .as_array()
            .unwrap()
            .iter()
            .map(|coordinate| coordinate.as_float().unwrap())
            .collect::<Vec<_>>();
        assert_eq!(rect, raw_rect, "saved /Rect at {rotation} degrees");

        let saved = success(invoke("inspect-comments", &output, page_arg, None));
        assert_eq!(saved["totalItems"], 1);
        let note = &saved["items"][0];
        assert_eq!(note["text"], "Check cropped page");
        assert_eq!(note["subject"], "Révision 日本語");
        assert_eq!(
            note["hitBounds"],
            json!({"x": 46.0, "y": 72.0, "width": 40.0, "height": 40.0}),
            "upright icon at {rotation} degrees"
        );
        assert_eq!(
            note["bounds"],
            json!({"x": rect_origin.0, "y": rect_origin.1, "width": 40.0, "height": 40.0}),
            "projected /Rect at {rotation} degrees"
        );
        assert_eq!(fs::read(source).unwrap(), original);
    }
}

#[test]
fn preview_comment_saves_an_edited_reply_and_rejects_stale_selections() {
    let dir = tempfile::tempdir().unwrap();
    let input = dir.path().join("notes.pdf");
    let bytes = review_inspection::fixture(0, "Original reply");
    std::fs::write(&input, &bytes).unwrap();
    let page = &[OsStr::new("--page"), OsStr::new("1")];
    let notes = success(invoke("inspect-comments", &input, page, None));
    let id = notes["items"][1]["selectionId"].as_str().expect("editable reply selection");
    assert!(notes["items"][2].get("selectionId").is_none());
    let request = dir.path().join("edit.json");
    std::fs::write(&request, serde_json::to_vec(&serde_json::json!({
        "page":1,"selectionId":id,"text":"Reviewed café 日本語\nSecond line"
    })).unwrap()).unwrap();
    let args = &[OsStr::new("--request"),request.as_os_str(),OsStr::new("--out-dir"),dir.path().as_os_str()];
    let stale = dir.path().join("stale.pdf");
    std::fs::write(&stale, review_inspection::fixture(0, "Modified elsewhere")).unwrap();
    let count = std::fs::read_dir(dir.path()).unwrap().count();
    failure(invoke("preview-comment", &stale, args, None), 1, "invalid_request");
    assert_eq!(std::fs::read_dir(dir.path()).unwrap().count(), count);
    let preview = success(invoke("preview-comment", &input, args, None));
    assert_eq!(preview["oldText"], "Original reply");
    assert_eq!(preview["selectionId"], id);
    assert_eq!(std::fs::read(preview["before"].as_str().unwrap()).unwrap(), std::fs::read(preview["after"].as_str().unwrap()).unwrap());
    let output = dir.path().join("saved.pdf");
    success(invoke("save-text-preview", std::path::Path::new(preview["folder"].as_str().unwrap()),
        &[OsStr::new("--manifest-sha256"),OsStr::new(preview["manifestSha256"].as_str().unwrap()),OsStr::new("--out"),output.as_os_str()], None));
    let saved = success(invoke("inspect-comments", &output, page, None));
    assert_eq!(saved["items"][1]["text"], "Reviewed café 日本語\nSecond line");
    assert_eq!(saved["items"][1]["replyTo"], saved["items"][0]["annotationIndex"]);
    assert_eq!(saved["items"][2]["text"], "Standalone highlight");
    assert_eq!(std::fs::read(&input).unwrap(), bytes);
}

#[test]
fn preview_comment_preserves_passwords_and_requires_annotation_permission() {
    use lopdf::encryption::Permissions;
    let dir = tempfile::tempdir().unwrap();
    let restricted = dir.path().join("copy-only.pdf");
    let allowed = dir.path().join("copy-and-annotate.pdf");
    let original = review_inspection::fixture(0, "Protected reply");
    let protected = protected_fixture::encrypt(&original, Permissions::COPYABLE | Permissions::ANNOTABLE);
    std::fs::write(&allowed, &protected).unwrap();
    std::fs::write(&restricted, protected_fixture::encrypt(&original, Permissions::COPYABLE)).unwrap();
    let page = &[OsStr::new("--page"), OsStr::new("1"), OsStr::new("--password-stdin")];
    let inspect = |path: &std::path::Path| success(invoke("inspect-comments", path, page, Some(b"reader")));
    let notes = inspect(&allowed);
    let id = notes["items"][1]["selectionId"].as_str().unwrap();
    assert!(inspect(&restricted)["items"][1].get("selectionId").is_none());
    assert_eq!(inspect(&allowed)["items"][1]["selectionId"], id);
    let request = dir.path().join("change.json");
    std::fs::write(&request, serde_json::json!({"page":1,"selectionId":id,"text":"Reviewed protected reply"}).to_string()).unwrap();
    let args = &[OsStr::new("--request"),request.as_os_str(),OsStr::new("--out-dir"),dir.path().as_os_str(),OsStr::new("--password-stdin")];
    failure(invoke("preview-comment", &restricted, args, Some(b"reader")), 1, "permission_denied");
    let preview = success(invoke("preview-comment", &allowed, args, Some(b"reader")));
    assert_eq!(preview["protected"], true);
    let output = dir.path().join("saved-protected.pdf");
    success(invoke("save-text-preview", std::path::Path::new(preview["folder"].as_str().unwrap()),
        &[OsStr::new("--manifest-sha256"),OsStr::new(preview["manifestSha256"].as_str().unwrap()),OsStr::new("--out"),output.as_os_str()], None));
    failure(invoke("inspect-comments", &output, &[OsStr::new("--page"),OsStr::new("1")], None), 1, "password_required");
    let saved = inspect(&output);
    assert_eq!(saved["items"][1]["text"], "Reviewed protected reply");
    assert_eq!(saved["items"][1]["replyTo"], saved["items"][0]["annotationIndex"]);
    assert_eq!(std::fs::read(&allowed).unwrap(), protected);
}

#[test]
fn inspect_comments_returns_threaded_and_overlay_notes_with_page_local_pagination() {
    let dir = tempfile::tempdir().unwrap();
    let input = dir.path().join("notes.pdf");
    let bytes = review_inspection::fixture(25, "Check the total");
    std::fs::write(&input, &bytes).unwrap();
    let inspect = |page, offset| invoke("inspect-comments", &input, &[OsStr::new("--page"), OsStr::new(page), OsStr::new("--offset"), OsStr::new(offset)], None);
    let first = success(inspect("1", "0"));
    assert_eq!(first["coordinateSpace"], "displayed-page-points");
    assert_eq!(first["totalItems"], 28);
    assert_eq!(first["nextOffset"], 25);
    assert_eq!(first["items"][0]["markup"], "highlight");
    assert_eq!(first["items"][1]["replyTo"], first["items"][0]["annotationIndex"]);
    assert_eq!(first["items"][1]["text"], "Check the total");
    let rest = success(inspect("1", "25"));
    assert_eq!(rest["items"][2]["kind"], "highlight");
    assert_eq!(rest["items"][2]["text"], "Standalone highlight");
    assert!(rest["nextOffset"].is_null());
    assert_eq!(success(inspect("2", "0"))["items"], serde_json::json!([]));
    assert!(!inspect("3", "0").status.success());
    assert!(!inspect("1", "29").status.success());
    assert_eq!(std::fs::read(input).unwrap(), bytes);
}

#[test]
fn inspect_comments_respects_copy_permission_and_response_size() {
    use lopdf::encryption::Permissions;
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("protected.pdf");
    let bytes = review_inspection::fixture(0, "Private reply");
    let restricted = protected_fixture::encrypt(&bytes, Permissions::ANNOTABLE);
    std::fs::write(&path, &restricted).unwrap();
    let args = &[OsStr::new("--page"), OsStr::new("1"), OsStr::new("--password-stdin")];
    failure(invoke("inspect-comments", &path, args, Some(b"reader")), 1, "permission_denied");
    assert_eq!(std::fs::read(&path).unwrap(), restricted);
    let allowed = protected_fixture::encrypt(&bytes, Permissions::COPYABLE);
    std::fs::write(&path, &allowed).unwrap();
    let copied = success(invoke("inspect-comments", &path, args, Some(b"reader")));
    assert_eq!(copied["items"][1]["text"], "Private reply");
    assert!(copied.get("createSelectionId").is_none());
    let large = review_inspection::fixture(0, &"Escaped \" text\n".repeat(20_000));
    std::fs::write(&path, &large).unwrap();
    let first = success(invoke("inspect-comments", &path, &[OsStr::new("--page"), OsStr::new("1")], None));
    assert_eq!(first["nextOffset"], 1);
    assert_eq!(first["items"].as_array().unwrap().len(), 1);
    failure(invoke("inspect-comments", &path, &[OsStr::new("--page"), OsStr::new("1"), OsStr::new("--offset"), OsStr::new("1")], None), 1, "invalid_request");
}

#[cfg(windows)]
#[test]
fn non_unicode_windows_outputs_have_lossless_json_after_publication() {
    use std::{
        ffi::OsString,
        fs,
        os::windows::ffi::{OsStrExt, OsStringExt},
    };
    let tmp = tempfile::tempdir().unwrap();
    let input = tmp.path().join("source.pdf");
    fixture(&input);
    let native_name = OsString::from_wide(&[0xd800, 0x002e, 0x0074, 0x0078, 0x0074]);
    let output = tmp.path().join(native_name);
    let result = success(invoke(
        "text",
        &input,
        &[OsStr::new("--out"), output.as_os_str()],
        None,
    ));
    assert_eq!(result["path"], Value::Null);
    assert_eq!(result["pathNative"]["encoding"], "windows-utf16");
    let units: Vec<u16> = serde_json::from_value(result["pathNative"]["units"].clone()).unwrap();
    let recovered = PathBuf::from(OsString::from_wide(&units));
    assert_eq!(
        recovered.as_os_str().encode_wide().collect::<Vec<_>>(),
        output
            .canonicalize()
            .unwrap()
            .as_os_str()
            .encode_wide()
            .collect::<Vec<_>>()
    );
    assert!(fs::read_to_string(&recovered)
        .unwrap()
        .contains("First page"));
    let parent = tmp.path().join(OsString::from_wide(&[0xd801]));
    fs::create_dir(&parent).unwrap();
    let result = success(invoke(
        "render",
        &input,
        &[
            OsStr::new("--out-dir"),
            parent.as_os_str(),
            OsStr::new("--page"),
            OsStr::new("1"),
            OsStr::new("--dpi"),
            OsStr::new("72"),
        ],
        None,
    ));
    assert_eq!(result["folder"], Value::Null);
    assert_eq!(result["folderNative"]["encoding"], "windows-utf16");
    let units: Vec<u16> = serde_json::from_value(result["folderNative"]["units"].clone()).unwrap();
    let folder = PathBuf::from(OsString::from_wide(&units));
    assert!(folder.join("page-0001.png").is_file());
}
use std::{
    ffi::OsStr,
    io::Write,
    path::PathBuf,
    process::{Command, Output, Stdio},
};

fn cli(args: &[&OsStr], stdin: Option<&[u8]>) -> Output {
    let binary =
        option_env!("CARGO_BIN_EXE_folio-cli").expect("Folio CLI executable is not implemented");
    let mut child = Command::new(binary)
        .args(args)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .unwrap();
    if let Some(bytes) = stdin {
        child.stdin.as_mut().unwrap().write_all(bytes).unwrap();
    }
    drop(child.stdin.take());
    child.wait_with_output().unwrap()
}
fn words(args: &[&str]) -> Output {
    cli(&args.iter().map(OsStr::new).collect::<Vec<_>>(), None)
}
fn failure(out: Output, status: i32, code: &str) {
    assert_eq!(
        out.status.code(),
        Some(status),
        "{}",
        String::from_utf8_lossy(&out.stderr)
    );
    assert!(out.stdout.is_empty());
    let json: Value = serde_json::from_slice(&out.stderr).unwrap();
    assert_eq!(json["schemaVersion"], 1);
    assert_eq!(json["ok"], false);
    assert_eq!(json["error"]["code"], code);
}
fn renderer() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("resources/pdfium/pdfium.dll")
}

fn fixture(path: &std::path::Path) {
    use lopdf::{dictionary, Document, Stream};
    let mut pdf = Document::with_version("1.7");
    let pages = pdf.new_object_id();
    let font =
        pdf.add_object(dictionary! {"Type"=>"Font","Subtype"=>"Type1","BaseFont"=>"Helvetica"});
    let mut kids = vec![];
    for (i, text) in ["First page", "Second page"].iter().enumerate() {
        let stream = pdf.add_object(Stream::new(
            dictionary! {},
            format!("BT /F1 12 Tf 30 200 Td ({text}) Tj ET").into_bytes(),
        ));
        let page=pdf.add_object(dictionary!{"Type"=>"Page","Parent"=>pages,"MediaBox"=>vec![0.into(),0.into(),300.into(),240.into()],"Rotate"=>if i==0{90}else{0},"UserUnit"=>1.7f32,"Resources"=>dictionary!{"Font"=>dictionary!{"F1"=>font}},"Contents"=>stream});
        kids.push(page.into());
    }
    pdf.objects.insert(
        pages,
        dictionary! {"Type"=>"Pages","Count"=>2,"Kids"=>kids}.into(),
    );
    let root = pdf.add_object(dictionary! {"Type"=>"Catalog","Pages"=>pages});
    pdf.trailer.set("Root", root);
    pdf.save(path).unwrap();
}
fn invoke(
    command: &str,
    input: &std::path::Path,
    extra: &[&OsStr],
    password: Option<&[u8]>,
) -> Output {
    let engine = renderer();
    let mut args = vec![
        OsStr::new(command),
        input.as_os_str(),
        OsStr::new("--engine"),
        engine.as_os_str(),
    ];
    args.extend_from_slice(extra);
    cli(&args, password)
}
fn success(out: Output) -> Value {
    assert!(
        out.status.success(),
        "{}",
        String::from_utf8_lossy(&out.stderr)
    );
    assert!(out.stderr.is_empty());
    let v: Value = serde_json::from_slice(&out.stdout).unwrap();
    assert_eq!(v["ok"], true);
    assert_eq!(v["schemaVersion"], 1);
    v["result"].clone()
}

#[test]
fn content_removal_review_reports_checked_geometry_without_publishing() {
    use lopdf::{dictionary, Document, Object, Stream};
    use serde_json::json;
    use std::fs;

    let dir = tempfile::tempdir().unwrap();
    let input = dir.path().join("drawing.pdf");
    let request = dir.path().join("marks.json");
    let mut pdf = Document::with_version("1.7");
    let pages = pdf.new_object_id();
    let content = pdf.add_object(Stream::new(
        dictionary! {},
        b"q 1 0 0 rg 20 25 30 10 re f Q".to_vec(),
    ));
    let page = pdf.add_object(dictionary! {
        "Type" => "Page", "Parent" => pages,
        "MediaBox" => vec![0.into(), 0.into(), 200.into(), 180.into()],
        "Resources" => dictionary! {}, "Contents" => content,
    });
    pdf.objects.insert(pages, dictionary! {
        "Type" => "Pages", "Kids" => vec![Object::Reference(page)], "Count" => 1,
    }.into());
    let root = pdf.add_object(dictionary! {"Type" => "Catalog", "Pages" => pages});
    pdf.trailer.set("Root", root);
    pdf.save(&input).unwrap();
    let original = fs::read(&input).unwrap();
    let protected = dir.path().join("protected.pdf");
    let ciphertext = protected_fixture::encrypt(&original, lopdf::encryption::Permissions::PRINTABLE);
    fs::write(&protected, &ciphertext).unwrap();

    let request_args = [OsStr::new("--request"), request.as_os_str()];
    for (width, height, expands) in [(8, 4, true), (30, 10, false)] {
        let marks = json!({
            "version": 1,
            "marks": [{"page": 1, "rect": {"x": 20, "y": 145, "width": width, "height": height}}],
        });
        fs::write(&request, marks.to_string()).unwrap();
        let result = success(invoke("review-content-removal", &input, &request_args, None));
        assert_eq!(result["removedPaths"], 1);
        assert_eq!(result["removedCharacters"], 0);
        assert_eq!(result["affectedImages"], 0);
        assert_eq!(result["acknowledgmentRequired"]["expansionBeyondMarks"], expands);
        assert_eq!(result["pages"], json!([{
            "page": 1, "width": 200.0, "height": 180.0, "removedCharacters": 0,
            "removedPaths": 1, "affectedImages": 0, "removedImagePixels": 0,
            "extendsBeyondMarks": expands,
            "extent": {"x": 20.0, "y": 145.0, "width": 30.0, "height": 10.0},
        }]));
        assert_eq!(result.as_object().unwrap().len(), 6);
    }

    #[cfg(target_os = "linux")]
    {
        let review_path = dir.path().join("receipt.json");
        let destination = dir.path().join("removed.pdf");
        let review = invoke(
            "review-content-removal",
            &input,
            &[request_args[0], request_args[1], OsStr::new("--for-export")],
            None,
        );
        let receipt = serde_json::from_slice::<Value>(&review.stdout).unwrap();
        let result = success(review);
        let reviewed_hash = result["reviewSha256"].as_str().unwrap();
        assert_eq!(result["pages"][0]["checkedFootprint"]["rasterWidth"], 900);
        fs::write(&review_path, format!("{receipt}\n")).unwrap();
        let args = [
            request_args[0], request_args[1],
            OsStr::new("--review"), review_path.as_os_str(),
            OsStr::new("--out"), destination.as_os_str(),
            OsStr::new("--acknowledge-review"), OsStr::new(reviewed_hash),
            OsStr::new("--acknowledge-metadata-omissions"),
        ];
        failure(invoke("export-content-removal", &input, &args[..6], None), 2, "invalid_arguments");
        failure(invoke("export-content-removal", &input, &args[..8], None), 1, "invalid_request");
        let mut tampered = receipt.clone();
        tampered["result"]["pages"][0]["checkedFootprint"]["mask"]["influenceBounds"] = json!([0, 0, 1, 1]);
        fs::write(&review_path, format!("{tampered}\n")).unwrap();
        failure(invoke("export-content-removal", &input, &args, None), 1, "invalid_request");
        assert!(!destination.exists());
        fs::write(&review_path, format!("{receipt}\n")).unwrap();
        failure(invoke("export-content-removal", &protected, &args, None), 1, "password_required");
        let mut credential_args = args.to_vec();
        credential_args.push(OsStr::new("--password-stdin"));
        failure(
            invoke("export-content-removal", &protected, &credential_args, Some(b"reader")),
            1,
            "permission_denied",
        );
        failure(
            invoke("export-content-removal", &protected, &credential_args, Some(b"owner")),
            1,
            "invalid_request",
        );
        assert!(!destination.exists());
        success(invoke("export-content-removal", &input, &args, None));
        let published = fs::read(&destination).unwrap();
        let published_pdf = Document::load_mem(&published).unwrap();
        let published_page = published_pdf.get_pages()[&1];
        let content = published_pdf.get_and_decode_page_content(published_page).unwrap();
        assert!(!content.operations.iter().any(|op| op.operator == "re" || op.operator == "f"));
        failure(invoke("export-content-removal", &input, &args, None), 1, "invalid_request");
        assert_eq!(fs::read(&destination).unwrap(), published);
        fs::remove_file(&destination).unwrap();
        fs::remove_file(&review_path).unwrap();
    }

    failure(invoke("review-content-removal", &protected, &request_args, None), 1, "password_required");
    let credential_args = [request_args[0], request_args[1], OsStr::new("--password-stdin")];
    let wrong = invoke("review-content-removal", &protected, &credential_args, Some(b"never-echo-me"));
    assert!(!String::from_utf8_lossy(&wrong.stderr).contains("never-echo-me"));
    failure(wrong, 1, "incorrect_password");
    failure(
        invoke("review-content-removal", &protected, &credential_args, Some(b"owner")),
        1,
        "invalid_request",
    );
    fs::write(
        &request,
        r#"{"version":1,"marks":[{"page":1,"rect":{"x":0,"y":0,"width":1,"height":1}}]}"#,
    )
    .unwrap();
    failure(
        invoke("review-content-removal", &input, &request_args, None),
        1,
        "invalid_request",
    );
    assert_eq!(fs::read(&input).unwrap(), original);
    assert_eq!(fs::read(&protected).unwrap(), ciphertext);
    assert_eq!(fs::read_dir(dir.path()).unwrap().count(), 3);
}

fn plans(info: &folio_engine::DocumentInfo) -> Vec<folio_engine::PagePlan> {
    info.pages
        .iter()
        .enumerate()
        .map(|(i, p)| folio_engine::PagePlan {
            id: format!("page-{i}"),
            source_id: info.id.clone(),
            page_index: i,
            width: p.width,
            height: p.height,
            rotation: 0,
            crop: None,
            overlays: p.overlays.clone(),
        })
        .collect()
}

#[test]
fn unicode_file_info_and_text_match_desktop_export_without_source_changes() {
    use folio_engine::{PdfEngine, TextExportControl, TextExportRequest};
    use std::{fs, sync::Arc};
    let tmp = tempfile::tempdir().unwrap();
    let input = tmp.path().join("résumé 日本語.pdf");
    fixture(&input);
    let original = fs::read(&input).unwrap();
    let engine = PdfEngine::start(renderer()).unwrap();
    let doc = engine.open_document(&input).unwrap();
    let info = success(invoke("info", &input, &[], None));
    assert_eq!(info["pageCount"], 2);
    assert_eq!(info["name"], "résumé 日本語.pdf");
    assert!(info.get("id").is_none());
    assert!(info["pages"][0].get("overlays").is_none());
    assert!(
        (info["pages"][0]["width"].as_f64().unwrap() - f64::from(doc.pages[0].width)).abs() < 0.001
    );
    for page in [None, Some(2)] {
        let output = tmp.path().join(format!("résultat-{page:?}.txt"));
        let expected = tmp.path().join(format!("expected-{page:?}.txt"));
        let mut args = vec![OsStr::new("--out"), output.as_os_str()];
        if page.is_some() {
            args.extend([OsStr::new("--page"), OsStr::new("2")]);
        }
        let result = success(invoke("text", &input, &args, None));
        assert_eq!(result["pageCount"], if page.is_some() { 1 } else { 2 });
        let mut pages = plans(&doc);
        if page.is_some() {
            pages = vec![pages.remove(1)];
        }
        engine
            .export_text(
                TextExportRequest {
                    pages,
                    include_form_values: false,
                },
                &expected,
                Arc::new(TextExportControl::new()),
                Arc::new(|_| {}),
            )
            .unwrap()
            .unwrap();
        assert_eq!(fs::read(&output).unwrap(), fs::read(&expected).unwrap());
    }
    assert_eq!(fs::read(&input).unwrap(), original);
    engine.close_document(&doc.id).unwrap();
}

#[test]
fn png_export_matches_desktop_geometry_pixels_and_unique_folder_publication() {
    use folio_engine::{
        PageImageControl, PageImageExportRequest, PageImageFormat, PageImageOptions, PdfEngine,
    };
    use std::{fs, sync::Arc};
    let tmp = crate::private_tempdir::private_tempdir();
    let input = tmp.path().join("source.pdf");
    fixture(&input);
    let original = fs::read(&input).unwrap();
    let result = success(invoke(
        "render",
        &input,
        &[
            OsStr::new("--out-dir"),
            tmp.path().as_os_str(),
            OsStr::new("--page"),
            OsStr::new("1"),
            OsStr::new("--dpi"),
            OsStr::new("72"),
        ],
        None,
    ));
    let folder = PathBuf::from(result["folder"].as_str().unwrap());
    assert_eq!(result["count"], 1);
    assert_eq!(folder.parent().unwrap(), tmp.path().canonicalize().unwrap());
    let engine = PdfEngine::start(renderer()).unwrap();
    let doc = engine.open_document(&input).unwrap();
    let expected = engine
        .export_page_images(
            PageImageExportRequest {
                pages: vec![plans(&doc).remove(0)],
                page_numbers: vec![1],
                workspace_page_count: 2,
                options: PageImageOptions {
                    format: PageImageFormat::Png,
                    dpi: 72,
                    jpeg_quality: 90,
                },
            },
            tmp.path(),
            Arc::new(PageImageControl::new()),
            Arc::new(|_| {}),
        )
        .unwrap()
        .unwrap();
    let a = image::open(folder.join("page-0001.png")).unwrap().to_rgb8();
    let b = image::open(expected.folder.join("page-0001.png"))
        .unwrap()
        .to_rgb8();
    assert_eq!(a, b);
    assert_eq!(fs::read(input).unwrap(), original);
    engine.close_document(&doc.id).unwrap();
}

#[test]
fn failures_preserve_destinations_and_source_aliases() {
    use std::fs;
    let tmp = tempfile::tempdir().unwrap();
    let input = tmp.path().join("source.pdf");
    fixture(&input);
    let original = fs::read(&input).unwrap();
    let output = tmp.path().join("keep.txt");
    fs::write(&output, b"keep this").unwrap();
    failure(
        invoke(
            "text",
            &input,
            &[OsStr::new("--out"), output.as_os_str()],
            None,
        ),
        1,
        "invalid_request",
    );
    assert_eq!(fs::read(&output).unwrap(), b"keep this");
    let alias = tmp.path().join("alias.txt");
    fs::hard_link(&input, &alias).unwrap();
    failure(
        invoke(
            "text",
            &input,
            &[OsStr::new("--out"), alias.as_os_str()],
            None,
        ),
        1,
        "invalid_request",
    );
    let absent = tmp.path().join("absent.txt");
    failure(
        invoke(
            "text",
            &input,
            &[
                OsStr::new("--out"),
                absent.as_os_str(),
                OsStr::new("--page"),
                OsStr::new("3"),
            ],
            None,
        ),
        1,
        "invalid_request",
    );
    assert!(!absent.exists());
    assert_eq!(fs::read(input).unwrap(), original);
    assert!(!fs::read_dir(tmp.path()).unwrap().any(|f| f
        .unwrap()
        .file_name()
        .to_string_lossy()
        .starts_with(".folio-cli-")));
}

#[path = "support/protected_fixture.rs"]
mod protected_fixture;
#[test]
fn password_stdin_preserves_copy_permissions_and_never_echoes_password() {
    use lopdf::encryption::Permissions;
    use std::fs;
    let tmp = tempfile::tempdir().unwrap();
    let plain = tmp.path().join("plain.pdf");
    fixture(&plain);
    let bytes = fs::read(&plain).unwrap();
    let input = tmp.path().join("locked.pdf");
    fs::write(
        &input,
        protected_fixture::encrypt(&bytes, Permissions::PRINTABLE),
    )
    .unwrap();
    failure(invoke("info", &input, &[], None), 1, "password_required");
    let result = success(invoke(
        "info",
        &input,
        &[OsStr::new("--password-stdin")],
        Some(b"reader\r\n"),
    ));
    assert_eq!(result["protection"]["permissions"]["copyContent"], false);
    let out = invoke(
        "info",
        &input,
        &[OsStr::new("--password-stdin")],
        Some(b"never-echo-me"),
    );
    assert!(!String::from_utf8_lossy(&out.stderr).contains("never-echo-me"));
    failure(out, 1, "incorrect_password");
    let output = tmp.path().join("denied.txt");
    failure(
        invoke(
            "text",
            &input,
            &[
                OsStr::new("--out"),
                output.as_os_str(),
                OsStr::new("--password-stdin"),
            ],
            Some(b"reader"),
        ),
        1,
        "permission_denied",
    );
    assert!(!output.exists());
    let result = invoke(
        "render",
        &input,
        &[
            OsStr::new("--out-dir"),
            tmp.path().as_os_str(),
            OsStr::new("--password-stdin"),
        ],
        Some(b"reader"),
    );
    failure(result, 1, "permission_denied");
}

#[test]
fn saved_text_annotations_and_opt_in_form_values_follow_desktop_behavior() {
    use folio_engine::{ExportRequest, PdfEngine};
    use lopdf::{dictionary, Document, Object};
    use std::fs;
    let tmp = tempfile::tempdir().unwrap();
    let source = tmp.path().join("source.pdf");
    fixture(&source);
    let engine = PdfEngine::start(renderer()).unwrap();
    let info = engine.open_document(&source).unwrap();
    let mut pages = plans(&info);
    pages[1].overlays=serde_json::from_value(serde_json::json!([{"type":"text","id":"note","x":40,"y":100,"text":"Saved Folio note","fontSize":12,"color":"#ff0000"}])).unwrap();
    let saved = tmp.path().join("saved.pdf");
    engine
        .export_pdf(
            ExportRequest {
                pages,
                flatten: false,
            },
            &saved,
        )
        .unwrap();
    engine.close_document(&info.id).unwrap();
    let mut pdf = Document::load(&saved).unwrap();
    let page = *pdf.get_pages().get(&2).unwrap();
    let field=pdf.add_object(dictionary!{"Type"=>"Annot","Subtype"=>"Widget","FT"=>"Tx","T"=>Object::string_literal("Name"),"V"=>Object::string_literal("Alice"),"F"=>4,"Rect"=>vec![30.into(),20.into(),200.into(),40.into()],"P"=>page});
    let dict = pdf.get_dictionary_mut(page).unwrap();
    let mut annots = dict
        .get(b"Annots")
        .ok()
        .and_then(|a| a.as_array().ok())
        .cloned()
        .unwrap_or_default();
    annots.push(field.into());
    dict.set("Annots", annots);
    let root = pdf.trailer.get(b"Root").unwrap().as_reference().unwrap();
    pdf.get_dictionary_mut(root).unwrap().set(
        "AcroForm",
        dictionary! {"Fields"=>vec![Object::Reference(field)]},
    );
    let input = tmp.path().join("forms.pdf");
    pdf.save(&input).unwrap();
    let original = fs::read(&input).unwrap();
    for include in [false, true] {
        let output = tmp.path().join(format!("forms-{include}.txt"));
        let mut args = vec![OsStr::new("--out"), output.as_os_str()];
        if include {
            args.push(OsStr::new("--include-form-values"));
        }
        success(invoke("text", &input, &args, None));
        let text = fs::read_to_string(output).unwrap();
        assert!(text.contains("Saved Folio note"), "{text}");
        assert_eq!(text.contains("Name: Alice"), include, "{text}");
    }
    assert_eq!(fs::read(&input).unwrap(), original);
}

#[test]
fn malformed_pdf_never_publishes_a_text_output() {
    use std::fs;
    let tmp = tempfile::tempdir().unwrap();
    let input = tmp.path().join("invalid.pdf");
    fs::write(&input, b"Not a PDF with private contents").unwrap();
    let output = tmp.path().join("out.txt");
    let result = invoke(
        "text",
        &input,
        &[OsStr::new("--out"), output.as_os_str()],
        None,
    );
    assert_eq!(result.status.code(), Some(1));
    assert!(result.stdout.is_empty());
    assert!(!String::from_utf8_lossy(&result.stderr).contains("private contents"));
    assert!(!output.exists());
    assert_eq!(
        fs::read(&input).unwrap(),
        b"Not a PDF with private contents"
    );
}

#[test]
fn help_and_version_work_without_loading_renderer() {
    let out = words(&["--help"]);
    assert!(out.status.success());
    assert!(out.stderr.is_empty());
    let help = String::from_utf8(out.stdout).unwrap();
    for word in ["info", "text", "render", "--password-stdin", "--engine"] {
        assert!(help.contains(word));
    }
    let out = words(&["--version"]);
    assert!(out.status.success());
    assert_eq!(
        String::from_utf8(out.stdout).unwrap().trim(),
        concat!("folio-cli ", env!("CARGO_PKG_VERSION"))
    );
}

#[test]
fn invalid_arguments_are_machine_readable_and_never_load_a_document() {
    for args in [
        vec![],
        vec!["unknown"],
        vec!["info"],
        vec!["text", "missing.pdf"],
        vec!["info", "missing.pdf", "--page", "1"],
        vec!["render", "missing.pdf", "--out-dir", ".", "--dpi", "73"],
        vec!["text", "missing.pdf", "--out", "x.txt", "--page", "0"],
        vec![
            "text",
            "missing.pdf",
            "--out",
            "x.txt",
            "--page",
            "1",
            "--page",
            "2",
        ],
        vec!["info", "missing.pdf", "--password", "do-not-echo-this"],
    ] {
        let out = words(&args);
        assert!(!String::from_utf8_lossy(&out.stderr).contains("do-not-echo-this"));
        failure(out, 2, "invalid_arguments");
    }
}

#[test]
fn missing_renderer_is_an_operation_error_and_stdin_is_bounded() {
    failure(
        words(&["info", "missing.pdf", "--engine", "missing-renderer.dll"]),
        1,
        "engine_unavailable",
    );
    let args = [
        "info",
        "missing.pdf",
        "--engine",
        "missing-renderer.dll",
        "--password-stdin",
    ]
    .map(OsStr::new);
    for bytes in [
        vec![b'x'; 1027],
        b"secret\nsecond-line".to_vec(),
        vec![0xff],
        b"secret\0".to_vec(),
    ] {
        let out = cli(&args, Some(&bytes));
        assert!(!String::from_utf8_lossy(&out.stderr).contains("secret"));
        failure(out, 2, "invalid_arguments");
    }
    let _ = renderer();
}
