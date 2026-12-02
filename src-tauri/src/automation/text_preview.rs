//! Native-validated preview bundles and exact, exclusive publication of their bytes.
use super::form_automation::{self,FormMetadata};
use super::font_inputs::{FontChoice, FontInputs};
use super::original_snapshot::OriginalSnapshot;
use super::paragraph_preview::{self, ParagraphMetadata};
use super::{inspection, nested_inspection, invalid, io, path_result, selected, Source};
use crate::{DocumentInfo, EngineResult, ExportRequest, PageContentReplacement, PdfEngine};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{
    fs::{self, File},
    io::{Read, Write},
    path::Path,
};

pub(crate) const MAX_BUNDLE: u64 = 512 * 1024 * 1024;
const MAX_PNG: u64 = 32 * 1024 * 1024;
const MAX_MANIFEST: u64 = 64 * 1024;
#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(crate) struct TextEdit {
    pub page: u32,
    pub selection_id: String,
    pub replacement: String,
    #[serde(default, skip_serializing_if = "Option::is_none", deserialize_with = "paragraph_preview::non_null")]
    pub font_id: Option<String>,
}
impl TextEdit {
    pub fn validate(&self) -> EngineResult<()> {
        if !(1..=10000).contains(&self.page)
            || !(valid_selection(&self.selection_id) || nested_inspection::valid_selection(&self.selection_id))
            || self.replacement.is_empty()
            || self.replacement.len() > 4096
            || self.font_id.as_deref().is_some_and(|id| !valid_hash(id))
        {
            return Err(invalid("Invalid text edit: choose an inspected selection and 1 to 4096 UTF-8 bytes of replacement text."));
        }
        Ok(())
    }
    pub fn read(path: &Path) -> EngineResult<Self> {
        let bytes = read_bounded(path, 32 * 1024)?;
        let edit: Self = serde_json::from_slice(&bytes)
            .map_err(|_| invalid("The edit request must match the declared JSON schema."))?;
        edit.validate()?;
        Ok(edit)
    }
}
pub(crate) fn valid_hash(value: &str) -> bool {
    value.len() == 64
        && value
            .bytes()
            .all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
}
pub(super) fn valid_selection(value: &str) -> bool {
    value.strip_prefix("text-v1-").is_some_and(valid_hash)
}

