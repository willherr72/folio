import {act,cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,beforeEach,expect,it,vi} from "vitest";
import {App} from "../src/App";
import {nativeAdapter} from "../src/editor/adapter";
import {clearSearchTextCache} from "../src/editor/search";
import {styledEditorFixture} from "./fixtures/styled-editor-data";
import {fontApi,flushFontReleases} from "../src/editor/custom-fonts";
const size={width:300,height:400};
const run={objectIndex:0,text:"Old",fontName:"Helvetica",fontSize:18,bounds:{x:40,y:145,width:100,height:20},supported:true};
vi.mock("../src/editor/useWorkspaceRecovery",()=>({useWorkspaceRecovery:()=>({ready:true,checkpoint:vi.fn().mockResolvedValue(undefined)})}));
vi.mock("@tauri-apps/api/window",()=>({getCurrentWindow:()=>({onCloseRequested:async()=>()=>{}})}));
vi.mock("../src/components/DocumentViewport",()=>({DocumentViewport:(props:any)=>{
 const raster=props.canvasParagraph?.editedRaster;
 const page=props.pages.find((candidate:any)=>candidate.id===props.selectedPageId);
 return <div>{raster&&<img data-testid="paragraph-raster" src={raster.url} onLoad={raster.onImageLoad}/>}<output data-testid="plans">{JSON.stringify(props.pages)}</output><div aria-label="Edited page" data-page-id={page?.id} tabIndex={-1}><button key={page?.sourceId} onClick={()=>props.onEditText(props.selectedPageId,run)}>Choose text</button></div></div>;
}}));
const savedMethods={inspect:(nativeAdapter as any).inspectOccurrenceTextGroup,replace:(nativeAdapter as any).replaceTextGroupOccurrence};
const originalDocumentFonts=Object.getOwnPropertyDescriptor(document,"fonts");
const candidate=()=>({document:{id:"edited",name:"Edited.pdf",pages:[size,size,size]},pageIndices:[0,2,1]});
beforeEach(()=>{
 localStorage.clear();Object.defineProperty(window,"__TAURI_INTERNALS__",{value:{invoke:vi.fn().mockResolvedValue(0),transformCallback:()=>0},configurable:true});
 vi.spyOn(nativeAdapter,"openPdf").mockResolvedValue({id:"source",name:"Shared.pdf",pages:[{...size,overlays:[{id:"note",type:"comment",x:20,y:25,text:"Keep note",color:"#ffff00"}]},size]});
 vi.spyOn(nativeAdapter,"renderPage").mockResolvedValue("data:image/png;base64,AA");
 vi.spyOn(nativeAdapter,"closeDocument").mockResolvedValue();
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"startPdfSave").mockReturnValue({result:Promise.resolve("Edited.pdf"),cancel:vi.fn().mockResolvedValue(false)});
 (nativeAdapter as any).replaceTextGroupOccurrence=vi.fn().mockResolvedValue(candidate());
 (nativeAdapter as any).inspectOccurrenceTextGroup=vi.fn().mockResolvedValue({objectIndices:[0,1],text:"Old words",fontName:"Courier",fontSize:12});
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"listOccurrenceTextRuns").mockResolvedValue({runs:[run,{...run,objectIndex:1,text:" words"}]});
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"listTextRuns").mockRejectedValue(new Error("legacy listing"));
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"replaceTextGroup").mockRejectedValue(new Error("legacy isolation must not run"));
});
afterEach(async()=>{cleanup();await flushFontReleases();clearSearchTextCache(["source","edited","borrowed"]);vi.restoreAllMocks();vi.unstubAllGlobals();if(originalDocumentFonts)Object.defineProperty(document,"fonts",originalDocumentFonts);else Reflect.deleteProperty(document,"fonts");(nativeAdapter as any).inspectOccurrenceTextGroup=savedMethods.inspect;(nativeAdapter as any).replaceTextGroupOccurrence=savedMethods.replace;delete (window as any).__TAURI_INTERNALS__;});
const plans=()=>JSON.parse(screen.getByTestId("plans").textContent!);
async function open(){render(<App initialDemo={false}/>);fireEvent.click(screen.getByRole("button",{name:"Open a PDF"}));await screen.findByRole("tab",{name:"Shared.pdf"});fireEvent.click(screen.getByRole("button",{name:"Rotate"}));fireEvent.click(screen.getByRole("button",{name:"Duplicate"}));}
async function enterDraft(){fireEvent.click(screen.getByRole("button",{name:"Choose text"}));fireEvent.click(screen.getByRole("button",{name:"Edit together…"}));fireEvent.click(await screen.findByRole("checkbox",{name:"words"}));fireEvent.click(screen.getByRole("button",{name:"Check selection"}));fireEvent.change(await screen.findByRole("textbox",{name:"Replacement text"}),{target:{value:"New text"}});}
async function edit(){await enterDraft();fireEvent.click(screen.getByRole("button",{name:"Apply changes"}));}

