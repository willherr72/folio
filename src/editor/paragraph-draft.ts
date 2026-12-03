/** Source-bound transfer into an uncommitted paragraph editor. */
import type {FontInfo} from "./custom-fonts";
import {fitTransferredParagraphDraft,ownParagraphFitContext,type ParagraphDraftFitContext,type ParagraphDraftFitFeedback} from "./paragraph-draft-fit";
import type {EditableTextRun,PagePlan,StyledParagraphSelection,TextGroupPreview} from "./types";
import type {FolioAdapter} from "./adapter";
import {paragraphEditorKind,supportsOccurrenceParagraph} from "./paragraph-transaction";
import {normalizeSearchQuery} from "./search-matching";
import {preserveParagraphCase} from "./paragraph-find";
import type {ReplacementParagraphSpan,WorkspaceReplacementIntent} from "./workspace-replacement-transport";
import {createStyledEditor,editStyledEditor,styledEditorRequest,type StyledEditorRange,type StyledEditorState} from "./styled-paragraph-editor";
import {diffParagraphText,MAX_PARAGRAPH_TEXT_BYTES,ParagraphReplacementCapacityError,snapStyledCaret,styledRangeStyle,styledText,type StyledRun} from "./styled-paragraph";
import {MAX_PARAGRAPH_PIECES} from "./paragraph-preview";
export interface ExistingTextDraft {
 readonly originalText:string;readonly replacement:string;
 readonly selection:StyledEditorRange;readonly font:FontInfo|null;
 readonly preferAnchorOnOverlap?:true;
}
export function isTextEditLayoutRefusal(message:string|null|undefined):boolean {
 return /^(?:invalid request: )?(?:The replacement would (?:overlap (?:neighboring (?:text|graphics)|a neighboring annotation or form field)|extend outside the visible page)|The selected or replacement text extends outside its clipping path)\./.test(message??"");
}
export function isTextEditNeighborRefusal(message:string|null|undefined):boolean {
 return /^(?:invalid request: )?The replacement would overlap neighboring text\./.test(message??"");
}
export function isTextEditPreservationRefusal(message:string|null|undefined):boolean {
 const reason=message?.replace(/^invalid request: /,"");
 return reason==="The replacement could not preserve the font, placement, or surrounding text."
  ||reason==="The edited PDF did not retain the exact replacement text. The original page has been kept.";
}
export function isParagraphFrameRefusal(message:string|null|undefined):boolean {
 return /^(?:invalid request: )?(?:A word does not fit in the paragraph area\.|The text does not fit in the paragraph area\.|The paragraph area would overlap neighboring text\.|The paragraph overlaps graphics or highlighting\.|The paragraph would overlap a neighboring annotation or form field\.)/.test(message??"");
}
export function isParagraphFitUnavailable(message:string|null|undefined):boolean {
 return /^(?:invalid request: )?No clear area (?:on this page|inside the visible crop) can fit the paragraph at its current font sizes\./.test(message??"");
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
export interface PreparedParagraphDraft {
 readonly kind:"styled";
 readonly editor:StyledEditorState;
 readonly selectionOnly?:"capacity"|"fit"|"overlap"|"checked-group"|"matched-pieces"|"matched-batch";
 readonly beforeFit?:StyledEditorState;
 readonly automaticFit?:boolean;
 readonly font:FontInfo|null;
 readonly fitFeedback?:ParagraphDraftFitFeedback;
}
export interface GroupedParagraphSource {readonly group:TextGroupPreview;readonly runs:readonly EditableTextRun[]}
type MappingOwner=Pick<ParagraphDraftMapping,"sourceId"|"pageIndex"|"objectIndices"|"anchorIndex"|"paragraphText"|"sourceText">;
function fail():never{throw new Error("The paragraph draft could not be matched to the selected source text. Your replacement is still available.");}
function hasExactParagraphMembership(selection:StyledParagraphSelection,indices:readonly number[]):boolean {
 const actual=selection?.objectIndices;
 return Array.isArray(actual)&&actual.length===indices.length&&indices.every((index,i)=>actual[i]===index);
}
function isPartialHighlightRefusal(error:unknown):boolean {
 const message=error instanceof Error?error.message:String(error);
 return /^(?:invalid request: )?Select all text covered by the highlight\.$/.test(message);
}
const utf8=new TextEncoder(),segmenter=new Intl.Segmenter(undefined,{granularity:"grapheme"});
export function graphemeAt(text:string,offset:number) {
 return segmenter.segment(text).containing(offset);
}
export function refusedGraphemes(text: string, message: string | null | undefined): Intl.SegmentData[] {
 const character = textEditRefusedCharacter(message);
 if(!character||!text.includes(character))return [];
 return Array.from(segmenter.segment(text)).filter(grapheme=>grapheme.segment.includes(character));
}
export function nextRefusedGrapheme(occurrences: readonly Intl.SegmentData[], selectionEnd: number) {
 return occurrences.find(grapheme=>grapheme.index+grapheme.segment.length>selectionEnd)??occurrences[0];
}
const edges=(s:string)=>new Set([0,s.length,...Array.from(segmenter.segment(s),p=>p.index)]);
class ParagraphDraftCapacityError extends Error {
 constructor(excess:number){
  super(`With the surrounding text, the paragraph exceeds the 4,096-byte limit. Shorten the replacement by at least ${excess.toLocaleString()} UTF-8 ${excess===1?"byte":"bytes"}.`);
 }
}
export function isBoundedParagraphText(text:unknown):text is string {
 return typeof text==="string"&&text.length<=MAX_PARAGRAPH_TEXT_BYTES&&utf8.encode(text).length<=MAX_PARAGRAPH_TEXT_BYTES;
}
export const PARAGRAPH_DRAFT_LENGTH_ERROR="Shorten the draft to fit within the 4,096-byte paragraph limit.";
export function validateParagraphMapping(value:ParagraphDraftMapping,owner:MappingOwner):ParagraphDraftMapping {
 if(!value||value.sourceId!==owner.sourceId||value.pageIndex!==owner.pageIndex||value.anchorIndex!==owner.anchorIndex
  ||value.paragraphText!==owner.paragraphText||value.sourceText!==owner.sourceText
  ||!Array.isArray(value.objectIndices)||!value.objectIndices.length||value.objectIndices.length>4096
  ||JSON.stringify(value.objectIndices)!==JSON.stringify(owner.objectIndices)
  ||value.objectIndices.some((id,i,ids)=>!Number.isSafeInteger(id)||id<0||(i>0&&id<=ids[i-1]))
  ||!value.objectIndices.includes(value.anchorIndex)||!isBoundedParagraphText(value.sourceText)||!isBoundedParagraphText(value.paragraphText))fail();
 for(const [s,start,end] of [[value.sourceText,value.sourceStart,value.sourceEnd],[value.paragraphText,value.paragraphStart,value.paragraphEnd]] as const){
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<=start||end>s.length||!edges(s).has(start)||!edges(s).has(end))fail();
 }
 if(value.sourceText.slice(value.sourceStart,value.sourceEnd)!==value.paragraphText.slice(value.paragraphStart,value.paragraphEnd)
  ||value.sourceText.slice(0,value.sourceStart).trim()||value.sourceText.slice(value.sourceEnd).trim())fail();
 return Object.freeze({...value,objectIndices:Object.freeze([...value.objectIndices])}) as ParagraphDraftMapping;
}