#[cfg(test)]
mod batch_preview_tests{
    use super::*;
    fn value()->Value{
        let proof=|data:&[u8]|json!({"sha256":hex(&Sha256::digest(data)),"bytes":data.len()});
        json!({"version":6,"sourceFingerprint":"d".repeat(64),"page":1,"selectionId":format!("batch-text-v1-{}","c".repeat(64)),"oldText":"","replacement":"",
            "candidate":proof(b"candidate"),"before":proof(b"before"),"after":proof(b"after"),
            "batch":{"version":1,"edits":[{"page":1,"selectionId":format!("text-v1-{}","a".repeat(64)),"oldText":"Alpha","replacement":"First"},{"page":2,"selectionId":format!("nested-text-v1-{}","b".repeat(64)),"oldText":"Beta","replacement":"Second"}],
            "pages":[{"page":1,"before":proof(b"before"),"after":proof(b"after")},{"page":2,"before":proof(b"page2 before"),"after":proof(b"page2 after")}]}})
    }
    #[test]
    fn batch_preview_manifest_binds_all_pages_and_legacy_primary_images(){
        let manifest:PreviewManifest=serde_json::from_value(value()).unwrap();manifest.validate().unwrap();
        assert_eq!(manifest.manifest_limit(),512*1024);assert_eq!(manifest.request_limit(),512*1024);
        assert_eq!(manifest.bytes(),b"candidate".len() as u64+b"before".len() as u64+b"after".len() as u64+b"page2 before".len() as u64+b"page2 after".len() as u64);
        for version in 1..=5{let mut bad=value();bad["version"]=json!(version);assert!(serde_json::from_value::<PreviewManifest>(bad).map_or(true,|m|m.validate().is_err()));}
        for mutate in 0..6{
            let mut bad=value();match mutate{0=>bad["batch"]["pages"][1]["page"]=json!(1),1=>bad["batch"]["pages"]=json!([bad["batch"]["pages"][0].clone()]),2=>bad["before"]["sha256"]=json!("e".repeat(64)),3=>bad["batch"]=Value::Null,4=>bad["batch"]["edits"][1]["page"]=json!(3),_=>bad["batch"]["pages"][1]["after"]["bytes"]=json!(u64::MAX)}
            assert!(serde_json::from_value::<PreviewManifest>(bad).map_or(true,|m|m.validate().is_err()),"mutation {mutate}");
        }
    }
    #[test]
    fn batch_preview_bundle_detects_missing_or_changed_secondary_image(){
        let dir=tempfile::tempdir().unwrap();let folder=dir.path();
        for(name,data)in [("candidate.pdf",b"candidate".as_slice()),("before.png",b"before"),("after.png",b"after"),("page-2-before.png",b"page2 before"),("page-2-after.png",b"page2 after")]{fs::write(folder.join(name),data).unwrap();}
        let bytes=serde_json::to_vec(&value()).unwrap();let hash=hex(&Sha256::digest(&bytes));fs::write(folder.join("manifest.json"),bytes).unwrap();
        validate_bundle(folder,&hash).unwrap();fs::write(folder.join("page-2-after.png"),b"changed").unwrap();assert!(validate_bundle(folder,&hash).is_err());
        fs::remove_file(folder.join("page-2-before.png")).unwrap();assert!(validate_bundle(folder,&hash).is_err());
    }
}
pub(super) fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}
fn open_regular(path: &Path) -> EngineResult<File> {
    let meta = fs::symlink_metadata(path).map_err(io)?;
    if !meta.is_file() || meta.file_type().is_symlink() {
        return Err(invalid(
            "A preview file is missing or is not a regular file.",
        ));
    }
    let file = File::open(path).map_err(io)?;
    if !file.metadata().map_err(io)?.is_file() {
        return Err(invalid("A preview file is not regular."));
    }
    Ok(file)
}
pub(super) fn read_bounded(path: &Path, limit: u64) -> EngineResult<Vec<u8>> {
    let file = open_regular(path)?;
    let mut bytes = Vec::new();
    file.take(limit + 1).read_to_end(&mut bytes).map_err(io)?;
    if bytes.len() as u64 > limit {
        return Err(invalid(
            "The preview request or manifest exceeds its byte limit.",
        ));
    }
    Ok(bytes)
}
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(crate) struct FileProof {
    pub sha256: String,
    pub bytes: u64,
}
pub(super) fn copy_hash(path: &Path, limit: u64, mut out: impl Write) -> EngineResult<FileProof> {
    let mut file = open_regular(path)?;
    let mut digest = Sha256::new();
    let mut count = 0u64;
    let mut chunk = [0u8; 32768];
    loop {
        let n = file.read(&mut chunk).map_err(io)?;
        if n == 0 {
            break;
        }
        count = count
            .checked_add(n as u64)
            .filter(|v| *v <= limit)
            .ok_or_else(|| invalid("Preview files exceed their byte limit."))?;
        digest.update(&chunk[..n]);
        out.write_all(&chunk[..n]).map_err(io)?;
    }
    Ok(FileProof {
        sha256: hex(&digest.finalize()),
        bytes: count,
    })
}
#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(crate) struct PreviewManifest {
    pub version: u32,
    pub source_fingerprint: String,
    pub page: u32,
    pub selection_id: String,
    pub old_text: String,
    pub replacement: String,
    #[serde(default, skip_serializing_if = "Option::is_none", deserialize_with = "paragraph_preview::non_null")]
    pub substitute_font: Option<FontChoice>,
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "paragraph_preview::non_null"
    )]
    pub paragraph: Option<ParagraphMetadata>,
    #[serde(default,skip_serializing_if="Option::is_none",deserialize_with="paragraph_preview::non_null")]
    pub form: Option<FormMetadata>,
    #[serde(default,skip_serializing_if="Option::is_none",deserialize_with="paragraph_preview::non_null")]
    pub image:Option<super::image_automation::ImageMetadata>,
    #[serde(default,skip_serializing_if="Option::is_none",deserialize_with="paragraph_preview::non_null")]
    pub comment_action:Option<super::comment_inspection::CommentAction>,
    #[serde(default,skip_serializing_if="Option::is_none",deserialize_with="paragraph_preview::non_null")]
    pub batch:Option<super::text_batch_preview::BatchMetadata>,
    pub candidate: FileProof,
    pub before: FileProof,
    pub after: FileProof,
}
impl PreviewManifest {
    pub(crate) fn add_comment_response(&self, response: &mut Value) {
        if matches!(self.version,8|9) {response["selectionId"]=json!(self.selection_id);}
        if let Some(action)=&self.comment_action {
            let fields=response.as_object_mut().unwrap();
            fields.remove("oldText");
            fields.remove("replacement");
            fields.insert("commentAction".into(),json!(action));
        }
    }
    pub fn manifest_limit(&self)->u64 {match self.version{3=>form_automation::MAX_MANIFEST as u64,6=>super::text_batch_preview::MAX_MANIFEST as u64,7=>super::image_automation::MAX_MANIFEST as u64,8|9=>super::comment_inspection::MAX_MANIFEST,_=>MAX_MANIFEST}}
    pub fn request_limit(&self)->u64 {match self.version{3=>form_automation::MAX_REQUEST as u64,6=>super::text_batch_preview::MAX_REQUEST as u64,8|9=>super::comment_inspection::MAX_REQUEST,_=>32*1024}}
    pub fn file_proofs(&self)->Vec<(String,&FileProof,u64)>{
        let mut files=vec![("candidate.pdf".into(),&self.candidate,MAX_BUNDLE)];
        if let Some(batch)=&self.batch{
            for page in &batch.pages{files.push((super::text_batch_preview::image_name(page.page,self.page,true),&page.before,MAX_PNG));files.push((super::text_batch_preview::image_name(page.page,self.page,false),&page.after,MAX_PNG));}
        }else{files.push(("before.png".into(),&self.before,MAX_PNG));files.push(("after.png".into(),&self.after,MAX_PNG));}
        files
    }
    pub fn bytes(&self) -> u64 {
        self.file_proofs().iter().fold(0u64,|n,(_,proof,_)|n.saturating_add(proof.bytes))
    }
    pub(super) fn validate(&self) -> EngineResult<()> {
        if self.version != 9 && self.comment_action.is_some() {
            return Err(invalid("Review action metadata requires preview version 9."));
        }
        if self.version==7{
            let image=self.image.as_ref().ok_or_else(||invalid("Missing image preview metadata."))?;image.validate()?;
            if self.paragraph.is_some()||self.form.is_some()||self.batch.is_some()||self.substitute_font.is_some()
                ||!(1..=10000).contains(&self.page)||!super::image_automation::valid_selection(&self.selection_id)
                ||!self.old_text.is_empty()||!self.replacement.is_empty(){return Err(invalid("Invalid image preview envelope."));}
        }else if self.image.is_some(){return Err(invalid("Image metadata requires preview version7."));}
        if self.version==6{
            let batch=self.batch.as_ref().ok_or_else(||invalid("Missing batch preview metadata."))?;batch.validate()?;
            if self.paragraph.is_some()||self.form.is_some()||self.substitute_font.is_some()||!super::text_batch_preview::valid_selection(&self.selection_id)||!self.old_text.is_empty()||!self.replacement.is_empty()
                ||self.page!=batch.pages[0].page||self.before!=batch.pages[0].before||self.after!=batch.pages[0].after{return Err(invalid("Invalid batch preview envelope."));}
        }else if self.batch.is_some(){return Err(invalid("Batch metadata requires preview version 6."));}
        if let Some(font) = &self.substitute_font {
            if !matches!(self.version, 1 | 4) {
                return Err(invalid("Single-run font metadata requires a text preview."));
            }
            font.validate()?;
        }
        match (self.version, &self.paragraph, &self.form) {
            (10, None, None) => {
                if !super::text_group_preview::valid_selection(&self.selection_id)
                    || !super::text_group_preview::valid_payload(self.page, &self.replacement)
                    || self.old_text.trim().is_empty()
                {
                    return Err(invalid("Invalid grouped text preview manifest."));
                }
            }
            (9,None,None)=>{
                let action=self.comment_action.as_ref().ok_or_else(||invalid("Missing review action metadata."))?;
                super::comment_inspection::validate_edit(self.page,&self.selection_id,&self.replacement)?;
                if !self.old_text.is_empty() || !self.replacement.is_empty() {
                    return Err(invalid("Review actions cannot include replacement text."));
                }
                action.validate()?;
            }
            (8,None,None)=>super::comment_inspection::validate_edit(self.page,&self.selection_id,&self.replacement)?,
            (7,None,None)=>{},
            (6,None,None)=>{},
            (version @ (1 | 4), None, None) => {
                let valid = if version == 1 {valid_selection(&self.selection_id)} else {nested_inspection::valid_selection(&self.selection_id)};
                if !valid {return Err(invalid("Text preview version and selection kind do not match."));}
                TextEdit {
                page: self.page,
                selection_id: self.selection_id.clone(),
                replacement: self.replacement.clone(),
                font_id: self.substitute_font.as_ref().map(|font| font.font_id.clone()),
            }
            .validate()?;
            },
            (version @ (2 | 5), Some(paragraph), None) => {
                paragraph.validate()?;
                if !(1..=10000).contains(&self.page)
                    || !paragraph_preview::valid_pair(&paragraph.seed_selection_id, &self.selection_id)
                    || (version == 5) != paragraph.occurrence_scope.is_some()
                    || paragraph.text() != self.replacement
                {
                    return Err(invalid("Invalid paragraph preview manifest."));
                }
            }
            (3,None,Some(form))=>{
                form.validate()?;
                if !(1..=10000).contains(&self.page) || !form_automation::valid_field(&self.selection_id) || !self.old_text.is_empty() || !self.replacement.is_empty() {return Err(invalid("Invalid form preview manifest."));}
            }
            _ => return Err(invalid("Invalid preview version or metadata.")),
        }
        if !valid_hash(&self.source_fingerprint)
            || self.old_text.len() > 16 * 1024
            || [&self.candidate, &self.before, &self.after]
                .iter()
                .any(|p| !valid_hash(&p.sha256) || p.bytes == 0 || p.bytes > MAX_BUNDLE)
            || self.before.bytes > MAX_PNG
            || self.after.bytes > MAX_PNG
            || self.bytes() > MAX_BUNDLE
        {
            return Err(invalid(
                "The preview manifest is invalid or exceeds its bounds.",
            ));
        }
        Ok(())
    }
}
pub(crate) fn read_manifest(folder: &Path, expected: &str) -> EngineResult<PreviewManifest> {
    if !valid_hash(expected) {
        return Err(invalid("Invalid preview manifest fingerprint."));
    }
    let bytes = read_bounded(&folder.join("manifest.json"), form_automation::MAX_MANIFEST as u64)?;
    if hex(&Sha256::digest(&bytes)) != expected {
        return Err(invalid(
            "The preview manifest changed. Create a fresh preview.",
        ));
    }
    let manifest: PreviewManifest = serde_json::from_slice(&bytes)
        .map_err(|_| invalid("The preview manifest schema is invalid."))?;
    manifest.validate()?;
    if bytes.len() as u64>manifest.manifest_limit() {return Err(invalid("Preview manifest exceeds its byte limit."));}
    if manifest.bytes() + bytes.len() as u64 > MAX_BUNDLE {
        return Err(invalid("Preview bundle exceeds its byte limit."));
    }
    Ok(manifest)
}
pub(crate) fn validate_bundle(folder: &Path, expected: &str) -> EngineResult<PreviewManifest> {
    let manifest = read_manifest(folder, expected)?;
    for (name, proof, limit) in manifest.file_proofs() {
        if copy_hash(&folder.join(name), limit, std::io::sink())? != *proof {
            return Err(invalid(
                "The preview files changed. Create a fresh preview.",
            ));
        }
    }
    Ok(manifest)
}

