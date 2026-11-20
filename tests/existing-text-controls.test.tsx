import { act, cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { PageView, clearRenderCache } from "../src/components/PageView";
import { Modal } from "../src/components/Modal";
import { createDemoAdapter } from "../src/editor/adapter";
import type { EditableTextRun, PagePlan, TextRuns } from "../src/editor/types";

const run: EditableTextRun = { objectIndex: 3, text: "Original", fontName: "Helvetica", fontSize: 12, bounds: { x: 20, y: 30, width: 80, height: 12 }, supported: true };
const page: PagePlan = { id: "existing-page", sourceId: "existing-source", pageIndex: 2, width: 200, height: 300, rotation: 90, overlays: [{ type: "text", id: "annotation", text: "Annotation", x: 20, y: 30, fontSize: 12, color: "#000" }] };
function options() {
  return { adapter: { ...createDemoAdapter(), listTextRuns: vi.fn(async () => ({ runs: [run] })) }, page, pageNumber: 1, zoom: 150, tool: "edit" as const, selectedOverlayId: null, pendingSignature: null, onActivate: vi.fn(), onEditText: vi.fn(), onSelectOverlay: vi.fn(), onAddText: vi.fn(), onPlaceSignature: vi.fn(), onMoveOverlay: vi.fn() };
}
afterEach(() => { cleanup(); clearRenderCache([page.sourceId, "new-source"]); });

describe("existing text hit targets", () => {
  it("loads only in edit mode and selects a run inside the page rotation", async () => {
    const props = options();
    const view = render(<PageView {...props} tool="select" />);
    expect(props.adapter.listTextRuns).not.toHaveBeenCalled();
    view.rerender(<PageView {...props} />);
    const target = await view.findByRole("button", { name: "Edit text: Original" });
    expect(props.adapter.listTextRuns).toHaveBeenCalledWith("existing-source", 2);
    expect(target.closest("g[transform]")).toHaveAttribute("transform", "translate(300 0) rotate(90)");
    expect(target).toHaveAttribute("x", "20");
    expect(target).toHaveAttribute("y", "30");
    fireEvent.keyDown(target, { key: "Enter" });
    expect(props.onEditText).toHaveBeenCalledWith(run);
    expect(props.onActivate).toHaveBeenCalledOnce();
    expect(view.getByLabelText("Page 1 text")).toHaveAttribute("data-selectable", "false");
    fireEvent.keyDown(view.getByRole("button", { name: "Text: Annotation" }), { key: "Enter" });
    expect(props.onSelectOverlay).not.toHaveBeenCalled();
    expect(props.onMoveOverlay).not.toHaveBeenCalled();
  });

  it("keeps the last focused outline across a paragraph session without exposing it while editing",async()=>{
    const props=options();
    const second={...run,objectIndex:4,text:"Second",bounds:{...run.bounds,y:60}};
    props.adapter.listTextRuns.mockResolvedValue({runs:[run,second]});
    const view=render(<PageView {...props}/>);
    const target=await view.findByRole("button",{name:"Edit text: Second"});
    act(()=>target.focus());
    view.rerender(<PageView {...props} paragraphEditingActive/>);
    expect(view.queryByRole("group",{name:"Existing PDF text"})).toBeNull();
    expect(target).toBeInTheDocument();
    expect(target).toHaveAttribute("tabindex","-1");
    fireEvent.keyDown(target,{key:"Enter"});
    expect(props.onEditText).not.toHaveBeenCalled();
    view.rerender(<PageView {...props}/>);
    expect(view.getByRole("button",{name:"Edit text: Second"})).toBe(target);
    expect(target).toHaveAttribute("tabindex","0");
    expect(props.adapter.listTextRuns).toHaveBeenCalledOnce();
  });

  it("ignores late source responses and never leaves stale run targets clickable", async () => {
    let resolveOld!: (value: TextRuns) => void;
    const props = options();
    props.adapter.listTextRuns.mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve; }));
    const view = render(<PageView {...props} />);
    view.rerender(<PageView {...props} page={{ ...page, sourceId: "new-source", pageIndex: 0 }} />);
    await view.findByRole("button", { name: "Edit text: Original" });
    await act(async () => resolveOld({ runs: [{ ...run, text: "Stale" }] }));
    expect(view.queryByRole("button", { name: "Edit text: Stale" })).not.toBeInTheDocument();
    expect(props.adapter.listTextRuns).toHaveBeenLastCalledWith("new-source", 0);
  });

  it("uses one Tab stop and moves between visible text pieces with unmodified keys",async()=>{
    const props=options();
    const second={...run,objectIndex:4,text:"Unsupported",supported:false,reason:"Original font unavailable.",bounds:{...run.bounds,y:60}};
    const last={...run,objectIndex:7,text:"Last",bounds:{...run.bounds,y:80}};
    const outside={...run,objectIndex:5,text:"Cropped",bounds:{...run.bounds,y:130}};
    props.adapter.listTextRuns.mockResolvedValue({runs:[run,second,outside,last]});
    const cropped={...page,crop:{x:0,y:0,width:200,height:100}};
    const view=render(<PageView {...props} page={cropped}/>);
    const first=await view.findByRole("button",{name:"Edit text: Original"});
    const unsupported=view.getByRole("button",{name:"Inspect unsupported text: Unsupported"});
    const end=view.getByRole("button",{name:"Edit text: Last"});
    expect(view.queryByRole("button",{name:"Edit text: Cropped"})).not.toBeInTheDocument();
    expect(first).toHaveAttribute("tabindex","0");
    expect(unsupported).toHaveAttribute("tabindex","-1");
    expect(end).toHaveAttribute("tabindex","-1");
    act(()=>first.focus());
    expect(fireEvent.keyDown(first,{key:"ArrowDown",ctrlKey:true})).toBe(true);
    expect(first).toHaveFocus();
    expect(fireEvent.keyDown(first,{key:"ArrowDown"})).toBe(false);
    expect(unsupported).toHaveFocus();
    expect(unsupported).toHaveAttribute("tabindex","0");
    expect(first).toHaveAttribute("tabindex","-1");
    fireEvent.keyDown(unsupported,{key:"Enter"});
    expect(props.onEditText.mock.calls).toEqual([[second]]);
    fireEvent.keyDown(unsupported,{key:"End"});
    expect(end).toHaveFocus();
    fireEvent.keyDown(end,{key:"ArrowRight"});
    expect(end).toHaveFocus();
    fireEvent.keyDown(end,{key:"Home"});
    expect(first).toHaveFocus();
  });

  it("returns focus to the exact SVG text piece after Cancel",async()=>{
    const props=options();
    const second={...run,objectIndex:4,text:"Second",bounds:{...run.bounds,y:60}};
    props.adapter.listTextRuns.mockResolvedValue({runs:[run,second]});
    function Harness(){
      const [open,setOpen]=useState(false);
      return <><PageView {...props} interactionDisabled={open} onEditText={()=>setOpen(true)}/>
       {open&&<Modal title="Edit existing text" onClose={()=>setOpen(false)}><button onClick={()=>setOpen(false)}>Cancel</button></Modal>}
      </>;
    }
    const view=render(<Harness/>);
    const target=await view.findByRole("button",{name:"Edit text: Second"});
    act(()=>target.focus());
    fireEvent.keyDown(target,{key:"Enter"});
    const cancel=await view.findByRole("button",{name:"Cancel"});
    expect(cancel).toHaveFocus();
    fireEvent.keyDown(cancel,{key:"Escape"});
    await waitFor(()=>expect(target).toHaveFocus());
    expect(target).toHaveAttribute("tabindex","0");
  });

  it("returns to the same page and the edited position after a source change",async()=>{
    const props=options();
    const second={...run,objectIndex:4,text:"Second",bounds:{...run.bounds,y:60}};
    const changed={...second,objectIndex:14,text:"Edited"};
    props.adapter.listTextRuns.mockResolvedValueOnce({runs:[run,second]}).mockResolvedValueOnce({runs:[run,changed]});
    function Harness(){
      const [open,setOpen]=useState(false),[updated,setUpdated]=useState(false);
      return <><button>Another control</button><div tabIndex={-1} data-page-id={page.id} aria-label="Edited page">
       <PageView {...props} page={{...page,sourceId:updated?"new-source":page.sourceId}} interactionDisabled={open} onEditText={()=>setOpen(true)}/>
      </div>{open&&<Modal title="Edit existing text" onClose={()=>setOpen(false)}>
       <button onClick={()=>{setUpdated(true);setOpen(false);}}>Apply changes</button>
      </Modal>}</>;
    }
    const view=render(<Harness/>);
    const target=await view.findByRole("button",{name:"Edit text: Second"});
    act(()=>target.focus());
    fireEvent.keyDown(target,{key:"Enter"});
    fireEvent.click(await view.findByRole("button",{name:"Apply changes"}));
    const updated=await view.findByRole("button",{name:"Edit text: Edited"});
    expect(view.getByLabelText("Edited page")).toHaveFocus();
    expect(updated).toHaveAttribute("tabindex","0");
    expect(view.getByRole("button",{name:"Edit text: Original"})).toHaveAttribute("tabindex","-1");
  });

  it("allows inspection of unsupported runs but blocks all disabled interactions", async () => {
    const props = options();
    const unsupported = { ...run, supported: false, reason: "Embedded font cannot be preserved." };
    props.adapter.listTextRuns.mockResolvedValue({ runs: [unsupported] });
    const view = render(<PageView {...props} />);
    const target = await view.findByRole("button", { name: /Original/ });
    fireEvent.click(target);
    expect(props.onEditText).toHaveBeenCalledWith(unsupported);
    props.onEditText.mockClear();
    props.onActivate.mockClear();
    view.rerender(<PageView {...props} interactionDisabled />);
    fireEvent.click(target);
    fireEvent.keyDown(target, { key: " " });
    expect(props.onEditText).not.toHaveBeenCalled();
    expect(props.onActivate).not.toHaveBeenCalled();
    expect(target).toHaveAttribute("tabindex", "-1");
  });

  it("explains empty scanned pages and reports extraction failures", async () => {
    const props = options();
    props.adapter.listTextRuns.mockResolvedValue({ runs: [] });
    const view = render(<PageView {...props} />);
    expect(await view.findByRole("status")).toHaveTextContent(/No editable text.*scanned/i);
    props.adapter.listTextRuns.mockRejectedValue(new Error("Page extraction failed"));
    view.rerender(<PageView {...props} page={{ ...page, sourceId: "new-source" }} />);
    await waitFor(() => expect(view.getByRole("status")).toHaveTextContent("Page extraction failed"));
  });
});
