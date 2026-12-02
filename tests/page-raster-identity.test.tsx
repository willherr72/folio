import {act,cleanup,fireEvent,render,waitFor} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import {PageView,clearRenderCache} from "../src/components/PageView";
import {createDemoAdapter} from "../src/editor/adapter";
import type {CanvasParagraphView} from "../src/editor/paragraph-canvas";
import type {PagePlan} from "../src/editor/types";

const page:PagePlan={id:"page",sourceId:"raster-identity-source",pageIndex:0,width:300,height:400,rotation:0,overlays:[]};
afterEach(()=>{cleanup();clearRenderCache([page.sourceId]);vi.restoreAllMocks();});

const readerProps={page,pageNumber:1,zoom:100,tool:"select" as const,selectedOverlayId:null,
 pendingSignature:null,onSelectOverlay:vi.fn(),onAddText:vi.fn(),onPlaceSignature:vi.fn(),onMoveOverlay:vi.fn()};

it("can retry an ordinary page after a render error with no diagnostic text",async()=>{
 const renderPage=vi.fn().mockRejectedValueOnce(new Error("")).mockResolvedValueOnce("data:image/png;base64,recovered");
 const adapter={...createDemoAdapter(),renderPage};
 const view=render(<PageView {...readerProps} adapter={adapter}/>);
 expect(await view.findByRole("alert")).toHaveTextContent("Couldn’t render this page");
 fireEvent.click(view.getByRole("button",{name:"Retry page"}));
 await waitFor(()=>expect(view.container.querySelector("image")).toHaveAttribute("href","data:image/png;base64,recovered"));
 expect(view.queryByRole("alert")).not.toBeInTheDocument();
 expect(renderPage.mock.calls).toEqual([[page.sourceId,0,600],[page.sourceId,0,600]]);
});

it("requests fresh bytes when an ordinary page image cannot decode",async()=>{
 const renderPage=vi.fn().mockResolvedValueOnce("data:image/png;base64,invalid").mockResolvedValueOnce("data:image/png;base64,recovered");
 const adapter={...createDemoAdapter(),renderPage};
 const view=render(<PageView {...readerProps} adapter={adapter}/>);
 await waitFor(()=>expect(view.container.querySelector("image")).toHaveAttribute("href","data:image/png;base64,invalid"));
 fireEvent.error(view.container.querySelector("image")!);
 expect(await view.findByRole("alert")).toHaveTextContent("The page image could not be displayed.");
 fireEvent.click(view.getByRole("button",{name:"Retry page"}));
 await waitFor(()=>expect(view.container.querySelector("image")).toHaveAttribute("href","data:image/png;base64,recovered"));
 expect(renderPage.mock.calls).toEqual([[page.sourceId,0,600],[page.sourceId,0,600]]);
});

it("can finish a zoom render when the previous resolution cannot decode",async()=>{
 let finishZoom!:(url:string)=>void;
 const renderPage=vi.fn().mockResolvedValueOnce("data:image/png;base64,invalid")
  .mockImplementationOnce(()=>new Promise<string>(resolve=>{finishZoom=resolve;}));
 const adapter={...createDemoAdapter(),renderPage};
 const wide={...page,width:612,height:792};
 const view=render(<PageView {...readerProps} adapter={adapter} page={wide}/>);
 await waitFor(()=>expect(view.container.querySelector("image")).toHaveAttribute("href","data:image/png;base64,invalid"));
 view.rerender(<PageView {...readerProps} adapter={adapter} page={wide} zoom={130}/>);
 await waitFor(()=>expect(renderPage).toHaveBeenCalledTimes(2));
 fireEvent.error(view.container.querySelector("image")!);
 expect(view.container.querySelector("image")).not.toHaveAttribute("href");
 expect(view.queryByRole("alert")).not.toBeInTheDocument();
 await act(async()=>finishZoom("data:image/png;base64,high"));
 expect(view.container.querySelector("image")).toHaveAttribute("href","data:image/png;base64,high");
});

