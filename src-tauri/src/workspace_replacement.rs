//! Current-workspace replacement planning. Executable edits never cross IPC.
use super::*;
use serde::{Deserialize,Serialize};
use super::workspace_text_batch::{WorkspaceTextBatchEdit,WorkspaceSourceReplacement};
use super::physical_units::Scale;
use super::replacement_plan::{ReplacementMatchIdentity,ReplacementSnippet,ReplacementText,TextReplacementPagePlan,TextReplacementMatch,TextReplacementBlocker};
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
    #[serde(default)]pub preserve_case:bool,
    #[serde(default)]pub selected:Option<Vec<WorkspaceReplacementSelection>>,
    #[serde(default)]pub scope_page_id:Option<String>,
    #[serde(default)]pub scope_page_ids:Option<Vec<String>>,
}
#[derive(Debug,Clone,Serialize)]
#[serde(rename_all="camelCase")]
pub struct WorkspaceReplacementMatch {
    pub match_index:usize,pub overlay_id:Option<String>,pub rects:Vec<AnnotationRect>,pub selected:bool,pub blocker:Option<String>,
    #[serde(skip_serializing_if="std::ops::Not::not")]
    unchanged:bool,
    #[serde(skip_serializing_if="Option::is_none")]
    pub(super) blocker_code:Option<TextReplacementBlocker>,
    #[serde(skip_serializing_if="Vec::is_empty")]
    pub(super) paragraph_spans:Vec<super::replacement_plan::ReplacementParagraphSpan>,
    #[serde(skip_serializing_if="Option::is_none")]
    match_identity:Option<ReplacementMatchIdentity>,
    #[serde(skip_serializing_if="Option::is_none")]
    snippet:Option<ReplacementSnippet>,
    #[serde(skip)]
    source_object_path:Option<Vec<usize>>,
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
    pub preserve_case:bool,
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
const MAX_PLAN_BYTES:usize=4*1024*1024;

#[derive(Default)]
struct JsonSize(usize);
impl std::io::Write for JsonSize {
    fn write(&mut self,chunk:&[u8])->std::io::Result<usize>{
        if chunk.len()>MAX_PLAN_BYTES-self.0 {
            return Err(std::io::Error::other("Replacement plan exceeds its byte limit"));
        }
        self.0+=chunk.len();
        Ok(chunk.len())
    }
    fn flush(&mut self)->std::io::Result<()>{Ok(())}
}
fn json_size(value:&impl Serialize)->EngineResult<usize>{
    let mut size=JsonSize::default();
    serde_json::to_writer(&mut size,value).map_err(|_|invalid())?;
    Ok(size.0)
}

/// Measure each added array entry once. The brackets themselves are counted in
/// the plan envelope. Optional metadata is stripped only on the existing limit path.
#[derive(Default)]
struct PlanJsonBudget {
    page_bytes:usize,
    affected_bytes:usize,
    details:PlanDetails,
}

#[derive(Default,Clone,Copy,PartialEq,Eq)]
enum PlanDetails {
    #[default]
    All,
    WithoutMatchIdentities,
    ParagraphSpans,
    Required,
}

impl PlanDetails {
    fn match_identities(self)->bool { self==Self::All }
    fn snippets(self)->bool { matches!(self,Self::All|Self::WithoutMatchIdentities) }
    fn paragraph_spans(self)->bool { self!=Self::Required }

    fn reduce(&mut self, pages:&mut [WorkspaceReplacementPage])->EngineResult<()> {
        let (next,remove):(Self,fn(&mut WorkspaceReplacementMatch))=match self {
            Self::All=>(Self::WithoutMatchIdentities,|row|row.match_identity=None),
            Self::WithoutMatchIdentities=>(Self::ParagraphSpans,|row|row.snippet=None),
            Self::ParagraphSpans=>(Self::Required,|row|row.paragraph_spans.clear()),
            Self::Required=>return Err(invalid()),
        };
        *self=next;
        for row in pages.iter_mut().flat_map(|page|&mut page.matches){remove(row);}
        Ok(())
    }
}

impl PlanJsonBudget {
    fn append<T:Serialize>(array:&mut Vec<T>,bytes:&mut usize,item:T){
        let separator=usize::from(!array.is_empty());
        *bytes+=separator+json_size(&item).unwrap_or(MAX_PLAN_BYTES+1);
        array.push(item);
    }

