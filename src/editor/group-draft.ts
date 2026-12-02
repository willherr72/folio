import type {EditableTextRun,TextGroupPreview} from './types';
import type {ExistingTextDraft} from './paragraph-draft';
import type {StyledEditorRange} from './styled-paragraph-editor';
import {MAX_PARAGRAPH_TEXT_BYTES} from './styled-paragraph';

const fail=():never=>{throw new Error('Your replacement could not be matched to these pieces. Back to Edit text keeps your original draft.');};
const graphemes=new Intl.Segmenter(undefined,{granularity:'grapheme'});

/** Retain our own exact membership; native Apply still proves the source again. */
export function ownGroupPreview(value:TextGroupPreview,indices:readonly number[]):TextGroupPreview {
 if(!value||typeof value!=='object')fail();
 const owned={...value},ids=owned.objectIndices;
 if(indices.length<2||indices.length>8||indices.some((n,i)=>!Number.isSafeInteger(n)||n<0||(i>0&&n!==indices[i-1]+1))
  ||!Array.isArray(ids)||ids.length!==indices.length||ids.some((n,i)=>n!==indices[i])
  ||typeof owned.text!=='string'||!owned.text.length||owned.text.length>4096
  ||typeof owned.fontName!=='string'||!Number.isFinite(owned.fontSize)||owned.fontSize<=0
  ||(owned.displayFontSize!=null&&(!Number.isFinite(owned.displayFontSize)||owned.displayFontSize<=0))
  ||(owned.fontDisplayName!=null&&typeof owned.fontDisplayName!=='string')
  ||(owned.lineEditRefusal!==undefined&&(typeof owned.lineEditRefusal!=='string'||!owned.lineEditRefusal.trim())))fail();
 return Object.freeze({...owned,objectIndices:Object.freeze([...ids])}) as unknown as TextGroupPreview;
}

export interface GroupDraft {readonly replacement:string;readonly selection:StyledEditorRange}

function groupSourcePieces(runs:readonly EditableTextRun[],preview:{objectIndices:readonly number[];text:string}):string[] {
 const pieces=preview.objectIndices.map(id=>{
  const members=runs.filter(run=>run.objectIndex===id);
  if(members.length!==1||members[0].objectPath)fail();
  const text=members[0].sourceText??members[0].text;
  if(typeof text!=='string'||text.length>4096)fail();
  return text;
 });
 if(pieces.join('')!==preview.text)fail();
 return pieces;
}

/** A longest common subsequence may assign repeated text to different source pieces. */
function removedTextIsUnambiguous(source:string,draft:string,prefixLength:number,suffixLength:number):boolean {
 if(source===draft||(!prefixLength&&!suffixLength))return true;
 if(source.length>MAX_PARAGRAPH_TEXT_BYTES||draft.length>MAX_PARAGRAPH_TEXT_BYTES)return false;
 const before=Array.from(graphemes.segment(source));
 const after=Array.from(graphemes.segment(draft));
 const sourceSuffix=source.length-suffixLength;
 const draftSuffix=draft.length-suffixLength;
 const crosses=(index:number,length:number,boundary:number)=>index<boundary&&index+length>boundary;
 if(before.some(({index,segment})=>crosses(index,segment.length,prefixLength)||crosses(index,segment.length,sourceSuffix))
  ||after.some(({index,segment})=>crosses(index,segment.length,prefixLength)||crosses(index,segment.length,draftSuffix)))return false;

 // Exact edge strings were checked by the caller. Permit alternate alignment
 // of separators while requiring each removed letter or mark to stay put.
 // Each cell stores twice the LCS length plus one if an equally long alignment
 // can remove or displace protected source text. Only two rows are needed.
 let next=new Uint16Array(after.length+1),row=new Uint16Array(after.length+1);
 for(let i=before.length-1;i>=0;i--){
  const {index,segment}=before[i];
  const atPrefix=index<prefixLength,atSuffix=index>=sourceSuffix;
  const protectedText=(atPrefix||atSuffix)&&!!segment.trim();
  const expectedIndex=atPrefix?index:draftSuffix+(index-sourceSuffix);
  row[after.length]=next[after.length]|Number(protectedText);
  for(let j=after.length-1;j>=0;j--){
   let best=Math.max(next[j]|Number(protectedText),row[j+1]);
   if(segment===after[j].segment){
    const displaced=protectedText&&after[j].index!==expectedIndex;
    best=Math.max(best,(next[j+1]+2)|Number(displaced));
   }
   row[j]=best;
  }
  [row,next]=[next,row];
 }
 return (next[0]&1)===0;
}

