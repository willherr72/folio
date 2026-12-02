import { act, cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StrictMode } from "react";
import { DocumentViewport } from "../src/components/DocumentViewport";
import { clearRenderCache, Thumbnail } from "../src/components/PageView";
import { createDemoAdapter } from "../src/editor/adapter";
import type { PagePlan } from "../src/editor/types";
import type {ReadingLocation} from '../src/editor/navigation-history';
import type {ScrollPosition} from '../src/editor/workspace';

const pages: PagePlan[] = Array.from({ length: 8 }, (_, i) => ({ id: `p${i}`, sourceId: "viewport", pageIndex: i, width: 200, height: 300, rotation: 0, overlays: [] }));
const adapter = { ...createDemoAdapter(), renderPage: async (_source: string, page: number) => `blob:viewport-${page}` };
function rect(left: number, top: number, width: number, height: number): DOMRect { return { left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON() {} }; }
beforeEach(() => {
  vi.stubGlobal("PointerEvent", MouseEvent);
  Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: vi.fn() });
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    if (this.classList.contains("document-viewport")) return rect(0, 0, 500, 400);
    if (this.classList.contains("document-page")) {
      const host = this.closest(".document-viewport")!;
      const slots = [...host.querySelectorAll<HTMLElement>(".document-page")];
      let top = 38;
      for (const slot of slots) { if (slot === this) break; top += parseFloat(slot.style.height) + 24; }
      return rect(42 - host.scrollLeft, top - host.scrollTop, parseFloat(this.style.width), parseFloat(this.style.height));
    }
    return rect(0, 0, 0, 0);
  });
});
afterEach(() => { cleanup(); clearRenderCache(["viewport"]); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
function props() { return { adapter, pages, selectedPageId: "p0", selectedOverlayId: null, zoom: 100, onZoomChange: vi.fn(), viewMode: "continuous" as const, tool: "text" as const, penColor: "#123456", penWidth: 2, pendingSignature: null, interactionDisabled: false, navigationRequest: null as { pageId: string; revision: number } | null, onSelectPage: vi.fn(), onSelectOverlay: vi.fn(), onAddText: vi.fn(), onPlaceSignature: vi.fn(), onMoveOverlay: vi.fn(), onDraw: vi.fn() }; }

describe("document viewport", () => {
  it("prioritizes a selected rotated page in the same queue as ordinary thumbnails", async () => {
    const pending: Array<(url: string) => void> = [];
    const dispatch = vi.fn((_index: number, _width: number, _rotation: number) =>
      new Promise<string>(resolve => pending.push(resolve)));
    const rasterAdapter = { ...adapter, kind: "native" as const,
      renderPage: (_source: string, index: number, width: number) => dispatch(index, width, 0),
      renderPagePlan: (page: PagePlan, width: number) => dispatch(page.pageIndex, width, page.rotation) };
    const callbacks = props();
    const mixedReader = (rotation:90|270) => <>
      {pages.map(page => <Thumbnail key={page.id} adapter={rasterAdapter} page={page}/>)}
      <DocumentViewport {...callbacks} adapter={rasterAdapter} selectedPageId="p2"
        pages={pages.map(page => page.id === "p2" ? {...page, rotation} : page)}
        navigationRequest={{pageId:"p2",revision:1}}/>
    </>;
    const view = render(mixedReader(90));
    try {
      await act(async () => {});
      expect(dispatch.mock.calls).toEqual([[0,240,0],[2,600,90]]);
      await act(async () => { view.rerender(mixedReader(270)); });
      await act(async () => { pending[1]("blob:obsolete-rotation"); });
      expect(dispatch.mock.calls).toEqual([[0,240,0],[2,600,90],[2,600,270]]);
      expect(view.getByLabelText("Page 3 container").querySelector("image")).not.toHaveAttribute("href","blob:obsolete-rotation");
      await act(async () => { pending[2]("blob:rotated-page"); });
      expect(view.getByLabelText("Page 3 container").querySelector("image")).toHaveAttribute("href","blob:rotated-page");
    } finally {
      view.unmount();
      for (let i = 0; i < 3; i++) await act(async () => { pending.forEach(resolve => resolve("blob:finished")); });
    }
  });
  it("renders the newly selected page ahead of queued thumbnails and nearby pages", async () => {
    const pending: Array<(url: string) => void> = [];
    const renderPage = vi.fn((_source: string, _index: number, _width: number) =>
      new Promise<string>(resolve => pending.push(resolve)));
    const rasterAdapter = { ...adapter, renderPage };
    const callbacks = props();
    function reader(selectedPageId: string) {
      return <>
        {pages.map(page => <Thumbnail key={page.id} adapter={rasterAdapter} page={page}/>)}
        <DocumentViewport {...callbacks} adapter={rasterAdapter} selectedPageId={selectedPageId}/>
      </>;
    }
    const view = render(reader("p0"));
    try {
      expect(renderPage.mock.calls.map(([,index,width]) => [index,width])).toEqual([[0,240],[0,600]]);
      const host = view.getByRole("main", {name:"Document"});
      host.scrollTop = 650;
      fireEvent.scroll(host);
      expect(callbacks.onSelectPage).toHaveBeenLastCalledWith("p2");
      view.rerender(reader("p2"));
      await act(async () => { pending[1]("blob:previous-page"); });
      expect(renderPage.mock.calls.map(([,index,width]) => [index,width])).toEqual([[0,240],[0,600],[2,600]]);
      await act(async () => { pending[2]("blob:document-2"); });
      await waitFor(() => expect(view.getByLabelText("Page 3 container").querySelector("image")).toHaveAttribute("href","blob:document-2"));
    } finally {
      view.unmount();
      await act(async () => { pending.forEach(resolve => resolve("blob:finished")); });
    }
  });
  it("finds visible pages and reading anchors without measuring every slot in a long document", () => {
    const many = Array.from({length:512},(_,index)=>({
      ...pages[0],id:`p${index}`,pageIndex:index,height:200+index%5*30,
    }));
    let top = 38;
    const offsets = many.map(page => {
      const offset = top;
      top += page.height + 24;
      return offset;
    });
    const pageReads = vi.fn();
    vi.mocked(HTMLElement.prototype.getBoundingClientRect).mockImplementation(function(this:HTMLElement){
      if (this.classList.contains("document-viewport")) return rect(0,0,500,400);
      if (this.classList.contains("document-page")) {
        pageReads();
        const index = Number(this.dataset.pageId?.slice(1));
        const host = this.closest(".document-viewport")!;
        const width = parseFloat(this.style.width), height = parseFloat(this.style.height);
        const scale = width / many[index].width;
        const fixedSpacing = 38 + index * 24;
        return rect(42-host.scrollLeft,fixedSpacing+(offsets[index]-fixedSpacing)*scale-host.scrollTop,width,height);
      }
      return rect(0,0,0,0);
    });
    const callbacks = props();
    const captureViewRef = {current: null as (() => ReadingLocation | null) | null};
    const view = render(<DocumentViewport {...callbacks} pages={many} captureViewRef={captureViewRef}/>);
    const host = view.getByRole("main",{name:"Document"});
    pageReads.mockClear();
    host.scrollTop=offsets[400]+150;
    fireEvent.scroll(host);
    expect(callbacks.onSelectPage).toHaveBeenLastCalledWith("p401");
    expect(view.getByLabelText("Page 402 container").querySelector(".page-canvas")).toBeInTheDocument();
    expect(view.getByLabelText("Page 500 container").querySelector(".page-canvas")).toBeNull();
    expect(pageReads.mock.calls.length).toBeLessThan(30);

    // The viewport center sits exactly between two pages. Preserve the
    // preceding page's PDF-space point, including the offset into the gap.
    const gapAnchorY = many[400].height + 12;
    host.scrollTop = offsets[400] + gapAnchorY - 200;
    host.scrollLeft = 30;
    pageReads.mockClear();
    expect(captureViewRef.current?.()).toEqual({pageId:"p400",zoom:100,point:{x:238,y:gapAnchorY}});
    expect(pageReads.mock.calls.length).toBeLessThan(30);

    pageReads.mockClear();
    const wheel = new WheelEvent("wheel", { bubbles:true, cancelable:true, ctrlKey:true, deltaY:-100, clientX:142, clientY:200 });
    act(() => { host.dispatchEvent(wheel); });
    expect(wheel.defaultPrevented).toBe(true);
    expect(callbacks.onZoomChange).toHaveBeenCalledWith(110);
    expect(pageReads.mock.calls.length).toBeLessThan(30);
    view.rerender(<DocumentViewport {...callbacks} pages={many} zoom={110} captureViewRef={captureViewRef}/>);
    const anchor = view.getByLabelText("Page 401 container").getBoundingClientRect();
    expect(anchor.left + 130 * 1.1).toBeCloseTo(142);
    expect(anchor.top + gapAnchorY * 1.1).toBeCloseTo(200);
  });
  it("prefetches offscreen rasters without laying out text until the page is visible", async () => {
    const callbacks = props();
    const getPageText = vi.fn(async (_source: string, index: number) => ({
      characters: [{ text: String(index), x: 20, y: 40, width: 8, height: 12 }],
    }));
    const getPageReadingText = vi.fn(async (_source: string, index: number) => String(index));
    const view = render(<DocumentViewport {...callbacks} tool="select"
      adapter={{ ...adapter, getPageText, getPageReadingText }}/>);
    const futurePage = view.getByLabelText("Page 3 container");
    await waitFor(() => expect(futurePage.querySelector("image")).toHaveAttribute("href","blob:viewport-2"));
    await waitFor(() => expect(futurePage.querySelector(".pdf-logical-text")).toHaveTextContent("2"));
    expect(getPageText).not.toHaveBeenCalledWith("viewport", 2);
    expect(futurePage.querySelector("[data-pdf-character]")).toBeNull();

    const host = view.getByRole("main",{name:"Document"});
    host.scrollTop = 600;
    fireEvent.scroll(host);
    await waitFor(() => expect(futurePage.querySelector("[data-pdf-character]")).toHaveTextContent("2"));
    const glyph = futurePage.querySelector("[data-pdf-character]");
    host.scrollTop = 0;
    fireEvent.scroll(host);
    expect(futurePage.querySelector("[data-pdf-character]")).toBe(glyph);
  });
  it("defers new selectable glyphs during rapid scrolling without delaying page selection", async () => {
    const callbacks = props();
    const getPageText = vi.fn(async (_source: string, index: number) => ({
      characters: [{ text: String(index), x: 20, y: 40, width: 8, height: 12 }],
    }));
    const textAdapter = { ...adapter, getPageText, getPageReadingText: async (_source: string, index: number) => String(index) };
    const view = render(<DocumentViewport {...callbacks} tool="select" adapter={textAdapter}/>);
    const host = view.getByRole("main", {name: "Document"});
    const retainedPage = view.getByLabelText("Page 2 container");
    await waitFor(() => expect(retainedPage.querySelector("[data-pdf-character]")).toHaveTextContent("1"));
    const retainedGlyph = retainedPage.querySelector("[data-pdf-character]");

    host.scrollTop = 650;
    fireEvent.scroll(host);
    expect(callbacks.onSelectPage).toHaveBeenLastCalledWith("p2");
    expect(view.getByLabelText("Page 3 container").querySelector(".page-canvas")).toBeInTheDocument();
    expect(retainedPage.querySelector("[data-pdf-character]")).toBe(retainedGlyph);
    expect(getPageText).not.toHaveBeenCalledWith("viewport", 2);

    host.scrollTop = 1640;
    fireEvent.scroll(host);
    expect(callbacks.onSelectPage).toHaveBeenLastCalledWith("p5");
    await waitFor(() => expect(view.getByLabelText("Page 6 container").querySelector("[data-pdf-character]")).toHaveTextContent("5"));
    expect(getPageText).not.toHaveBeenCalledWith("viewport", 2);

    vi.useFakeTimers();
    try {
      host.scrollTop = 650;
      fireEvent.scroll(host);
      await act(async () => {
        view.rerender(<DocumentViewport {...callbacks} tool="select" adapter={textAdapter} selectedPageId="p7" navigationRequest={{pageId:"p7", revision:1}}/>);
      });
      const destination = view.getByLabelText("Page 8 container");
      const destinationGlyph = destination.querySelector("[data-pdf-character]");
      expect(destinationGlyph).toHaveTextContent("7");

      fireEvent.pointerDown(destinationGlyph!);
      await act(async () => {
        host.scrollTop = 1310;
        fireEvent.scroll(host);
      });
      expect(destination.querySelector("[data-pdf-character]")).toBe(destinationGlyph);
      expect(view.getByLabelText("Page 5 container").querySelector("[data-pdf-character]")).toHaveTextContent("4");
    } finally {
      vi.useRealTimers();
    }
  });
  it.each(["visited", "skipped", "cleared", "superseded", "read error"])("copies a retained cross-page selection (%s)", async outcome => {
    let finishSkipped!:(text:string)=>void, failSkipped!:(error:Error)=>void;
    const skipped = new Promise<string>((resolve,reject)=>{finishSkipped=resolve;failSkipped=reject;});
    const textAdapter = {
      ...adapter,
      getPageText: async (_source: string, index: number) => ({
        characters: [{text:`Page ${index + 1}`,x:20,y:40,width:80,height:12}],
      }),
      getPageReadingText: async (_source: string, index: number) =>
        outcome!=="visited" && index===2 ? skipped : `Page ${index + 1}`,
    };
    const onCopyError=vi.fn(),onCopyStatus=vi.fn();
    const view = render(<DocumentViewport {...props()} tool="select" adapter={textAdapter} onCopyError={onCopyError} onCopyStatus={onCopyStatus}/>);
    const glyph = (page: number) => view.getByLabelText(`Page ${page} container`).querySelector("[data-pdf-character]");
    await waitFor(() => expect(glyph(1)).toHaveTextContent("Page 1"));
    const first = glyph(1)!;
    const host = view.getByRole("main",{name:"Document"});
    fireEvent.pointerDown(first,{button:0});
    for (const top of outcome==="visited" ? [640,1280,1658] : [1658]) {
      host.scrollTop=top;fireEvent.scroll(host);
    }
    await waitFor(() => {
      for(const page of outcome==="visited"?[1,2,3,4,5,6]:[1,6])expect(glyph(page)).toHaveTextContent(`Page ${page}`);
    });
    const last = glyph(6)!;
    const range = document.createRange();
    range.setStart(first.firstChild!,5);
    range.setEnd(last.firstChild!,4);
    window.getSelection()!.removeAllRanges();
    window.getSelection()!.addRange(range);
    fireEvent.pointerUp(document);
    await act(async () => { await new Promise(resolve=>setTimeout(resolve,0)); });
    expect(glyph(1)).toBe(first);
    const copied=vi.fn();
    let finishWrite!:()=>void;
    const writeCompleted=new Promise<void>(resolve=>{finishWrite=resolve;});
    class Item {
      constructor(readonly data:Record<string,Promise<Blob>>){}
    }
    const write=vi.fn(async ([item]:Item[])=>{
      const blob=await item.data["text/plain"];
      const text=await new Promise<string>((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(String(reader.result));reader.onerror=reject;reader.readAsText(blob);
      });
      copied(text);
      if(outcome==="skipped")await writeCompleted;
    });
    vi.stubGlobal("ClipboardItem",Item);
    vi.stubGlobal("navigator",{clipboard:{write}});
    const setData = vi.fn();
    fireEvent.copy(document,{clipboardData:{setData}});
    const expected="1\nPage 2\nPage 3\nPage 4\nPage 5\nPage";
    if(outcome==="visited"){
      expect(setData).toHaveBeenCalledWith("text/plain",expected);
      expect(write).not.toHaveBeenCalled();
    }else{
      expect(write).toHaveBeenCalledOnce();
      expect(setData).not.toHaveBeenCalled();
      expect(copied).not.toHaveBeenCalled();
      expect(onCopyStatus).toHaveBeenLastCalledWith("copying");
      if(outcome==="cleared"||outcome==="superseded"){
        if(outcome==="cleared"){
          window.getSelection()!.removeAllRanges();
          fireEvent(document,new Event("selectionchange"));
        }else{
          const field=document.createElement("input");
          document.body.append(field);
          fireEvent.copy(field,{clipboardData:{setData}});
          field.remove();
        }
        expect(onCopyStatus).toHaveBeenLastCalledWith(null);
        // The clipboard promise must settle before the outstanding native read.
        await expect(write.mock.results[0].value).rejects.toBeDefined();
      }
      if(outcome==="read error"){
        await act(async()=>failSkipped(new Error("A skipped page could not load")));
        await waitFor(()=>expect(onCopyError).toHaveBeenCalledWith(expect.stringContaining("A skipped page could not load")));
      }else{
        await act(async()=>finishSkipped("Page 3"));
        if(outcome==="skipped"){
          await waitFor(()=>expect(copied).toHaveBeenCalledWith(expected));
          expect(onCopyStatus).toHaveBeenLastCalledWith("copying");
          await act(async()=>finishWrite());
          expect(onCopyStatus).toHaveBeenLastCalledWith("copied");
        }
      }
      if(outcome!=="skipped")expect(copied).not.toHaveBeenCalled();
    }

    window.getSelection()!.removeAllRanges();
    fireEvent(document,new Event("selectionchange"));
    await waitFor(() => expect(glyph(1)).toBeNull());
  });
  it('captures the actual scrolled view synchronously and restores it at a different zoom',()=>{
    const captureViewRef={current:null as (()=>ReadingLocation|null)|null},done=vi.fn(),callbacks=props();
    const view=render(<DocumentViewport {...callbacks} captureViewRef={captureViewRef} onNavigationComplete={done}/>);
    const host=view.getByRole('main',{name:'Document'});host.scrollTop=1658;host.scrollLeft=40;
    const origin=captureViewRef.current?.();
    expect(origin).toEqual({pageId:'p5',zoom:100,point:{x:248,y:200}});
    view.rerender(<DocumentViewport {...callbacks} zoom={150} selectedPageId="p5" captureViewRef={captureViewRef} onNavigationComplete={done} navigationRequest={{pageId:'p5',revision:1,point:origin!.point,origin:origin!}}/>);
    expect(host.scrollTop).toBe(2508);expect(host.scrollLeft).toBe(164);
    expect(captureViewRef.current?.()).toEqual({...origin,zoom:150});expect(done).toHaveBeenCalledTimes(1);
    view.rerender(<DocumentViewport {...callbacks} zoom={150} selectedPageId="p5" captureViewRef={captureViewRef} onNavigationComplete={done} navigationRequest={{pageId:'p5',revision:1,point:origin!.point}}/>);
    expect(done).toHaveBeenCalledTimes(1);
  });
  it('restores PDF-space points after reorder and rotation, including single-page mode',()=>{
    const callbacks=props(),point={x:50,y:120};
    const rotated=pages.map(page=>page.id==='p5'?{...page,rotation:90 as const}:page).reverse();
    const view=render(<DocumentViewport {...callbacks} pages={rotated} selectedPageId="p5" navigationRequest={{pageId:'p5',revision:1,point}}/>);
    const host=view.getByRole('main',{name:'Document'});
    expect(host.scrollTop).toBe(536);expect(host.scrollLeft).toBe(0);
    view.rerender(<DocumentViewport {...callbacks} pages={rotated} selectedPageId="p5" viewMode="single" navigationRequest={{pageId:'p5',revision:1,point}}/>);
    expect(host.scrollTop).toBe(0);
    view.rerender(<DocumentViewport {...callbacks} pages={rotated} selectedPageId="p5" viewMode="single" navigationRequest={{pageId:'p5',revision:2,point:{x:250,y:20}}}/>);
    expect(host.scrollTop).toBe(88);expect(host.scrollLeft).toBe(72);
  });
  it("routes an edit on a visible unselected page to that page", async () => {
    const callbacks = props();
    const view = render(<DocumentViewport {...callbacks} />);
    const svg = view.container.querySelector('[data-page-id="p1"] svg')!;
    vi.spyOn(svg, "getBoundingClientRect").mockReturnValue(rect(42, 362, 200, 300));
    fireEvent.pointerDown(svg, { button: 0, clientX: 62, clientY: 382 });
    expect(callbacks.onSelectPage).toHaveBeenCalledWith("p1");
    expect(callbacks.onAddText).toHaveBeenCalledWith("p1", { x: 20, y: 20 });
  });
  it("mounts only nearby pages, retains recent images and scroll-selects without jumping", async () => {
    const callbacks = props();
    const view = render(<DocumentViewport {...callbacks} />);
    await waitFor(() => expect(view.container.querySelector('[data-page-id="p0"] image')).toBeInTheDocument());
    expect(view.container.querySelector('[data-page-id="p7"] svg')).toBeNull();
    const host = view.getByRole("main", { name: "Document" });
    host.scrollTop = 1658;
    fireEvent.scroll(host);
    await waitFor(() => expect(view.container.querySelector('[data-page-id="p5"] svg')).toBeInTheDocument());
    expect(view.container.querySelector('[data-page-id="p0"] svg')).toBeNull();
    expect(URL.revokeObjectURL).not.toHaveBeenCalledWith("blob:viewport-0");
    expect(callbacks.onSelectPage).toHaveBeenCalledWith("p5");
    view.rerender(<DocumentViewport {...callbacks} selectedPageId="p5" />);
    expect(host.scrollTop).toBe(1658);
  });
  it("honors explicit navigation even to an unmounted page", () => {
    const callbacks = props();
    const view = render(<DocumentViewport {...callbacks} />);
    const host = view.getByRole("main", { name: "Document" });
    view.rerender(<DocumentViewport {...callbacks} selectedPageId="p7" navigationRequest={{ pageId: "p7", revision: 1 }} />);
    expect(host.scrollTop).toBeGreaterThan(2200);
    expect(view.container.querySelector('[data-page-id="p7"] svg')).toBeInTheDocument();
  });
  it("keeps a short navigation target selected until the viewport actually moves", () => {
    const callbacks = props(), captureViewRef = {current:null as (()=>ReadingLocation|null)|null}, done = vi.fn();
    const mixedPages = pages.map(page => page.id === "p1" ? {...page,height:80} : page);
    const view = render(<DocumentViewport {...callbacks} pages={mixedPages} captureViewRef={captureViewRef} onNavigationComplete={done}/>);
    const host = view.getByRole("main", {name:"Document"});
    view.rerender(<DocumentViewport {...callbacks} pages={mixedPages} selectedPageId="p1" captureViewRef={captureViewRef} onNavigationComplete={done} navigationRequest={{pageId:"p1",revision:1}}/>);
    expect(host.scrollTop).toBe(324);
    fireEvent.scroll(host); fireEvent.scroll(host);
    expect(callbacks.onSelectPage).not.toHaveBeenCalled();
    expect(done.mock.calls[0][1].pageId).toBe("p1");
    expect(captureViewRef.current?.()?.pageId).toBe("p1");
    host.scrollTop += 40; fireEvent.scroll(host);
    expect(callbacks.onSelectPage).toHaveBeenLastCalledWith("p2");
    expect(captureViewRef.current?.()?.pageId).toBe("p2");
    callbacks.onSelectPage.mockClear();
    view.rerender(<DocumentViewport {...callbacks} pages={mixedPages} selectedPageId="p1" captureViewRef={captureViewRef} onNavigationComplete={done} navigationRequest={{pageId:"p1",revision:2}}/>);
    fireEvent.scroll(host);
    expect(callbacks.onSelectPage).not.toHaveBeenCalled();
    expect(captureViewRef.current?.()?.pageId).toBe("p1");
  });
  it("keeps the currently read page when switching modes after an older navigation request", () => {
    const callbacks = props();
    const view = render(<DocumentViewport {...callbacks} selectedPageId="p1" navigationRequest={{ pageId: "p1", revision: 1 }} />);
    const host = view.getByRole("main", { name: "Document" });
    host.scrollTop = 1658;
    fireEvent.scroll(host);
    view.rerender(<DocumentViewport {...callbacks} selectedPageId="p5" viewMode="single" navigationRequest={{ pageId: "p1", revision: 1 }} />);
    expect(host.scrollTop).toBe(0);
    expect(view.container.querySelector('[data-page-id="p5"] svg')).toBeInTheDocument();
  });
  it("bounds PDF zoom and blocks zoom changes behind a modal", () => {
    const callbacks = props();
    const view = render(<DocumentViewport {...callbacks} zoom={200} />);
    const host = view.getByRole("main", { name: "Document" });
    fireEvent.wheel(host, { ctrlKey: true, deltaY: -100 });
    expect(callbacks.onZoomChange).not.toHaveBeenCalled();
    view.rerender(<DocumentViewport {...callbacks} zoom={50} />);
    fireEvent.wheel(host, { ctrlKey: true, deltaY: 100 });
    expect(callbacks.onZoomChange).not.toHaveBeenCalled();
    view.rerender(<DocumentViewport {...callbacks} interactionDisabled />);
    const wheel = new WheelEvent("wheel", { bubbles: true, cancelable: true, ctrlKey: true, deltaY: -100 });
    act(() => { host.dispatchEvent(wheel); });
    expect(wheel.defaultPrevented).toBe(true);
    expect(callbacks.onZoomChange).not.toHaveBeenCalled();
  });
  it("renders only the selected page in single mode", () => {
    const callbacks = props();
    const view = render(<DocumentViewport {...callbacks} viewMode="single" selectedPageId="p4" />);
    expect(view.container.querySelectorAll(".document-page")).toHaveLength(1);
    expect(view.container.querySelector('[data-page-id="p4"] svg')).toBeInTheDocument();
  });
  it("prevents browser Ctrl-wheel zoom and anchors the PDF point at the cursor", () => {
    const callbacks = props();
    const view = render(<DocumentViewport {...callbacks} />);
    const host = view.getByRole("main", { name: "Document" });
    const wheel = new WheelEvent("wheel", { bubbles: true, cancelable: true, ctrlKey: true, deltaY: -100, clientX: 142, clientY: 188 });
    act(() => { host.dispatchEvent(wheel); });
    expect(wheel.defaultPrevented).toBe(true);
    const nextZoom = callbacks.onZoomChange.mock.calls[0][0];
    expect(nextZoom).toBeGreaterThan(100);
    view.rerender(<DocumentViewport {...callbacks} zoom={nextZoom} />);
    const slot = view.container.querySelector<HTMLElement>('[data-page-id="p0"]')!.getBoundingClientRect();
    expect(slot.left + 100 * nextZoom / 100).toBeCloseTo(142);
    expect(slot.top + 150 * nextZoom / 100).toBeCloseTo(188);
    const normal = new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaY: 100 });
    act(() => { host.dispatchEvent(normal); });
    expect(normal.defaultPrevented).toBe(false);
    expect(callbacks.onZoomChange).toHaveBeenCalledOnce();
  });
});
it("restores a tab's viewport without replaying its old page navigation", () => {
  const callbacks = props();
  const changed = vi.fn();
  const view = render(<DocumentViewport {...callbacks} selectedPageId="p5" navigationRequest={{pageId:"p1",revision:1}} initialScrollPosition={{top:1658,left:40}} onScrollPositionChange={changed}/>);
  const host = view.getByRole("main",{name:"Document"});
  expect(host.scrollTop).toBe(1658);
  expect(host.scrollLeft).toBe(40);
  host.scrollTop=1720;
  fireEvent.scroll(host);
  expect(changed).toHaveBeenLastCalledWith(expect.objectContaining({top:1720,left:40,viewMode:"continuous"}));
});

