import type {EditableTextRun,TextGroupPreview} from './types';
import type {ExistingTextDraft} from './paragraph-draft';
import type {StyledEditorRange} from './styled-paragraph-editor';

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
 let prefix=0,seen=false;const chunks:string[]=[];
 for(const id of preview.objectIndices){
  const members=runs.filter(run=>run.objectIndex===id);
  if(members.length!==1||members[0].objectPath)fail();
  const text=members[0].sourceText??members[0].text;
  if(typeof text!=='string'||text.length>4096)fail();
  if(id===anchor.objectIndex){if(seen||text!==original)fail();seen=true;}
  else if(!seen)prefix+=text.length;
  chunks.push(text);
 }
 if(!seen||chunks.join('')!==preview.text)fail();
 const replacement=preview.text.slice(0,prefix)+draft.replacement+preview.text.slice(prefix+original.length);
 return Object.freeze({replacement,selection:Object.freeze({...range,start:prefix+range.start,end:prefix+range.end})});
}
