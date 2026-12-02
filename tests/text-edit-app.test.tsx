import {act,cleanup,fireEvent,render,screen,waitFor,within} from "@testing-library/react";
import {afterEach,beforeEach,expect,it,vi} from "vitest";
import {App} from "../src/App";
import {nativeAdapter} from "../src/editor/adapter";
import {clearSearchTextCache} from "../src/editor/search";
const run={objectIndex:2,text:"Original",fontName:"Helvetica",fontSize:12,bounds:{x:30,y:40,width:90,height:14},supported:true};
const suggestStyledParagraph=nativeAdapter.suggestStyledParagraph;
// Keep explicit coverage for adapters that still return isolated text pages.
const replaceTextOccurrence=nativeAdapter.replaceTextOccurrence;
const listOccurrenceTextRuns=nativeAdapter.listOccurrenceTextRuns;
vi.mock("../src/components/DocumentViewport",()=>({DocumentViewport:(props:any)=>{const raster=props.canvasParagraph?.editedRaster;return <div>{raster&&<img data-testid="edited-paragraph-raster" src={raster.url} onLoad={raster.onImageLoad} onError={raster.onImageError}/>}<output data-testid="sources">{props.pages.map((page:any)=>page.sourceId).join(",")}</output><button onClick={()=>props.onEditText?.(props.pages[0].id,run)}>Choose existing run</button></div>;} }));
beforeEach(()=>{
 localStorage.clear();
 nativeAdapter.replaceTextOccurrence=undefined;
 nativeAdapter.listOccurrenceTextRuns=undefined;
 vi.spyOn(nativeAdapter,"openPdf").mockResolvedValue({id:"text-old",name:"Editable.pdf",pages:[{width:300,height:400,overlays:[{type:"comment",id:"note",x:20,y:25,text:"Keep note",color:"#ffff00"}]}]});
 vi.spyOn(nativeAdapter,"renderPage").mockResolvedValue("data:image/png;base64,");
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"getPageText").mockImplementation(async source=>({characters:Array.from(source==="text-old"?"Original":"New",(text,i)=>({text,x:i*6,y:30,width:6,height:12}))}));
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"replaceText").mockResolvedValue({id:"text-new",name:"Page.pdf",pages:[{width:300,height:400}]});
 vi.spyOn(nativeAdapter,"closeDocument").mockResolvedValue();
 vi.spyOn(nativeAdapter,"exportPdf").mockResolvedValue("Edited.pdf");
});
afterEach(()=>{cleanup();clearSearchTextCache(["text-old","text-new"]);vi.restoreAllMocks();nativeAdapter.suggestStyledParagraph=suggestStyledParagraph;nativeAdapter.replaceTextOccurrence=replaceTextOccurrence;nativeAdapter.listOccurrenceTextRuns=listOccurrenceTextRuns;});
async function open(){render(<App initialDemo={false}/>);fireEvent.click(screen.getByRole("button",{name:"Open a PDF"}));await screen.findByRole("tab",{name:"Editable.pdf"});fireEvent.click(screen.getByRole("button",{name:"Edit text"}));}
async function edit(){fireEvent.click(screen.getByRole("button",{name:"Choose existing run"}));const input=await screen.findByRole("textbox",{name:"Replacement text"});fireEvent.change(input,{target:{value:"New"}});fireEvent.click(screen.getByRole("button",{name:"Apply changes"}));}
it("releases a stopped single-line candidate without rendering its page",async()=>{
 const edited={id:"text-new",name:"Page.pdf",pages:[{width:300,height:400}]};
 let finish!:(value:typeof edited)=>void;
 vi.mocked(nativeAdapter.replaceText!).mockReturnValueOnce(new Promise(resolve=>{finish=resolve;}));
 const renderPlan=vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"renderPagePlan").mockResolvedValue("data:image/png;base64,AA");
 await open();fireEvent.click(screen.getByRole("button",{name:"Choose existing run"}));
 const field=await screen.findByRole("textbox",{name:"Replacement text"});
 fireEvent.change(field,{target:{value:"New"}});
 fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
 fireEvent.keyDown(field,{key:"Escape"});
 await act(async()=>finish(edited));
 await waitFor(()=>expect(nativeAdapter.closeDocument).toHaveBeenCalledWith("text-new"));
 expect(renderPlan).not.toHaveBeenCalledWith(expect.objectContaining({sourceId:"text-new"}),1200);
 expect(field).toHaveValue("New");
 expect(screen.getByTestId("sources")).toHaveTextContent("text-old");
});
it("carries an uncommitted replacement into the checked group",async()=>{
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"listTextRuns").mockResolvedValue({runs:[run,{...run,objectIndex:3,text:" suffix"}]});
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"inspectTextGroup").mockResolvedValue({objectIndices:[2,3],text:"Original suffix",fontName:"Helvetica",fontSize:12});
 await open();fireEvent.click(screen.getByRole("button",{name:"Choose existing run"}));
 fireEvent.change(await screen.findByRole("textbox",{name:"Replacement text"}),{target:{value:"Original this"}});
 fireEvent.click(screen.getByRole("button",{name:"Edit together…"}));fireEvent.click(await screen.findByRole("checkbox",{name:"suffix"}));
 fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
 expect(await screen.findByRole("textbox",{name:"Replacement text"})).toHaveValue("Original this suffix");
 expect(screen.getAllByRole("dialog")).toHaveLength(1);expect(nativeAdapter.replaceText).not.toHaveBeenCalled();
});
it.each([true,false])("suggests the following piece after a collision only on the same line (%s)",async sameLine=>{
 const next={...run,objectIndex:3,text:" suffix",bounds:{...run.bounds,x:121,y:sameLine?40:65}};
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"listTextRuns").mockResolvedValue({runs:[run,next]});
 const inspect=vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"inspectTextGroup").mockResolvedValue({objectIndices:[2,3],text:"Original suffix",fontName:"Helvetica",fontSize:12});
 vi.mocked(nativeAdapter.replaceText!).mockRejectedValueOnce(new Error("The replacement would overlap neighboring text."));
 await open();fireEvent.click(screen.getByRole("button",{name:"Choose existing run"}));
 const field=await screen.findByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
 fireEvent.change(field,{target:{value:"Original this"}});field.setSelectionRange(9,13,"backward");
 fireEvent.click(screen.getByRole("button",{name:"Apply changes"}));
 expect(await screen.findByRole("alert")).toHaveTextContent("overlap neighboring text");
 fireEvent.click(screen.getByRole("button",{name:"Check with nearby text piece…"}));
 const piece=await screen.findByRole("checkbox",{name:"suffix"});
 const check=screen.getByRole("button",{name:"Check selection"});
 expect(inspect).not.toHaveBeenCalled();
 if(sameLine){
  expect(piece).toBeChecked();expect(check).toBeEnabled();
  fireEvent.click(check);
  const draft=await screen.findByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
  expect(inspect).toHaveBeenCalledWith("text-old",0,[2,3]);
  expect(draft).toHaveValue("Original this suffix");
  expect([draft.selectionStart,draft.selectionEnd,draft.selectionDirection]).toEqual([9,13,"backward"]);
 }else{
  expect(piece).not.toBeChecked();expect(check).toBeDisabled();
  const dialog=screen.getByRole("dialog",{name:"Edit text together"});
  expect.soft(within(dialog).queryByText(/No nearby piece was suggested/)).toHaveAttribute("role","status");
  fireEvent.keyDown(within(dialog).getByRole("button",{name:"Back to Edit text"}),{key:"Escape"});
  const restored=screen.getByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
  expect(restored).toBe(field);expect(restored).toHaveValue("Original this");expect(restored).toHaveFocus();
  expect([restored.selectionStart,restored.selectionEnd,restored.selectionDirection]).toEqual([9,13,"backward"]);
  expect(screen.getByRole("alert")).toHaveTextContent("overlap neighboring text");
 }
 expect(screen.getByTestId("sources")).toHaveTextContent("text-old");
});
it("suggests the preceding piece when the following piece is across a column gap",async()=>{
 const previous={...run,objectIndex:1,text:"Prefix ",bounds:{...run.bounds,x:0,width:29}};
 const distant={...run,objectIndex:3,text:"Other column",bounds:{...run.bounds,x:215}};
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"listTextRuns").mockResolvedValue({runs:[previous,run,distant]});
 const inspect=vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"inspectTextGroup").mockResolvedValue({
  objectIndices:[1,2],text:"Prefix Original",fontName:"Helvetica",fontSize:12,
 });
 vi.mocked(nativeAdapter.replaceText!).mockRejectedValueOnce(new Error("The replacement would overlap neighboring text."));
 await open();fireEvent.click(screen.getByRole("button",{name:"Choose existing run"}));
 const field=await screen.findByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
 fireEvent.change(field,{target:{value:"Original this"}});field.setSelectionRange(9,13,"backward");
 fireEvent.click(screen.getByRole("button",{name:"Apply changes"}));
 await screen.findByRole("alert");
 fireEvent.click(screen.getByRole("button",{name:/Check with .*text piece/}));
 expect(await screen.findByRole("checkbox",{name:"Prefix"})).toBeChecked();
 expect(screen.getByRole("checkbox",{name:"Other column"})).not.toBeChecked();
 expect(inspect).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
 const draft=await screen.findByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
 expect(inspect).toHaveBeenCalledWith("text-old",0,[1,2]);
 expect(draft).toHaveValue("Prefix Original this");
 expect([draft.selectionStart,draft.selectionEnd,draft.selectionDirection]).toEqual([16,20,"backward"]);
 expect(screen.getByTestId("sources")).toHaveTextContent("text-old");
});
it("returns from a refused grouped selection to the original replacement and caret",async()=>{
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"listTextRuns").mockRejectedValue(new Error("Nearby text unavailable"));
 await open();fireEvent.click(screen.getByRole("button",{name:"Choose existing run"}));
 const input=await screen.findByRole("textbox",{name:"Replacement text"})as HTMLInputElement;
 fireEvent.change(input,{target:{value:"Keep this draft"}});input.setSelectionRange(5,9,"backward");
 fireEvent.click(screen.getByRole("button",{name:"Edit together…"}));await screen.findByText("Nearby text unavailable");
 fireEvent.click(screen.getByRole("button",{name:"Back to Edit text"}));
 const restored=await screen.findByRole("textbox",{name:"Replacement text"})as HTMLInputElement;
 expect(restored).toBe(input);expect(restored).toHaveValue("Keep this draft");expect(restored).toHaveFocus();
 expect([restored.selectionStart,restored.selectionEnd,restored.selectionDirection]).toEqual([5,9,"backward"]);
 expect(screen.getAllByRole("dialog")).toHaveLength(1);
});
it.each(["suggested","manual"] as const)("previews the original replacement as a paragraph after a %s group is refused",async mode=>{
 const next={...run,objectIndex:3,text:" suffix",bounds:{...run.bounds,x:121}};
 const refusal="The selected pieces contain generated spacing or ambiguous reading order.";
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"listTextRuns").mockResolvedValue({runs:[run,next]});
 const inspect=vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"inspectTextGroup").mockRejectedValue(new Error(refusal));
 vi.mocked(nativeAdapter.replaceText!).mockRejectedValueOnce(new Error("The replacement would overlap neighboring text."));
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"renderPagePlan").mockResolvedValue("data:image/png;base64,AA");
 const suggest=vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"suggestOccurrenceStyledParagraph").mockResolvedValue({
  objectIndices:[2,3],text:"Original suffix",runs:[{text:"Original suffix",styleId:0}],
  styles:[{styleId:0,objectIndices:[2,3],fontName:"Helvetica",fontDisplayName:null,fontSize:12,color:"#000000",isEmbedded:false}],
  bounds:{x:30,y:40,width:180,height:50},alignment:null,lineSpacing:null,
 });
 const map=vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"mapParagraphDraft").mockResolvedValue({
  sourceId:"text-old",pageIndex:0,objectIndices:[2,3],anchorIndex:2,sourceText:"Original",paragraphText:"Original suffix",
  sourceStart:0,sourceEnd:8,paragraphStart:0,paragraphEnd:8,
 });
 const preview=vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"previewStyledParagraph").mockResolvedValue({id:"text-new",name:"Page.pdf",pages:[{width:300,height:400}]});
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"fitStyledParagraph").mockResolvedValue({x:30,y:40,width:180,height:50});
 await open();fireEvent.click(screen.getByRole("button",{name:"Choose existing run"}));
 const field=await screen.findByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
 fireEvent.change(field,{target:{value:"Original this"}});field.setSelectionRange(9,13,"backward");
 if(mode==="suggested"){
  fireEvent.click(screen.getByRole("button",{name:"Apply changes"}));await screen.findByText("The replacement would overlap neighboring text.");
 }
 fireEvent.click(screen.getByRole("button",{name:mode==="suggested"?"Check with nearby text piece…":"Edit together…"}));
 const group=screen.getByRole("dialog",{name:"Edit text together"});
 if(mode==="manual")fireEvent.click(await within(group).findByRole("checkbox",{name:"suffix"}));
 const check=within(group).getByRole("button",{name:"Check selection"});
 await waitFor(()=>expect(check).toBeEnabled());fireEvent.click(check);await within(group).findByText(refusal);
 const wrap=within(group).getByRole("button",{name:"Wrap original draft in paragraph…"});
 expect(wrap).toHaveAccessibleDescription(refusal);
 expect(wrap).toHaveAttribute("aria-keyshortcuts","Control+Enter");
 expect(wrap).toHaveFocus();
 expect(check).toBeEnabled();
 expect(check).not.toHaveAttribute("aria-keyshortcuts");
 fireEvent.keyDown(wrap,{key:"Enter",ctrlKey:true});
 expect(await screen.findByRole("textbox",{name:"Paragraph text"})).toHaveTextContent("Original this suffix");
 expect(suggest).toHaveBeenCalledWith("text-old",0,2,"Original");
 expect(map).toHaveBeenCalledWith("text-old",0,[2,3],"Original suffix",2,"Original","styled");
 expect(inspect).toHaveBeenCalledOnce();
 await waitFor(()=>expect(preview).toHaveBeenCalledWith("text-old",0,expect.objectContaining({expectedText:"Original suffix",runs:[{styleId:0,text:"Original this suffix"}]})));
 expect(screen.getByTestId("sources")).toHaveTextContent("text-old");
 fireEvent.keyDown(await screen.findByRole("textbox",{name:"Paragraph text"}),{key:"Escape"});
 const restoredGroup=await screen.findByRole("dialog",{name:"Edit text together"});
 expect(within(restoredGroup).getByRole("alert")).toHaveTextContent(refusal);
 fireEvent.click(within(restoredGroup).getByRole("button",{name:"Back to Edit text"}));
 expect(field).toHaveValue("Original this");expect(field).toHaveFocus();
 expect([field.selectionStart,field.selectionEnd,field.selectionDirection]).toEqual([9,13,"backward"]);
});
it("keeps Edit text active after Apply and through Undo/Redo for the next existing-text edit",async()=>{
 await open();await edit();await waitFor(()=>expect(screen.getByTestId("sources")).toHaveTextContent("text-new"));
 expect(screen.getByRole("button",{name:"Edit text"})).toHaveAttribute("aria-pressed","true");
 fireEvent.click(screen.getByRole("button",{name:"Undo"}));expect(screen.getByTestId("sources")).toHaveTextContent("text-old");
 expect(screen.getByRole("button",{name:"Edit text"})).toHaveAttribute("aria-pressed","true");
 fireEvent.click(screen.getByRole("button",{name:"Redo"}));expect(screen.getByTestId("sources")).toHaveTextContent("text-new");
 expect(screen.getByRole("button",{name:"Edit text"})).toHaveAttribute("aria-pressed","true");
 fireEvent.click(screen.getByRole("button",{name:"Select"}));expect(screen.getByRole("button",{name:"Select"})).toHaveClass("active");
 expect(screen.getByRole("button",{name:"Edit text"})).toHaveAttribute("aria-pressed","false");
});
it.each(["uniform","styled"])("applies the %s paragraph as one undo step and retains its source for redo",async mode=>{
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"renderPagePlan").mockResolvedValue("data:image/png;base64,COMPOSED");
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"listTextRuns").mockResolvedValue({runs:[run]});
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"inspectTextParagraph").mockResolvedValue({objectIndices:[2],text:"Original",fontName:"Helvetica",fontSize:12,bounds:{x:30,y:40,width:180,height:50}});
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"previewTextParagraph").mockResolvedValue({id:"text-new",name:"Page.pdf",pages:[{width:300,height:400}]});
 if(mode==="uniform")nativeAdapter.suggestStyledParagraph=undefined;
 else {
  vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"suggestStyledParagraph").mockResolvedValue({objectIndices:[2],text:"Original",runs:[{text:"Original",styleId:0}],styles:[{styleId:0,objectIndices:[2],fontName:"Helvetica",fontDisplayName:null,fontSize:12,color:"#000000",isEmbedded:false}],bounds:{x:30,y:40,width:180,height:50},alignment:null,lineSpacing:null});
  vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"previewStyledParagraph").mockResolvedValue({id:"text-new",name:"Page.pdf",pages:[{width:300,height:400}]});
 }
 await open();fireEvent.click(screen.getByRole("button",{name:"Choose existing run"}));fireEvent.click(screen.getByRole("button",{name:"Edit paragraph…"}));
 if(mode==="uniform"){
  await waitFor(()=>expect(screen.getByRole("button",{name:"Check selection"})).toBeEnabled());fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
  fireEvent.change(await screen.findByRole("textbox",{name:"Paragraph text"}),{target:{value:"New paragraph"}});
 }else {
  const input=await screen.findByRole("textbox",{name:"Paragraph text"});input.focus();fireEvent.keyDown(input,{key:"a",ctrlKey:true});act(()=>input.dispatchEvent(new InputEvent("beforeinput",{bubbles:true,cancelable:true,inputType:"insertText",data:"New paragraph"})));
 }
 expect(screen.getByRole("button",{name:"Save a copy"})).toBeDisabled();
 fireEvent.click(screen.getByRole("button",{name:"Preview paragraph"}));fireEvent.load(await screen.findByTestId("edited-paragraph-raster"));await waitFor(()=>expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled());
 if(mode==="styled"){expect(nativeAdapter.previewTextParagraph).not.toHaveBeenCalled();expect(nativeAdapter.previewStyledParagraph).toHaveBeenCalledWith("text-old",0,expect.objectContaining({expectedText:"Original",runs:[{text:"New paragraph",styleId:0}]}));}
 expect(screen.getByTestId("sources")).toHaveTextContent("text-old");
 fireEvent.click(screen.getByRole("button",{name:"Apply paragraph"}));
 await waitFor(()=>expect(screen.getByTestId("sources")).toHaveTextContent("text-new"));
 expect(nativeAdapter.closeDocument).not.toHaveBeenCalledWith("text-new");
 fireEvent.click(screen.getByRole("button",{name:"Undo"}));expect(screen.getByTestId("sources")).toHaveTextContent("text-old");expect(screen.getByRole("button",{name:"Undo"})).toBeDisabled();
 fireEvent.click(screen.getByRole("button",{name:"Redo"}));expect(screen.getByTestId("sources")).toHaveTextContent("text-new");
 fireEvent.click(screen.getByRole("button",{name:"Save a copy"}));await waitFor(()=>expect(nativeAdapter.exportPdf).toHaveBeenCalled());
 expect(vi.mocked(nativeAdapter.exportPdf).mock.calls[0][0][0].sourceId).toBe("text-new");
 expect(vi.mocked(nativeAdapter.exportPdf).mock.calls[0][0][0].overlays).toEqual([expect.objectContaining({id:"note",text:"Keep note"})]);
 expect(nativeAdapter.renderPagePlan).toHaveBeenCalledWith(expect.objectContaining({sourceId:"text-old",rotation:0,overlays:[expect.objectContaining({id:"note"})]}),600);
 expect(nativeAdapter.renderPagePlan).toHaveBeenCalledWith(expect.objectContaining({sourceId:"text-new",rotation:0,overlays:[expect.objectContaining({id:"note"})]}),600);
});
async function groupEdit(){
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"listTextRuns").mockResolvedValue({runs:[run,{...run,objectIndex:3,text:" suffix"}]});
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"inspectTextGroup").mockResolvedValue({objectIndices:[2,3],text:"Original suffix",fontName:"Helvetica",fontSize:12});
 await open();fireEvent.click(screen.getByRole("button",{name:"Choose existing run"}));
 fireEvent.click(screen.getByRole("button",{name:"Edit together…"}));
 fireEvent.click(await screen.findByRole("checkbox",{name:"suffix"}));fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
 const input=await screen.findByRole("textbox",{name:"Replacement text"});fireEvent.change(input,{target:{value:"New"}});
 return input;
}
it("applies an explicit group as one source change and one undo while blocking workspace actions",async()=>{
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"replaceTextGroup").mockResolvedValue({id:"text-new",name:"Page.pdf",pages:[{width:300,height:400}]});
 await groupEdit();
 expect(screen.getByRole("button",{name:"Settings"})).toBeDisabled();expect(screen.getByRole("tab",{name:"Editable.pdf"})).toBeDisabled();expect(screen.getByRole("button",{name:"Close Editable.pdf"})).toBeDisabled();expect(screen.getByRole("button",{name:"Open"})).toBeDisabled();
 expect(screen.getByRole("button",{name:"Save a copy"})).toBeDisabled();expect(screen.getByRole("button",{name:"Rotate"})).toBeDisabled();
 fireEvent.keyDown(window,{key:"o",ctrlKey:true});expect(nativeAdapter.openPdf).toHaveBeenCalledTimes(1);
 fireEvent.click(screen.getByRole("button",{name:"Apply changes"}));await waitFor(()=>expect(screen.getByTestId("sources")).toHaveTextContent("text-new"));
 expect(nativeAdapter.replaceTextGroup).toHaveBeenCalledWith("text-old",0,[2,3],"Original suffix","New");expect(nativeAdapter.replaceText).not.toHaveBeenCalled();
 expect(screen.getByRole("button",{name:"Edit text"})).toHaveAttribute("aria-pressed","true");
 fireEvent.click(screen.getByRole("button",{name:"Undo"}));expect(screen.getByTestId("sources")).toHaveTextContent("text-old");expect(screen.getByRole("button",{name:"Undo"})).toBeDisabled();
});
it("does not reopen a cancelled group when nearby text finishes loading",async()=>{
 let resolve!:(value:any)=>void;
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"listTextRuns").mockImplementation(()=>new Promise(done=>{resolve=done;}));
 await open();fireEvent.click(screen.getByRole("button",{name:"Choose existing run"}));fireEvent.click(screen.getByRole("button",{name:"Edit together…"}));
 expect(screen.getByText("Loading nearby text…")).toHaveAttribute("role","status");fireEvent.click(screen.getByRole("button",{name:"Cancel"}));
 await act(async()=>resolve({runs:[run,{...run,objectIndex:3,text:" suffix"}]}));
 expect(screen.queryByRole("dialog")).not.toBeInTheDocument();expect(screen.getByTestId("sources")).toHaveTextContent("text-old");expect(nativeAdapter.replaceText).not.toHaveBeenCalled();
});
it("keeps a rejected group draft and releases a late group source after unmount",async()=>{
 const replace=vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"replaceTextGroup").mockRejectedValueOnce(new Error("Group text does not fit"));
 const input=await groupEdit();fireEvent.click(screen.getByRole("button",{name:"Apply changes"}));await screen.findByText("Group text does not fit");expect(input).toHaveValue("New");
 let resolve!:(value:any)=>void;replace.mockImplementation(()=>new Promise(done=>{resolve=done;}));
 fireEvent.click(screen.getByRole("button",{name:"Apply changes"}));expect(screen.getByRole("button",{name:"Cancel"})).toBeDisabled();
 cleanup();await act(async()=>resolve({id:"text-new",name:"Page.pdf",pages:[{width:300,height:400}]}));
 await waitFor(()=>expect(nativeAdapter.closeDocument).toHaveBeenCalledWith("text-new"));
});
it("uses changed source bytes for save/search/undo and releases every owned version on close",async()=>{
 await open();fireEvent.click(screen.getByRole("button",{name:"Rotate"}));fireEvent.click(screen.getByRole("button",{name:"Duplicate"}));
 await edit();await waitFor(()=>expect(screen.getByTestId("sources")).toHaveTextContent("text-new,text-old"));
 expect(nativeAdapter.replaceText).toHaveBeenCalledWith("text-old",0,2,"Original","New");
 fireEvent.click(screen.getByRole("button",{name:"Save a copy"}));await waitFor(()=>expect(nativeAdapter.exportPdf).toHaveBeenCalled());
 const pages=vi.mocked(nativeAdapter.exportPdf).mock.calls[0][0];expect(pages[0]).toMatchObject({sourceId:"text-new",rotation:90,overlays:[{id:"note",text:"Keep note"}]});expect(pages[1].sourceId).toBe("text-old");
 fireEvent.click(screen.getByRole("button",{name:"Find"}));fireEvent.change(screen.getByRole("searchbox"),{target:{value:"New"}});await screen.findByText("1 of 1");
 fireEvent.click(screen.getByRole("button",{name:"Undo"}));await waitFor(()=>expect(screen.getByTestId("sources")).toHaveTextContent("text-old,text-old"));await screen.findByText("No matches");
 fireEvent.click(screen.getByRole("button",{name:"Redo"}));await screen.findByText("1 of 1");
 fireEvent.click(screen.getByRole("button",{name:"Close Editable.pdf"}));await waitFor(()=>expect(nativeAdapter.closeDocument).toHaveBeenCalledWith("text-old"));expect(nativeAdapter.closeDocument).toHaveBeenCalledWith("text-new");
});
it("keeps typed replacement after native rejection and blocks workspace changes during apply",async()=>{
 let reject!:(error:Error)=>void;vi.mocked(nativeAdapter.replaceText!).mockImplementation(()=>new Promise((_resolve,fail)=>{reject=fail;}));
 await open();await edit();expect(screen.getByRole("button",{name:"Undo"})).toBeDisabled();expect(screen.getByRole("button",{name:"Cancel"})).toBeDisabled();
 fireEvent.keyDown(screen.getByRole("dialog"),{key:"Escape"});expect(screen.getByRole("dialog")).toBeInTheDocument();
 await act(async()=>reject(new Error("Replacement does not fit")));await screen.findByText(/Replacement does not fit/);expect(screen.getByRole("textbox",{name:"Replacement text"})).toHaveValue("New");
 fireEvent.click(screen.getByRole("button",{name:"Cancel"}));expect(screen.getByTestId("sources")).toHaveTextContent("text-old");expect(screen.queryByLabelText("Unsaved changes")).not.toBeInTheDocument();
});
it("releases a late derived source if the workspace unmounts while native editing finishes",async()=>{
 let resolve!:(value:any)=>void;vi.mocked(nativeAdapter.replaceText!).mockImplementation(()=>new Promise(done=>{resolve=done;}));await open();await edit();cleanup();await act(async()=>resolve({id:"text-new",name:"Page.pdf",pages:[{width:300,height:400}]}));await waitFor(()=>expect(nativeAdapter.closeDocument).toHaveBeenCalledWith("text-new"));
});
