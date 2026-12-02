import {act,cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,beforeEach,expect,it,vi} from "vitest";
import {StyledParagraphDialog} from "../src/components/StyledParagraphDialog";
import {fontApi,flushFontReleases,type FontInfo} from "../src/editor/custom-fonts";
import {styledEditorFixture} from "./fixtures/styled-editor-data";
import {applyAutomaticParagraphFit} from "../src/editor/paragraph-draft-fit";
import {createStyledEditor,editStyledEditor} from "../src/editor/styled-paragraph-editor";
import type {PreparedParagraphDraft} from "../src/editor/paragraph-draft";
import type {CanvasParagraphView,ParagraphCanvasPresentation} from "../src/editor/paragraph-canvas";
import type {FolioAdapter} from "../src/editor/adapter";
import type {AnnotationRect,DocumentInfo,EditableTextRun} from "../src/editor/types";
const font=vi.hoisted(()=>({id:"a".repeat(64),name:"Test Serif",weight:400,italic:false,coverage:[[32,255]]}));
vi.mock("../src/components/FontPicker",()=>({FontPicker:({onChoose}:{onChoose:(f:FontInfo)=>void})=><button onClick={()=>onChoose(font as FontInfo)}>Choose test font</button>}));
const original={...styledEditorFixture(),baselineAnchor:{x:20,y:42}};
const fitted={...original.bounds,y:25,width:240,height:105};
const anchor:EditableTextRun={objectIndex:0,text:"one ",fontName:"Courier",fontSize:12,bounds:{x:20,y:30,width:30,height:12},supported:true};
const doc:DocumentInfo={id:"candidate",name:"page.pdf",pages:[{width:400,height:500}]};
beforeEach(()=>{vi.spyOn(fontApi,"release").mockResolvedValue(undefined);vi.stubGlobal("URL",class extends URL {static revokeObjectURL=vi.fn();});});
afterEach(async()=>{cleanup();await flushFontReleases();vi.restoreAllMocks();vi.unstubAllGlobals();});
function setup(overrides:Partial<FolioAdapter>={},crop?:AnnotationRect,canvas?:ParagraphCanvasPresentation,initialDraft?:PreparedParagraphDraft){
 const adapter:FolioAdapter={kind:"native",openPdf:vi.fn(),exportPdf:vi.fn(),engineStatus:vi.fn(),closeDocument:vi.fn().mockResolvedValue(undefined),listTextRuns:vi.fn().mockResolvedValue({runs:[anchor]}),suggestStyledParagraph:vi.fn().mockResolvedValue(original),inspectStyledParagraph:vi.fn().mockResolvedValue(original),fitStyledParagraph:vi.fn().mockResolvedValue(fitted),previewStyledParagraph:vi.fn().mockResolvedValue(doc),renderPage:vi.fn().mockResolvedValue("data:image/png;base64,AA"),...overrides};
 const props={adapter,sourceId:"source",pageIndex:0,pageWidth:400,pageHeight:500,crop,canvas,anchor,initialDraft,previewOnOpen:!!initialDraft,onApply:vi.fn().mockReturnValue(true),onCancel:vi.fn()};
 return {...render(<StyledParagraphDialog {...props}/>),adapter,props};
}
const click=(name:string)=>fireEvent.click(screen.getByRole("button",{name}));
const field=(name:string)=>screen.getByRole("spinbutton",{name});
const input=()=>screen.getByRole("textbox",{name:"Paragraph text"});
const ready=()=>screen.findByRole("textbox",{name:"Paragraph text"});
function select(start:number,end=start){act(()=>{const root=input();root.focus();const point=(offset:number):[Node,number]=>{const walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;while((n=walk.nextNode())){if(offset<=n.textContent!.length)return[n,offset];offset-=n.textContent!.length;}return[root,root.childNodes.length];};const r=document.createRange();r.setStart(...point(start));r.setEnd(...point(end));getSelection()!.removeAllRanges();getSelection()!.addRange(r);document.dispatchEvent(new Event("selectionchange"));});}
function type(text:string){act(()=>input().dispatchEvent(new InputEvent("beforeinput",{bubbles:true,cancelable:true,inputType:"insertText",data:text})));}
async function edit(){await ready();select(4,7);type("longer");}
async function preview(){click("Preview paragraph");await waitFor(()=>expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled());}
it("keeps a transferred frame provisional through a failed raster and adopts it on retry",async()=>{
 const beforeFit=editStyledEditor(createStyledEditor(original),{type:"replace",start:4,end:7,text:"longer"});
 const renderCandidate=vi.fn().mockRejectedValueOnce(new Error("Edited page could not render.")).mockResolvedValue("data:image/png;base64,AA");
 const renderPage=vi.fn().mockImplementation(id=>id===doc.id?renderCandidate():Promise.resolve("data:image/png;base64,AA"));
 const h=setup({renderPage},undefined,undefined,{
  kind:"styled",editor:applyAutomaticParagraphFit(beforeFit,fitted),beforeFit,font:null,
  fitFeedback:{kind:"fitted",message:"Area fitted to the transferred text. Preview before applying."},
 });
 expect(await screen.findByRole("alert")).toHaveTextContent("Edited page could not render");
 expect(h.adapter.previewStyledParagraph).toHaveBeenCalledWith("source",0,expect.objectContaining({bounds:fitted}));
 expect(field("Area width (pt)")).toHaveValue(200);
 expect(input()).toHaveTextContent("one longer");
 expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeDisabled();
 await preview();
 expect(h.adapter.fitStyledParagraph).not.toHaveBeenCalled();
 expect(field("Area width (pt)")).toHaveValue(240);
 click("Undo");
 expect(field("Area width (pt)")).toHaveValue(200);
 expect(input()).toHaveTextContent("one two");
});
it("keeps position recovery visible after a transferred draft fails its first preview",async()=>{
 const before=createStyledEditor(original);
 const editor=editStyledEditor(before,{type:"replace",start:4,end:7,text:"longer"});
 const failedFit="invalid request: No clear area on this page can fit the paragraph at its current font sizes.";
 setup({previewStyledParagraph:vi.fn().mockRejectedValue(new Error("invalid request: The text does not fit in the paragraph area."))},undefined,undefined,{
  kind:"styled",editor,font:null,fitFeedback:{kind:"unavailable",message:`${failedFit} Your transferred text is preserved.`},
 });
 await ready();
 expect(await screen.findByRole("alert")).toHaveTextContent("does not fit in the paragraph area");
 expect(screen.getByRole("button",{name:"Adjust paragraph position"})).toBeEnabled();
 expect(input()).toHaveTextContent("one longer");
});
it.each(["button","keyboard"])("offers position recovery and checks the manually moved draft in one action (%s)",async method=>{
 const moved={...fitted,x:8};
 const fit=vi.fn().mockRejectedValueOnce(new Error("invalid request: No clear area on this page can fit the paragraph at its current font sizes.")).mockResolvedValue(moved);
 const h=setup({fitStyledParagraph:fit});await edit();
 const toggle=screen.getByRole("checkbox",{name:"Automatically fit edited text"});fireEvent.click(toggle);
 click("Fit area to text");expect(await screen.findByRole("alert")).toHaveTextContent("No clear area");
 expect(h.adapter.previewStyledParagraph).not.toHaveBeenCalled();
 expect(field("Left (pt)")).toHaveValue(original.bounds.x);
 click("Adjust paragraph position");expect(field("Left (pt)")).toHaveFocus();
 fireEvent.change(field("Left (pt)"),{target:{value:"8"}});
 if(method==="keyboard"){
  fireEvent.keyDown(field("Left (pt)"),{key:"Enter",ctrlKey:true,repeat:true});
  fireEvent.keyDown(field("Left (pt)"),{key:"Enter",ctrlKey:true,shiftKey:true});
  expect(fit).toHaveBeenCalledOnce();expect(h.props.onApply).not.toHaveBeenCalled();
  expect(fireEvent.keyDown(field("Left (pt)"),{key:"Enter",ctrlKey:true})).toBe(false);
 }else click("Fit and preview paragraph");
 await waitFor(()=>expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled());
 expect(fit).toHaveBeenLastCalledWith("source",0,expect.objectContaining({bounds:{...original.bounds,x:8},baselineAnchor:{x:8,y:42}}));
 expect(h.adapter.previewStyledParagraph).toHaveBeenCalledWith("source",0,expect.objectContaining({bounds:moved,baselineAnchor:{x:8,y:42}}));
 expect(input()).toHaveTextContent("one longer");expect(toggle).not.toBeChecked();expect(h.props.onApply).not.toHaveBeenCalled();
});
it("fits and previews a refused fixed frame by keyboard without changing the automatic-fit preference",async()=>{
 const preview=vi.fn().mockRejectedValueOnce(new Error("invalid request: The paragraph area would overlap neighboring text.")).mockResolvedValue(doc);
 const h=setup({previewStyledParagraph:preview});await edit();
 const toggle=screen.getByRole("checkbox",{name:"Automatically fit edited text"});fireEvent.click(toggle);
 click("Preview paragraph");
 expect(await screen.findByRole("alert")).toHaveTextContent("overlap neighboring text");
 expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeDisabled();
 fireEvent.keyDown(input(),{key:"Enter",ctrlKey:true,shiftKey:true});
 expect(h.props.onApply).not.toHaveBeenCalled();
 fireEvent.keyDown(input(),{key:"Enter",ctrlKey:true});
 expect(h.adapter.fitStyledParagraph).toHaveBeenCalledOnce();
 await waitFor(()=>expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled());
 expect(h.adapter.fitStyledParagraph).toHaveBeenCalledOnce();
 expect(preview).toHaveBeenLastCalledWith("source",0,expect.objectContaining({bounds:fitted,baselineAnchor:original.baselineAnchor}));
 expect(toggle).not.toBeChecked();expect(input()).toHaveTextContent("one longer");
 expect(screen.queryByRole("alert")).not.toBeInTheDocument();
 click("Undo");expect(input()).toHaveTextContent("one longer");expect(field("Area width (pt)")).toHaveValue(200);
 expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeDisabled();
});

