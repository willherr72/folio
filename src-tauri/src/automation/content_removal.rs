//! One-shot review using the desktop's private, owned content-removal preview.
use super::{invalid, selected, text_preview::read_bounded, Source};
use crate::engine::{TextRedactionMark, TextRedactionRect};
use crate::{EngineError, EngineResult, ExportRequest, PdfEngine};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::path::Path;

pub(crate) const MAX_REQUEST_BYTES: u64 = 16 * 1024;
pub(crate) const MAX_MARKS: usize = 64;
pub(crate) const MAX_PAGES: usize = 1000;
// Match the viewport requested by the desktop removal dialog.
const REVIEW_WIDTH: u32 = 900;
pub(crate) const REFUSED: &str = "Content removal could not be verified for this PDF and these marks.";
pub(crate) const SUBSAMPLED_JPEG_REASON: &str = "content-removal-subsampled-jpeg";

#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct ReviewRequest {
    version: u8,
    marks: Vec<Mark>,
}

#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
struct Mark {
    page: usize,
    rect: TextRedactionRect,
}

impl ReviewRequest {
    pub(crate) fn valid_mcp_arguments(&self) -> bool {
        self.version == 1
            && (1..=MAX_MARKS).contains(&self.marks.len())
            && self.marks.iter().all(|mark| {
                (1..=MAX_PAGES).contains(&mark.page) && mark.rect.valid_area()
            })
    }
}

pub(super) fn review(
    engine: &PdfEngine,
    input: &Path,
    request_file: &Path,
    password: Option<&str>,
) -> EngineResult<Value> {
    let bytes = read_bounded(request_file, MAX_REQUEST_BYTES)?;
    let request: ReviewRequest = serde_json::from_slice(&bytes)
        .map_err(|_| invalid("Content removal request does not match the version 1 schema."))?;
    if request.version != 1
        || !(1..=MAX_MARKS).contains(&request.marks.len())
        || request.marks.iter().any(|mark| mark.page == 0)
    {
        return Err(invalid(
            "Use version 1 with 1 to 64 marks and 1-based page numbers.",
        ));
    }

    // The normal open path reads immutable source bytes without a disk snapshot.
    let info = match password {
        Some(password) => engine.open_document_with_password(input, password),
        None => engine.open_document(input),
    }
    .map_err(|error| match error {
        EngineError::InvalidRequest(_) => invalid(REFUSED),
        EngineError::Io(_) => EngineError::Io("The source PDF could not be read.".into()),
        EngineError::Pdfium(_) => EngineError::Pdfium("The source PDF could not be opened.".into()),
        error => error,
    })?;
    let source = Source { engine, info };
    if !(1..=MAX_PAGES).contains(&source.info.pages.len())
        || source.info.bookmark_error.is_some()
        || request
            .marks
            .iter()
            .any(|mark| mark.page > source.info.pages.len())
    {
        return Err(invalid(REFUSED));
    }
    let marks: Vec<_> = request
        .marks
        .into_iter()
        .map(|mark| TextRedactionMark {
            page_index: mark.page - 1,
            rect: mark.rect,
        })
        .collect();
    let export = ExportRequest {
        pages: selected(&source.info, None)?,
        flatten: false,
    };
    let owner = engine.begin_text_redaction_session()?;
    let result = review_owned(engine, &owner, export, &marks);
    let released = engine.release_text_redaction_owner(&owner);
    let result = result.map_err(|error| match error {
        EngineError::ContentRemovalSubsampledJpeg
        | EngineError::PermissionDenied(_)
        | EngineError::WorkerStopped => error,
        _ => invalid(REFUSED),
    })?;
    released?;
    Ok(result)
}

fn review_owned(
    engine: &PdfEngine,
    owner: &str,
    export: ExportRequest,
    marks: &[TextRedactionMark],
) -> EngineResult<Value> {
    let source = engine.prepare_text_redaction_source(owner, export, None)?;
    let source_id = &source.document.id;
    let preview = engine.preview_content_redaction(owner, source_id, marks)?;
    let expansion = preview.pages.iter().any(|page| page.extends_beyond_marks);
    let mut pages = Vec::with_capacity(preview.pages.len());
    for page in preview.pages {
        // Run the same disclosure-mask and raster-diff checks as desktop,
        // including its render budgets. Drop each comparison within this call.
        engine.render_content_redaction(
            owner,
            source_id,
            Some(&preview.preview_id),
            page.page_index,
            REVIEW_WIDTH,
        )?;
        pages.push(json!({
            "page": page.page_index + 1,
            "width": page.width,
            "height": page.height,
            "removedCharacters": page.removed_characters,
            "removedPaths": page.removed_paths,
            "affectedImages": page.affected_images,
            "removedImagePixels": page.removed_image_pixels,
            "extendsBeyondMarks": page.extends_beyond_marks,
            "extent": page.extent,
        }));
    }
    Ok(json!({
        "removedCharacters": preview.removed_characters,
        "removedPaths": preview.removed_paths,
        "affectedImages": preview.affected_images,
        "acknowledgmentRequired": {
            "expansionBeyondMarks": expansion,
            "metadataOmissions": !preview.omitted_metadata.is_empty(),
        },
        "omittedMetadata": preview.omitted_metadata,
        "pages": pages,
    }))
}