it("keeps the last usable raster while retrying a failed zoom render",async()=>{
 const renderPage=vi.fn().mockResolvedValueOnce("data:image/png;base64,low")
  .mockRejectedValueOnce(new Error("Render failed")).mockResolvedValueOnce("data:image/png;base64,high");
 const adapter={...createDemoAdapter(),renderPage};
 const wide={...page,width:612,height:792};
 const view=render(<PageView {...readerProps} page={wide} adapter={adapter}/>);
 const image=view.container.querySelector("image");
 await waitFor(()=>expect(image).toHaveAttribute("href","data:image/png;base64,low"));
 view.rerender(<PageView {...readerProps} page={wide} adapter={adapter} zoom={130}/>);
 expect(await view.findByRole("alert")).toHaveTextContent("Render failed");
 expect(image).toHaveAttribute("href","data:image/png;base64,low");
 fireEvent.click(view.getByRole("button",{name:"Retry page"}));
 expect(image).toHaveAttribute("href","data:image/png;base64,low");
 await waitFor(()=>expect(image).toHaveAttribute("href","data:image/png;base64,high"));
 expect(renderPage.mock.calls.map(args=>args.at(-1))).toEqual([612,796,796]);
});

it("allows a new composed render if the displayed rotated image cannot decode",async()=>{
 const renderPagePlan=vi.fn().mockResolvedValueOnce("data:image/png;base64,invalid").mockResolvedValueOnce("data:image/png;base64,rotated");
 const adapter={...createDemoAdapter(),kind:"native" as const,renderPagePlan};
 const view=render(<PageView {...readerProps} page={{...page,rotation:90}} adapter={adapter}/>);
 const image=view.container.querySelector("image")!;
 await waitFor(()=>expect(image).toHaveAttribute("href","data:image/png;base64,invalid"));
 fireEvent.error(image);
 expect(await view.findByRole("alert")).toHaveTextContent("The preview image could not be displayed.");
 fireEvent.click(view.getByRole("button",{name:"Retry preview"}));
 await waitFor(()=>expect(image).toHaveAttribute("href","data:image/png;base64,rotated"));
 expect(renderPagePlan).toHaveBeenCalledTimes(2);
});

it("keeps a rotated page visible while retrying a failed zoom render",async()=>{
 const renderPagePlan=vi.fn().mockResolvedValueOnce("blob:rotated-low")
  .mockRejectedValueOnce(new Error("Zoom render failed")).mockResolvedValueOnce("blob:rotated-high");
 const revoke=vi.fn();
 Object.defineProperty(URL,"revokeObjectURL",{configurable:true,value:revoke});
 const adapter={...createDemoAdapter(),kind:"native" as const,renderPagePlan};
 const rotated={...page,width:612,height:792,rotation:90 as const};
 const view=render(<PageView {...readerProps} page={rotated} adapter={adapter}/>);
 const image=view.container.querySelector("image")!;
 await waitFor(()=>expect(image).toHaveAttribute("href","blob:rotated-low"));
 view.rerender(<PageView {...readerProps} page={rotated} adapter={adapter} zoom={130}/>);
 expect(await view.findByRole("alert")).toHaveTextContent("Zoom render failed");
 expect(image).toHaveAttribute("href","blob:rotated-low");
 expect(revoke).not.toHaveBeenCalledWith("blob:rotated-low");
 fireEvent.click(view.getByRole("button",{name:"Retry preview"}));
 await waitFor(()=>expect(image).toHaveAttribute("href","blob:rotated-high"));
 expect(revoke.mock.calls.filter(([url])=>url==="blob:rotated-low")).toHaveLength(1);
});