it("retains the draft and frame when a one-step retry cannot fit",async()=>{
 const preview=vi.fn().mockRejectedValue(new Error("invalid request: The text does not fit in the paragraph area. Enlarge the area or shorten the text."));
 const fit=vi.fn().mockRejectedValue(new Error("No clear area on this page can fit the paragraph."));
 setup({previewStyledParagraph:preview,fitStyledParagraph:fit});await edit();
 fireEvent.click(screen.getByRole("checkbox",{name:"Automatically fit edited text"}));
 click("Preview paragraph");fireEvent.click(await screen.findByRole("button",{name:"Fit and preview paragraph"}));
 await waitFor(()=>expect(screen.getByRole("alert")).toHaveTextContent("No clear area"));
 expect(preview).toHaveBeenCalledOnce();expect(fit).toHaveBeenCalledOnce();
 expect(input()).toHaveTextContent("one longer");expect(field("Area width (pt)")).toHaveValue(200);
 expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeDisabled();
});

it.each([
 ["explicit","native preview"],["explicit","image render"],
 ["automatic","native preview"],["automatic","image render"],
])("keeps the original frame and history when %s fitting fails at %s",async (mode,failure)=>{
 const preview=vi.fn();
 if(mode==="explicit")preview.mockRejectedValueOnce(new Error("invalid request: The paragraph area would overlap neighboring text."));
 if(failure==="native preview")preview.mockRejectedValueOnce(new Error("The PDF preview was refused."));
 else preview.mockResolvedValueOnce(doc);
 const renderPage=vi.fn().mockImplementation(id=>id===doc.id
  ?Promise.reject(new Error("The comparison image could not be rendered.")):Promise.resolve("data:image/png;base64,AA"));
 const h=setup({previewStyledParagraph:preview,renderPage});await edit();
 if(mode==="explicit")fireEvent.click(screen.getByRole("checkbox",{name:"Automatically fit edited text"}));
 click("Preview paragraph");
 if(mode==="explicit")fireEvent.click(await screen.findByRole("button",{name:"Fit and preview paragraph"}));
 await waitFor(()=>expect(screen.getByRole("alert")).toHaveTextContent(failure==="native preview"?"preview was refused":"image could not be rendered"));
 expect(preview).toHaveBeenLastCalledWith("source",0,expect.objectContaining({bounds:fitted}));
 expect(field("Area width (pt)")).toHaveValue(200);
 expect(input()).toHaveTextContent("one longer");
 expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeDisabled();
 if(failure==="image render")await waitFor(()=>expect(h.adapter.closeDocument).toHaveBeenCalledWith(doc.id));
 click("Undo");expect(input()).toHaveTextContent("one two");
});