it("retries nearby text and transfers the original draft to the recovered selection",async()=>{
 const list=vi.mocked(nativeAdapter.listOccurrenceTextRuns!);
 list.mockRejectedValueOnce(new Error("Nearby text temporarily unavailable."));
 await open();const before=plans();
 fireEvent.click(screen.getByRole("button",{name:"Choose text"}));
 fireEvent.change(screen.getByRole("textbox",{name:"Replacement text"}),{target:{value:"New"}});
 fireEvent.click(screen.getByRole("button",{name:"Edit together…"}));
 expect(await screen.findByRole("alert")).toHaveTextContent("Nearby text temporarily unavailable.");
 expect(screen.getByRole("button",{name:"Check selection"})).toBeDisabled();
 const retry=screen.getByRole("button",{name:"Retry finding nearby text"});
 act(()=>retry.focus());
 fireEvent.click(retry);
 const piece=await screen.findByRole("checkbox",{name:"words"});
 expect(screen.getByRole("group",{name:/Nearby text/})).toHaveFocus();
 expect(screen.queryByRole("alert")).not.toBeInTheDocument();
 fireEvent.click(piece);
 fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
 expect(await screen.findByRole("textbox",{name:"Replacement text"})).toHaveValue("New words");
 expect(list.mock.calls).toEqual([["source",0],["source",0]]);
 expect(plans()).toEqual(before);
});

it("ignores a nearby-text retry that finishes after returning to the original draft",async()=>{
 let finish!: (value:{runs:typeof run[]})=>void;
 vi.mocked(nativeAdapter.listOccurrenceTextRuns!)
  .mockRejectedValueOnce(new Error("Nearby text temporarily unavailable."))
  .mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;}));
 await open();const before=plans();
 fireEvent.click(screen.getByRole("button",{name:"Choose text"}));
 fireEvent.change(screen.getByRole("textbox",{name:"Replacement text"}),{target:{value:"New"}});
 fireEvent.click(screen.getByRole("button",{name:"Edit together…"}));
 fireEvent.click(await screen.findByRole("button",{name:"Retry finding nearby text"}));
 expect(screen.getByText("Loading nearby text…")).toHaveAttribute("role","status");
 fireEvent.click(screen.getByRole("button",{name:"Back to Edit text"}));
 await act(async()=>finish({runs:[run,{...run,objectIndex:1,text:" words"}]}));
 expect(screen.queryByRole("dialog",{name:"Edit text together"})).not.toBeInTheDocument();
 expect(screen.getByRole("textbox",{name:"Replacement text"})).toHaveValue("New");
 expect(plans()).toEqual(before);
});

