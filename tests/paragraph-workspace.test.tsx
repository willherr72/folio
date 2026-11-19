import {act,cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {useState,type ComponentProps} from "react";
import {afterEach,expect,it,vi} from "vitest";
import {ParagraphWorkspace} from "../src/components/ParagraphWorkspace";
import {clearRenderCache} from "../src/components/PageView";
import {createDemoAdapter} from "../src/editor/adapter";
import type {CanvasParagraphView} from "../src/editor/paragraph-canvas";
afterEach(()=>{cleanup();clearRenderCache(["source"]);vi.restoreAllMocks();});
function Workspace(props:Omit<ComponentProps<typeof ParagraphWorkspace>,"comparison"|"onComparisonChange">){
 const [comparison,setComparison]=useState<"original"|"edited">("edited");
 return <ParagraphWorkspace {...props} comparison={comparison} onComparisonChange={setComparison}/>;
}
it("renders source axes at zoom width, compares, and reports only completed candidates",async()=>{
 let resolve!:(url:string)=>void;const done=vi.fn().mockResolvedValue(undefined),candidate={document:{id:"candidate",name:"preview",pages:[]},pageIndex:2,release:vi.fn(),retain:vi.fn(()=>done)};
 const adapter={...createDemoAdapter(),renderPage:vi.fn().mockImplementation(id=>id==="source"?Promise.resolve("original"):new Promise(r=>resolve=r))};
 const ready=vi.fn(),modal=vi.fn();let view!:CanvasParagraphView;
 const props={adapter,sourceId:"source",pageIndex:1,pageWidth:800,pageHeight:900,overlays:[],candidate,onReady:ready,choosing:false,enabled:true,runs:[],selected:[],onToggle:vi.fn(),onChange:vi.fn(),onGestureActive:vi.fn(),canvas:{pageId:"p",sessionKey:"s",zoom:100,onLocate:vi.fn(),onModalChange:modal,renderCanvas:(v:CanvasParagraphView)=>{view=v;return <div data-testid="canvas">{v.raster.url}</div>;}}};
 const v=render(<Workspace {...props}><input aria-label="draft" defaultValue="retained"/></Workspace>);
 await waitFor(()=>expect(adapter.renderPage).toHaveBeenCalledWith("candidate",2,800));expect(view.enabled).toBe(false);expect(ready).not.toHaveBeenCalledWith(candidate,800);
 await waitFor(()=>expect(screen.getByTestId("canvas")).toHaveTextContent("original"));
 await act(async()=>resolve("edited"));
 expect(screen.getByTestId("canvas")).toHaveTextContent("original");
 expect(ready).not.toHaveBeenCalledWith(candidate,800);
 const failed=view.editedRaster!;
 act(()=>failed.onImageError());
 expect(screen.getByRole("alert")).toHaveTextContent("The edited paragraph page could not be displayed.");
 expect(ready).not.toHaveBeenCalledWith(candidate,800);
 fireEvent.click(screen.getByRole("button",{name:"Retry edited preview"}));
 await waitFor(()=>expect(adapter.renderPage.mock.calls.filter(([id])=>id==="candidate")).toHaveLength(2));
 await act(async()=>resolve("edited-retry"));
 expect(screen.getByTestId("canvas")).toHaveTextContent("original");
 act(()=>failed.onImageLoad());
 expect(ready).not.toHaveBeenCalledWith(candidate,800);
 act(()=>view.editedRaster!.onImageLoad());
 expect(ready).toHaveBeenCalledWith(candidate,800);
 expect(screen.getByTestId("canvas")).toHaveTextContent("edited");
 fireEvent.click(screen.getByRole("button",{name:"Original"}));expect(screen.getByTestId("canvas")).toHaveTextContent("original");
 v.rerender(<Workspace {...props} canvas={{...props.canvas,zoom:200}}><input aria-label="draft" defaultValue="retained"/></Workspace>);
 await waitFor(()=>expect(adapter.renderPage).toHaveBeenCalledWith("candidate",2,1600));expect(screen.getByLabelText("draft")).toHaveValue("retained");
 v.unmount();await act(async()=>resolve("late"));expect(done).toHaveBeenCalledTimes(3);
});
it("keeps Original selected across edited results and can retry their raster without switching views",async()=>{
 const done=vi.fn().mockResolvedValue(undefined);
 const candidate=(id:string)=>({document:{id,name:"preview",pages:[]},pageIndex:0,release:vi.fn(),retain:vi.fn(()=>done)});
 const first=candidate("candidate-first"),second=candidate("candidate-second");
 let failSecond=true;
 const adapter={...createDemoAdapter(),renderPage:vi.fn(async(id:string)=>{
  if(id===second.document.id&&failSecond){failSecond=false;throw new Error("Edited render failed");}
  return id;
 })};
 const ready=vi.fn();
 const props={adapter,sourceId:"source",pageIndex:0,pageWidth:800,pageHeight:900,overlays:[],candidate:first,onReady:ready,
  choosing:false,enabled:true,runs:[],selected:[],onToggle:vi.fn(),onChange:vi.fn(),onGestureActive:vi.fn(),
  canvas:{pageId:"p",sessionKey:"s",zoom:100,onLocate:vi.fn(),onModalChange:vi.fn(),renderCanvas:({raster,editedRaster}:CanvasParagraphView)=><><output data-testid="canvas">{raster.url}</output>{editedRaster&&<img data-testid="edited-paragraph-raster" src={editedRaster.url} onLoad={editedRaster.onImageLoad}/>}</>}};
 const view=render(<Workspace {...props}><input aria-label="draft" defaultValue="Retained"/></Workspace>);
 fireEvent.load(await screen.findByTestId("edited-paragraph-raster"));await screen.findByText(first.document.id);
 const original=screen.getByRole("button",{name:"Original"});
 original.focus();fireEvent.click(original);
 view.rerender(<Workspace {...props} candidate={null}><input aria-label="draft" defaultValue="Retained"/></Workspace>);
 view.rerender(<Workspace {...props} candidate={second}><input aria-label="draft" defaultValue="Retained"/></Workspace>);
 expect(await screen.findByRole("alert")).toHaveTextContent("Edited render failed");
 expect(original).toHaveFocus();
 expect(original).toHaveAttribute("aria-pressed","true");
 expect(screen.getByTestId("canvas")).toHaveTextContent("source");
 expect(ready).not.toHaveBeenCalledWith(second,800);
 fireEvent.click(screen.getByRole("button",{name:"Retry edited preview"}));
 const pending=await screen.findByTestId("edited-paragraph-raster");expect(ready).not.toHaveBeenCalledWith(second,800);fireEvent.load(pending);expect(ready).toHaveBeenCalledWith(second,800);
 expect(screen.getByTestId("canvas")).toHaveTextContent("source");
 fireEvent.click(screen.getByRole("button",{name:"Edited"}));
 expect(screen.getByTestId("canvas")).toHaveTextContent(second.document.id);
});