it.each(["explicit","automatic"])("keeps the old canvas frame until the %s fitted preview image loads",async mode=>{
 let view:CanvasParagraphView;
 const canvas={pageId:"p",sessionKey:"s",zoom:100,onLocate:vi.fn(),onModalChange:vi.fn(),renderCanvas:(next:CanvasParagraphView)=>{view=next;return <div data-testid="canvas"/>;}};
 const preview=vi.fn().mockResolvedValue(doc);
 if(mode==="explicit")preview.mockRejectedValueOnce(new Error("The paragraph area would overlap neighboring text."));
 const h=setup({previewStyledParagraph:preview},undefined,canvas);await edit();
 if(mode==="explicit")fireEvent.click(screen.getByRole("checkbox",{name:"Automatically fit edited text"}));
 click("Preview paragraph");
 if(mode==="explicit")fireEvent.click(await screen.findByRole("button",{name:"Fit and preview paragraph"}));
 await waitFor(()=>expect(view.editedRaster).toBeDefined());
 expect(field("Area width (pt)")).toHaveValue(200);
 act(()=>view.editedRaster!.onImageError());
 expect(await screen.findByRole("button",{name:"Retry edited preview"})).toBeVisible();
 expect(field("Area width (pt)")).toHaveValue(200);
 expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeDisabled();
 click("Retry edited preview");await waitFor(()=>expect(view.editedRaster).toBeDefined());
 act(()=>view.editedRaster!.onImageLoad());
 await waitFor(()=>expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled());
 expect(field("Area width (pt)")).toHaveValue(240);
 expect(h.adapter.fitStyledParagraph).toHaveBeenCalledOnce();
});