it.each([
 {from:"single",to:"continuous",fromTop:260,toTop:3380},
 {from:"continuous",to:"single",fromTop:3380,toTop:260},
] as const)("restores the reading point from $from into $to view",({from,to,fromTop,toTop})=>{
 const callbacks=props(),saved=vi.fn<(position:ScrollPosition)=>void>();
 const initial=render(<DocumentViewport {...callbacks} zoom={200} viewMode={from} selectedPageId="p5" onScrollPositionChange={saved}/>);
 const host=initial.getByRole("main",{name:"Document"});
 host.scrollTop=fromTop;
 fireEvent.scroll(host);
 const position=saved.mock.lastCall![0];
 initial.unmount();

 const capture={current:null as (()=>ReadingLocation|null)|null};
 const completed=vi.fn();
 const restored=render(<StrictMode><DocumentViewport {...callbacks} zoom={200} viewMode={to} selectedPageId="p5"
  initialScrollPosition={position} captureViewRef={capture} onNavigationComplete={completed}
  navigationRequest={{pageId:"p1",revision:1}}/></StrictMode>);
 expect(restored.getByRole("main",{name:"Document"}).scrollTop).toBe(toTop);
 expect(capture.current?.()).toMatchObject({pageId:"p5",point:{y:211}});
 expect(completed).not.toHaveBeenCalled();
});

