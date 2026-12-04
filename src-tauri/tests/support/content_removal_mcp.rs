use super::*;
use std::fs;

#[path = "protected_fixture.rs"]
mod protected_fixture;

const TOOL: &str = "folio_review_content_removal";

fn arguments() -> Value {
    json!({"documentId":"document-1","version":1,"marks":[
        {"page":1,"rect":{"x":29,"y":50,"width":21,"height":15}}
    ]})
}

fn error_code(reply: &Value) -> &Value {
    assert_eq!(reply["result"]["isError"], true, "{reply}");
    &reply["result"]["structuredContent"]["error"]["code"]
}

#[test]
fn content_removal_tool_lists_in_all_protocols_with_strict_read_only_schema() {
    for version in ["2026-07-28", "2025-11-25", "2025-06-18", "2024-11-05"] {
        let (_dir, mut session) = setup();
        let reply = if version == "2026-07-28" {
            session.request(2, "tools/list", json!({}))
        } else {
            session.send(json!({"jsonrpc":"2.0","id":1,"method":"initialize","params":{
                "protocolVersion":version,"capabilities":{},"clientInfo":{"name":"review-test","version":"1"}
            }}));
            assert_eq!(session.receive()["result"]["protocolVersion"], version);
            session.send(json!({"jsonrpc":"2.0","method":"notifications/initialized"}));
            session.send(json!({"jsonrpc":"2.0","id":2,"method":"tools/list"}));
            session.receive()
        };
        let tools = reply["result"]["tools"].as_array().unwrap();
        let removals: Vec<_> = tools
            .iter()
            .filter(|tool| tool["name"].as_str().unwrap().contains("content_removal"))
            .collect();
        assert_eq!(
            removals.len(),
            if cfg!(target_os = "linux") { 2 } else { 1 }
        );
        let tool = removals.iter().find(|tool| tool["name"] == TOOL).unwrap();
        assert_eq!(tool["name"], TOOL);
        assert_eq!(
            tool["annotations"],
            json!({
                "readOnlyHint":true, "destructiveHint":false, "idempotentHint":true, "openWorldHint":false
            })
        );
        let schema = &tool["inputSchema"];
        assert_eq!(schema["additionalProperties"], false);
        assert_eq!(
            schema["required"],
            json!(["documentId", "version", "marks"])
        );
        assert_eq!(schema["properties"]["version"]["const"], 1);
        let marks = &schema["properties"]["marks"];
        assert_eq!(marks["minItems"], 1);
        assert_eq!(marks["maxItems"], 64);
        assert_eq!(marks["items"]["additionalProperties"], false);
        assert_eq!(
            marks["items"]["properties"]["rect"]["additionalProperties"],
            false
        );
        #[cfg(target_os = "linux")]
        {
            assert_eq!(schema["properties"]["forExport"]["type"], "boolean");
            let export = removals.iter().find(|tool| tool["name"] == EXPORT).unwrap();
            assert_eq!(export["inputSchema"]["additionalProperties"], false);
            assert_eq!(
                export["annotations"],
                json!({
                    "readOnlyHint":false, "destructiveHint":true,
                    "idempotentHint":false, "openWorldHint":false
                })
            );
        }
        session.stop();
    }
}

