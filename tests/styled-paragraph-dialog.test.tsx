import {act,cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,beforeEach,expect,it,vi} from "vitest";
import {StyledParagraphDialog} from "../src/components/StyledParagraphDialog";
import {fontApi,flushFontReleases,type FontInfo} from "../src/editor/custom-fonts";
import type {FolioAdapter} from "../src/editor/adapter";
import type {ParagraphDraftContent} from "../src/editor/paragraph-recovery";
import type {ParagraphCanvasPresentation} from "../src/editor/paragraph-canvas";
import type {DocumentInfo,EditableTextRun,StyledParagraphSelection} from "../src/editor/types";
import {styledEditorFixture} from "./fixtures/styled-editor-data";
import {flushSync} from "react-dom";
const font=vi.hoisted(()=>({id:"a".repeat(64),name:"Test Serif",weight:400,italic:false,coverage:[[32,255]]}));
const symbolFont=vi.hoisted(()=>({id:"e".repeat(64),name:"Symbol Serif",weight:400,italic:false,coverage:[[32,255],[937,937],[0x1F642,0x1F642]]}));
vi.mock("../src/components/FontPicker",()=>({FontPicker:({text,currentFontId,sourceFontName,previewSourceMatch,onChoose,onClose}:{text:string;currentFontId?:string;sourceFontName?:string;previewSourceMatch?:boolean;onChoose:(f:FontInfo)=>void;onClose:()=>void})=><div><p data-testid="font-sample" data-current-font={currentFontId} data-source-font={sourceFontName} data-preview-source={String(!!previewSourceMatch)}>{text}</p><button onClick={()=>onChoose(font as FontInfo)}>Choose test font</button><button onClick={()=>onChoose(symbolFont as FontInfo)}>Choose symbol font</button><button onClick={onClose}>Cancel font picker</button></div>}));
beforeEach(()=>{vi.spyOn(fontApi,"release").mockResolvedValue(undefined);vi.stubGlobal("URL",class extends URL {static revokeObjectURL=vi.fn();});});
afterEach(async()=>{cleanup();await flushFontReleases();vi.restoreAllMocks();vi.unstubAllGlobals();});
const selection=styledEditorFixture();
const anchor:EditableTextRun={objectIndex:0,text:"one ",fontName:"Courier",fontSize:12,bounds:{x:20,y:30,width:30,height:12},supported:true};
const candidate:DocumentInfo={id:"preview",name:"page.pdf",pages:[{width:400,height:500}]};
function setup(overrides:Partial<FolioAdapter>={},canvas?:ParagraphCanvasPresentation,onRecoveryDraft?:(draft:ParagraphDraftContent|null)=>void){
 const adapter:FolioAdapter={kind:"native",openPdf:vi.fn(),exportPdf:vi.fn(),engineStatus:vi.fn(),closeDocument:vi.fn().mockResolvedValue(undefined),listTextRuns:vi.fn().mockResolvedValue({runs:[anchor,{...anchor,objectIndex:1,text:"two"},{...anchor,objectIndex:2,text:"other"}]}),suggestStyledParagraph:vi.fn().mockResolvedValue(selection),inspectStyledParagraph:vi.fn().mockResolvedValue(selection),previewStyledParagraph:vi.fn().mockResolvedValue(candidate),renderPage:vi.fn().mockImplementation(id=>Promise.resolve(id==="source"?"data:image/png;base64,AA":"blob:"+id)),...overrides};
 const props={adapter,sourceId:"source",pageIndex:0,pageWidth:400,pageHeight:500,anchor,onApply:vi.fn().mockReturnValue(true),onCancel:vi.fn(),canvas,onRecoveryDraft};
 return {...render(<StyledParagraphDialog {...props}/>),adapter,props};
}
const click=(name:string)=>fireEvent.click(screen.getByRole("button",{name}));
async function ready(){return screen.findByRole("textbox",{name:"Paragraph text"});}
it("rebases a retained edit onto the checked palette and requires a fresh preview",async()=>{
 const checked={...selection,objectIndices:[1,2],text:"two other",runs:[{text:"two ",styleId:0},{text:"other",styleId:1}],styles:[
  {...selection.styles[1],styleId:0},{...selection.styles[0],styleId:1,objectIndices:[2]},
 ]};
 const map=vi.fn<NonNullable<FolioAdapter["mapParagraphDraft"]>>().mockImplementation(async(sourceId,pageIndex,objectIndices,paragraphText,anchorIndex,sourceText)=>{
  const paragraphStart=objectIndices[0]===1?0:4;
  return {sourceId,pageIndex,objectIndices,paragraphText,anchorIndex,sourceText,sourceStart:0,sourceEnd:3,paragraphStart,paragraphEnd:paragraphStart+3};
 });
 const h=setup({inspectStyledParagraph:vi.fn().mockResolvedValue(checked),mapParagraphDraft:map});
 await ready();select(5,5);type("X");await preview();
 click("Adjust selection");fireEvent.click(screen.getByRole("checkbox",{name:"one"}));fireEvent.click(screen.getByRole("checkbox",{name:"other"}));click("Check selection");
 expect(await ready()).toHaveTextContent("tXwo other");
 expect(map.mock.calls).toEqual([["source",0,[0,1],"one two",1,"two","styled"],["source",0,[1,2],"two other",1,"two","styled"]]);
 expect(h.adapter.closeDocument).toHaveBeenCalledWith("preview");
 expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeDisabled();
 click("Undo");expect(await ready()).toHaveTextContent("two other");click("Redo");
 await preview();
 expect(h.adapter.previewStyledParagraph).toHaveBeenLastCalledWith("source",0,expect.objectContaining({
  objectIndices:[1,2],expectedText:"two other",runs:[{text:"tXwo ",styleId:0},{text:"other",styleId:1}],
 }));
});
it("keeps an edited piece that was removed recoverable until starting a new draft",async()=>{
 const checked={...selection,objectIndices:[0],text:"one",runs:[{text:"one",styleId:0}],styles:[selection.styles[0]]};
 const map=vi.fn<NonNullable<FolioAdapter["mapParagraphDraft"]>>().mockImplementation(async(sourceId,pageIndex,objectIndices,paragraphText,anchorIndex,sourceText)=>
  ({sourceId,pageIndex,objectIndices,paragraphText,anchorIndex,sourceText,sourceStart:0,sourceEnd:3,paragraphStart:0,paragraphEnd:3}));
 const h=setup({inspectStyledParagraph:vi.fn().mockResolvedValue(checked),mapParagraphDraft:map});
 await ready();select(5,5);type("X");await preview();
 const adjust=async()=>{
  click("Adjust selection");
  await waitFor(()=>expect(screen.getByRole("group",{name:/Paragraph pieces/})).toHaveFocus());
  fireEvent.click(screen.getByRole("checkbox",{name:"two"}));
  const check=screen.getByRole("button",{name:"Check selection"});
  check.focus();
  fireEvent.click(check);
 };
 await adjust();
 const explanation=await screen.findByRole("alert");
 expect(explanation).toHaveTextContent("Starting a new draft for the checked pieces discards your edits.");
 const keep=screen.getByRole("button",{name:"Cancel adjustment"});
 const discard=screen.getByRole("button",{name:"Start new draft"});
 expect(explanation.closest("footer")).toContainElement(keep);
 expect(explanation.closest("footer")).toContainElement(discard);
 expect(discard).toHaveAccessibleDescription(explanation.textContent);
 expect(keep).toHaveFocus();
 expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeDisabled();
 fireEvent.keyDown(keep,{key:"Enter",ctrlKey:true,shiftKey:true});
 expect(h.props.onApply).not.toHaveBeenCalled();
 expect(h.adapter.closeDocument).not.toHaveBeenCalled();
 fireEvent.keyDown(keep,{key:"Escape"});
 const restored=await ready();
 expect(restored).toHaveTextContent("one tXwo");
 await waitFor(()=>expect(restored).toHaveFocus());
 expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled();
 await adjust();await screen.findByRole("button",{name:"Start new draft"});
 fireEvent.click(screen.getByRole("checkbox",{name:"other"}));
 expect(screen.queryByRole("button",{name:"Start new draft"})).toBeNull();
 fireEvent.click(screen.getByRole("checkbox",{name:"other"}));click("Check selection");
 const close=screen.getByRole("button",{name:"Cancel"});
 close.focus();
 const startFresh=await screen.findByRole("button",{name:"Start new draft"});
 expect(close).toHaveFocus();
 fireEvent.click(startFresh);
 const fresh=await ready();
 expect(fresh).toHaveTextContent(/^one$/);
 await waitFor(()=>expect(fresh).toHaveFocus());
 expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeDisabled();
 expect(h.adapter.closeDocument).toHaveBeenCalledWith("preview");
});
it.each([false,true])("captures the last checked draft during an unresolved selection adjustment (mixed: %s)",async mixed=>{
 const singleStyle={...selection,runs:[{text:selection.text,styleId:0}],styles:[{...selection.styles[0],objectIndices:[0,1]}]};
 const narrower={...singleStyle,text:"one",objectIndices:[0],runs:[{text:"one",styleId:0}],styles:[{...singleStyle.styles[0],objectIndices:[0]}]};
 const record=vi.fn<(draft:ParagraphDraftContent|null)=>void>();
 setup({suggestStyledParagraph:vi.fn().mockResolvedValue(mixed?selection:singleStyle),inspectStyledParagraph:vi.fn().mockResolvedValue(narrower)},undefined,record);
 await ready();select(5,5);type("X");
 expect(record).toHaveBeenLastCalledWith(expect.objectContaining({objectIndices:[0,1],text:"one tXwo"}));
 const lastChecked=record.mock.lastCall?.[0];
 expect(lastChecked?.mixedRuns).toEqual(mixed?[{text:"one ",styleId:0},{text:"tXwo",styleId:1}]:undefined);
 click("Adjust selection");
 fireEvent.click(screen.getByRole("checkbox",{name:"two"}));click("Check selection");
 await screen.findByRole("button",{name:"Start new draft"});
 expect(record).toHaveBeenLastCalledWith(lastChecked);
 click("Start new draft");
 await ready();
 expect(record).toHaveBeenLastCalledWith(null);
});