it("does not show the previous adapter's rotated raster while the new adapter renders",async()=>{
 let finish!:(url:string)=>void;
 const first={...createDemoAdapter(),kind:"native" as const,renderPagePlan:vi.fn().mockResolvedValue("blob:adapter-old")};
 const second={...first,renderPagePlan:vi.fn(()=>new Promise<string>(resolve=>{finish=resolve;}))};
 const rotated={...page,rotation:90 as const};
 const view=render(<PageView {...readerProps} page={rotated} adapter={first}/>);
 const image=view.container.querySelector("image")!;
 await waitFor(()=>expect(image).toHaveAttribute("href","blob:adapter-old"));
 view.rerender(<PageView {...readerProps} page={rotated} adapter={second}/>);
 expect(image).not.toHaveAttribute("href");
 await act(async()=>finish("blob:adapter-new"));
 expect(image).toHaveAttribute("href","blob:adapter-new");
});

it("clears a prior composed image if rendering changed edits fails",async()=>{
 const renderPagePlan=vi.fn().mockResolvedValueOnce("data:image/png;base64,old")
  .mockRejectedValueOnce(new Error("Could not show changed edits"));
 const adapter={...createDemoAdapter(),kind:"native" as const,renderPagePlan};
 const rotated={...page,rotation:90 as const};
 const view=render(<PageView {...readerProps} page={rotated} adapter={adapter}/>);
 const image=view.container.querySelector("image")!;
 await waitFor(()=>expect(image).toHaveAttribute("href","data:image/png;base64,old"));
 const changed:PagePlan={...rotated,overlays:[{type:"text",id:"new",text:"New",x:20,y:20,fontSize:12,color:"#000000"}]};
 view.rerender(<PageView {...readerProps} page={changed} adapter={adapter}/>);
 expect(await view.findByRole("alert")).toHaveTextContent("Could not show changed edits");
 expect(image).not.toHaveAttribute("href");
});

it.each([0,90] as const)("renders just the final zoom resolution at rotation %i",async(rotation)=>{
 const renderPage=vi.fn().mockResolvedValue("data:image/png;base64,source");
 const renderPagePlan=vi.fn().mockResolvedValue("data:image/png;base64,composed");
 const adapter={...createDemoAdapter(),kind:"native" as const,renderPage,renderPagePlan};
 const current={...page,width:612,height:792,rotation};
 const props={adapter,page:current,pageNumber:1,zoom:100,tool:"select" as const,selectedOverlayId:null,pendingSignature:null,onSelectOverlay:vi.fn(),onAddText:vi.fn(),onPlaceSignature:vi.fn(),onMoveOverlay:vi.fn()};
 const renderRaster=rotation===0?renderPage:renderPagePlan;
 const view=render(<PageView {...props}/>);
 await waitFor(()=>expect(view.container.querySelector("image")).toHaveAttribute("href"));
 vi.useFakeTimers();
 try{
  const pageWidth=rotation===0?current.width:current.height;
  for(const zoom of [110,120,130]){
   view.rerender(<PageView {...props} zoom={zoom}/>);
   expect(view.getByLabelText("Page 1",{exact:true})).toHaveStyle({width:pageWidth*zoom/100+"px"});
   expect(view.container.querySelector("image")).toHaveAttribute("href");
   await act(async()=>vi.advanceTimersByTimeAsync(30));
  }
  expect(renderRaster.mock.calls.map(args=>args.at(-1))).toEqual([pageWidth]);
  await act(async()=>vi.advanceTimersByTimeAsync(150));
  expect(renderRaster.mock.calls.map(args=>args.at(-1))).toEqual([pageWidth,Math.round(pageWidth*1.3)]);

  view.rerender(<PageView {...props} zoom={140}/>);
  view.rerender(<PageView {...props} zoom={140} page={{...current,pageIndex:1}}/>);
  await act(async()=>{});
  expect(renderRaster).toHaveBeenCalledTimes(3);
  expect(renderRaster.mock.calls[2].at(-1)).toBe(Math.round(pageWidth*1.4));
  await act(async()=>vi.advanceTimersByTimeAsync(150));
  expect(renderRaster).toHaveBeenCalledTimes(3);
 }finally{vi.useRealTimers();}
});

