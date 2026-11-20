import type {EditableTextRun,TextGroupPreview} from './types';
import type {ExistingTextDraft} from './paragraph-draft';
import type {StyledEditorRange} from './styled-paragraph-editor';
import {MAX_PARAGRAPH_TEXT_BYTES} from './styled-paragraph';

const fail=():never=>{throw new Error('Your replacement could not be matched to these pieces. Back to Edit text keeps your original draft.');};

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
 const kept=oldDraft.slice(removedPrefix.length,oldDraft.length-removedSuffix.length);
 const prefix=newPieces.slice(0,first-newFirst).join(''),suffix=newPieces.slice(end-newFirst).join('');
 const replacement=prefix+kept+suffix;
 if(new TextEncoder().encode(replacement).length>MAX_PARAGRAPH_TEXT_BYTES)throw new Error('The adjusted draft exceeds 4,096 UTF-8 bytes. Cancel the adjustment and shorten your draft.');
 const offset=(position:number)=>prefix.length+Math.max(0,Math.min(kept.length,position-removedPrefix.length));
 return Object.freeze({replacement,selection:Object.freeze({...selection,start:offset(selection.start),end:offset(selection.end)})});
}

/** Suggest a checkbox only. Native inspection decides whether the pieces can edit together. */
export function followingGroupPiece(anchor:EditableTextRun,runs:readonly EditableTextRun[]):number|undefined {
 if(!anchor.supported||anchor.objectPath||anchor.objectIndex<0||!Number.isSafeInteger(anchor.objectIndex+1))return;
 const successors=runs.filter(run=>run.objectIndex===anchor.objectIndex+1);
 if(successors.length!==1)return;
 const next=successors[0],a=anchor.bounds,b=next.bounds,text=next.sourceText??next.text;
 if(!next.supported||next.objectPath||typeof text!=="string"||!text.trim()||!a||!b
  ||next.fontName!==anchor.fontName||next.fontSize!==anchor.fontSize
  ||![a.x,a.y,a.width,a.height,b.x,b.y,b.width,b.height].every(Number.isFinite)
  ||a.width<=0||a.height<=0||b.width<=0||b.height<=0)return;
 const overlap=Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y);
 if(b.x>=a.x+a.width/2&&overlap>=Math.min(a.height,b.height)*0.6)return next.objectIndex;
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