it("does not guess which repeated piece owns a text insertion",async()=>{
 const repeated={...selection,text:"aaaa",runs:[{text:"aa",styleId:0},{text:"aa",styleId:1}]};
 const checked={...selection,objectIndices:[0],text:"aa",runs:[{text:"aa",styleId:0}],styles:[selection.styles[0]]};
 const map=vi.fn<NonNullable<FolioAdapter["mapParagraphDraft"]>>().mockImplementation(async(sourceId,pageIndex,objectIndices,paragraphText,anchorIndex,sourceText)=>
  ({sourceId,pageIndex,objectIndices,paragraphText,anchorIndex,sourceText,sourceStart:0,sourceEnd:2,paragraphStart:0,paragraphEnd:2}));
 const h=setup({
  listTextRuns:vi.fn().mockResolvedValue({runs:[{...anchor,text:"aa"},{...anchor,objectIndex:1,text:"aa"}]}),
  suggestStyledParagraph:vi.fn().mockResolvedValue(repeated),inspectStyledParagraph:vi.fn().mockResolvedValue(checked),mapParagraphDraft:map,
 });
 await ready();select(1,1);type("a");
 click("Adjust selection");fireEvent.click(screen.getAllByRole("checkbox",{name:"aa"})[1]);click("Check selection");
 expect(await screen.findByRole("alert")).toHaveTextContent("The draft could not be carried");
 expect(h.adapter.previewStyledParagraph).not.toHaveBeenCalled();
 click("Cancel adjustment");expect(await ready()).toHaveTextContent(/^aaaaa$/);
});
it("ignores a late draft mapping after the adjustment is canceled",async()=>{
 const checked={...selection,objectIndices:[1],text:"two",runs:[{text:"two",styleId:0}],styles:[{...selection.styles[1],styleId:0}]};
 const map=vi.fn<NonNullable<FolioAdapter["mapParagraphDraft"]>>();
 let finish!: (mapping:Awaited<ReturnType<typeof map>>)=>void;
 map.mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;}));
 const h=setup({inspectStyledParagraph:vi.fn().mockResolvedValue(checked),mapParagraphDraft:map});
 await ready();select(5,5);type("X");await preview();
 click("Adjust selection");fireEvent.click(screen.getByRole("checkbox",{name:"one"}));click("Check selection");
 await waitFor(()=>expect(map).toHaveBeenCalledTimes(1));
 click("Cancel adjustment");expect(await ready()).toHaveTextContent("one tXwo");
 await act(async()=>finish({sourceId:"source",pageIndex:0,objectIndices:[0,1],anchorIndex:1,paragraphText:"one two",sourceText:"two",sourceStart:0,sourceEnd:3,paragraphStart:4,paragraphEnd:7}));
 expect(map).toHaveBeenCalledTimes(1);
 expect(h.adapter.closeDocument).not.toHaveBeenCalled();
 expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled();
});
it("retries a failed paragraph suggestion in the current editor",async()=>{
 const suggest=vi.fn().mockRejectedValueOnce(new Error("Suggestion interrupted")).mockResolvedValue(selection);
 const h=setup({suggestStyledParagraph:suggest});
 expect(await screen.findByRole("alert")).toHaveTextContent("Suggestion interrupted");
 expect(screen.getByRole("checkbox",{name:"other"})).toBeVisible();
 click("Retry paragraph suggestion");
 expect(await ready()).toHaveTextContent("one two");
 await waitFor(()=>expect(screen.getByRole("textbox",{name:"Paragraph text"})).toHaveFocus());
 expect(suggest.mock.calls).toEqual([["source",0,anchor.objectIndex,anchor.text],["source",0,anchor.objectIndex,anchor.text]]);
 expect(h.adapter.listTextRuns).toHaveBeenCalledTimes(1);
 expect(screen.queryByRole("alert")).toBeNull();
});
it("recovers the piece list without restarting or replacing an edited paragraph",async()=>{
 const list=vi.fn().mockRejectedValueOnce(new Error("Page text interrupted")).mockResolvedValue({runs:[anchor,{...anchor,objectIndex:1,text:"two"},{...anchor,objectIndex:2,text:"other"}]});
 const h=setup({listTextRuns:list});
 await ready();select(4,7);type("three");await preview();
 click("Adjust selection");
 expect(screen.getByRole("alert")).toHaveTextContent("Page text interrupted");
 click("Retry finding paragraph pieces");
 expect(await screen.findByRole("checkbox",{name:"other"})).toBeEnabled();
 click("Cancel adjustment");
 expect(await ready()).toHaveTextContent("one three");
 expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled();
 expect(h.adapter.suggestStyledParagraph).toHaveBeenCalledTimes(1);
 expect(h.adapter.closeDocument).not.toHaveBeenCalled();
});
it("keeps the current paragraph and its Find and Replace inputs while browsing fonts",async()=>{
 setup();
 const draft=await ready();
 click("Find and replace…");
 const find=screen.getByRole("textbox",{name:"Find in paragraph"});
 const replacement=screen.getByRole("textbox",{name:"Replace with in paragraph"});
 fireEvent.change(find,{target:{value:"two"}});
 fireEvent.change(replacement,{target:{value:"three"}});
 click("Choose substitute font…");
 expect(draft.isConnected).toBe(true);
 expect(screen.getByTestId("font-sample")).toHaveAttribute("data-preview-source","false");
 click("Cancel font picker");
 expect(await ready()).toBe(draft);
 expect(screen.getByRole("textbox",{name:"Find in paragraph"})).toBe(find);
 expect(replacement).toHaveValue("three");
 expect(find).toHaveValue("two");
 await waitFor(()=>expect(draft).toHaveFocus());
});
it("suspends paragraph Find shortcuts during adjustment and restores its fields on cancel",async()=>{
 setup();const draft=await ready();
 click("Find and replace…");
 const find=screen.getByRole("textbox",{name:"Find in paragraph"});
 const replacement=screen.getByRole("textbox",{name:"Replace with in paragraph"});
 fireEvent.change(find,{target:{value:"two"}});
 fireEvent.change(replacement,{target:{value:"three"}});
 click("Adjust selection");
 expect(draft.isConnected).toBe(true);
 expect(screen.queryByRole("textbox",{name:"Find in paragraph"})).toBeNull();
 const piece=screen.getByRole("checkbox",{name:"other"});
 expect(fireEvent.keyDown(piece,{key:"f",ctrlKey:true})).toBe(true);
 click("Cancel adjustment");
 expect(await ready()).toBe(draft);
 expect(screen.getByRole("textbox",{name:"Find in paragraph"})).toBe(find);
 expect(find).toHaveValue("two");expect(replacement).toHaveValue("three");
 await waitFor(()=>expect(draft).toHaveFocus());
});
it("keeps a PDF candidate for Find navigation and invalidates it for one undoable Replace all",async()=>{
 const h=setup();await ready();await preview();click("Find and replace…");fireEvent.change(screen.getByRole("textbox",{name:"Find in paragraph"}),{target:{value:"two"}});click("Next match");
 expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled();expect(h.adapter.closeDocument).not.toHaveBeenCalled();expect(screen.getByRole("button",{name:"Undo"})).toBeDisabled();
 fireEvent.change(screen.getByRole("textbox",{name:"Replace with in paragraph"}),{target:{value:"new"}});click("Replace all");expect(await ready()).toHaveTextContent("one new");expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeDisabled();expect(h.adapter.closeDocument).toHaveBeenCalledWith("preview");
 click("Undo");expect(await ready()).toHaveTextContent("one two");expect(screen.getByRole("button",{name:"Undo"})).toBeDisabled();click("Redo");await preview();expect(h.adapter.previewStyledParagraph).toHaveBeenLastCalledWith("source",0,expect.objectContaining({expectedText:"one two",runs:[{text:"one ",styleId:0},{text:"new",styleId:1}]}));
});
it("preserves match case and mixed styles in one paragraph Replace all",async()=>{
 const original={...selection,text:"draft Draft DRAFT dRaFt",runs:[
  {text:"draft Draft ",styleId:0},{text:"DRAFT dRaFt",styleId:1},
 ]};
 const h=setup({suggestStyledParagraph:vi.fn().mockResolvedValue(original)});
 await ready();click("Find and replace…");
 fireEvent.change(screen.getByRole("textbox",{name:"Find in paragraph"}),{target:{value:"draft"}});
 fireEvent.change(screen.getByRole("textbox",{name:"Replace with in paragraph"}),{target:{value:"brief note"}});
 const preserve=screen.getByRole("checkbox",{name:"Preserve case"});
 fireEvent.click(preserve);
 const matchCase=screen.getByRole("checkbox",{name:"Match case"});
 fireEvent.click(matchCase);expect(preserve).toBeDisabled();
 fireEvent.click(matchCase);expect(preserve).toBeChecked();
 click("Replace all");
 expect(await ready()).toHaveTextContent("brief note Brief note BRIEF NOTE brief note");
 await preview();
 expect(h.adapter.previewStyledParagraph).toHaveBeenLastCalledWith("source",0,expect.objectContaining({
  expectedText:original.text,runs:[{text:"brief note Brief note ",styleId:0},{text:"BRIEF NOTE brief note",styleId:1}],
 }));
 click("Undo");
 expect(await ready()).toHaveTextContent(original.text);
 expect(screen.getByRole("button",{name:"Undo"})).toBeDisabled();
});
it("matches whole words inside domain names and keeps longer words unchanged",async()=>{
 const text="example.com example.company com";
 const original={...selection,text,runs:[{text,styleId:0}]};
 const h=setup({suggestStyledParagraph:vi.fn().mockResolvedValue(original)});
 const draft=await ready();
 click("Find and replace…");
 fireEvent.change(screen.getByRole("textbox",{name:"Find in paragraph"}),{target:{value:"com"}});
 fireEvent.change(screen.getByRole("textbox",{name:"Replace with in paragraph"}),{target:{value:"org"}});
 fireEvent.click(screen.getByRole("checkbox",{name:"Whole words"}));
 click("Replace all");
 const expected="example.org example.company org";
 expect(draft).toHaveTextContent(expected);
 await preview();
 expect(h.adapter.previewStyledParagraph).toHaveBeenLastCalledWith("source",0,expect.objectContaining({
  expectedText:text,runs:[{text:expected,styleId:0}],
 }));
});
it.each(["modal","canvas"])("keeps provisional input method text out of paragraph matches and replacements (%s)",async mode=>{
 const canvas=mode==="canvas"?{pageId:"p",sessionKey:"s",zoom:100,onLocate:vi.fn(),onModalChange:vi.fn(),renderCanvas:()=>null}:undefined;
 const h=setup({},canvas);const draft=await ready();if(!canvas)await preview();click("Find and replace…");
 const find=screen.getByRole("textbox",{name:"Find in paragraph"});
 const replacement=screen.getByRole("textbox",{name:"Replace with in paragraph"});
 fireEvent.change(find,{target:{value:"two"}});
 click("Next match");
 fireEvent.change(replacement,{target:{value:"new"}});

 fireEvent.compositionStart(replacement);
 fireEvent.change(replacement,{target:{value:"仮"}});
 expect(replacement).toHaveValue("仮");
 expect(screen.getByRole("button",{name:"Replace all"})).toBeDisabled();
 expect(screen.getByRole("button",{name:"Replace"})).toBeDisabled();
 fireEvent.keyDown(replacement,{key:"Enter",ctrlKey:true});
 const workspaceShortcut=vi.fn();
 window.addEventListener("keydown",workspaceShortcut);
 try{
  fireEvent.keyDown(replacement,{key:"Escape"});
  expect(workspaceShortcut).not.toHaveBeenCalled();
 }finally{window.removeEventListener("keydown",workspaceShortcut);}
 expect(replacement).toBeVisible();
 expect(draft).toHaveTextContent("one two");
 expect(h.adapter.closeDocument).not.toHaveBeenCalled();
 fireEvent.change(replacement,{target:{value:"new"}});
 fireEvent.compositionEnd(replacement);
 expect(screen.getByRole("button",{name:"Replace"})).toBeEnabled();

 fireEvent.compositionStart(find);
 fireEvent.change(find,{target:{value:"仮"}});
 expect(find).toHaveValue("仮");
 expect(screen.getByRole("button",{name:"Next match"})).toBeDisabled();
 expect(screen.queryByText("No matches")).toBeNull();
 fireEvent.change(find,{target:{value:"two"}});
 fireEvent.compositionEnd(find);
 expect(screen.getByRole("button",{name:"Next match"})).toBeEnabled();
 fireEvent.compositionStart(replacement);
 fireEvent.change(replacement,{target:{value:"確定"}});
 fireEvent.compositionEnd(replacement);
 fireEvent.keyDown(replacement,{key:"Enter",ctrlKey:true});
 expect(draft).toHaveTextContent("one 確定");
 click("Undo");
 expect(draft).toHaveTextContent("one two");
});
it("closes Find before canceling a modal paragraph when Escape starts at a sibling field",async()=>{
 const h=setup();await ready();select(4,7);type("new");await preview();click("Find and replace…");const field=screen.getByRole("spinbutton",{name:"Font size (pt)"});field.focus();fireEvent.keyDown(field,{key:"Escape"});expect(h.props.onCancel).not.toHaveBeenCalled();expect(screen.queryByRole("textbox",{name:"Find in paragraph"})).toBeNull();expect(await ready()).toHaveTextContent("one new");expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled();expect(h.adapter.closeDocument).not.toHaveBeenCalled();fireEvent.keyDown(await ready(),{key:"Escape"});expect(h.props.onCancel).toHaveBeenCalledTimes(1);
});
it("cancels a modal selection adjustment with Escape and keeps the edited paragraph",async()=>{
 const h=setup();await ready();select(4,7);type("draft");await preview();
 click("Adjust selection");const piece=screen.getByRole("checkbox",{name:"other"});
 fireEvent.click(piece);fireEvent.keyDown(piece,{key:"Escape"});
 const paragraph=await ready();expect(paragraph).toHaveTextContent("one draft");
 expect(h.props.onCancel).not.toHaveBeenCalled();expect(h.adapter.closeDocument).not.toHaveBeenCalled();
 expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled();
 fireEvent.keyDown(paragraph,{key:"Escape",repeat:true});expect(h.props.onCancel).not.toHaveBeenCalled();
 fireEvent.keyDown(paragraph,{key:"Escape"});expect(h.props.onCancel).toHaveBeenCalledOnce();
});
it("keeps the native preview and draft history when Find shortcuts start at formatting controls",async()=>{
 const h=setup();await ready();select(4,7);type("new");await preview();
 const size=screen.getByRole("spinbutton",{name:"Font size (pt)"});size.focus();fireEvent.keyDown(size,{key:"f",ctrlKey:true});
 fireEvent.change(screen.getByRole("textbox",{name:"Find in paragraph"}),{target:{value:"new"}});
 const alignment=screen.getByRole("combobox",{name:"Paragraph alignment"});alignment.focus();fireEvent.keyDown(alignment,{key:"F3"});
 expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled();expect(h.adapter.previewStyledParagraph).toHaveBeenCalledTimes(1);expect(h.adapter.closeDocument).not.toHaveBeenCalled();
 expect(screen.getByRole("button",{name:"Undo"})).toBeEnabled();expect(screen.getByRole("button",{name:"Redo"})).toBeDisabled();expect(await ready()).toHaveTextContent("one new");
 size.focus();fireEvent.keyDown(size,{key:"Escape"});expect(screen.queryByRole("textbox",{name:"Find in paragraph"})).toBeNull();expect(h.props.onCancel).not.toHaveBeenCalled();expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled();
 click("Undo");expect(await ready()).toHaveTextContent("one two");expect(screen.getByRole("button",{name:"Undo"})).toBeDisabled();
});
it("shows compact bounds without changing untouched exact requests or history",async()=>{
 const bounds={x:143.99998474121094,y:30.123456789,width:200.123456789,height:50.987654321};
 const h=setup({suggestStyledParagraph:vi.fn().mockResolvedValue({...selection,bounds})});await ready();
 const left=screen.getByRole("spinbutton",{name:"Left (pt)"});expect(left).toHaveValue(144);fireEvent.focus(left);expect(left).toHaveValue(bounds.x);fireEvent.blur(left);expect(left).toHaveValue(144);
 expect(screen.getByRole("button",{name:"Undo"})).toBeDisabled();await preview();expect(h.adapter.previewStyledParagraph).toHaveBeenLastCalledWith("source",0,expect.objectContaining({bounds}));
 fireEvent.focus(left);fireEvent.change(left,{target:{value:"144.123456789"}});fireEvent.blur(left);expect(left).toHaveValue(144.123);await preview();expect(h.adapter.previewStyledParagraph).toHaveBeenLastCalledWith("source",0,expect.objectContaining({bounds:{...bounds,x:144.123456789}}));
 click("Undo");await preview();expect(h.adapter.previewStyledParagraph).toHaveBeenLastCalledWith("source",0,expect.objectContaining({bounds}));
 click("Redo");click("Reset position");await preview();expect(h.adapter.previewStyledParagraph).toHaveBeenLastCalledWith("source",0,expect.objectContaining({bounds}));
});
function select(start:number,end=start){const root=screen.getByRole("textbox",{name:"Paragraph text"});act(()=>{root.focus();const point=(offset:number):[Node,number]=>{const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;while((n=walker.nextNode())){if(offset<=n.textContent!.length)return [n,offset];offset-=n.textContent!.length;}return [root,root.childNodes.length];};const range=document.createRange();range.setStart(...point(start));range.setEnd(...point(end));getSelection()!.removeAllRanges();getSelection()!.addRange(range);document.dispatchEvent(new Event("selectionchange"));});}
it("requires a selection after font refusal and previews only the selected substitute",async()=>{
 const nativePreview=vi.fn().mockRejectedValueOnce(new Error("The standard font cannot encode this character. Choose an explicit substitute font.")).mockResolvedValue(candidate);
 const h=setup({previewStyledParagraph:nativePreview});await ready();select(6,7);type("é");
 click("Preview paragraph");expect(await screen.findByRole("alert")).toHaveTextContent("cannot encode");
 expect(screen.getByRole("button",{name:"Choose substitute font…"})).toBeDisabled();
 expect(screen.getByText("Select the characters you want to change, then choose a substitute font.")).toBeVisible();
 select(6,7);click("Choose substitute font…");expect(screen.getByTestId("font-sample")).toHaveTextContent(/^é$/);
 click("Cancel font picker");expect(await ready()).toHaveTextContent("one twé");expect(nativePreview).toHaveBeenCalledOnce();
 click("Choose substitute font…");click("Choose test font");
 await waitFor(()=>expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled());
 expect(nativePreview).toHaveBeenCalledTimes(2);
 const request=nativePreview.mock.lastCall![2];
 const substituted=request.styleChanges.find((style:{fontId?:string})=>style.fontId===font.id).styleId;
 expect(request.runs.filter((run:{styleId:number})=>run.styleId===substituted)).toEqual([{styleId:substituted,text:"é"}]);
 expect(h.props.onApply).not.toHaveBeenCalled();
});
it.each([
 ["The standard font cannot encode this character. Choose an explicit substitute font for U+03A9.","Ω",true],
 ["The embedded font has no verified glyph for U+03A9 (Ω). Choose an explicit substitute font to use this character.","Ω",true],
 ["The standard font cannot encode this character. Choose an explicit substitute font for U+03A9.","Ω Ω",false],
 ["The standard font cannot encode this character. Choose an explicit substitute font for U+03A9. (Paragraph character 8, U+03A9.)","Ω",false],
 ["The standard font cannot encode this character. Choose an explicit substitute font for U+03A9. (Paragraph character 0, U+03A9.)","Ω",false],
])("uses the rejected character only when the draft identifies a unique match (%s)",async (message,replacement,unique)=>{
 const h=setup({previewStyledParagraph:vi.fn().mockRejectedValueOnce(new Error(message)).mockResolvedValue(candidate)});
 await ready();select(6,7);type(replacement);click("Preview paragraph");await screen.findByRole("alert");
 if(!unique){
  expect(screen.queryByRole("button",{name:"Select unsupported character"})).toBeNull();
  expect(screen.queryByRole("button",{name:"Choose font for unsupported character…"})).toBeNull();
  expect(screen.getByText("Select the characters you want to change, then choose a substitute font.")).toBeVisible();
  return;
 }
 click("Select unsupported character");click("Choose substitute font…");expect(screen.getByTestId("font-sample")).toHaveTextContent(/^Ω$/u);
 click("Choose symbol font");await waitFor(()=>expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled());
 const request=vi.mocked(h.adapter.previewStyledParagraph!).mock.lastCall![2];
 const style=request.styleChanges!.find(change=>change.fontId===symbolFont.id)!;
 expect(request.runs.filter(run=>run.styleId===style.styleId)).toEqual([{styleId:style.styleId,text:"Ω"}]);
});
function type(text:string){act(()=>screen.getByRole("textbox",{name:"Paragraph text"}).dispatchEvent(new InputEvent("beforeinput",{bubbles:true,cancelable:true,inputType:"insertText",data:text})));}

