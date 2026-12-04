//! One owned CLI process per operation; PDFium state dies with that worker.
use super::{
    config::Config,
    previews::{Preview, PreviewStore},
    protocol::{self, Call},
};
use crate::automation::content_removal;
use crate::automation::paragraph_preview::{ANNOTATION_OVERLAP_REASON, AREA_TOO_SMALL_REASON, CONTENT_OVERLAP_REASON, FIT_UNAVAILABLE_HINT, FIT_UNAVAILABLE_REASON};
use crate::automation::text_preview::FileProof;
use serde_json::{json, Value};
use std::{
    fs::File,
    io::{Read, Seek, SeekFrom, Write},
    process::{Child, Command, Stdio},
    time::{Duration, Instant},
    thread::JoinHandle,
};
use tempfile::TempDir;

const MAX_REPLY: u64 = 16 * 1024 * 1024;
const DEADLINE: Duration = Duration::from_secs(120);
enum Kind {
    ReviewContentRemoval {
        #[cfg(target_os = "linux")]
        export_document: Option<usize>,
    },
    #[cfg(target_os = "linux")]
    StageContentRemoval,
    PlanReplacement,
    PreviewReplacement,
    MergeDocuments,
    ExportComposition,
    OrganizePages,
    ExportPages,
    #[cfg(target_os = "linux")]
    SplitPages(usize),
    Info,
    InspectText,
    InspectNestedText,
    InspectParagraph,
    InspectTextGroup,
    InspectForms,
    InspectComments,
    InspectImages,
    PreviewImage,
    PreviewForm,
    PreviewComment,
    Text,
    Render,
    Preview,
    PreviewParagraph,
    PreviewBatch,
    PreviewGroup,
    Save,
    Apply,
}
pub(super) struct Worker {
    pub id: Value,
    modern: bool,
    child: Child,
    stdout: File,
    stderr: File,
    directory: Option<TempDir>,
    #[cfg(target_os = "linux")]
    split_output: Option<crate::automation::page_split::SplitOutput>,
    #[cfg(target_os = "linux")]
    removal_export: Option<super::content_removal::Export>,
    started: Instant,
    kind: Kind,
    name: String,
    candidate: Option<FileProof>,
    expected_pages: Option<usize>,
    batch_pages: Vec<u32>,
    credential:super::config::Credential,
    feeder:Option<JoinHandle<Result<(),()>>>,
    composition_credentials:Vec<super::config::Credential>,
    composition_selected:Vec<bool>,
    // Drop runs after stop() has killed/reaped the child, including cancellation.
    _font_files: Vec<tempfile::NamedTempFile>,
    _image_files: Vec<tempfile::NamedTempFile>,
}

fn batch_collision_member(error: &Value, batch_pages: &[u32]) -> Option<(usize, u32)> {
    let index = usize::try_from(error["editIndex"].as_u64()?).ok()?;
    let page = *batch_pages.get(index)?;
    (error["page"].as_u64() == Some(u64::from(page))).then_some((index, page))
}

