import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {recoveryApi} from "../src/editor/recovery";
import { App } from "../src/App";
import { nativeAdapter } from "../src/editor/adapter";
import { pdfSaveApi } from "../src/editor/pdf-save";
const nativeWindow = vi.hoisted(()=>({listen:vi.fn(),unlisten:vi.fn()}));
vi.mock("@tauri-apps/api/window",()=>({getCurrentWindow:()=>({onCloseRequested:nativeWindow.listen})}));
beforeEach(()=>{
  localStorage.clear(); vi.spyOn(recoveryApi,"load").mockResolvedValue(null); vi.spyOn(recoveryApi,"save").mockResolvedValue(); vi.spyOn(recoveryApi,"clear").mockResolvedValue();
  nativeWindow.listen.mockReset().mockResolvedValue(nativeWindow.unlisten);
  Object.defineProperty(window,"__TAURI_INTERNALS__",{configurable:true,value:{}});
});
afterEach(()=>{cleanup(); delete (window as unknown as Record<string,unknown>).__TAURI_INTERNALS__; vi.restoreAllMocks();});
it("protects unsaved edits in an inactive tab when the native window closes",async()=>{
  vi.spyOn(nativeAdapter,"openPdf").mockResolvedValueOnce({id:"one",name:"One.pdf",pages:[{width:300,height:400}]}).mockResolvedValueOnce({id:"two",name:"Two.pdf",pages:[{width:300,height:400}]});
  vi.spyOn(nativeAdapter,"renderPage").mockResolvedValue("data:image/png;base64,");
  vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"getPageText").mockResolvedValue({characters:[]});
  render(<App initialDemo={false}/>);
  await waitFor(()=>expect(screen.getByRole("button",{name:"Open a PDF"})).toBeEnabled());
  fireEvent.click(screen.getByRole("button",{name:"Open a PDF"}));
  await screen.findByRole("tab",{name:"One.pdf"});
  fireEvent.click(screen.getByRole("button",{name:"Rotate"}));
  fireEvent.click(screen.getByRole("button",{name:"Open"}));
  await screen.findByRole("tab",{name:"Two.pdf"});
  await waitFor(()=>expect(nativeWindow.listen).toHaveBeenCalledTimes(1));
  const event={preventDefault:vi.fn()};
  let closing:Promise<void> = Promise.resolve();
  act(()=>{closing=nativeWindow.listen.mock.calls[0][0](event);});
  expect(await screen.findByRole("dialog",{name:"Close Folio?"})).toHaveTextContent("unsaved changes in 1 document");
  fireEvent.click(screen.getByRole("button",{name:"Keep editing"}));
  await act(()=>closing);
  expect(event.preventDefault).toHaveBeenCalledTimes(1);
  expect(screen.getAllByRole("tab")).toHaveLength(2);
  fireEvent.click(screen.getByRole("tab",{name:"One.pdf"}));
  expect(screen.getByText("90° clockwise")).toBeInTheDocument();
});

async function openTwoEditedTabs(){
  vi.spyOn(nativeAdapter,"openPdf").mockResolvedValueOnce({id:"one",name:"One.pdf",pages:[{width:300,height:400}]})
    .mockResolvedValueOnce({id:"two",name:"Two.pdf",pages:[{width:500,height:700}]});
  vi.spyOn(nativeAdapter,"renderPage").mockResolvedValue("data:image/png;base64,");
  vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,"getPageText").mockResolvedValue({characters:[]});
  render(<App initialDemo={false}/>);
  await waitFor(()=>expect(screen.getByRole("button",{name:"Open a PDF"})).toBeEnabled());
  fireEvent.click(screen.getByRole("button",{name:"Open a PDF"}));
  await screen.findByRole("tab",{name:"One.pdf"});
  fireEvent.click(screen.getByRole("button",{name:"Rotate"}));
  fireEvent.click(screen.getByRole("button",{name:"Open"}));
  await screen.findByRole("tab",{name:"Two.pdf"});
  fireEvent.click(screen.getByRole("button",{name:"Rotate"}));
  await waitFor(()=>expect(screen.getAllByLabelText("Unsaved changes")).toHaveLength(2));
}

async function requestSaveAndClose(){
  const event={preventDefault:vi.fn()};
  let closing!:Promise<void>;
  act(()=>{closing=nativeWindow.listen.mock.lastCall![0](event);});
  fireEvent.click(await screen.findByRole("button",{name:"Save copies and close"}));
  return {event,closing};
}

