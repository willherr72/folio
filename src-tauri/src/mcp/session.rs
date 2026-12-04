//! One session's native worker and private document/preview lifetimes.
use super::{
    config::Config,
    previews::PreviewStore,
    protocol::{self, Action, Call, Protocol},
    worker::Worker,
};
use serde_json::Value;

pub(super) struct Session {
    // Struct fields drop in declaration order: reap the worker before its inputs.
    active: Option<Worker>,
    previews: PreviewStore,
    config: Config,
    protocol: Protocol,
}
impl Session {
    pub fn new(config: Config) -> Self {
        Self {
            active: None,
            previews: PreviewStore::default(),
            config,
            protocol: Protocol::default(),
        }
    }
    pub fn prune(&mut self) {
        if self.active.is_none() {
            self.previews.prune();
        }
    }
    pub fn dispatch(&mut self, value: Value) -> Option<Value> {
        let image=protocol::image_request(&value);
        let content_removal = protocol::content_removal_request(&value);
        let reply=match self.protocol.dispatch(value, &self.config.documents) {
            Action::Reply(value) => Some(value),
            Action::Call {id,modern,call:Call::ListImages}=>Some(match protocol::image_result(id.clone(),modern,self.config.images.catalog()){Ok(value)=>value,Err(message)=>protocol::tool_error(id,modern,"limit_exceeded",message)}),
            Action::Call {id,modern,call:Call::ListFonts} => Some(protocol::tool_result(id,modern,self.config.fonts.catalog(),false)),
            Action::Call {
                id,
                modern,
                call: Call::List,
            } => {
                let mut result = self.config.list();
                result["previews"] = self.previews.list();
                Some(protocol::tool_result(id, modern, result, false))
            }
            Action::Call { id, modern, call } => self.call(id, modern, call),
            Action::Cancel(id) => {
                if self.active.as_ref().is_some_and(|w| w.id == id) {
                    drop(self.active.take());
                }
                None
            }
            Action::None => None,
        };
        if image {
            reply.map(protocol::image_wire_reply)
        } else if content_removal {
            reply.map(protocol::content_removal_wire_reply)
        } else {
            reply
        }
    }
    fn call(&mut self, id: Value, modern: bool, call: Call) -> Option<Value> {
        if self.active.is_some() {
            return Some(protocol::tool_error(
                id,
                modern,
                "busy",
                "Another PDF operation is running. Wait for its result or cancel it.",
            ));
        }
        if let Call::CloseDocument { document } = &call {
            return Some(match self.config.close(*document) {
                Ok(result) => protocol::tool_result(id, modern, result, false),
                Err(message) => protocol::tool_error(id, modern, "unknown_document", message),
            });
        }
        if let Call::DiscardPreview { preview } = &call {
            return Some(match self.previews.discard(preview) {
                Ok(result) => protocol::tool_result(id, modern, result, false),
                Err(message) => protocol::tool_error(id, modern, "unknown_preview", message),
            });
        }
        if matches!(&call, Call::PreviewImage{..} | Call::PreviewReplacement{..} | Call::PreviewText { .. } | Call::PreviewTextBatch {..} | Call::PreviewTextGroup {..} | Call::PreviewParagraph {..} | Call::PreviewForm {..} | Call::PreviewComment {..}) && !self.previews.has_room() {
            return Some(protocol::tool_error(
                id,
                modern,
                "preview_limit",
                "Preview storage is full. Discard a preview before creating another.",
            ));
        }
        let preview = match &call {
            Call::SavePreview { preview } | Call::ApplyPreview { preview } => {
                match self.previews.get(preview) {
                    Some(p) => Some(p),
                    None => {
                        return Some(protocol::tool_error(
                            id,
                            modern,
                            "unknown_preview",
                            "This preview is unavailable or expired. Create a fresh preview.",
                        ))
                    }
                }
            }
            _ => None,
        };
        if matches!(&call, Call::ApplyPreview { .. })
            && !self.config.can_add(preview.unwrap().candidate.bytes)
        {
            return Some(protocol::tool_error(id,modern,"document_limit","Session document storage is full. Close an unused document before applying this preview."));
        }
        if matches!(&call,Call::OrganizePages {..}|Call::MergeDocuments {..})&&!self.config.can_add(1){
            return Some(protocol::tool_error(id,modern,"document_limit","Session document storage is full. Close an unused document before organizing pages."));
        }
        #[cfg(target_os = "linux")]
        let (call, removal_export) = match call {
            Call::ExportContentRemoval { document, arguments } => {
                match super::content_removal::Export::prepare(&self.config, document, arguments) {
                    Ok(export) => (Call::StageContentRemoval { document }, Some(export)),
                    Err(error) => {
                        let (code, message) = super::content_removal::publication_error(&error);
                        return Some(protocol::tool_error(id, modern, code, message));
                    }
                }
            }
            call => (call, None),
        };
        match Worker::start(&self.config, id.clone(), modern, call, preview,
            #[cfg(target_os = "linux")]
            removal_export,
        ) {
            Ok(worker) => {
                self.active = Some(worker);
                None
            }
            Err(message) => Some(protocol::tool_error(id, modern, "worker_failed", message)),
        }
    }
    pub fn poll(&mut self, idle: bool, permit_commit: impl FnOnce() -> bool) -> Option<Value> {
        let result = self
            .active
            .as_mut()
            .and_then(|worker| worker.poll(&mut self.previews, &mut self.config, idle, permit_commit));
        if result.is_some() {
            drop(self.active.take());
        }
        result
    }
}