it("reviews the exact checked pieces for removal and restores the empty draft on return",async()=>{
 const adapter=nativeAdapter as Required<typeof nativeAdapter>;
 const second={...run,objectIndex:1,text:" words",bounds:{x:150,y:145,width:60,height:20}};
 const unchecked={...run,objectIndex:2,text:" stays",bounds:{x:215,y:145,width:50,height:20}};
 vi.mocked(adapter.listOccurrenceTextRuns).mockResolvedValue({runs:[run,second,unchecked]});
 vi.spyOn(HTMLCanvasElement.prototype,"getContext").mockReturnValue({clearRect:vi.fn()} as unknown as CanvasRenderingContext2D);
 vi.spyOn(adapter,"beginTextRemovalSession").mockResolvedValue("removal-session");
 vi.spyOn(adapter,"prepareTextRemovalSource").mockResolvedValue({document:{id:"working",name:"Working",pages:[{width:400,height:300},{width:400,height:300},size]},omittedMetadata:[]});
 const preview=vi.spyOn(adapter,"previewSourceTextRemoval").mockRejectedValue(new Error("Preview withheld"));
 vi.spyOn(adapter,"releaseTextRemovalSession").mockResolvedValue();
 await open();await enterDraft();
 const before=plans(),input=screen.getByRole("textbox",{name:"Replacement text"});
 expect(screen.queryByRole("button",{name:"Review removal…"})).not.toBeInTheDocument();
 fireEvent.change(input,{target:{value:""}});
 expect(screen.getByRole("button",{name:"Apply changes"})).toBeDisabled();
 fireEvent.click(screen.getByRole("button",{name:"Review removal…"}));
 expect(screen.getByRole("dialog",{name:"Remove text"})).toBeVisible();
 expect(screen.queryByRole("textbox",{name:"Replacement text"})).not.toBeInTheDocument();
 expect(screen.getByLabelText("Removal page")).toHaveValue(2);
 expect(preview).not.toHaveBeenCalled();
 fireEvent.load(await screen.findByAltText("Current edited page"));
 fireEvent.click(screen.getByRole("button",{name:"Preview removal"}));
 await waitFor(()=>expect(preview).toHaveBeenCalledWith("removal-session","working",[
  {pageIndex:1,rect:{x:235,y:40,width:20,height:100}},
  {pageIndex:1,rect:{x:235,y:150,width:20,height:60}},
 ]));
 fireEvent.click(screen.getByRole("button",{name:"Back to Edit together"}));
 expect(screen.getByRole("textbox",{name:"Replacement text"})).toBe(input);
 expect(input).toHaveValue("");expect(input).toHaveFocus();
 expect(screen.getByRole("checkbox",{name:"words"})).toBeChecked();
 expect(screen.getByRole("checkbox",{name:"stays"})).not.toBeChecked();
 expect(plans()).toEqual(before);
});

