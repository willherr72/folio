import {act,cleanup,fireEvent,render,screen,waitFor,within} from "@testing-library/react";
import {afterEach,beforeEach,expect,it,vi} from "vitest";
import {App} from "../src/App";
import {nativeAdapter} from "../src/editor/adapter";
import {recoveryApi} from "../src/editor/recovery";
import {fontApi} from "../src/editor/custom-fonts";
import {clearSearchTextCache} from "../src/editor/search";
import type {PageText} from "../src/editor/types";

const nativeWindow=vi.hoisted(()=>({listen:vi.fn().mockResolvedValue(()=>{})}));
vi.mock("@tauri-apps/api/window",()=>({getCurrentWindow:()=>({onCloseRequested:nativeWindow.listen})}));
const originalByteRenderer = nativeAdapter.renderPageBytes;
beforeEach(()=>{
 // This suite supplies its own page image URLs.
 nativeAdapter.renderPageBytes = undefined;
 localStorage.clear();Object.defineProperty(window,"__TAURI_INTERNALS__",{configurable:true,value:{}});
 vi.spyOn(fontApi,"release").mockResolvedValue();vi.spyOn(recoveryApi,"load").mockResolvedValue(null);vi.spyOn(recoveryApi,"save").mockResolvedValue();vi.spyOn(recoveryApi,"clear").mockResolvedValue();
 vi.spyOn(nativeAdapter,"openPdf").mockResolvedValueOnce({id:"find-options-one",name:"Find One.pdf",pages:[{width:300,height:400}]}).mockResolvedValueOnce({id:"find-options-two",name:"Find Two.pdf",pages:[{width:300,height:400}]});
 vi.spyOn(nativeAdapter,"renderPage").mockResolvedValue("data:image/png;base64,");vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"renderPagePlan").mockResolvedValue("data:image/png;base64,");
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"getPageText").mockResolvedValue({characters:Array.from("foo Foo foobar foo",(text,index)=>({text,x:10+index*6,y:30,width:6,height:12}))});
 vi.spyOn(nativeAdapter,"closeDocument").mockResolvedValue();
});
afterEach(()=>{window.getSelection()?.removeAllRanges();cleanup();clearSearchTextCache(["find-options-one","find-options-two"]);delete (window as unknown as Record<string,unknown>).__TAURI_INTERNALS__;vi.restoreAllMocks();nativeAdapter.renderPageBytes = originalByteRenderer;});

async function openFindFixture() {
 render(<App initialDemo={false}/>);
 const open=screen.getByRole("button",{name:"Open a PDF"});
 await waitFor(()=>expect(open).toBeEnabled());
 fireEvent.click(open);
 await screen.findByRole("tab",{name:"Find One.pdf"});
}

async function selectFindPhrase() {
 const page=screen.getByLabelText("Page 1 container");
 const glyph=(index:number)=>page.querySelector(`[data-pdf-character="${index}"]`)?.firstChild;
 await waitFor(()=>expect(glyph(6)?.textContent).toBe("o"));
 const range=document.createRange();
 range.setStart(glyph(0)!,0);
 range.setEnd(glyph(6)!,1);
 const selection=window.getSelection()!;
 selection.removeAllRanges();
 selection.addRange(range);
}

it.each(["keyboard", "toolbar"])("opens Find with a selected PDF phrase from the %s", async entry => {
 await openFindFixture();
 await selectFindPhrase();
 if(entry==="keyboard")fireEvent.keyDown(window,{key:"f",ctrlKey:true});
 else fireEvent.click(screen.getByRole("button",{name:"Find"}));
 const find=screen.getByRole("searchbox") as HTMLInputElement;
 expect(find).toHaveValue("foo Foo");
 expect(find).toHaveFocus();
 expect([find.selectionStart,find.selectionEnd]).toEqual([0,7]);
 await screen.findByText("1 of 1");
});

it.each(["page", "Find field"])("uses the current query source for Ctrl+H from the %s",async entry=>{
 const replacementAdapter=nativeAdapter as Required<typeof nativeAdapter>;
 vi.spyOn(replacementAdapter,"beginWorkspaceReplacement").mockResolvedValue("selected-phrase-session");
 vi.spyOn(replacementAdapter,"releaseWorkspaceReplacement").mockResolvedValue();
 const plan=vi.spyOn(replacementAdapter,"planWorkspaceReplacement");
 await openFindFixture();
 fireEvent.keyDown(window,{key:"f",ctrlKey:true});
 const find=screen.getByRole("searchbox");
 fireEvent.change(find,{target:{value:"foobar"}});
 fireEvent.click(screen.getByRole("checkbox",{name:"Match case"}));
 if(entry==="page")fireEvent.keyDown(find,{key:"Escape"});
 await selectFindPhrase();
 fireEvent.keyDown(entry==="page"?screen.getByRole("main",{name:"Document"}):find,{key:"h",ctrlKey:true});
 const dialog=within(await screen.findByRole("dialog",{name:"Replace text"}));
 expect(dialog.getByLabelText("Find text")).toHaveValue(entry==="page"?"foo Foo":"foobar");
 expect(dialog.getByLabelText("Match case")).toBeChecked();
 await waitFor(()=>expect(dialog.getByRole("button",{name:"Check matches"})).toBeEnabled());
 expect(dialog.getByLabelText("Find text")).toHaveFocus();
 expect(dialog.getByRole("button",{name:"Preview replacements"})).toBeDisabled();
 expect(plan).not.toHaveBeenCalled();
});

