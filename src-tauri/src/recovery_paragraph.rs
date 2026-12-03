//! The draft borrows the owning page's authenticated source snapshot.
use crate::types::{AnnotationRect, ParagraphAlignment};
use serde::{Deserialize, Serialize};
use serde_json::Value;

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(super) struct ParagraphDraft {
    tab_id: String,
    page_id: String,
    pub(super) source_id: String,
    page_index: usize,
    object_indices: Vec<usize>,
    checked_selection: String,
    text: String,
    #[serde(default, skip_serializing_if = "Option::is_none", deserialize_with = "present_runs")]
    mixed_runs: Option<Vec<SourceRun>>,
    #[serde(default, skip_serializing_if = "Option::is_none", deserialize_with = "present_substitute")]
    substitute_font: Option<SubstituteFont>,
    bounds: AnnotationRect,
    alignment: ParagraphAlignment,
    line_spacing: f64,
    automatic_fit: bool,
    needs_fit: bool,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct SourceRun {
    text: String,
    style_id: usize,
}

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct SubstituteFont {
    digest: String,
    // UTF-16 offsets into the draft text, as used by the paragraph editor.
    ranges: Vec<[usize; 2]>,
}

fn present_substitute<'de, D: serde::Deserializer<'de>>(deserializer: D) -> Result<Option<SubstituteFont>, D::Error> {
    SubstituteFont::deserialize(deserializer).map(Some)
}

fn present_runs<'de, D: serde::Deserializer<'de>>(deserializer: D) -> Result<Option<Vec<SourceRun>>, D::Error> {
    Vec::deserialize(deserializer).map(Some)
}

fn valid_mixed_runs(runs: &[SourceRun], mut text: &str) -> bool {
    if !(2..=4096).contains(&runs.len()) {
        return false;
    }
    let mut previous_style = None;
    for run in runs {
        if run.text.is_empty() || run.style_id > 1 || previous_style == Some(run.style_id) {
            return false;
        }
        let Some(rest) = text.strip_prefix(run.text.as_str()) else {
            return false;
        };
        text = rest;
        previous_style = Some(run.style_id);
    }
    text.is_empty()
}

impl ParagraphDraft {
    pub(super) fn validate(&self, workspace: &Value) -> Result<(), String> {
        let owner = workspace["tabs"].as_array().into_iter().flatten()
            .find(|tab| tab["id"].as_str() == Some(&self.tab_id))
            .and_then(|tab| tab["document"]["pages"].as_array())
            .and_then(|pages| pages.iter().find(|page| page["id"].as_str() == Some(&self.page_id)));
        if !owner.is_some_and(|page| page["sourceId"].as_str() == Some(&self.source_id)
            && page["pageIndex"].as_u64() == Some(self.page_index as u64)) {
            return Err("Recovered paragraph draft does not match its owning page and source".into());
        }
        let bounds = &self.bounds;
        if self.object_indices.is_empty() || self.object_indices.len() > 64
            || self.object_indices.windows(2).any(|pair| pair[0] >= pair[1])
            || self.object_indices.iter().any(|index| *index as u64 > u32::MAX as u64)
            || self.checked_selection.is_empty() || self.checked_selection.len() > 16 * 1024
            || self.text.len() > 4096
            || ![bounds.x, bounds.y, bounds.width, bounds.height].iter().all(|v| v.is_finite())
            || bounds.x < 0.0 || bounds.y < 0.0 || bounds.width <= 0.0 || bounds.height <= 0.0
            || !(0.6..=3.0).contains(&self.line_spacing) {
            return Err("Recovered paragraph draft exceeds its limits or has invalid layout".into());
        }
        if self.mixed_runs.as_ref().is_some_and(|runs| !valid_mixed_runs(runs, &self.text)) {
            return Err("Recovered paragraph draft has invalid source style runs".into());
        }
        if let Some(font) = &self.substitute_font {
            let text_length = self.text.encode_utf16().count();
            if self.mixed_runs.is_some() || font.digest.len() != 64
                || !font.digest.bytes().all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
                || font.ranges.is_empty() || font.ranges.len() > text_length
                || font.ranges.iter().any(|[start, end]| start >= end || *end > text_length)
                || font.ranges.windows(2).any(|pair| pair[0][1] >= pair[1][0])
            {
                return Err("Recovered paragraph draft has invalid substitute font ranges or digest".into());
            }
        }
        Ok(())
    }
}