pub(super) fn preview(
    engine: &PdfEngine,
    info: &DocumentInfo,
    edit: TextEdit,
    parent: &Path,
    password: Option<&str>,
    original: &OriginalSnapshot,
    fonts: &FontInputs,
) -> EngineResult<Value> {
    edit.validate()?;
    let (run, source_fingerprint) =
        inspection::resolve_any(engine, info, edit.page, &edit.selection_id)?;
    let substitute_font = edit.font_id.as_deref()
        .map(|id| fonts.get(id).and_then(|asset| FontChoice::from_asset(&asset)))
        .transpose()?;
    let _font_install = fonts.install(&engine.fonts())?;
    let order = (0..info.pages.len()).collect::<Vec<_>>();
    let index = edit.page as usize - 1;
    let (changed,old_text) = match run {
        inspection::ResolvedText::Page(run) => (
            engine.replace_text_occurrence(&info.id,&order,index,run.object_index,&run.text,&edit.replacement,edit.font_id.as_deref())?,
            run.source_text.unwrap_or(run.text)),
        inspection::ResolvedText::Nested(run) => (
            engine.replace_form_text_occurrence(&info.id,&order,index,&run.object_path,&run.text,&edit.replacement,edit.font_id.as_deref())?,
            run.text),
    };
    let unchanged = old_text == edit.replacement && edit.font_id.is_none();
    publish(
        engine,
        info,
        changed,
        PreviewDescription {
            unchanged_input: unchanged.then_some(original),
            source_fingerprint,
            page: edit.page,
            selection_id: edit.selection_id,
            old_text,
            replacement: edit.replacement,
            substitute_font,
            paragraph: None,
            form: None,
            image:None,
            comment_action:None,
        },
        parent,
        password,
    )
}

