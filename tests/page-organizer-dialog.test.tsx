import {act,cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import {PageOrganizerDialog} from "../src/components/PageOrganizerDialog";
import {createDemoAdapter} from "../src/editor/adapter";
import type {EditorDocument} from "../src/editor/types";
vi.mock("../src/components/PageView",()=>({Thumbnail:({page}:any)=><output>{page.id}:{page.rotation}</output>}));
const document:EditorDocument={name:"Pages.pdf",pages:Array.from({length:5},(_,i)=>({id:`p${i}`,sourceId:"s",pageIndex:i,width:300,height:400,rotation:0,overlays:[]})),selectedPageId:"p0",selectedOverlayId:null};
function setup(){const props={document,adapter:createDemoAdapter(),onClose:vi.fn(),onApply:vi.fn(),onExtract:vi.fn().mockResolvedValue(null)};const view=render(<PageOrganizerDialog {...props}/>);return{...props,...view};}
const option=(n:number)=>screen.getByRole("option",{name:`Page ${n} of 5`});
afterEach(()=>{cleanup();vi.restoreAllMocks();});
it("numbers sparse selections by draft position and uses the whole-draft total",async()=>{
 const onApply=vi.fn(),renderPagePlan=vi.fn().mockResolvedValue("data:image/png;base64,AA");
 render(<PageOrganizerDialog document={document} adapter={{...createDemoAdapter(),renderPagePlan}}
  onClose={vi.fn()} onApply={onApply} onExtract={vi.fn()}/>);
 fireEvent.click(option(2));
 fireEvent.click(option(5),{ctrlKey:true});
 fireEvent.click(screen.getByRole("button",{name:"Add page numbers…"}));
 fireEvent.change(screen.getByRole("combobox",{name:"Numbering"}),{target:{value:"draft"}});
 fireEvent.change(screen.getByRole("combobox",{name:"Format"}),{target:{value:"total"}});
 await waitFor(()=>expect(renderPagePlan).toHaveBeenLastCalledWith(expect.objectContaining({id:"p4",overlays:[
  expect.objectContaining({text:"Page 5 of 5"}),
 ]}),900));
 fireEvent.load(await screen.findByAltText("Page number preview"));
 await waitFor(()=>expect(screen.getByRole("button",{name:"Add to draft"})).toBeEnabled());
 fireEvent.click(screen.getByRole("button",{name:"Add to draft"}));
 fireEvent.click(screen.getByRole("button",{name:"Apply arrangement"}));
 const draft=onApply.mock.calls[0][0] as EditorDocument;
 expect(draft.pages.map(page=>page.overlays.map(overlay=>overlay.type==="text"?overlay.text:""))).toEqual([[],["Page 2 of 5"],[],[],["Page 5 of 5"]]);
});
it("updates or removes Folio page numbers while keeping ordinary text in the draft",async()=>{
 const existing={type:"text" as const,id:"page-number-9f330cad-249a-4135-be07-2389d31b78cb-0",
  x:50,y:355,text:"Page 7",fontSize:12,color:"#202020"};
 const ordinary={...existing,id:"ordinary-text",text:"Page 99"};
 const pages=document.pages.map((page,index)=>index===0?{...page,overlays:[ordinary,existing]}:page);
 const onApply=vi.fn();
 render(<PageOrganizerDialog document={{...document,pages}} adapter={{...createDemoAdapter(),renderPagePlan:vi.fn().mockResolvedValue("data:image/png;base64,AA")}}
  onClose={vi.fn()} onApply={onApply} onExtract={vi.fn()}/>);
 const edit=()=>fireEvent.click(screen.getByRole("button",{name:"Add page numbers…"}));
 edit();
 expect(screen.getByRole("dialog",{name:"Update page numbers"})).toBeVisible();
 fireEvent.change(screen.getByRole("spinbutton",{name:"Start at"}),{target:{value:"8"}});
 fireEvent.load(await screen.findByAltText("Page number preview"));
 await waitFor(()=>expect(screen.getByRole("button",{name:"Update in draft"})).toBeEnabled());
 fireEvent.click(screen.getByRole("button",{name:"Update in draft"}));
 fireEvent.click(screen.getByRole("button",{name:"Apply arrangement"}));
 const labels=()=>((onApply.mock.calls.at(-1)?.[0] as EditorDocument).pages[0].overlays).map(item=>item.type==="text"?item.text:"");
 expect(labels()).toEqual(["Page 99","8"]);
 edit();
 fireEvent.click(screen.getByRole("button",{name:"Remove existing numbers"}));
 fireEvent.click(screen.getByRole("button",{name:"Apply arrangement"}));
 expect(labels()).toEqual(["Page 99"]);
 fireEvent.click(screen.getByRole("button",{name:"Undo page action"}));
 fireEvent.click(screen.getByRole("button",{name:"Apply arrangement"}));
 expect(labels()).toEqual(["Page 99","8"]);
});
it("numbers selected draft pages in draft order, counter-rotates the text, and stages one action",async()=>{
 const onApply=vi.fn(),renderPagePlan=vi.fn().mockResolvedValue("data:image/png;base64,AA");
 render(<PageOrganizerDialog document={document} adapter={{...createDemoAdapter(),renderPagePlan}}
  onClose={vi.fn()} onApply={onApply} onExtract={vi.fn()}/>);
 fireEvent.click(option(3),{ctrlKey:true});
 fireEvent.click(screen.getByRole("button",{name:"Rotate right"}));
 fireEvent.click(screen.getByRole("button",{name:"Add page numbers…"}));
 expect(screen.getByRole("dialog",{name:"Add page numbers"})).toBeVisible();
 fireEvent.change(screen.getByRole("spinbutton",{name:"Start at"}),{target:{value:"7"}});
 fireEvent.change(screen.getByRole("combobox",{name:"Format"}),{target:{value:"page"}});
 await screen.findByRole("img",{name:"Page number preview"});
 await waitFor(()=>expect(renderPagePlan).toHaveBeenLastCalledWith(expect.objectContaining({id:"p2",overlays:[
  expect.objectContaining({text:"Page 8",rotation:270}),
 ]}),900));
 fireEvent.load(await screen.findByAltText("Page number preview"));
 await waitFor(()=>expect(screen.getByRole("button",{name:"Add to draft"})).toBeEnabled());
 fireEvent.click(screen.getByRole("button",{name:"Add to draft"}));
 expect(onApply).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole("button",{name:"Undo page action"}));
 fireEvent.click(screen.getByRole("button",{name:"Redo page action"}));
 fireEvent.click(screen.getByRole("button",{name:"Apply arrangement"}));
 const draft=onApply.mock.calls[0][0] as EditorDocument;
 expect(draft.pages.map(page=>page.overlays.map(overlay=>overlay.type==="text"?overlay.text:""))).toEqual([["Page 7"],[],["Page 8"],[],[]]);
});
it("previews staged pages in draft order and restores the organizer selection",async()=>{
 const pages=document.pages.map((page,index)=>index===0?{...page,crop:{x:20,y:10,width:200,height:300}}:page);
 const onApply=vi.fn(),renderPagePlan=vi.fn().mockResolvedValue("data:image/png;base64,AA");
 render(<PageOrganizerDialog document={{...document,pages}} adapter={{...createDemoAdapter(),renderPagePlan}}
  onClose={vi.fn()} onApply={onApply} onExtract={vi.fn()}/>);
 fireEvent.click(screen.getByRole("button",{name:"Rotate right"}));
 fireEvent.click(screen.getByRole("button",{name:"Move to end"}));
 fireEvent.click(screen.getByRole("button",{name:"Preview page"}));
 const preview=screen.getByRole("dialog",{name:"Draft page preview"});
 expect(screen.getAllByRole("dialog")).toHaveLength(1);
 await screen.findByRole("img",{name:"Draft page 5 of 5"});
 expect(renderPagePlan).toHaveBeenLastCalledWith({...pages[0],rotation:90},900);
 expect(screen.getByRole("button",{name:"Next page"})).toBeDisabled();
 fireEvent.change(screen.getByRole("combobox",{name:"Preview zoom"}),{target:{value:"2"}});
 await waitFor(()=>expect(renderPagePlan).toHaveBeenLastCalledWith({...pages[0],rotation:90},1800));
 fireEvent.click(screen.getByRole("button",{name:"Previous page"}));
 await screen.findByRole("img",{name:"Draft page 4 of 5"});
 expect(renderPagePlan).toHaveBeenLastCalledWith(pages[4],1800);
 fireEvent.keyDown(preview,{key:"Escape"});
 expect(screen.getAllByRole("dialog")).toHaveLength(1);
 expect(option(4)).toHaveFocus();
 expect(option(4)).toHaveAttribute("aria-selected","false");
 expect(option(5)).toHaveAttribute("aria-selected","true");
 expect(onApply).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole("button",{name:"Undo page action"}));
 fireEvent.click(screen.getByRole("button",{name:"Undo page action"}));
 expect(screen.getByRole("button",{name:"Apply arrangement"})).toBeDisabled();
});
it("jumps to a distant draft page and returns focus without changing the selection or history",async()=>{
 const pages=Array.from({length:100},(_,i)=>({...document.pages[0],id:`p${i}`,pageIndex:i}));
 const onApply=vi.fn(),renderPagePlan=vi.fn().mockResolvedValue("data:image/png;base64,AA");
 render(<PageOrganizerDialog document={{...document,pages}} adapter={{...createDemoAdapter(),renderPagePlan}}
  onClose={vi.fn()} onApply={onApply} onExtract={vi.fn()}/>);
 const first=screen.getByRole("option",{name:"Page 1 of 100"});
 fireEvent.click(screen.getByRole("option",{name:"Page 2 of 100"}),{ctrlKey:true});
 fireEvent.click(screen.getByRole("button",{name:"Preview page"}));
 const jump=screen.getByRole("spinbutton",{name:"Draft page number"});
 const go=screen.getByRole("button",{name:"Go to page"});
 fireEvent.change(jump,{target:{value:"101"}});
 fireEvent.submit(go.closest("form")!);
 await screen.findByRole("img",{name:"Draft page 2 of 100"});
 fireEvent.change(jump,{target:{value:"89"}});
 fireEvent.click(go);
 await screen.findByRole("img",{name:"Draft page 89 of 100"});
 expect(renderPagePlan).toHaveBeenLastCalledWith(pages[88],900);
 fireEvent.click(screen.getByRole("button",{name:"Close preview"}));
 const viewed=screen.getByRole("option",{name:"Page 89 of 100"});
 expect(viewed).toHaveFocus();
 expect(viewed).toHaveAttribute("aria-selected","false");
 expect(first).toHaveAttribute("aria-selected","true");
 expect(screen.getByText("2 of 100 pages selected")).toBeVisible();
 expect(screen.getByRole("button",{name:"Undo page action"})).toBeDisabled();
 expect(screen.getByRole("button",{name:"Apply arrangement"})).toBeDisabled();
 expect(onApply).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole("button",{name:"Preview page"}));
 await screen.findByRole("img",{name:"Draft page 89 of 100"});
});
it("requires a readable current page number preview and retries a failed image",async()=>{
 render(<PageOrganizerDialog document={document}
  adapter={{...createDemoAdapter(),renderPagePlan:vi.fn().mockResolvedValue("data:image/png;base64,AA")}}
  onClose={vi.fn()} onApply={vi.fn()} onExtract={vi.fn()}/>);
 fireEvent.click(screen.getByRole("button",{name:"Add page numbers…"}));
 const apply=screen.getByRole("button",{name:"Add to draft"});
 const first=await screen.findByAltText("Page number preview");
 expect(apply).toBeDisabled();
 fireEvent.load(first);expect(apply).toBeEnabled();
 fireEvent.change(screen.getByRole("spinbutton",{name:"Start at"}),{target:{value:"9"}});
 expect(apply).toBeDisabled();fireEvent.load(first);expect(apply).toBeDisabled();
 await waitFor(()=>expect(screen.getByAltText("Page number preview")).not.toBe(first));
 const latest=screen.getByAltText("Page number preview");
 fireEvent.error(latest);expect(apply).toBeDisabled();
 fireEvent.click(screen.getByRole("button",{name:"Try again"}));
 fireEvent.load(await screen.findByAltText("Page number preview"));expect(apply).toBeEnabled();
});
it("waits for a fresh raster when previewing another occurrence of the same source page",async()=>{
 const pages=[document.pages[0],{...document.pages[0],id:"copy"}];
 let finish!:(url:string)=>void;
 const renderPagePlan=vi.fn().mockResolvedValueOnce("first.png").mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;}));
 render(<PageOrganizerDialog document={{...document,pages}} adapter={{...createDemoAdapter(),renderPagePlan}}
  onClose={vi.fn()} onApply={vi.fn()} onExtract={vi.fn()}/>);
 fireEvent.click(screen.getByRole("button",{name:"Preview page"}));
 expect(await screen.findByRole("img",{name:"Draft page 1 of 2"})).toHaveAttribute("src","first.png");
 fireEvent.click(screen.getByRole("button",{name:"Next page"}));
 expect(screen.queryByRole("img")).not.toBeInTheDocument();
 await waitFor(()=>expect(renderPagePlan).toHaveBeenLastCalledWith(pages[1],900));
 await act(async()=>finish("second.png"));
 expect(await screen.findByRole("img",{name:"Draft page 2 of 2"})).toHaveAttribute("src","second.png");
});
it("previews a selected crop on different pages and stages it as one organizer action",async()=>{
 const pages=document.pages.map((page,index)=>index===2?{...page,width:100}:page);
 const onApply=vi.fn(),renderPagePlan=vi.fn().mockResolvedValue("data:image/png;base64,AA");
 render(<PageOrganizerDialog document={{...document,pages}} adapter={{...createDemoAdapter(),renderPagePlan}}
  onClose={vi.fn()} onApply={onApply} onExtract={vi.fn()}/>);
 fireEvent.click(option(3),{ctrlKey:true});
 fireEvent.click(screen.getByRole("button",{name:"Crop selected pages…"}));
 expect(screen.getAllByRole("dialog")).toHaveLength(1);
 const left=screen.getByLabelText("Left margin (pt)");
 fireEvent.change(left,{target:{value:"120"}});
 expect(screen.getByRole("alert")).toHaveTextContent(/page 3/i);
 expect(screen.getByRole("button",{name:"Preview crop"})).toBeDisabled();
 fireEvent.change(left,{target:{value:"20"}});
 fireEvent.change(screen.getByRole("combobox",{name:"Preview page"}),{target:{value:pages[0].id}});
 fireEvent.click(screen.getByRole("button",{name:"Preview crop"}));
 fireEvent.load(await screen.findByAltText("Cropped page preview"));
 await waitFor(()=>expect(screen.getByRole("button",{name:"Apply crop"})).toBeEnabled());
 fireEvent.click(screen.getByRole("button",{name:"Apply crop"}));
 expect(onApply).not.toHaveBeenCalled();
 expect(screen.getByRole("dialog",{name:"Organize pages"})).toBeVisible();
 fireEvent.click(screen.getByRole("button",{name:"Undo page action"}));
 expect(screen.getByRole("button",{name:"Apply arrangement"})).toBeDisabled();
 fireEvent.click(screen.getByRole("button",{name:"Redo page action"}));
 fireEvent.click(screen.getByRole("button",{name:"Apply arrangement"}));
 expect(onApply.mock.calls[0][0].pages.map((page:EditorDocument['pages'][number])=>page.crop?.width)).toEqual([280,undefined,80,undefined,undefined]);
});
it("selects typed ranges in draft order and leaves the selection intact on invalid input",()=>{
 const s=setup();
 fireEvent.click(screen.getByRole("button",{name:"Move to end"}));
 const range=screen.getByRole("textbox",{name:"Pages to select"});
 fireEvent.change(range,{target:{value:"5, 2–3, 3"}});
 fireEvent.keyDown(range,{key:"Enter"});
 expect(screen.getByText("3 of 5 pages selected")).toBeVisible();
 expect([2,3,5].every(index=>option(index).getAttribute("aria-selected")==="true")).toBe(true);
 expect(option(1)).toHaveAttribute("aria-selected","false");
 expect(option(2)).toHaveFocus();
 fireEvent.change(range,{target:{value:"4–9"}});
 fireEvent.click(screen.getByRole("button",{name:"Select page range"}));
 expect(screen.getByRole("alert")).toHaveTextContent("between 1 and 5");
 expect(range).toHaveAttribute("aria-invalid","true");
 expect(range).toHaveFocus();
 expect(screen.getByText("3 of 5 pages selected")).toBeVisible();
 fireEvent.change(range,{target:{value:"4–"}});
 fireEvent.click(screen.getByRole("button",{name:"Select page range"}));
 expect(screen.queryByRole("alert")).not.toBeInTheDocument();
 expect(screen.getByText("2 of 5 pages selected")).toBeVisible();
 fireEvent.click(screen.getByRole("button",{name:"Rotate right"}));
 fireEvent.click(screen.getByRole("button",{name:"Apply arrangement"}));
 expect(s.onApply.mock.calls[0][0].pages.map((page:EditorDocument['pages'][number])=>[page.id,page.rotation])).toEqual([
  ["p1",0],["p2",0],["p3",0],["p4",90],["p0",90],
 ]);
});
it("selects discontiguous/range pages and keeps local undo separate from Apply",()=>{const s=setup();expect(screen.getByRole("button",{name:"Apply arrangement"})).toBeDisabled();fireEvent.click(option(3),{ctrlKey:true});expect(option(1)).toHaveAttribute("aria-selected","true");expect(option(3)).toHaveAttribute("aria-selected","true");fireEvent.click(screen.getByRole("button",{name:"Rotate right"}));expect(s.onApply).not.toHaveBeenCalled();fireEvent.click(screen.getByRole("button",{name:"Undo page action"}));expect(screen.getByRole("button",{name:"Apply arrangement"})).toBeDisabled();fireEvent.click(screen.getByRole("button",{name:"Redo page action"}));fireEvent.click(screen.getByRole("button",{name:"Apply arrangement"}));expect(s.onApply.mock.calls[0][0].pages.map((p:any)=>p.rotation)).toEqual([90,0,90,0,0]);});
it("supports grid keyboard ranges, toggling and select all without leaking shortcuts",()=>{setup();fireEvent.keyDown(option(1),{key:"ArrowRight",shiftKey:true});expect(option(2)).toHaveFocus();expect(option(2)).toHaveAttribute("aria-selected","true");fireEvent.keyDown(option(2),{key:" ",ctrlKey:true});expect(option(2)).toHaveAttribute("aria-selected","false");fireEvent.keyDown(option(2),{key:"a",ctrlKey:true});expect(screen.getAllByRole("option").every(e=>e.getAttribute("aria-selected")==="true")).toBe(true);expect(screen.getByRole("button",{name:"Delete selected"})).toBeDisabled();});
it("moves a dragged group in order and rejects drops without local drag ownership",()=>{const s=setup();const transfer={setData:vi.fn(),effectAllowed:"",dropEffect:""};fireEvent.drop(option(5),{dataTransfer:transfer,clientY:100});expect(screen.getByRole("button",{name:"Apply arrangement"})).toBeDisabled();fireEvent.click(option(3),{ctrlKey:true});fireEvent.dragStart(option(1),{dataTransfer:transfer});fireEvent.drop(option(5),{dataTransfer:transfer,clientY:0});fireEvent.click(screen.getByRole("button",{name:"Apply arrangement"}));expect(s.onApply.mock.calls[0][0].pages.map((p:any)=>p.id)).toEqual(["p1","p3","p0","p2","p4"]);});
it("Escape cancels a drag before it closes the organizer",()=>{const s=setup();fireEvent.dragStart(option(1),{dataTransfer:{setData:vi.fn(),effectAllowed:""}});fireEvent.keyDown(option(1),{key:"Escape"});expect(s.onClose).not.toHaveBeenCalled();fireEvent.keyDown(option(1),{key:"Escape"});expect(s.onClose).toHaveBeenCalledOnce();});
it("drops after an unselected target even when the next page is selected",()=>{const s=setup(),transfer={setData:vi.fn(),effectAllowed:""};fireEvent.click(option(3),{ctrlKey:true});vi.spyOn(option(2),"getBoundingClientRect").mockReturnValue({left:0,width:100} as DOMRect);fireEvent.dragStart(option(1),{dataTransfer:transfer});fireEvent.drop(option(2),{dataTransfer:transfer,clientX:80});fireEvent.click(screen.getByRole("button",{name:"Apply arrangement"}));expect(s.onApply.mock.calls[0][0].pages.map((p:any)=>p.id)).toEqual(["p1","p0","p2","p3","p4"]);});
it("freezes pending extraction and preserves the draft through error and retry",async()=>{let reject!:(e:Error)=>void;const extract=vi.fn().mockImplementationOnce(()=>new Promise((_r,j)=>reject=j)).mockResolvedValueOnce("Extracted.pdf");const close=vi.fn();render(<PageOrganizerDialog document={document} adapter={{...createDemoAdapter(),kind:"native"}} onClose={close} onApply={vi.fn()} onExtract={extract}/>);fireEvent.click(option(3),{ctrlKey:true});fireEvent.click(screen.getByRole("button",{name:"Rotate right"}));fireEvent.click(screen.getByRole("button",{name:"Extract selected…"}));expect(screen.getByRole("button",{name:"Cancel"})).toBeDisabled();expect(option(3)).toBeDisabled();fireEvent.keyDown(option(3),{key:"Escape"});expect(close).not.toHaveBeenCalled();await act(async()=>reject(Error("Export refused")));expect(screen.getByRole("alert")).toHaveTextContent("Export refused");fireEvent.click(screen.getByRole("button",{name:"Extract selected…"}));await waitFor(()=>expect(screen.getByText(/Extracted 2 pages/)).toBeVisible());expect(extract.mock.calls[1][1].map((p:any)=>[p.id,p.rotation])).toEqual([["p0",90],["p2",90]]);});

it("uses local Undo from the footer and Applies the last focused page",()=>{const s=setup();fireEvent.click(screen.getByRole("button",{name:"Rotate right"}));const apply=screen.getByRole("button",{name:"Apply arrangement"});fireEvent.keyDown(apply,{key:"z",ctrlKey:true});expect(apply).toBeDisabled();fireEvent.keyDown(screen.getByRole("button",{name:"Cancel"}),{key:"y",ctrlKey:true});expect(apply).toBeEnabled();fireEvent.click(option(4));fireEvent.click(apply);expect(s.onApply.mock.calls[0][0].selectedPageId).toBe("p3");});
