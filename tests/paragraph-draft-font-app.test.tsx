import {act,cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,beforeEach,expect,it,vi} from "vitest";
import {App} from "../src/App";
import {nativeAdapter} from "../src/editor/adapter";
import {fontApi,flushFontReleases} from "../src/editor/custom-fonts";
import {styledEditorFixture} from "./fixtures/styled-editor-data";
const selection=styledEditorFixture(),size={width:300,height:400};
const run={objectIndex:0,text:"one",fontName:"Courier",fontSize:12,bounds:selection.bounds,supported:true,canSubstitute:true};
const info={id:"d".repeat(64),name:"Full Serif",weight:400,italic:false,coverage:[[32,126]] as [number,number][]};
vi.mock("../src/editor/useWorkspaceRecovery",()=>({useWorkspaceRecovery:()=>({ready:true,checkpoint:vi.fn().mockResolvedValue(undefined)})}));
vi.mock("../src/components/DocumentViewport",()=>({DocumentViewport:(props:any)=><button onClick={()=>props.onEditText(props.selectedPageId,run)}>Choose text</button>}));
beforeEach(()=>{
 localStorage.clear();vi.stubGlobal("FontFace",class{load(){return Promise.resolve(this);}});Object.defineProperty(document,"fonts",{configurable:true,value:{add:vi.fn(),delete:vi.fn()}});
 Object.defineProperty(window,"__TAURI_INTERNALS__",{configurable:true,value:{invoke:vi.fn().mockResolvedValue(0),transformCallback:()=>0}});
 vi.spyOn(fontApi,"listInstalled").mockResolvedValue([{id:"installed",name:info.name,supported:true}]);vi.spyOn(fontApi,"loadInstalled").mockResolvedValue(info);vi.spyOn(fontApi,"info").mockResolvedValue(info);vi.spyOn(fontApi,"bytes").mockResolvedValue(new Uint8Array([1,2]).buffer);vi.spyOn(fontApi,"release").mockResolvedValue();
 vi.spyOn(nativeAdapter,"openPdf").mockResolvedValue({id:"source",name:"Source.pdf",pages:[size]});vi.spyOn(nativeAdapter,"renderPage").mockResolvedValue("data:image/png;base64,AA");vi.spyOn(nativeAdapter,"closeDocument").mockResolvedValue();
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"listOccurrenceTextRuns").mockResolvedValue({runs:[run]});vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"suggestOccurrenceStyledParagraph").mockResolvedValue(selection);
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"previewStyledParagraphOccurrence").mockResolvedValue({document:{id:"edited",name:"Edited.pdf",pages:[size]},pageIndices:[0]});
});
afterEach(async()=>{cleanup();await act(async()=>{await Promise.resolve();await flushFontReleases();});vi.restoreAllMocks();vi.unstubAllGlobals();delete (window as any).__TAURI_INTERNALS__;});
async function open(){render(<App initialDemo={false}/>);fireEvent.click(screen.getByRole("button",{name:"Open a PDF"}));await screen.findByRole("tab",{name:"Source.pdf"});fireEvent.click(screen.getByRole("button",{name:"Choose text"}));await screen.findByRole("textbox",{name:"Replacement text"});}
async function choose(){fireEvent.click(screen.getByRole("button",{name:"Choose substitute font…"}));fireEvent.click(await screen.findByRole("button",{name:info.name}));await waitFor(()=>expect(screen.getByRole("button",{name:"Apply font"})).toBeEnabled());fireEvent.click(screen.getByRole("button",{name:"Apply font"}));}
const mapping={sourceId:"source",pageIndex:0,objectIndices:[0,1],anchorIndex:0,paragraphText:"one two",sourceText:"one",sourceStart:0,sourceEnd:3,paragraphStart:0,paragraphEnd:3};
it.each(["Cancel", "Apply font"])("restores the replacement selection after %s in the font picker", async action => {
  await open();
  const input = screen.getByRole<HTMLInputElement>("textbox", { name: "Replacement text" });
  fireEvent.change(input, { target: { value: "one this" } });
  input.setSelectionRange(4, 7, "backward");
  fireEvent.click(screen.getByRole("button", { name: "Choose substitute font…" }));
  if (action === "Apply font") {
    fireEvent.click(await screen.findByRole("button", { name: info.name }));
    await waitFor(() => expect(screen.getByRole("button", { name: action })).toBeEnabled());
  }
  fireEvent.click(screen.getByRole("button", { name: action }));
  const restored = screen.getByRole<HTMLInputElement>("textbox", { name: "Replacement text" });
  expect(restored).toHaveFocus();
  expect(restored).toHaveValue("one this");
  expect([restored.selectionStart, restored.selectionEnd, restored.selectionDirection]).toEqual([4, 7, "backward"]);
});
it("holds an imported font until an abandoned pending native preview settles",async()=>{
 let finish!:(value:any)=>void;vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"replaceTextOccurrence").mockImplementation(()=>new Promise(resolve=>finish=resolve));
 await open();await choose();fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));await waitFor(()=>expect(nativeAdapter.replaceTextOccurrence).toHaveBeenCalled());
 fireEvent.click(screen.getByRole("button",{name:"Cancel"}));await act(async()=>{await Promise.resolve();await flushFontReleases();});expect(fontApi.release).not.toHaveBeenCalledWith(info.id);
 await act(async()=>finish({document:{id:"abandoned-preview",name:"Preview.pdf",pages:[size]},pageIndices:[0]}));await waitFor(()=>expect(fontApi.release).toHaveBeenCalledWith(info.id));expect(nativeAdapter.closeDocument).toHaveBeenCalledWith("abandoned-preview");
});
it("keeps chosen font intent and replacement when grouped editing needs the original font",async()=>{
 await open();fireEvent.change(screen.getByRole("textbox",{name:"Replacement text"}),{target:{value:"one this"}});await choose();
 expect(screen.getByRole("button",{name:"Edit together…"})).toBeDisabled();expect(screen.getByText(/Edit together keeps the original font/)).toBeInTheDocument();
 expect(screen.getByRole("button",{name:"Edit paragraph…"})).toBeEnabled();expect(screen.getByRole("textbox",{name:"Replacement text"})).toHaveValue("one this");
 fireEvent.click(screen.getByRole("button",{name:"Use original font"}));expect(screen.getByRole("button",{name:"Edit together…"})).toBeEnabled();expect(screen.getByRole("textbox",{name:"Replacement text"})).toHaveValue("one this");
});
it("retains a chosen font across handoff, local history and Cancel",async()=>{
 const previous=nativeAdapter.mapParagraphDraft;nativeAdapter.mapParagraphDraft=vi.fn().mockResolvedValue(mapping);
 try{
  await open();fireEvent.change(screen.getByRole("textbox",{name:"Replacement text"}),{target:{value:"one this"}});await choose();
  const sourceInput=screen.getByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
  sourceInput.setSelectionRange(4,7,"backward");
  fireEvent.click(screen.getByRole("button",{name:"Edit paragraph…"}));expect(await screen.findByRole("textbox",{name:"Paragraph text"})).toHaveTextContent("one this two");
  await act(async()=>{await Promise.resolve();await flushFontReleases();});expect(fontApi.release).not.toHaveBeenCalledWith(info.id);
  fireEvent.click(screen.getByRole("button",{name:"Preview paragraph"}));await waitFor(()=>expect(nativeAdapter.previewStyledParagraphOccurrence).toHaveBeenCalled());
  const request=vi.mocked(nativeAdapter.previewStyledParagraphOccurrence!).mock.calls[0][3];
  expect(request.runs.at(-1)).toEqual({text:"two",styleId:1});expect(request.styleChanges).toEqual([expect.objectContaining({sourceStyleId:0,fontId:info.id})]);
  fireEvent.click(screen.getAllByRole("button",{name:"Undo"}).find(b=>!b.hasAttribute("disabled"))!);expect(screen.getByRole("textbox",{name:"Paragraph text"})).toHaveTextContent("one two");
  await act(async()=>{await flushFontReleases();});expect(fontApi.release).not.toHaveBeenCalledWith(info.id);
  fireEvent.click(screen.getAllByRole("button",{name:"Redo"}).find(b=>!b.hasAttribute("disabled"))!);expect(screen.getByRole("textbox",{name:"Paragraph text"})).toHaveTextContent("one this two");
  fireEvent.click(screen.getByRole("button",{name:"Cancel"}));
  const restored=await screen.findByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
  expect(restored).toHaveFocus();
  expect(restored).toHaveValue("one this");
  expect([restored.selectionStart,restored.selectionEnd,restored.selectionDirection]).toEqual([4,7,"backward"]);
  expect(screen.getByText(info.name)).toBeInTheDocument();
  await act(async()=>{await flushFontReleases();});expect(fontApi.release).not.toHaveBeenCalledWith(info.id);
  fireEvent.click(screen.getByRole("button",{name:"Cancel"}));await waitFor(()=>expect(fontApi.release).toHaveBeenCalledWith(info.id));
 }finally{nativeAdapter.mapParagraphDraft=previous;}
});
it("wraps a refused font-only replacement and previews the unchanged wording with its chosen font",async()=>{
 const refusal="The replacement would overlap neighboring text.";
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"replaceTextOccurrence").mockRejectedValueOnce(new Error(refusal));
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"mapParagraphDraft").mockResolvedValue(mapping);
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"fitOccurrenceStyledParagraph").mockResolvedValue({...selection.bounds,width:180});
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"renderPagePlan").mockResolvedValue("data:image/png;base64,AA");
 await open();await choose();
 const original=screen.getByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
 expect(original).toHaveValue(run.text);
 original.setSelectionRange(1,3,"backward");
 fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
 expect(await screen.findByText(refusal)).toHaveAttribute("role","alert");
 const wrap=screen.getByRole("button",{name:"Wrap in paragraph…"});
 expect(wrap).toHaveAccessibleDescription(refusal);
 fireEvent.click(wrap);
 expect(await screen.findByRole("textbox",{name:"Paragraph text"})).toHaveTextContent(selection.text);
 await waitFor(()=>expect(nativeAdapter.previewStyledParagraphOccurrence).toHaveBeenCalledOnce());
 const request=vi.mocked(nativeAdapter.previewStyledParagraphOccurrence!).mock.calls[0][3];
 expect(request.runs.at(-1)).toEqual({text:"two",styleId:1});
 expect(request.styleChanges).toEqual([expect.objectContaining({sourceStyleId:0,fontId:info.id})]);
 fireEvent.click(screen.getByRole("button",{name:"Cancel"}));
 expect(original).toHaveValue(run.text);
 expect(original).toHaveFocus();
 expect([original.selectionStart,original.selectionEnd,original.selectionDirection]).toEqual([1,3,"backward"]);
 expect(screen.getByText(refusal)).toHaveAttribute("role","alert");
});
it("holds the font until an abandoned preparation settles, then releases it",async()=>{
 let resolve!:(value:typeof mapping)=>void;const previous=nativeAdapter.mapParagraphDraft;nativeAdapter.mapParagraphDraft=vi.fn().mockImplementation(()=>new Promise(done=>{resolve=done;}));
 try{
  await open();await choose();fireEvent.click(screen.getByRole("button",{name:"Edit paragraph…"}));await waitFor(()=>expect(nativeAdapter.mapParagraphDraft).toHaveBeenCalled());
  cleanup();await act(async()=>{await Promise.resolve();await flushFontReleases();});expect(fontApi.release).not.toHaveBeenCalledWith(info.id);
  await act(async()=>resolve(mapping));await waitFor(()=>expect(fontApi.release).toHaveBeenCalledWith(info.id));expect(nativeAdapter.previewStyledParagraphOccurrence).not.toHaveBeenCalled();
 }finally{nativeAdapter.mapParagraphDraft=previous;}
});
it("keeps the selected font and input when changed handoff requires an unavailable styled editor",async()=>{
 const keys=["inspectOccurrenceStyledParagraph","suggestOccurrenceStyledParagraph","previewStyledParagraphOccurrence","inspectStyledParagraph","suggestStyledParagraph","previewStyledParagraph"] as const;
 const previous=Object.fromEntries(keys.map(key=>[key,nativeAdapter[key]]));for(const key of keys)(nativeAdapter as any)[key]=undefined;
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"suggestOccurrenceTextParagraph").mockResolvedValue({objectIndices:[0],text:"one",fontName:"Courier",fontSize:12,bounds:selection.bounds});
 const mapPrevious=nativeAdapter.mapParagraphDraft;nativeAdapter.mapParagraphDraft=vi.fn().mockResolvedValue({...mapping,objectIndices:[0],paragraphText:"one"});
 try{
  await open();fireEvent.change(screen.getByRole("textbox",{name:"Replacement text"}),{target:{value:"one this"}});await choose();
  fireEvent.click(screen.getByRole("button",{name:"Edit paragraph…"}));
  await waitFor(()=>expect(screen.queryByRole("textbox",{name:"Replacement text"})).toHaveValue("one this"));
  expect(await screen.findByRole("alert")).toHaveTextContent("styled paragraph editor");expect(screen.getByText(info.name)).toBeInTheDocument();
  await act(async()=>{await flushFontReleases();});expect(fontApi.release).not.toHaveBeenCalledWith(info.id);
  expect(nativeAdapter.mapParagraphDraft).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button",{name:"Cancel"}));await waitFor(()=>expect(fontApi.release).toHaveBeenCalledWith(info.id));
 }finally{Object.assign(nativeAdapter,previous);nativeAdapter.mapParagraphDraft=mapPrevious;}
});