it.each(["cancel","apply"])("restores the originating keyboard focus after grouped %s",async action=>{
 await open();
 const target=screen.getByRole("button",{name:"Choose text"});
 act(()=>target.focus());fireEvent.click(target);
 const together=screen.getByRole("button",{name:"Edit together…"});
 act(()=>together.focus());fireEvent.click(together);
 const piece=await screen.findByRole("checkbox",{name:"words"});
 if(action==="cancel"){
  fireEvent.keyDown(piece,{key:"Escape"});
  await waitFor(()=>expect(target).toHaveFocus());
 }else{
  fireEvent.click(piece);fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
  fireEvent.change(await screen.findByRole("textbox",{name:"Replacement text"}),{target:{value:"New text"}});
  fireEvent.click(screen.getByRole("button",{name:"Apply changes"}));
  await waitFor(()=>expect(screen.getByLabelText("Edited page")).toHaveFocus());
  expect(target).not.toBeInTheDocument();
 }
 expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it.each(["verified","highlighted group","different membership","native refusal"])("opens only a verified checked group when the paragraph suggestion is incomplete (%s)",async mode=>{
 const highlighted=mode==="highlighted group";
 const base=styledEditorFixture(),style=base.styles[0];
 const selection=(objectIndices:number[],text:string)=>({...base,objectIndices,text,runs:[{text,styleId:0}],styles:[{...style,objectIndices,
  ...(highlighted?{backgroundColor:"#FFFF00"}:{}),
 }]});
 const suggest=vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"suggestOccurrenceStyledParagraph").mockResolvedValue(selection([0],"Old"));
 if(highlighted)suggest.mockRejectedValueOnce("invalid request: Select all text covered by the highlight.");
 const inspect=vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"inspectOccurrenceStyledParagraph")
  .mockResolvedValue(selection(mode==="different membership"?[0,2]:[0,1],"Old words"));
 if(mode==="native refusal")inspect.mockRejectedValue(new Error("The checked pieces cannot be reflowed together."));
 const map=vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"mapParagraphDraft").mockImplementation(async(sourceId,pageIndex,objectIndices,paragraphText,anchorIndex,sourceText)=>({
  sourceId,pageIndex,objectIndices,paragraphText,anchorIndex,sourceText,sourceStart:anchorIndex===0?0:1,
  sourceEnd:sourceText.length,paragraphStart:anchorIndex===0?0:4,paragraphEnd:anchorIndex===0?3:9,
 }));
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"fitOccurrenceStyledParagraph").mockResolvedValue(base.bounds);
 await open();await enterDraft();const before=plans();
 const field=screen.getByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
 field.setSelectionRange(1,4,"backward");
 fireEvent.click(screen.getByRole("button",{name:"Edit as paragraph…"}));
 if(mode!=="verified"&&!highlighted){
  const detail=mode==="native refusal"?"The checked pieces cannot be reflowed together.":/could not be matched/;
  expect(await screen.findByText(detail)).toHaveAttribute("role","alert");
  expect(inspect.mock.calls).toEqual([["source",0,[0,1]]]);
  expect(map).not.toHaveBeenCalled();
  expect(screen.queryByRole("textbox",{name:"Paragraph text"})).not.toBeInTheDocument();
  expect(field).toHaveValue("New text");
  expect([field.selectionStart,field.selectionEnd,field.selectionDirection]).toEqual([1,4,"backward"]);
  expect(plans()).toEqual(before);
  return;
 }
 expect(await screen.findByRole("textbox",{name:"Paragraph text"})).toHaveTextContent("New text");
 expect(inspect.mock.calls).toEqual([["source",0,[0,1]]]);
 expect(map.mock.calls.map(call=>[call[2],call[4]])).toEqual([[[0,1],0],[[0,1],1]]);
 expect(screen.getByText("The paragraph editor opened the pieces you checked.")).toBeVisible();
 fireEvent.click(screen.getByRole("button",{name:"Cancel"}));
 expect(field).toHaveFocus();expect(field).toHaveValue("New text");
 expect([field.selectionStart,field.selectionEnd,field.selectionDirection]).toEqual([1,4,"backward"]);
 expect(plans()).toEqual(before);
});

