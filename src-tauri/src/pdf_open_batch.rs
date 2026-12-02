//! Holds paths supplied by the native picker or the process launcher.
//! The WebView only receives a batch ID.
use crate::{OpenOutcome, PdfEngine};
use std::{
    collections::{HashMap, VecDeque},
    ffi::OsString,
    path::PathBuf,
    sync::{Arc, Mutex},
    time::{Duration, Instant},
};
use tauri::{State, Window};

const MAX_FILES: usize = 16;
const MAX_SELECTIONS: usize = 8;
const LIFETIME: Duration = Duration::from_secs(10 * 60);

struct Batch {
    owner: String,
    paths: VecDeque<PathBuf>,
    touched: Instant,
}

#[derive(Clone, Default)]
pub(crate) struct PdfOpenBatches {
    batches: Arc<Mutex<HashMap<String, Batch>>>,
    startup: Arc<Mutex<Vec<PathBuf>>>,
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct PickedBatch {
    batch_id: String,
    count: usize,
}

impl PdfOpenBatches {
    pub(crate) fn with_startup_paths(args: impl IntoIterator<Item = OsString>) -> Self {
        let paths = args.into_iter().take(MAX_FILES + 1).map(PathBuf::from).collect();
        Self { startup: Arc::new(Mutex::new(paths)), ..Self::default() }
    }

    fn startup_pending(&self, owner: &str) -> Result<bool, String> {
        if owner != "main" {
            return Ok(false);
        }
        Ok(!self.startup.lock().map_err(|_| "Launch PDF selection is unavailable.")?.is_empty())
    }

    fn take_startup(&self, owner: &str) -> Result<Option<PickedBatch>, String> {
        if owner != "main" {
            return Ok(None);
        }
        let paths = std::mem::take(&mut *self.startup.lock().map_err(|_| "Launch PDF selection is unavailable.")?);
        if paths.is_empty() {
            return Ok(None);
        }
        self.register(owner, paths).map(Some)
    }

    fn register(&self, owner: &str, paths: Vec<PathBuf>) -> Result<PickedBatch, String> {
        let count = paths.len();
        if !(1..=MAX_FILES).contains(&count) {
            return Err(format!("Select between 1 and {MAX_FILES} PDFs."));
        }
        let mut batches = self.batches.lock().map_err(|_| "PDF selection is unavailable.")?;
        batches.retain(|_, batch| batch.touched.elapsed() < LIFETIME);
        if batches.len() >= MAX_SELECTIONS {
            return Err("Too many active PDF selections. Finish or cancel another selection.".into());
        }
        let batch_id = uuid::Uuid::new_v4().to_string();
        batches.insert(batch_id.clone(), Batch { owner: owner.into(), paths: paths.into(), touched: Instant::now() });
        Ok(PickedBatch { batch_id, count })
    }

    fn next(&self, owner: &str, id: &str) -> Result<PathBuf, String> {
        let mut batches = self.batches.lock().map_err(|_| "PDF selection is unavailable.")?;
        batches.retain(|_, batch| batch.touched.elapsed() < LIFETIME);
        let batch = batches.get_mut(id).filter(|batch| batch.owner == owner)
            .ok_or("This PDF selection is no longer available. Choose the files again.")?;
        let path = batch.paths.pop_front().ok_or("There are no more files in this PDF selection.")?;
        if batch.paths.is_empty() {
            batches.remove(id);
        } else {
            batch.touched = Instant::now();
        }
        Ok(path)
    }

    fn release(&self, owner: &str, id: &str) -> Result<(), String> {
        let mut batches = self.batches.lock().map_err(|_| "PDF selection is unavailable.")?;
        if batches.get(id).is_some_and(|batch| batch.owner == owner) {
            batches.remove(id);
        }
        Ok(())
    }

    pub(crate) fn abandon(&self, owner: &str) {
        if let Ok(mut batches) = self.batches.lock() {
            batches.retain(|_, batch| batch.owner != owner);
        }
        if owner == "main" {
            if let Ok(mut paths) = self.startup.lock() {
                paths.clear();
            }
        }
    }
}

#[tauri::command]
pub(crate) fn startup_pdf_batch_pending(window: Window, batches: State<'_, PdfOpenBatches>) -> Result<bool, String> {
    batches.startup_pending(window.label())
}

#[tauri::command]
pub(crate) fn take_startup_pdf_batch(window: Window, batches: State<'_, PdfOpenBatches>) -> Result<Option<PickedBatch>, String> {
    batches.take_startup(window.label())
}

#[tauri::command]
pub(crate) async fn pick_pdf_batch(window: Window, batches: State<'_, PdfOpenBatches>) -> Result<Option<PickedBatch>, String> {
    let owner = window.label().to_owned();
    let dialog = rfd::FileDialog::new().set_parent(&window).set_title("Open PDFs").add_filter("PDF documents", &["pdf"]);
    let batches = batches.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        dialog.pick_files().map(|paths| batches.register(&owner, paths)).transpose()
    }).await.map_err(|error| format!("Open dialog failed: {error}"))?
}

#[tauri::command]
pub(crate) async fn open_pdf_batch_next(window: Window, batches: State<'_, PdfOpenBatches>, engine: State<'_, PdfEngine>, batch_id: String) -> Result<OpenOutcome, String> {
    let path = batches.next(window.label(), &batch_id)?;
    let engine = engine.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        let name = path.file_name().unwrap_or_default().to_string_lossy();
        engine.begin_open_document(&path).map_err(|error| format!("{name}: {error}"))
    }).await.map_err(|error| format!("Open task failed: {error}"))?
}

#[tauri::command]
pub(crate) fn release_pdf_batch(window: Window, batches: State<'_, PdfOpenBatches>, batch_id: String) -> Result<(), String> {
    batches.release(window.label(), &batch_id)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn startup_paths_are_claimed_once_in_the_main_window() {
        let paths = ["first PDF.pdf", "deuxième document.pdf"].map(OsString::from);
        let batches = PdfOpenBatches::with_startup_paths(paths.clone());
        assert!(batches.startup_pending("main").unwrap());
        assert!(!batches.startup_pending("other").unwrap());
        assert!(batches.take_startup("other").unwrap().is_none());
        let picked = batches.take_startup("main").unwrap().unwrap();
        assert_eq!(picked.count, 2);
        assert!(batches.take_startup("main").unwrap().is_none());
        assert!(batches.next("other", &picked.batch_id).is_err());
        for path in paths {
            assert_eq!(batches.next("main", &picked.batch_id).unwrap(), PathBuf::from(path));
        }
        assert!(batches.next("main", &picked.batch_id).is_err());
    }

    #[test]
    fn oversized_launch_selection_is_refused_as_a_whole() {
        let paths = (0..MAX_FILES+3).map(|index| OsString::from(format!("{index}.pdf")));
        let batches = PdfOpenBatches::with_startup_paths(paths);
        assert!(batches.take_startup("main").is_err());
        assert!(!batches.startup_pending("main").unwrap());
    }
}
