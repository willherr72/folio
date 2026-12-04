//! One-shot review and export using the desktop's private content-removal transaction.
use super::{
    content_removal_pages, ensure_absent, invalid, io, selected, success_envelope,
    text_preview::{copy_hash, hex, read_bounded},
    Source,
};
use crate::engine::{TextRedactionMark, TextRedactionRect};
use crate::{EngineError, EngineResult, ExportRequest, PdfEngine};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{collections::BTreeSet, path::Path, sync::Arc};

pub(crate) const MAX_REQUEST_BYTES: u64 = 16 * 1024;
pub(crate) const MAX_MARKS: usize = 64;
const SINGLE_PAGE_VERSION: u8 = 1;
const MULTI_PAGE_VERSION: u8 = 2;
pub(crate) const MAX_PAGES: usize = 1000;
// Match the viewport requested by the desktop removal dialog.
const REVIEW_WIDTH: u32 = 900;
pub(crate) const MAX_RECEIPT_BYTES: u64 = 32 * 1024;
const STALE: &str =
    "The reviewed source, marks, or result changed. Run a new content removal review.";
pub(crate) const REFUSED: &str =
    "Content removal could not be verified for this PDF and these marks.";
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
        self.version == SINGLE_PAGE_VERSION
            && (1..=MAX_MARKS).contains(&self.marks.len())
            && self
                .marks
                .iter()
                .all(|mark| (1..=MAX_PAGES).contains(&mark.page) && mark.rect.valid_area())
    }

    fn read(path: &Path) -> EngineResult<Self> {
        let bytes = read_bounded(path, MAX_REQUEST_BYTES)?;
        let mut request: Self = serde_json::from_slice(&bytes)
            .map_err(|_| invalid("Content removal request does not match the marks schema."))?;
        if !matches!(request.version, SINGLE_PAGE_VERSION | MULTI_PAGE_VERSION)
            || !(1..=MAX_MARKS).contains(&request.marks.len())
            || request.marks.iter().any(|mark| mark.page == 0)
        {
            return Err(invalid(
                "Use version 1 or 2 with 1 to 64 marks and 1-based page numbers.",
            ));
        }
        for mark in &mut request.marks {
            // JSON spelling and signed zero do not change the displayed marks.
            mark.rect.x += 0.0;
            mark.rect.y += 0.0;
        }
        Ok(request)
    }
}

pub(crate) struct Approval<'a> {
    pub receipt: &'a Path,
    pub sha256: &'a str,
    pub expansion: bool,
    pub metadata: bool,
}

struct CheckedPreview {
    preview_id: String,
    candidate_id: String,
    summary: Value,
}

pub(super) fn review(
    engine: &PdfEngine,
    input: &Path,
    request_file: &Path,
    password: Option<&str>,
    for_export: bool,
) -> EngineResult<Value> {
    let request = ReviewRequest::read(request_file)?;
    if request.version == MULTI_PAGE_VERSION && !for_export {
        return Err(invalid(
            "Version 2 content removal review requires --for-export.",
        ));
    }
    with_preview(
        engine,
        input,
        password,
        &request,
        for_export,
        |source, _, checked| {
            if !for_export {
                return Ok(checked.summary);
            }
            let receipt = receipt(source, &request, checked)?;
            check_current(input, request_file, &receipt)?;
            Ok(receipt)
        },
    )
}

pub(super) fn export(
    engine: &PdfEngine,
    input: &Path,
    request_file: &Path,
    password: Option<&str>,
    approval: Approval<'_>,
    output: &Path,
) -> EngineResult<Value> {
    if !output
        .extension()
        .is_some_and(|ext| ext.eq_ignore_ascii_case("pdf"))
    {
        return Err(invalid(
            "Content removal output must use the .pdf extension.",
        ));
    }
    let parent = output
        .parent()
        .filter(|p| !p.as_os_str().is_empty())
        .unwrap_or(Path::new("."));
    let parent = parent.canonicalize().map_err(io)?;
    let name = output
        .file_name()
        .ok_or_else(|| invalid("Choose a PDF output filename."))?;
    let output = parent.join(name);
    ensure_absent(&output)?;
    export_checked(
        engine,
        input,
        request_file,
        password,
        approval,
        true,
        |receipt, bytes, check| {
            let result = super::path_result(
                json!({"bytes": bytes.len(), "reviewSha256": receipt["reviewSha256"]}),
                "path",
                &output,
            );
            crate::pdf_output::publish_new_checked(&output, bytes, check)?;
            Ok(result)
        },
    )
}

