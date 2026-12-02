//! Group one line using stable, source-bound page text selections.
use super::{inspection, invalid, original_snapshot::OriginalSnapshot, text_preview};
use crate::{DocumentInfo, EngineResult, PdfEngine};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::path::Path;

pub(crate) const STYLE_MISMATCH_REASON: &str = "text_group_style_mismatch";
pub(crate) const MERGE_UNAVAILABLE_REASON: &str = "text_group_merge_unavailable";
pub(crate) const CLI_PARAGRAPH_HINT: &str =
    "Use inspect-paragraph with an original selection ID and review the suggested paragraph before previewing.";
pub(crate) const MCP_PARAGRAPH_HINT: &str =
    "Use folio_inspect_paragraph with an original selection ID and review the suggested paragraph before previewing.";

pub(crate) fn refusal_message(reason: &str) -> Option<&'static str> {
    match reason {
        STYLE_MISMATCH_REASON => Some(crate::engine::GROUP_STYLE_MISMATCH_MESSAGE),
        MERGE_UNAVAILABLE_REASON => Some(crate::engine::GROUP_MERGE_UNAVAILABLE_MESSAGE),
        _ => None,
    }
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(crate) struct GroupEdit {
    page: u32,
    selection_ids: Vec<String>,
    replacement: String,
}

pub(super) fn valid_selection(id: &str) -> bool {
    id.strip_prefix("group-text-v1-")
        .is_some_and(text_preview::valid_hash)
}

pub(super) fn valid_payload(page: u32, text: &str) -> bool {
    (1..=10_000).contains(&page)
        && text.len() <= 4096
        && !text.trim().is_empty()
        && !text
            .chars()
            .any(|c| c.is_control() || matches!(c, '\u{2028}' | '\u{2029}'))
}

impl GroupEdit {
    pub(crate) fn validate(&self) -> EngineResult<()> {
        validate_members(&self.selection_ids)?;
        if !valid_payload(self.page, &self.replacement) {
            return Err(invalid("Choose a valid page and a nonblank single-line replacement up to 4096 UTF-8 bytes."));
        }
        Ok(())
    }

    pub(super) fn read(path: &Path) -> EngineResult<Self> {
        let bytes = text_preview::read_bounded(path, 32 * 1024)?;
        let edit: Self = serde_json::from_slice(&bytes)
            .map_err(|_| invalid("The group edit request must match the declared JSON schema."))?;
        edit.validate()?;
        Ok(edit)
    }
}

pub(crate) fn validate_members(ids: &[String]) -> EngineResult<()> {
    if !(2..=8).contains(&ids.len())
        || ids.iter().enumerate().any(|(index, id)| {
            !text_preview::valid_selection(id) || ids[..index].contains(id)
        })
    {
        return Err(invalid("Choose two to eight distinct page-text selections."));
    }
    Ok(())
}

fn group_id(ids: &[String]) -> String {
    let mut digest = Sha256::new();
    digest.update(b"folio-group-text-selection-v1\0");
    for id in ids {
        digest.update(id.as_bytes());
    }
    format!("group-text-v1-{}", text_preview::hex(&digest.finalize()))
}

pub(super) fn inspect(
    engine: &PdfEngine,
    info: &DocumentInfo,
    page: u32,
    ids: &[String],
) -> EngineResult<Value> {
    validate_members(ids)?;
    let (indices, source_fingerprint) = inspection::resolve_group(engine, info, page, ids)?;
    let group = engine.inspect_occurrence_text_group(&info.id, page as usize - 1, &indices)?;
    let mut result = json!({
        "page": page,
        "sourceFingerprint": source_fingerprint,
        "selectionId": group_id(ids),
        "selectionIds": ids,
        "text": group.text,
        "fontName": group.font_name,
        "fontDisplayName": group.font_display_name,
        "fontSize": group.display_font_size.unwrap_or(group.font_size),
        "lineEditable": group.line_edit_refusal.is_none(),
    });
    if let Some(reason) = group.line_edit_refusal {
        result["lineEditRefusal"] = json!(reason);
        result["lineEditRefusalReason"] = json!(MERGE_UNAVAILABLE_REASON);
    }
    Ok(result)
}

pub(super) fn preview(
    engine: &PdfEngine,
    info: &DocumentInfo,
    edit: GroupEdit,
    parent: &Path,
    password: Option<&str>,
    original: &OriginalSnapshot,
) -> EngineResult<Value> {
    edit.validate()?;
    let (indices, source_fingerprint) =
        inspection::resolve_group(engine, info, edit.page, &edit.selection_ids)?;
    let page_index = edit.page as usize - 1;
    let order = (0..info.pages.len()).collect::<Vec<_>>();
    let (changed, old_text) = engine.replace_resolved_text_group(
        &info.id,
        &order,
        page_index,
        &indices,
        &edit.replacement,
    )?;
    let selection_id = group_id(&edit.selection_ids);
    text_preview::publish(
        engine,
        info,
        changed,
        text_preview::PreviewDescription {
            unchanged_input: (old_text == edit.replacement).then_some(original),
            source_fingerprint,
            page: edit.page,
            selection_id,
            old_text,
            replacement: edit.replacement,
            substitute_font: None,
            paragraph: None,
            form: None,
            image: None,
            comment_action: None,
        },
        parent,
        password,
    )
}
