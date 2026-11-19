/** Source-bound transfer into an uncommitted paragraph editor. */
import type {FontInfo} from "./custom-fonts";
import {fitTransferredParagraphDraft,ownParagraphFitContext,type ParagraphDraftFitContext,type ParagraphDraftFitFeedback} from "./paragraph-draft-fit";
import type {EditableTextRun,PagePlan,StyledParagraphSelection,TextGroupPreview} from "./types";
import type {FolioAdapter} from "./adapter";
import {paragraphEditorKind,supportsOccurrenceParagraph} from "./paragraph-transaction";
import {normalizeSearchQuery} from "./search-matching";
import type {ReplacementParagraphSpan,WorkspaceReplacementIntent} from "./workspace-replacement-transport";
import {createStyledEditor,editStyledEditor,type StyledEditorRange,type StyledEditorState} from "./styled-paragraph-editor";
import {snapStyledCaret,styledRangeStyle,type StyledRun} from "./styled-paragraph";
export interface ExistingTextDraft {
 readonly originalText:string;readonly replacement:string;
 readonly selection:StyledEditorRange;readonly font:FontInfo|null;
}
export function isTextEditLayoutRefusal(message:string|null|undefined):boolean {
 return /^(?:invalid request: )?The replacement would (?:overlap neighboring text|extend outside the visible page)\./.test(message??"");
}
export function isTextEditFontRefusal(message:string|null|undefined):boolean {
 return /^(?:invalid request: )?The (?:embedded font has no verified glyph for U\+|standard font cannot encode this character\.)/.test(message??"");
}
export function textEditRefusedCharacter(message:string|null|undefined):string|null {
 const match=/^(?:invalid request: )?The (?:embedded font has no verified glyph for U\+([0-9A-F]{4,6}) \(|standard font cannot encode this character\. Choose an explicit substitute font for U\+([0-9A-F]{4,6})\.)/.exec(message??"");
 if(!match)return null;
 const codePoint=Number.parseInt(match[1]??match[2],16);
 if(codePoint>0x10ffff||(codePoint>=0xd800&&codePoint<=0xdfff))return null;
 return String.fromCodePoint(codePoint);
}
export interface ParagraphDraftMapping {
 sourceId:string;pageIndex:number;objectIndices:number[];anchorIndex:number;
 paragraphText:string;sourceText:string;
 sourceStart:number;sourceEnd:number;paragraphStart:number;paragraphEnd:number;
}
export interface PreparedParagraphDraft {readonly kind:"styled";readonly editor:StyledEditorState;readonly font:FontInfo|null;readonly fitFeedback?:ParagraphDraftFitFeedback}
export interface GroupedParagraphSource {readonly group:TextGroupPreview;readonly runs:readonly EditableTextRun[]}
type MappingOwner=Pick<ParagraphDraftMapping,"sourceId"|"pageIndex"|"objectIndices"|"anchorIndex"|"paragraphText"|"sourceText">;
function fail():never{throw new Error("The paragraph draft could not be matched to the selected source text. Your replacement is still available.");}
const utf8=new TextEncoder(),segmenter=new Intl.Segmenter(undefined,{granularity:"grapheme"});
const edges=(s:string)=>new Set([0,s.length,...Array.from(segmenter.segment(s),p=>p.index)]);
const bounded=(s:unknown):s is string=>typeof s==="string"&&s.length<=4096&&utf8.encode(s).length<=4096;
export function validateParagraphMapping(value:ParagraphDraftMapping,owner:MappingOwner):ParagraphDraftMapping {
 if(!value||value.sourceId!==owner.sourceId||value.pageIndex!==owner.pageIndex||value.anchorIndex!==owner.anchorIndex
  ||value.paragraphText!==owner.paragraphText||value.sourceText!==owner.sourceText
  ||!Array.isArray(value.objectIndices)||!value.objectIndices.length||value.objectIndices.length>4096
  ||JSON.stringify(value.objectIndices)!==JSON.stringify(owner.objectIndices)
  ||value.objectIndices.some((id,i,ids)=>!Number.isSafeInteger(id)||id<0||(i>0&&id<=ids[i-1]))
  ||!value.objectIndices.includes(value.anchorIndex)||!bounded(value.sourceText)||!bounded(value.paragraphText))fail();
 for(const [s,start,end] of [[value.sourceText,value.sourceStart,value.sourceEnd],[value.paragraphText,value.paragraphStart,value.paragraphEnd]] as const){
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<=start||end>s.length||!edges(s).has(start)||!edges(s).has(end))fail();
 }
 if(value.sourceText.slice(value.sourceStart,value.sourceEnd)!==value.paragraphText.slice(value.paragraphStart,value.paragraphEnd)
  ||value.sourceText.slice(0,value.sourceStart).trim()||value.sourceText.slice(value.sourceEnd).trim())fail();
 return Object.freeze({...value,objectIndices:Object.freeze([...value.objectIndices])}) as ParagraphDraftMapping;
}
interface Change {start:number;end:number;text:string}
/** Bounded grapheme LCS. Equal text keeps styling; ties consume source first. */
function difference(source:string,replacement:string){
 const original=Array.from(segmenter.segment(source)),updated=Array.from(segmenter.segment(replacement));
 let prefix=0;
 while(prefix<original.length&&prefix<updated.length&&original[prefix].segment===updated[prefix].segment)prefix++;
 if(prefix===original.length||prefix===updated.length){
  const start=original[prefix]?.index??source.length;
  const text=replacement.slice(updated[prefix]?.index??replacement.length);
  return {changes:start===source.length&&!text?[]:[{start,end:source.length,text}]};
 }
 // The forward diff always matches an equal leading grapheme immediately.
 // Keep the UTF-16 offsets on the remaining segments for source-style mapping.
 const a=original.slice(prefix),b=updated.slice(prefix);
 const stride=b.length+1,table=new Uint16Array((a.length+1)*stride);
 for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--){table[i*stride+j]=a[i].segment===b[j].segment?table[(i+1)*stride+j+1]+1:Math.max(table[(i+1)*stride+j],table[i*stride+j+1]);}
 const changes:Change[]=[];
 let i=0,j=0,pending:Change|null=null;
 const flush=()=>{if(pending){changes.push(pending);pending=null;}};
 while(i<a.length||j<b.length){
  if(i<a.length&&j<b.length&&a[i].segment===b[j].segment){flush();i++;j++;}
  else{
   pending??={start:a[i]?.index??source.length,end:a[i]?.index??source.length,text:""};
   if(i<a.length&&(j===b.length||table[(i+1)*stride+j]>=table[i*stride+j+1])){pending.end=a[i].index+a[i].segment.length;i++;}
   else{pending.text+=b[j].segment;j++;}
  }
 }
 flush();return {changes};
}
export function transferStyledDraft(selection:StyledParagraphSelection,mapping:ParagraphDraftMapping,draft:ExistingTextDraft):StyledEditorState {
 const map=validateParagraphMapping(mapping,{...mapping,objectIndices:selection.objectIndices,paragraphText:selection.text,sourceText:draft.originalText});
 if(!bounded(draft.originalText)||!bounded(draft.replacement)||/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/.test(draft.replacement)||!draft.replacement.trim())fail();
 for(const c of draft.replacement){const cp=c.codePointAt(0)!;if(cp>=0xd800&&cp<=0xdfff)fail();}
 const input=draft.selection;
 if(!input||!Number.isSafeInteger(input.start)||!Number.isSafeInteger(input.end)||input.start<0||input.end<input.start||input.end>draft.replacement.length||!["forward","backward"].includes(input.direction))fail();
 const initial=createStyledEditor(selection);let editor=initial;
 // Anchor unchanged trimmed padding at the edges before diffing. Otherwise
 // a trailing source space could match the separator before a newly typed word.
 const prefix=draft.originalText.slice(0,map.sourceStart),suffix=draft.originalText.slice(map.sourceEnd);
 let leading=0,trailing=0;
 while(leading<prefix.length&&leading<draft.replacement.length&&prefix[leading]===draft.replacement[leading])leading++;
 while(trailing<suffix.length&&trailing<draft.replacement.length-leading&&suffix[suffix.length-1-trailing]===draft.replacement[draft.replacement.length-1-trailing])trailing++;
 if(!edges(draft.replacement).has(leading)||!edges(draft.replacement).has(draft.replacement.length-trailing))fail();
 const replacement=draft.replacement.slice(leading,draft.replacement.length-trailing);
 const {changes}=difference(draft.originalText.slice(map.sourceStart,map.sourceEnd),replacement);
 const project=(at:number)=>map.paragraphStart+at;
 // Compose against the original runs and validate only the final draft.
 // Sequential edits can temporarily exceed the byte limit, or create a
 // temporary grapheme boundary that disappears in the final replacement.
 const original=initial.present.draft,runs:StyledRun[]=[];
 const appendOriginal=(from:number,to:number)=>{
  let offset=0;
  for(const run of original.runs){const end=offset+run.text.length,start=Math.max(from,offset),limit=Math.min(to,end);if(start<limit)runs.push({text:run.text.slice(start-offset,limit-offset),styleId:run.styleId});offset=end;}
 };
 let consumed=0;
 for(const change of changes){
  const start=project(change.start),end=project(change.end);appendOriginal(consumed,start);
  const hint=start===map.paragraphStart&&start===end
   ?styledRangeStyle(original,start,snapStyledCaret(original,start+1))
   :styledRangeStyle(original,start,end===start?start:snapStyledCaret(original,start+1));
  if(change.text)runs.push({text:change.text,styleId:hint??styledRangeStyle(original,start,start)??original.styleIds[0]});
  consumed=end;
 }
 appendOriginal(consumed,selection.text.length);
 const composed=createStyledEditor({...initial.original,text:runs.map(run=>run.text).join(""),runs});
 editor=Object.freeze({...composed,original:initial.original});
 const targetOffset=(at:number)=>Math.max(0,Math.min(replacement.length,at-leading));
 const pieceLength=replacement.length;
 if(draft.font){editor=editStyledEditor(editor,{type:"select",start:map.paragraphStart,end:map.paragraphStart+pieceLength});editor=editStyledEditor(editor,{type:"format",patch:{fontId:draft.font.id}});}
 const caret=input.start===input.end?snapStyledCaret(editor.present.draft,map.paragraphStart+targetOffset(input.start)):null;
 editor=editStyledEditor(editor,{type:"select",start:caret??snapStyledCaret(editor.present.draft,map.paragraphStart+targetOffset(input.start),"backward"),end:caret??snapStyledCaret(editor.present.draft,map.paragraphStart+targetOffset(input.end)),direction:input.direction});
 return Object.freeze({...editor,past:Object.freeze(changes.length||draft.font?[initial.present]:[]),future:Object.freeze([]),historyGroup:null});
}
async function mapGroupedParagraphDraft(adapter:FolioAdapter,owner:MappingOwner,grouped:GroupedParagraphSource,isCurrent?:()=>boolean):Promise<ParagraphDraftMapping>{
 const {group,runs}=grouped,indices=group.objectIndices;
 if(!adapter.mapParagraphDraft||!bounded(group.text)||indices.length<2||indices.length>8||!indices.includes(owner.anchorIndex)
  ||indices.some((id,index)=>!owner.objectIndices.includes(id)||(index>0&&id!==indices[index-1]+1)))fail();
 const pieces=indices.map(id=>{
  const matches=runs.filter(run=>run.objectIndex===id);
  if(matches.length!==1||matches[0].objectPath)fail();
  const text=matches[0].sourceText??matches[0].text;
  if(!bounded(text)||!text.trim())fail();
  return {id,text};
 });
 if(pieces.map(piece=>piece.text).join("")!==group.text||group.text!==owner.sourceText)fail();
 let offset=0,sourceStart=0,sourceEnd=0,paragraphOffset:number|undefined;
 for(const {id,text} of pieces){
  if(isCurrent?.()===false)fail();
  const value=await adapter.mapParagraphDraft!(owner.sourceId,owner.pageIndex,[...owner.objectIndices],owner.paragraphText,id,text,"styled");
  const map=validateParagraphMapping(value,{...owner,anchorIndex:id,sourceText:text});
  const origin=map.paragraphStart-offset-map.sourceStart;
  if(paragraphOffset===undefined){paragraphOffset=origin;sourceStart=map.sourceStart;}
  else if(origin!==paragraphOffset)fail();
  sourceEnd=offset+map.sourceEnd;
  offset+=text.length;
 }
 if(paragraphOffset===undefined)fail();
 return {...owner,sourceStart,sourceEnd,paragraphStart:paragraphOffset+sourceStart,paragraphEnd:paragraphOffset+sourceEnd};
}
export async function prepareParagraphDraft(adapter:FolioAdapter,sourceId:string,pageIndex:number,anchor:EditableTextRun,draft:ExistingTextDraft,fitContext?:ParagraphDraftFitContext,grouped?:GroupedParagraphSource):Promise<PreparedParagraphDraft>{
 const ownedFitContext=fitContext?ownParagraphFitContext(fitContext):undefined;
 if(draft.originalText!==(grouped?.group.text??anchor.sourceText??anchor.text))fail();
 const kind=paragraphEditorKind(adapter);
 if(kind!=="styled")throw new Error("Keeping a replacement requires the styled paragraph editor. Your replacement is still available.");
 const suggest=adapter.suggestOccurrenceStyledParagraph??adapter.suggestStyledParagraph;
 if(!suggest)fail();
 const result=await suggest(sourceId,pageIndex,anchor.objectIndex,anchor.text);
 // Take ownership before awaiting the second provider; adapter-owned objects
 // may be reused or mutated after their own promise settles.
 const selection=JSON.parse(JSON.stringify(result)) as StyledParagraphSelection;
 createStyledEditor(selection);
 if(!selection.objectIndices.includes(anchor.objectIndex))fail();
 const owner={sourceId,pageIndex,objectIndices:selection.objectIndices,anchorIndex:anchor.objectIndex,paragraphText:selection.text,sourceText:draft.originalText};
 let map:ParagraphDraftMapping;
 if(grouped)map=await mapGroupedParagraphDraft(adapter,owner,grouped,ownedFitContext?.isCurrent);
 else if(adapter.mapParagraphDraft){map=await adapter.mapParagraphDraft(sourceId,pageIndex,[...selection.objectIndices],selection.text,anchor.objectIndex,draft.originalText,kind);}
 else {
  if(selection.objectIndices.length!==1)fail();
  const start=draft.originalText.length-draft.originalText.trimStart().length,end=draft.originalText.trimEnd().length;
  if(draft.originalText.slice(start,end)!==selection.text)fail();
  map={sourceId,pageIndex,objectIndices:[...selection.objectIndices],anchorIndex:anchor.objectIndex,paragraphText:selection.text,sourceText:draft.originalText,sourceStart:start,sourceEnd:end,paragraphStart:0,paragraphEnd:selection.text.length};
 }
 map=validateParagraphMapping(map,owner);
 const editor=transferStyledDraft(selection,map,draft);
 const fitted=ownedFitContext?await fitTransferredParagraphDraft(adapter,sourceId,pageIndex,editor,ownedFitContext):{editor};
 return Object.freeze({kind,...fitted,font:draft.font});
}

