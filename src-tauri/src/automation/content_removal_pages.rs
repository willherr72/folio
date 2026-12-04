//! CLI admission and structural preservation for version 2 removal reviews.
use super::content_removal::REFUSED;
use super::invalid;
use crate::{redaction_core::area_page_fingerprints, redaction_numbers::load_pdf, EngineResult};
use lopdf::{Document, Object};
use std::collections::HashSet;

pub(super) const MAX_DOCUMENT_PAGES: usize = 8;

pub(super) fn source_fingerprints(bytes: &[u8], page_count: usize) -> EngineResult<Vec<[u8; 32]>> {
    let doc = load_pdf(bytes)?;
    require_owned_content(&doc, page_count)?;
    area_page_fingerprints(&doc, true)
}

pub(super) fn candidate_fingerprints(bytes: &[u8]) -> EngineResult<Vec<[u8; 32]>> {
    area_page_fingerprints(&load_pdf(bytes)?, false)
}

fn require_owned_content(doc: &Document, page_count: usize) -> EngineResult<()> {
    let pages = doc.get_pages();
    if pages.len() != page_count {
        return Err(invalid(REFUSED));
    }
    let mut stack = Vec::new();
    for page in pages.values() {
        let dict = doc.get_dictionary(*page).map_err(|_| invalid(REFUSED))?;
        let mut node = dict;
        for depth in 0.. {
            let Ok(parent) = node.get(b"Parent") else {
                break;
            };
            if depth == 64 {
                return Err(invalid(REFUSED));
            }
            let id = parent.as_reference().map_err(|_| invalid(REFUSED))?;
            node = doc.get_dictionary(id).map_err(|_| invalid(REFUSED))?;
            // Inherited resources do not belong to an individual page.
            if node.has(b"Resources") {
                return Err(invalid(REFUSED));
            }
        }
        stack.extend(
            [b"Contents".as_slice(), b"Resources"]
                .into_iter()
                .filter_map(|key| dict.get(key).ok()),
        );
    }

    // Inspect resource dependencies as well as the immediate page bindings.
    // A reference used again by another page or alias has ambiguous ownership.
    let mut owned = HashSet::new();
    let mut remaining = 1_000_000usize;
    while let Some(value) = stack.pop() {
        remaining = remaining.checked_sub(1).ok_or_else(|| invalid(REFUSED))?;
        match value {
            Object::Reference(id) => {
                if !owned.insert(*id) {
                    return Err(invalid(REFUSED));
                }
                stack.push(doc.objects.get(id).ok_or_else(|| invalid(REFUSED))?);
            }
            Object::Dictionary(dict) => stack.extend(dict.iter().map(|(_, value)| value)),
            Object::Stream(stream) => stack.extend(stream.dict.iter().map(|(_, value)| value)),
            Object::Array(items) => stack.extend(items),
            _ => {}
        }
        if stack.len() > remaining {
            return Err(invalid(REFUSED));
        }
    }
    Ok(())
}
