import {expect,it} from "vitest";
import {createOrganizer,selectOrganizer,selectAllOrganizer,organizerKeyTarget,organizePages,commitOrganizer,applyOrganizerDocument} from "../src/editor/page-organizer";
import {createHistory,undo,redo,planDigest} from "../src/editor/model";
import type {EditorDocument,PagePlan} from "../src/editor/types";
import type {DocumentSession} from "../src/editor/workspace";
import {pageVisibleRect,toDisplayPoint} from "../src/editor/geometry";
const page=(id:string):PagePlan=>({id,sourceId:"source",pageIndex:id.charCodeAt(0)-97,width:300,height:400,rotation:0,overlays:[]});
const doc=(ids="abcde"):EditorDocument=>({name:"Pages.pdf",pages:[...ids].map(page),selectedPageId:"b",selectedOverlayId:null});
const order=(f:ReturnType<typeof createOrganizer>)=>f.document.pages.map(p=>p.id).join("");
it("formats Bates labels and totals for sparse selections without truncating numbers",()=>{
 const frame=selectOrganizer(createOrganizer(doc()),"e",{toggle:true});
 const options={start:99,position:"footer" as const,alignment:"center" as const,margin:10,fontSize:10};
 const labels=(settings:Parameters<typeof organizePages>[1])=>organizePages(frame,settings).document.pages.flatMap(page=>
  page.overlays.flatMap(overlay=>overlay.type==="text"?[overlay.text]:[]));
 expect(labels({type:"number",batchId:"test",options:{...options,format:"bates",sequence:"draft",
  bates:{prefix:"EX-",suffix:"-A",digits:2}}})).toEqual(["EX-100-A","EX-103-A"]);
 expect(labels({type:"number",batchId:"test",options:{...options,format:"bates",
  bates:{prefix:"EX-",suffix:"",digits:5}}})).toEqual(["EX-00099","EX-00100"]);
 expect(labels({type:"number",batchId:"test",options:{...options,format:"total"}})).toEqual(["Page 99 of 100","Page 100 of 100"]);
 expect(()=>labels({type:"number",batchId:"test",options:{...options,format:"bates",
  bates:{prefix:"EX-\n",suffix:"",digits:5}}})).toThrow(/printable ASCII/);
});
it("places a page number inside the rotated crop and rejects a batch with a page too small",()=>{
 const original=doc();
 const selected={...original.pages[1],rotation:90 as const,crop:{x:10,y:20,width:160,height:250}};
 original.pages[1]=selected;
 const frame=createOrganizer(original);
 const action={type:"number" as const,batchId:"test",options:{start:100,format:"number" as const,position:"footer" as const,
  alignment:"right" as const,margin:18,fontSize:10}};
 const numbered=organizePages(frame,action);
 const label=numbered.document.pages[1].overlays[0];
 expect(label).toMatchObject({text:"100",rotation:270});
 if(label.type!=="text")throw new Error("Expected editable text");
 const box=pageVisibleRect(selected);
 expect(toDisplayPoint(label,selected.width,selected.height,90)).toEqual({x:box.x+box.width-36,y:box.y+box.height-30});
 original.pages[3]={...original.pages[3],width:32};
 expect(()=>organizePages(selectOrganizer(frame,"d",{toggle:true}),action)).toThrow(/Page 4 is too small/);
 expect(original.pages.every(page=>page.overlays.length===0)).toBe(true);
});
it("replaces a consecutive range with a different page count and filters removed destinations",()=>{
 const original=doc();
 const bookmark=(id:string)=>({id,title:id,level:0,destination:{kind:"array" as const,value:[{kind:"page" as const,value:id},{kind:"name" as const,value:[70,105,116]}]}});
 original.bookmarks=[bookmark("b"),bookmark("d")];
 const frame=selectOrganizer(createOrganizer(original),"c",{range:true});
 const insertion={pages:[{...page("x"),sourceId:"donor",pageIndex:0}],bookmarks:[bookmark("x")]};
 const history=commitOrganizer(createHistory(frame),{type:"replace",insertion});
 expect(order(history.present)).toBe("axde");
 expect(history.present.document.pages[2]).toBe(original.pages[3]);
 expect(history.present.document.bookmarks?.map(item=>item.id)).toEqual(["d","x"]);
 expect(undo(history).present).toBe(frame);
 const all=organizePages(selectAllOrganizer(frame),{type:"replace",insertion});
 expect(order(all)).toBe("x");
 expect(all.document.bookmarks?.map(item=>item.id)).toEqual(["x"]);
});
it("crops selected pages atomically in their displayed orientations",()=>{
 const original=doc();
 original.pages[3]={...original.pages[3],rotation:90};
 const frame=selectOrganizer(createOrganizer(original),"d",{toggle:true});
 const action={type:"crop" as const,margins:{left:20,top:30,right:10,bottom:40}};
 const history=commitOrganizer(createHistory(frame),action);
 expect(history.present.document.pages[1].crop).toEqual({x:20,y:30,width:270,height:330});
 expect(history.present.document.pages[3].crop).toEqual({x:30,y:10,width:230,height:370});
 expect(history.present.document.pages[2]).toBe(original.pages[2]);
 expect(history.past).toEqual([frame]);expect(undo(history).present.document).toBe(original);
 expect(commitOrganizer(history,action)).toBe(history);
 expect(()=>organizePages(frame,{...action,margins:{...action.margins,top:290}})).toThrow(/page 4/i);
 expect(frame.document.pages.every(page=>page.crop===undefined)).toBe(true);
 original.pages[3]={...original.pages[3],protection:{permissions:{editContent:false}}} as PagePlan;
 expect(()=>organizePages(frame,action)).toThrow(/Page 4/);
});
it("keeps click/range/toggle/empty selection out of document dirty state",()=>{const d=doc(),start=createOrganizer(d);expect(start.selection.ids).toEqual(["b"]);let f=selectOrganizer(start,"d",{toggle:true});expect(f.selection.ids).toEqual(["b","d"]);f=selectOrganizer(f,"b",{range:true});expect(f.selection.ids).toEqual(["b","c","d"]);f=selectOrganizer(f,"a",{range:true,toggle:true});expect(f.selection.ids).toEqual(["a","b","c","d"]);f=selectOrganizer(f,"e",{});f=selectOrganizer(f,"e",{toggle:true});expect(f.selection.ids).toEqual([]);expect(f.document).toBe(d);expect(planDigest(f.document)).toBe(planDigest(d));});
it("moves keyboard focus independently and computes visual rows",()=>{let f=createOrganizer(doc());f=selectOrganizer(f,"d",{focusOnly:true});expect(f.selection.ids).toEqual(["b"]);expect(organizerKeyTarget(f,"ArrowUp",2)).toBe("b");expect(organizerKeyTarget(f,"ArrowDown",2)).toBe("e");expect(organizerKeyTarget(f,"Home",2)).toBe("a");expect(selectAllOrganizer(f).selection.ids).toEqual([..."abcde"]);});
it("rotates a discontiguous set in one reversible local history action",()=>{const f=selectOrganizer(createOrganizer(doc()),"d",{toggle:true});const h=commitOrganizer(createHistory(f),{type:"rotate",direction:-1});expect(h.past).toHaveLength(1);expect(h.present.document.pages.map(p=>p.rotation)).toEqual([0,270,0,270,0]);expect(undo(h).present).toBe(f);expect(redo(undo(h)).present).toBe(h.present);});
it("packs selected pages in order at a stable insertion boundary and ignores no-op moves",()=>{const f=selectOrganizer(createOrganizer(doc()),"d",{toggle:true});expect(order(organizePages(f,{type:"move",boundary:0}))).toBe("bdace");expect(order(organizePages(f,{type:"move",boundary:5}))).toBe("acebd");expect(order(organizePages(f,{type:"move",boundary:1}))).toBe("abdce");const all=selectAllOrganizer(f);expect(organizePages(all,{type:"move",boundary:5})).toBe(all);const single=createOrganizer(doc("ab"));expect(commitOrganizer(createHistory(single),{type:"move",boundary:2}).past).toHaveLength(0);});
it("duplicates a group after its last original and deeply clones mutable overlay shapes",()=>{const d=doc();d.pages[1].crop={x:10,y:10,width:200,height:300};d.pages[1].overlays=[{type:"ink",id:"ink",color:"#000000",strokeWidth:1,paths:[[{x:1,y:2},{x:3,y:4}]]}];const f=selectOrganizer(createOrganizer(d),"d",{toggle:true});const next=organizePages(f,{type:"duplicate",ids:["x","y"]});expect(order(next)).toBe("abcdxye");expect(next.selection.ids).toEqual(["x","y"]);expect(next.document.pages[4].sourceId).toBe(d.pages[1].sourceId);expect(next.document.pages[4].overlays).toEqual(d.pages[1].overlays);expect(next.document.pages[4].overlays[0]).not.toBe(d.pages[1].overlays[0]);expect(next.document.pages[4].crop).toEqual(d.pages[1].crop);expect(()=>organizePages(f,{type:"duplicate",ids:["a","y"]})).toThrow();});
it("deletes selected pages, retains bookmark ancestors and selects a surviving page",()=>{const d=doc();d.bookmarks=[{id:"parent",title:"Parent",level:0,destination:{kind:"array",value:[{kind:"page",value:"b"},{kind:"name",value:[70,105,116]}]}},{id:"child",title:"Child",level:1,destination:{kind:"array",value:[{kind:"page",value:"c"},{kind:"name",value:[70,105,116]}]}}];const f=organizePages(createOrganizer(d),{type:"delete"});expect(order(f)).toBe("acde");expect(f.selection.ids).toEqual(["c"]);expect(f.document.bookmarks).toHaveLength(2);expect(f.document.bookmarks![0].destination).toBeUndefined();expect(()=>organizePages(selectAllOrganizer(f),{type:"delete"})).toThrow(/one page/i);});
it("rejects stale selections, invalid boundaries, restricted arrangement and duplicate overflow",()=>{let f=createOrganizer(doc());expect(()=>organizePages(f,{type:"move",boundary:NaN})).toThrow();expect(()=>organizePages({...f,selection:{...f.selection,ids:["missing"]}},{type:"delete"})).toThrow();const d=doc();d.pages[4]={...d.pages[4],protection:{permissions:{assemble:false}}} as PagePlan;expect(()=>organizePages(createOrganizer(d),{type:"rotate",direction:1})).toThrow(/assembl/i);const large={...doc(),pages:Array.from({length:10000},(_,i)=>({...page("a"),id:`p${i}`})),selectedPageId:"p0"};expect(()=>organizePages(createOrganizer(large),{type:"duplicate",ids:["new"]})).toThrow(/10,000/);});
it("bounds local history without changing the parent's history",()=>{let h=createHistory(createOrganizer(doc()));for(let i=0;i<110;i++)h=commitOrganizer(h,{type:"rotate",direction:1});expect(h.past).toHaveLength(100);expect(h.future).toHaveLength(0);});
it("applies one parent transaction and refuses stale or impermissible drafts",()=>{const original=doc(),h=createHistory(original);const session={history:h} as DocumentSession;const changed=organizePages(createOrganizer(original),{type:"rotate",direction:1}).document;const applied=applyOrganizerDocument(session,original,changed);expect(applied.history.past).toEqual([original]);expect(undo(applied.history).present).toBe(original);expect(applyOrganizerDocument(session,original,original)).toBe(session);expect(()=>applyOrganizerDocument({...session,history:createHistory(doc())},original,changed)).toThrow(/changed/i);expect(()=>applyOrganizerDocument(session,original,{...changed,pages:[]})).toThrow();});
it("rejects foreign sources and substitutions of existing page identities at Apply",()=>{const original=doc(),session={history:createHistory(original)} as DocumentSession;expect(()=>applyOrganizerDocument(session,original,{...original,pages:original.pages.map((p,i)=>i===0?{...p,sourceId:"foreign"}:p)})).toThrow(/source|identity/i);expect(()=>applyOrganizerDocument(session,original,{...original,pages:original.pages.map((p,i)=>i===0?{...p,pageIndex:2}:p)})).toThrow(/identity/i);});