it.each([true,false])("offers an existing substitute only if it covers the next missing character (%s)",async coversNext=>{
 const first=coversNext?"Ω":"é",second=coversNext?"🙂":"Ω";
 const refusal=(character:string,position:number)=>new Error(`The embedded font has no verified glyph. (Paragraph character ${position}, U+${character.codePointAt(0)!.toString(16).toUpperCase().padStart(4,"0")}.)`);
 const nativePreview=vi.fn().mockRejectedValueOnce(refusal(first,7)).mockRejectedValueOnce(refusal(second,8)).mockResolvedValue(candidate);
 const h=setup({previewStyledParagraph:nativePreview});await ready();select(6,7);type(first+second);
 click("Preview paragraph");await screen.findByRole("alert");
 click("Choose font for unsupported character…");click(coversNext?"Choose symbol font":"Choose test font");
 await waitFor(()=>expect(screen.getByRole("alert")).toHaveTextContent("Paragraph character 8"));
 const reuse=screen.queryByRole("button",{name:/Use .* for unsupported character/});
 if(!coversNext){expect(reuse).not.toBeInTheDocument();expect(nativePreview).toHaveBeenCalledTimes(2);return;}
 expect(reuse).toBeEnabled();
 expect(reuse).toHaveAttribute("aria-keyshortcuts","Control+Enter");
 fireEvent.keyDown(await ready(),{key:"Enter",ctrlKey:true});
 expect(screen.queryByTestId("font-sample")).not.toBeInTheDocument();
 await waitFor(()=>expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled());
 expect(nativePreview).toHaveBeenCalledTimes(3);
 const request=nativePreview.mock.lastCall![2],style=request.styleChanges.find((change:{fontId?:string})=>change.fontId===symbolFont.id);
 expect(request.runs).toEqual([{text:"one ",styleId:0},{text:"tw",styleId:1},{text:first+second,styleId:style.styleId}]);
 expect(h.props.onApply).not.toHaveBeenCalled();
});

