//! Current-workspace replacement planning. Executable edits never cross IPC.
use super::*;
use serde::{Deserialize,Serialize};
use super::workspace_text_batch::{WorkspaceTextBatchEdit,WorkspaceSourceReplacement};
use super::physical_units::Scale;
use super::replacement_plan::{ReplacementSnippet,TextReplacementPagePlan,TextReplacementMatch,TextReplacementBlocker};
use sha2::{Digest,Sha256};
#[path="workspace_replacement_overlays.rs"]mod overlays;
pub(crate) const MAX_PENDING_BYTES:usize=512*1024*1024;
pub(crate) struct WorkspaceReplacementSnapshot {pub(crate) pages:Vec<PagePlan>,_resources:super::page_image_render::Resources}

#[derive(Debug,Clone,PartialEq,Eq,Hash,Serialize,Deserialize)]
#[serde(rename_all="camelCase",deny_unknown_fields)]
pub struct WorkspaceReplacementSelection {pub page_id:String,pub match_index:usize}
#[derive(Debug,Clone,Serialize,Deserialize)]
#[serde(rename_all="camelCase",deny_unknown_fields)]
pub struct WorkspaceReplacementIntent {
    pub query:String,pub replacement:String,
    #[serde(default)]pub options:PageSearchOptions,
    #[serde(default)]pub selected:Option<Vec<WorkspaceReplacementSelection>>,
    #[serde(default)]pub scope_page_id:Option<String>,
    #[serde(default)]pub scope_page_ids:Option<Vec<String>>,
}
#[derive(Debug,Clone,Serialize)]
#[serde(rename_all="camelCase")]
pub struct WorkspaceReplacementMatch {
    pub match_index:usize,pub overlay_id:Option<String>,pub rects:Vec<AnnotationRect>,pub selected:bool,pub blocker:Option<String>,
    #[serde(skip_serializing_if="Vec::is_empty")]
    pub(super) paragraph_spans:Vec<super::replacement_plan::ReplacementParagraphSpan>,
    #[serde(skip_serializing_if="Option::is_none")]
    snippet:Option<ReplacementSnippet>,
}
#[derive(Debug,Clone,Serialize)]
#[serde(rename_all="camelCase")]
pub struct WorkspaceReplacementPage {pub page_id:String,pub matches:Vec<WorkspaceReplacementMatch>}
#[derive(Debug,Clone,Serialize)]
#[serde(rename_all="camelCase")]
pub struct WorkspaceOverlayReplacement {pub page_id:String,pub overlay_id:String,pub expected_text:String,pub text:Option<String>}
#[derive(Debug,Clone,Serialize)]
#[serde(rename_all="camelCase")]
pub struct WorkspaceReplacementPlan {
    pub plan_id:String,pub query:String,pub replacement:String,pub options:PageSearchOptions,
    pub pages:Vec<WorkspaceReplacementPage>,pub selected_count:usize,pub blocked_count:usize,
    pub affected_page_ids:Vec<String>,pub batch_blocker:Option<String>,pub can_apply:bool,
    #[serde(skip)]pub(super) binding:String,
    #[serde(skip)]pub(super) native_edits:Vec<WorkspaceTextBatchEdit>,
    #[serde(skip)]pub(super) overlay_edits:Vec<WorkspaceOverlayReplacement>,
}
#[derive(Debug,Clone,Serialize)]
#[serde(rename_all="camelCase")]
pub struct WorkspaceReplacementResult {
    pub sources:Vec<WorkspaceSourceReplacement>,pub overlays:Vec<WorkspaceOverlayReplacement>,
    #[serde(skip)]pub(crate) retained_bytes:usize,
}

