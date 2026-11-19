import type {FolioAdapter} from './adapter';
import type {DocumentInfo,EditorDocument,EditableTextRun,PageContentReplacement,PagePlan,TextGroupPreview} from './types';
import {pageReplacementRequest,replacementPages} from './page-replacement';
import {supportsOccurrenceForm,supportsOccurrenceGroup} from './text-edit';

export interface ExistingTextCandidate {
 readonly document:DocumentInfo;
 readonly replacement?:PageContentReplacement;
 readonly previewPage:PagePlan;
 release():Promise<void>;
 /** Synchronous transfer, before the committed dialog is removed. */
 adopt():void;
}
function freeze<T>(value:T):T {
 if(value&&typeof value==='object'){for(const child of Object.values(value))freeze(child);Object.freeze(value);}
 return value;
}
export async function prepareExistingTextEdit(adapter:FolioAdapter,document:EditorDocument,page:PagePlan,run:EditableTextRun,text:string,fontId:string|undefined,isSourceRetained:(id:string)=>boolean):Promise<ExistingTextCandidate> {
 const path=run.objectPath,complete=path?supportsOccurrenceForm(adapter):!!adapter.listOccurrenceTextRuns&&!!adapter.replaceTextOccurrence;
 if((fontId&&!run.canSubstitute)||(!run.supported&&!(fontId&&run.canSubstitute&&!path))
  ||(path?!complete&&!adapter.replaceFormText:!complete&&!adapter.replaceText))throw new Error('This text edit is unavailable.');
 const target=pageReplacementRequest(document,page);
 const crop=page.crop;
 let raw:DocumentInfo,replacement:PageContentReplacement|undefined;
 if(complete){
  const optional:[fontId?:string,crop?:typeof crop]=crop?[fontId,crop]:fontId?[fontId]:[];
  if(path)replacement=await adapter.replaceFormTextOccurrence!(target.sourceId,target.occurrences,target.selectedOccurrence,[...path],run.text,text,...optional);
  else replacement=await adapter.replaceTextOccurrence!(target.sourceId,target.occurrences,target.selectedOccurrence,run.objectIndex,run.text,text,...optional);
  raw=replacement?.document;
 }else{
  if(path){const copiedPath=[...path],args=[page.sourceId,page.pageIndex,copiedPath,run.text,text]as const;raw=await(fontId?adapter.replaceFormText!(...args,fontId):adapter.replaceFormText!(...args));}
  else{const args=[page.sourceId,page.pageIndex,run.objectIndex,run.text,text]as const;raw=await(fontId?adapter.replaceText!(...args,fontId):adapter.replaceText!(...args));}
 }
 return ownTextCandidate(adapter,document,page,raw,replacement,isSourceRetained);
}

export async function prepareGroupedTextEdit(adapter:FolioAdapter,document:EditorDocument,page:PagePlan,group:TextGroupPreview,text:string,isSourceRetained:(id:string)=>boolean):Promise<ExistingTextCandidate> {
 const target=pageReplacementRequest(document,page);
 if(supportsOccurrenceGroup(adapter)){
  const optional:[crop?:PagePlan['crop']]=page.crop?[page.crop]:[];
  const result=await adapter.replaceTextGroupOccurrence!(target.sourceId,target.occurrences,target.selectedOccurrence,group.objectIndices,group.text,text,...optional);
  return ownTextCandidate(adapter,document,page,result?.document,result,isSourceRetained);
 }
 if(!adapter.replaceTextGroup)throw new Error('This text edit is unavailable.');
 const raw=await adapter.replaceTextGroup(page.sourceId,page.pageIndex,group.objectIndices,group.text,text);
 return ownTextCandidate(adapter,document,page,raw,undefined,isSourceRetained);
}

async function ownTextCandidate(adapter:FolioAdapter,document:EditorDocument,page:PagePlan,raw:DocumentInfo,replacement:PageContentReplacement|undefined,isSourceRetained:(id:string)=>boolean):Promise<ExistingTextCandidate> {
 const retained=(id:string)=>document.pages.some(value=>value.sourceId===id)||isSourceRetained(id);
 const id=raw?.id;
 if(typeof id!=='string'||!id||retained(id))throw new Error('The text edit must return a new source version.');
 let ownership:'owned'|'adopted'|'released'='owned';
 const release=async()=>{if(ownership!=='owned')return;ownership='released';if(!retained(id))await adapter.closeDocument(id).catch(()=>{});};
 try{
  // Take ownership before any renderer await; adapters may reuse response objects.
  const info=freeze(structuredClone(raw));
  replacement=replacement?freeze({...structuredClone(replacement),document:info}):undefined;
  let previewPage:PagePlan;
  if(replacement)previewPage=replacementPages(document,page,replacement).find(value=>value.id===page.id)!;
  else{
   const size=info.pages?.[0],before=page.protection,after=info.protection;
   if(info.pages?.length!==1||!size||!Number.isFinite(size.width)||!Number.isFinite(size.height)||size.width<=0||size.height<=0||Math.abs(size.width-page.width)>0.01||Math.abs(size.height-page.height)>0.01)throw new Error('The replacement page dimensions changed unexpectedly.');
   if(!!before!==!!after||(before&&after&&(before.documentId!==after.documentId||before.owner!==after.owner||before.revision!==after.revision||!after.permissions||Object.entries(before.permissions).some(([key,value])=>after.permissions[key as keyof typeof after.permissions]!==value))))throw new Error('The replacement changed document protection.');
   previewPage={...page,sourceId:info.id,pageIndex:0,contentSourceId:undefined,protection:info.protection};
  }
  return Object.freeze({document:info,replacement,previewPage:freeze(structuredClone(previewPage)),release,
   adopt:()=>{if(ownership!=='owned')throw new Error('This text preview is no longer available.');ownership='adopted';}});
 }catch(error){await release();throw error;}
}
export function renderExistingTextCandidate(adapter:FolioAdapter,candidate:ExistingTextCandidate,pixelWidth=1200):Promise<string> {
 const page=candidate.previewPage;
 if(adapter.renderPagePlan)return adapter.renderPagePlan(page,pixelWidth);
 if(page.crop||page.rotation||page.overlays.length)return Promise.reject(new Error('This adapter cannot render the complete edited page. Apply directly or use another adapter.'));
 return adapter.renderPage(page.sourceId,page.pageIndex,pixelWidth);
}