it("keeps the chosen font alive through a delayed automatic fit and ignores its abandoned result",async()=>{
 let resolve!:(value:typeof selection.bounds)=>void;
 const previous=nativeAdapter.mapParagraphDraft;nativeAdapter.mapParagraphDraft=vi.fn().mockResolvedValue(mapping);
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"fitOccurrenceStyledParagraph").mockImplementation(()=>new Promise(done=>{resolve=done;}));
 try{
  await open();fireEvent.change(screen.getByRole("textbox",{name:"Replacement text"}),{target:{value:"one this"}});await choose();
  fireEvent.click(screen.getByRole("button",{name:"Edit paragraph…"}));await waitFor(()=>expect(nativeAdapter.fitOccurrenceStyledParagraph).toHaveBeenCalledOnce());
  const request=vi.mocked(nativeAdapter.fitOccurrenceStyledParagraph!).mock.calls[0][2];expect(request.styleChanges).toEqual([expect.objectContaining({fontId:info.id})]);
  cleanup();await act(async()=>{await Promise.resolve();await flushFontReleases();});expect(fontApi.release).not.toHaveBeenCalledWith(info.id);
  await act(async()=>resolve({...selection.bounds,width:180}));await waitFor(()=>expect(fontApi.release).toHaveBeenCalledWith(info.id));
  expect(screen.queryByRole("textbox",{name:"Paragraph text"})).toBeNull();expect(nativeAdapter.previewStyledParagraphOccurrence).not.toHaveBeenCalled();
 }finally{nativeAdapter.mapParagraphDraft=previous;}
});