it.each(["button","keyboard"])("reuses the draft font for matching characters in the refused style (%s)",async method=>{
 const refusal="The embedded font has no verified glyph. (Paragraph character 10, U+1F642.)";
 const nativePreview=vi.fn().mockRejectedValueOnce(new Error(refusal)).mockResolvedValue(candidate);
 const {props}=setup({previewStyledParagraph:nativePreview});
 await ready();
 select(0,1);click("Choose substitute font…");click("Choose symbol font");
 select(3);type("🙂");
 select(9);type(" 🙂 x 🙂");
 click("Preview paragraph");
 await screen.findByRole("alert");
 const reuse=screen.getByRole("button",{name:"Use Symbol Serif for 2 matching characters"});
 expect(reuse).toHaveAttribute("aria-keyshortcuts","Control+Enter");
 if(method==="keyboard")fireEvent.keyDown(await ready(),{key:"Enter",ctrlKey:true});
 else fireEvent.click(reuse);
 expect(screen.queryByTestId("font-sample")).not.toBeInTheDocument();
 await waitFor(()=>expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled());
 expect(nativePreview).toHaveBeenCalledTimes(2);
 const request=nativePreview.mock.lastCall![2];
 expect(request.runs[1]).toEqual({text:"ne🙂 ",styleId:0});
 const replaced=request.styleChanges.find((style:{sourceStyleId:number;fontId?:string})=>style.sourceStyleId===1&&style.fontId===symbolFont.id);
 expect(request.runs.filter((run:{styleId:number})=>run.styleId===replaced.styleId).map((run:{text:string})=>run.text)).toEqual(["🙂","🙂"]);
 expect(props.onApply).not.toHaveBeenCalled();
 click("Undo");await preview();
 expect(nativePreview.mock.lastCall![2]).toEqual(nativePreview.mock.calls[0][2]);
});