it("fits edited text before preview with unchanged fonts and baseline",async()=>{
 let finish!:(b:AnnotationRect)=>void;const h=setup({fitStyledParagraph:vi.fn().mockImplementation(()=>new Promise(resolve=>finish=resolve))});await edit();click("Preview paragraph");
 expect(h.adapter.fitStyledParagraph).toHaveBeenCalledWith("source",0,expect.objectContaining({expectedText:"one two",bounds:original.bounds,baselineAnchor:original.baselineAnchor}));expect(h.adapter.previewStyledParagraph).not.toHaveBeenCalled();
 await act(async()=>finish(fitted));await waitFor(()=>expect(h.adapter.previewStyledParagraph).toHaveBeenCalled());expect(h.adapter.previewStyledParagraph).toHaveBeenLastCalledWith("source",0,expect.objectContaining({bounds:fitted,baselineAnchor:original.baselineAnchor,runs:[{text:"one ",styleId:0},{text:"longer",styleId:1}]}));expect(field("Area width (pt)")).toHaveValue(240);expect(field("Top (pt)")).toHaveValue(25);
});
it("merges automatic geometry with the edit and restores it exactly through Undo and Redo",async()=>{
 const h=setup();await edit();await preview();expect(field("Area width (pt)")).toHaveValue(240);click("Undo");expect(input()).toHaveTextContent("one two");expect(field("Area width (pt)")).toHaveValue(200);await preview();click("Redo");expect(input()).toHaveTextContent("one longer");expect(field("Area width (pt)")).toHaveValue(240);await preview();expect(h.adapter.fitStyledParagraph).toHaveBeenCalledTimes(1);
});
it("does not fit untouched previews, selection or caret-only formatting",async()=>{
 const h=setup();await ready();await preview();select(4);fireEvent.change(field("Font size (pt)"),{target:{value:"16"}});await preview();expect(h.adapter.fitStyledParagraph).not.toHaveBeenCalled();expect(h.adapter.previewStyledParagraph).toHaveBeenLastCalledWith("source",0,expect.objectContaining({bounds:original.bounds,baselineAnchor:original.baselineAnchor}));
});
it("offers default fitting with an explicit fixed-area preference and invalidates on re-enable",async()=>{
 const h=setup();await edit();const toggle=screen.getByRole("checkbox",{name:"Automatically fit edited text"});expect(toggle).toBeChecked();fireEvent.click(toggle);await preview();expect(h.adapter.fitStyledParagraph).not.toHaveBeenCalled();expect(field("Area width (pt)")).toHaveValue(200);fireEvent.click(toggle);expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeDisabled();await preview();expect(h.adapter.fitStyledParagraph).toHaveBeenCalledTimes(1);expect(field("Area width (pt)")).toHaveValue(240);
});
it("preserves a manual area until another content edit",async()=>{
 const h=setup();await edit();fireEvent.change(field("Area width (pt)"),{target:{value:"210"}});await preview();expect(h.adapter.fitStyledParagraph).not.toHaveBeenCalled();expect(h.adapter.previewStyledParagraph).toHaveBeenLastCalledWith("source",0,expect.objectContaining({bounds:{...original.bounds,width:210}}));select(10);type("!");await preview();expect(h.adapter.fitStyledParagraph).toHaveBeenCalledTimes(1);
});
it("does not refit keyboard history navigation",async()=>{
 const h=setup();await edit();await preview();fireEvent.keyDown(input(),{key:"z",ctrlKey:true});expect(input()).toHaveTextContent("one two");expect(field("Area width (pt)")).toHaveValue(200);await preview();fireEvent.keyDown(input(),{key:"z",ctrlKey:true,shiftKey:true});expect(input()).toHaveTextContent("one longer");expect(field("Area width (pt)")).toHaveValue(240);await preview();expect(h.adapter.fitStyledParagraph).toHaveBeenCalledTimes(1);
});
it("fits a redone draft on its first preview and reuses the result on later previews",async()=>{
 const h=setup();await edit();
 fireEvent.keyDown(input(),{key:"z",ctrlKey:true});
 expect(input()).toHaveTextContent("one two");
 await preview();expect(h.adapter.fitStyledParagraph).not.toHaveBeenCalled();
 fireEvent.keyDown(input(),{key:"z",ctrlKey:true,shiftKey:true});
 expect(input()).toHaveTextContent("one longer");expect(field("Area width (pt)")).toHaveValue(200);
 await preview();expect(h.adapter.fitStyledParagraph).toHaveBeenCalledOnce();
 expect(field("Area width (pt)")).toHaveValue(240);
 click("Undo");click("Redo");await preview();
 expect(field("Area width (pt)")).toHaveValue(240);
 expect(h.adapter.fitStyledParagraph).toHaveBeenCalledOnce();
});
it.each(["changed","unchanged","unavailable"])("shares the %s fit result with equivalent redo entries",async result=>{
 const fit=vi.fn().mockResolvedValue(result==="changed"?fitted:original.bounds);
 if(result==="unavailable")fit.mockRejectedValue(new Error("No safe area."));
 const h=setup({fitStyledParagraph:fit});
 await edit();select(10);fireEvent.change(field("Font size (pt)"),{target:{value:"24"}});
 click("Undo");
 expect(input()).toHaveTextContent("one longer");
 await preview();expect(fit).toHaveBeenCalledOnce();
 const width=result==="changed"?240:200;
 expect(field("Area width (pt)")).toHaveValue(width);
 click("Redo");
 expect(field("Font size (pt)")).toHaveValue(24);
 expect(field("Area width (pt)")).toHaveValue(width);
 await preview();expect(fit).toHaveBeenCalledOnce();
 expect(h.adapter.previewStyledParagraph).toHaveBeenCalledTimes(2);
});
it("fits an earlier content edit without changing a manually sized redo entry",async()=>{
 const h=setup();await edit();
 fireEvent.change(field("Area width (pt)"),{target:{value:"210"}});
 click("Undo");await preview();
 expect(h.adapter.fitStyledParagraph).toHaveBeenCalledOnce();
 expect(field("Area width (pt)")).toHaveValue(240);
 click("Redo");await preview();
 expect(field("Area width (pt)")).toHaveValue(210);
 expect(h.adapter.fitStyledParagraph).toHaveBeenCalledOnce();
});
it.each(["refused","invalid","crop"])("retains the edited draft and native preview path for a %s fit proposal",async kind=>{
 const fit=kind==="refused"?vi.fn().mockRejectedValue(new Error("No safe area.")):vi.fn().mockResolvedValue(kind==="invalid"?{...fitted,width:999}:fitted);
 const h=setup({fitStyledParagraph:fit},kind==="crop"?{x:0,y:0,width:220,height:500}:undefined);await edit();await preview();expect(h.adapter.fitStyledParagraph).toHaveBeenCalledTimes(1);expect(input()).toHaveTextContent("one longer");expect(field("Area width (pt)")).toHaveValue(200);expect(h.adapter.previewStyledParagraph).toHaveBeenLastCalledWith("source",0,expect.objectContaining({bounds:original.bounds}));expect(screen.getByText(/Your edited text is preserved/)).toBeVisible();
});
it("preserves the draft and allows a retry when manual fitting crosses the crop",async()=>{
 const insideCrop={...fitted,width:190};
 const fit=vi.fn().mockResolvedValueOnce(fitted).mockResolvedValueOnce(insideCrop);
 const crop={x:0,y:0,width:220,height:500};
 const h=setup({fitStyledParagraph:fit},crop);
 await edit();
 click("Fit area to text");
 await waitFor(()=>expect(screen.getByRole("alert")).toHaveTextContent("The fitted area would extend outside the visible page."));
 expect(field("Area width (pt)")).toHaveValue(200);
 expect(input()).toHaveTextContent("one longer");
 expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeDisabled();
 expect(h.adapter.previewStyledParagraph).not.toHaveBeenCalled();
 click("Fit area to text");
 await waitFor(()=>expect(field("Area width (pt)")).toHaveValue(190));
 await preview();
 expect(h.adapter.previewStyledParagraph).toHaveBeenLastCalledWith("source",0,expect.objectContaining({bounds:insideCrop}));
 expect(fit).toHaveBeenCalledTimes(2);
 expect(fit).toHaveBeenNthCalledWith(1,"source",0,expect.objectContaining({bounds:original.bounds}),crop);
 expect(fit).toHaveBeenNthCalledWith(2,"source",0,expect.objectContaining({bounds:original.bounds}),crop);
});
it("uses the visible crop when fitting automatically before preview",async()=>{
 const crop={x:0,y:0,width:220,height:500};
 const insideCrop={...fitted,width:190};
 const fit=vi.fn().mockResolvedValue(insideCrop);
 const h=setup({fitStyledParagraph:fit},crop);
 await edit();await preview();
 expect(fit).toHaveBeenCalledWith("source",0,expect.objectContaining({bounds:original.bounds}),crop);
 expect(h.adapter.previewStyledParagraph).toHaveBeenCalledWith("source",0,expect.objectContaining({bounds:insideCrop}));
});
it("keeps a styled draft when numeric placement moves it outside the crop",async()=>{
 const h=setup({fitStyledParagraph:undefined},{x:15,y:15,width:230,height:200});
 await edit();await preview();
 fireEvent.change(field("Left (pt)"),{target:{value:"46"}});
 expect(screen.getByRole("alert")).toHaveTextContent("Keep the entire paragraph area inside the visible crop.");
 expect(screen.getByRole("button",{name:"Preview paragraph"})).toBeDisabled();
 expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeDisabled();
 expect(input()).toHaveTextContent("one longer");
 expect(h.adapter.previewStyledParagraph).toHaveBeenCalledOnce();
 fireEvent.change(field("Left (pt)"),{target:{value:"45"}});
 await preview();
 expect(h.adapter.previewStyledParagraph).toHaveBeenLastCalledWith("source",0,expect.objectContaining({bounds:{...original.bounds,x:45}}));
});
it.each(["fit and preview","keyboard fit and preview","fit only","native refusal"])("recovers an overlapping crop frame without losing the draft (%s)",async mode=>{
 const crop={x:15,y:15,width:230,height:200};
 const inside={...original.bounds,width:225};
 const fit=vi.fn().mockResolvedValue(inside);
 if(mode==="native refusal")fit.mockRejectedValueOnce(new Error("No room in the visible crop."));
 const h=setup({fitStyledParagraph:fit},crop);
 await edit();
 fireEvent.change(field("Area width (pt)"),{target:{value:"280"}});
 expect(screen.getByRole("alert")).toHaveTextContent("Keep the entire paragraph area inside the visible crop.");
 expect(screen.getByRole("button",{name:"Preview paragraph"})).toBeDisabled();
 const recovery=mode.endsWith("fit and preview")?"Fit and preview paragraph":"Fit area to text";
 expect(screen.getByRole("button",{name:recovery})).toBeEnabled();
 if(mode==="keyboard fit and preview")fireEvent.keyDown(input(),{key:"Enter",ctrlKey:true});
 else click(recovery);
 expect(fit.mock.calls).toEqual([["source",0,expect.objectContaining({bounds:inside,baselineAnchor:original.baselineAnchor}),crop]]);
 if(mode==="native refusal"){
  expect(await screen.findByText("No room in the visible crop.")).toBeVisible();
  expect(field("Area width (pt)")).toHaveValue(280);
  expect(input()).toHaveTextContent("one longer");
  expect(h.adapter.previewStyledParagraph).not.toHaveBeenCalled();
  expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeDisabled();
  return;
 }
 await waitFor(()=>expect(field("Area width (pt)")).toHaveValue(225));
 if(mode==="fit only"){
  expect(h.adapter.previewStyledParagraph).not.toHaveBeenCalled();
  await preview();
 }else await waitFor(()=>expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled());
 expect(h.adapter.previewStyledParagraph).toHaveBeenCalledWith("source",0,expect.objectContaining({bounds:inside,baselineAnchor:original.baselineAnchor}));
 click("Undo");
 expect(field("Area width (pt)")).toHaveValue(280);
 expect(input()).toHaveTextContent("one longer");
 expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeDisabled();
});
it("requires a visible portion of the frame before offering crop recovery",async()=>{
 const h=setup({}, {x:15,y:15,width:230,height:200});
 await edit();
 fireEvent.change(field("Area width (pt)"),{target:{value:"80"}});
 fireEvent.change(field("Left (pt)"),{target:{value:"260"}});
 expect(screen.getByRole("button",{name:"Fit area to text"})).toBeDisabled();
 expect(screen.queryByRole("button",{name:"Fit and preview paragraph"})).not.toBeInTheDocument();
 expect(screen.getByRole("button",{name:"Preview paragraph"})).toBeDisabled();
 expect(h.adapter.fitStyledParagraph).not.toHaveBeenCalled();
 expect(input()).toHaveTextContent("one longer");
});
it("restores the original area and baseline without discarding a formatted draft",async()=>{
 const h=setup({}, {x:15,y:15,width:230,height:200});
 await edit();
 select(4,10);
 fireEvent.change(field("Font size (pt)"),{target:{value:"18"}});
 fireEvent.change(field("Left (pt)"),{target:{value:"30"}});
 fireEvent.change(field("Area width (pt)"),{target:{value:"225"}});
 expect(screen.getByRole("alert")).toHaveTextContent("Keep the entire paragraph area inside the visible crop.");
 expect(screen.getByRole("button",{name:"Preview paragraph"})).toBeDisabled();
 click("Reset area");
 expect(field("Left (pt)")).toHaveValue(20);
 expect(field("Area width (pt)")).toHaveValue(200);
 expect(input()).toHaveTextContent("one longer");
 await preview();
 expect(h.adapter.fitStyledParagraph).not.toHaveBeenCalled();
 expect(h.adapter.previewStyledParagraph).toHaveBeenLastCalledWith("source",0,expect.objectContaining({
  bounds:original.bounds,baselineAnchor:original.baselineAnchor,
  styleChanges:expect.arrayContaining([expect.objectContaining({fontSize:18})]),
 }));
 click("Undo");
 expect(field("Left (pt)")).toHaveValue(30);
 expect(field("Area width (pt)")).toHaveValue(225);
 expect(input()).toHaveTextContent("one longer");
});
it("clears invalid frame fields without adding an undo step for unchanged geometry",async()=>{
 setup();
 await edit();
 fireEvent.change(field("Area width (pt)"),{target:{value:""}});
 fireEvent.change(field("Area height (pt)"),{target:{value:""}});
 expect(screen.getByRole("button",{name:"Preview paragraph"})).toBeDisabled();
 click("Reset area");
 expect(field("Area width (pt)")).toHaveValue(200);
 expect(field("Area height (pt)")).toHaveValue(100);
 expect(screen.getByRole("button",{name:"Preview paragraph"})).toBeEnabled();
 click("Undo");
 expect(input()).toHaveTextContent("one two");
});
it("cancels a pending fit when Reset area keeps the same frame",async()=>{
 let finish!:(bounds:AnnotationRect)=>void;
 const fit=vi.fn().mockImplementation(()=>new Promise(resolve=>finish=resolve));
 const h=setup({fitStyledParagraph:fit});
 await edit();
 click("Preview paragraph");
 expect(fit).toHaveBeenCalledOnce();
 click("Reset area");
 await act(async()=>finish(fitted));
 expect(h.adapter.previewStyledParagraph).not.toHaveBeenCalled();
 expect(field("Area width (pt)")).toHaveValue(200);
 expect(input()).toHaveTextContent("one longer");
});
it("discards a delayed fit after another edit and fits the newer draft on demand",async()=>{
 let finish!:(b:AnnotationRect)=>void;const fit=vi.fn().mockResolvedValue(fitted).mockImplementationOnce(()=>new Promise(resolve=>finish=resolve));const h=setup({fitStyledParagraph:fit});await edit();click("Preview paragraph");expect(fit).toHaveBeenCalledTimes(1);select(4,10);type("new");await act(async()=>finish(fitted));expect(h.adapter.previewStyledParagraph).not.toHaveBeenCalled();expect(input()).toHaveTextContent("one new");expect(field("Area width (pt)")).toHaveValue(200);await preview();expect(fit).toHaveBeenCalledTimes(2);expect(h.adapter.previewStyledParagraph).toHaveBeenLastCalledWith("source",0,expect.objectContaining({runs:[{text:"one ",styleId:0},{text:"new",styleId:1}]}));
});
it("preserves current caret selection while adopting a delayed fit",async()=>{
 let finish!:(b:AnnotationRect)=>void;setup({fitStyledParagraph:vi.fn().mockImplementation(()=>new Promise(resolve=>finish=resolve))});await edit();click("Preview paragraph");select(0,3);await act(async()=>finish(fitted));await waitFor(()=>expect(field("Area width (pt)")).toHaveValue(240));type("new");expect(input()).toHaveTextContent("new longer");
});
it("ignores a fit from a previous source owner",async()=>{
 let finish!:(b:AnnotationRect)=>void;const h=setup({fitStyledParagraph:vi.fn().mockImplementation(()=>new Promise(resolve=>finish=resolve))});await edit();click("Preview paragraph");expect(h.adapter.fitStyledParagraph).toHaveBeenCalledTimes(1);h.rerender(<StyledParagraphDialog {...h.props} sourceId="other"/>);await ready();await act(async()=>finish(fitted));expect(input()).toHaveTextContent("one two");expect(field("Area width (pt)")).toHaveValue(200);expect(h.adapter.previewStyledParagraph).not.toHaveBeenCalled();
});
it("holds substitute fonts through a pending fit after unmount",async()=>{
 let finish!:(b:AnnotationRect)=>void;const h=setup({fitStyledParagraph:vi.fn().mockImplementation(()=>new Promise(resolve=>finish=resolve))});await ready();select(4,7);click("Choose substitute font…");click("Choose test font");click("Preview paragraph");expect(h.adapter.fitStyledParagraph).toHaveBeenCalledTimes(1);h.unmount();await flushFontReleases();expect(fontApi.release).not.toHaveBeenCalled();await act(async()=>finish(fitted));await flushFontReleases();expect(fontApi.release).toHaveBeenCalledTimes(1);expect(h.adapter.previewStyledParagraph).not.toHaveBeenCalled();
});
it("owns the fitted rectangle before awaiting the PDF candidate",async()=>{
 const owned={...fitted};let finish!:(d:DocumentInfo)=>void;const h=setup({fitStyledParagraph:vi.fn().mockResolvedValue(owned),previewStyledParagraph:vi.fn().mockImplementation(()=>new Promise(resolve=>finish=resolve))});await edit();click("Preview paragraph");await waitFor(()=>expect(h.adapter.previewStyledParagraph).toHaveBeenCalled());owned.width=999;await act(async()=>finish(doc));expect(field("Area width (pt)")).toHaveValue(240);expect(h.adapter.previewStyledParagraph).toHaveBeenLastCalledWith("source",0,expect.objectContaining({bounds:fitted}));
});
it("retains existing preview support when fitting is unavailable",async()=>{
 const h=setup({fitStyledParagraph:undefined});await edit();expect(screen.queryByRole("checkbox",{name:"Automatically fit edited text"})).toBeNull();await preview();expect(h.adapter.previewStyledParagraph).toHaveBeenCalledWith("source",0,expect.objectContaining({bounds:original.bounds}));
});