it.each(["cancel","revise"])("does not map a late paragraph suggestion after %s and can retry the draft",async mode=>{
 let finish!:(value:typeof selection)=>void;
 const previous=nativeAdapter.mapParagraphDraft;
 nativeAdapter.mapParagraphDraft=vi.fn().mockResolvedValue(mapping);
 const suggest=vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"suggestOccurrenceStyledParagraph")
  .mockImplementationOnce(()=>new Promise(done=>{finish=done;})).mockResolvedValue(selection);
 try{
  await open();
  const input=screen.getByRole("textbox",{name:"Replacement text"});
  fireEvent.change(input,{target:{value:"one first"}});
  fireEvent.click(screen.getByRole("button",{name:"Edit paragraph…"}));
  await waitFor(()=>expect(finish).toBeTypeOf("function"));
  if(mode==="cancel")fireEvent.click(screen.getByRole("button",{name:"Cancel paragraph setup"}));
  fireEvent.change(input,{target:{value:"one second"}});
  await act(async()=>finish(selection));
  expect(nativeAdapter.mapParagraphDraft).not.toHaveBeenCalled();
  expect(input).toHaveValue("one second");
  expect(screen.queryByRole("textbox",{name:"Paragraph text"})).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button",{name:"Edit paragraph…"}));
  expect(await screen.findByRole("textbox",{name:"Paragraph text"})).toHaveTextContent("one second two");
  expect(suggest).toHaveBeenCalledTimes(2);
  expect(nativeAdapter.mapParagraphDraft).toHaveBeenCalledOnce();
 }finally{nativeAdapter.mapParagraphDraft=previous;}
});