it("opens font recovery for the reported copy of a repeated character after a supplementary scalar",async()=>{
 const refusal="The standard font character is outside the supported Latin repertoire. (Paragraph character 11, U+03A9.)";
 const nativePreview=vi.fn().mockRejectedValueOnce(new Error(refusal)).mockResolvedValue(candidate);
 setup({previewStyledParagraph:nativePreview});await ready();select(7);type("🙂Ω Ω");
 click("Preview paragraph");await screen.findByRole("alert");
 click("Choose font for unsupported character…");
 const sample=screen.getByTestId("font-sample");
 expect(sample).toHaveTextContent(/^Ω$/u);
 expect(sample).toHaveAttribute("data-source-font","Helvetica-Bold");
 expect(sample).toHaveAttribute("data-preview-source","true");
 click("Choose symbol font");await waitFor(()=>expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled());
 const request=nativePreview.mock.lastCall![2];
 const style=request.styleChanges.find((change:{fontId?:string})=>change.fontId===symbolFont.id);
 expect(request.runs.at(-1)).toEqual({text:"Ω",styleId:style.styleId});
 expect(request.runs.at(-2).text).toBe("two🙂Ω ");
});

it.each(["button","keyboard"])("recovers repeated characters in the refused style with one font choice and undo (%s)",async method=>{
 const refusal="The standard font character is outside the supported Latin repertoire. (Paragraph character 10, U+03A9.)";
 const nativePreview=vi.fn().mockRejectedValueOnce(new Error(refusal)).mockResolvedValue(candidate);
 setup({previewStyledParagraph:nativePreview});
 await ready();
 select(3);type("Ω");
 select(8);type(" Ω x Ω");
 click("Preview paragraph");await screen.findByRole("alert");
 if(method==="keyboard"){
  const field=await ready();
  fireEvent.keyDown(field,{key:"Enter",ctrlKey:true,repeat:true});
  expect(screen.queryByTestId("font-sample")).not.toBeInTheDocument();
  fireEvent.keyDown(field,{key:"Enter",ctrlKey:true});
 }else click("Choose font for 2 matching characters…");
 expect(screen.getByTestId("font-sample")).toHaveTextContent(/^Ω$/u);
 expect(nativePreview).toHaveBeenCalledOnce();
 click("Choose symbol font");
 await waitFor(()=>expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled());
 const request=nativePreview.mock.lastCall![2];
 const style=request.styleChanges.find((change:{fontId?:string})=>change.fontId===symbolFont.id);
 expect(request.runs.filter((run:{styleId:number})=>run.styleId===style.styleId).map((run:{text:string})=>run.text)).toEqual(["Ω","Ω"]);
 expect(request.runs[0].text).toBe("oneΩ ");
 click("Undo");
 await preview();
 expect(nativePreview.mock.lastCall![2].styleChanges).toBeUndefined();
 expect(nativePreview.mock.lastCall![2].runs.map((run:{text:string})=>run.text).join("")).toBe("oneΩ two Ω x Ω");
});

it("recovers different missing glyphs in the same style with one choice",async()=>{
 const refusal="The embedded font has no verified glyph for U+03A9 (Ω). Choose a substitute font. (Paragraph character 8, U+03A9.) (Additional paragraph glyphs: 10/U+1F642.)";
 const nativePreview=vi.fn().mockRejectedValueOnce(new Error(refusal)).mockResolvedValue(candidate);
 setup({previewStyledParagraph:nativePreview});
 const field=await ready();select(7);type("Ωx🙂");
 click("Preview paragraph");await screen.findByRole("alert");
 fireEvent.keyDown(field,{key:"Enter",ctrlKey:true});
 expect(screen.getByTestId("font-sample")).toHaveTextContent(/^Ω🙂$/u);
 click("Choose symbol font");
 await waitFor(()=>expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled());
 const request=nativePreview.mock.lastCall![2];
 const style=request.styleChanges.find((change:{fontId?:string})=>change.fontId===symbolFont.id);
 expect(request.runs.filter((run:{styleId:number})=>run.styleId===style.styleId).map((run:{text:string})=>run.text)).toEqual(["Ω","🙂"]);
 expect(request.runs.map((run:{text:string})=>run.text).join("")).toBe("one twoΩx🙂");
 click("Undo");await preview();expect(nativePreview.mock.lastCall![2].styleChanges).toBeUndefined();
});

it.each(["button","keyboard"])("reuses one draft font for the complete missing glyph group (%s)",async method=>{
 const refusal="The embedded font has no verified glyph. (Paragraph character 8, U+03A9.) (Additional paragraph glyphs: 10/U+1F642.)";
 const nativePreview=vi.fn().mockRejectedValueOnce(new Error(refusal)).mockResolvedValue(candidate);
 const {props}=setup({previewStyledParagraph:nativePreview});
 const field=await ready();select(0,1);click("Choose substitute font…");click("Choose symbol font");
 select(7);type("Ωx🙂");
 click("Preview paragraph");await screen.findByRole("alert");
 const reuse=screen.getByRole("button",{name:"Use Symbol Serif for 2 unsupported characters"});
 expect(reuse).toHaveAttribute("aria-keyshortcuts","Control+Enter");
 if(method==="keyboard")fireEvent.keyDown(field,{key:"Enter",ctrlKey:true});
 else fireEvent.click(reuse);
 expect(screen.queryByTestId("font-sample")).not.toBeInTheDocument();
 await waitFor(()=>expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled());
 const request=nativePreview.mock.lastCall![2];
 const styles=new Set(request.styleChanges.filter((change:{fontId?:string})=>change.fontId===symbolFont.id).map((change:{styleId:number})=>change.styleId));
 expect(request.runs.filter((run:{styleId:number})=>styles.has(run.styleId)).map((run:{text:string})=>run.text)).toEqual(["o","Ω","🙂"]);
 expect(props.onApply).not.toHaveBeenCalled();
 click("Undo");await preview();
 const restored=nativePreview.mock.lastCall![2];
 expect(restored.styleChanges).toHaveLength(1);
 expect(restored.runs.at(-1).text).toBe("twoΩx🙂");
});

it("opens the group picker when a draft font covers only the first missing glyph",async()=>{
 const refusal="The embedded font has no verified glyph. (Paragraph character 8, U+03A9.) (Additional paragraph glyphs: 10/U+0416.)";
 const nativePreview=vi.fn().mockRejectedValueOnce(new Error(refusal));
 setup({previewStyledParagraph:nativePreview});
 const field=await ready();select(0,1);click("Choose substitute font…");click("Choose symbol font");
 select(7);type("ΩxЖ");
 click("Preview paragraph");await screen.findByRole("alert");
 expect(screen.queryByRole("button",{name:"Use Symbol Serif for 2 unsupported characters"})).not.toBeInTheDocument();
 fireEvent.keyDown(field,{key:"Enter",ctrlKey:true});
 expect(screen.getByTestId("font-sample")).toHaveTextContent(/^ΩЖ$/u);
 expect(nativePreview).toHaveBeenCalledOnce();
});