it.each(["manual","unchanged","mismatch","reviewed mismatch","wrap mismatch","preview overflow","apply overflow","annotation overlap","keyboard preservation failure","font recovery","individual character recovery","keyboard character recovery","keyboard line break","keyboard line break mismatch"])("transfers only a verified group and preserves its draft on return (%s)",async mode=>{
 const preservation=mode==="keyboard preservation failure";
 const keyboard=mode.startsWith("keyboard"),mismatched=mode.endsWith("mismatch"),wrap=mode.endsWith("overflow")||mode==="annotation overlap"||mode==="wrap mismatch"||preservation,recoverFont=mode==="font recovery";
 const selectiveFont=mode.endsWith("character recovery"),missingGlyph=recoverFont||selectiveFont;
 const paragraphAction=missingGlyph?"Change font for individual characters…":preservation?"Try in paragraph…":"Wrap in paragraph…";
 const replacement=mode==="unchanged"?"Old words":missingGlyph?"New café":"New text";
 const font={id:"7".repeat(64),name:"Full Serif",weight:400,italic:false,coverage:[[32,126],[233,233]] as [number,number][]};
 const text=mismatched?"Old words words":"Old words\nNext line.";
 const style=styledEditorFixture().styles[0];
 const selection={...styledEditorFixture(),text,objectIndices:[0,1,2],runs:[{text,styleId:0}],styles:[{...style,objectIndices:[0,1,2]}]};
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"suggestOccurrenceStyledParagraph").mockResolvedValue(selection);
 const map=vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"mapParagraphDraft").mockImplementation(async(sourceId,pageIndex,objectIndices,paragraphText,anchorIndex,sourceText)=>({
  sourceId,pageIndex,objectIndices,paragraphText,anchorIndex,sourceText,sourceStart:anchorIndex===0?0:1,sourceEnd:sourceText.length,
  paragraphStart:anchorIndex===0?0:mismatched?10:4,paragraphEnd:anchorIndex===0?3:mismatched?15:9
 }));
 await open();const before=plans();await enterDraft();
 const field=screen.getByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
 if(missingGlyph||mode==="unchanged")fireEvent.change(field,{target:{value:replacement}});
 const selectionStart=keyboard?3:2,selectionEnd=keyboard?4:6;
 if(mode==="unchanged")expect(screen.getByRole("button",{name:"Apply changes"})).toBeDisabled();
 let reviewedImage:HTMLElement|undefined;
 let lineRefusal:string|undefined;
 if(mode==="reviewed mismatch"){
  vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"renderPagePlan").mockResolvedValue("data:image/png;base64,AA");
  fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
  reviewedImage=await screen.findByAltText("Rendered PDF page with replacement text");
  fireEvent.load(reviewedImage);
 }
 field.setSelectionRange(selectionStart,selectionEnd,"backward");
 if(wrap||missingGlyph){
  const refusal=missingGlyph?"The embedded font has no verified glyph for U+00E9 (é). Choose an explicit substitute font to use this character."
   :preservation?"The replacement could not preserve the font, placement, or surrounding text."
   :mode==="annotation overlap"?"The replacement would overlap a neighboring annotation or form field.":"The replacement would extend outside the visible page.";
  lineRefusal=refusal;
  vi.mocked((nativeAdapter as any).replaceTextGroupOccurrence).mockRejectedValueOnce(new Error(refusal));
  vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"renderPagePlan").mockResolvedValue("data:image/png;base64,AA");
  const paragraphPreview=vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"previewStyledParagraphOccurrence");
  if(selectiveFont)paragraphPreview.mockRejectedValue(new Error(refusal));else paragraphPreview.mockResolvedValue(candidate());
  fireEvent.click(screen.getByRole("button",{name:mode==="apply overflow"?"Apply changes":"Preview on page"}));
  if(recoverFont){
   vi.stubGlobal("FontFace",class{load(){return Promise.resolve(this);}});
   Object.defineProperty(document,"fonts",{configurable:true,value:{add:vi.fn(),delete:vi.fn()}});
   vi.spyOn(fontApi,"listInstalled").mockResolvedValue([{id:"installed",name:font.name,supported:true}]);
   vi.spyOn(fontApi,"loadInstalled").mockResolvedValue(font);vi.spyOn(fontApi,"info").mockResolvedValue(font);
   vi.spyOn(fontApi,"bytes").mockResolvedValue(new Uint8Array([1,2]).buffer);vi.spyOn(fontApi,"release").mockResolvedValue();
   const choose=await screen.findByRole("button",{name:"Choose substitute font…"});
   fireEvent.click(choose);expect(screen.getAllByRole("dialog")).toHaveLength(1);
   fireEvent.click(screen.getByRole("button",{name:"Cancel"}));
   expect(field).toHaveFocus();expect([field.selectionStart,field.selectionEnd,field.selectionDirection]).toEqual([2,6,"backward"]);
   fireEvent.click(screen.getByRole("button",{name:"Choose substitute font…"}));
   fireEvent.click(await screen.findByRole("button",{name:font.name}));
   const applyFont=screen.getByRole("button",{name:"Apply font"});await waitFor(()=>expect(applyFont).toBeEnabled());fireEvent.click(applyFont);
  }else{
   const action=await screen.findByRole("button",{name:paragraphAction});
   if(keyboard){
    fireEvent.keyDown(field,{key:"Enter",ctrlKey:true,repeat:true});
    expect(map).not.toHaveBeenCalled();
    fireEvent.keyDown(field,{key:"Enter",ctrlKey:true});
   }else fireEvent.click(action);
  }
 }else if(keyboard)fireEvent.keyDown(field,{key:"Enter",shiftKey:true});
 else fireEvent.click(screen.getByRole("button",{name:"Edit as paragraph…"}));
 if(mismatched){
  expect(await screen.findByRole("alert")).toHaveTextContent("could not be matched");
  if(reviewedImage){
   expect(reviewedImage).toBeInTheDocument();
   expect(nativeAdapter.closeDocument).not.toHaveBeenCalledWith("edited");
   expect(screen.getByRole("button",{name:"Apply changes"})).toBeEnabled();
  }
 }else{
  expect(await screen.findByRole("textbox",{name:"Paragraph text"})).toHaveTextContent(new RegExp(`${replacement}\\s+Next line\\.`));
  expect(screen.queryByRole("dialog",{name:"Edit text together"})).not.toBeInTheDocument();
  if(mode==="unchanged")expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeDisabled();
  if(wrap||recoverFont){
   const raster=await screen.findByTestId("paragraph-raster");
   expect(nativeAdapter.previewStyledParagraphOccurrence).toHaveBeenCalledOnce();
   if(recoverFont)expect(nativeAdapter.previewStyledParagraphOccurrence).toHaveBeenCalledWith("source",[0,0,1],1,expect.objectContaining({styleChanges:expect.arrayContaining([expect.objectContaining({fontId:font.id})])}));
   expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeDisabled();
   fireEvent.load(raster);
   expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled();
   expect(screen.getByRole("checkbox",{name:"Preview as you edit"})).not.toBeChecked();
  }else if(selectiveFont){
   expect(await screen.findByRole("alert")).toHaveTextContent("U+00E9");
   expect(nativeAdapter.previewStyledParagraphOccurrence).toHaveBeenCalledOnce();
   expect(nativeAdapter.replaceTextGroupOccurrence).toHaveBeenCalledOnce();
   expect(vi.mocked(nativeAdapter.previewStyledParagraphOccurrence!).mock.lastCall?.[3].styleChanges).toBeUndefined();
   expect(screen.getByRole("button",{name:"Select unsupported character"})).toBeEnabled();
   expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeDisabled();
  }else expect(nativeAdapter.replaceTextGroupOccurrence).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button",{name:"Cancel"}));
 }
 if(wrap||missingGlyph){
  expect(screen.getByRole("alert")).toHaveTextContent(lineRefusal!);
  expect(screen.getByRole("button",{name:paragraphAction})).toBeEnabled();
  fireEvent.change(field,{target:{value:"Revised text"}});
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  fireEvent.change(field,{target:{value:replacement}});
  field.setSelectionRange(selectionStart,selectionEnd,"backward");
 }
 expect(map.mock.calls.map(call=>call[4])).toEqual([0,1]);
 expect(screen.getByRole("textbox",{name:"Replacement text"})).toBe(field);
 if(!mismatched)expect(field).toHaveFocus();
 expect(field).toHaveValue(replacement);
 expect([field.selectionStart,field.selectionEnd,field.selectionDirection]).toEqual([selectionStart,selectionEnd,"backward"]);
 expect(plans()).toEqual(before);
});

