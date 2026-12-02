import {act,cleanup,fireEvent,render,screen,waitFor,within} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import {App} from "../src/App";

const recovery=vi.hoisted(()=>({ready:true,checkpoint:vi.fn().mockResolvedValue(undefined)}));
vi.mock("../src/editor/useWorkspaceRecovery",()=>({useWorkspaceRecovery:()=>recovery}));
vi.mock("../src/components/DocumentViewport",()=>({DocumentViewport:()=>null}));
vi.mock("@tauri-apps/api/window",()=>({getCurrentWindow:()=>({onCloseRequested:async()=>()=>{}})}));
afterEach(()=>{cleanup();vi.unstubAllGlobals();vi.restoreAllMocks();localStorage.clear();recovery.ready=true;});

const opened=(id:string,name:string)=>({status:"opened",document:{id,name,pages:[{width:300,height:400}]}});
const first=opened("first","First.pdf"),second=opened("second","Second.pdf");
function install(){
 const calls=vi.fn<(command:string,args?:unknown)=>Promise<unknown>>();
 calls.mockResolvedValue(undefined);
 vi.stubGlobal("__TAURI_INTERNALS__",{invoke:calls});
 return calls;
}
function launch(){
 render(<App initialDemo={false}/>);
 fireEvent.click(screen.getByRole("button",{name:"Open PDFs…"}));
}

it("opens launch files after recovery through the native batch and password flow",async()=>{
 const invoke=install();
 let step=0;
 invoke.mockImplementation(async command=>{
  if(command==="startup_pdf_batch_pending")return true;
  if(command==="take_startup_pdf_batch")return {batchId:"startup",count:3};
  if(command==="open_pdf_batch_next"){
   if(++step===1)return first;
   if(step===2)return {status:"passwordRequired",challengeId:"startup-password",name:"Locked.pdf",incorrect:false};
   return second;
  }
 });
 recovery.ready=false;
 const view=render(<App initialDemo={false}/>);
 expect(invoke.mock.calls.some(([name])=>name==="take_startup_pdf_batch")).toBe(false);
 recovery.ready=true;
 view.rerender(<App initialDemo={false}/>);
 const prompt=await screen.findByRole("dialog",{name:"Open protected PDF"});
 expect(prompt).toHaveTextContent("PDF 2 of 3");
 expect(screen.getByRole("tab",{name:"First.pdf"})).toBeVisible();
 fireEvent.click(within(prompt).getByRole("button",{name:"Skip PDF"}));
 await screen.findByRole("tab",{name:"Second.pdf",selected:true});
 expect(screen.getAllByRole("tab")).toHaveLength(2);
 expect(invoke.mock.calls.filter(([name])=>name==="take_startup_pdf_batch")).toHaveLength(1);
 expect(invoke.mock.calls.some(([name])=>name==="pick_pdf_batch")).toBe(false);
 expect(invoke).toHaveBeenCalledWith("release_pdf_batch",{batchId:"startup"},undefined);
});

it("opens selected files as separate tabs and continues past an unreadable PDF",async()=>{
 const invoke=install();
 let step=0;
 invoke.mockImplementation(async(command)=>{
  if(command==="pick_pdf_batch")return {batchId:"selection",count:3};
  if(command==="open_pdf_batch_next"){
   if(++step===1)return first;
   if(step===2)throw new Error("Broken.pdf could not be read");
   return second;
  }
 });
 launch();
 await screen.findByRole("tab",{name:"Second.pdf",selected:true});
 expect(screen.getAllByRole("tab")).toHaveLength(2);
 expect(screen.getByRole("tab",{name:"First.pdf"})).toBeVisible();
 expect(await screen.findByText(/Broken.pdf could not be read/)).toBeVisible();
 expect(invoke.mock.calls.filter(([name])=>name==="open_pdf_batch_next")).toHaveLength(3);
 expect(invoke).toHaveBeenCalledWith("release_pdf_batch",{batchId:"selection"},undefined);
});

it("retains already opened tabs while releasing a late result after cancellation",async()=>{
 const invoke=install();
 let finish!:(value:unknown)=>void,step=0;
 invoke.mockImplementation(async(command)=>{
  if(command==="pick_pdf_batch")return {batchId:"pending",count:3};
  if(command==="open_pdf_batch_next")return ++step===1?first:new Promise(resolve=>{finish=resolve;});
 });
 launch();
 await screen.findByRole("tab",{name:"First.pdf"});
 await waitFor(()=>expect(finish).toBeTypeOf("function"));
 fireEvent.click(screen.getByRole("button",{name:"Cancel opening"}));
 await waitFor(()=>expect(screen.getByRole("button",{name:"Open PDFs…"})).toBeEnabled());
 await act(async()=>finish(second));
 await waitFor(()=>expect(invoke.mock.calls.some(([name,args])=>name==="close_document"&&(args as {sourceId?:string})?.sourceId==="second")).toBe(true));
 expect(screen.getAllByRole("tab")).toHaveLength(1);
 expect(invoke.mock.calls.filter(([name])=>name==="open_pdf_batch_next")).toHaveLength(2);
});