it("fits the complete current draft as one undoable area change and requires a new preview",async()=>{
 const fitted={...selection.bounds,width:240,height:80};const h=setup({fitStyledParagraph:vi.fn().mockResolvedValue(fitted)});await ready();select(4,7);type("longer");fireEvent.change(screen.getByRole("spinbutton",{name:"Font size (pt)"}),{target:{value:"16"}});fireEvent.click(screen.getByRole("checkbox",{name:"Automatically fit edited text"}));await preview();click("Fit area to text");
 await waitFor(()=>expect(screen.getByRole("spinbutton",{name:"Area width (pt)"})).toHaveValue(240));expect(h.adapter.fitStyledParagraph).toHaveBeenCalledWith("source",0,expect.objectContaining({expectedText:"one two",runs:expect.arrayContaining([expect.objectContaining({text:"longer"})]),bounds:selection.bounds}));expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeDisabled();expect(h.adapter.closeDocument).toHaveBeenCalledWith("preview");expect(await ready()).toHaveTextContent("one longer");click("Undo");expect(screen.getByRole("spinbutton",{name:"Area width (pt)"})).toHaveValue(selection.bounds.width);expect(await ready()).toHaveTextContent("one longer");click("Redo");expect(screen.getByRole("spinbutton",{name:"Area width (pt)"})).toHaveValue(240);
});
it("keeps a valid preview and history when fitting returns the current area",async()=>{
 const h=setup({fitStyledParagraph:vi.fn().mockResolvedValue(selection.bounds)});await ready();await preview();click("Fit area to text");await screen.findByText("The current area already fits the text.");expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled();expect(screen.getByRole("button",{name:"Undo"})).toBeDisabled();expect(h.adapter.closeDocument).not.toHaveBeenCalled();
});
it.each(["refused","invalid"])("preserves the draft, area and preview when fitting is %s",async kind=>{
 const fit=kind==="refused"?vi.fn().mockRejectedValue(new Error("No room.")):vi.fn().mockResolvedValue({...selection.bounds,width:999});const h=setup({fitStyledParagraph:fit});await ready();await preview();click("Fit area to text");await screen.findByRole("alert");expect(screen.getByRole("spinbutton",{name:"Area width (pt)"})).toHaveValue(selection.bounds.width);expect(await ready()).toHaveTextContent("one two");expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled();expect(h.adapter.closeDocument).not.toHaveBeenCalled();
});
it("ignores a fit response after draft edits and disables fitting for incomplete fields",async()=>{
 let finish!:(b:typeof selection.bounds)=>void;setup({fitStyledParagraph:vi.fn().mockImplementation(()=>new Promise(resolve=>finish=resolve))});await ready();click("Fit area to text");expect(screen.getByRole("button",{name:"Fit area to text"})).toBeDisabled();select(4,7);type("new");await act(async()=>finish({...selection.bounds,width:240}));expect(screen.getByRole("spinbutton",{name:"Area width (pt)"})).toHaveValue(selection.bounds.width);expect(await ready()).toHaveTextContent("one new");fireEvent.change(screen.getByRole("spinbutton",{name:"Area width (pt)"}),{target:{value:""}});expect(screen.getByRole("button",{name:"Fit area to text"})).toBeDisabled();
});
it("holds a fitting request's font lease through unmount until the native result returns",async()=>{
 let finish!:(b:typeof selection.bounds)=>void;const h=setup({fitStyledParagraph:vi.fn().mockImplementation(()=>new Promise(resolve=>finish=resolve))});await ready();select(4,7);await choose();click("Fit area to text");h.unmount();await flushFontReleases();expect(fontApi.release).not.toHaveBeenCalled();await act(async()=>finish({...selection.bounds,width:240}));await flushFontReleases();expect(fontApi.release).toHaveBeenCalledTimes(1);
});
it("applies fitting to the current text selection and ignores results from an old source",async()=>{
 let finish!:(b:typeof selection.bounds)=>void;const h=setup({fitStyledParagraph:vi.fn().mockImplementation(()=>new Promise(resolve=>finish=resolve))});await ready();select(4,7);click("Fit area to text");select(0,3);await act(async()=>finish({...selection.bounds,width:240}));type("new");expect(await ready()).toHaveTextContent("new two");expect(screen.getByRole("spinbutton",{name:"Area width (pt)"})).toHaveValue(240);
 click("Fit area to text");h.rerender(<StyledParagraphDialog {...h.props} sourceId="other"/>);await ready();await act(async()=>finish({...selection.bounds,width:300}));expect(await ready()).toHaveTextContent("one two");expect(screen.getByRole("spinbutton",{name:"Area width (pt)"})).toHaveValue(selection.bounds.width);
});
async function preview(){click("Preview paragraph");await screen.findByRole("img",{name:"Paragraph PDF preview"});}
it("keeps the baseline when Fit adds headroom and translates it only for position edits",async()=>{
 const baselineAnchor={x:20,y:42};
 const fitted={...selection.bounds,y:25,height:85};
 const h=setup({suggestStyledParagraph:vi.fn().mockResolvedValue({...selection,baselineAnchor}),fitStyledParagraph:vi.fn().mockResolvedValue(fitted)});
 await ready();click("Fit area to text");
 await waitFor(()=>expect(screen.getByRole("spinbutton",{name:"Top (pt)"})).toHaveValue(25));
 await preview();expect(h.adapter.previewStyledParagraph).toHaveBeenLastCalledWith("source",0,expect.objectContaining({bounds:fitted,baselineAnchor}));
 fireEvent.change(screen.getByRole("spinbutton",{name:"Top (pt)"}),{target:{value:"35"}});
 await preview();expect(h.adapter.previewStyledParagraph).toHaveBeenLastCalledWith("source",0,expect.objectContaining({baselineAnchor:{x:20,y:52}}));
 click("Undo");await preview();expect(h.adapter.previewStyledParagraph).toHaveBeenLastCalledWith("source",0,expect.objectContaining({bounds:fitted,baselineAnchor}));
 click("Redo");await preview();expect(h.adapter.previewStyledParagraph).toHaveBeenLastCalledWith("source",0,expect.objectContaining({baselineAnchor:{x:20,y:52}}));
 click("Reset position");await preview();expect(h.adapter.previewStyledParagraph).toHaveBeenLastCalledWith("source",0,expect.objectContaining({bounds:fitted,baselineAnchor}));
 click("Undo");await preview();expect(h.adapter.previewStyledParagraph).toHaveBeenLastCalledWith("source",0,expect.objectContaining({baselineAnchor:{x:20,y:52}}));
 click("Redo");await preview();expect(h.adapter.previewStyledParagraph).toHaveBeenLastCalledWith("source",0,expect.objectContaining({bounds:fitted,baselineAnchor}));
 click("Reset paragraph");await ready();await preview();expect(h.adapter.previewStyledParagraph).toHaveBeenLastCalledWith("source",0,expect.objectContaining({bounds:selection.bounds,baselineAnchor}));
});
async function choose(){click("Choose substitute font…");click("Choose test font");await ready();}
it("edits a selected range while keeping original source identity and mixed properties",async()=>{
 const {adapter}=setup();await ready();select(0,7);expect(screen.getByRole("spinbutton",{name:"Font size (pt)"})).toHaveAttribute("placeholder","Mixed");
 fireEvent.change(screen.getByRole("spinbutton",{name:"Font size (pt)"}),{target:{value:"16"}});select(4,7);type("this");await preview();
 expect(adapter.previewStyledParagraph).toHaveBeenLastCalledWith("source",0,expect.objectContaining({objectIndices:[0,1],expectedText:"one two",runs:[{text:"one ",styleId:0},{text:"this",styleId:1}],styleChanges:[{styleId:0,sourceStyleId:0,fontSize:16},{styleId:1,sourceStyleId:1,fontSize:16}],alignment:"right",lineSpacing:1.6}));
});
it("keeps edits after native rejection and preserves a candidate through canceled or failed adjustment",async()=>{
 const {adapter}=setup({previewStyledParagraph:vi.fn().mockRejectedValueOnce(new Error("Does not fit.")).mockResolvedValue(candidate),inspectStyledParagraph:vi.fn().mockRejectedValue(new Error("Overlap."))});await ready();select(4,7);type("this");click("Preview paragraph");expect(await screen.findByRole("alert")).toHaveTextContent("Does not fit.");expect(await ready()).toHaveTextContent("one this");await preview();
 click("Adjust selection");fireEvent.click(screen.getByRole("checkbox",{name:"other"}));click("Check selection");expect(await screen.findByRole("alert")).toHaveTextContent("Overlap.");click("Cancel adjustment");expect(await ready()).toHaveTextContent("one this");expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled();expect(adapter.closeDocument).not.toHaveBeenCalled();
});
it("reclaims out-of-order preview results and transfers the current document only on acceptance",async()=>{
 const pending:((doc:DocumentInfo)=>void)[]=[];const {adapter,props,unmount}=setup({previewStyledParagraph:vi.fn().mockImplementation(()=>new Promise(resolve=>pending.push(resolve)))});await ready();click("Preview paragraph");select(7);type("!");click("Preview paragraph");expect(pending).toHaveLength(2);
 await act(async()=>pending[1]({...candidate,id:"new"}));await screen.findByRole("img",{name:"Paragraph PDF preview"});await act(async()=>pending[0]({...candidate,id:"old"}));expect(adapter.closeDocument).toHaveBeenCalledTimes(1);expect(adapter.closeDocument).toHaveBeenCalledWith("old");
 props.onApply.mockReturnValueOnce(false);click("Apply paragraph");expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled();click("Apply paragraph");unmount();expect(adapter.closeDocument).toHaveBeenCalledTimes(1);expect(adapter.closeDocument).toHaveBeenCalledWith("old");expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1);expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:new");
});
it("reclaims a rendered candidate after cancellation and releases failures exactly once",async()=>{
 let finish!:(url:string)=>void;const {adapter,unmount}=setup({renderPage:vi.fn().mockImplementation(id=>id==="source"?Promise.resolve("data:image/png;base64,AA"):new Promise(resolve=>finish=resolve))});await ready();click("Preview paragraph");await waitFor(()=>expect(adapter.renderPage).toHaveBeenCalledWith("preview",0,1600));click("Cancel");unmount();await act(async()=>finish("blob:late"));expect(adapter.closeDocument).toHaveBeenCalledTimes(1);expect(adapter.closeDocument).toHaveBeenCalledWith("preview");expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1);expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:late");
});
it("keeps font leases for undo, redo and outstanding requests after resetting the draft",async()=>{
 let finish!:(doc:DocumentInfo)=>void;const {adapter,unmount}=setup({previewStyledParagraph:vi.fn().mockImplementation(()=>new Promise(resolve=>finish=resolve))});await ready();select(4,7);click("Choose substitute font…");expect(screen.getByTestId("font-sample")).toHaveTextContent(/^two$/);click("Choose test font");await ready();click("Undo");expect(fontApi.release).not.toHaveBeenCalled();click("Redo");click("Preview paragraph");click("Reset paragraph");expect(fontApi.release).not.toHaveBeenCalled();unmount();expect(fontApi.release).not.toHaveBeenCalled();await act(async()=>finish(candidate));await flushFontReleases();expect(fontApi.release).toHaveBeenCalledTimes(1);expect(fontApi.release).toHaveBeenCalledWith(font.id);expect(adapter.closeDocument).toHaveBeenCalledTimes(1);expect(adapter.closeDocument).toHaveBeenCalledWith("preview");
});
it("checks font coverage only where a substitute is used and keeps the draft on unsupported insertion",async()=>{
 const {adapter}=setup();await ready();select(4,7);await choose();select(0);type("Ω");await preview();expect(adapter.previewStyledParagraph).toHaveBeenCalledOnce();select(6);type("Ω");expect(screen.getByRole("button",{name:"Preview paragraph"})).toBeDisabled();expect(screen.getByRole("alert")).toHaveTextContent("U+03A9");
});
it("selects the first unsupported grapheme in a substitute and previews a corrected font",async()=>{
 const {adapter}=setup();await ready();select(4,7);await choose();select(5);type("🙂");
 expect(screen.getByRole("alert")).toHaveTextContent("U+1F642");
 expect(screen.getByRole("button",{name:"Choose substitute font…"})).toBeDisabled();
 click("Choose font for unsupported character…");
 expect(screen.getByTestId("font-sample")).not.toHaveAttribute("data-current-font");
 expect(screen.getByTestId("font-sample")).toHaveAttribute("data-preview-source","true");
 click("Cancel font picker");
 expect(screen.getByRole("alert")).toHaveTextContent("U+1F642");
 click("Select unsupported character");click("Choose substitute font…");
 expect(screen.getByTestId("font-sample")).toHaveTextContent(/^🙂$/u);
 click("Choose symbol font");
 await waitFor(()=>expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled());
 const request=vi.mocked(adapter.previewStyledParagraph!).mock.lastCall![2];
 const corrected=request.styleChanges!.find(style=>style.fontId===symbolFont.id)!;
 expect(request.runs.filter(run=>run.styleId===corrected.styleId)).toEqual([{styleId:corrected.styleId,text:"🙂"}]);
 expect(request.styleChanges!.some(style=>style.fontId===font.id)).toBe(true);
});
it("recovers different missing characters in a draft substitute before calling native preview",async()=>{
 const {adapter}=setup();const field=await ready();
 select(4,7);await choose();select(5);type("Ωx🙂Ω");
 expect(screen.getByRole("button",{name:"Preview paragraph"})).toBeDisabled();
 expect(adapter.previewStyledParagraph).not.toHaveBeenCalled();
 const recover=screen.getByRole("button",{name:"Choose font for 3 unsupported characters…"});
 expect(recover).toHaveAttribute("aria-keyshortcuts","Control+Enter");
 fireEvent.keyDown(field,{key:"Enter",ctrlKey:true});
 expect(screen.getByTestId("font-sample")).toHaveTextContent(/^Ω🙂Ω$/u);
 click("Choose symbol font");
 await waitFor(()=>expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled());
 const request=vi.mocked(adapter.previewStyledParagraph!).mock.lastCall![2];
 const corrected=request.styleChanges!.find(style=>style.fontId===symbolFont.id)!;
 expect(request.runs.filter(run=>run.styleId===corrected.styleId).map(run=>run.text)).toEqual(["Ω","🙂Ω"]);
 const original=request.styleChanges!.find(style=>style.fontId===font.id)!;
 expect(request.runs.filter(run=>run.styleId===original.styleId).map(run=>run.text)).toEqual(["t","x","wo"]);
 click("Undo");
 expect(await ready()).toHaveTextContent("one tΩx🙂Ωwo");
 expect(screen.getByRole("button",{name:"Choose font for 3 unsupported characters…"})).toBeVisible();
 expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeDisabled();
});
it("tries the original font for every locally refused character in the style as one undo step",async()=>{
 const {adapter,props}=setup();
 await ready();
 select(4,7);
 fireEvent.change(screen.getByRole("spinbutton",{name:"Font size (pt)"}),{target:{value:"15"}});
 await choose();
 select(5);type("ΩxЖΩ");
 const restore=screen.getByRole("button",{name:"Try original font for 3 unsupported characters"});
 expect(restore).toBeEnabled();
 fireEvent.click(restore);
 await waitFor(()=>expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled());
 const request=vi.mocked(adapter.previewStyledParagraph!).mock.lastCall![2];
 const substituted=request.styleChanges!.find(style=>style.fontId===font.id)!;
 const restored=request.styleChanges!.find(style=>!style.fontId)!;
 expect(restored).toEqual({styleId:restored.styleId,sourceStyleId:1,fontSize:15});
 expect(substituted).toMatchObject({sourceStyleId:1,fontSize:15});
 expect(request.runs.map(({styleId,text})=>[styleId,text])).toEqual([
  [0,"one "],[substituted.styleId,"t"],[restored.styleId,"Ω"],[substituted.styleId,"x"],[restored.styleId,"ЖΩ"],[substituted.styleId,"wo"],
 ]);
 expect(props.onApply).not.toHaveBeenCalled();
 click("Undo");
 expect(await ready()).toHaveTextContent("one tΩxЖΩwo");
 expect(screen.getByRole("button",{name:"Try original font for 3 unsupported characters"})).toBeEnabled();
 expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeDisabled();
});
it("keeps Apply disabled when the original font also refuses the recovered characters",async()=>{
 const refusal="The standard font cannot encode this character. Choose an explicit substitute font for U+03A9.";
 const nativePreview=vi.fn().mockRejectedValueOnce(new Error(refusal));
 const {props}=setup({previewStyledParagraph:nativePreview});
 await ready();
 select(4,7);await choose();
 select(5);type("Ω");
 click("Try original font for unsupported character");
 await waitFor(()=>expect(screen.getByRole("alert")).toHaveTextContent(refusal));
 expect(screen.getByRole("button",{name:"Choose font for unsupported character…"})).toBeEnabled();
 expect(screen.queryByRole("button",{name:"Try original font for unsupported character"})).toBeNull();
 expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeDisabled();
 expect(props.onApply).not.toHaveBeenCalled();
 expect(await ready()).toHaveTextContent("one tΩwo");
});
it("shows selection failures without hidden draft font warnings and restores them on cancel",async()=>{
 const h=setup({fitStyledParagraph:vi.fn(),inspectStyledParagraph:vi.fn().mockRejectedValue(new Error("Overlap."))});await ready();select(4,7);await choose();select(5);type("Ω");
 expect(screen.getByRole("alert")).toHaveTextContent("U+03A9");expect(screen.getByRole("button",{name:"Fit area to text"})).toBeDisabled();
 click("Adjust selection");expect(screen.queryByRole("alert")).toBeNull();expect(screen.queryByRole("button",{name:"Fit area to text"})).toBeNull();expect(screen.queryByText(/Try Fit area to text/)).toBeNull();
 fireEvent.click(screen.getByRole("checkbox",{name:"other"}));click("Check selection");await waitFor(()=>expect(screen.getByRole("alert")).toHaveTextContent("Overlap."));expect(screen.queryByText(/U\+03A9/)).toBeNull();
 click("Cancel adjustment");expect(await ready()).toHaveTextContent("one tΩwo");expect(screen.getByRole("alert")).toHaveTextContent("U+03A9");expect(screen.queryByText("Overlap.")).toBeNull();expect(screen.getByRole("button",{name:"Fit area to text"})).toBeDisabled();expect(h.adapter.fitStyledParagraph).not.toHaveBeenCalled();
});
it("ignores late inspection when source changes and cleans old candidate with its original adapter",async()=>{
 let finish!:(s:StyledParagraphSelection)=>void;const {adapter,props,rerender,unmount}=setup({inspectStyledParagraph:vi.fn().mockImplementation(()=>new Promise(resolve=>finish=resolve))});await ready();await preview();click("Adjust selection");fireEvent.click(screen.getByRole("checkbox",{name:"other"}));click("Check selection");const other={...adapter,closeDocument:vi.fn().mockResolvedValue(undefined)};rerender(<StyledParagraphDialog {...props} adapter={other} sourceId="other"/>);await ready();await act(async()=>finish({...selection,text:"stale",runs:[{text:"stale",styleId:0}]}));expect(await ready()).toHaveTextContent("one two");expect(adapter.closeDocument).toHaveBeenCalledTimes(1);expect(adapter.closeDocument).toHaveBeenCalledWith("preview");expect(other.closeDocument).not.toHaveBeenCalled();unmount();
});
it("renders previews with existing overlays and prevents invalid geometry from applying an old candidate",async()=>{
 const {adapter,props,rerender}=setup({renderPagePlan:vi.fn().mockResolvedValue("blob:composed")});rerender(<StyledParagraphDialog {...props} overlays={[{type:"text",id:"note",text:"Note",x:1,y:1,fontSize:12,color:"#000000"}]}/>);await ready();await preview();expect(adapter.renderPagePlan).toHaveBeenCalledWith(expect.objectContaining({sourceId:"preview",pageIndex:0}),1600);fireEvent.change(screen.getByRole("spinbutton",{name:"Area width (pt)"}),{target:{value:"999"}});expect(screen.getByRole("button",{name:"Preview paragraph"})).toBeDisabled();expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeDisabled();
});
it("closes a native result when raster rendering fails and keeps the edited text",async()=>{
 const {adapter,unmount}=setup({renderPage:vi.fn().mockImplementation(id=>id==="source"?Promise.resolve("data:image/png;base64,AA"):Promise.reject(new Error("Raster failed.")))});await ready();select(4,7);type("draft");click("Preview paragraph");expect(await screen.findByRole("alert")).toHaveTextContent("Raster failed.");expect(await ready()).toHaveTextContent("one draft");expect(adapter.closeDocument).toHaveBeenCalledTimes(1);unmount();expect(adapter.closeDocument).toHaveBeenCalledTimes(1);
});
it("ignores late checked selections after cancel adjustment and preserves a valid saved selection over 64 pieces",async()=>{
 let finish!:(s:StyledParagraphSelection)=>void;const saved={...selection,objectIndices:Array.from({length:200},(_,i)=>i)};
 const {adapter}=setup({suggestStyledParagraph:vi.fn().mockResolvedValue(saved),inspectStyledParagraph:vi.fn().mockImplementation(()=>new Promise(resolve=>finish=resolve))});await ready();await preview();click("Adjust selection");click("Check selection");expect(adapter.inspectStyledParagraph).not.toHaveBeenCalled();expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled();
 // A changed smaller selection can be checked, but its late answer cannot replace a canceled draft.
 cleanup();const h=setup({inspectStyledParagraph:vi.fn().mockImplementation(()=>new Promise(resolve=>finish=resolve))});await ready();await preview();click("Adjust selection");fireEvent.click(screen.getByRole("checkbox",{name:"other"}));click("Check selection");click("Cancel adjustment");await act(async()=>finish({...selection,text:"late",runs:[{text:"late",styleId:0}]}));expect(await ready()).toHaveTextContent("one two");expect(h.adapter.closeDocument).not.toHaveBeenCalled();
});
it("does not close an accepted document when apply synchronously unmounts the dialog",async()=>{
 const h=setup();await ready();await preview();h.props.onApply.mockImplementation(()=>{flushSync(()=>h.unmount());return true;});click("Apply paragraph");expect(h.adapter.closeDocument).not.toHaveBeenCalled();expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1);
});
it("preserves a preview when the font picker is canceled, and holds history-only fonts until eviction",async()=>{
 const h=setup();const input=await ready();select(4,7);await choose();await preview();click("Choose substitute font…");click("Cancel font picker");expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled();
 const usesSubstitute=()=>[...input.querySelectorAll("span")].some(span=>span.style.fontFamily.includes(font.id));
 expect(usesSubstitute()).toBe(true);
 select(4,7);click("Use original font");
 expect(usesSubstitute()).toBe(false);expect(fontApi.release).not.toHaveBeenCalled();
 for(let i=0;i<101;i++)fireEvent.change(screen.getByRole("spinbutton",{name:"Left (pt)"}),{target:{value:String(21+i%2)}});
 await flushFontReleases();expect(fontApi.release).toHaveBeenCalledTimes(1);h.unmount();await flushFontReleases();expect(fontApi.release).toHaveBeenCalledTimes(1);
});
it.each([false,true])("resets empty coordinate drafts without clearing other fields or adding a no-op undo step (moved: %s)",async moved=>{
 const {adapter}=setup();await ready();select(4,7);type("draft");
 if(moved)fireEvent.change(screen.getByRole("spinbutton",{name:"Top (pt)"}),{target:{value:"60"}});
 const left=screen.getByRole("spinbutton",{name:"Left (pt)"}),width=screen.getByRole("spinbutton",{name:"Area width (pt)"});
 fireEvent.change(left,{target:{value:""}});fireEvent.change(width,{target:{value:""}});click("Reset position");
 expect(left).toHaveValue(20);expect(screen.getByRole("spinbutton",{name:"Top (pt)"})).toHaveValue(30);expect(width).toHaveValue(null);expect(await ready()).toHaveTextContent("one draft");expect(screen.getByRole("button",{name:"Preview paragraph"})).toBeDisabled();
 fireEvent.change(width,{target:{value:"200"}});await preview();expect(adapter.previewStyledParagraph).toHaveBeenLastCalledWith("source",0,expect.objectContaining({bounds:selection.bounds}));
 click("Undo");if(moved){expect(screen.getByRole("spinbutton",{name:"Top (pt)"})).toHaveValue(60);expect(await ready()).toHaveTextContent("one draft");}else expect(await ready()).toHaveTextContent("one two");
});
it.each([["caret",0,undefined,12],["range",0,3,12],["mixed range",0,8,null]] as const)("resets an empty font-size field at a %s without adding an undo step",async(_kind,start,end,originalSize)=>{
 setup();const draft=await ready();select(4,7);type("draft");select(start,end);
 const size=screen.getByRole("spinbutton",{name:"Font size (pt)"});
 if(originalSize===null)fireEvent.change(size,{target:{value:"301"}});
 else fireEvent.change(size,{target:{value:""}});
 expect(screen.getByRole("button",{name:"Preview paragraph"})).toBeDisabled();
 click("Reset font size");
 expect(size).toHaveValue(originalSize);
 expect(screen.getByRole("button",{name:"Preview paragraph"})).toBeEnabled();
 expect(draft).toHaveTextContent("one draft");
 click("Undo");expect(draft).toHaveTextContent("one two");
 click("Redo");expect(draft).toHaveTextContent("one draft");
});