it("saves edited tabs in order and clears recovery only after every PDF is saved",async()=>{
  vi.spyOn(pdfSaveApi,"register").mockResolvedValue("job");
  vi.spyOn(pdfSaveApi,"cancel").mockResolvedValue(false);
  let finishLast!:(value:string)=>void;
  const save=vi.spyOn(pdfSaveApi,"start").mockResolvedValueOnce("One-copy.pdf")
    .mockImplementationOnce(()=>new Promise(resolve=>{finishLast=resolve;}));
  await openTwoEditedTabs();
  const {event,closing}=await requestSaveAndClose();
  await waitFor(()=>expect(save).toHaveBeenCalledTimes(2));
  expect(save.mock.calls.map(([,request])=>[request.pages[0].sourceId,request.pages[0].rotation,request.newFileOnly,request.documentName])).toEqual([["one",90,true,"One.pdf"],["two",90,true,"Two.pdf"]]);
  expect(screen.getByRole("dialog",{name:"Saving PDF"})).toHaveTextContent("Two.pdf");
  expect(recoveryApi.clear).not.toHaveBeenCalled();
  await act(async()=>{finishLast("Two-copy.pdf");await closing;});
  expect(event.preventDefault).not.toHaveBeenCalled();
  expect(recoveryApi.clear).toHaveBeenCalledTimes(1);
});

it.each(["cancel","failure"])("leaves the remaining tab dirty after a save %s and skips already saved tabs on retry",async(outcome)=>{
  vi.spyOn(pdfSaveApi,"register").mockResolvedValue("job");
  vi.spyOn(pdfSaveApi,"cancel").mockResolvedValue(false);
  const save=vi.spyOn(pdfSaveApi,"start").mockResolvedValueOnce("One-copy.pdf");
  if(outcome==="cancel")save.mockResolvedValueOnce(null);
  else save.mockRejectedValueOnce(Error("Destination already exists"));
  save.mockResolvedValueOnce("Two-copy.pdf");
  await openTwoEditedTabs();
  const first=await requestSaveAndClose();await act(()=>first.closing);
  expect(first.event.preventDefault).toHaveBeenCalledTimes(1);
  expect(screen.getAllByRole("tab")).toHaveLength(2);
  expect(screen.getAllByLabelText("Unsaved changes")).toHaveLength(1);
  expect(recoveryApi.clear).not.toHaveBeenCalled();
  const second=await requestSaveAndClose();await act(()=>second.closing);
  expect(second.event.preventDefault).not.toHaveBeenCalled();
  expect(save.mock.calls.map(([,request])=>request.pages[0].sourceId)).toEqual(["one","two","two"]);
  expect(recoveryApi.clear).toHaveBeenCalledTimes(1);
});

it.each(["cancel","failure"])("saves edited copies without closing and retries only unsaved tabs after %s",async(outcome)=>{
  vi.spyOn(pdfSaveApi,"register").mockResolvedValue("job");
  const save=vi.spyOn(pdfSaveApi,"start").mockResolvedValueOnce("One-copy.pdf");
  if(outcome==="cancel")save.mockResolvedValueOnce(null);
  else save.mockRejectedValueOnce(Error("Destination already exists"));
  save.mockResolvedValueOnce("Two-copy.pdf");
  await openTwoEditedTabs();

  const start=()=>{
    fireEvent.click(screen.getByRole("button",{name:"Save options"}));
    fireEvent.click(screen.getByRole("menuitem",{name:"Save edited copies…"}));
  };
  start();
  await screen.findByText(outcome==="cancel"?"Save cancelled for Two.pdf.":"Couldn’t save Two.pdf: Destination already exists");
  expect(screen.getByRole("tab",{name:"Two.pdf",selected:true})).toBeVisible();
  expect(screen.getAllByRole("tab")).toHaveLength(2);
  expect(screen.getAllByLabelText("Unsaved changes")).toHaveLength(1);
  start();
  await screen.findByText("Saved 1 edited PDF copy.");
  expect(screen.getAllByRole("tab")).toHaveLength(2);
  expect(screen.queryByLabelText("Unsaved changes")).toBeNull();
  expect(recoveryApi.clear).not.toHaveBeenCalled();
  expect(save.mock.calls.map(([,request])=>[request.pages[0].sourceId,request.pages[0].rotation,request.newFileOnly]))
    .toEqual([["one",90,true],["two",90,true],["two",90,true]]);
});