#[cfg(target_os = "linux")]
pub(crate) fn stage(
    engine: &PdfEngine,
    input: &Path,
    request_file: &Path,
    password: Option<&str>,
    approval: Approval<'_>,
) -> EngineResult<Value> {
    use std::os::{fd::AsFd, unix::fs::MetadataExt};

    // The supervisor passes its anonymous destination inode as stdout.
    // Never send candidate bytes to a terminal, pipe, or named file.
    let file = std::fs::File::from(std::io::stdout().as_fd().try_clone_to_owned().map_err(io)?);
    let metadata = file.metadata().map_err(io)?;
    if !metadata.is_file() || metadata.nlink() != 0 || metadata.len() != 0 {
        return Err(invalid(
            "The content removal worker requires an empty anonymous output file.",
        ));
    }
    export_checked(
        engine,
        input,
        request_file,
        password,
        approval,
        false,
        |receipt, bytes, check| {
            crate::pdf_output::write_checked_pdf(&file, bytes)?;
            check()?;
            Ok(json!({
                "bytes": bytes.len(),
                "reviewSha256": receipt["reviewSha256"],
                "sha256": receipt["candidateSha256"],
            }))
        },
    )
}

fn export_checked(
    engine: &PdfEngine,
    input: &Path,
    request_file: &Path,
    password: Option<&str>,
    approval: Approval<'_>,
    allow_multi_page: bool,
    finish: impl FnOnce(&Value, &[u8], &dyn Fn() -> EngineResult<()>) -> EngineResult<Value>,
) -> EngineResult<Value> {
    let supplied = read_bounded(approval.receipt, MAX_RECEIPT_BYTES)?;
    let request = ReviewRequest::read(request_file)?;
    if !allow_multi_page && request.version != SINGLE_PAGE_VERSION {
        return Err(invalid(
            "Reviewed content removal export requires a one-page PDF.",
        ));
    }
    let (receipt, bytes) = with_preview(
        engine,
        input,
        password,
        &request,
        true,
        |source, owner, checked| {
            let preview_id = checked.preview_id.clone();
            let receipt = receipt(source, &request, checked)?;
            verify_approval(&receipt, &supplied, &approval)?;
            let applied = engine
                .apply_text_redaction_preview(owner, &preview_id)
                .map_err(native_refusal)?;
            let applied = Source {
                engine,
                info: applied,
            };
            let bytes = engine
                .source_bytes(&applied.info.id)
                .map_err(native_refusal)?;
            if receipt["candidateSha256"] != digest(&bytes) {
                return Err(invalid(STALE));
            }
            Ok((receipt, bytes))
        },
    )?;
    finish(&receipt, &bytes, &|| {
        check_current(input, request_file, &receipt)?;
        if read_bounded(approval.receipt, MAX_RECEIPT_BYTES)? != supplied {
            return Err(invalid(STALE));
        }
        Ok(())
    })
}

fn receipt(
    source: &Source<'_>,
    request: &ReviewRequest,
    checked: CheckedPreview,
) -> EngineResult<Value> {
    let mut summary = checked.summary;
    summary["exportReviewVersion"] = json!(request.version);
    summary["request"] = json!(request);
    summary["sourceSha256"] = json!(source_hash(source.engine, &source.info.id)?);
    summary["candidateSha256"] = json!(source_hash(source.engine, &checked.candidate_id)?);
    summary["reviewSha256"] = json!(digest(summary.to_string().as_bytes()));
    Ok(summary)
}

fn digest(bytes: &[u8]) -> String {
    hex(&Sha256::digest(bytes))
}