it("shows partial Find results and wraps only after the remaining page is searched",async()=>{
 vi.mocked(nativeAdapter.openPdf).mockReset().mockResolvedValue({
  id:"find-options-one",name:"Find One.pdf",pages:[{width:300,height:400},{width:300,height:400}],
 });
 const text=(value:string):PageText=>({characters:Array.from(value,(text,index)=>({text,x:10+index*6,y:30,width:6,height:12}))});
 let finish!:(value:PageText)=>void;
 const pending=new Promise<PageText>(resolve=>{finish=resolve;});
 vi.mocked(nativeAdapter.getPageText!).mockImplementation((_id,index)=>index===0?Promise.resolve(text("foo foo")):pending);
 await openFindFixture();
 fireEvent.keyDown(window,{key:"f",ctrlKey:true});
 const find=screen.getByRole("searchbox");
 fireEvent.change(find,{target:{value:"foo"}});
 const next=screen.getByRole("button",{name:"Next match"});
 const previous=screen.getByRole("button",{name:"Previous match"});
 await screen.findByText("1 of 2 found · Searching…");
 expect(screen.getByRole("progressbar",{name:"Pages checked"})).toHaveAttribute("value","1");
 expect(screen.getByRole("progressbar",{name:"Pages checked"})).toHaveAttribute("max","2");
 expect(previous).toBeDisabled();
 fireEvent.keyDown(window,{key:"F3",shiftKey:true});
 expect(screen.getByText("1 of 2 found · Searching…")).toBeInTheDocument();
 fireEvent.click(next);
 expect(screen.getByText("2 of 2 found · Searching…")).toBeInTheDocument();
 expect(next).toBeDisabled();
 expect(screen.getByRole("button",{name:"Replace this match"})).toBeEnabled();
 fireEvent.keyDown(find,{key:"Enter"});
 fireEvent.keyDown(window,{key:"F3"});
 expect(screen.getByText("2 of 2 found · Searching…")).toBeInTheDocument();
 await act(async()=>finish(text("foo")));
 await screen.findByText("2 of 3");
 expect(screen.queryByRole("progressbar",{name:"Pages checked"})).not.toBeInTheDocument();
 expect(next).toBeEnabled();
 fireEvent.keyDown(find,{key:"Enter"});
 expect(screen.getByText("3 of 3")).toBeInTheDocument();
 fireEvent.keyDown(window,{key:"F3"});
 expect(screen.getByText("1 of 3")).toBeInTheDocument();
});

it("keeps the selected Find match when retry recovers an earlier page",async()=>{
 vi.mocked(nativeAdapter.openPdf).mockReset().mockResolvedValue({
  id:"find-options-one",name:"Find One.pdf",pages:[{width:300,height:400},{width:300,height:400}],
 });
 const text:PageText={characters:[{text:"foo",x:10,y:30,width:18,height:12}]};
 let recovered=false;
 vi.mocked(nativeAdapter.getPageText!).mockImplementation((_id,index)=>
  index===0&&!recovered?Promise.reject(new Error("Temporary text error")):Promise.resolve(text));
 await openFindFixture();
 fireEvent.keyDown(window,{key:"f",ctrlKey:true});
 const find=screen.getByRole("searchbox");
 fireEvent.change(find,{target:{value:"foo"}});
 const retry=await screen.findByRole("button",{name:"Retry failed pages"});
 expect(screen.getByRole("alert")).toHaveTextContent("Page 1: Temporary text error");
 expect(screen.getByText("1 of 1")).toBeInTheDocument();
 const activePage=()=>document.querySelector(".search-highlight.active")?.closest(".document-page");
 expect(activePage()).toBe(screen.getByLabelText("Page 2 container"));
 recovered=true;
 fireEvent.click(retry);
 await screen.findByText("2 of 2");
 expect(activePage()).toBe(screen.getByLabelText("Page 2 container"));
 expect(screen.queryByRole("button",{name:"Retry failed pages"})).not.toBeInTheDocument();
 expect(find).toHaveFocus();
 fireEvent.keyDown(find,{key:"Enter"});
 expect(screen.getByText("1 of 2")).toBeInTheDocument();
});

