use lopdf::{dictionary, Document, Object};

pub fn fixture(extra_notes: usize, reply: &str) -> Vec<u8> {
    let mut pdf = Document::with_version("1.7");
    let pages = pdf.new_object_id();
    let rect = vec![70.into(), 100.into(), 130.into(), 120.into()];
    let quads = vec![70.into(), 120.into(), 130.into(), 120.into(), 70.into(), 100.into(), 130.into(), 100.into()];
    let parent = pdf.add_object(dictionary!{
        "Subtype"=>"Highlight","Rect"=>rect.clone(),"QuadPoints"=>quads.clone(),
        "C"=>vec![1.into(),1.into(),0.into()],"F"=>4,"Contents"=>Object::string_literal("Review this"),
    });
    let child = pdf.add_object(dictionary!{
        "Subtype"=>"Text","Rect"=>rect.clone(),"IRT"=>parent,"RT"=>"R","F"=>4,
        "T"=>Object::string_literal("Reviewer"),"Contents"=>Object::string_literal(reply),
    });
    let overlay = pdf.add_object(dictionary!{
        "Subtype"=>"Highlight","Rect"=>rect.clone(),"QuadPoints"=>quads,
        "C"=>vec![1.into(),1.into(),0.into()],"F"=>4,"Contents"=>Object::string_literal("Standalone highlight"),
    });
    let mut annots = vec![parent.into(), child.into(), overlay.into()];
    for index in 0..extra_notes {
        annots.push(Object::Reference(pdf.add_object(dictionary!{
            "Subtype"=>"Text","Rect"=>rect.clone(),"F"=>4,
            "Contents"=>Object::string_literal(format!("Note {index}")),
        })));
    }
    let first = pdf.add_object(dictionary!{
        "Type"=>"Page","Parent"=>pages,"MediaBox"=>vec![0.into(),0.into(),300.into(),240.into()],
        "Resources"=>dictionary!{},"Annots"=>annots,
    });
    let second = pdf.add_object(dictionary!{
        "Type"=>"Page","Parent"=>pages,"MediaBox"=>vec![0.into(),0.into(),300.into(),240.into()],
        "Resources"=>dictionary!{},
    });
    pdf.objects.insert(pages,dictionary!{"Type"=>"Pages","Count"=>2,"Kids"=>vec![first.into(),second.into()]}.into());
    let root = pdf.add_object(dictionary!{"Type"=>"Catalog","Pages"=>pages});
    pdf.trailer.set("Root",root);
    let mut bytes = Vec::new();
    pdf.save_to(&mut bytes).unwrap();
    bytes
}
