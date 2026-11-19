import {cleanup,fireEvent,render,screen,waitFor,within} from "@testing-library/react";
import {afterEach,beforeEach,expect,it,vi} from "vitest";
import {App} from "../src/App";
import {nativeAdapter} from "../src/editor/adapter";
import {clearRenderCache} from "../src/components/PageView";
import {splitPdfApi} from "../src/editor/pdf-split";
vi.mock("../src/editor/useWorkspaceRecovery",()=>({useWorkspaceRecovery:()=>({ready:true,checkpoint:vi.fn().mockResolvedValue(undefined)})}));
vi.mock("../src/components/DocumentViewport",()=>({DocumentViewport:(p:any)=><output data-testid="draft-pages">{JSON.stringify(p.pages)}</output>}));
beforeEach(()=>{localStorage.clear();Object.defineProperty(window,"__TAURI_INTERNALS__",{value:{invoke:vi.fn().mockResolvedValue(0),transformCallback:()=>0},configurable:true});vi.spyOn(nativeAdapter,"openPdf").mockResolvedValue({id:"organizer-source",name:"Pages.pdf",pages:[{width:300,height:400},{width:300,height:400},{width:300,height:400}],bookmarks:[{id:"b",title:"Second",level:0,destination:{kind:"array",value:[{kind:"page",value:"1"},{kind:"name",value:[70,105,116]}]}}]});vi.spyOn(nativeAdapter,"renderPage").mockResolvedValue("data:image/png;base64,AA");vi.spyOn(nativeAdapter as Required<Pick<typeof nativeAdapter,"renderPagePlan">>,"renderPagePlan").mockImplementation(async()=>"data:image/png;base64,AA");vi.spyOn(nativeAdapter,"closeDocument").mockResolvedValue();vi.spyOn(nativeAdapter,"exportPdf").mockResolvedValue("Selected.pdf");});
afterEach(()=>{cleanup();clearRenderCache(["organizer-source"]);vi.restoreAllMocks();delete(window as any).__TAURI_INTERNALS__;});
async function open(){render(<App initialDemo={false}/>);fireEvent.click(screen.getByRole("button",{name:"Open a PDF"}));await screen.findByRole("tab",{name:"Pages.pdf"});fireEvent.click(screen.getByRole("button",{name:"Organize pages"}));return screen.getByRole("dialog",{name:"Organize pages"});}
it.each(["apply","cancel"])("stages an imported PDF and retains only adopted sources on %s",async action=>{
 const organizer=within(await open());
 vi.mocked(nativeAdapter.openPdf).mockResolvedValueOnce({id:"donor-source",name:"Other.pdf",pages:[{width:300,height:400}]});
 fireEvent.click(organizer.getByRole("option",{name:"Page 2 of 3"}));
 fireEvent.click(organizer.getByRole("button",{name:"Insert PDF…"}));
 await organizer.findByRole("option",{name:"Page 3 of 4",selected:true});
 const current=()=>JSON.parse(screen.getByTestId("draft-pages").textContent!) as {sourceId:string;pageIndex:number}[];
 expect(current().map(page=>page.sourceId)).toEqual(Array(3).fill("organizer-source"));
 fireEvent.click(organizer.getByRole("button",{name:"Undo page action"}));
 expect(organizer.queryByRole("option",{name:"Page 3 of 4"})).not.toBeInTheDocument();
 expect(nativeAdapter.closeDocument).not.toHaveBeenCalledWith("donor-source");
 fireEvent.click(organizer.getByRole("button",{name:"Redo page action"}));
 expect(organizer.getByRole("option",{name:"Page 3 of 4",selected:true})).toBeVisible();
 fireEvent.click(organizer.getByRole("button",{name:action==="apply"?"Apply arrangement":"Cancel"}));
 await waitFor(()=>expect(screen.queryByRole("dialog",{name:"Organize pages"})).not.toBeInTheDocument());
 if(action==="cancel"){
  await waitFor(()=>expect(nativeAdapter.closeDocument).toHaveBeenCalledWith("donor-source"));
  expect(current()).toHaveLength(3);expect(screen.getByRole("button",{name:"Undo"})).toBeDisabled();
 }else{
  expect(current().map(page=>[page.sourceId,page.pageIndex])).toEqual([
   ["organizer-source",0],["organizer-source",1],["donor-source",0],["organizer-source",2],
  ]);
  expect(nativeAdapter.closeDocument).not.toHaveBeenCalledWith("donor-source");
  fireEvent.click(screen.getByRole("button",{name:"Undo"}));expect(current()).toHaveLength(3);
  expect(nativeAdapter.closeDocument).not.toHaveBeenCalledWith("donor-source");
 }
});
it("releases imports when a new action discards their redo branch",async()=>{
 const organizer=within(await open());
 vi.mocked(nativeAdapter.openPdf).mockResolvedValueOnce({id:"donor-source",name:"Other.pdf",pages:[{width:300,height:400}]});
 fireEvent.click(organizer.getByRole("button",{name:"Insert PDF…"}));
 await organizer.findByRole("option",{name:"Page 2 of 4",selected:true});
 fireEvent.click(organizer.getByRole("button",{name:"Undo page action"}));
 expect(nativeAdapter.closeDocument).not.toHaveBeenCalledWith("donor-source");
 fireEvent.click(organizer.getByRole("button",{name:"Rotate right"}));
 await waitFor(()=>expect(nativeAdapter.closeDocument).toHaveBeenCalledWith("donor-source"));
 expect(organizer.getByRole("button",{name:"Redo page action"})).toBeDisabled();
 fireEvent.click(organizer.getByRole("button",{name:"Apply arrangement"}));
 expect(vi.mocked(nativeAdapter.closeDocument).mock.calls.filter(([id])=>id==="donor-source")).toHaveLength(1);
});
it("splits checked draft pages in their current order and returns to the unapplied organizer",async()=>{
 vi.spyOn(splitPdfApi,"register").mockResolvedValue("organizer-split");
 vi.spyOn(splitPdfApi,"cancel").mockResolvedValue(false);
 const split=vi.spyOn(splitPdfApi,"start").mockResolvedValue({folder:"C:/exports/Folio split-1",count:2});
 const organizer=within(await open());
 fireEvent.click(organizer.getByRole("button",{name:"Move to end"}));
 const range=organizer.getByRole("textbox",{name:"Pages to select"});
 fireEvent.change(range,{target:{value:"1, 3"}});fireEvent.keyDown(range,{key:"Enter"});
 fireEvent.click(organizer.getByRole("button",{name:"Rotate right"}));
 fireEvent.click(organizer.getByRole("button",{name:"Split selected pages…"}));
 const options=within(screen.getByRole("dialog",{name:"Split PDF"}));
 expect(screen.getAllByRole("dialog")).toHaveLength(1);
 expect(options.getByRole("columnheader",{name:"Draft pages"})).toBeVisible();
 expect(options.getByRole("row",{name:"part-0002.pdf 2 3"})).toBeVisible();
 fireEvent.click(options.getByRole("button",{name:"Cancel"}));
 expect(screen.getByRole("dialog",{name:"Organize pages"})).toBeVisible();
 fireEvent.click(organizer.getByRole("button",{name:"Split selected pages…"}));
 fireEvent.click(screen.getByRole("button",{name:"Choose folder and split…"}));
 expect(await screen.findByText(/Split 2 selected pages into 2 PDFs/)).toBeVisible();
 const request=split.mock.lastCall?.[1];
 expect(request?.pages.map(page=>[page.pageIndex,page.rotation])).toEqual([[1,90],[0,90]]);
 expect(request?.parts).toEqual([{start:0,end:1},{start:1,end:2}]);
 expect(request?.bookmarks?.map(bookmark=>bookmark.title)).toEqual(["Second"]);
 expect(organizer.getByText("2 of 3 pages selected")).toBeVisible();
 expect(organizer.getByRole("button",{name:"Apply arrangement"})).toBeEnabled();
 expect(JSON.parse(screen.getByTestId("draft-pages").textContent!).map((page:{pageIndex:number;rotation:number})=>[page.pageIndex,page.rotation])).toEqual([[0,0],[1,0],[2,0]]);
 fireEvent.click(organizer.getByRole("button",{name:"Cancel"}));
 expect(screen.getByRole("button",{name:"Undo"})).toBeDisabled();
});
it("keeps draft actions private until Apply then makes one document Undo step",async()=>{const dialog=await open();fireEvent.click(within(dialog).getByRole("option",{name:"Page 3 of 3"}),{ctrlKey:true});fireEvent.click(within(dialog).getByRole("button",{name:"Rotate right"}));fireEvent.click(within(dialog).getByRole("button",{name:"Move to end"}));expect(JSON.parse(screen.getByTestId("draft-pages").textContent!).map((p:any)=>p.pageIndex)).toEqual([0,1,2]);fireEvent.click(within(dialog).getByRole("button",{name:"Apply arrangement"}));expect(JSON.parse(screen.getByTestId("draft-pages").textContent!).map((p:any)=>[p.pageIndex,p.rotation])).toEqual([[1,0],[0,90],[2,90]]);expect(screen.getByLabelText("Unsaved changes")).toBeTruthy();fireEvent.click(screen.getByRole("button",{name:"Undo"}));expect(JSON.parse(screen.getByTestId("draft-pages").textContent!).map((p:any)=>[p.pageIndex,p.rotation])).toEqual([[0,0],[1,0],[2,0]]);expect(screen.getByRole("button",{name:"Undo"})).toBeDisabled();});
it("extracts the selected draft with filtered bookmarks and Cancel preserves the parent",async()=>{const dialog=await open();fireEvent.click(within(dialog).getByRole("option",{name:"Page 2 of 3"}));fireEvent.click(within(dialog).getByRole("button",{name:"Rotate right"}));fireEvent.click(within(dialog).getByRole("button",{name:"Extract selected…"}));await screen.findByText(/Extracted 1 page/);expect(nativeAdapter.exportPdf).toHaveBeenCalledOnce();const[pages,options]=vi.mocked(nativeAdapter.exportPdf).mock.calls[0];expect(pages.map(p=>[p.pageIndex,p.rotation])).toEqual([[1,90]]);expect(options?.bookmarks?.map(b=>b.title)).toEqual(["Second"]);fireEvent.click(within(dialog).getByRole("button",{name:"Cancel"}));await waitFor(()=>expect(screen.queryByRole("dialog")).toBeNull());expect(screen.queryByLabelText("Unsaved changes")).toBeNull();expect(screen.getByRole("button",{name:"Undo"})).toBeDisabled();});