it("keeps the previous page raster leased during a zoom refresh and hides it on a source change",async()=>{
 const pending:Array<(url:string)=>void>=[];
 const renderPage=vi.fn(()=>new Promise<string>(resolve=>pending.push(resolve)));
 const revoke=vi.fn();
 Object.defineProperty(URL,"revokeObjectURL",{configurable:true,value:revoke});
 const adapter={...createDemoAdapter(),renderPage};
 const current={...page,width:612};
 const props={adapter,page:current,pageNumber:1,zoom:100,tool:"select" as const,selectedOverlayId:null,pendingSignature:null,onSelectOverlay:vi.fn(),onAddText:vi.fn(),onPlaceSignature:vi.fn(),onMoveOverlay:vi.fn()};
 const view=render(<PageView {...props}/>);
 try{
  await act(async()=>pending[0]("blob:zoom-original"));
  const image=view.container.querySelector("image");
  expect(image).toHaveAttribute("href","blob:zoom-original");
  view.rerender(<PageView {...props} zoom={130}/>);
  expect(image).toHaveAttribute("href","blob:zoom-original");
  expect(view.getByLabelText("Page 1",{exact:true})).toHaveAttribute("aria-busy","true");
  clearRenderCache([page.sourceId]);
  expect(revoke).not.toHaveBeenCalledWith("blob:zoom-original");
  await waitFor(()=>expect(pending).toHaveLength(2));
  await act(async()=>pending[1]("blob:zoom-detailed"));
  expect(image).toHaveAttribute("href","blob:zoom-detailed");
  expect(revoke.mock.calls.filter(([url])=>url==="blob:zoom-original")).toHaveLength(1);
  view.rerender(<PageView {...props} zoom={130} page={{...current,pageIndex:1}}/>);
  expect(image).not.toHaveAttribute("href");
 }finally{
  view.unmount();
  await act(async()=>pending.forEach(resolve=>resolve("blob:zoom-cleanup")));
 }
});
it("keeps the mounted image across paragraph loading, ready, error and source restoration without stale paint",async()=>{
 const adapter={...createDemoAdapter(),renderPage:vi.fn().mockResolvedValue("data:image/png;base64,original"),getPageText:vi.fn().mockResolvedValue({characters:[]})};
 const props={adapter,page,pageNumber:1,zoom:100,tool:"select" as const,selectedOverlayId:null,pendingSignature:null,onSelectOverlay:vi.fn(),onAddText:vi.fn(),onPlaceSignature:vi.fn(),onMoveOverlay:vi.fn()};
 const view=render(<PageView {...props}/>);
 await waitFor(()=>expect(view.container.querySelector("image")).toHaveAttribute("href","data:image/png;base64,original"));
 const image=view.container.querySelector("image"),svg=view.container.querySelector("svg");
 const pending:CanvasParagraphView={pageId:page.id,sessionKey:"edit",runs:[],selected:[],enabled:false,choosing:false,raster:{loading:true},onChange:vi.fn(),onToggle:vi.fn(),onGestureActive:vi.fn()};
 view.rerender(<PageView {...props} canvasParagraph={pending}/>);
 expect(view.container.querySelector("image")).toBe(image);
 expect(image).not.toHaveAttribute("href");expect(view.container.querySelector(".page-stage")).toHaveAttribute("aria-busy","true");
 const ready={...pending,raster:{url:"data:image/png;base64,edited",loading:false}};
 view.rerender(<PageView {...props} canvasParagraph={ready}/>);
 expect(view.container.querySelector("image")).toBe(image);expect(image).toHaveAttribute("href","data:image/png;base64,edited");
 view.rerender(<PageView {...props} canvasParagraph={{...pending,raster:{error:"Rendering refused",loading:false}}}/>);
 expect(view.getByRole("alert")).toHaveTextContent("Rendering refused");expect(view.container.querySelector("image")).toBe(image);expect(image).not.toHaveAttribute("href");
 view.rerender(<PageView {...props}/>);
 await waitFor(()=>expect(image).toHaveAttribute("href","data:image/png;base64,original"));
 expect(view.container.querySelector("image")).toBe(image);expect(view.container.querySelector("svg")).toBe(svg);
});