it.each([false,true])("renders the exact grouped replacement, then adopts it once (retry=%s)",async(retry)=>{
 const renderPlan=vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"renderPagePlan").mockResolvedValue("data:image/png;base64,AA");
 await open();const before=plans();await enterDraft();
 if(retry)renderPlan.mockRejectedValueOnce(new Error("Grouped preview unavailable"));
 fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
 if(retry){
  expect(await screen.findByText("Grouped preview unavailable")).toHaveAttribute("role","alert");
  expect(screen.getByRole("button",{name:"Apply changes"})).toBeDisabled();
  const draft=screen.getByRole("textbox",{name:"Replacement text"});
  expect(draft).toHaveValue("New text");
  expect(nativeAdapter.closeDocument).not.toHaveBeenCalledWith("edited");
  fireEvent.keyDown(draft,{key:"Enter",ctrlKey:true});
 }
 fireEvent.load(await screen.findByRole("img",{name:"Rendered PDF page with replacement text"}));
 expect(renderPlan).toHaveBeenCalledWith(expect.objectContaining({id:before[1].id,sourceId:"edited",pageIndex:2,rotation:before[1].rotation,overlays:before[1].overlays}),1200);
 expect(plans()).toEqual(before);
 fireEvent.click(screen.getByRole("button",{name:"Apply changes"}));
 await waitFor(()=>expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
 expect(nativeAdapter.replaceTextGroupOccurrence).toHaveBeenCalledTimes(1);
 expect(plans()[1]).toMatchObject({sourceId:"edited",pageIndex:2});
 expect(nativeAdapter.closeDocument).not.toHaveBeenCalledWith("edited");
 fireEvent.click(screen.getByRole("button",{name:"Undo"}));expect(plans()).toEqual(before);
});

