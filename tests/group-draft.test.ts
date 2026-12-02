import {expect,it} from 'vitest';
import {ownGroupPreview,resizeGroupDraft,transferGroupDraft} from '../src/editor/group-draft';
import type {EditableTextRun,TextGroupPreview} from '../src/editor/types';
import type {ExistingTextDraft} from '../src/editor/paragraph-draft';

const runs:EditableTextRun[]=['same ','same',' tail'].map((text,objectIndex)=>({objectIndex,text,
 fontName:'Courier',fontSize:12,bounds:{x:20+objectIndex*30,y:30,width:30,height:12},supported:true}));
const preview:TextGroupPreview={objectIndices:[0,1,2],text:'same same tail',fontName:'Courier',fontSize:12};
const draft:ExistingTextDraft={originalText:'same',replacement:'changed',selection:{start:1,end:5,direction:'backward'},font:null};

it('replaces the selected repeated piece by identity and offsets its exact caret',()=>{
 expect(transferGroupDraft(runs[1],runs,preview,draft)).toEqual({replacement:'same changed tail',selection:{start:6,end:10,direction:'backward'}});
});
it('uses checked piece identities and refuses changed source when expanding a draft',()=>{
 const previous={indices:[1,2],text:'same tail',draft:{replacement:'edited',selection:draft.selection}};
 expect(resizeGroupDraft(previous,runs,preview)).toEqual({replacement:'same edited',selection:{start:6,end:10,direction:'backward'}});
 expect(()=>resizeGroupDraft({...previous,text:'another tail'},runs,preview)).toThrow(/could not be matched/);
 expect(()=>resizeGroupDraft(previous,runs,{...preview,text:'same another tail'})).toThrow(/could not be matched/);
 expect(resizeGroupDraft(previous,runs,{...preview,objectIndices:[0,1],text:'same same'})).toBeUndefined();
});
it.each([
 {pieces:['same ','same ','tail'],replacement:'same tail',kept:[1,2],text:'same tail'},
 {pieces:['head ','same ','same'],replacement:'head same',kept:[0,1],text:'head same '},
 {pieces:['é ','é ','tail'],replacement:'é tail plus',kept:[1,2],text:'é tail'},
])('preserves the draft when removing an ambiguous repeated edge from $pieces',({pieces,replacement,kept,text})=>{
 const native=pieces.map((part,index)=>({...runs[index],text:part}));
 const previous={indices:[0,1,2],text:pieces.join(''),draft:{...draft,replacement}};
 expect(resizeGroupDraft(previous,native,{...preview,objectIndices:kept,text})).toBeUndefined();
});
it('uses actual source strings instead of reader-added separators without trimming the replacement',()=>{
 const pieces=[{...runs[0],text:'one ',sourceText:'one'},{...runs[1],text:' two ',sourceText:' two'}];
 const native={...preview,objectIndices:[0,1],text:'one two'};
 const value={...draft,originalText:'one',replacement:' one this ',selection:{start:1,end:9,direction:'backward' as const}};
 expect(transferGroupDraft(pieces[0],pieces,native,value)).toEqual({replacement:' one this  two',selection:value.selection});
});
it('preserves exact decomposed and composed Unicode rather than normalizing it',()=>{
 const pieces=[{...runs[0],text:'e\u0301'},{...runs[1],text:' tail'}];
 const native={...preview,objectIndices:[0,1],text:'e\u0301 tail'};
 const value={...draft,originalText:'e\u0301',replacement:'é this',selection:{start:6,end:6,direction:'forward' as const}};
 expect(transferGroupDraft(pieces[0],pieces,native,value).replacement).toBe('é this tail');
});
it('refuses ambiguous, missing, changed or nested source members instead of guessing an offset',()=>{
 for(const pieces of [runs.filter(x=>x.objectIndex!==1),[...runs,{...runs[1]}],
  runs.map(x=>x.objectIndex===1?{...x,text:'different'}:x),
  runs.map(x=>x.objectIndex===1?{...x,objectPath:[1,0]}:x)]){
  expect(()=>transferGroupDraft(runs[1],pieces,preview,draft)).toThrow(/matched|pieces/i);
 }
 expect(()=>transferGroupDraft(runs[1],runs,{...preview,text:'wrong'},draft)).toThrow();
 expect(()=>transferGroupDraft(runs[1],runs,preview,{...draft,originalText:'stale'})).toThrow();
});
it('rejects a substitute-font draft instead of silently losing the chosen font',()=>{
 expect(()=>transferGroupDraft(runs[1],runs,preview,{...draft,font:{id:'f'.repeat(64)}as any})).toThrow(/original font|paragraph/i);
});
it('owns returned metadata and indices before the provider can mutate them',()=>{
 const returned={...preview,objectIndices:[...preview.objectIndices]};
 const owned=ownGroupPreview(returned,[0,1,2]);returned.text='changed';returned.objectIndices[0]=99;
 expect(owned.text).toBe('same same tail');expect(owned.objectIndices).toEqual([0,1,2]);
 expect(Object.isFrozen(owned)).toBe(true);expect(Object.isFrozen(owned.objectIndices)).toBe(true);
});
it('rejects changed membership and malformed preview fields',()=>{
 for(const value of [{...preview,objectIndices:[1,2]}, {...preview,objectIndices:[0,0,1]},
  {...preview,text:null},{...preview,fontSize:NaN},{...preview,fontName:null}]){
  expect(()=>ownGroupPreview(value as any,[0,1,2])).toThrow();
 }
});