#[cfg(all(test, windows))]
mod tests {
    use super::*;
    use serde_json::json;
    use sha2::{Digest, Sha256};
    use std::{fs, path::PathBuf};
    fn fixture() -> (tempfile::TempDir, Session) {
        let dir = tempfile::tempdir().unwrap();
        let source = dir.path().join("source.pdf");
        fs::write(&source, b"fixture").unwrap();
        let config = Config::load(vec![
            "--input".into(),
            source.into_os_string(),
            "--out-dir".into(),
            dir.path().as_os_str().to_owned(),
        ])
        .unwrap();
        (dir, Session::new(config))
    }

    #[test]
    fn image_busy_and_start_failure_preserve_admitted_ids_and_bounds(){
        let (dir,mut session)=fixture();let accepted="x".repeat(64*1024-2);
        let request=|id:&str|json!({"jsonrpc":"2.0","id":id,"method":"tools/call","params":{"name":"folio_inspect_images","arguments":{"documentId":"document-1","page":1},"_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28","io.modelcontextprotocol/clientCapabilities":{}}}});
        let (_stage,process)=owned_worker(&mut session,"preview");
        let reply=session.dispatch(request(&accepted)).unwrap();assert_eq!(reply["id"],accepted);assert_eq!(reply["result"]["structuredContent"]["error"]["code"],"busy");assert!(serde_json::to_vec(&reply).unwrap().len()+1<=256*1024);
        drop(session.active.take());reaped(process);
        session.config.executable=dir.path().join("unavailable-image-worker.exe");let reply=session.dispatch(request(&accepted)).unwrap();assert_eq!(reply["id"],accepted);assert_eq!(reply["result"]["structuredContent"]["error"]["code"],"worker_failed");assert!(serde_json::to_vec(&reply).unwrap().len()+1<=256*1024);assert!(session.active.is_none());assert_eq!(session.previews.list(),json!([]));
    }
    fn preview(session: &mut Session) -> (String, PathBuf) {
        let directory = tempfile::tempdir().unwrap();
        fs::write(directory.path().join("edit.json"), b"{}").unwrap();
        let bundle = directory.path().join("Folio preview-test");
        fs::create_dir(&bundle).unwrap();
        for name in ["candidate.pdf", "before.png", "after.png"] {
            fs::write(bundle.join(name), b"fixture").unwrap();
        }
        let digest = Sha256::digest(b"fixture")
            .iter()
            .map(|b| format!("{b:02x}"))
            .collect::<String>();
        let proof = json!({"bytes":7,"sha256":digest});
        let manifest = json!({"version":1,"sourceFingerprint":"a".repeat(64),"page":1,"selectionId":format!("text-v1-{}","a".repeat(64)),"oldText":"Old","replacement":"New","candidate":proof,"before":proof,"after":proof});
        let bytes = serde_json::to_vec(&manifest).unwrap();
        let hash = Sha256::digest(&bytes)
            .iter()
            .map(|b| format!("{b:02x}"))
            .collect::<String>();
        fs::write(bundle.join("manifest.json"), bytes).unwrap();
        let result = session
            .previews
            .adopt(
                directory,
                json!({"bundleName":"Folio preview-test","manifestSha256":hash}),
            )
            .unwrap();
        (result["previewId"].as_str().unwrap().to_owned(), bundle)
    }
    fn owned_worker(
        session: &mut Session,
        kind: &str,
    ) -> (PathBuf, windows_sys::Win32::Foundation::HANDLE) {
        use windows_sys::Win32::System::Threading::OpenProcess;
        let stage = tempfile::tempdir().unwrap();
        let path = stage.path().to_owned();
        fs::write(path.join("partial"), b"unfinished").unwrap();
        let worker = Worker::sleeping_for_test(stage, kind);
        let process = unsafe { OpenProcess(0x00100000, 0, worker.process_id_for_test()) };
        assert!(!process.is_null());
        session.active = Some(worker);
        (path, process)
    }
    fn reaped(process: windows_sys::Win32::Foundation::HANDLE) {
        use windows_sys::Win32::{Foundation::CloseHandle, System::Threading::WaitForSingleObject};
        assert_eq!(unsafe { WaitForSingleObject(process, 1000) }, 0);
        unsafe { CloseHandle(process) };
    }
    #[test]
    fn preview_and_save_cancellation_reap_worker_before_expired_preview_cleanup() {
        for kind in ["preview", "save", "apply"] {
            let (_dir, mut session) = fixture();
            let (id, bundle) = preview(&mut session);
            session.previews.expire_for_test(&id);
            let (stage, process) = owned_worker(&mut session, kind);
            let fonts=session.active.as_ref().unwrap().font_paths_for_test();assert_eq!(fonts.len(),1);assert!(fonts[0].exists());
            let images=session.active.as_ref().unwrap().image_paths_for_test();assert_eq!(images.len(),1);assert!(images[0].exists());
            session.prune();
            assert!(bundle.exists(), "Active worker pins expired preview");
            let busy = session
                .call(
                    json!(2),
                    true,
                    Call::DiscardPreview {
                        preview: id.clone(),
                    },
                )
                .unwrap();
            assert_eq!(busy["result"]["structuredContent"]["error"]["code"], "busy");
            let close = session
                .call(json!(3), true, Call::CloseDocument { document: 0 })
                .unwrap();
            assert_eq!(
                close["result"]["structuredContent"]["error"]["code"],
                "busy"
            );
            assert_eq!(session.config.documents.len(), 1);
            assert!(session.dispatch(json!({"jsonrpc":"2.0","method":"notifications/cancelled","params":{"requestId":1}})).is_none());
            reaped(process);
            assert!(fonts.iter().all(|path|!path.exists()),"Cancellation releases owned font files after reaping");
            assert!(images.iter().all(|path|!path.exists()),"Cancellation releases owned image files after reaping");
            assert!(!stage.exists());
            assert!(bundle.exists());
            session.prune();
            assert!(!bundle.exists());
            assert!(session.active.is_none());
        }
    }
    #[test]
    fn session_drop_reaps_worker_and_releases_private_inputs_and_previews() {
        for kind in ["preview", "save", "apply"] {
            let (_dir, mut session) = fixture();
            let (_, bundle) = preview(&mut session);
            let input = session.config.documents[0].path.clone();
            let (stage, process) = owned_worker(&mut session, kind);
            let fonts=session.active.as_ref().unwrap().font_paths_for_test();assert_eq!(fonts.len(),1);assert!(fonts[0].exists());
            let images=session.active.as_ref().unwrap().image_paths_for_test();assert_eq!(images.len(),1);assert!(images[0].exists());
            drop(session);
            reaped(process);
            assert!(fonts.iter().all(|path|!path.exists()),"Session drop releases owned font files after reaping");
            assert!(images.iter().all(|path|!path.exists()),"Session drop releases owned image files after reaping");
            assert!(!stage.exists());
            assert!(!bundle.exists());
            assert!(!input.exists());
        }
    }
    #[test]
    fn page_organization_cancel_and_drop_reap_before_owned_stage_cleanup() {
        for kind in["organize-pages","export-pages","merge-documents","export-composition"]{for cancel in[false,true]{
            let(dir,mut session)=fixture();let input=session.config.documents[0].path.clone();
            let saved=dir.path().join("already-saved.pdf");fs::write(&saved,b"public output preserved").unwrap();
            let(stage,process)=owned_worker(&mut session,kind);
            if cancel{
                assert!(session.dispatch(json!({"jsonrpc":"2.0","method":"notifications/cancelled","params":{"requestId":1}})).is_none());
                reaped(process);assert!(!stage.exists());assert!(input.exists());assert!(session.active.is_none());drop(session);
            }else{drop(session);reaped(process);}
            assert!(!stage.exists());assert!(!input.exists());assert_eq!(fs::read(saved).unwrap(),b"public output preserved");
        }}
    }
}