it("releases a stopped grouped candidate without rendering its page",async()=>{
 let finish!:(value:ReturnType<typeof candidate>)=>void;
 vi.mocked(nativeAdapter.replaceTextGroupOccurrence!).mockReturnValueOnce(new Promise(resolve=>{finish=resolve;}));
 const renderPlan=vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"renderPagePlan").mockResolvedValue("data:image/png;base64,AA");
 await open();const before=plans();await enterDraft();
 fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
 fireEvent.click(screen.getByRole("button",{name:"Stop preview"}));
 await act(async()=>finish(candidate()));
 await waitFor(()=>expect(nativeAdapter.closeDocument).toHaveBeenCalledWith("edited"));
 expect(renderPlan).not.toHaveBeenCalledWith(expect.objectContaining({sourceId:"edited"}),1200);
 expect(screen.getByRole("textbox",{name:"Replacement text"})).toHaveValue("New text");
 expect(plans()).toEqual(before);
});

it("releases a stale grouped candidate after its render settles",async()=>{
 let finish!:(value:string)=>void;
 const renderPlan=vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"renderPagePlan").mockReturnValue(new Promise(resolve=>{finish=resolve;}));
 await open();const before=plans();await enterDraft();
 fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
 await waitFor(()=>expect(renderPlan).toHaveBeenCalled());
 fireEvent.change(screen.getByRole("textbox",{name:"Replacement text"}),{target:{value:"More recent draft"}});
 await act(async()=>finish("data:image/png;base64,AA"));
 await waitFor(()=>expect(nativeAdapter.closeDocument).toHaveBeenCalledWith("edited"));
 expect(screen.queryByRole("img",{name:"Rendered PDF page with replacement text"})).not.toBeInTheDocument();
 expect(screen.getByRole("textbox",{name:"Replacement text"})).toHaveValue("More recent draft");
 expect(plans()).toEqual(before);
});