it("jumps directly to the first match on a page from the Find results",async()=>{
 vi.mocked(nativeAdapter.openPdf).mockReset().mockResolvedValue({
  id:"find-options-one",name:"Find One.pdf",
  pages:Array.from({length:3},()=>({width:300,height:400})),pageLabels:["i","ii","Appendix"],
 });
 const text=(value:string):PageText=>({characters:Array.from(value,(text,index)=>({text,x:10+index*6,y:30,width:6,height:12}))});
 vi.mocked(nativeAdapter.getPageText!).mockImplementation((_id,index)=>Promise.resolve(text(["foo","unrelated","foo foo"][index])));
 await openFindFixture();
 fireEvent.keyDown(window,{key:"f",ctrlKey:true});
 const find=screen.getByRole("searchbox",{name:"Find in document"});
 fireEvent.change(find,{target:{value:"foo"}});
 await screen.findByText("1 of 3");
 const show=screen.getByRole("button",{name:"Results by page"});
 show.focus();
 fireEvent.click(show);
 const dialog=within(await screen.findByRole("dialog",{name:"Find results by page"}));
 const filter=dialog.getByRole("searchbox",{name:"Filter by page number or label"});
 expect(filter).toHaveFocus();
 expect(dialog.getByRole("button",{name:/Page 1.*1 match/})).toHaveAttribute("aria-current","page");
 expect(dialog.queryByRole("button",{name:/Page 2/})).not.toBeInTheDocument();
 fireEvent.change(filter,{target:{value:"app"}});
 expect(dialog.queryByRole("button",{name:/Page 1/})).not.toBeInTheDocument();
 fireEvent.click(dialog.getByRole("button",{name:/Page 3.*Appendix.*2 matches/}));
 await screen.findByText("2 of 3");
 expect(screen.queryByRole("dialog",{name:"Find results by page"})).not.toBeInTheDocument();
 expect(find).toHaveValue("foo");
 await waitFor(()=>expect(show).toHaveFocus());
 fireEvent.keyDown(show,{key:"F3"});
 expect(screen.getByText("3 of 3")).toBeInTheDocument();
});

it("keeps flags and selected result per tab, resets after option edits and supports document F3 wrapping without dirtying PDFs",async()=>{
 render(<App initialDemo={false}/>);await waitFor(()=>expect(screen.getByRole("button",{name:"Open a PDF"})).toBeEnabled());
 fireEvent.click(screen.getByRole("button",{name:"Open a PDF"}));await screen.findByRole("tab",{name:"Find One.pdf"});
 fireEvent.keyDown(window,{key:"f",ctrlKey:true});fireEvent.change(screen.getByRole("searchbox"),{target:{value:"foo"}});await screen.findByText("1 of 4");
 fireEvent.keyDown(window,{key:"F3"});expect(screen.getByText("2 of 4")).toBeInTheDocument();
 fireEvent.click(screen.getByRole("checkbox",{name:"Match case"}));await screen.findByText("1 of 3");
 fireEvent.click(screen.getByRole("checkbox",{name:"Whole words"}));await screen.findByText("1 of 2");
 const input=screen.getByRole("searchbox")as HTMLInputElement;
 screen.getByRole("button",{name:"Find"}).focus();
 fireEvent.keyDown(window,{key:"f",ctrlKey:true});expect(input).toHaveFocus();expect([input.selectionStart,input.selectionEnd]).toEqual([0,3]);
 screen.getByRole("checkbox",{name:"Whole words"}).focus();
 fireEvent.keyDown(screen.getByRole("checkbox",{name:"Whole words"}),{key:"f",ctrlKey:true});expect(input).toHaveFocus();
 fireEvent.keyDown(screen.getByRole("searchbox"),{key:"F3",shiftKey:true});expect(screen.getByText("2 of 2")).toBeInTheDocument();
 fireEvent.keyDown(window,{key:"F3",isComposing:true});expect(screen.getByText("2 of 2")).toBeInTheDocument();
 fireEvent.click(screen.getByRole("button",{name:"Open"}));await screen.findByRole("tab",{name:"Find Two.pdf"});
 fireEvent.click(screen.getByRole("button",{name:"Find"}));expect(screen.getByRole("checkbox",{name:"Match case"})).not.toBeChecked();expect(screen.getByRole("checkbox",{name:"Whole words"})).not.toBeChecked();
 fireEvent.change(screen.getByRole("searchbox"),{target:{value:"Foo"}});await screen.findByText("1 of 4");
 fireEvent.keyDown(screen.getByRole("searchbox"),{key:"Tab",ctrlKey:true});expect(screen.getByRole("searchbox")).toHaveValue("foo");expect(screen.getByRole("checkbox",{name:"Match case"})).toBeChecked();expect(screen.getByRole("checkbox",{name:"Whole words"})).toBeChecked();await screen.findByText("2 of 2");
 fireEvent.keyDown(screen.getByRole("checkbox",{name:"Whole words"}),{key:"Escape"});expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole("button",{name:"Find"}));await screen.findByText("2 of 2");expect(screen.getByRole("searchbox")).toHaveFocus();
 expect(screen.queryByLabelText("Unsaved changes")).not.toBeInTheDocument();
});