#[test]
fn content_removal_compiled_worker_matches_cli_and_leaves_no_preview_or_exports() {
    let dir = tempfile::tempdir().unwrap();
    let source = dir.path().join("original.pdf");
    pdf(&source);
    let output = dir.path().join("out");
    fs::create_dir(&output).unwrap();
    let original = fs::read(&source).unwrap();
    let mut session = Session::start(&source, &output);

    for (index, (pointer, value)) in [
        ("/version", json!(2)),
        ("/version", json!("1")),
        ("/marks", json!([])),
        ("/marks", Value::Null),
        ("/marks", json!(vec![arguments()["marks"][0].clone(); 65])),
        ("/marks/0/page", json!(0)),
        ("/marks/0/page", json!(1001)),
        ("/marks/0/page", json!(1.5)),
        ("/marks/0/rect/x", json!(-1)),
        ("/marks/0/rect/height", json!(0)),
        ("/marks/0/rect/width", json!(1_000_001)),
        ("/marks/0/rect/y", json!("50")),
    ]
    .into_iter()
    .enumerate()
    {
        let mut args = arguments();
        *args.pointer_mut(pointer).unwrap() = value;
        let reply = call(&mut session, 10 + index as u32, TOOL, args);
        assert_eq!(error_code(&reply), "invalid_arguments", "{pointer}");
    }
    for (pointer, field) in [
        ("", "password"),
        ("", "path"),
        ("", "previewId"),
        ("", "acknowledge"),
        ("/marks/0", "pageIndex"),
        ("/marks/0/rect", "rotation"),
    ] {
        let mut args = arguments();
        args.pointer_mut(pointer).unwrap()[field] = json!("PRIVATE_ARGUMENT");
        let reply = call(&mut session, 30, TOOL, args);
        assert_eq!(error_code(&reply), "invalid_arguments");
        assert!(!reply.to_string().contains("PRIVATE_ARGUMENT"));
    }
    let mut wrong = arguments();
    wrong["documentId"] = json!("preview-v1-wrong");
    assert_eq!(
        error_code(&call(&mut session, 31, TOOL, wrong)),
        "invalid_arguments"
    );
    let mut outside = arguments();
    outside["marks"][0]["rect"]["x"] = json!(300);
    assert_eq!(
        error_code(&call(&mut session, 32, TOOL, outside)),
        "invalid_request"
    );

    let before = success(call(&mut session, 33, "folio_list_documents", json!({})));
    let reply = call(&mut session, 34, TOOL, arguments());
    assert!(!reply.to_string().contains("Hello from Folio MCP"));
    let result = success(reply);
    assert!(result["removedCharacters"].as_u64().unwrap() > 0);
    assert!(result["pages"][0]["extent"].is_object());

    let request = dir.path().join("marks.json");
    let mut cli_args = arguments();
    cli_args.as_object_mut().unwrap().remove("documentId");
    fs::write(&request, cli_args.to_string()).unwrap();
    let cli = Command::new(env!("CARGO_BIN_EXE_folio-cli"))
        .arg("review-content-removal")
        .arg(&source)
        .arg("--request")
        .arg(&request)
        .arg("--engine")
        .arg(Path::new(env!("CARGO_MANIFEST_DIR")).join("resources/pdfium/pdfium.dll"))
        .output()
        .unwrap();
    assert!(
        cli.status.success(),
        "{}",
        String::from_utf8_lossy(&cli.stderr)
    );
    let cli: Value = serde_json::from_slice(&cli.stdout).unwrap();
    assert_eq!(result, cli["result"]);
    assert_eq!(
        before,
        success(call(&mut session, 35, "folio_list_documents", json!({})))
    );
    assert_eq!(before["previews"], json!([]));
    success(call(
        &mut session,
        36,
        "folio_close_document",
        json!({"documentId":"document-1"}),
    ));
    assert_eq!(
        error_code(&call(&mut session, 37, TOOL, arguments())),
        "invalid_arguments"
    );
    session.stop();
    assert_eq!(fs::read(&source).unwrap(), original);
    assert_eq!(fs::read_dir(output).unwrap().count(), 0);
}

#[test]
fn content_removal_observes_launch_authentication_and_native_protection_refusal() {
    let dir = tempfile::tempdir().unwrap();
    let source = dir.path().join("source.pdf");
    pdf(&source);
    let original = protected_fixture::encrypt(
        &fs::read(&source).unwrap(),
        lopdf::encryption::Permissions::PRINTABLE,
    );
    fs::write(&source, &original).unwrap();
    let output = dir.path().join("out");
    fs::create_dir(&output).unwrap();
    let credentials = dir.path().join("credentials.json");
    for (password, expected) in [
        (None, "password_required"),
        (Some("PRIVATE_WRONG_CREDENTIAL"), "incorrect_password"),
        (Some("reader"), "permission_denied"),
        (Some("owner"), "invalid_request"),
    ] {
        fs::write(&credentials, json!([password]).to_string()).unwrap();
        let mut session = Session::start_with_credentials(
            &[&source],
            &output,
            password.map(|_| credentials.as_path()),
        );
        let reply = call(&mut session, 1, TOOL, arguments());
        assert_eq!(error_code(&reply), expected);
        if let Some(password) = password {
            assert!(!reply.to_string().contains(password));
        }
        assert!(reply["result"]["structuredContent"]["error"]
            .get("reason")
            .is_none());
        #[cfg(target_os = "linux")]
        {
            let mut marks = arguments();
            marks["forExport"] = json!(true);
            let reply = call(&mut session, 2, TOOL, marks);
            assert_eq!(error_code(&reply), expected);
            if let Some(password) = password {
                assert!(!reply.to_string().contains(password));
            }
        }
        session.stop();
    }
    assert_eq!(fs::read(&source).unwrap(), original);
    assert_eq!(fs::read_dir(output).unwrap().count(), 0);
}