it("remaps all linked pages in one undo step while preserving workspace state and saved sources",async()=>{
 await open();const before=plans();await edit();await waitFor(()=>expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
 expect((nativeAdapter as any).replaceTextGroupOccurrence).toHaveBeenCalledWith("source",[0,0,1],1,[0,1],"Old words","New text");expect(nativeAdapter.replaceTextGroup).not.toHaveBeenCalled();
 const after=plans();expect(after.map((p:any)=>[p.sourceId,p.pageIndex])).toEqual([["edited",0],["edited",2],["edited",1]]);
 expect(after.map((p:any)=>[p.id,p.rotation,p.overlays])).toEqual(before.map((p:any)=>[p.id,p.rotation,p.overlays]));
 fireEvent.click(screen.getByRole("button",{name:"Undo"}));expect(plans()).toEqual(before);
 fireEvent.click(screen.getByRole("button",{name:"Redo"}));expect(plans()).toEqual(after);
 fireEvent.click(screen.getByRole("button",{name:"Save a copy"}));await waitFor(()=>expect(nativeAdapter.startPdfSave).toHaveBeenCalled());expect(vi.mocked(nativeAdapter.startPdfSave!).mock.calls[0][0]).toEqual(after);
 expect(nativeAdapter.closeDocument).not.toHaveBeenCalledWith("source");expect(nativeAdapter.closeDocument).not.toHaveBeenCalledWith("edited");
});
it.each(["source","borrowed"])("rejects borrowed result %s without adopting or closing it",async id=>{
 await open();
 if(id==="borrowed"){
  vi.mocked(nativeAdapter.openPdf).mockResolvedValue({id:"borrowed",name:"Other.pdf",pages:[size]});fireEvent.click(screen.getByRole("button",{name:"Open PDF in new tab"}));await screen.findByRole("tab",{name:"Other.pdf"});fireEvent.click(screen.getByRole("tab",{name:"Shared.pdf"}));
 }
 const before=plans();vi.mocked((nativeAdapter as any).replaceTextGroupOccurrence!).mockResolvedValue({...candidate(),document:{...candidate().document,id}});
 await edit();await screen.findByRole("alert");expect(plans()).toEqual(before);expect(nativeAdapter.closeDocument).not.toHaveBeenCalledWith(id);expect(screen.getByRole("textbox",{name:"Replacement text"})).toHaveValue("New text");
});
it("disposes an invalid mapping and keeps the draft and original document",async()=>{
 await open();const before=plans();vi.mocked((nativeAdapter as any).replaceTextGroupOccurrence!).mockResolvedValue({...candidate(),pageIndices:[2,0,1]});
 await edit();await screen.findByRole("alert");expect(plans()).toEqual(before);await waitFor(()=>expect(nativeAdapter.closeDocument).toHaveBeenCalledWith("edited"));
});
it("rejects a result owned only by undo history",async()=>{
 await open();await edit();await waitFor(()=>expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
 fireEvent.click(screen.getByRole("button",{name:"Undo"}));const before=plans();
 await edit();await screen.findByRole("alert");expect(plans()).toEqual(before);expect(nativeAdapter.closeDocument).not.toHaveBeenCalledWith("edited");
});
it("keeps the draft after native refusal without retrying through isolated editing",async()=>{
 await open();const before=plans();vi.mocked((nativeAdapter as any).replaceTextGroupOccurrence!).mockRejectedValueOnce(new Error("The replacement would overlap neighboring text."));
 await edit();await screen.findByText("The replacement would overlap neighboring text.");expect(plans()).toEqual(before);
 expect(screen.getByRole("textbox",{name:"Replacement text"})).toHaveValue("New text");expect(nativeAdapter.replaceTextGroup).not.toHaveBeenCalled();
});
it("releases a fresh result after unmount while keeping Apply controls blocked",async()=>{
 let resolve!:(value:ReturnType<typeof candidate>)=>void;vi.mocked((nativeAdapter as any).replaceTextGroupOccurrence!).mockImplementation(()=>new Promise(done=>{resolve=done;}));
 await open();await edit();expect(screen.getByRole("button",{name:"Cancel"})).toBeDisabled();expect(screen.getByRole("button",{name:"Undo"})).toBeDisabled();
 cleanup();await act(async()=>resolve(candidate()));await waitFor(()=>expect(nativeAdapter.closeDocument).toHaveBeenCalledWith("edited"));
});