it.each(["cancel","revise"])("abandons a pending paragraph fit (%s) without restoring its old draft",async mode=>{
 let finish!:(value:typeof selection.bounds)=>void;
 const previous=nativeAdapter.mapParagraphDraft;
 nativeAdapter.mapParagraphDraft=vi.fn().mockResolvedValue(mapping);
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"fitOccurrenceStyledParagraph").mockImplementationOnce(()=>new Promise(done=>{finish=done;})).mockResolvedValue(selection.bounds);
 try{
  await open();await choose();
  const input=screen.getByRole("textbox",{name:"Replacement text"});
  fireEvent.change(input,{target:{value:"one first"}});
  fireEvent.click(screen.getByRole("button",{name:"Edit paragraph…"}));
  await waitFor(()=>expect(finish).toBeTypeOf("function"));
  if(mode==="cancel"){
   fireEvent.click(screen.getByRole("button",{name:"Cancel paragraph setup"}));
   expect(input).toHaveValue("one first");
   expect(input).toHaveFocus();
  }else expect(input).not.toHaveAttribute("readonly");
  fireEvent.change(input,{target:{value:"one second"}});
  expect(input).toHaveValue("one second");
  fireEvent.click(screen.getByRole("button",{name:"Edit paragraph…"}));
  expect(await screen.findByRole("textbox",{name:"Paragraph text"})).toHaveTextContent("one second two");
  await act(async()=>finish({...selection.bounds,width:180}));
  expect(screen.getByRole("textbox",{name:"Paragraph text"})).toHaveTextContent("one second two");
  expect(screen.getByRole("spinbutton",{name:"Area width (pt)"})).toHaveValue(selection.bounds.width);
  expect(fontApi.release).not.toHaveBeenCalledWith(info.id);
 }finally{nativeAdapter.mapParagraphDraft=previous;}
});
it("adopts the fitted transferred draft and returns to the source in one local Undo",async()=>{
 const previous=nativeAdapter.mapParagraphDraft;nativeAdapter.mapParagraphDraft=vi.fn().mockResolvedValue(mapping);
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"fitOccurrenceStyledParagraph").mockResolvedValue({...selection.bounds,width:180});
 try{
  await open();fireEvent.change(screen.getByRole("textbox",{name:"Replacement text"}),{target:{value:"one this"}});
  fireEvent.click(screen.getByRole("button",{name:"Edit paragraph…"}));expect(await screen.findByRole("textbox",{name:"Paragraph text"})).toHaveTextContent("one this two");
  expect(screen.getByRole("spinbutton",{name:"Area width (pt)"})).toHaveValue(180);expect(screen.getByRole("status")).toHaveTextContent("Area fitted to the transferred text");
  fireEvent.click(screen.getAllByRole("button",{name:"Undo"}).find(b=>!b.hasAttribute("disabled"))!);expect(screen.getByRole("textbox",{name:"Paragraph text"})).toHaveTextContent("one two");expect(screen.getByRole("spinbutton",{name:"Area width (pt)"})).toHaveValue(selection.bounds.width);
  fireEvent.click(screen.getAllByRole("button",{name:"Redo"}).find(b=>!b.hasAttribute("disabled"))!);expect(screen.getByRole("spinbutton",{name:"Area width (pt)"})).toHaveValue(180);
  fireEvent.click(screen.getByRole("button",{name:"Cancel"}));
 }finally{nativeAdapter.mapParagraphDraft=previous;}
});