it("pins the edited image page while navigating and preserves it hidden in single-page mode",()=>{
 const selected={objectPath:[2],selectionId:"a",corners:[{x:30,y:50},{x:80,y:50},{x:80,y:90},{x:30,y:90}] as [import("../src/editor/types").ImagePoint,import("../src/editor/types").ImagePoint,import("../src/editor/types").ImagePoint,import("../src/editor/types").ImagePoint],bounds:{x:30,y:50,width:50,height:40},pixelWidth:20,pixelHeight:10};
 const canvas={pageId:"p0",sessionKey:"session",image:selected,frame:selected.corners,locked:true,enabled:true,raster:{url:"data:shared",loading:false},onChange:vi.fn(),onGestureActive:vi.fn()},callbacks=props();
 const v=render(<DocumentViewport {...callbacks} tool="images" canvasImage={canvas}/>);const controls=v.container.querySelector('[data-existing-image-controls]');const host=v.getByRole("main",{name:"Document"});host.scrollTop=1658;fireEvent.scroll(host);expect(v.container.querySelector('[data-existing-image-controls]')).toBe(controls);
 v.rerender(<DocumentViewport {...callbacks} selectedPageId="p5" viewMode="single" tool="images" canvasImage={canvas}/>);expect(v.container.querySelector('[data-existing-image-controls]')).toBe(controls);expect(v.container.querySelector('[data-page-id="p0"]')).not.toBeVisible();expect(v.queryByRole("button",{name:"Move selected image"})).toBeNull();
 v.rerender(<DocumentViewport {...callbacks} viewMode="single" tool="images" canvasImage={canvas}/>);expect(v.getByRole("button",{name:"Move selected image"})).toBeVisible();
});

it("pins paragraph controls while reading other pages in single-page mode",()=>{
 const canvas={pageId:"p0",sessionKey:"session",bounds:{x:30,y:50,width:80,height:70},runs:[],selected:[],choosing:false,enabled:true,raster:{url:"data:shared",loading:false},onChange:vi.fn(),onGestureActive:vi.fn(),onToggle:vi.fn()},callbacks=props();
 const v=render(<DocumentViewport {...callbacks} tool="edit" canvasParagraph={canvas}/>),controls=v.container.querySelector('[data-paragraph-controls]');
 v.rerender(<DocumentViewport {...callbacks} selectedPageId="p5" viewMode="single" tool="edit" canvasParagraph={canvas}/>);expect(v.container.querySelector('[data-paragraph-controls]')).toBe(controls);expect(v.container.querySelector('[data-page-id="p0"]')).not.toBeVisible();expect(v.queryByRole("button",{name:"Move paragraph area"})).toBeNull();
 v.rerender(<DocumentViewport {...callbacks} viewMode="single" tool="edit" canvasParagraph={canvas}/>);expect(v.getByRole("button",{name:"Move paragraph area"})).toBeVisible();
});
