use lopdf::{dictionary, Document, Object, Stream};
use std::path::Path;

pub fn fixture(path: &Path) {
    let mut pdf = Document::with_version("1.7");
    let pages = pdf.new_object_id();
    let font = pdf.add_object(dictionary! {
        "Type"=>"Font", "Subtype"=>"Type1", "BaseFont"=>"Helvetica", "Encoding"=>"StandardEncoding"
    });
    let mut kids = Vec::new();
    for text in [
        b"BT /F1 14 Tf 50 300 Td (Of) Tj <ae636520af6f77> Tj 0 -150 Td (Neighbor safe) Tj ET"
            .as_slice(),
        b"BT /F1 14 Tf 50 300 Td (Other page) Tj ET".as_slice(),
    ] {
        let content = pdf.add_object(Stream::new(dictionary! {}, text.to_vec()));
        kids.push(Object::Reference(pdf.add_object(dictionary!{
            "Type"=>"Page", "Parent"=>pages, "MediaBox"=>vec![0.into(),0.into(),400.into(),400.into()],
            "Resources"=>dictionary!{"Font"=>dictionary!{"F1"=>font}}, "Contents"=>content
        })));
    }
    pdf.objects.insert(
        pages,
        dictionary! {"Type"=>"Pages", "Kids"=>kids, "Count"=>2}.into(),
    );
    let catalog = pdf.add_object(dictionary! {"Type"=>"Catalog", "Pages"=>pages});
    pdf.trailer.set("Root", catalog);
    pdf.save(path).unwrap();
}

pub fn mixed_style_fixture(path: &Path) {
    fixture(path);
    let mut pdf = Document::load(path).unwrap();
    let page = pdf.get_pages()[&1];
    let bold = pdf.add_object(dictionary! {
        "Type"=>"Font", "Subtype"=>"Type1", "BaseFont"=>"Helvetica-Bold"
    });
    let content = pdf.add_object(Stream::new(dictionary! {},
        b"BT /F2 14 Tf 50 300 Td (Title ) Tj /F1 14 Tf (Original) Tj ET BT /F1 14 Tf 50 150 Td (Neighbor safe) Tj ET".to_vec()));
    let page = pdf.get_dictionary_mut(page).unwrap();
    page.get_mut(b"Resources").unwrap().as_dict_mut().unwrap()
        .get_mut(b"Font").unwrap().as_dict_mut().unwrap().set("F2",bold);
    page.set("Contents",content);
    pdf.save(path).unwrap();
}