/** Carry a plain text edit inside one retained native piece. If equivalent
 * placements of the edit reach a piece boundary, keep the old draft intact. */
export async function rebaseStyledParagraphDraft(
 adapter:FolioAdapter,sourceId:string,pageIndex:number,runs:readonly EditableTextRun[],
 previous:StyledEditorState,next:StyledEditorState,isCurrent:()=>boolean,
):Promise<StyledEditorState|null> {
 const original=createStyledEditor(previous.original);
 const {runs:_,...request}=styledEditorRequest(previous);
 const {runs:__,...originalRequest}=styledEditorRequest(original);
 if(JSON.stringify(request)!==JSON.stringify(originalRequest)||previous.present.typingStyleId!==null)return null;
 const before=previous.original.text,after=styledText(previous.present.draft);
 if(before===after)return JSON.stringify(original.present.draft.runs)===JSON.stringify(previous.present.draft.runs)?next:null;
 if(!adapter.mapParagraphDraft||previous.original.objectIndices.length>MAX_PARAGRAPH_PIECES)return null;

 const source=Array.from(segmenter.segment(before)),draft=Array.from(segmenter.segment(after));
 const shared=Math.min(source.length,draft.length);
 let prefix=0,suffix=0;
 while(prefix<shared&&source[prefix].segment===draft[prefix].segment)prefix++;
 while(suffix<shared&&source[source.length-1-suffix].segment===draft[draft.length-1-suffix].segment)suffix++;
 const unchanged=Math.min(shared,prefix+suffix),removed=source.length-unchanged,inserted=draft.length-unchanged;
 const earliest=source[unchanged-suffix]?.index??before.length;
 const start=source[prefix]?.index??before.length,end=source[prefix+removed]?.index??before.length;
 const text=after.slice(draft[prefix]?.index??after.length,draft[prefix+inserted]?.index??after.length);
 const replay=editStyledEditor(original,{type:"replace",start,end,text});
 if(JSON.stringify(replay.present.draft.runs)!==JSON.stringify(previous.present.draft.runs))return null;

 const map=async(owner:MappingOwner)=>{
  const {objectIndices,paragraphText,anchorIndex,sourceText}=owner;
  return validateParagraphMapping(await adapter.mapParagraphDraft!(sourceId,pageIndex,[...objectIndices],paragraphText,anchorIndex,sourceText,"styled"),owner);
 };
 for(const anchorIndex of next.original.objectIndices){
  if(!isCurrent())return null;
  if(!previous.original.objectIndices.includes(anchorIndex))continue;
  const pieces=runs.filter(run=>run.objectIndex===anchorIndex);
  if(pieces.length!==1||pieces[0].objectPath)continue;
  const sourceText=pieces[0].sourceText??pieces[0].text;
  const owner={sourceId,pageIndex,anchorIndex,sourceText};
  const from=await map({...owner,objectIndices:previous.original.objectIndices,paragraphText:before}).catch(()=>null);
  if(!isCurrent())return null;
  if(!from||earliest<=from.paragraphStart||end>=from.paragraphEnd)continue;
  const to=await map({...owner,objectIndices:next.original.objectIndices,paragraphText:next.original.text}).catch(()=>null);
  if(!isCurrent()||!to)return null;
  const local=(offset:number)=>from.sourceStart+offset-from.paragraphStart;
  if(local(earliest)<=to.sourceStart||local(end)>=to.sourceEnd)return null;
  const project=(offset:number)=>to.paragraphStart+local(offset)-to.sourceStart;
  const rebased=editStyledEditor(next,{type:"replace",start:project(start),end:project(end),text});
  return Object.freeze({...rebased,present:Object.freeze({...rebased.present,needsFit:true})});
 }
 return null;
}
export function transferStyledDraft(selection:StyledParagraphSelection,mapping:ParagraphDraftMapping,draft:ExistingTextDraft):StyledEditorState {
 const map=validateParagraphMapping(mapping,{...mapping,objectIndices:selection.objectIndices,paragraphText:selection.text,sourceText:draft.originalText});
 if(!isBoundedParagraphText(draft.originalText)||!isBoundedParagraphText(draft.replacement)||/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/.test(draft.replacement)||!draft.replacement.trim())fail();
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
 const byteCount=utf8.encode(selection.text.slice(0,map.paragraphStart)+replacement+selection.text.slice(map.paragraphEnd)).length;
 if(byteCount>MAX_PARAGRAPH_TEXT_BYTES)throw new ParagraphDraftCapacityError(byteCount-MAX_PARAGRAPH_TEXT_BYTES);
 const changes=diffParagraphText(draft.originalText.slice(map.sourceStart,map.sourceEnd),replacement);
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
function assertParagraphSetupCurrent(isCurrent?:()=>boolean):void {
 if(isCurrent?.()===false)throw new Error("Paragraph setup was canceled. Your replacement is still available.");
}
async function mapGroupedParagraphDraft(adapter:FolioAdapter,owner:MappingOwner,grouped:GroupedParagraphSource,isCurrent?:()=>boolean):Promise<ParagraphDraftMapping>{
 const {group,runs}=grouped,indices=group.objectIndices;
 if(!adapter.mapParagraphDraft||!isBoundedParagraphText(group.text)||indices.length<2||indices.length>8||!indices.includes(owner.anchorIndex)
  ||indices.some((id,index)=>!owner.objectIndices.includes(id)||(index>0&&id!==indices[index-1]+1)))fail();
 const pieces=indices.map(id=>{
  const matches=runs.filter(run=>run.objectIndex===id);
  if(matches.length!==1||matches[0].objectPath)fail();
  const text=matches[0].sourceText??matches[0].text;
  if(!isBoundedParagraphText(text)||!text.trim())fail();
  return {id,text};
 });
 if(pieces.map(piece=>piece.text).join("")!==group.text||group.text!==owner.sourceText)fail();
 let offset=0,sourceStart=0,sourceEnd=0,paragraphOffset:number|undefined;
 for(const {id,text} of pieces){
  assertParagraphSetupCurrent(isCurrent);
  const value=await adapter.mapParagraphDraft!(owner.sourceId,owner.pageIndex,[...owner.objectIndices],owner.paragraphText,id,text,"styled");
  assertParagraphSetupCurrent(isCurrent);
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
 const isCurrent=ownedFitContext?.isCurrent;
 assertParagraphSetupCurrent(isCurrent);
 if(draft.originalText!==(grouped?.group.text??anchor.sourceText??anchor.text))fail();
 const kind=paragraphEditorKind(adapter);
 if(kind!=="styled")throw new Error("Keeping a replacement requires the styled paragraph editor. Your replacement is still available.");
 const suggest=adapter.suggestOccurrenceStyledParagraph??adapter.suggestStyledParagraph;
 if(!suggest)fail();
 const transfer=async(checked:StyledParagraphSelection)=>{
  assertParagraphSetupCurrent(isCurrent);
  const owner={sourceId,pageIndex,objectIndices:checked.objectIndices,anchorIndex:anchor.objectIndex,paragraphText:checked.text,sourceText:draft.originalText};
  let map:ParagraphDraftMapping;
  if(grouped)map=await mapGroupedParagraphDraft(adapter,owner,grouped,isCurrent);
  else if(adapter.mapParagraphDraft){map=await adapter.mapParagraphDraft(sourceId,pageIndex,[...checked.objectIndices],checked.text,anchor.objectIndex,draft.originalText,kind);}
  else {
   if(checked.objectIndices.length!==1)fail();
   const start=draft.originalText.length-draft.originalText.trimStart().length,end=draft.originalText.trimEnd().length;
   if(draft.originalText.slice(start,end)!==checked.text)fail();
   map={...owner,sourceStart:start,sourceEnd:end,paragraphStart:0,paragraphEnd:checked.text.length};
  }
  assertParagraphSetupCurrent(isCurrent);
  return transferStyledDraft(checked,validateParagraphMapping(map,owner),draft);
 };
 const inspect=adapter.inspectOccurrenceStyledParagraph??adapter.inspectStyledParagraph;
 const indices=grouped?.group.objectIndices??[anchor.objectIndex];
 const transferExact=async(requireHighlight=false)=>{
  assertParagraphSetupCurrent(isCurrent);
  if(!inspect)fail();
  const result=await inspect(sourceId,pageIndex,[...indices]);
  assertParagraphSetupCurrent(isCurrent);
  const checked=structuredClone(result);
  if(!hasExactParagraphMembership(checked,indices))fail();
  createStyledEditor(checked);
  if(requireHighlight&&!checked.styles.some(style=>style.backgroundColor))fail();
  return transfer(checked);
 };
 // The suggested selection may split a highlight across the anchor and its
 // neighbors. A previously checked group can supply the missing membership.
 let suggestion:{selection:StyledParagraphSelection}|{exact:StyledEditorState};
 try{
  const result=await suggest(sourceId,pageIndex,anchor.objectIndex,anchor.text);
  assertParagraphSetupCurrent(isCurrent);
  suggestion={selection:structuredClone(result)};
 }catch(error){
  if(!grouped||!isPartialHighlightRefusal(error)||
   isCurrent?.()===false)throw error;
  try{suggestion={exact:await transferExact(true)};}
  catch{throw error;}
 }
 let editor:StyledEditorState,selectionOnly:PreparedParagraphDraft["selectionOnly"];
 if("exact" in suggestion){
  editor=suggestion.exact;
  selectionOnly="checked-group";
 }else{
  const {selection}=suggestion;
  createStyledEditor(selection);
  if(!selection.objectIndices.includes(anchor.objectIndex))fail();
  if(grouped&&indices.some(index=>!selection.objectIndices.includes(index))){
   editor=await transferExact();
   selectionOnly="checked-group";
  }else{
   try{editor=await transfer(selection);}
   catch(error){
    if(!(error instanceof ParagraphDraftCapacityError)||selection.objectIndices.length<=indices.length)throw error;
    try{editor=await transferExact();selectionOnly="capacity";}
    catch{throw error;}
   }
  }
 }
 assertParagraphSetupCurrent(isCurrent);
 if(!ownedFitContext)return Object.freeze({kind,editor,selectionOnly,font:draft.font});
 const narrower=editor.original.objectIndices.length>indices.length?transferExact:undefined;
 const fitted=await fitDraftWithFallback(adapter,sourceId,pageIndex,editor,ownedFitContext,narrower,draft.preferAnchorOnOverlap);
 assertParagraphSetupCurrent(isCurrent);
 return Object.freeze({kind,selectionOnly,...fitted,font:draft.font});
}

async function fitDraftWithFallback(
 adapter:FolioAdapter,sourceId:string,pageIndex:number,editor:StyledEditorState,
 context:ParagraphDraftFitContext,narrower?:()=>Promise<StyledEditorState>,preferNarrower=false,
):Promise<Pick<PreparedParagraphDraft,"editor"|"beforeFit"|"fitFeedback"|"selectionOnly">>{
 const fitNarrower=async(selectionOnly:"fit"|"overlap")=>{
  if(!narrower||context.isCurrent?.()===false)return;
  try{
   const exact=await narrower();
   const fit=await fitTransferredParagraphDraft(adapter,sourceId,pageIndex,exact,context);
   if(fit.fitFeedback&&fit.fitFeedback.kind!=="unavailable"){
    return {...fit,selectionOnly,beforeFit:fit.fitFeedback.kind==="fitted"?exact:undefined};
   }
  }catch{
   // Keep the original draft available for manual layout when the smaller
   // selection cannot be verified and fitted independently.
  }
 };
 if(preferNarrower){
  const exact=await fitNarrower("overlap");
  if(exact)return exact;
  assertParagraphSetupCurrent(context.isCurrent);
 }
 const fitted=await fitTransferredParagraphDraft(adapter,sourceId,pageIndex,editor,context);
 if(!preferNarrower&&fitted.fitFeedback?.kind==="unavailable"&&isParagraphFitUnavailable(fitted.fitFeedback.message)){
  const exact=await fitNarrower("fit");
  if(exact)return exact;
 }
 return {...fitted,beforeFit:fitted.fitFeedback?.kind==="fitted"?editor:undefined};
}

function connectedMatchPieces(matches:readonly (readonly ReplacementParagraphSpan[])[], seed:number[]):number[] {
 const byPiece=new Map<number,(readonly ReplacementParagraphSpan[])[]>();
 for(const match of matches)for(const {objectIndex} of match){
  const linked=byPiece.get(objectIndex);
  if(linked)linked.push(match);
  else byPiece.set(objectIndex,[match]);
 }
 const pieces=new Set(seed),visited=new Set<readonly ReplacementParagraphSpan[]>();
 // Set iteration also visits the pieces added by a connected split match.
 for(const index of pieces)for(const match of byPiece.get(index)??[]){
  if(visited.has(match))continue;
  visited.add(match);
  for(const span of match)pieces.add(span.objectIndex);
 }
 return [...pieces];
}

export async function prepareReplacementParagraph(adapter:FolioAdapter,page:PagePlan,matches:readonly (readonly ReplacementParagraphSpan[])[],intent:Pick<WorkspaceReplacementIntent,"query"|"replacement"|"options"|"preserveCase">,isCurrent:()=>boolean,scope?:"anchor-paragraph"):Promise<{anchor:EditableTextRun;draft:PreparedParagraphDraft}>{
 const reject=():never=>{throw new Error(matches.length===1
  ?"This match could not be mapped to one paragraph. Your replacement is still available."
  :"The selected matches could not be mapped to one paragraph. Your replacement is still available.");};
 const {sourceId,pageIndex}=page;
 const firstMatch=matches[0],firstSpan=firstMatch?.[0];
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
 const scoped=scope==="anchor-paragraph";
 const allChecked=matches.length>1&&!scoped;
 const firstIndices=firstMatch.map(span=>span.objectIndex);
 const inspect=async(indices:number[])=>{
  const checked=structuredClone(await adapter.inspectOccurrenceStyledParagraph!(sourceId,pageIndex,[...indices]));
  if(!isCurrent()||!hasExactParagraphMembership(checked,indices))return reject();
  return checked;
 };
 let selection:StyledParagraphSelection;
 let useExact=false;
 try{
  selection=structuredClone(await adapter.suggestOccurrenceStyledParagraph!(sourceId,pageIndex,anchor.objectIndex,anchor.text));
 }catch(error){
  if(!isPartialHighlightRefusal(error)||!isCurrent())throw error;
  const pieces=scoped?connectedMatchPieces(matches,firstIndices):allChecked?[...requestedObjects]:firstIndices;
  const indices=[...new Set(pieces)].sort((a,b)=>a-b);
  if(indices.length<2||indices.some(index=>!sourceRuns.get(index)))throw error;
  try{
   selection=await inspect(indices);
   if(!selection.styles.some(style=>style.backgroundColor))throw error;
   useExact=true;
  }
  catch{throw error;}
 }
 if(!isCurrent()||!Array.isArray(selection?.objectIndices)||!selection.objectIndices.includes(anchor.objectIndex))return reject();
 const suggestedObjects=new Set(selection.objectIndices);
 const matchIndices=scoped?connectedMatchPieces(matches,[...suggestedObjects,...firstIndices]):allChecked?[...requestedObjects]:firstIndices;
 const missingPieces=matchIndices.filter(index=>!suggestedObjects.has(index));
 if(missingPieces.length){
  if(matchIndices.some(index=>requestedObjects.has(index)&&!sourceRuns.get(index)))return reject();
  // For a checked batch, keep the suggested paragraph context and let native
  // inspection verify that the extra pieces belong to the same selection.
  const indices=allChecked||scoped?[...suggestedObjects,...missingPieces].sort((a,b)=>a-b):matchIndices;
  selection=await inspect(indices);
  useExact=true;
 }
 const selectedObjects=new Set(selection.objectIndices);
 const inParagraph=(spans:readonly ReplacementParagraphSpan[])=>spans.every(span=>selectedObjects.has(span.objectIndex));
 const paragraphMatches=scoped?matches.filter(inParagraph):matches;
 const required=new Set(paragraphMatches.flatMap(spans=>spans.map(span=>span.objectIndex)));
 if([...required].some(index=>!selectedObjects.has(index)))return reject();
 const query=normalizeSearchQuery(intent.query,intent.options);
 const transfer=async(checked:StyledParagraphSelection)=>{
  const original=createStyledEditor(checked);
  const mappings=new Map<number,{text:string;boundaries:ReturnType<typeof edges>;map:ParagraphDraftMapping}>();
  for(const index of required){
   const run=sourceRuns.get(index);
   if(!run)return reject();
   const text=run.sourceText??run.text;
   const owner={sourceId,pageIndex,objectIndices:checked.objectIndices,anchorIndex:index,paragraphText:checked.text,sourceText:text};
   const map=validateParagraphMapping(await adapter.mapParagraphDraft!(sourceId,pageIndex,[...owner.objectIndices],owner.paragraphText,owner.anchorIndex,text,"styled"),owner);
   if(!isCurrent())return reject();
   mappings.set(index,{text,boundaries:edges(text),map});
  }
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
    else if(position<end||checked.text.slice(end,position).trim())return reject();
    end=map.paragraphStart+to-map.sourceStart;
   }
   if(start===undefined||normalizeSearchQuery(checked.text.slice(start,end),intent.options)!==query)return reject();
   const replacement=intent.preserveCase&&!intent.options.matchCase?preserveParagraphCase(checked.text.slice(start,end),intent.replacement):undefined;
   return {start,end,replacement};
  });
  if(scoped)ranges.sort((a,b)=>a.start-b.start);
  const updated=editStyledEditor(original,{type:"replace-many",expectedText:checked.text,ranges,text:intent.replacement});
  if(!updated.present.draft.runs.some(run=>run.text.trim())){
   throw new Error("This would remove all text in the paragraph. Use Remove text… to remove the entire selection.");
  }
  return updated;
 };
 let editor:StyledEditorState;
 let selectionOnly:PreparedParagraphDraft["selectionOnly"]=useExact?(paragraphMatches.length>1?"matched-batch":"matched-pieces"):undefined;
 const first=Math.min(...required),last=Math.max(...required);
 // Retain all pieces between the matches, even when they are not replaced.
 const indices=selection.objectIndices.filter(index=>index>=first&&index<=last);
 const transferMatchSpan=async()=>transfer(await inspect(indices));
 try{editor=await transfer(selection);}
 catch(error){
  if(!(error instanceof ParagraphReplacementCapacityError)||!isCurrent())throw error;
  if(indices.length===selection.objectIndices.length)throw error;
  try{editor=await transferMatchSpan();selectionOnly="capacity";}
  catch{throw error;}
 }
 const narrower=indices.length<editor.original.objectIndices.length?transferMatchSpan:undefined;
 const fitted=await fitDraftWithFallback(adapter,sourceId,pageIndex,editor,{width:page.width,height:page.height,crop:page.crop,isCurrent},narrower);
 if(!isCurrent())return reject();
 return {anchor,draft:{kind:"styled",selectionOnly,...fitted,font:null}};
}
