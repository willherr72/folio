//! Inspection and faithful text editing of native Review notes.
use super::{inspection::bounded_json, invalid, text_preview};
use crate::{AnnotationRect, DocumentInfo, EditNativeCommentRequest, EngineError, EngineResult, NativeComment, Overlay, PageContentReplacement, PdfEngine};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{collections::HashMap, path::Path};

const MAX_BODY: usize = 256 * 1024;
const BATCH: usize = 25;
const MAX_TEXT: usize = 16 * 1024;
pub(crate) const MAX_REQUEST: u64 = 128 * 1024;
pub(crate) const MAX_MANIFEST: u64 = 256 * 1024;

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(crate) struct CommentEdit {
    pub page: u32,
    pub selection_id: String,
    pub text: String,
}

impl CommentEdit {
    pub fn validate(&self) -> EngineResult<()> {
        validate_edit(self.page, &self.selection_id, &self.text)?;
        bounded_json(self, MAX_REQUEST as usize).map_err(|_| invalid("The review request exceeds its byte limit."))?;
        Ok(())
    }

    pub fn read(path: &Path) -> EngineResult<Self> {
        let bytes = text_preview::read_bounded(path, MAX_REQUEST)?;
        let edit: Self = serde_json::from_slice(&bytes).map_err(|_| invalid("Invalid review edit request."))?;
        edit.validate()?;
        Ok(edit)
    }
}

pub(super) fn validate_edit(page: u32, selection: &str, text: &str) -> EngineResult<()> {
    if !(1..=10_000).contains(&page)
        || !selection.strip_prefix("comment-v1-").is_some_and(text_preview::valid_hash)
        || text.len() > MAX_TEXT || text.contains('\0')
    {
        return Err(invalid("Choose an inspected review selection and text within its byte limit."));
    }
    Ok(())
}

fn source_hash(engine: &PdfEngine, info: &DocumentInfo) -> EngineResult<String> {
    Ok(text_preview::hex(&Sha256::digest(engine.source_bytes(&info.id)?.as_ref())))
}

fn selection(hash: &str, page: u32, note: &NativeComment) -> Option<String> {
    if note.reason.is_some() || note.text.len() > MAX_TEXT || note.text.contains('\0') {
        return None;
    }
    let mut digest = Sha256::new();
    digest.update(b"folio-comment-v1\0");
    digest.update(hash);
    digest.update(page.to_be_bytes());
    digest.update((note.annotation_index as u64).to_be_bytes());
    Some(format!("comment-v1-{}", text_preview::hex(&digest.finalize())))
}

#[derive(Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
enum Item<'a> {
    Native {
        #[serde(flatten)]
        note: &'a NativeComment,
        #[serde(rename = "selectionId", skip_serializing_if = "Option::is_none")]
        selection: Option<String>,
    },
    Highlight {
        text: Option<&'a str>,
        rects: &'a [AnnotationRect],
        color: &'a str,
        opacity: Option<f32>,
    },
    Comment {
        text: &'a str,
        x: f32,
        y: f32,
        color: &'a str,
    },
}

pub(crate) fn check_response(value: &Value) -> EngineResult<()> {
    bounded_json(value, 2 * 1024 * 1024 - 1)
        .map(|_| ())
        .map_err(|_| invalid("Review inspection exceeds its 2 MiB response limit."))
}

