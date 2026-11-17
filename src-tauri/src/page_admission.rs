//! Optional page enumeration. Uncertain sources retain full native page import.
use super::*;

fn eligible(bytes:&[u8],count:usize)->bool {
    if bytes.is_empty() || bytes.len()>8*1024*1024 || count==0 || count>100_000 {return false;}
    let Ok(pdf)=crate::request_parse::read(bytes,crate::request_parse::Policy::Compatible64) else {return false;};
    if crate::form_graph::canonical_pages(&pdf,count).is_none() {return false;}
    let Ok(catalog)=pdf.catalog() else {return false;};
    if catalog.has(b"AcroForm") || catalog.has(b"XFA") {return false;}
    // Absence only: null, malformed and indirect arrays retain full import.
    // Canonical tree dictionaries are indirect objects, including every parent.
    !pdf.objects.values().any(|value| {
        let dict=match value {
            lopdf::Object::Dictionary(dict)=>dict,
            lopdf::Object::Stream(stream)=>&stream.dict,
            _=>return false,
        };
        dict.has(b"Annots")
    })
}

/// The caller must supply the exact bytes used to load this native document.
/// Only dimensions are admitted; no annotation, form or editing authority.
pub(super) fn sizes(bytes:&[u8],document:&PdfDocument<'_>)->Option<Vec<PageInfo>> {
    if !eligible(bytes,document.pages().len() as usize) {return None;}
    document.pages().page_sizes().ok()?.into_iter().map(|rect| {
        let width=rect.width().value;let height=rect.height().value;
        (width.is_finite() && height.is_finite() && width>0. && height>0.)
            .then_some(PageInfo{width,height,overlays:vec![]})
    }).collect()
}

#[cfg(test)]
#[path="page_admission_tests.rs"]
mod tests;
