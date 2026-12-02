//! Inspection and preview of changes to native Review notes.
use super::{inspection::bounded_json, invalid, text_preview};
use crate::{AnnotationRect, DeleteNativeCommentRequest, DocumentInfo, EditNativeCommentRequest, EngineError, EngineResult, NativeComment, Overlay, PageContentReplacement, PdfEngine, ReplyNativeCommentRequest};
use crate::engine::native_comments::{normalize_comment_subject, CreateNativeCommentRequest};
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
#[serde(deny_unknown_fields)]
pub(crate) struct CommentPosition {
    x: f32,
    y: f32,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase", deny_unknown_fields)]
pub(crate) enum CommentAction {
    Create {
        text: String,
        position: CommentPosition,
        #[serde(default, skip_serializing_if = "Option::is_none", deserialize_with = "super::paragraph_preview::non_null")]
        author: Option<String>,
        #[serde(default, skip_serializing_if = "Option::is_none", deserialize_with = "super::paragraph_preview::non_null")]
        subject: Option<String>,
    },
    Reply {
        text: String,
        #[serde(default, skip_serializing_if = "Option::is_none", deserialize_with = "super::paragraph_preview::non_null")]
        author: Option<String>,
    },
    Remove {},
    SetSubject { subject: String },
}

impl CommentAction {
    pub(super) fn validate(&self) -> EngineResult<()> {
        if let Self::Reply { text, author } | Self::Create { text, author, .. } = self {
            if text.trim().is_empty() || text.len() > MAX_TEXT || text.contains('\0')
                || author.as_ref().is_some_and(|author| author.len() > MAX_TEXT || author.contains('\0'))
            {
                return Err(invalid("Enter nonblank review text and an optional author within their byte limits."));
            }
        }
        if let Self::Create { position, subject, .. } = self {
            if !position.x.is_finite() || !position.y.is_finite() || position.x<0.0 || position.y<0.0 {
                return Err(invalid("Choose a finite comment position inside the page."));
            }
            if let Some(subject) = subject {
                normalize_comment_subject(subject)?;
            }
        }
        if let Self::SetSubject { subject } = self {
            normalize_comment_subject(subject)?;
        }
        Ok(())
    }
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(crate) struct CommentEdit {
    pub page: u32,
    pub selection_id: String,
    #[serde(default, skip_serializing_if = "Option::is_none", deserialize_with = "super::paragraph_preview::non_null")]
    pub text: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none", deserialize_with = "super::paragraph_preview::non_null")]
    pub action: Option<CommentAction>,
}

impl CommentEdit {
    pub fn validate(&self) -> EngineResult<()> {
        match (&self.text, &self.action) {
            (Some(text), None) => validate_edit(self.page, &self.selection_id, text)?,
            (None, Some(action)) => {
                validate_edit(self.page, &self.selection_id, "")?;
                action.validate()?;
            }
            _ => return Err(invalid("Provide either replacement text or one review action.")),
        }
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

fn create_selection(hash: &str, page: u32) -> String {
    let mut digest = Sha256::new();
    digest.update(b"folio-comment-create-v1\0");
    digest.update(hash);
    digest.update(page.to_be_bytes());
    format!("comment-v1-{}", text_preview::hex(&digest.finalize()))
}

fn editable(note: &NativeComment) -> bool {
    note.reason.is_none() && note.text.len() <= MAX_TEXT && !note.text.contains('\0')
}

fn selection(hash: &str, page: u32, note: &NativeComment) -> Option<String> {
    if !editable(note) && !note.can_reply && note.delete_reason.is_some() {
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
    let mut response = json!({"page":page,"width":size.width,"height":size.height,
        "coordinateSpace":"displayed-page-points","offset":offset,"totalItems":total,
        "nextOffset":(end < total).then_some(end),"items":values});
    if info.protection.as_ref().is_none_or(|p| p.permissions.annotate) {
        response["createSelectionId"]=json!(create_selection(&hash,page));
    }
    bounded_json(&response, MAX_BODY).map_err(|_| invalid("Review inspection exceeds its response limit."))?;
    Ok(response)
}

pub(super) fn preview(
    engine: &PdfEngine,
    info: &DocumentInfo,
    mut edit: CommentEdit,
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
    if let Some(CommentAction::Reply { author, .. } | CommentAction::Create { author, .. }) = &mut edit.action {
        *author = author.as_deref().map(str::trim).filter(|value| !value.is_empty()).map(str::to_owned);
    }
    if let Some(CommentAction::SetSubject { subject }) = &mut edit.action {
        *subject = normalize_comment_subject(subject)?.to_owned();
    }
    if let Some(CommentAction::Create { subject, .. }) = &mut edit.action {
        *subject = subject.as_deref().map(normalize_comment_subject).transpose()?
            .filter(|value| !value.is_empty()).map(str::to_owned);
    }
    let stale = || invalid("The review selection is stale or unavailable. Inspect this PDF again.");
    let (mut changed, old_text, replacement) = if let Some(CommentAction::Create { text, position, author, subject }) = &edit.action {
        if edit.selection_id != create_selection(&hash,edit.page) {return Err(stale());}
        let changed=engine.create_native_comment(&info.id,CreateNativeCommentRequest {
            page_index:index,position:crate::Point{x:position.x,y:position.y},text:text.clone(),author:author.clone(),subject:subject.clone(),visible_bounds:None,rotation:0,
        })?;
        (changed,String::new(),String::new())
    } else {
        let note = engine.list_native_comments(&info.id)?.into_iter()
            .find(|note| note.page_index == index && selection(&hash, edit.page, note).as_deref() == Some(edit.selection_id.as_str()))
            .ok_or_else(stale)?;
        change_note(engine,&info.id,note,edit.text,&edit.action)?
    };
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
        old_text,
        replacement,
        substitute_font: None,
        paragraph: None,
        form: None,
        image: None,
        comment_action: edit.action,
    }, parent, password)
}

fn change_note(engine:&PdfEngine, source:&str, note:NativeComment, text:Option<String>, action:&Option<CommentAction>) -> EngineResult<(DocumentInfo,String,String)> {
    match (text, action) {
        (Some(text), None) => {
            if !editable(&note) {
                return Err(invalid("This review note is not eligible for text editing."));
            }
            if note.text == text {
                return Err(invalid("Enter a change to the review note."));
            }
            let changed = engine.edit_native_comment(source, EditNativeCommentRequest {
                page_index: note.page_index, annotation_index: note.annotation_index, expected_text: note.text.clone(),
                text: text.clone(), position: None, color: None, subject: None,
            })?;
            Ok((changed, note.text, text))
        }
        (None, Some(CommentAction::Reply { text, author })) => {
            let changed = engine.reply_native_comment(source, ReplyNativeCommentRequest {
                page_index: note.page_index, annotation_index: note.annotation_index, expected_text: note.text,
                text: text.clone(), author: author.clone(),
            })?;
            Ok((changed, String::new(), String::new()))
        }
        (None, Some(CommentAction::Remove {})) => {
            let changed = engine.delete_native_comment(source, DeleteNativeCommentRequest {
                page_index: note.page_index, annotation_index: note.annotation_index, expected_text: note.text,
            })?;
            Ok((changed, String::new(), String::new()))
        }
        (None, Some(CommentAction::SetSubject { subject })) => {
            if !editable(&note) || note.reply_to.is_some() {
                return Err(invalid("Choose an editable original review note or markup to change its subject."));
            }
            let new_subject = (!subject.is_empty()).then_some(subject.as_str());
            if new_subject == note.subject.as_deref() {
                return Err(invalid("Enter a change to the review subject."));
            }
            let changed = engine.edit_native_comment(source, EditNativeCommentRequest {
                page_index: note.page_index,
                annotation_index: note.annotation_index,
                expected_text: note.text.clone(),
                text: note.text,
                position: None,
                color: None,
                subject: Some(subject.clone()),
            })?;
            Ok((changed, String::new(), String::new()))
        }
        _ => Err(invalid("Provide either replacement text or one review action.")),
    }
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