pub(super) enum Request {
    #[cfg(test)]
    Count{reply:mpsc::Sender<usize>},
    Capture{pages:Vec<PagePlan>,control:crate::ReplacementPlanningControl,reply:mpsc::Sender<EngineResult<()>>},
    CheckSources{originals:Vec<String>,candidates:Vec<String>,reply:mpsc::Sender<EngineResult<()>>},
    Plan{pages:Vec<PagePlan>,intent:WorkspaceReplacementIntent,control:crate::ReplacementPlanningControl,reply:mpsc::Sender<EngineResult<WorkspaceReplacementPlan>>},
    Preview{pages:Vec<PagePlan>,plan:WorkspaceReplacementPlan,control:crate::ReplacementPlanningControl,reply:mpsc::Sender<EngineResult<WorkspaceReplacementResult>>},
}
fn invalid()->EngineError{EngineError::InvalidRequest("Workspace replacement is invalid, stale or exceeds its limits; no partial result was returned.".into())}
fn bounded(value:&impl Serialize,max:usize)->EngineResult<Vec<u8>>{
    let mut writer=crate::pdf_output::BoundedWriter::new(max);serde_json::to_writer(&mut writer,value).map_err(|_|invalid())?;writer.finish().map_err(|_|invalid())
}
fn bound_workspace_plan(plan:&mut WorkspaceReplacementPlan,include_paragraph_spans:&mut bool,include_snippets:&mut bool)->EngineResult<()> {
    const LIMIT:usize=4*1024*1024;
    if *include_snippets {
        if bounded(plan,LIMIT).is_ok(){return Ok(());}
        // Keep edit handoff metadata ahead of optional display excerpts.
        *include_snippets=false;
        for page in &mut plan.pages { for row in &mut page.matches { row.snippet=None; } }
    }
    match bounded(plan,LIMIT){
        Err(_) if *include_paragraph_spans=>{
            // Optional handoff data must not prevent an otherwise valid Replace plan.
            *include_paragraph_spans=false;
            for page in &mut plan.pages { for row in &mut page.matches { row.paragraph_spans.clear(); } }
            bounded(plan,LIMIT).map(|_|())
        }
        result=>result.map(|_|()),
    }
}
fn validate_intent<'a>(pages:&[PagePlan],intent:&'a WorkspaceReplacementIntent)->EngineResult<Option<HashSet<&'a str>>> {
    if pages.is_empty()||pages.len()>10000||intent.selected.as_ref().is_some_and(|s|s.len()>10000){return Err(invalid());}
    super::document_replacement_plan::validate(&intent.query,&intent.replacement,None)?;
    let ids=match (&intent.scope_page_id,&intent.scope_page_ids){
        (None,None)=>None,
        (Some(id),None)=>Some(std::slice::from_ref(id)),
        (None,Some(ids))=>Some(ids.as_slice()),
        (Some(_),Some(_))=>return Err(invalid()),
    };
    let scope=if let Some(ids)=ids{
        if ids.is_empty()||ids.len()>pages.len(){return Err(invalid());}
        let known=pages.iter().map(|page|page.id.as_str()).collect::<HashSet<_>>();
        let mut scope=HashSet::with_capacity(ids.len());
        for id in ids{
            if id.is_empty()||id.len()>256||!known.contains(id.as_str())||!scope.insert(id.as_str()){return Err(invalid());}
        }
        Some(scope)
    }else{None};
    if let Some(selected)=&intent.selected{let mut seen=HashSet::new();if selected.iter().any(|s|s.page_id.is_empty()||s.page_id.len()>256||s.match_index>=1000||scope.as_ref().is_some_and(|ids|!ids.contains(s.page_id.as_str()))||!seen.insert(s)){return Err(invalid());}}
    Ok(scope)
}
fn visible(rects:&[AnnotationRect],crop:Option<&AnnotationRect>)->bool {
    crop.is_none_or(|crop|rects.iter().any(|r|r.x<crop.x+crop.width&&r.x+r.width>crop.x&&r.y<crop.y+crop.height&&r.y+r.height>crop.y))
}
fn blocker(value:TextReplacementBlocker)->String {
    use TextReplacementBlocker::*;
    match value{
        NeedsRemoval=>"Removing this entire native text object needs the text-removal tool.",
        NeedsParagraphLayout=>"This replacement needs paragraph layout.",
        CrossObject=>"This match spans separate PDF text objects.",
        Ineligible=>"The original text cannot be edited with its current font or permissions.",
        ReplacementTooLong|TooManyEdits|BatchBytes=>"The selected native text exceeds the replacement batch limits.",
        _=>"This match cannot be bound safely to the original PDF text.",
    }.into()
}
impl PdfEngine {
    #[cfg(test)]
    pub(crate) fn workspace_replacement_source_count(&self)->EngineResult<usize>{
        let(reply,receive)=mpsc::channel();self.send(WorkerRequest::WorkspaceReplacement(Request::Count{reply}))?;receive.recv().map_err(|_|EngineError::WorkerStopped)
    }
    pub(crate) fn capture_workspace_replacement(&self,pages:Vec<PagePlan>,control:crate::ReplacementPlanningControl)->EngineResult<WorkspaceReplacementSnapshot>{
        if pages.is_empty()||pages.len()>10000{return Err(invalid());}bounded(&pages,8*1024*1024)?;
        let resources=self.capture_export_resources(&pages)?;let(reply,receive)=mpsc::channel();
        self.send(WorkerRequest::WorkspaceReplacement(Request::Capture{pages:pages.clone(),control,reply}))?;
        receive.recv().map_err(|_|EngineError::WorkerStopped)??;Ok(WorkspaceReplacementSnapshot{pages,_resources:resources})
    }
    pub(crate) fn check_workspace_replacement_sources(&self,originals:Vec<String>,candidates:Vec<String>)->EngineResult<()>{
        if originals.len()>10000||candidates.len()>32{return Err(invalid());}let(reply,receive)=mpsc::channel();self.send(WorkerRequest::WorkspaceReplacement(Request::CheckSources{originals,candidates,reply}))?;
        receive.recv().map_err(|_|EngineError::WorkerStopped)?
    }
    pub fn plan_workspace_replacement(&self,pages:&[PagePlan],intent:&WorkspaceReplacementIntent,control:crate::ReplacementPlanningControl)->EngineResult<WorkspaceReplacementPlan>{
        validate_intent(pages,intent)?;bounded(&pages,8*1024*1024)?;control.check()?;
        let(reply,receive)=mpsc::channel();self.send(WorkerRequest::WorkspaceReplacement(Request::Plan{pages:pages.to_vec(),intent:intent.clone(),control,reply}))?;
        receive.recv().map_err(|_|EngineError::WorkerStopped)?
    }
    pub fn preview_workspace_replacement(&self,pages:&[PagePlan],plan:&WorkspaceReplacementPlan,control:crate::ReplacementPlanningControl)->EngineResult<WorkspaceReplacementResult>{
        bounded(&pages,8*1024*1024)?;control.check()?;
        let(reply,receive)=mpsc::channel();self.send(WorkerRequest::WorkspaceReplacement(Request::Preview{pages:pages.to_vec(),plan:plan.clone(),control,reply}))?;
        receive.recv().map_err(|_|EngineError::WorkerStopped)?
    }
}
impl WorkerRuntime {
    pub(super) fn handle_workspace_replacement(&mut self,request:Request){
        match request{
            #[cfg(test)]
            Request::Count{reply}=>{let _=reply.send(self.documents.len());}
            Request::Capture{pages,control,reply}=>{let result=(||{self.workspace_binding(&pages,&control)?;self.raw_workspace(&pages,&control)?;Ok(())})();let _=reply.send(result);}
            Request::CheckSources{originals,candidates,reply}=>{let result=(||{for id in originals{self.copying_document(&id)?;}for id in candidates{self.copying_document(&id)?;self.editing_document(&id)?;}Ok(())})();let _=reply.send(result);}
            Request::Plan{pages,intent,control,reply}=>{let result=self.plan_workspace_replacement(&pages,&intent,&control);let _=reply.send(result);}
            Request::Preview{pages,plan,control,reply}=>{
                let result=self.preview_workspace_replacement(&pages,&plan,&control);
                if let Err(mpsc::SendError(Ok(result)))=reply.send(result){for source in result.sources{self.discard_unpublished_source(&source.document.id);}}
            }
        }
    }
    fn workspace_binding(&self,pages:&[PagePlan],control:&crate::ReplacementPlanningControl)->EngineResult<String>{
        let mut sources=std::collections::BTreeMap::new();
        bounded(&pages,8*1024*1024)?;
        for page in pages{
            control.check()?;
            self.copying_document(&page.source_id)?;
            if !sources.contains_key(&page.source_id){let digest=Sha256::digest(self.document(&page.source_id)?.bytes()?.as_ref());sources.insert(page.source_id.clone(),digest.iter().map(|b|format!("{b:02x}")).collect::<String>());}
        }
        let bytes=bounded(&(pages,sources),8*1024*1024)?;Ok(Sha256::digest(bytes).iter().map(|b|format!("{b:02x}")).collect())
    }
    pub(super) fn validate_replacement_raw_workspace(&self,pages:&[PagePlan],control:&crate::ReplacementPlanningControl)->EngineResult<()>{
        if pages.is_empty()||pages.len()>10000{return Err(invalid());}let mut ids=HashSet::new();
        for page in pages{control.check()?;if !ids.insert(&page.id){return Err(invalid());}self.validate_export(&ExportRequest{pages:vec![page.clone()],flatten:false})?;}Ok(())
    }
    fn raw_workspace(&self,pages:&[PagePlan],control:&crate::ReplacementPlanningControl)->EngineResult<Vec<PagePlan>>{
        let mut raw=pages.to_vec();for page in &mut raw{control.check()?;page.scale(self.source_page_unit(&page.source_id,page.page_index)?.recip())?;}
        self.validate_replacement_raw_workspace(&raw,control)?;Ok(raw)
    }
    fn workspace_locked_discovery(&mut self,page:&PagePlan,intent:&WorkspaceReplacementIntent,binding:&str)->EngineResult<TextReplacementPagePlan>{
        let found=self.search_page(&page.source_id,page.page_index,&intent.query,intent.options)?;if found.truncated{return Err(invalid());}
        Ok(TextReplacementPagePlan{source_id:page.source_id.clone(),source_fingerprint:binding.into(),page_index:page.page_index,width:page.width,height:page.height,query:intent.query.clone(),replacement:intent.replacement.clone(),options:intent.options,
            matches:found.matches.into_iter().enumerate().map(|(i,rects)|TextReplacementMatch{match_index:i,character_start:0,character_end:0,rects,source_range:None,selected:false,blocker:Some(TextReplacementBlocker::Ineligible),source_reason:None,paragraph_spans:vec![],snippet:None}).collect(),edits:vec![],selected_count:0,blocked_count:0,batch_blocker:None,can_apply:false})
    }
    pub(super) fn plan_workspace_replacement(&mut self,pages:&[PagePlan],intent:&WorkspaceReplacementIntent,control:&crate::ReplacementPlanningControl)->EngineResult<WorkspaceReplacementPlan>{
        let scope=validate_intent(pages,intent)?;control.check()?;let binding=self.workspace_binding(pages,control)?;let raw=self.raw_workspace(pages,control)?;
        // Bind previews to the whole document but discover matches only in scope.
        let scoped_count=scope.as_ref().map_or(pages.len(),HashSet::len);
        let scoped_pages=pages.iter().zip(&raw).filter(|(page,_)|scope.as_ref().is_none_or(|ids|ids.contains(page.id.as_str())));
        let selected=intent.selected.as_ref().map(|s|s.iter().map(|s|(s.page_id.as_str(),s.match_index)).collect::<HashSet<_>>());
        let chosen=|id:&str,index:usize|selected.as_ref().is_none_or(|s|s.contains(&(id,index)));
        let mut result=WorkspaceReplacementPlan{plan_id:Uuid::new_v4().to_string(),query:intent.query.clone(),replacement:intent.replacement.clone(),options:intent.options,pages:vec![],selected_count:0,blocked_count:0,affected_page_ids:vec![],batch_blocker:None,can_apply:false,binding,native_edits:vec![],overlay_edits:vec![]};
        let mut total=0;let mut bytes=0usize;let mut include_paragraph_spans=true;let mut include_snippets=true;control.checkpoint(0,scoped_count)?;
        for (index,(page,raw_page))in scoped_pages.enumerate(){
            control.check()?;let editable=self.editing_document(&page.source_id).is_ok();let unit=self.source_page_unit(&page.source_id,page.page_index)?;
            let page_rect=AnnotationRect{x:0.,y:0.,width:page.width,height:page.height};
            let snippet_view=include_snippets.then(||page.crop.as_ref().unwrap_or(&page_rect));
            let mut native=if editable{
                self.plan_text_replacement_page_with_selection(&page.source_id,page.page_index,&intent.query,&intent.replacement,intent.options,snippet_view.map(|view|(view,unit)),|matches|{
                    if selected.is_none()&&page.crop.is_none(){return Ok(None);}
                    let mut indices=Vec::new();
                    let mut ordinal=0;
                    for (index,rects) in matches.iter().enumerate(){
                        if let Some(crop)=page.crop.as_ref(){
                            let mut physical=rects.clone();physical.scale(unit)?;
                            if !visible(&physical,Some(crop)){continue;}
                        }
                        if chosen(&page.id,ordinal){indices.push(index);}
                        ordinal+=1;
                    }
                    Ok(Some(indices))
                })?
            }else{self.workspace_locked_discovery(raw_page,intent,&result.binding)?};
            native.scale(unit)?;
            if native.batch_blocker.is_some(){result.batch_blocker=Some("The selected native text exceeds a page batch limit.".into());}
            let mut rows=Vec::new();
            for found in native.matches.into_iter().filter(|found|visible(&found.rects,page.crop.as_ref())){
                let ordinal=rows.len();rows.push(WorkspaceReplacementMatch{match_index:ordinal,overlay_id:None,rects:found.rects,selected:chosen(&page.id,ordinal),blocker:found.blocker.map(blocker),paragraph_spans:if include_paragraph_spans{found.paragraph_spans}else{vec![]},snippet:found.snippet});
            }
            let native_changed=!native.edits.is_empty();
            result.native_edits.extend(native.edits.into_iter().map(|edit|WorkspaceTextBatchEdit{page_id:page.id.clone(),edit}));
            let before=result.overlay_edits.len();
            self.plan_workspace_overlays(page,intent,&chosen,&mut rows,&mut result.overlay_edits,snippet_view)?;
            if native_changed||result.overlay_edits.len()>before{result.affected_page_ids.push(page.id.clone());}
            if rows.len()>1000{return Err(invalid());}total+=rows.len();if total>10000{return Err(invalid());}
            result.selected_count+=rows.iter().filter(|m|m.selected).count();result.blocked_count+=rows.iter().filter(|m|m.selected&&m.blocker.is_some()).count();
            if !rows.is_empty(){result.pages.push(WorkspaceReplacementPage{page_id:page.id.clone(),matches:rows});}
            bound_workspace_plan(&mut result,&mut include_paragraph_spans,&mut include_snippets)?;control.checkpoint(index+1,scoped_count)?;
        }
        for edit in &result.native_edits{bytes=bytes.checked_add(edit.edit.expected_text.len()+edit.edit.replacement.len()).ok_or_else(invalid)?;}
        for edit in &result.overlay_edits{bytes=bytes.checked_add(edit.expected_text.len()+edit.text.as_ref().map_or(0,String::len)).ok_or_else(invalid)?;}
        if selected.as_ref().is_some_and(|set|set.iter().any(|(id,index)|!result.pages.iter().any(|p|p.page_id==*id&&p.matches.get(*index).is_some()))){return Err(invalid());}
        if result.blocked_count>0{result.batch_blocker=Some("Some selected matches cannot be replaced. Review their reasons or choose an explicit subset.".into());}
        if result.native_edits.len()+result.overlay_edits.len()>64||result.affected_page_ids.len()>32||bytes>512*1024{result.batch_blocker=Some("Replace is limited to 64 changed text objects, 32 changed pages and 512 KiB of batch text.".into());}
        if result.batch_blocker.is_some(){result.native_edits.clear();result.overlay_edits.clear();result.affected_page_ids.clear();}
        result.can_apply=!result.native_edits.is_empty()||!result.overlay_edits.is_empty();bound_workspace_plan(&mut result,&mut include_paragraph_spans,&mut include_snippets)?;control.check()?;Ok(result)
    }
    pub(super) fn preview_workspace_replacement(&mut self,pages:&[PagePlan],plan:&WorkspaceReplacementPlan,control:&crate::ReplacementPlanningControl)->EngineResult<WorkspaceReplacementResult>{
        control.check()?;if !plan.can_apply||plan.batch_blocker.is_some()||self.workspace_binding(pages,control)?!=plan.binding{return Err(invalid());}
        let raw=self.raw_workspace(pages,control)?;
        let staged=if plan.native_edits.is_empty(){vec![]}else{self.replace_workspace_text_batch(&raw,&plan.native_edits,control)?.sources};
        let mut result=WorkspaceReplacementResult{sources:staged,overlays:plan.overlay_edits.clone(),retained_bytes:0};
        let operation=(||{
            result.retained_bytes=self.workspace_candidate_bytes(result.sources.iter().map(|source|source.document.id.as_str()))?;
            for source in &mut result.sources{for(index,page)in source.document.pages.iter_mut().enumerate(){page.scale(self.source_page_unit(&source.document.id,index)?)?;}}
            bounded(&result,4*1024*1024)?;control.check()?;Ok(())
        })();
        if let Err(error)=operation{for source in result.sources{self.discard_unpublished_source(&source.document.id);}return Err(error);}Ok(result)
    }
}
#[cfg(test)]
#[path="workspace_replacement_tests.rs"]
mod tests;