it("uses the existing password prompt before advancing to the next selected PDF",async()=>{
 const invoke=install();
 let step=0;
 invoke.mockImplementation(async(command)=>{
  if(command==="pick_pdf_batch")return {batchId:"locked",count:2};
  if(command==="open_pdf_batch_next")return ++step===1?
   {status:"passwordRequired",challengeId:"challenge",name:"First.pdf",incorrect:false}:second;
  if(command==="submit_open_password")return first;
 });
 launch();
 const field=await screen.findByLabelText("PDF password");
 expect(step).toBe(1);
 fireEvent.change(field,{target:{value:"fixture-password"}});
 fireEvent.click(screen.getByRole("button",{name:"Open PDF"}));
 await screen.findByRole("tab",{name:"Second.pdf",selected:true});
 expect(screen.getByRole("tab",{name:"First.pdf"})).toBeVisible();
 expect(step).toBe(2);
});

it("releases a native selection that arrives after cancelling the picker",async()=>{
 const invoke=install();let finish!:(value:unknown)=>void;
 invoke.mockImplementation(async command=>command==="pick_pdf_batch"?new Promise(resolve=>{finish=resolve;}):undefined);
 launch();
 await waitFor(()=>expect(finish).toBeTypeOf("function"));
 fireEvent.click(screen.getByRole("button",{name:"Cancel opening"}));
 await waitFor(()=>expect(screen.getByRole("button",{name:"Open PDFs…"})).toBeEnabled());
 await act(async()=>finish({batchId:"late-selection",count:1}));
 await waitFor(()=>expect(invoke).toHaveBeenCalledWith("release_pdf_batch",{batchId:"late-selection"},undefined));
 expect(invoke.mock.calls.some(([name])=>name==="open_pdf_batch_next")).toBe(false);
 expect(screen.queryByRole("tab")).toBeNull();
});

it("skips a locked PDF and waits for its challenge cleanup before opening the next file",async()=>{
 const invoke=install();let step=0,release!:(value:unknown)=>void;
 invoke.mockImplementation(async command=>{
  if(command==="pick_pdf_batch")return {batchId:"locked",count:2};
  if(command==="open_pdf_batch_next")return ++step===1?
   {status:"passwordRequired",challengeId:"skip-me",name:"First.pdf",incorrect:false}:second;
  if(command==="cancel_open_pdf")return new Promise(resolve=>{release=resolve;});
 });
 launch();
 const input=await screen.findByLabelText("PDF password");
 expect(screen.getByRole("dialog",{name:"Open protected PDF"})).toHaveTextContent("PDF 1 of 2");
 fireEvent.change(input,{target:{value:"unsubmitted"}});
 fireEvent.click(screen.getByRole("button",{name:"Skip PDF"}));
 await waitFor(()=>expect(release).toBeTypeOf("function"));
 expect(step).toBe(1);
 expect(invoke).toHaveBeenCalledWith("cancel_open_pdf",{challengeId:"skip-me"},undefined);
 expect(invoke.mock.calls.some(([name])=>name==="submit_open_password")).toBe(false);
 await act(async()=>release(undefined));
 await screen.findByRole("tab",{name:"Second.pdf",selected:true});
 expect(screen.queryByRole("tab",{name:"First.pdf"})).toBeNull();
 expect(await screen.findByText("Opened 1 PDF. Skipped 1 PDF.")).toBeVisible();
});

it("can cancel all remaining files from the batch password prompt",async()=>{
 const invoke=install();
 invoke.mockImplementation(async command=>{
  if(command==="pick_pdf_batch")return {batchId:"locked",count:2};
  if(command==="open_pdf_batch_next")return {status:"passwordRequired",challengeId:"skip-all",name:"First.pdf",incorrect:false};
 });
 launch();
 const prompt=await screen.findByRole("dialog",{name:"Open protected PDF"});
 fireEvent.click(within(prompt).getByRole("button",{name:"Cancel opening"}));
 expect(await screen.findByText("Opening cancelled.")).toBeVisible();
 await waitFor(()=>expect(invoke).toHaveBeenCalledWith("release_pdf_batch",{batchId:"locked"},undefined));
 expect(invoke.mock.calls.filter(([name])=>name==="open_pdf_batch_next")).toHaveLength(1);
 expect(screen.queryByRole("tab")).toBeNull();
});