pub(super) struct PreviewDescription<'a> {
    // Only selected after the request and native replacement have been validated.
    pub unchanged_input: Option<&'a OriginalSnapshot>,
    pub source_fingerprint: String,
    pub page: u32,
    pub selection_id: String,
    pub old_text: String,
    pub replacement: String,
    pub substitute_font: Option<FontChoice>,
    pub paragraph: Option<ParagraphMetadata>,
    pub form: Option<FormMetadata>,
    pub image:Option<super::image_automation::ImageMetadata>,
    pub comment_action:Option<super::comment_inspection::CommentAction>,
}

pub(super) fn publish(
    engine: &PdfEngine,
    info: &DocumentInfo,
    changed: PageContentReplacement,
    description: PreviewDescription<'_>,
    parent: &Path,
    password: Option<&str>,
) -> EngineResult<Value> {
    let order = (0..info.pages.len()).collect::<Vec<_>>();
    let candidate = Source {
        engine,
        info: changed.document,
    };
    if changed.page_indices != order || candidate.info.pages.len() != info.pages.len() {
        return Err(invalid("The text preview changed the source page order."));
    }
    let parent = parent.canonicalize().map_err(io)?;
    let staging = tempfile::Builder::new()
        .prefix("Folio preview-")
        .tempdir_in(parent)
        .map_err(io)?;
    let folder = staging.path();
    let pdf = folder.join("candidate.pdf");
    let candidate_proof = if let Some(original) = description.unchanged_input {
        original.write_candidate(&pdf)?
    } else {
        engine.export_pdf(
            ExportRequest {
                pages: selected(&candidate.info, None)?,
                flatten: false,
            },
            &pdf,
        )?;
        copy_hash(&pdf, MAX_BUNDLE, std::io::sink())?
    };
    let reopened = match password {
        Some(p) => engine.open_document_with_password(&pdf, p)?,
        None => engine.open_document(&pdf)?,
    };
    let reopened = Source {
        engine,
        info: reopened,
    };
    let comment_preview = description.selection_id.starts_with("comment-v1-");
    if comment_preview {
        super::comment_inspection::verify_saved_notes(engine, &candidate.info.id, &reopened.info.id)?;
    }
    for (name, source) in [("before.png", info), ("after.png", &reopened.info)] {
        let plan = selected(source, Some(description.page))?.remove(0);
        let png = engine.render_page_plan(plan, 1200)?;
        if png.len() as u64 > MAX_PNG {
            return Err(invalid("Preview image exceeds its byte limit."));
        }
        let mut file = fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(folder.join(name))
            .map_err(io)?;
        file.write_all(&png).map_err(io)?;
        file.sync_all().map_err(io)?;
    }
    let manifest = PreviewManifest {
        version: if description.comment_action.is_some() {9}else if comment_preview {8}else if description.image.is_some(){7}else if description.form.is_some() {3} else if description.paragraph.is_some() {
            if paragraph_preview::valid_nested_paragraph(&description.selection_id) {5} else {2}
        } else if super::text_group_preview::valid_selection(&description.selection_id) {
            10
        } else if nested_inspection::valid_selection(&description.selection_id) {
            4
        } else {
            1
        },
        source_fingerprint: description.source_fingerprint,
        page: description.page,
        selection_id: description.selection_id,
        old_text: description.old_text,
        replacement: description.replacement,
        substitute_font: description.substitute_font,
        paragraph: description.paragraph,
        form: description.form,
        image:description.image,
        comment_action:description.comment_action,
        batch:None,
        candidate: candidate_proof,
        before: copy_hash(&folder.join("before.png"), MAX_PNG, std::io::sink())?,
        after: copy_hash(&folder.join("after.png"), MAX_PNG, std::io::sink())?,
    };
    manifest.validate()?;
    let bytes =
        serde_json::to_vec(&manifest).map_err(|_| invalid("Cannot encode preview metadata."))?;
    if bytes.len() as u64 > manifest.manifest_limit() || manifest.bytes() + bytes.len() as u64 > MAX_BUNDLE {
        return Err(invalid("Preview bundle exceeds its byte limit."));
    }
    let manifest_hash = hex(&Sha256::digest(&bytes));
    fs::write(folder.join("manifest.json"), bytes).map_err(io)?;
    let mut result = json!({"bundleName":folder.file_name().and_then(|s|s.to_str()).ok_or_else(||invalid("Invalid preview bundle name."))?,
        "manifestSha256":manifest_hash,"page":manifest.page,"sourceFingerprint":manifest.source_fingerprint,
        "oldText":manifest.old_text,"replacement":manifest.replacement,"candidateSha256":manifest.candidate.sha256,"protected":info.protection.is_some()});
    if let Some(paragraph) = &manifest.paragraph {
        result["paragraphId"] = json!(manifest.selection_id);
        result["paragraph"] = json!(paragraph);
    }
    if let Some(font) = &manifest.substitute_font { result["substituteFont"] = json!(font); }
    if manifest.version == 10 { result["selectionId"] = json!(manifest.selection_id); }
    manifest.add_comment_response(&mut result);
    if let Some(form)=&manifest.form {result.as_object_mut().unwrap().remove("oldText");result.as_object_mut().unwrap().remove("replacement");result["fieldId"]=json!(manifest.selection_id);result["form"]=json!(form);}
    if let Some(image)=&manifest.image{result.as_object_mut().unwrap().remove("oldText");result.as_object_mut().unwrap().remove("replacement");result["selectionId"]=json!(manifest.selection_id);result["image"]=json!(image);}
    result = path_result(result, "folder", folder);
    for (field, name) in [
        ("candidate", "candidate.pdf"),
        ("before", "before.png"),
        ("after", "after.png"),
    ] {
        result = path_result(result, field, &folder.join(name));
    }
    if manifest.image.is_some(){super::image_automation::check_response(&json!({"schemaVersion":1,"ok":true,"command":"preview-image","result":&result}))?;}
    let _ = staging.keep();
    Ok(result)
}

