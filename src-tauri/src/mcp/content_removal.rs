//! Session binding and final publication for reviewed Remove content.
use super::{
    config::{Config, Document},
    protocol,
};
use crate::{
    automation::{
        self,
        content_removal::{MAX_RECEIPT_BYTES, MULTI_PAGE_VERSION, SINGLE_PAGE_VERSION},
        text_preview::valid_hash,
    },
    pdf_output::NewPdfOutput,
    EngineError,
};
use serde::Deserialize;
use serde_json::{json, Value};
use std::{
    fs::{self, Metadata},
    os::unix::fs::MetadataExt,
    path::{Path, PathBuf},
    process::Command,
};

#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub(super) struct ExportArguments {
    pub document_id: String,
    review_id: String,
    acknowledge_review_sha256: String,
    #[serde(default)]
    acknowledge_expansion: bool,
    #[serde(default)]
    acknowledge_metadata_omissions: bool,
    filename: String,
}

impl ExportArguments {
    pub fn valid(&self) -> bool {
        self.review_id
            .strip_prefix("removal-review-")
            .is_some_and(|id| id.len() == 32 && id.bytes().all(lowercase_hex))
            && valid_hash(&self.acknowledge_review_sha256)
            && self.filename.len() <= 127
            && self.filename.ends_with(".pdf")
            && self
                .filename
                .as_bytes()
                .first()
                .is_some_and(u8::is_ascii_alphanumeric)
            && self.filename.bytes().all(|byte| {
                byte.is_ascii_alphanumeric() || matches!(byte, b'.' | b'_' | b'-' | b' ')
            })
    }
}

fn lowercase_hex(byte: u8) -> bool {
    byte.is_ascii_digit() || (b'a'..=b'f').contains(&byte)
}

pub(super) struct Review {
    id: String,
    receipt: Value,
    envelope: Vec<u8>,
}

pub(super) fn retain_review(
    document: &mut Document,
    receipt: Value,
    id: Value,
    modern: bool,
) -> Value {
    let envelope = automation::success_envelope("review-content-removal", receipt.clone());
    let envelope = format!("{envelope}\n").into_bytes();
    let version = &receipt["exportReviewVersion"];
    if !matches!(version.as_u64(), Some(n) if n == u64::from(SINGLE_PAGE_VERSION) || n == u64::from(MULTI_PAGE_VERSION))
        || receipt["request"]["version"] != *version
        || !receipt["reviewSha256"].as_str().is_some_and(valid_hash)
        || !receipt["sourceSha256"].as_str().is_some_and(valid_hash)
        || !receipt["candidateSha256"].as_str().is_some_and(valid_hash)
        || !receipt["acknowledgmentRequired"]["expansionBeyondMarks"].is_boolean()
        || !receipt["acknowledgmentRequired"]["metadataOmissions"].is_boolean()
        || envelope.len() as u64 > MAX_RECEIPT_BYTES
    {
        return protocol::tool_error(
            id,
            modern,
            "worker_failed",
            "The content removal worker returned an invalid receipt.",
        );
    }
    let review_id = match &document.removal_review {
        Some(review) if review.receipt == receipt => review.id.clone(),
        _ => format!("removal-review-{}", uuid::Uuid::new_v4().simple()),
    };
    let reply = protocol::tool_result(
        id,
        modern,
        json!({"reviewId":review_id,"receipt":receipt}),
        false,
    );
    if protocol::content_removal_reply_fits(&reply) {
        document.removal_review = Some(Review {
            id: review_id,
            receipt,
            envelope,
        });
    }
    protocol::content_removal_wire_reply(reply)
}

pub(super) struct Export {
    arguments: ExportArguments,
    output: NewPdfOutput,
    candidate_sha256: String,
    source_path: PathBuf,
    source_metadata: Metadata,
}

const FILE_ERROR: &str = "The PDF output could not be staged or published. Check the configured directory and permissions.";
const STALE_SOURCE: &str =
    "The reviewed document snapshot changed. Run a new content removal review.";