#[cfg(target_os = "linux")]
const EXPORT: &str = "folio_export_content_removal";

#[cfg(target_os = "linux")]
#[test]
fn content_removal_export_checks_session_revision_receipt_and_destination() {
    let dir = tempfile::tempdir().unwrap();
    let source = dir.path().join("source.pdf");
    pdf(&source);
    let original = fs::read(&source).unwrap();
    let output = dir.path().join("out");
    fs::create_dir(&output).unwrap();
    let mut session = Session::start_many(&[&source, &source], &output);

    let mut marks = arguments();
    marks["forExport"] = json!(true);
    let reviewed = success(call(&mut session, 1, TOOL, marks.clone()));
    assert_eq!(
        reviewed,
        success(call(&mut session, 2, TOOL, marks.clone()))
    );
    let mut args = json!({
        "documentId":"document-1",
        "reviewId":reviewed["reviewId"],
        "acknowledgeReviewSha256":reviewed["receipt"]["reviewSha256"],
        "acknowledgeExpansion":true,
        "acknowledgeMetadataOmissions":true,
        "filename":"redacted.pdf"
    });

    for (index, (field, value, expected)) in [
        ("documentId", json!("document-2"), "invalid_request"),
        ("documentId", json!("document-999"), "invalid_arguments"),
        (
            "reviewId",
            json!("removal-review-0123456789abcdef0123456789abcdef"),
            "invalid_request",
        ),
        (
            "acknowledgeReviewSha256",
            json!("a".repeat(64)),
            "invalid_request",
        ),
        ("acknowledgeReviewSha256", Value::Null, "invalid_arguments"),
        ("filename", json!("../redacted.pdf"), "invalid_arguments"),
        ("filename", json!("/tmp/redacted.pdf"), "invalid_arguments"),
        ("filename", json!("redacted.Pdf"), "invalid_arguments"),
        (
            "password",
            json!("credential must never appear"),
            "invalid_arguments",
        ),
        ("marks", marks["marks"].clone(), "invalid_arguments"),
        ("receipt", reviewed["receipt"].clone(), "invalid_arguments"),
    ]
    .into_iter()
    .enumerate()
    {
        let mut invalid = args.clone();
        invalid[field] = value;
        let refused = call(&mut session, 10 + index as u32, EXPORT, invalid);
        assert_eq!(error_code(&refused), expected, "{field}: {refused}");
        assert!(!refused.to_string().contains("credential must never appear"));
        assert_eq!(fs::read_dir(&output).unwrap().count(), 0);
    }
    let mut absent = args.clone();
    absent
        .as_object_mut()
        .unwrap()
        .remove("acknowledgeReviewSha256");
    assert_eq!(
        error_code(&call(&mut session, 30, EXPORT, absent)),
        "invalid_arguments"
    );

    marks["marks"][0]["rect"]["x"] = json!(30);
    let updated = success(call(&mut session, 31, TOOL, marks.clone()));
    assert_ne!(reviewed["reviewId"], updated["reviewId"]);
    assert_eq!(
        error_code(&call(&mut session, 32, EXPORT, args.clone())),
        "invalid_request"
    );
    args["reviewId"] = updated["reviewId"].clone();
    args["acknowledgeReviewSha256"] = updated["receipt"]["reviewSha256"].clone();

    let destination = output.join("redacted.pdf");
    fs::write(&destination, b"existing output").unwrap();
    assert_eq!(
        error_code(&call(&mut session, 33, EXPORT, args.clone())),
        "invalid_request"
    );
    assert_eq!(fs::read(&destination).unwrap(), b"existing output");
    fs::remove_file(&destination).unwrap();

    let exported = success(call(&mut session, 34, EXPORT, args.clone()));
    assert_eq!(exported["path"], destination.to_str().unwrap());
    assert_eq!(exported["sha256"], updated["receipt"]["candidateSha256"]);
    assert_eq!(exported["bytes"], fs::metadata(&destination).unwrap().len());
    assert_eq!(fs::read_dir(&output).unwrap().count(), 1);

    success(call(
        &mut session,
        35,
        "folio_close_document",
        json!({"documentId":"document-1"}),
    ));
    args["filename"] = json!("closed.pdf");
    assert_eq!(
        error_code(&call(&mut session, 36, EXPORT, args)),
        "invalid_arguments"
    );
    session.stop();
    assert_eq!(fs::read(&source).unwrap(), original);
    assert_eq!(fs::read_dir(&output).unwrap().count(), 1);
}