pub(super) fn save(folder: &Path, manifest_hash: &str, output: &Path) -> EngineResult<Value> {
    if !output
        .extension()
        .is_some_and(|e| e.eq_ignore_ascii_case("pdf"))
    {
        return Err(invalid("Choose a new .pdf output filename."));
    }
    super::ensure_absent(output)?;
    let manifest = validate_bundle(folder, manifest_hash)?;
    let parent = output
        .parent()
        .filter(|p| !p.as_os_str().is_empty())
        .unwrap_or(Path::new("."))
        .canonicalize()
        .map_err(io)?;
    let output = parent.join(
        output
            .file_name()
            .ok_or_else(|| invalid("Choose a PDF output filename."))?,
    );
    let mut staged = tempfile::NamedTempFile::new_in(parent).map_err(io)?;
    let copied = copy_hash(
        &folder.join("candidate.pdf"),
        MAX_BUNDLE,
        staged.as_file_mut(),
    )?;
    if copied != manifest.candidate {
        return Err(invalid(
            "The candidate changed while saving. Create a fresh preview.",
        ));
    }
    staged.as_file_mut().sync_all().map_err(io)?;
    let result = path_result(
        json!({"bytes":copied.bytes,"sha256":copied.sha256,"page":manifest.page}),
        "path",
        &output,
    );
    staged.persist_noclobber(&output).map_err(|e| {
        if e.error.kind() == std::io::ErrorKind::AlreadyExists {
            invalid("The output already exists. Choose a new filename.")
        } else {
            io(&e.error)
        }
    })?;
    Ok(result)
}