impl Worker {
    #[cfg(all(test, windows))]
    pub(super) fn sleeping_for_test(directory: TempDir, kind: &str) -> Self {
        use std::os::windows::process::CommandExt;
        let mut font=super::config::font_snapshot().unwrap();
        font.write_all(b"owned test font input").unwrap();
        let mut image=super::config::image_snapshot().unwrap();
        image.write_all(b"owned test image input").unwrap();
        let child = Command::new("powershell.exe")
            .args([
                "-NoProfile",
                "-NonInteractive",
                "-Command",
                "Start-Sleep -Seconds 30",
            ])
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .creation_flags(0x08000000)
            .spawn()
            .unwrap();
        Self {
            id: json!(1),
            modern: true,
            child,
            stdout: tempfile::tempfile().unwrap(),
            stderr: tempfile::tempfile().unwrap(),
            directory: Some(directory),
            started: Instant::now(),
            kind: match kind {
                "preview" => Kind::Preview,
                "save" => Kind::Save,
                "apply" => Kind::Apply,
                "organize-pages"=>Kind::OrganizePages,
                "export-pages"=>Kind::ExportPages,
                "merge-documents"=>Kind::MergeDocuments,
                "export-composition"=>Kind::ExportComposition,
                _ => panic!("Unknown test operation"),
            },
            name: "test".into(),
            candidate: None,
            expected_pages: None,
            batch_pages: Vec::new(),
            credential:None,
            feeder:None,
            composition_credentials:Vec::new(),
            composition_selected:Vec::new(),
            _font_files: vec![font],
            _image_files: vec![image],
        }
    }
    #[cfg(all(test, windows))]
    pub(super) fn process_id_for_test(&self) -> u32 {
        self.child.id()
    }
    #[cfg(all(test, windows))]
    pub(super) fn font_paths_for_test(&self) -> Vec<std::path::PathBuf> {
        self._font_files.iter().map(|file|file.path().to_owned()).collect()
    }
    #[cfg(all(test, windows))]
    pub(super) fn image_paths_for_test(&self)->Vec<std::path::PathBuf>{self._image_files.iter().map(|file|file.path().to_owned()).collect()}
    pub fn start(
        config: &Config,
        id: Value,
        modern: bool,
        call: Call,
        preview: Option<&Preview>,
        #[cfg(target_os = "linux")]
        removal_export: Option<super::content_removal::Export>,
    ) -> Result<Self, &'static str> {
        let (document, kind) = match &call {
            Call::ReviewContentRemoval { document, for_export, .. } => {
                #[cfg(not(target_os = "linux"))]
                let _ = for_export;
                (*document, Kind::ReviewContentRemoval {
                    #[cfg(target_os = "linux")]
                    export_document: for_export.then_some(*document),
                })
            }
            #[cfg(target_os = "linux")]
            Call::StageContentRemoval { document } => (*document, Kind::StageContentRemoval),
            #[cfg(target_os = "linux")]
            Call::ExportContentRemoval { .. } => return Err("Authorize the reviewed export before starting the PDF worker."),
            Call::PlanReplacement{document,..}=>(*document,Kind::PlanReplacement),
            Call::PreviewReplacement{document,..}=>(*document,Kind::PreviewReplacement),
            Call::MergeDocuments {documents,..}=>(*documents.first().ok_or("Select at least one document.")?,Kind::MergeDocuments),
            Call::ExportComposition {documents,..}=>(*documents.first().ok_or("Select at least one document.")?,Kind::ExportComposition),
            Call::OrganizePages {document,..}=>(*document,Kind::OrganizePages),
            Call::ExportPages {document,..}=>(*document,Kind::ExportPages),
            #[cfg(target_os = "linux")]
            Call::SplitPages { document, selection } => (*document, Kind::SplitPages(selection.groups.len())),
            Call::InspectForms {document,..}=>(*document,Kind::InspectForms),
            Call::InspectComments {document,..}=>(*document,Kind::InspectComments),
            Call::InspectImages {document,..}=>(*document,Kind::InspectImages),
            Call::PreviewImage {document,..}=>(*document,Kind::PreviewImage),
            Call::PreviewForm {document,..}=>(*document,Kind::PreviewForm),
            Call::PreviewComment {document,..}=>(*document,Kind::PreviewComment),
            Call::Info { document } => (*document, Kind::Info),
            Call::InspectParagraph {document,..} => (*document,Kind::InspectParagraph),
            Call::InspectTextGroup {document,..} => (*document,Kind::InspectTextGroup),
            Call::InspectNestedText {document,..}=>(*document,Kind::InspectNestedText),
            Call::InspectText { document, .. } => (*document, Kind::InspectText),
            Call::Text { document, .. } => (*document, Kind::Text),
            Call::Render { document, .. } => (*document, Kind::Render),
            Call::PreviewParagraph {document,..} => (*document,Kind::PreviewParagraph),
            Call::PreviewText { document, .. } => (*document, Kind::Preview),
            Call::PreviewTextBatch {document,..}=>(*document,Kind::PreviewBatch),
            Call::PreviewTextGroup {document,..}=>(*document,Kind::PreviewGroup),
            Call::SavePreview { .. } => (0, Kind::Save),
            Call::ApplyPreview { .. } => (0, Kind::Apply),
            Call::List | Call::ListFonts | Call::ListImages | Call::DiscardPreview { .. } | Call::CloseDocument { .. } => {
                return Err("This operation does not require a worker.")
            }
        };
        let expected_pages=match &call{Call::OrganizePages {organization,..}|Call::ExportPages {organization,..}=>organization.as_ref().map(|o|o.pages.len()),Call::MergeDocuments{organization,..}|Call::ExportComposition{organization,..}=>organization.as_ref().map(|o|o.pages.len()),_=>None};
        let batch_pages = match &call {
            Call::PreviewTextBatch { edit, .. } => edit.edits.iter().map(|item| item.page).collect(),
            _ => Vec::new(),
        };
        let composition_documents=match &call{Call::MergeDocuments{documents,..}|Call::ExportComposition{documents,..}=>Some(documents.clone()),_=>None};
        let composition_credentials:Vec<_>=composition_documents.as_ref().map(|ds|ds.iter().map(|index|config.documents[*index].credential.clone()).collect()).unwrap_or_default();
        let mut composition_selected=vec![true;composition_credentials.len()];
        if let Call::MergeDocuments{organization:Some(organization),..}|Call::ExportComposition{organization:Some(organization),..}=&call{
            organization.validate(composition_credentials.len()).map_err(|_|"Invalid composition selection.")?;
            composition_selected.fill(false);for p in &organization.pages{composition_selected[p.source as usize-1]=true;}
        }
        let credential=if matches!(kind,Kind::Save|Kind::Apply){preview.and_then(|p|p.credential.clone())}else{config.documents[document].credential.clone()};
        let mut font_assets=std::collections::BTreeMap::new();
        if let Call::PreviewTextBatch{edit,..}=&call{
            for item in &edit.edits{if let Some(id)=&item.font_id{
                let asset=config.fonts.get(id).map_err(|_|"Unknown authorized font ID. Use folio_list_fonts; font files must be configured at launch.")?;
                font_assets.insert(id.clone(),asset);
            }}
        }
        if let Call::PreviewText {edit,..}=&call {
            if let Some(id)=&edit.font_id {
                let asset=config.fonts.get(id).map_err(|_|"Unknown authorized font ID. Use folio_list_fonts; font files must be configured at launch.")?;
                font_assets.insert(id.clone(),asset);
            }
        }
        if let Call::PreviewParagraph {edit,..}=&call {
            for change in &edit.font_overrides {
                let asset=config.fonts.get(&change.font_id).map_err(|_|"Unknown authorized font ID. Use folio_list_fonts; font files must be configured at launch.")?;
                font_assets.insert(change.font_id.clone(),asset);
            }
        }
        let image_asset=if let Call::PreviewImage{edit,..}=&call{edit.action.image_id().map(|id|config.images.get(id).map_err(|_|"Unknown authorized image ID. Use folio_list_images; configure images at launch.")).transpose()?}else{None};
        let (input, name) = if matches!(kind, Kind::Save | Kind::Apply) {
            (
                preview
                    .ok_or("This preview is unavailable or expired.")?
                    .bundle
                    .as_path(),
                String::new(),
            )
        } else {
            let document = &config.documents[document];
            (document.path.as_path(), document.name.clone())
        };
        #[cfg(target_os = "linux")]
        let split_output = if matches!(kind, Kind::SplitPages(_)) {
            Some(crate::automation::page_split::SplitOutput::new(
                &config.output.join(format!("Folio split-{}", uuid::Uuid::new_v4())),
            ).map_err(|_| "Cannot prepare a split output folder.")?)
        } else {
            None
        };
        let removal_operation = match kind {
            Kind::ReviewContentRemoval { .. } => true,
            #[cfg(target_os = "linux")]
            Kind::StageContentRemoval => true,
            _ => false,
        };
        let general_stage = || if removal_operation {
            let mut builder = tempfile::Builder::new();
            builder.prefix("folio-content-review-");
            #[cfg(unix)]
            {
                use std::{fs::Permissions, os::unix::fs::PermissionsExt};

                builder.permissions(Permissions::from_mode(0o700));
            }
            builder.tempdir()
        } else if matches!(
            kind,
            Kind::PlanReplacement | Kind::PreviewReplacement | Kind::Info | Kind::InspectForms | Kind::InspectComments | Kind::PreviewForm | Kind::PreviewComment | Kind::InspectImages | Kind::PreviewImage | Kind::InspectText | Kind::InspectNestedText | Kind::InspectParagraph | Kind::InspectTextGroup | Kind::Preview | Kind::PreviewGroup | Kind::PreviewBatch | Kind::PreviewParagraph | Kind::Apply | Kind::OrganizePages | Kind::MergeDocuments
        ) {
            tempfile::tempdir()
        } else {
            let mut builder = tempfile::Builder::new();
            builder.prefix("Folio export-");
            #[cfg(target_os = "linux")]
            if matches!(kind, Kind::Render) {
                use std::{fs::Permissions, os::unix::fs::PermissionsExt};

                // The image publisher requires a destination protected from other users.
                builder.permissions(Permissions::from_mode(0o700));
            }
            builder.tempdir_in(&config.output)
        };
        #[cfg(target_os = "linux")]
        let directory = if let Some(output) = &split_output {
            output.stage().map_err(|_| "Cannot create a private split worker folder.")?
        } else {
            general_stage().map_err(|_| "Cannot create a private operation folder.")?
        };
        #[cfg(not(target_os = "linux"))]
        let directory = general_stage().map_err(|_| "Cannot create a private operation folder.")?;
        let mut command = Command::new(&config.executable);
        let verb = match kind {
            Kind::ReviewContentRemoval { .. } => "review-content-removal",
            #[cfg(target_os = "linux")]
            Kind::StageContentRemoval => "mcp-stage-content-removal",
            Kind::PlanReplacement=>"plan-replacement",
            Kind::PreviewReplacement=>"preview-replacement",
            Kind::MergeDocuments|Kind::ExportComposition=>"compose-pages",
            Kind::OrganizePages | Kind::ExportPages=>"export-pages",
            #[cfg(target_os = "linux")]
            Kind::SplitPages(_) => "split-pages",
            Kind::Info => "info",
            Kind::InspectForms => "inspect-forms",
            Kind::InspectComments => "inspect-comments",
            Kind::InspectImages => "inspect-images",
            Kind::PreviewImage => "preview-image",
            Kind::PreviewForm => "preview-form",
            Kind::PreviewComment => "preview-comment",
            Kind::InspectText => "inspect-text",
            Kind::InspectNestedText => "inspect-nested-text",
            Kind::InspectParagraph => "inspect-paragraph",
            Kind::InspectTextGroup => "inspect-text-group",
            Kind::Text => "text",
            Kind::Render => "render",
            Kind::Preview => "preview-text",
            Kind::PreviewBatch=>"preview-text-batch",
            Kind::PreviewGroup=>"preview-text-group",
            Kind::PreviewParagraph => "preview-paragraph",
            Kind::Save | Kind::Apply => "save-text-preview",
        };
        command.arg(verb);
        if let Some(documents)=&composition_documents{for index in documents{command.arg("--input").arg(&config.documents[*index].path);}}else{command.arg(input);}
        command.arg("--engine").arg(&config.engine);
        let mut font_files=Vec::new();
        for asset in font_assets.values() {
            let mut file=super::config::font_snapshot().map_err(|_|"Cannot create a private font input.")?;
            file.write_all(&asset.bytes).and_then(|_|file.as_file().sync_all()).map_err(|_|"Cannot store a private font input.")?;
            command.arg("--font").arg(file.path());font_files.push(file);
        }
        let mut image_files=Vec::new();
        if let Some(asset)=image_asset{
            let mut file=super::config::image_snapshot().map_err(|_|"Cannot create a private image input.")?;
            file.write_all(asset.bytes()).and_then(|_|file.as_file().sync_all()).map_err(|_|"Cannot store a private image input.")?;
            command.arg("--image").arg(file.path());image_files.push(file);
        }
        match call {
            Call::ReviewContentRemoval { request, for_export, .. } => {
                let bytes = serde_json::to_vec(&request).map_err(|_| "Cannot encode content removal marks.")?;
                if bytes.len() as u64 > content_removal::MAX_REQUEST_BYTES {
                    return Err("Content removal marks exceed their byte limit.");
                }
                let path = directory.path().join("marks.json");
                std::fs::write(&path, bytes).map_err(|_| "Cannot stage content removal marks.")?;
                command.arg("--request").arg(path);
                if for_export {
                    command.arg("--for-export").env("TMPDIR", directory.path());
                }
            }
            #[cfg(target_os = "linux")]
            Call::StageContentRemoval { document } => {
                removal_export.as_ref().ok_or("The content removal export is unavailable.")?
                    .configure_worker(&mut command, directory.path(), &config.documents[document])?;
                command.env("TMPDIR", directory.path());
            }
            Call::PlanReplacement{intent,..}|Call::PreviewReplacement{intent,..}=>{
                let preview=matches!(kind,Kind::PreviewReplacement);intent.validate(preview).map_err(|_|"Invalid replacement intent.")?;
                let request=directory.path().join("edit.json");
                let bytes=serde_json::to_vec(&intent).map_err(|_|"Cannot encode replacement intent.")?;
                if bytes.len()>512*1024{return Err("Replacement intent exceeds its byte limit.");}
                std::fs::write(&request,bytes).map_err(|_|"Cannot store replacement intent.")?;
                command.arg("--request").arg(request);
                if preview{command.arg("--out-dir").arg(directory.path());}
            }
            Call::MergeDocuments{organization,..}|Call::ExportComposition{organization,..}=>{
                if let Some(organization)=organization{
                    let bytes=serde_json::to_vec(&organization).map_err(|_|"Cannot serialize the composition.")?;
                    if bytes.len() as u64>crate::automation::page_organization::MAX_REQUEST{return Err("Composition selection exceeds its byte limit.");}
                    let path=directory.path().join("composition.json");std::fs::write(&path,bytes).map_err(|_|"Cannot store the composition selection.")?;command.arg("--request").arg(path);
                }
                command.arg("--out").arg(directory.path().join(if matches!(kind,Kind::MergeDocuments){"Edited.pdf"}else{"Pages.pdf"}));
            }
            #[cfg(target_os = "linux")]
            Call::SplitPages { selection, .. } => {
                let bytes = serde_json::to_vec(&selection).map_err(|_| "Cannot serialize the split selection.")?;
                if bytes.len() as u64 > crate::automation::page_organization::MAX_REQUEST {
                    return Err("Split selection exceeds its byte limit.");
                }
                let path = directory.path().join("groups.json");
                std::fs::write(&path, bytes).map_err(|_| "Cannot store the split selection.")?;
                command.arg("--request").arg(path)
                    .arg("--out").arg(directory.path().join("batch"))
                    // Killing a worker skips destructors. Put its snapshots under the owned stage.
                    .env("TMPDIR", directory.path());
            }
            Call::OrganizePages {organization,..}|Call::ExportPages {organization,..}=>{
                if let Some(organization)=organization{
                    let bytes=serde_json::to_vec(&organization).map_err(|_|"Cannot serialize the page selection.")?;
                    if bytes.len() as u64>crate::automation::page_organization::MAX_REQUEST{return Err("Page selection exceeds its byte limit.");}
                    let path=directory.path().join("pages.json");std::fs::write(&path,bytes).map_err(|_|"Cannot store the page selection.")?;
                    command.arg("--request").arg(path);
                }
                command.arg("--out").arg(directory.path().join(if matches!(kind,Kind::OrganizePages){"Edited.pdf"}else{"Pages.pdf"}));
            }
            Call::InspectImages {page,offset,..}=>{command.arg("--page").arg(page.to_string()).arg("--offset").arg(offset.to_string());}
            Call::PreviewImage {edit,..}=>{
                edit.validate().map_err(|_|"Invalid image edit.")?;
                let bytes=serde_json::to_vec(&edit).map_err(|_|"Cannot serialize the image edit.")?;
                if bytes.len()>crate::automation::image_automation::MAX_REQUEST{return Err("Image edit exceeds its byte limit.");}
                let request=directory.path().join("edit.json");std::fs::write(&request,bytes).map_err(|_|"Cannot store the image edit.")?;
                command.arg("--request").arg(request).arg("--out-dir").arg(directory.path());
            }
            Call::InspectForms {page,offset,..}|Call::InspectComments {page,offset,..}=>{command.arg("--page").arg(page.to_string()).arg("--offset").arg(offset.to_string());}
            Call::PreviewForm {edit,..}=>{
                let request=directory.path().join("edit.json");
                let bytes=serde_json::to_vec(&edit).map_err(|_|"Cannot serialize the form request.")?;
                std::fs::write(&request,bytes).map_err(|_|"Cannot store the form request.")?;
                command.arg("--request").arg(request).arg("--out-dir").arg(directory.path());
            }
            Call::PreviewComment {edit,..}=>{
                let request=directory.path().join("edit.json");
                let bytes=serde_json::to_vec(&edit).map_err(|_|"Cannot serialize the review request.")?;
                std::fs::write(&request,bytes).map_err(|_|"Cannot store the review request.")?;
                command.arg("--request").arg(request).arg("--out-dir").arg(directory.path());
            }
            Call::PreviewParagraph {edit,..} => {
                let request=directory.path().join("edit.json");
                let bytes=serde_json::to_vec(&edit).map_err(|_|"Cannot serialize the paragraph request.")?;
                std::fs::write(&request,bytes).map_err(|_|"Cannot store the paragraph request.")?;
                command.arg("--request").arg(request).arg("--out-dir").arg(directory.path());
            }
            Call::PreviewTextBatch {edit,..}=>{
                let request=directory.path().join("edit.json");
                let bytes=serde_json::to_vec(&edit).map_err(|_|"Cannot serialize the batch request.")?;
                std::fs::write(&request,bytes).map_err(|_|"Cannot store the batch request.")?;
                command.arg("--request").arg(request).arg("--out-dir").arg(directory.path());
            }
            Call::PreviewTextGroup {edit,..}=>{
                let request=directory.path().join("edit.json");
                let bytes=serde_json::to_vec(&edit).map_err(|_|"Cannot serialize the group request.")?;
                std::fs::write(&request,bytes).map_err(|_|"Cannot store the group request.")?;
                command.arg("--request").arg(request).arg("--out-dir").arg(directory.path());
            }
            Call::PreviewText { edit, .. } => {
                let request = directory.path().join("edit.json");
                let bytes =
                    serde_json::to_vec(&edit).map_err(|_| "Cannot serialize the edit request.")?;
                std::fs::write(&request, bytes).map_err(|_| "Cannot store the edit request.")?;
                command
                    .arg("--request")
                    .arg(request)
                    .arg("--out-dir")
                    .arg(directory.path());
            }
            Call::SavePreview { .. } | Call::ApplyPreview { .. } => {
                command
                    .arg("--manifest-sha256")
                    .arg(&preview.unwrap().manifest_hash)
                    .arg("--out")
                    .arg(directory.path().join("Edited.pdf"));
            }
            Call::InspectParagraph {page,selection_id,..} => {
                command.arg("--page").arg(page.to_string()).arg("--selection-id").arg(selection_id);
            }
            Call::InspectTextGroup {page,selection_ids,..} => {
                command.arg("--page").arg(page.to_string());
                for id in selection_ids {
                    command.arg("--selection-id").arg(id);
                }
            }
            Call::InspectText { page, offset, .. } | Call::InspectNestedText {page,offset,..} => {
                command
                    .arg("--page")
                    .arg(page.to_string())
                    .arg("--offset")
                    .arg(offset.to_string());
            }
            Call::Text {
                page,
                include_form_values,
                ..
            } => {
                command.arg("--out").arg(directory.path().join("text.txt"));
                if let Some(page) = page {
                    command.arg("--page").arg(page.to_string());
                }
                if include_form_values {
                    command.arg("--include-form-values");
                }
            }
            Call::Render { page, dpi, .. } => {
                command
                    .arg("--out-dir")
                    .arg(directory.path())
                    .arg("--page")
                    .arg(page.to_string())
                    .arg("--dpi")
                    .arg(dpi.to_string());
            }
            _ => {}
        }
        let stdout = tempfile::tempfile().map_err(|_| "Cannot create worker output storage.")?;
        let stderr = tempfile::tempfile().map_err(|_| "Cannot create worker error storage.")?;
        let payload=if composition_documents.is_some(){
            if composition_credentials.iter().any(Option::is_some){
                let values:Vec<Option<&str>>=composition_credentials.iter().map(|v|v.as_ref().map(|p|std::str::from_utf8(&p.0).expect("validated credential"))).collect();
                Some(crate::automation::credentials::encode(&values)?)
            }else{None}
        }else if credential.is_some()&&!matches!(kind,Kind::Save|Kind::Apply){let secret=&credential.as_ref().unwrap().0;let mut payload=crate::private_storage::Sensitive(Vec::with_capacity(secret.len()+1));payload.0.extend_from_slice(secret);payload.0.push(b'\n');Some(payload)}else{None};
        let feed_password=payload.is_some();
        if feed_password{command.arg(if composition_documents.is_some(){"--passwords-stdin"}else{"--password-stdin"});}
        let child_stdout = stdout.try_clone().map_err(|_| "Cannot connect worker output.")?;
        #[cfg(target_os = "linux")]
        let child_stdout = match &removal_export {
            Some(export) => export.stdout().map_err(|_| "Cannot connect the anonymous PDF stage.")?,
            None => child_stdout,
        };
        command
            .stdin(if feed_password{Stdio::piped()}else{Stdio::null()})
            .stdout(child_stdout)
            .stderr(
                stderr
                    .try_clone()
                    .map_err(|_| "Cannot connect worker errors.")?,
            )
            .current_dir(directory.path());
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            command.creation_flags(0x08000000); // CREATE_NO_WINDOW
        }
        let mut child = command
            .spawn()
            .map_err(|_| "Cannot start the Folio PDF worker.")?;
        let feeder=if let Some(payload)=payload{
            match feed_stdin(&mut child,payload){Ok(thread)=>Some(thread),Err(message)=>{let _=child.kill();let _=child.wait();return Err(message);}}
        }else{None};
        Ok(Self {
            id,
            modern,
            child,
            stdout,
            stderr,
            directory: Some(directory),
            #[cfg(target_os = "linux")]
            split_output,
            #[cfg(target_os = "linux")]
            removal_export,
            started: Instant::now(),
            kind,
            name,
            candidate: preview.map(|p| p.candidate.clone()),
            expected_pages,
            batch_pages,
            credential,
            feeder,
            composition_credentials,
            composition_selected,
            _font_files: font_files,
            _image_files: image_files,
        })
    }
    fn stop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
        let _=self.finish_stdin();
    }
    fn finish_stdin(&mut self)->Result<(),()>{if let Some(thread)=self.feeder.take(){thread.join().map_err(|_|())?}else{Ok(())}}
    fn is_content_removal(&self) -> bool {
        match self.kind {
            Kind::ReviewContentRemoval { .. } => true,
            #[cfg(target_os = "linux")]
            Kind::StageContentRemoval => true,
            _ => false,
        }
    }
    fn failure(&self, code: &str, message: &str) -> Value {
        let reply=protocol::tool_error(self.id.clone(), self.modern, code, message);
        match self.kind {
            Kind::InspectImages | Kind::PreviewImage => protocol::image_wire_reply(reply),
            _ if self.is_content_removal() => protocol::content_removal_wire_reply(reply),
            _ => reply,
        }
    }
    fn pages_completed(&mut self,result:Value,config:&mut Config)->Value{
        let malformed="The page worker returned an invalid document result.";
        let composing=matches!(self.kind,Kind::MergeDocuments|Kind::ExportComposition);
        let credential=if composing{
            match result.get("protectionSource"){
                Some(Value::Null)=>None,
                Some(value)=>match value.as_u64(){Some(index)if index>=1&&index<=self.composition_credentials.len()as u64&&self.composition_selected[index as usize-1]=>self.composition_credentials[index as usize-1].clone(),_=>return self.failure("worker_failed",malformed)},
                None=>return self.failure("worker_failed",malformed),
            }
        }else{let Some(protected)=result["protected"].as_bool()else{return self.failure("worker_failed",malformed)};if protected{self.credential.clone()}else{None}};
        let Some(page_count)=result["pageCount"].as_u64().filter(|n|(1..=10000).contains(n))else{return self.failure("worker_failed",malformed)};
        if self.expected_pages.is_some_and(|n|n as u64!=page_count){return self.failure("worker_failed",malformed);}
        let Ok(proof)=serde_json::from_value::<FileProof>(json!({"bytes":result["bytes"],"sha256":result["sha256"]}))else{return self.failure("worker_failed",malformed)};
        let folder=self.directory.as_ref().unwrap().path().to_owned();let filename=if matches!(self.kind,Kind::OrganizePages|Kind::MergeDocuments){"Edited.pdf"}else{"Pages.pdf"};let path=folder.join(filename);
        match std::fs::remove_file(folder.join(if composing{"composition.json"}else{"pages.json"})){
            Ok(())=>{},Err(e)if e.kind()==std::io::ErrorKind::NotFound=>{},Err(_)=>return self.failure("io_error","Cannot release the owned page-selection request."),
        }
        let entries=match std::fs::read_dir(&folder).and_then(|items|items.collect::<std::io::Result<Vec<_>>>()){
            Ok(entries)=>entries,Err(_)=>return self.failure("io_error","Cannot inspect the owned page-output folder."),
        };
        if entries.len()!=1||entries[0].file_name()!=std::ffi::OsStr::new(filename){return self.failure("worker_failed","The page worker left unexpected output files.");}
        if matches!(self.kind,Kind::OrganizePages|Kind::MergeDocuments){
            if !config.can_add(proof.bytes){return self.failure("document_limit","Session document storage is full. Close an unused document before organizing pages.");}
            let id=self.id.clone();let modern=self.modern;let mut response=None;
            let adopted=config.adopt_authenticated_checked(self.directory.take().unwrap(),&proof,credential,|reply|{
                reply["pageCount"]=json!(page_count);
                response=Some(protocol::page_response(id,modern,reply.clone())?);Ok(())
            });
            match adopted{Ok(_)=>response.unwrap(),Err(message)=>self.failure("document_rejected",message)}
        }else{
            let _held=match super::config::verified_candidate(&path,&proof,false){Ok(file)=>file,Err(message)=>return self.failure("worker_failed",message)};
            let summary=crate::automation::path_result(json!({"pageCount":page_count,"bytes":proof.bytes,"sha256":proof.sha256}),"path",&path);
            let response=match protocol::page_response(self.id.clone(),self.modern,summary){Ok(value)=>value,Err(message)=>return self.failure("limit_exceeded",message)};
            let _=self.directory.take().unwrap().keep();response
        }
    }
    #[cfg(target_os = "linux")]
    fn split_completed(&self, result: Value, count: usize) -> Value {
        let candidate = self.directory.as_ref().unwrap().path().join("batch");
        if result["count"].as_u64() != Some(count as u64)
            || crate::automation::page_split::verify_parts(&candidate, count).is_err()
        {
            return self.failure("worker_failed", "The split worker did not produce the expected PDF parts.");
        }
        let output = self.split_output.as_ref().unwrap();
        let response = match protocol::page_response(self.id.clone(), self.modern, output.summary(count)) {
            Ok(response) => response,
            Err(message) => return self.failure("limit_exceeded", message),
        };
        if output.publish(&candidate).is_err() {
            return self.failure("io_error", "Cannot publish the split PDFs to a new output folder.");
        }
        response
    }
    pub fn poll(
        &mut self,
        previews: &mut PreviewStore,
        config: &mut Config,
        idle: bool,
        permit_commit: impl FnOnce() -> bool,
    ) -> Option<Value> {
        #[cfg(not(target_os = "linux"))]
        let _ = (idle, permit_commit);
        #[cfg(target_os = "linux")]
        let staging_removal = matches!(self.kind, Kind::StageContentRemoval);
        #[cfg(not(target_os = "linux"))]
        let staging_removal = false;
        if self.started.elapsed() > DEADLINE {
            self.stop();
            return Some(self.failure("timeout", "PDF operation exceeded the 120-second limit."));
        }
        let oversized = [&self.stdout, &self.stderr]
            .iter()
            .any(|file| file.metadata().map(|m| m.len() > MAX_REPLY).unwrap_or(true));
        if oversized {
            self.stop();
            return Some(self.failure("limit_exceeded", "PDF worker output exceeded its limit."));
        }
        match self.child.try_wait() {
            Ok(None) => None,
            Err(_) => {
                self.stop();
                Some(self.failure("worker_failed", "Cannot wait for the PDF worker."))
            }
            Ok(Some(_)) if staging_removal && !idle => None,
            Ok(Some(status)) => {
                if self.finish_stdin().is_err()&&status.success(){return Some(self.failure("worker_failed","Cannot deliver the configured PDF credential."));}
                let parsed = read_json(if status.success() && !staging_removal {
                    &mut self.stdout
                } else {
                    &mut self.stderr
                });
                let Ok(value) = parsed else {
                    return Some(self.failure(
                        "worker_failed",
                        "The PDF worker did not return a valid bounded result.",
                    ));
                };
                if !status.success() || value["ok"] != true {
                    let code = value["error"]["code"].as_str().unwrap_or("worker_failed");
                    let reason = value["error"]["reason"].as_str().unwrap_or_default();
                    if self.is_content_removal() && code == "invalid_request" {
                        if reason == content_removal::SUBSAMPLED_JPEG_REASON {
                            return Some(protocol::content_removal_wire_reply(protocol::tool_result(
                                self.id.clone(), self.modern, json!({"error": {
                                    "code": "invalid_request",
                                    "reason": content_removal::SUBSAMPLED_JPEG_REASON,
                                    "message": crate::EngineError::ContentRemovalSubsampledJpeg.to_string(),
                                }}), true,
                            )));
                        }
                        return Some(self.failure("invalid_request", content_removal::REFUSED));
                    }
                    if matches!(self.kind, Kind::InspectTextGroup | Kind::PreviewGroup) && code == "invalid_request" {
                        if let Some(message) = crate::automation::text_group_preview::refusal_message(reason) {
                            return Some(protocol::tool_result(self.id.clone(), self.modern, json!({
                                "error": {
                                    "code": code, "reason": reason, "message": message,
                                    "hint": crate::automation::text_group_preview::MCP_PARAGRAPH_HINT
                                }
                            }), true));
                        }
                    }
                    if matches!(self.kind, Kind::Preview | Kind::PreviewGroup | Kind::PreviewBatch) && code == "invalid_request"
                        && reason == crate::engine::TABLE_COLUMN_FIT_REASON
                    {
                        return Some(protocol::tool_result(self.id.clone(), self.modern, json!({
                            "error": { "code": code, "reason": reason, "message": crate::engine::TABLE_COLUMN_FIT_MESSAGE }
                        }), true));
                    }
                    if matches!(self.kind, Kind::Preview | Kind::PreviewBatch) && code == "invalid_request"
                        && reason == crate::engine::TEXT_NEIGHBOR_OVERLAP_REASON
                    {
                        let mut error = json!({
                            "code": code, "reason": reason,
                            "message": crate::engine::TEXT_NEIGHBOR_OVERLAP_MESSAGE,
                            "hint": crate::automation::text_group_preview::MCP_PARAGRAPH_HINT
                        });
                        if matches!(self.kind, Kind::PreviewBatch) {
                            let Some((index, page)) = batch_collision_member(&value["error"], &self.batch_pages) else {
                                return Some(self.failure("worker_failed", "The PDF worker returned an invalid text batch collision member."));
                            };
                            error["editIndex"] = json!(index);
                            error["page"] = json!(page);
                        }
                        return Some(protocol::tool_result(self.id.clone(), self.modern, json!({"error": error}), true));
                    }
                    if matches!(self.kind, Kind::PreviewParagraph) && code == "invalid_request" {
                        let message = match reason {
                            ANNOTATION_OVERLAP_REASON => Some("The paragraph would overlap a saved annotation or form field. Adjust the area or retry with fit enabled."),
                            AREA_TOO_SMALL_REASON => Some("The text does not fit in the paragraph area. Enlarge the area, shorten the text, or retry with fit enabled."),
                            CONTENT_OVERLAP_REASON => Some("The paragraph area overlaps neighboring page content. Adjust the area or retry with fit enabled."),
                            FIT_UNAVAILABLE_REASON => Some("No clear area can fit the paragraph at its current font sizes. Shorten the text, change its size, or adjust the area."),
                            _ => None,
                        };
                        if let Some(message) = message {
                            let mut error = json!({"code":"invalid_request","reason":reason,"message":message});
                            if reason == FIT_UNAVAILABLE_REASON {
                                error["hint"] = json!(FIT_UNAVAILABLE_HINT);
                            }
                            return Some(protocol::tool_result(self.id.clone(), self.modern, json!({
                                "error": error
                            }), true));
                        }
                    }
                    let (code, message) = safe_error(code);
                    return Some(self.failure(code, message));
                }
                let mut result = value["result"].clone();
                if !result.is_object() {
                    return Some(self.failure("worker_failed", "Invalid PDF worker result."));
                }
                if matches!(self.kind,Kind::OrganizePages|Kind::ExportPages|Kind::MergeDocuments|Kind::ExportComposition){return Some(self.pages_completed(result,config));}
                match self.kind {
                    #[cfg(target_os = "linux")]
                    Kind::ReviewContentRemoval { export_document: Some(document) } => return Some(
                        super::content_removal::retain_review(&mut config.documents[document], result, self.id.clone(), self.modern),
                    ),
                    Kind::ReviewContentRemoval { .. } => return Some(protocol::content_removal_wire_reply(
                        protocol::tool_result(self.id.clone(), self.modern, result, false),
                    )),
                    #[cfg(target_os = "linux")]
                    Kind::StageContentRemoval => return self.removal_export.as_ref()?.complete(
                        result, self.id.clone(), self.modern, permit_commit,
                    ),
                    #[cfg(target_os = "linux")]
                    Kind::SplitPages(count) => return Some(self.split_completed(result, count)),
                    Kind::Info => result["name"] = json!(self.name),
                    Kind::Text => {
                        match excerpt(&self.directory.as_ref().unwrap().path().join("text.txt")) {
                            Ok((text, truncated)) => {
                                result["text"] = json!(text);
                                result["truncated"] = json!(truncated);
                            }
                            Err(_) => {
                                return Some(
                                    self.failure(
                                        "io_error",
                                        "Cannot read the exported text excerpt.",
                                    ),
                                )
                            }
                        }
                    }
                    Kind::PreviewReplacement | Kind::Preview | Kind::PreviewGroup | Kind::PreviewBatch | Kind::PreviewParagraph | Kind::PreviewForm | Kind::PreviewComment | Kind::PreviewImage => {
                      let Some(protected)=result["protected"].as_bool()else{return Some(self.failure("worker_failed","Invalid preview protection status."))};
                      let credential=if protected{self.credential.clone()}else{None};
                      match previews.adopt_authenticated(self.directory.take().unwrap(), result,credential) {
                        Ok(adopted) => result = adopted,
                        Err(message) => return Some(self.failure("preview_rejected", message)),
                      }
                    },
                    Kind::Apply => {
                        let proof = self.candidate.as_ref().unwrap();
                        if result["bytes"].as_u64() != Some(proof.bytes)
                            || result["sha256"].as_str() != Some(proof.sha256.as_str())
                        {
                            return Some(self.failure(
                                "worker_failed",
                                "The applied document did not match its validated preview.",
                            ));
                        }
                        match config.adopt_authenticated(self.directory.take().unwrap(), proof,self.credential.clone()) {
                            Ok(adopted) => result = adopted,
                            Err(message) => {
                                return Some(self.failure("document_rejected", message))
                            }
                        }
                    }
                    Kind::PlanReplacement | Kind::Render | Kind::InspectText | Kind::InspectNestedText | Kind::InspectParagraph | Kind::InspectTextGroup | Kind::InspectForms | Kind::InspectComments | Kind::InspectImages | Kind::Save | Kind::OrganizePages | Kind::ExportPages | Kind::MergeDocuments | Kind::ExportComposition => {}
                }
                if matches!(self.kind,Kind::InspectImages|Kind::PreviewImage){
                    return Some(match protocol::image_result(self.id.clone(),self.modern,result.clone()){
                        Ok(response)=>response,
                        Err(message)=>{
                            if matches!(self.kind,Kind::PreviewImage){if let Some(id)=result["previewId"].as_str(){let _=previews.discard(id);}}
                            self.failure("limit_exceeded",message)
                        }
                    });
                }
                // The response is composed before keeping any exported files. The CLI
                // already uses lossless native-path JSON rather than serializing PathBuf.
                let response = if matches!(self.kind,Kind::InspectParagraph) {
                    protocol::paragraph_result(self.id.clone(), self.modern, result)
                } else if matches!(self.kind,Kind::PlanReplacement|Kind::PreviewReplacement){protocol::replacement_result(self.id.clone(),self.modern,result)} else if matches!(self.kind,Kind::InspectNestedText) {protocol::nested_result(self.id.clone(),self.modern,result)} else if matches!(self.kind,Kind::InspectForms) {protocol::forms_result(self.id.clone(),self.modern,result)} else if matches!(self.kind,Kind::InspectComments) {protocol::comments_result(self.id.clone(),self.modern,result)} else {protocol::tool_result(self.id.clone(), self.modern, result, false)};
                if matches!(self.kind, Kind::Text | Kind::Render | Kind::Save) {
                    let _ = self.directory.take().unwrap().keep();
                }
                Some(response)
            }
        }
    }
}
impl Drop for Worker {
    fn drop(&mut self) {
        self.stop();
    }
}
fn read_json(file: &mut File) -> Result<Value, ()> {
    file.seek(SeekFrom::Start(0)).map_err(|_| ())?;
    let mut data = Vec::new();
    file.take(MAX_REPLY + 1)
        .read_to_end(&mut data)
        .map_err(|_| ())?;
    if data.len() as u64 > MAX_REPLY {
        return Err(());
    }
    serde_json::from_slice(&data).map_err(|_| ())
}
fn feed_stdin(child:&mut Child,payload:crate::private_storage::Sensitive)->Result<JoinHandle<Result<(),()>>,&'static str>{
    let mut stdin=child.stdin.take().ok_or("Cannot connect private worker input.")?;
    std::thread::Builder::new().name("folio-worker-input".into()).spawn(move||stdin.write_all(&payload.0).map_err(|_|())).map_err(|_|"Cannot start private worker input.")
}
fn excerpt(path: &std::path::Path) -> std::io::Result<(String, bool)> {
    let file = File::open(path)?;
    let truncated = file.metadata()?.len() > 65536;
    let mut bytes = Vec::new();
    file.take(65536).read_to_end(&mut bytes)?;
    if let Err(e) = std::str::from_utf8(&bytes) {
        if e.error_len().is_some() {
            return Err(std::io::ErrorKind::InvalidData.into());
        }
        bytes.truncate(e.valid_up_to());
    }
    let text = String::from_utf8(bytes).map_err(|_| std::io::ErrorKind::InvalidData)?;
    Ok((
        text.strip_prefix('\u{feff}').unwrap_or(&text).to_owned(),
        truncated,
    ))
}
fn safe_error(code: &str) -> (&'static str, &'static str) {
    match code {
        "password_required" => (
            "password_required",
            "This PDF requires a launch credential. Configure --credentials before starting MCP.",
        ),
        "incorrect_password"=>("incorrect_password","The configured PDF credential is incorrect."),
        "permission_denied" => (
            "permission_denied",
            "The PDF does not permit this operation.",
        ),
        "unsupported_protection" => (
            "unsupported_protection",
            "This PDF protection is not supported.",
        ),
        "engine_unavailable" => (
            "engine_unavailable",
            "Cannot load PDFium. Configure --engine or package the renderer beside Folio.",
        ),
        "invalid_document" => ("invalid_document", "The PDF could not be processed."),
        "invalid_request" => (
            "invalid_request",
            "The PDF operation was rejected. Check page selection and document limits.",
        ),
        "limit_exceeded" => ("limit_exceeded", "The PDF exceeds an operation limit."),
        "io_error" => (
            "io_error",
            "The file operation failed. Check access permissions and available space.",
        ),
        _ => (
            "worker_failed",
            "The PDF worker could not complete this operation.",
        ),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    #[test]
    fn excerpt_preserves_utf8_at_the_exact_byte_boundary() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("text.txt");
        let text = format!("{}é", "x".repeat(65535));
        std::fs::write(&path, text).unwrap();
        let (text, truncated) = excerpt(&path).unwrap();
        assert!(truncated);
        assert_eq!(text, "x".repeat(65535));
    }

    #[test]
    fn worker_json_has_a_hard_byte_limit() {
        let mut file = tempfile::tempfile().unwrap();
        file.write_all(b"{}").unwrap();
        assert_eq!(read_json(&mut file).unwrap(), json!({}));
        file.set_len(MAX_REPLY + 1).unwrap();
        assert!(read_json(&mut file).is_err());
    }

    #[test]
    fn batch_collision_requires_an_index_and_matching_request_page() {
        let pages = [2, 1, 1];
        assert_eq!(batch_collision_member(&json!({"editIndex":1,"page":1}), &pages), Some((1, 1)));
        for error in [
            json!({"editIndex":3,"page":1}),
            json!({"editIndex":0,"page":1}),
            json!({"editIndex":-1,"page":1}),
            json!({"editIndex":1,"page":0}),
            json!({"editIndex":1,"page":"1"}),
            json!({"editIndex":1}),
            json!({"page":1}),
        ] {
            assert_eq!(batch_collision_member(&error, &pages), None, "{error}");
        }
    }

    #[cfg(windows)]
    fn sleeping_worker() -> Worker {
        use std::os::windows::process::CommandExt;
        let child = Command::new("powershell.exe")
            .args([
                "-NoProfile",
                "-NonInteractive",
                "-Command",
                "Start-Sleep -Seconds 30",
            ])
            .stdin(Stdio::piped())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .creation_flags(0x08000000)
            .spawn()
            .unwrap();
        Worker {
            id: json!(1),
            modern: true,
            child,
            stdout: tempfile::tempfile().unwrap(),
            stderr: tempfile::tempfile().unwrap(),
            directory: Some(tempfile::tempdir().unwrap()),
            started: Instant::now(),
            kind: Kind::Info,
            name: "test".into(),
            candidate: None,
            expected_pages: None,
            batch_pages: Vec::new(),
            credential:None,
            feeder:None,
            composition_credentials:Vec::new(),
            composition_selected:Vec::new(),
            _font_files: vec![],
            _image_files: vec![],
        }
    }

    #[cfg(windows)]
    #[test]
    fn deadline_reaps_the_owned_process() {
        let mut worker = sleeping_worker();
        worker.started = Instant::now() - DEADLINE - Duration::from_secs(1);
        let dir = tempfile::tempdir().unwrap();
        let source = dir.path().join("source.pdf");
        std::fs::write(&source, b"source").unwrap();
        let mut config = Config::load(vec![
            "--input".into(),
            source.into_os_string(),
            "--out-dir".into(),
            dir.path().as_os_str().to_owned(),
        ])
        .unwrap();
        let response = worker
            .poll(&mut PreviewStore::default(), &mut config, true, || true)
            .unwrap();
        assert_eq!(
            response["result"]["structuredContent"]["error"]["code"],
            "timeout"
        );
        assert!(worker.child.try_wait().unwrap().is_some());
    }

    #[cfg(windows)]
    #[test]
    fn image_deadline_refusal_has_a_bounded_final_envelope(){
        let mut worker=sleeping_worker();worker.kind=Kind::InspectImages;worker.id=json!("x".repeat(300000));worker.started=Instant::now()-DEADLINE-Duration::from_secs(1);
        let dir=tempfile::tempdir().unwrap();let source=dir.path().join("source.pdf");std::fs::write(&source,b"source").unwrap();let mut config=Config::load(vec!["--input".into(),source.into_os_string(),"--out-dir".into(),dir.path().as_os_str().to_owned()]).unwrap();
        let reply=worker.poll(&mut PreviewStore::default(),&mut config,true,||true).unwrap();assert!(reply["id"].is_null());assert_eq!(reply["error"]["code"],-32600);assert!(serde_json::to_vec(&reply).unwrap().len()+1<=256*1024);assert!(worker.child.try_wait().unwrap().is_some());
    }

    #[cfg(windows)]
    #[test]
    fn image_preview_budget_refusal_releases_owned_stage_and_capability(){
        use sha2::{Digest,Sha256};use std::os::windows::process::CommandExt;
        let dir=tempfile::tempdir().unwrap();let source=dir.path().join("source.pdf");std::fs::write(&source,b"source").unwrap();let mut config=Config::load(vec!["--input".into(),source.into_os_string(),"--out-dir".into(),dir.path().as_os_str().to_owned()]).unwrap();
        let stage=tempfile::tempdir().unwrap();let stage_path=stage.path().to_owned();let bundle=stage.path().join("Folio preview-test");std::fs::create_dir(&bundle).unwrap();std::fs::write(stage.path().join("edit.json"),b"{}").unwrap();
        let digest=Sha256::digest(b"fixture").iter().map(|b|format!("{b:02x}")).collect::<String>();let proof=json!({"bytes":7,"sha256":digest});for name in ["candidate.pdf","before.png","after.png"]{std::fs::write(bundle.join(name),b"fixture").unwrap();}
        let manifest=json!({"version":7,"sourceFingerprint":"a".repeat(64),"page":1,"selectionId":format!("image-v1-{}","a".repeat(64)),"oldText":"","replacement":"","candidate":proof,"before":proof,"after":proof,"image":{"action":{"kind":"remove"},"oldImage":{"corners":[{"x":0,"y":0},{"x":1,"y":0},{"x":1,"y":1},{"x":0,"y":1}],"bounds":{"x":0,"y":0,"width":1,"height":1},"pixelWidth":1,"pixelHeight":1}}});let bytes=serde_json::to_vec(&manifest).unwrap();let hash=Sha256::digest(&bytes).iter().map(|b|format!("{b:02x}")).collect::<String>();std::fs::write(bundle.join("manifest.json"),bytes).unwrap();
        crate::automation::text_preview::read_manifest(&bundle,&hash).unwrap();
        let mut child=Command::new("cmd.exe").args(["/c","exit","0"]).stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null()).creation_flags(0x08000000).spawn().unwrap();assert!(child.wait().unwrap().success());
        let mut stdout=tempfile::tempfile().unwrap();stdout.write_all(&serde_json::to_vec(&json!({"ok":true,"result":{"bundleName":"Folio preview-test","manifestSha256":hash,"protected":false}})).unwrap()).unwrap();
        let mut worker=Worker{id:json!("x".repeat(300000)),modern:true,child,stdout,stderr:tempfile::tempfile().unwrap(),directory:Some(stage),started:Instant::now(),kind:Kind::PreviewImage,name:"test".into(),candidate:None,expected_pages:None,batch_pages:vec![],credential:None,feeder:None,composition_credentials:vec![],composition_selected:vec![],_font_files:vec![],_image_files:vec![]};
        let mut previews=PreviewStore::default();let reply=worker.poll(&mut previews,&mut config,true,||true).unwrap();assert!(reply["id"].is_null());assert_eq!(reply["error"]["code"],-32600);assert!(serde_json::to_vec(&reply).unwrap().len()+1<=256*1024);assert_eq!(previews.list(),json!([]));assert!(!bundle.exists());assert!(!stage_path.exists());assert!(worker.directory.is_none());
    }

    #[cfg(windows)]
    #[test]
    fn dropping_worker_stops_process_and_cleans_its_stage() {
        use windows_sys::Win32::{
            Foundation::CloseHandle,
            System::Threading::{OpenProcess, WaitForSingleObject},
        };
        let worker = sleeping_worker();
        let path = worker.directory.as_ref().unwrap().path().to_owned();
        let process = unsafe { OpenProcess(0x00100000, 0, worker.child.id()) };
        assert!(!process.is_null());
        drop(worker);
        let wait = unsafe { WaitForSingleObject(process, 1000) };
        unsafe { CloseHandle(process) };
        assert_eq!(wait, 0, "Worker must have terminated");
        assert!(!path.exists());
    }
    #[cfg(windows)]
    #[test]
    fn credential_feeder_cancellation_reaps_and_joins_before_folder_drop(){
        use std::sync::{Arc,atomic::{AtomicBool,Ordering}};
        let mut worker=sleeping_worker();let mut input=worker.child.stdin.take().unwrap();
        let finished=Arc::new(AtomicBool::new(false));let signal=finished.clone();
        worker.feeder=Some(std::thread::spawn(move||{
            let payload=crate::private_storage::Sensitive(vec![b'x';128*1024]);
            let result=input.write_all(&payload.0).map_err(|_|());signal.store(true,Ordering::SeqCst);result
        }));
        std::thread::sleep(Duration::from_millis(30));assert!(!finished.load(Ordering::SeqCst));assert!(worker.child.try_wait().unwrap().is_none());
        let folder=worker.directory.as_ref().unwrap().path().to_owned();let started=Instant::now();drop(worker);
        assert!(started.elapsed()<Duration::from_secs(3));assert!(finished.load(Ordering::SeqCst));assert!(!folder.exists());
    }

    #[cfg(windows)]
    #[test]
    fn credential_feeder_early_exit_cannot_adopt_or_publish(){
        use std::os::windows::process::CommandExt;
        let dir=tempfile::tempdir().unwrap();let source=dir.path().join("source.pdf");std::fs::write(&source,b"source").unwrap();
        let mut config=Config::load(vec!["--input".into(),source.into_os_string(),"--out-dir".into(),dir.path().as_os_str().to_owned()]).unwrap();
        let mut worker=sleeping_worker();worker.stop();
        worker.child=Command::new("powershell.exe").args(["-NoProfile","-NonInteractive","-Command","exit 0"]).stdin(Stdio::piped()).stdout(Stdio::null()).stderr(Stdio::null()).creation_flags(0x08000000).spawn().unwrap();
        worker.feeder=Some(feed_stdin(&mut worker.child,crate::private_storage::Sensitive(vec![b'x';128*1024])).unwrap());
        let mut previews=PreviewStore::default();let deadline=Instant::now();let result=loop{
            if let Some(result)=worker.poll(&mut previews,&mut config,true,||true){break result;}
            assert!(deadline.elapsed()<Duration::from_secs(5));std::thread::sleep(Duration::from_millis(10));
        };
        assert_eq!(result["result"]["isError"],true);assert_eq!(result["result"]["structuredContent"]["error"]["code"],"worker_failed");
        assert!(result.to_string().contains("Cannot deliver the configured PDF credential"));assert_eq!(config.documents.len(),1);assert!(worker.feeder.is_none());
        let stage=worker.directory.as_ref().unwrap().path().to_owned();drop(worker);assert!(!stage.exists());
    }

    #[cfg(windows)]
    #[test]
    fn composition_rejects_unselected_or_malformed_protection_source_before_adoption(){
        use sha2::{Digest,Sha256};
        let dir=tempfile::tempdir().unwrap();let source=dir.path().join("source.pdf");std::fs::write(&source,b"source").unwrap();
        let mut config=Config::load(vec!["--input".into(),source.into_os_string(),"--out-dir".into(),dir.path().as_os_str().to_owned()]).unwrap();
        for value in[None,Some(json!(-1)),Some(json!(0)),Some(json!(2)),Some(json!(3)),Some(json!(1.5)),Some(json!("1"))]{
            let mut worker=sleeping_worker();worker.stop();worker.kind=Kind::MergeDocuments;worker.composition_credentials=vec![None,None];worker.composition_selected=vec![true,false];
            let folder=worker.directory.as_ref().unwrap().path().to_owned();std::fs::write(folder.join("Edited.pdf"),b"result").unwrap();
            let digest:String=Sha256::digest(b"result").iter().map(|b|format!("{b:02x}")).collect();let mut result=json!({"pageCount":1,"bytes":6,"sha256":digest});
            if let Some(value)=value{result["protectionSource"]=value;}
            let reply=worker.pages_completed(result,&mut config);assert_eq!(reply["result"]["isError"],true);assert_eq!(config.documents.len(),1);assert!(worker.directory.is_some());drop(worker);assert!(!folder.exists());
        }
    }

}
