//! Keep the saved layout of the controlled choice PDFs independent of the
//! system font PDFium substitutes for their unembedded Helvetica.
use lopdf::{dictionary, Document};

pub(crate) fn pin_helvetica_layout(bytes: &[u8]) -> Vec<u8> {
    let mut document = Document::load_mem(bytes).unwrap();
    let form = document.catalog().unwrap().get(b"AcroForm").unwrap();
    let form = document.dereference(form).unwrap().1.as_dict().unwrap();
    let resources = form.get(b"DR").unwrap();
    let resources = document.dereference(resources).unwrap().1.as_dict().unwrap();
    let fonts = resources.get(b"Font").unwrap();
    let fonts = document.dereference(fonts).unwrap().1.as_dict().unwrap();
    // The saved AP resources in these fixtures all share AcroForm's /F1.
    let font = fonts.get(b"F1").unwrap().as_reference().unwrap();
    let font = document.get_dictionary_mut(font).unwrap();
    assert_eq!(font.get(b"BaseFont").unwrap().as_name().unwrap(), b"Helvetica");
    assert!(!font.has(b"FontDescriptor"));
    // The recorded list AP in a 90-point widget has a 1-point inset, with a
    // first 12-point baseline at 78.14 and a 13.392-point line height.
    font.set("FontDescriptor", dictionary! {
        "Type" => "FontDescriptor", "FontName" => "Helvetica", "Flags" => 32,
        "FontBBox" => vec![(-166).into(), (-225).into(), 1000.into(), 931.into()],
        "Ascent" => 905, "Descent" => -211, "CapHeight" => 718,
        "ItalicAngle" => 0, "StemV" => 88,
    });
    let mut normalized = Vec::new();
    document.save_to(&mut normalized).unwrap();
    normalized
}