it.each(["typed","transferred"] as const)("keeps Apply disabled until the fitted canvas candidate raster is ready for %s text",async entry=>{
 let view!:CanvasParagraphView,finish!:(url:string)=>void;
 const canvas={pageId:"p",sessionKey:"s",zoom:100,onLocate:vi.fn(),onModalChange:vi.fn(),renderCanvas:(next:CanvasParagraphView)=>{view=next;return <div data-testid="canvas"/>;}};
 const beforeFit=editStyledEditor(createStyledEditor(original),{type:"replace",start:4,end:7,text:"longer"});
 const initialDraft:PreparedParagraphDraft|undefined=entry==="transferred"
  ?{kind:"styled",editor:applyAutomaticParagraphFit(beforeFit,fitted),beforeFit,font:null}
  :undefined;
 const h=setup({renderPage:vi.fn().mockImplementation(id=>id==="source"?Promise.resolve("data:image/png;base64,AA"):new Promise(resolve=>finish=resolve))},undefined,canvas,initialDraft);
 if(entry==="typed"){await edit();click("Preview paragraph");}
 await waitFor(()=>expect(h.adapter.renderPage).toHaveBeenCalledWith("candidate",0,600));
 expect(view.bounds).toEqual(original.bounds);
 expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeDisabled();
 await act(async()=>finish("data:image/png;base64,AA"));
 expect(view.bounds).toEqual(original.bounds);
 expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeDisabled();
 act(()=>view.editedRaster!.onImageLoad());
 await waitFor(()=>expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled());
 expect(view.bounds).toEqual(fitted);
 expect(h.adapter.fitStyledParagraph).toHaveBeenCalledTimes(entry==="typed"?1:0);
});
it("discards an automatic fit when the paragraph is reset",async()=>{
 let finish!:(b:AnnotationRect)=>void;const h=setup({fitStyledParagraph:vi.fn().mockImplementation(()=>new Promise(resolve=>finish=resolve))});await edit();click("Preview paragraph");expect(h.adapter.fitStyledParagraph).toHaveBeenCalledOnce();click("Reset paragraph");await act(async()=>finish(fitted));expect(input()).toHaveTextContent("one two");expect(field("Area width (pt)")).toHaveValue(200);expect(h.adapter.previewStyledParagraph).not.toHaveBeenCalled();
});
it.each(["typed","transferred"] as const)("rechecks %s text in the fixed frame when automatic fitting is turned off during image load",async entry=>{
 let view!:CanvasParagraphView;
 const canvas={pageId:"p",sessionKey:"s",zoom:100,onLocate:vi.fn(),onModalChange:vi.fn(),renderCanvas:(next:CanvasParagraphView)=>{view=next;return null;}};
 const beforeFit=editStyledEditor(createStyledEditor(original),{type:"replace",start:4,end:7,text:"longer"});
 const initialDraft:PreparedParagraphDraft|undefined=entry==="transferred"
  ?{kind:"styled",editor:applyAutomaticParagraphFit(beforeFit,fitted),beforeFit,font:null}
  :undefined;
 const previewStyledParagraph=vi.fn().mockResolvedValueOnce(doc).mockResolvedValue({...doc,id:"fixed-candidate"});
 const h=setup({previewStyledParagraph},undefined,canvas,initialDraft);
 if(entry==="typed"){await edit();click("Preview paragraph");}
 await waitFor(()=>expect(view.editedRaster).toBeDefined());
 const previousRaster=view.editedRaster!;
 const apply=screen.getByRole("button",{name:"Apply paragraph"});
 fireEvent.click(screen.getByRole("checkbox",{name:"Automatically fit edited text"}));
 act(()=>previousRaster.onImageLoad());
 expect(view.bounds).toEqual(original.bounds);
 expect(apply).toBeDisabled();
 await waitFor(()=>expect(h.adapter.closeDocument).toHaveBeenCalledWith(doc.id));
 await waitFor(()=>expect(previewStyledParagraph).toHaveBeenLastCalledWith("source",0,expect.objectContaining({bounds:original.bounds})));
 await waitFor(()=>expect(view.editedRaster).toBeDefined());
 act(()=>view.editedRaster!.onImageLoad());
 await waitFor(()=>expect(apply).toBeEnabled());
 expect(view.bounds).toEqual(original.bounds);
 expect(input()).toHaveTextContent("one longer");
 expect(h.adapter.fitStyledParagraph).toHaveBeenCalledTimes(entry==="typed"?1:0);
});
it("keeps an explicit Fit and Preview when automatic fitting is enabled during image load",async()=>{
 let view!:CanvasParagraphView;
 const canvas={pageId:"p",sessionKey:"s",zoom:100,onLocate:vi.fn(),onModalChange:vi.fn(),renderCanvas:(next:CanvasParagraphView)=>{view=next;return null;}};
 const previewStyledParagraph=vi.fn()
  .mockRejectedValueOnce(new Error("The text does not fit in the paragraph area."))
  .mockResolvedValue(doc);
 const h=setup({previewStyledParagraph},undefined,canvas);
 await edit();
 const automatic=screen.getByRole("checkbox",{name:"Automatically fit edited text"});
 fireEvent.click(automatic);
 click("Preview paragraph");
 fireEvent.click(await screen.findByRole("button",{name:"Fit and preview paragraph"}));
 await waitFor(()=>expect(view.editedRaster).toBeDefined());
 fireEvent.click(automatic);
 expect(automatic).toBeChecked();
 act(()=>view.editedRaster!.onImageLoad());
 await waitFor(()=>expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled());
 expect(view.bounds).toEqual(fitted);
 expect(previewStyledParagraph).toHaveBeenCalledTimes(2);
 expect(h.adapter.fitStyledParagraph).toHaveBeenCalledOnce();
});
it("preserves the draft and reports native preview refusal after fitting also fails",async()=>{
 setup({fitStyledParagraph:vi.fn().mockRejectedValue(new Error("No safe area.")),previewStyledParagraph:vi.fn().mockRejectedValue(new Error("Text does not fit the checked area."))});await edit();click("Preview paragraph");await waitFor(()=>expect(screen.getByRole("alert")).toHaveTextContent("Text does not fit the checked area."));expect(input()).toHaveTextContent("one longer");expect(field("Area width (pt)")).toHaveValue(200);expect(screen.getByText(/Your edited text is preserved/)).toBeVisible();expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeDisabled();
});