impl Export {
    pub fn prepare(
        config: &Config,
        document: usize,
        arguments: ExportArguments,
    ) -> Result<Self, EngineError> {
        let document = &config.documents[document];
        let review = document.removal_review.as_ref().filter(|review| {
            review.id == arguments.review_id && review.receipt["reviewSha256"] == arguments.acknowledge_review_sha256
        }).ok_or_else(|| invalid("Use the latest export-ready reviewId and its exact reviewSha256 for this documentId."))?;
        let required = &review.receipt["acknowledgmentRequired"];
        if required["expansionBeyondMarks"] == true && !arguments.acknowledge_expansion {
            return Err(invalid(
                "Acknowledge the reviewed expansion beyond the marks.",
            ));
        }
        if required["metadataOmissions"] == true && !arguments.acknowledge_metadata_omissions {
            return Err(invalid("Acknowledge the reviewed metadata omissions."));
        }

        let directory = config
            .removal_directory
            .as_ref()
            .ok_or_else(|| EngineError::Io(FILE_ERROR.into()))?;
        let output = NewPdfOutput::prepare(
            &config.output.join(&arguments.filename),
            directory
                .try_clone()
                .map_err(|error| EngineError::Io(error.to_string()))?,
        )?;
        let source_metadata =
            fs::symlink_metadata(&document.path).map_err(|_| invalid(STALE_SOURCE))?;
        if !source_metadata.is_file() || source_metadata.len() != document.bytes {
            return Err(invalid(STALE_SOURCE));
        }
        Ok(Self {
            arguments,
            output,
            candidate_sha256: review.receipt["candidateSha256"]
                .as_str()
                .unwrap()
                .to_owned(),
            source_path: document.path.clone(),
            source_metadata,
        })
    }

    pub fn configure_worker(
        &self,
        command: &mut Command,
        directory: &Path,
        document: &Document,
    ) -> Result<(), &'static str> {
        let review = document
            .removal_review
            .as_ref()
            .ok_or("The content removal review is unavailable.")?;
        let marks = review.receipt["request"].to_string();
        let marks_path = directory.join("marks.json");
        let receipt_path = directory.join("review.json");
        fs::write(&marks_path, marks)
            .and_then(|_| fs::write(&receipt_path, &review.envelope))
            .map_err(|_| "Cannot stage the checked content removal request.")?;
        command
            .arg("--request")
            .arg(marks_path)
            .arg("--review")
            .arg(receipt_path)
            .arg("--acknowledge-review")
            .arg(&self.arguments.acknowledge_review_sha256);
        if self.arguments.acknowledge_expansion {
            command.arg("--acknowledge-expansion");
        }
        if self.arguments.acknowledge_metadata_omissions {
            command.arg("--acknowledge-metadata-omissions");
        }
        Ok(())
    }

    pub fn stdout(&self) -> std::io::Result<fs::File> {
        self.output.file().try_clone()
    }

    pub fn complete(
        &self,
        result: Value,
        id: Value,
        modern: bool,
        permit_commit: impl FnOnce() -> bool,
    ) -> Option<Value> {
        let failure = |code, message| {
            Some(protocol::content_removal_wire_reply(protocol::tool_error(
                id.clone(),
                modern,
                code,
                message,
            )))
        };
        let bytes = result["bytes"]
            .as_u64()
            .filter(|n| (1..=crate::engine::MAX_SOURCE_BYTES).contains(n));
        let staged = self.output.file().metadata();
        if result["reviewSha256"] != self.arguments.acknowledge_review_sha256
            || result["sha256"] != self.candidate_sha256
            || !staged.is_ok_and(|meta| meta.nlink() == 0 && Some(meta.len()) == bytes)
        {
            return failure(
                "worker_failed",
                "The content removal worker did not stage the reviewed PDF.",
            );
        }
        if !fs::symlink_metadata(&self.source_path)
            .is_ok_and(|current| same_revision(&self.source_metadata, &current))
        {
            return failure("invalid_request", STALE_SOURCE);
        }
        let summary = automation::path_result(
            json!({
                "bytes": bytes, "sha256": self.candidate_sha256,
                "reviewId": self.arguments.review_id,
                "reviewSha256": self.arguments.acknowledge_review_sha256,
            }),
            "path",
            self.output.path(),
        );
        let reply = protocol::tool_result(id.clone(), modern, summary, false);
        if !protocol::content_removal_reply_fits(&reply) {
            return Some(protocol::content_removal_wire_reply(reply));
        }
        // The supervisor alone can link the inode. Once linkat succeeds, even
        // cancellation or loss of the reply leaves the committed copy intact.
        match self.output.publish_if(permit_commit) {
            Ok(true) => Some(reply),
            Ok(false) => None,
            Err(error) => {
                let (code, message) = publication_error(&error);
                failure(code, message)
            }
        }
    }
}

fn same_revision(before: &Metadata, current: &Metadata) -> bool {
    before.dev() == current.dev()
        && before.ino() == current.ino()
        && before.len() == current.len()
        && (before.mtime(), before.mtime_nsec()) == (current.mtime(), current.mtime_nsec())
        && (before.ctime(), before.ctime_nsec()) == (current.ctime(), current.ctime_nsec())
}

fn invalid(message: &str) -> EngineError {
    EngineError::InvalidRequest(message.into())
}

pub(super) fn publication_error(error: &EngineError) -> (&'static str, &str) {
    match error {
        EngineError::InvalidRequest(message) => ("invalid_request", message),
        _ => ("io_error", FILE_ERROR),
    }
}
