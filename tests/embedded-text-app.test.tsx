import {act,cleanup,fireEvent,render,screen,waitFor,within} from "@testing-library/react";
import {afterEach,beforeEach,expect,it,vi} from "vitest";
import {App} from "../src/App";
import {nativeAdapter} from "../src/editor/adapter";
import {fontApi,flushFontReleases} from "../src/editor/custom-fonts";
import type {EditableTextRun} from "../src/editor/types";
const run={objectIndex:1,text:"Original",fontName:"ABCDEF+Subset",fontSize:12,bounds:{x:30,y:40,width:90,height:14},supported:true,isEmbedded:true,canSubstitute:true};
let selectedRun:EditableTextRun=run;
const id="f".repeat(64),info={id,name:"Full Serif",weight:400,italic:false,coverage:[[32,126],[233,233]] as [number,number][]};
vi.mock("../src/components/DocumentViewport",()=>({DocumentViewport:(props:any)=><div><output data-testid="source">{props.pages[0].sourceId}</output><button onClick={()=>props.onEditText(props.pages[0].id,selectedRun)}>Select embedded run</button></div>}));
beforeEach(()=>{
 selectedRun=run;
 localStorage.clear();vi.stubGlobal("FontFace",class{load(){return Promise.resolve(this);}});Object.defineProperty(document,"fonts",{configurable:true,value:{add:vi.fn(),delete:vi.fn()}});
 vi.spyOn(fontApi,"listInstalled").mockResolvedValue([{id:"installed",name:info.name,supported:true}]);vi.spyOn(fontApi,"loadInstalled").mockResolvedValue(info);vi.spyOn(fontApi,"info").mockResolvedValue(info);vi.spyOn(fontApi,"bytes").mockResolvedValue(new Uint8Array([1,2]).buffer);vi.spyOn(fontApi,"release").mockResolvedValue();
 vi.spyOn(nativeAdapter,"openPdf").mockResolvedValue({id:"original",name:"Subset.pdf",pages:[{width:300,height:400}]});vi.spyOn(nativeAdapter,"renderPage").mockResolvedValue("data:image/png;base64,");vi.spyOn(nativeAdapter,"closeDocument").mockResolvedValue();vi.spyOn(nativeAdapter,"exportPdf").mockResolvedValue("Saved.pdf");
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"replaceTextOccurrence").mockResolvedValue({document:{id:"derived",name:"Page.pdf",pages:[{width:300,height:400}]},pageIndices:[0]});
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"renderPagePlan").mockResolvedValue("data:image/png;base64,AA");
});
afterEach(async()=>{cleanup();await act(async()=>{await Promise.resolve();await flushFontReleases();});vi.restoreAllMocks();vi.unstubAllGlobals();});
async function open(){render(<App initialDemo={false}/>);fireEvent.click(screen.getByRole("button",{name:"Open a PDF"}));await screen.findByRole("tab",{name:"Subset.pdf"});fireEvent.click(screen.getByRole("button",{name:"Edit text"}));fireEvent.click(screen.getByRole("button",{name:"Select embedded run"}));fireEvent.change(screen.getByRole("textbox",{name:"Replacement text"}),{target:{value:"New café"}});}
async function substitute(){fireEvent.click(screen.getByRole("button",{name:"Choose substitute font…"}));fireEvent.click(await screen.findByRole("button",{name:"Full Serif"}));await waitFor(()=>expect(screen.getByRole("button",{name:"Apply font"})).toBeEnabled());fireEvent.click(screen.getByRole("button",{name:"Apply font"}));}
it.each([false,true])("checks a substitute before adopting its source (original unsupported=%s)",async unsupported=>{
 if(unsupported)selectedRun={...run,supported:false,reason:"The original PDF font has no verified encoding."};
 else vi.mocked(nativeAdapter.replaceTextOccurrence!).mockRejectedValueOnce(new Error("The embedded font has no verified glyph for U+00E9 (é). Choose an explicit substitute font to use this character."));
 await open();
 if(unsupported){expect(screen.getByText(selectedRun.reason!)).toBeVisible();expect(screen.getByRole("button",{name:"Apply changes"})).toBeDisabled();}
 else{fireEvent.click(screen.getByRole("button",{name:"Apply changes"}));await screen.findByRole("alert");}
 const draft=screen.getByRole<HTMLInputElement>("textbox",{name:"Replacement text"});draft.setSelectionRange(4,8,"backward");
 await substitute();expect(screen.queryByRole("alert")).not.toBeInTheDocument();expect(fontApi.release).not.toHaveBeenCalled();
 const apply=screen.getByRole("button",{name:"Apply changes"});expect(apply).toBeDisabled();
 const image=await screen.findByAltText("Rendered PDF page with replacement text");
 expect(draft).toHaveValue("New café");expect([draft.selectionStart,draft.selectionEnd,draft.selectionDirection]).toEqual([4,8,"backward"]);
 expect(screen.getByRole("checkbox",{name:"Preview as you edit"})).not.toBeChecked();
 expect(screen.getByTestId("source")).toHaveTextContent("original");expect(apply).toBeDisabled();
 fireEvent.load(image);expect(apply).toBeEnabled();fireEvent.click(apply);
 await waitFor(()=>expect(screen.getByTestId("source")).toHaveTextContent("derived"));expect(nativeAdapter.replaceTextOccurrence).toHaveBeenLastCalledWith("original",[0],0,1,"Original","New café",id);await waitFor(()=>expect(fontApi.release).toHaveBeenCalledWith(id));
 expect(nativeAdapter.replaceTextOccurrence).toHaveBeenCalledTimes(unsupported?1:2);
 fireEvent.click(screen.getByRole("button",{name:"Undo"}));expect(screen.getByTestId("source")).toHaveTextContent("original");fireEvent.click(screen.getByRole("button",{name:"Redo"}));expect(screen.getByTestId("source")).toHaveTextContent("derived");
 fireEvent.click(screen.getByRole("button",{name:"Save a copy"}));await waitFor(()=>expect(nativeAdapter.exportPdf).toHaveBeenCalled());expect(vi.mocked(nativeAdapter.exportPdf).mock.calls[0][0][0].sourceId).toBe("derived");
});
it("requires a visible substitute preview after discarding an image that failed to load",async()=>{
 const replace=vi.mocked(nativeAdapter.replaceTextOccurrence!);
 replace.mockRejectedValueOnce(new Error("The embedded font has no verified glyph for U+00E9 (é). Choose an explicit substitute font to use this character."))
  .mockResolvedValueOnce({document:{id:"failed-preview",name:"Page.pdf",pages:[{width:300,height:400}]},pageIndices:[0]});
 await open();
 const apply=screen.getByRole("button",{name:"Apply changes"});
 fireEvent.click(apply);
 expect(await screen.findByRole("alert")).toHaveTextContent("U+00E9");
 await substitute();
 fireEvent.error(await screen.findByAltText("Rendered PDF page with replacement text"));
 expect(apply).toBeDisabled();
 fireEvent.click(screen.getByRole("button",{name:"Discard preview"}));
 const draft=screen.getByRole("textbox",{name:"Replacement text"});
 expect(draft).toHaveValue("New café");
 expect(draft).toHaveFocus();
 expect(apply).toBeDisabled();
 const editor=screen.getByRole("dialog",{name:"Edit existing text"});
 expect(within(editor).getByRole("status")).toHaveTextContent("A page preview is required for this font change.");
 await waitFor(()=>expect(nativeAdapter.closeDocument).toHaveBeenCalledWith("failed-preview"));
 expect(screen.getByTestId("source")).toHaveTextContent("original");
 expect(fontApi.release).not.toHaveBeenCalled();

 fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
 const retried=await screen.findByAltText("Rendered PDF page with replacement text");
 expect(apply).toBeDisabled();
 fireEvent.load(retried);
 fireEvent.click(apply);
 await waitFor(()=>expect(screen.getByTestId("source")).toHaveTextContent("derived"));
 expect(replace).toHaveBeenLastCalledWith("original",[0],0,1,"Original","New café",id);
 expect(replace).toHaveBeenCalledTimes(3);
});
it("requires a fresh substitute-font preview when a reviewed draft changes",async()=>{
 selectedRun={...run,supported:false,reason:"The original PDF font has no verified encoding."};
 const replace=vi.mocked(nativeAdapter.replaceTextOccurrence!);
 replace.mockResolvedValueOnce({document:{id:"first-preview",name:"Page.pdf",pages:[{width:300,height:400}]},pageIndices:[0]});
 await open();
 await substitute();
 const apply=screen.getByRole("button",{name:"Apply changes"});
 fireEvent.load(await screen.findByAltText("Rendered PDF page with replacement text"));
 expect(apply).toBeEnabled();
 const draft=screen.getByRole("textbox",{name:"Replacement text"});
 fireEvent.change(draft,{target:{value:"Updated café"}});
 expect(apply).toBeDisabled();
 expect(replace).toHaveBeenCalledTimes(1);
 expect(screen.getByTestId("source")).toHaveTextContent("original");
 await waitFor(()=>expect(nativeAdapter.closeDocument).toHaveBeenCalledWith("first-preview"));

 fireEvent.keyDown(draft,{key:"Enter",ctrlKey:true});
 fireEvent.load(await screen.findByAltText("Rendered PDF page with replacement text"));
 expect(apply).toBeEnabled();
 fireEvent.keyDown(draft,{key:"Enter",ctrlKey:true,shiftKey:true});
 await waitFor(()=>expect(screen.getByTestId("source")).toHaveTextContent("derived"));
 expect(replace).toHaveBeenLastCalledWith("original",[0],0,1,"Original","Updated café",id);
 expect(replace).toHaveBeenCalledTimes(2);
});
it("cancels a chosen substitute without editing the PDF or leaking its font",async()=>{
 await open();await substitute();fireEvent.click(screen.getByRole("button",{name:"Cancel"}));expect(nativeAdapter.replaceTextOccurrence).not.toHaveBeenCalled();expect(screen.getByTestId("source")).toHaveTextContent("original");await waitFor(()=>expect(fontApi.release).toHaveBeenCalledWith(id));
});