pub(super) fn inspect(
    engine: &PdfEngine,
    info: &DocumentInfo,
    page: u32,
    offset: usize,
) -> EngineResult<Value> {
    let index = page.checked_sub(1).ok_or_else(|| invalid("The requested page is outside this PDF."))? as usize;
    let size = info.pages.get(index).ok_or_else(|| invalid("The requested page is outside this PDF."))?;
    if info.protection.as_ref().is_some_and(|p| !p.permissions.copy_content) {
        return Err(EngineError::PermissionDenied("copying review notes"));
    }
    let notes = engine.list_native_comments(&info.id)?;
    let hash = source_hash(engine, info)?;
    let entries: Vec<_> = notes.iter().filter(|note| note.page_index == index)
        .map(|note| Item::Native { note, selection: selection(&hash, page, note) })
        .chain(size.overlays.iter().filter_map(|overlay| match overlay {
            Overlay::Highlight(mark) => Some(Item::Highlight {
                text: mark.text.as_deref(),
                rects: &mark.rects,
                color: &mark.color,
                opacity: mark.opacity,
            }),
            Overlay::Comment(mark) => Some(Item::Comment {
                text: &mark.text,
                x: mark.x,
                y: mark.y,
                color: &mark.color,
            }),
            _ => None,
        }))
        .collect();
    let total = entries.len();
    if offset > total {
        return Err(invalid("Review offset is outside the item list."));
    }
    let mut values = Vec::new();
    // Reserve the fixed page metadata and commas before measuring each item.
    let mut remaining = MAX_BODY - 1024;
    for item in entries.iter().skip(offset).take(BATCH) {
        let bytes = match bounded_json(item, remaining) {
            Ok(bytes) => bytes,
            Err(_) if !values.is_empty() => break,
            Err(_) => return Err(invalid("This item exceeds the review inspection response limit.")),
        };
        remaining -= bytes.len();
        values.push(serde_json::from_slice::<Value>(&bytes).map_err(|_| invalid("Cannot encode review item."))?);
    }
    let end = offset + values.len();
    let response = json!({"page":page,"width":size.width,"height":size.height,
        "coordinateSpace":"displayed-page-points","offset":offset,"totalItems":total,
        "nextOffset":(end < total).then_some(end),"items":values});
    bounded_json(&response, MAX_BODY).map_err(|_| invalid("Review inspection exceeds its response limit."))?;
    Ok(response)
}

pub(super) fn preview(
    engine: &PdfEngine,
    info: &DocumentInfo,
    edit: CommentEdit,
    parent: &Path,
    password: Option<&str>,
) -> EngineResult<Value> {
    let index = (edit.page - 1) as usize;
    if info.pages.get(index).is_none() {
        return Err(invalid("The requested page is outside this PDF."));
    }
    if info.protection.as_ref().is_some_and(|p| !p.permissions.copy_content || !p.permissions.annotate) {
        return Err(EngineError::PermissionDenied("copying and editing review notes"));
    }
    let hash = source_hash(engine, info)?;
    let note = engine.list_native_comments(&info.id)?.into_iter()
        .find(|note| note.page_index == index && selection(&hash, edit.page, note).as_deref() == Some(edit.selection_id.as_str()))
        .ok_or_else(|| invalid("The review selection is stale or unavailable. Inspect this PDF again."))?;
    if note.text == edit.text {
        return Err(invalid("Enter a change to the review note."));
    }
    let mut changed = engine.edit_native_comment(&info.id, EditNativeCommentRequest {
        page_index: index,
        annotation_index: note.annotation_index,
        expected_text: note.text.clone(),
        text: edit.text.clone(),
        position: None,
        color: None,
    })?;
    // Native source replacement keeps overlay ownership with the caller.
    for (page, old_page) in changed.pages.iter_mut().zip(&info.pages) {
        page.overlays.clone_from(&old_page.overlays);
    }
    text_preview::publish(engine, info, PageContentReplacement {
        document: changed,
        page_indices: (0..info.pages.len()).collect(),
    }, text_preview::PreviewDescription {
        unchanged_input: None,
        source_fingerprint: hash,
        page: edit.page,
        selection_id: edit.selection_id,
        old_text: note.text,
        replacement: edit.text,
        substitute_font: None,
        paragraph: None,
        form: None,
        image: None,
    }, parent, password)
}

pub(super) fn verify_saved_notes(engine: &PdfEngine, candidate: &str, saved: &str) -> EngineResult<()> {
    fn links(notes: &[NativeComment]) -> HashMap<(usize, usize), usize> {
        notes.iter().enumerate().map(|(i, note)| ((note.page_index, note.annotation_index), i)).collect()
    }
    let before = engine.list_native_comments(candidate)?;
    let after = engine.list_native_comments(saved)?;
    let before_links = links(&before);
    let after_links = links(&after);
    if before.len() != after.len() || before.iter().zip(&after).any(|(old, saved)| {
        old.page_index != saved.page_index || old.text != saved.text
            || old.markup != saved.markup || old.author != saved.author || old.subject != saved.subject
            || old.bounds != saved.bounds || old.color != saved.color || old.on_page != saved.on_page
            || old.reply_to.and_then(|index| before_links.get(&(old.page_index, index)))
                != saved.reply_to.and_then(|index| after_links.get(&(saved.page_index, index)))
    }) {
        return Err(invalid("The saved PDF could not preserve its review notes or reply links."));
    }
    Ok(())
}