fn source_hash(engine: &PdfEngine, id: &str) -> EngineResult<String> {
    let bytes: Arc<[u8]> = engine.source_bytes(id).map_err(native_refusal)?;
    Ok(digest(&bytes))
}

fn verify_approval(receipt: &Value, supplied: &[u8], approval: &Approval<'_>) -> EngineResult<()> {
    let envelope = success_envelope("review-content-removal", receipt.clone());
    if receipt["reviewSha256"] != approval.sha256 || supplied != format!("{envelope}\n").as_bytes()
    {
        return Err(invalid(STALE));
    }
    let required = &receipt["acknowledgmentRequired"];
    if required["expansionBeyondMarks"] == true && !approval.expansion {
        return Err(invalid(
            "Acknowledge the reviewed expansion beyond the marks.",
        ));
    }
    if required["metadataOmissions"] == true && !approval.metadata {
        return Err(invalid("Acknowledge the reviewed metadata omissions."));
    }
    Ok(())
}

fn check_current(input: &Path, request_file: &Path, receipt: &Value) -> EngineResult<()> {
    let input = input.canonicalize().map_err(|_| invalid(STALE))?;
    let proof = copy_hash(&input, crate::engine::MAX_SOURCE_BYTES, std::io::sink())
        .map_err(|_| invalid(STALE))?;
    let request = ReviewRequest::read(request_file).map_err(|_| invalid(STALE))?;
    if receipt["sourceSha256"] != proof.sha256 || receipt["request"] != json!(request) {
        return Err(invalid(STALE));
    }
    Ok(())
}

