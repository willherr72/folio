#![cfg(target_os = "linux")]

use lopdf::{dictionary, Document, Object, Stream};
use serde_json::{json, Value};
use std::{
    fs,
    path::{Path, PathBuf},
    process::Command,
};

fn fixture(output: &Path, shared: bool, unsupported: bool) {
    let mut pdf = Document::with_version("1.7");
    let pages = pdf.new_object_id();
    let mut kids = Vec::new();
    let mut previous_font = None;
    for index in 1..=3 {
        let font = match previous_font.filter(|_| shared && index == 2) {
            Some(font) => font,
            None => pdf.add_object(dictionary! {
                "Type" => "Font", "Subtype" => "Type1", "BaseFont" => "Helvetica",
                "Encoding" => "WinAnsiEncoding",
            }),
        };
        previous_font = Some(font);
        let content = format!(
            "BT /F0 12 Tf 20 122 Td (Private{index}) Tj ET\n\
             BT /F0 12 Tf 105 28 Td (Keep{index}) Tj ET\n"
        );
        let mut bytes = content.into_bytes();
        let mut dictionary = dictionary! {};
        if unsupported && index == 2 {
            // RunLengthDecode literal run followed by EOD. PDFium can open it,
            // but native content rewriting admits plain or Flate streams.
            bytes.insert(0, (bytes.len() - 1) as u8);
            bytes.push(128);
            dictionary.set("Filter", "RunLengthDecode");
        }
        let stream = Stream::new(dictionary, bytes);
        let content = pdf.add_object(stream);
        let page = pdf.add_object(dictionary! {
            "Type" => "Page", "Parent" => pages,
            "MediaBox" => vec![0.into(), 0.into(), 200.into(), 180.into()],
            "Contents" => content, "Resources" => dictionary! {"Font" => dictionary! {"F0" => font}},
        });
        kids.push(Object::Reference(page));
    }
    pdf.objects.insert(
        pages,
        dictionary! {
            "Type" => "Pages", "Kids" => kids, "Count" => 3,
        }
        .into(),
    );
    let root = pdf.add_object(dictionary! {"Type" => "Catalog", "Pages" => pages});
    pdf.trailer.set("Root", root);
    pdf.save(output).unwrap();
}

fn command(verb: &str, source: &Path) -> Command {
    let mut command = Command::new(env!("CARGO_BIN_EXE_folio-cli"));
    let renderer = std::env::var_os("FOLIO_PDFIUM_PATH").map_or_else(
        || Path::new(env!("CARGO_MANIFEST_DIR")).join("resources/pdfium/libpdfium.so"),
        PathBuf::from,
    );
    command.arg(verb).arg(source).arg("--engine").arg(renderer);
    command
}

fn success(command: &mut Command) -> (Vec<u8>, Value) {
    let output = command.output().unwrap();
    assert!(
        output.status.success(),
        "{}",
        String::from_utf8_lossy(&output.stderr)
    );
    let result = serde_json::from_slice::<Value>(&output.stdout).unwrap()["result"].clone();
    (output.stdout, result)
}

fn refuse(command: &mut Command, output_dir: &Path, expected_entries: usize) {
    let output = command.output().unwrap();
    assert_eq!(output.status.code(), Some(1), "{output:?}");
    assert!(output.stdout.is_empty(), "{output:?}");
    let response: Value = serde_json::from_slice(&output.stderr).unwrap();
    assert_eq!(response["error"]["code"], "invalid_request", "{response}");
    assert_eq!(fs::read_dir(output_dir).unwrap().count(), expected_entries);
}

#[test]
fn reviewed_cli_removes_two_pages_atomically_and_preserves_the_control() {
    let dir = tempfile::tempdir().unwrap();
    let output_dir = dir.path().join("out");
    fs::create_dir(&output_dir).unwrap();
    let input = dir.path().join("source.pdf");
    let shared = dir.path().join("shared.pdf");
    let unsupported = dir.path().join("unsupported.pdf");
    fixture(&input, false, false);
    fixture(&shared, true, false);
    fixture(&unsupported, false, true);
    let source_bytes = fs::read(&input).unwrap();
    let marks = dir.path().join("marks.json");
    let receipt = dir.path().join("receipt.json");
    let output = output_dir.join("removed.pdf");
    let mut request = json!({"version":2,"marks":[
        {"page":1,"rect":{"x":15.0,"y":40.0,"width":80.0,"height":35.0}},
        {"page":2,"rect":{"x":15.0,"y":40.0,"width":80.0,"height":35.0}},
    ]});
    let save_request = |request: &Value| fs::write(&marks, request.to_string()).unwrap();
    save_request(&request);

    let review = |source: &Path| {
        let mut cmd = command("review-content-removal", source);
        cmd.arg("--for-export").arg("--request").arg(&marks);
        cmd
    };
    let (approved, result) = success(&mut review(&input));
    assert_eq!(result["exportReviewVersion"], 2);
    assert_eq!(result["request"], request);
    assert_eq!(result["pages"][0]["page"], 1);
    assert_eq!(result["pages"][1]["page"], 2);
    assert_eq!(result["removedCharacters"], 16);
    assert_eq!(result["unchangedPages"][0]["page"], 3);
    let control = &result["unchangedPages"][0]["checkedFootprint"];
    assert_eq!(
        control["sourceRenderSha256"],
        control["candidateRenderSha256"]
    );
    fs::write(&receipt, &approved).unwrap();
    let ack = result["reviewSha256"].as_str().unwrap();
    let export = |source: &Path, hash: &str| {
        let mut cmd = command("export-content-removal", source);
        cmd.arg("--request")
            .arg(&marks)
            .arg("--review")
            .arg(&receipt)
            .arg("--acknowledge-review")
            .arg(hash)
            .arg("--acknowledge-metadata-omissions")
            .arg("--out")
            .arg(&output);
        cmd
    };
    for bad in [&shared, &unsupported] {
        refuse(&mut review(bad), &output_dir, 0);
        refuse(&mut export(bad, ack), &output_dir, 0);
    }
    request["marks"][1]["rect"]["x"] = json!(200);
    save_request(&request);
    refuse(&mut review(&input), &output_dir, 0);
    refuse(&mut export(&input, ack), &output_dir, 0);

    request["marks"][1]["rect"]["x"] = json!(14);
    save_request(&request);
    let (_, changed) = success(&mut review(&input));
    assert_ne!(changed["reviewSha256"], ack);
    assert_eq!(changed["candidateSha256"], result["candidateSha256"]);
    refuse(&mut export(&input, ack), &output_dir, 0);

    save_request(&result["request"]);
    refuse(&mut export(&input, &"0".repeat(64)), &output_dir, 0);
    fs::write(&output, b"collision").unwrap();
    refuse(&mut export(&input, ack), &output_dir, 1);
    assert_eq!(fs::read(&output).unwrap(), b"collision");
    fs::remove_file(&output).unwrap();

    let (_, exported) = success(&mut export(&input, ack));
    assert_eq!(exported["reviewSha256"], ack);
    assert_eq!(success(&mut command("info", &output)).1["pageCount"], 3);
    let published = Document::load(&output).unwrap();
    for (index, id) in published.get_pages() {
        let bytes = published.get_page_content(id);
        let text = String::from_utf8_lossy(&bytes);
        assert!(text.contains(&format!("Keep{index}")), "{text}");
        assert_eq!(
            text.contains(&format!("Private{index}")),
            index == 3,
            "{text}"
        );
    }
    assert_eq!(fs::read(&input).unwrap(), source_bytes);
    assert_eq!(fs::read_dir(&output_dir).unwrap().count(), 1);
}
