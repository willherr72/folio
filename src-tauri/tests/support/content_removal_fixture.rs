use lopdf::{dictionary, Document, Object, Stream};
use std::path::Path;

pub fn fixture(output: &Path, shared: bool, unsupported: bool) {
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