fn with_preview<T>(
    engine: &PdfEngine,
    input: &Path,
    password: Option<&str>,
    request: &ReviewRequest,
    for_export: bool,
    finish: impl FnOnce(&Source<'_>, &str, CheckedPreview) -> EngineResult<T>,
) -> EngineResult<T> {
    if for_export && !cfg!(target_os = "linux") {
        return Err(invalid("Reviewed content removal export requires Linux."));
    }
    if for_export && !engine.has_memory_only_sources() {
        return Err(invalid(
            "Reviewed content removal requires in-memory source storage.",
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
    let multi_page_marks = if request.version == MULTI_PAGE_VERSION {
        let pages: BTreeSet<_> = request.marks.iter().map(|mark| mark.page - 1).collect();
        if !(2..=content_removal_pages::MAX_DOCUMENT_PAGES).contains(&source.info.pages.len())
            || pages.len() < 2
        {
            return Err(invalid(
                "Version 2 requires 2 to 8 source pages and marks on at least two pages.",
            ));
        }
        Some(pages)
    } else {
        None
    };
    if for_export && multi_page_marks.is_none() && source.info.pages.len() != 1 {
        return Err(invalid(
            "Reviewed content removal export requires a one-page PDF.",
        ));
    }
    let marks: Vec<_> = request
        .marks
        .iter()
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
    let result = review_owned(
        &source,
        &owner,
        export,
        &marks,
        for_export,
        multi_page_marks.as_ref(),
    )
    .map_err(native_refusal)
    .and_then(|checked| finish(&source, &owner, checked));
    let released = engine.release_text_redaction_owner(&owner);
    let result = result?;
    released?;
    Ok(result)
}

fn native_refusal(error: EngineError) -> EngineError {
    match error {
        EngineError::ContentRemovalSubsampledJpeg
        | EngineError::PermissionDenied(_)
        | EngineError::WorkerStopped => error,
        _ => invalid(REFUSED),
    }
}

fn review_owned(
    original: &Source<'_>,
    owner: &str,
    export: ExportRequest,
    marks: &[TextRedactionMark],
    for_export: bool,
    multi_page_marks: Option<&BTreeSet<usize>>,
) -> EngineResult<CheckedPreview> {
    let engine = original.engine;
    let source = engine.prepare_text_redaction_source(owner, export, None)?;
    let source_id = &source.document.id;
    let original_fingerprints = if multi_page_marks.is_some() {
        let original_bytes = engine.source_bytes(&original.info.id)?;
        let prepared_bytes = engine.source_bytes(source_id)?;
        if prepared_bytes != original_bytes {
            return Err(invalid(REFUSED));
        }
        Some(content_removal_pages::source_fingerprints(
            &original_bytes,
            original.info.pages.len(),
        )?)
    } else {
        None
    };
    let preview = engine.preview_content_redaction(owner, source_id, marks)?;
    let mut unchanged = Vec::new();
    if let (Some(marked), Some(original_fingerprints)) = (multi_page_marks, original_fingerprints) {
        if !preview
            .pages
            .iter()
            .map(|page| page.page_index)
            .eq(marked.iter().copied())
            || preview.candidate.pages.len() != original.info.pages.len()
        {
            return Err(invalid(REFUSED));
        }
        let fingerprints = content_removal_pages::candidate_fingerprints(
            &engine.source_bytes(&preview.candidate.id)?,
        )?;
        if original_fingerprints.len() != original.info.pages.len()
            || fingerprints.len() != original_fingerprints.len()
        {
            return Err(invalid(REFUSED));
        }
        for (page, (before, after)) in original_fingerprints.iter().zip(&fingerprints).enumerate() {
            if marked.contains(&page) {
                continue;
            }
            if before != after {
                return Err(invalid(REFUSED));
            }
            // The native raster check uses an empty mask for unmarked pages.
            unchanged.push(json!({
                "page": page + 1,
                "contentSha256": hex(before),
                "checkedFootprint": checked_footprint(engine, owner, source_id, &preview.preview_id, page)?,
            }));
        }
    }
    let expansion = preview.pages.iter().any(|page| page.extends_beyond_marks);
    let mut pages = Vec::with_capacity(preview.pages.len());
    for page in preview.pages {
        let mut summary = json!({
            "page": page.page_index + 1,
            "width": page.width,
            "height": page.height,
            "removedCharacters": page.removed_characters,
            "removedPaths": page.removed_paths,
            "affectedImages": page.affected_images,
            "removedImagePixels": page.removed_image_pixels,
            "extendsBeyondMarks": page.extends_beyond_marks,
            "extent": page.extent,
        });
        if for_export {
            summary["checkedFootprint"] = checked_footprint(
                engine,
                owner,
                source_id,
                &preview.preview_id,
                page.page_index,
            )?;
        } else {
            engine.render_content_redaction(
                owner,
                source_id,
                Some(&preview.preview_id),
                page.page_index,
                REVIEW_WIDTH,
            )?;
        }
        pages.push(summary);
    }
    let mut summary = json!({
        "removedCharacters": preview.removed_characters,
        "removedPaths": preview.removed_paths,
        "affectedImages": preview.affected_images,
        "acknowledgmentRequired": {
            "expansionBeyondMarks": expansion,
            "metadataOmissions": !preview.omitted_metadata.is_empty(),
        },
        "omittedMetadata": preview.omitted_metadata,
        "pages": pages,
    });
    if multi_page_marks.is_some() {
        summary["unchangedPages"] = json!(unchanged);
    }
    Ok(CheckedPreview {
        preview_id: preview.preview_id,
        candidate_id: preview.candidate.id,
        summary,
    })
}

// Run the desktop disclosure-mask and raster-diff checks within its per-page
// render budget. Discard the rasters after binding their fingerprints.
fn checked_footprint(
    engine: &PdfEngine,
    owner: &str,
    source: &str,
    preview: &str,
    page: usize,
) -> EngineResult<Value> {
    let raster =
        engine.render_content_redaction(owner, source, Some(preview), page, REVIEW_WIDTH)?;
    Ok(json!({
        "rasterWidth": raster.width,
        "rasterHeight": raster.height,
        "mask": raster.checked_footprint.ok_or_else(|| invalid(REFUSED))?,
        "sourceRenderSha256": digest(&raster.source_png),
        "candidateRenderSha256": digest(raster.candidate_png.as_deref().ok_or_else(|| invalid(REFUSED))?),
    }))
}