export async function prepareReplacementParagraph(adapter:FolioAdapter,page:PagePlan,matches:readonly (readonly ReplacementParagraphSpan[])[],intent:Pick<WorkspaceReplacementIntent,"query"|"replacement"|"options">,isCurrent:()=>boolean,scope?:"anchor-paragraph"):Promise<{anchor:EditableTextRun;draft:PreparedParagraphDraft}>{
 const reject=():never=>{throw new Error(matches.length===1
  ?"This match could not be mapped to one paragraph. Your replacement is still available."
  :"The selected matches could not be mapped to one paragraph. Your replacement is still available.");};
 const {sourceId,pageIndex}=page;
 const firstSpan=matches[0]?.[0];
 if(!supportsOccurrenceParagraph(adapter,"styled")||!adapter.mapParagraphDraft||!firstSpan||!isCurrent())return reject();
 const {runs}=await adapter.listOccurrenceTextRuns!(sourceId,pageIndex);
 if(!isCurrent())return reject();
 const requestedObjects=new Set(matches.flatMap(spans=>spans.map(span=>span.objectIndex)));
 const sourceRuns=new Map<number,EditableTextRun|null>();
 for(const run of runs){
  if(run.objectPath||!requestedObjects.has(run.objectIndex))continue;
  sourceRuns.set(run.objectIndex,sourceRuns.has(run.objectIndex)?null:structuredClone(run));
 }
 const anchor=sourceRuns.get(firstSpan.objectIndex);
 if(!anchor)return reject();
 const selection=structuredClone(await adapter.suggestOccurrenceStyledParagraph!(sourceId,pageIndex,anchor.objectIndex,anchor.text));
 if(!isCurrent())return reject();
 const selectedObjects=new Set(selection.objectIndices);
 const inParagraph=(spans:readonly ReplacementParagraphSpan[])=>spans.every(span=>selectedObjects.has(span.objectIndex));
 if(!inParagraph(matches[0]))return reject();
 const paragraphMatches=scope==="anchor-paragraph"?matches.filter(inParagraph):matches;
 const required=new Set(paragraphMatches.flatMap(spans=>spans.map(span=>span.objectIndex)));
 if([...required].some(index=>!selectedObjects.has(index)))return reject();
 const original=createStyledEditor(selection);
 const mappings=new Map<number,{text:string;boundaries:ReturnType<typeof edges>;map:ReturnType<typeof validateParagraphMapping>}>();
 for(const index of required){
  const run=sourceRuns.get(index);
  if(!run)return reject();
  const text=run.sourceText??run.text;
  const owner={sourceId,pageIndex,objectIndices:selection.objectIndices,anchorIndex:index,paragraphText:selection.text,sourceText:text};
  const map=validateParagraphMapping(await adapter.mapParagraphDraft(sourceId,pageIndex,[...owner.objectIndices],owner.paragraphText,owner.anchorIndex,text,"styled"),owner);
  if(!isCurrent())return reject();
  mappings.set(index,{text,boundaries:edges(text),map});
 }
 const query=normalizeSearchQuery(intent.query,intent.options);
 const ranges=paragraphMatches.map(spans=>{
  let start:number|undefined,end=0;
  for(const span of spans){
   const mapping=mappings.get(span.objectIndex);
   if(!mapping||span.start>=span.end||!mapping.boundaries.has(span.start)||!mapping.boundaries.has(span.end))return reject();
   const {map,text}=mapping;
   const from=Math.max(span.start,map.sourceStart),to=Math.min(span.end,map.sourceEnd);
   if(from>=to||(span.start<from&&text.slice(span.start,from).trim())||(span.end>to&&text.slice(to,span.end).trim()))return reject();
   const position=map.paragraphStart+from-map.sourceStart;
   if(start===undefined)start=position;
   else if(position<end||selection.text.slice(end,position).trim())return reject();
   end=map.paragraphStart+to-map.sourceStart;
  }
  if(start===undefined||normalizeSearchQuery(selection.text.slice(start,end),intent.options)!==query)return reject();
  return {start,end};
 });
 if(scope==="anchor-paragraph")ranges.sort((a,b)=>a.start-b.start);
 const editor=editStyledEditor(original,ranges.length===1
  ?{type:"replace",...ranges[0],text:intent.replacement}
  :{type:"replace-many",expectedText:selection.text,ranges,text:intent.replacement});
 const fitted=await fitTransferredParagraphDraft(adapter,sourceId,pageIndex,editor,{width:page.width,height:page.height,crop:page.crop,isCurrent});
 if(!isCurrent())return reject();
 return {anchor,draft:{kind:"styled",...fitted,font:null}};
}
