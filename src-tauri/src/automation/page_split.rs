//! Ordered editable split export for Linux automation.
use super::{
    invalid, io,
    page_organization::{check_cli_response, PageSelection, MAX_REQUEST},
    path_result,
    text_preview::read_bounded,
};
use crate::{
    image_export_folder::{open_export_parent, open_parent, same_entry},
    page_image_export::BATCH_BYTES,
    DocumentInfo, EngineResult, PageImageControl, PdfEngine, SplitPdfPart, SplitPdfRequest,
};
use rustix::fs::{self, RenameFlags};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    fs::{File, Permissions},
    os::unix::fs::PermissionsExt,
    path::{Path, PathBuf},
    sync::Arc,
};

#[derive(Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct SplitSelection {
    pub version: u8,
    pub groups: Vec<Vec<PageSelection>>,
}

impl SplitSelection {
    pub(crate) fn validate(&self) -> EngineResult<()> {
        if self.version != 1
            || !(1..=1_000).contains(&self.groups.len())
            || self.groups.iter().any(Vec::is_empty)
            || self.groups.iter().map(Vec::len).sum::<usize>() > 10_000
            || !self.groups.iter().flatten().all(PageSelection::valid)
        {
            return Err(invalid(
                "Use version 1 with 1 to 1,000 nonempty groups and at most 10,000 selected pages. Pages are 1-based, with rotations of 0, 90, 180 or 270 degrees.",
            ));
        }
        Ok(())
    }

    pub(super) fn read(path: &Path) -> EngineResult<Self> {
        let bytes = read_bounded(path, MAX_REQUEST)?;
        let request: Self = serde_json::from_slice(&bytes)
            .map_err(|_| invalid("PDF split JSON does not match the version 1 schema."))?;
        request.validate()?;
        Ok(request)
    }

    fn plan(&self, info: &DocumentInfo) -> EngineResult<SplitPdfRequest> {
        let mut pages = Vec::new();
        let mut parts = Vec::with_capacity(self.groups.len());
        for group in &self.groups {
            let start = pages.len();
            for page in group {
                pages.push(page.plan(info, pages.len())?);
            }
            parts.push(SplitPdfPart {
                start,
                end: pages.len(),
            });
        }
        Ok(SplitPdfRequest {
            pages,
            parts,
            bookmarks: None,
            metadata: None,
        })
    }
}

pub(crate) struct SplitOutput {
    path: PathBuf,
    parent: File,
}

impl SplitOutput {
    pub(crate) fn new(output: &Path) -> EngineResult<Self> {
        let name = output
            .file_name()
            .ok_or_else(|| invalid("Choose a new split output folder."))?;
        let parent_path = output
            .parent()
            .filter(|p| !p.as_os_str().is_empty())
            .unwrap_or(Path::new("."))
            .canonicalize()
            .map_err(io)?;
        let parent = open_export_parent(&parent_path)?;
        let path = parent_path.join(name);
        match fs::statat(&parent, name, fs::AtFlags::SYMLINK_NOFOLLOW) {
            Ok(_) => return Err(output_exists()),
            Err(rustix::io::Errno::NOENT) => {}
            Err(error) => return Err(io(error)),
        }
        Ok(Self { path, parent })
    }

    pub(crate) fn stage(&self) -> EngineResult<tempfile::TempDir> {
        tempfile::Builder::new()
            .prefix(".folio-split-worker-")
            .permissions(Permissions::from_mode(0o700))
            .tempdir_in(self.path.parent().unwrap())
            .map_err(io)
    }

    pub(crate) fn summary(&self, count: usize) -> Value {
        path_result(json!({ "count": count }), "folder", &self.path)
    }

    pub(crate) fn publish(&self, candidate: &Path) -> EngineResult<()> {
        let parent = self.path.parent().unwrap();
        let current = open_export_parent(parent)?;
        if !same_entry(
            &fs::fstat(&current).map_err(io)?,
            &fs::fstat(&self.parent).map_err(io)?,
        ) {
            return Err(io("Split destination changed before publication."));
        }
        let stage = open_parent(candidate.parent().unwrap())?;
        fs::renameat_with(
            &stage,
            candidate.file_name().unwrap(),
            &self.parent,
            self.path.file_name().unwrap(),
            RenameFlags::NOREPLACE,
        )
        .map_err(|error| {
            if error == rustix::io::Errno::EXIST {
                output_exists()
            } else {
                io(error)
            }
        })
    }
}

fn output_exists() -> crate::EngineError {
    invalid("The split output already exists. Choose a new folder.")
}

// Check the expected files in the private worker directory; never accept a path
// from the worker. The engine has already composed and synced every part.
pub(crate) fn verify_parts(folder: &Path, count: usize) -> EngineResult<()> {
    let bad_batch = || invalid("The split worker did not produce the expected PDF parts.");
    if !std::fs::symlink_metadata(folder).map_err(io)?.is_dir()
        || std::fs::read_dir(folder)
            .map_err(io)?
            .take(count + 1)
            .count()
            != count
    {
        return Err(bad_batch());
    }
    let mut remaining = BATCH_BYTES as u64;
    for index in 1..=count {
        let meta =
            std::fs::symlink_metadata(folder.join(format!("part-{index:04}.pdf"))).map_err(io)?;
        if !meta.is_file() || meta.len() == 0 || meta.len() > remaining {
            return Err(bad_batch());
        }
        remaining -= meta.len();
    }
    Ok(())
}

pub(super) fn export(
    engine: &PdfEngine,
    info: &DocumentInfo,
    selection: SplitSelection,
    output: &Path,
) -> EngineResult<Value> {
    let request = selection.plan(info)?;
    let output = SplitOutput::new(output)?;
    let summary = output.summary(request.parts.len());
    check_cli_response(
        &json!({"schemaVersion":1,"ok":true,"command":"split-pages","result":summary}),
    )?;
    let stage = output.stage()?;
    let result = engine
        .split_pdf(
            request,
            stage.path(),
            Arc::new(PageImageControl::new()),
            Arc::new(|_| {}),
        )?
        .ok_or_else(|| invalid("PDF split was cancelled."))?;
    output.publish(&result.folder)?;
    Ok(summary)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn split_publication_refuses_a_late_empty_directory_collision() {
        let root = tempfile::Builder::new()
            .permissions(Permissions::from_mode(0o700))
            .tempdir()
            .unwrap();
        let destination = root.path().join("split");
        let output = SplitOutput::new(&destination).unwrap();
        let stage = output.stage().unwrap();
        let candidate = stage.path().join("batch");
        std::fs::create_dir(&candidate).unwrap();
        std::fs::write(candidate.join("part-0001.pdf"), b"staged part").unwrap();
        std::fs::create_dir(&destination).unwrap();

        assert!(matches!(
            output.publish(&candidate),
            Err(crate::EngineError::InvalidRequest(_))
        ));
        assert_eq!(std::fs::read_dir(&destination).unwrap().count(), 0);
        assert!(candidate.join("part-0001.pdf").is_file());
        drop(stage);
        assert!(!candidate.exists());
        assert!(destination.is_dir());
    }
}