    fn push_page(&mut self,plan:&mut WorkspaceReplacementPlan,page:WorkspaceReplacementPage){
        #[cfg(test)]
        PLANNING_PAGE_SERIALIZATIONS.with(|count|count.set(count.get()+1));
        Self::append(&mut plan.pages,&mut self.page_bytes,page);
    }

    fn push_affected(&mut self,plan:&mut WorkspaceReplacementPlan,id:String){
        Self::append(&mut plan.affected_page_ids,&mut self.affected_bytes,id);
    }

    fn fits(&self,plan:&mut WorkspaceReplacementPlan)->bool{
        let pages=std::mem::take(&mut plan.pages);
        let affected=std::mem::take(&mut plan.affected_page_ids);
        let envelope=json_size(plan);
        plan.pages=pages;
        plan.affected_page_ids=affected;
        envelope.is_ok_and(|bytes|bytes+self.page_bytes+self.affected_bytes<=MAX_PLAN_BYTES)
    }

    fn remeasure_pages(&mut self,pages:&[WorkspaceReplacementPage]){
        #[cfg(test)]
        PLANNING_PAGE_SERIALIZATIONS.with(|count|count.set(count.get()+pages.len()));
        self.page_bytes=json_size(&pages).map_or(MAX_PLAN_BYTES+1,|size|size-2);
    }