it("keeps composition entered while an automatic fit reply is pending",async()=>{
 let finish!:(b:AnnotationRect)=>void;const h=setup({fitStyledParagraph:vi.fn().mockImplementation(()=>new Promise(resolve=>finish=resolve))});await edit();click("Preview paragraph");expect(h.adapter.fitStyledParagraph).toHaveBeenCalledOnce();select(10);const root=input();
 act(()=>{fireEvent.compositionStart(root);root.textContent="one longeré";root.dispatchEvent(new InputEvent("input",{bubbles:true,inputType:"insertCompositionText",data:"é",isComposing:true}));});
 await act(async()=>finish(fitted));fireEvent.compositionEnd(root,{data:"é"});expect(input()).toHaveTextContent("one longeré");expect(h.adapter.previewStyledParagraph).not.toHaveBeenCalled();expect(field("Area width (pt)")).toHaveValue(200);
});
it("keeps a noncancelable browser edit pending across automatic fit settlement",async()=>{
 let finish!:(b:AnnotationRect)=>void;const h=setup({fitStyledParagraph:vi.fn().mockImplementation(()=>new Promise(resolve=>finish=resolve))});await edit();click("Preview paragraph");expect(h.adapter.fitStyledParagraph).toHaveBeenCalledOnce();select(10);const root=input();
 act(()=>{root.dispatchEvent(new InputEvent("beforeinput",{bubbles:true,cancelable:false,inputType:"insertText",data:"!"}));root.textContent="one longer!";const range=document.createRange();range.selectNodeContents(root);range.collapse(true);getSelection()!.removeAllRanges();getSelection()!.addRange(range);document.dispatchEvent(new Event("selectionchange"));});await act(async()=>finish(fitted));act(()=>root.dispatchEvent(new InputEvent("input",{bubbles:true,inputType:"insertText",data:"!"})));
 expect(input()).toHaveTextContent("one longer!");expect(h.adapter.previewStyledParagraph).not.toHaveBeenCalled();expect(field("Area width (pt)")).toHaveValue(200);
});
it("keeps fitted geometry when Undo removes only future-typing formatting",async()=>{
 setup();await edit();select(10);fireEvent.change(field("Font size (pt)"),{target:{value:"24"}});await preview();click("Undo");expect(input()).toHaveTextContent("one longer");expect(field("Font size (pt)")).toHaveValue(20);expect(field("Area width (pt)")).toHaveValue(240);await preview();
 click("Undo");expect(input()).toHaveTextContent("one two");expect(field("Area width (pt)")).toHaveValue(200);click("Redo");expect(input()).toHaveTextContent("one longer");expect(field("Area width (pt)")).toHaveValue(240);click("Redo");expect(field("Font size (pt)")).toHaveValue(24);expect(field("Area width (pt)")).toHaveValue(240);
});
it("binds fitted geometry to the text edit across caret formatting during the native wait",async()=>{
 let finish!:(b:AnnotationRect)=>void;setup({fitStyledParagraph:vi.fn().mockImplementation(()=>new Promise(resolve=>finish=resolve))});await edit();click("Preview paragraph");select(10);fireEvent.change(field("Font size (pt)"),{target:{value:"24"}});await act(async()=>finish(fitted));await waitFor(()=>expect(field("Area width (pt)")).toHaveValue(240));click("Undo");expect(input()).toHaveTextContent("one longer");expect(field("Area width (pt)")).toHaveValue(240);click("Undo");expect(input()).toHaveTextContent("one two");expect(field("Area width (pt)")).toHaveValue(200);
});
it.each(["button","keyboard"])("cancels a fitted raster after request-equivalent Undo from the %s",async method=>{
 let view!:CanvasParagraphView;
 const canvas={pageId:"p",sessionKey:"s",zoom:100,onLocate:vi.fn(),onModalChange:vi.fn(),renderCanvas:(next:CanvasParagraphView)=>{view=next;return null;}};
 const h=setup({},undefined,canvas);
 await edit();
 select(10);
 fireEvent.change(field("Font size (pt)"),{target:{value:"24"}});
 click("Preview paragraph");
 await waitFor(()=>expect(view.editedRaster).toBeDefined());
 const lateRaster=view.editedRaster!;
 if(method==="button")click("Undo");
 else fireEvent.keyDown(input(),{key:"z",ctrlKey:true});
 expect(input()).toHaveTextContent("one longer");
 expect(field("Font size (pt)")).toHaveValue(20);
 act(()=>lateRaster.onImageLoad());
 expect(view.bounds).toEqual(original.bounds);
 expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeDisabled();
 await waitFor(()=>expect(h.adapter.closeDocument).toHaveBeenCalledWith(doc.id));
});
it("cancels a pending fit for request-equivalent history navigation",async()=>{
 let finish!:(b:AnnotationRect)=>void;const h=setup({fitStyledParagraph:vi.fn().mockImplementation(()=>new Promise(resolve=>finish=resolve))});await edit();select(10);fireEvent.change(field("Font size (pt)"),{target:{value:"24"}});click("Preview paragraph");expect(h.adapter.fitStyledParagraph).toHaveBeenCalledOnce();click("Undo");await act(async()=>finish(fitted));expect(input()).toHaveTextContent("one longer");expect(field("Area width (pt)")).toHaveValue(200);expect(h.adapter.previewStyledParagraph).not.toHaveBeenCalled();click("Redo");expect(field("Area width (pt)")).toHaveValue(200);
});