#[cfg(test)]
mod nested_manifest_tests {
    use super::*;

    #[test]
    fn single_run_font_metadata_is_optional_bounded_and_text_only() {
        let choice=json!({"fontId":"f".repeat(64),"name":"Chosen font","weight":400,"italic":false,"bytes":1024});
        for (version,prefix) in [(1,"text-v1-"),(4,"nested-text-v1-")] {
            let old=manifest(version,format!("{prefix}{}","e".repeat(64)));
            old.validate().unwrap();let mut value=serde_json::to_value(old).unwrap();
            assert!(value.get("substituteFont").is_none());
            value["substituteFont"]=choice.clone();
            serde_json::from_value::<PreviewManifest>(value.clone()).unwrap().validate().unwrap();
            for (field,bad) in [("fontId",json!("invalid")),("name",json!("x".repeat(513))),("bytes",json!(16*1024*1024+1)),("weight",json!(1001))] {
                let mut invalid=value.clone();invalid["substituteFont"][field]=bad;
                assert!(serde_json::from_value::<PreviewManifest>(invalid).unwrap().validate().is_err());
            }
            value["substituteFont"]=Value::Null;
            assert!(serde_json::from_value::<PreviewManifest>(value).is_err());
        }
        let mut paragraph=serde_json::to_value(manifest(1,format!("text-v1-{}","e".repeat(64)))).unwrap();
        paragraph["version"]=json!(2);paragraph["selectionId"]=json!(format!("paragraph-v1-{}","e".repeat(64)));
        paragraph["paragraph"]=json!({"seedSelectionId":format!("text-v1-{}","e".repeat(64)),"runs":[{"text":"New","styleId":0}],"bounds":{"x":10.,"y":10.,"width":100.,"height":50.},"alignment":"left","lineSpacing":1.2});
        serde_json::from_value::<PreviewManifest>(paragraph.clone()).unwrap().validate().unwrap();
        paragraph["substituteFont"]=choice;
        assert!(serde_json::from_value::<PreviewManifest>(paragraph).unwrap().validate().is_err());
    }

    fn manifest(version: u32, selection_id: String) -> PreviewManifest {
        serde_json::from_value(json!({
            "version":version,"sourceFingerprint":"a".repeat(64),"page":1,
            "selectionId":selection_id,"oldText":"Old","replacement":"New",
            "candidate":{"sha256":"b".repeat(64),"bytes":1},
            "before":{"sha256":"c".repeat(64),"bytes":1},
            "after":{"sha256":"d".repeat(64),"bytes":1}
        }))
        .unwrap()
    }

    #[test]
    fn nested_preview_version_cannot_masquerade_as_page_text() {
        let page = format!("text-v1-{}", "e".repeat(64));
        let nested = format!("nested-text-v1-{}", "e".repeat(64));
        assert!(manifest(1, page.clone()).validate().is_ok());
        assert!(manifest(4, nested.clone()).validate().is_ok());
        assert!(manifest(1, nested.clone()).validate().is_err());
        assert!(manifest(4, page).validate().is_err());
        assert!(manifest(2, nested.clone()).validate().is_err());
        assert!(manifest(3, nested).validate().is_err());
    }
}