    fn check(&mut self,plan:&mut WorkspaceReplacementPlan)->EngineResult<()>{
        // Each reduction can affect earlier pages. Measure those pages again
        // at most once per tier, then keep accounting incrementally.
        while !self.fits(plan){
            self.details.reduce(&mut plan.pages)?;
            self.remeasure_pages(&plan.pages);
        }
        Ok(())
    }
}
#[cfg(test)]
thread_local! { static PLANNING_PAGE_SERIALIZATIONS:std::cell::Cell<usize>=const{std::cell::Cell::new(0)}; }
fn validate_intent<'a>(pages:&[PagePlan],intent:&'a WorkspaceReplacementIntent)->EngineResult<Option<HashSet<&'a str>>> {
    if pages.is_empty()||pages.len()>10000||intent.selected.as_ref().is_some_and(|s|s.len()>10000){return Err(invalid());}
    super::document_replacement_plan::validate(&intent.query,&intent.replacement,None)?;
    if intent.preserve_case&&intent.options.match_case{return Err(invalid());}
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
fn visible(rects:&[AnnotationRect],crop:&AnnotationRect)->bool {
    rects.iter().any(|r|r.x<crop.x+crop.width&&r.x+r.width>crop.x&&r.y<crop.y+crop.height&&r.y+r.height>crop.y)
}
const CLIPPED_MATCH: &str = "Part of this match is outside the visible page crop.";
fn match_fits_crop(rects: &[AnnotationRect], crop: &AnnotationRect) -> bool {
    rects.iter().all(|rect| {
        rect.x >= crop.x && rect.y >= crop.y
            && rect.x + rect.width <= crop.x + crop.width
            && rect.y + rect.height <= crop.y + crop.height
    })
}
fn blocker(value:TextReplacementBlocker)->String {
    use TextReplacementBlocker::*;
    match value{
        NeedsRemoval=>"This replacement would remove an entire PDF text piece.",
        NeedsParagraphLayout=>"This replacement needs paragraph layout.",
        MissingFontCharacter=>"The original font cannot encode a replacement character.",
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
            if !sources.contains_key(&page.source_id){sources.insert(page.source_id.clone(),self.document(&page.source_id)?.replacement_fingerprint()?);}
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
            matches:found.matches.into_iter().enumerate().map(|(i,rects)|TextReplacementMatch{match_index:i,character_start:0,character_end:0,rects,source_range:None,selected:false,blocker:Some(TextReplacementBlocker::Ineligible),source_reason:None,paragraph_spans:vec![],snippet:None,changes_source:false,match_identity:None}).collect(),edits:vec![],selected_count:0,blocked_count:0,batch_blocker:None,can_apply:false})
    }
    pub(super) fn plan_workspace_replacement(&mut self,pages:&[PagePlan],intent:&WorkspaceReplacementIntent,control:&crate::ReplacementPlanningControl)->EngineResult<WorkspaceReplacementPlan>{
        let _reuse=crate::request_parse::Scope::enter();
        let scope=validate_intent(pages,intent)?;
        let scoped_count=scope.as_ref().map_or(pages.len(),HashSet::len);
        control.checkpoint(0,scoped_count)?;
        let binding=self.workspace_binding(pages,control)?;let raw=self.raw_workspace(pages,control)?;
        // Bind previews to the whole document but discover matches only in scope.
        let scoped_pages=pages.iter().zip(&raw).filter(|(page,_)|scope.as_ref().is_none_or(|ids|ids.contains(page.id.as_str())));
        let selected=intent.selected.as_ref().map(|s|s.iter().map(|s|(s.page_id.as_str(),s.match_index)).collect::<HashSet<_>>());
        let chosen=|id:&str,index:usize|selected.as_ref().is_none_or(|s|s.contains(&(id,index)));
        let mut result=WorkspaceReplacementPlan{plan_id:Uuid::new_v4().to_string(),query:intent.query.clone(),replacement:intent.replacement.clone(),options:intent.options,preserve_case:intent.preserve_case,pages:vec![],selected_count:0,blocked_count:0,affected_page_ids:vec![],batch_blocker:None,can_apply:false,binding,native_edits:vec![],overlay_edits:vec![]};
        let replacement=ReplacementText::new(&intent.replacement,intent.preserve_case);
        let mut budget=PlanJsonBudget::default();
        let mut standard_overlay_ink=HashMap::new();
        let mut total=0;let mut bytes=0usize;
        for (index,(page,raw_page))in scoped_pages.enumerate(){
            control.check()?;let editable=self.editing_document(&page.source_id).is_ok();let unit=self.source_page_unit(&page.source_id,page.page_index)?;
            let page_rect=AnnotationRect{x:0.,y:0.,width:page.width,height:page.height};
            // After reopening a cropped PDF, its displayed dimensions already describe the saved crop.
            let viewport = page.crop.as_ref().unwrap_or(&page_rect);
            let details=budget.details;
            let snippet_view = details.snippets().then_some(viewport);
            let mut native=if editable{
                self.plan_text_replacement_page_with_selection(&page.source_id,page.page_index,&intent.query,&replacement,intent.options,snippet_view.map(|view|(view,unit)),details.match_identities(),|matches|{
                    let mut indices=Vec::new();
                    let mut ordinal=0;
                    for (index,rects) in matches.iter().enumerate(){
                        let mut physical;
                        let rects = if unit == 1. { rects } else {
                            physical = rects.clone();
                            physical.scale(unit)?;
                            &physical
                        };
                        if !visible(rects, viewport) { continue; }
                        if match_fits_crop(rects, viewport) && chosen(&page.id,ordinal){indices.push(index);}
                        ordinal+=1;
                    }
                    Ok(Some(indices))
                })?
            }else{self.workspace_locked_discovery(raw_page,intent,&result.binding)?};
            native.scale(unit)?;
            if native.batch_blocker.is_some(){result.batch_blocker=Some("The selected native text exceeds a page batch limit.".into());}
            let mut rows=Vec::new();
            for found in native.matches.into_iter().filter(|found|visible(&found.rects,viewport)){
                let ordinal = rows.len();
                let clipped = !match_fits_crop(&found.rects, viewport);
                let selected=chosen(&page.id,ordinal);
                let blocker_code=found.blocker.filter(|code|!clipped&&*code==TextReplacementBlocker::MissingFontCharacter);
                rows.push(WorkspaceReplacementMatch {
                    match_index: ordinal, overlay_id: None, rects: found.rects, selected,
                    unchanged: selected && !clipped && found.source_range.is_some() && found.blocker.is_none() && !found.changes_source,
                    blocker: if clipped { Some(CLIPPED_MATCH.into()) } else {
                        found.blocker.map(|code| match code {
                            TextReplacementBlocker::Ineligible | TextReplacementBlocker::MissingFontCharacter =>
                                found.source_reason.unwrap_or_else(|| blocker(code)),
                            _ => blocker(code),
                        })
                    },
                    blocker_code,
                    paragraph_spans: if details.paragraph_spans() && !clipped { found.paragraph_spans } else { vec![] },
                    match_identity: if clipped { None } else { found.match_identity },
                    snippet: if clipped { None } else { found.snippet },
                    source_object_path: if found.changes_source && !clipped && found.blocker.is_none(){found.source_range.map(|range|range.object_path)}else{None},
                });
            }
            let native_changed=!native.edits.is_empty();
            result.native_edits.extend(native.edits.into_iter().map(|edit|WorkspaceTextBatchEdit{page_id:page.id.clone(),edit}));
            let before=result.overlay_edits.len();
            self.plan_workspace_overlays(page,intent,&replacement,&chosen,&mut rows,&mut result.overlay_edits,snippet_view,details.match_identities(),&mut standard_overlay_ink)?;
            if native_changed||result.overlay_edits.len()>before{budget.push_affected(&mut result,page.id.clone());}
            if rows.len()>1000{return Err(invalid());}total+=rows.len();if total>10000{return Err(invalid());}
            result.selected_count+=rows.iter().filter(|m|m.selected).count();result.blocked_count+=rows.iter().filter(|m|m.selected&&m.blocker.is_some()).count();
            if !rows.is_empty(){budget.push_page(&mut result,WorkspaceReplacementPage{page_id:page.id.clone(),matches:rows});}
            budget.check(&mut result)?;control.checkpoint(index+1,scoped_count)?;
        }
        for edit in &result.native_edits{bytes=bytes.checked_add(edit.edit.expected_text.len()+edit.edit.replacement.len()).ok_or_else(invalid)?;}
        for edit in &result.overlay_edits{bytes=bytes.checked_add(edit.expected_text.len()+edit.text.as_ref().map_or(0,String::len)).ok_or_else(invalid)?;}
        if selected.as_ref().is_some_and(|set|set.iter().any(|(id,index)|!result.pages.iter().any(|p|p.page_id==*id&&p.matches.get(*index).is_some()))){return Err(invalid());}
        if result.blocked_count>0{result.batch_blocker=Some("Some selected matches cannot be replaced. Review their reasons or choose an explicit subset.".into());}
        if result.native_edits.len()+result.overlay_edits.len()>64||result.affected_page_ids.len()>32||bytes>512*1024{result.batch_blocker=Some("Replace is limited to 64 changed text objects, 32 changed pages and 512 KiB of batch text.".into());}
        if result.batch_blocker.is_some(){result.native_edits.clear();result.overlay_edits.clear();result.affected_page_ids.clear();budget.affected_bytes=0;}
        result.can_apply=!result.native_edits.is_empty()||!result.overlay_edits.is_empty();budget.check(&mut result)?;control.check()?;Ok(result)
    }
    pub(super) fn preview_workspace_replacement(&mut self,pages:&[PagePlan],plan:&WorkspaceReplacementPlan,control:&crate::ReplacementPlanningControl)->EngineResult<WorkspaceReplacementResult>{
        control.check()?;if !plan.can_apply||plan.batch_blocker.is_some()||self.workspace_binding(pages,control)?!=plan.binding{return Err(invalid());}
        let raw=self.raw_workspace(pages,control)?;
        let matches_for_edit=|page_id:&str,path:&[usize]|{
            plan.pages.iter().find(|page|page.page_id==page_id).into_iter()
                .flat_map(|page|&page.matches)
                .filter(|row|row.selected&&row.source_object_path.as_deref()==Some(path))
                .map(|row|row.match_index).collect::<Vec<_>>()
        };
        let staged=if plan.native_edits.is_empty(){vec![]}else{self.replace_workspace_text_batch_with_matches(&raw,&plan.native_edits,control,&matches_for_edit)?.sources};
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