/** Checked membership is consecutive. Trim only unchanged text at its removed edges. */
export function resizeGroupDraft(previous:{indices:readonly number[];text:string;draft:GroupDraft},runs:readonly EditableTextRun[],preview:TextGroupPreview):GroupDraft|undefined {
 const oldFirst=previous.indices[0],newFirst=preview.objectIndices[0];
 const first=Math.max(oldFirst,newFirst);
 const end=Math.min(oldFirst+previous.indices.length,newFirst+preview.objectIndices.length);
 if(first>=end)return;
 const oldPieces=groupSourcePieces(runs,{objectIndices:previous.indices,text:previous.text});
 const newPieces=groupSourcePieces(runs,preview);
 const removedPrefix=oldPieces.slice(0,first-oldFirst).join('');
 const removedSuffix=oldPieces.slice(end-oldFirst).join('');
 const {replacement:oldDraft,selection}=previous.draft;
 if(oldDraft.length<removedPrefix.length+removedSuffix.length
  ||!oldDraft.startsWith(removedPrefix)||!oldDraft.endsWith(removedSuffix))return;
 if(!removedTextIsUnambiguous(previous.text,oldDraft,removedPrefix.length,removedSuffix.length))return;
 const kept=oldDraft.slice(removedPrefix.length,oldDraft.length-removedSuffix.length);
 const prefix=newPieces.slice(0,first-newFirst).join(''),suffix=newPieces.slice(end-newFirst).join('');
 const replacement=prefix+kept+suffix;
 if(new TextEncoder().encode(replacement).length>MAX_PARAGRAPH_TEXT_BYTES)throw new Error('The adjusted draft exceeds 4,096 UTF-8 bytes. Cancel the adjustment and shorten your draft.');
 const offset=(position:number)=>prefix.length+Math.max(0,Math.min(kept.length,position-removedPrefix.length));
 return Object.freeze({replacement,selection:Object.freeze({...selection,start:offset(selection.start),end:offset(selection.end)})});
}

/** Suggest a checkbox only. Native inspection decides whether the pieces can edit together. */
export function neighboringGroupPiece(anchor:EditableTextRun,runs:readonly EditableTextRun[]):number|undefined {
 const index=anchor.objectIndex;
 const size=anchor.displayFontSize??anchor.fontSize;
 if(!anchor.supported||anchor.objectPath||index<0||!Number.isSafeInteger(index+1)
  ||!Number.isFinite(size)||size<=0||runs.filter(run=>run.objectIndex===index).length!==1)return;

 // Growing a line normally reaches the following fragment. Only try the
 // preceding fragment if the following one is unsuitable.
 for(const offset of [1,-1]){
  if(index+offset<0)continue;
  const members=runs.filter(run=>run.objectIndex===index+offset);
  if(members.length!==1)continue;
  const member=members[0],text=member.sourceText??member.text;
  if(!member.supported||member.objectPath||typeof text!=="string"||!text.trim()
   ||member.fontName!==anchor.fontName||member.fontSize!==anchor.fontSize)continue;
  const [left,right]=offset===1?[anchor.bounds,member.bounds]:[member.bounds,anchor.bounds];
  if(!left||!right||![left.x,left.y,left.width,left.height,right.x,right.y,right.width,right.height].every(Number.isFinite)
   ||left.width<=0||left.height<=0||right.width<=0||right.height<=0)continue;
  const overlap=Math.min(left.y+left.height,right.y+right.height)-Math.max(left.y,right.y);
  const advance=right.x-left.x;
  // Small side bearings can leave a gap between ink boxes. A wider gap can
  // separate columns, so leave those fragments for manual selection.
  if(advance>=left.width/2&&advance-left.width<=size&&overlap>=Math.min(left.height,right.height)*0.6)return member.objectIndex;
 }
}

/** Map by object identity and exact source strings, never by substring search. */
export function transferGroupDraft(anchor:EditableTextRun,runs:readonly EditableTextRun[],preview:TextGroupPreview,draft:ExistingTextDraft):GroupDraft {
 if(draft.font!==null)throw new Error('Grouped editing keeps the original font. Use Edit paragraph to keep a chosen substitute font.');
 const original=anchor.sourceText??anchor.text,range=draft.selection;
 if(draft.originalText!==original||typeof draft.replacement!=='string'||draft.replacement.length>4096
  ||!range||!Number.isSafeInteger(range.start)||!Number.isSafeInteger(range.end)||range.start<0
  ||range.end<range.start||range.end>draft.replacement.length||!['forward','backward'].includes(range.direction))fail();
 const chunks=groupSourcePieces(runs,preview);
 const at=preview.objectIndices.indexOf(anchor.objectIndex);
 if(at<0||chunks[at]!==original||preview.objectIndices.lastIndexOf(anchor.objectIndex)!==at)fail();
 const prefix=chunks.slice(0,at).join('').length;
 const replacement=preview.text.slice(0,prefix)+draft.replacement+preview.text.slice(prefix+original.length);
 return Object.freeze({replacement,selection:Object.freeze({...range,start:prefix+range.start,end:prefix+range.end})});
}