it.each(["dialog","canvas"])("keeps the checked %s preview after composition is canceled",async mode=>{
 let view!:CanvasParagraphView;
 const canvas=mode==="canvas"?{pageId:"p",sessionKey:"s",zoom:100,onLocate:vi.fn(),onModalChange:vi.fn(),
  renderCanvas:(next:CanvasParagraphView)=>{view=next;return null;}}:undefined;
 const h=setup({},undefined,canvas);
 await edit();
 click("Preview paragraph");
 if(canvas){
  await waitFor(()=>expect(view.editedRaster).toBeDefined());
  act(()=>view.editedRaster!.onImageLoad());
 }
 const apply=screen.getByRole("button",{name:"Apply paragraph"});
 await waitFor(()=>expect(apply).toBeEnabled());
 const checkedWidth=field("Area width (pt)");
 expect(checkedWidth).toHaveValue(240);
 select(10);
 const root=input();
 const editedRaster=view?.editedRaster?.url;
 act(()=>{
  fireEvent.compositionStart(root);
  root.textContent="one longer仮";
  root.dispatchEvent(new InputEvent("input",{bubbles:true,inputType:"insertCompositionText",data:"仮",isComposing:true}));
 });
 expect(apply).toBeDisabled();
 expect(screen.getByRole("button",{name:"Preview paragraph"})).toBeDisabled();
 expect(h.adapter.closeDocument).not.toHaveBeenCalledWith(doc.id);
 if(canvas)expect(view.editedRaster?.url).toBe(editedRaster);
 fireEvent.compositionEnd(root,{data:""});
 expect(input()).toHaveTextContent("one longer");
 expect(checkedWidth).toHaveValue(240);
 expect(apply).toBeEnabled();
 expect(h.adapter.fitStyledParagraph).toHaveBeenCalledOnce();
 expect(h.adapter.previewStyledParagraph).toHaveBeenCalledOnce();
 fireEvent.compositionStart(root);
 fireEvent.compositionEnd(root,{data:"確"});
 expect(input()).toHaveTextContent("one longer確");
 expect(apply).toBeDisabled();
 await waitFor(()=>expect(h.adapter.closeDocument).toHaveBeenCalledWith(doc.id));
});
it("keeps intentional reset and late composition separate from the new draft",async()=>{
 let finish!:(b:AnnotationRect)=>void;const h=setup({fitStyledParagraph:vi.fn().mockImplementation(()=>new Promise(resolve=>finish=resolve))});await edit();click("Preview paragraph");select(10);const root=input();act(()=>{fireEvent.compositionStart(root);root.textContent="one longeré";});click("Reset paragraph");await act(async()=>finish(fitted));fireEvent.compositionEnd(root,{data:"é"});expect(input()).toHaveTextContent("one two");expect(field("Area width (pt)")).toHaveValue(200);await preview();expect(h.adapter.fitStyledParagraph).toHaveBeenCalledTimes(1);
});
