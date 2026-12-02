import {act,cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import {useState} from "react";
import {ExistingTextLayer} from "../src/components/ExistingTextLayer";
import {Modal} from "../src/components/Modal";
import {createDemoAdapter} from "../src/editor/adapter";
import {clearRenderCache} from "../src/components/PageView";

const page={id:"cache-page",sourceId:"cache-ui",pageIndex:0,width:400,height:500,rotation:0 as const,overlays:[]};
const run={objectIndex:1,text:"Original paragraph",fontName:"Helvetica",fontSize:12,bounds:{x:20,y:30,width:100,height:15},supported:true};
afterEach(()=>{cleanup();clearRenderCache([page.sourceId,"updated-cache-ui"]);});
it("reuses unchanged page inspection when the paragraph workspace unmounts and restores the hit layer",async()=>{
 const adapter={...createDemoAdapter(),listTextRuns:vi.fn().mockResolvedValue({runs:[run]}),listFormTextRuns:vi.fn().mockResolvedValue({runs:[]})};
 const first=render(<svg><ExistingTextLayer adapter={adapter} page={page}/></svg>);
 await screen.findByRole("button",{name:"Edit text: Original paragraph"});first.unmount();
 render(<svg><ExistingTextLayer adapter={adapter} page={page}/></svg>);
 await screen.findByRole("button",{name:"Edit text: Original paragraph"});
 expect(adapter.listTextRuns).toHaveBeenCalledTimes(1);expect(adapter.listFormTextRuns).toHaveBeenCalledTimes(1);
});
it("reinspects released workspace sources even if the same adapter and page ID return",async()=>{
 const adapter={...createDemoAdapter(),listTextRuns:vi.fn().mockResolvedValueOnce({runs:[run]}).mockResolvedValue({runs:[{...run,text:"Reopened source"}]})};
 const first=render(<svg><ExistingTextLayer adapter={adapter} page={page}/></svg>);
 await screen.findByRole("button",{name:"Edit text: Original paragraph"});first.unmount();clearRenderCache([page.sourceId]);
 render(<svg><ExistingTextLayer adapter={adapter} page={page}/></svg>);
 await screen.findByRole("button",{name:"Edit text: Reopened source"});expect(adapter.listTextRuns).toHaveBeenCalledTimes(2);
});

it("retries an incomplete inspection without discarding the editable outlines already found",async()=>{
 let finish!:(result:{runs:(typeof run)[]})=>void;
 const listTextRuns=vi.fn().mockRejectedValueOnce(new Error("Text scan interrupted"))
  .mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;}));
 const listFormTextRuns=vi.fn().mockResolvedValue({runs:[{...run,objectPath:[5,1],text:"Reusable text"}]});
 const adapter={...createDemoAdapter(),listTextRuns,listFormTextRuns};
 const onEditText=vi.fn();
 render(<svg><ExistingTextLayer adapter={adapter} page={page} onEditText={onEditText}/></svg>);
 expect(await screen.findByRole("alert")).toHaveTextContent("Text scan interrupted");
 expect(screen.getByRole("button",{name:"Edit text: Reusable text"})).toBeVisible();
 const retry=screen.getByRole("button",{name:"Retry finding text"});
 retry.focus();
 fireEvent.click(retry);
 await waitFor(()=>expect(listTextRuns).toHaveBeenCalledTimes(2));
 expect(retry).toHaveFocus();
 expect(retry).toHaveAttribute("aria-disabled","true");
 fireEvent.click(retry);
 expect(listTextRuns).toHaveBeenCalledTimes(2);
 expect(screen.getByRole("button",{name:"Edit text: Reusable text"})).toBeVisible();
 await act(async()=>finish({runs:[run]}));
 const recovered=await screen.findByRole("button",{name:"Edit text: Original paragraph"});
 expect(recovered).toHaveFocus();
 expect(screen.queryByRole("alert")).toBeNull();
 expect(screen.queryByRole("button",{name:"Retry finding text"})).toBeNull();
 fireEvent.keyDown(recovered,{key:"Enter"});
 expect(onEditText).toHaveBeenCalledWith(run);
 expect(listFormTextRuns).toHaveBeenCalledTimes(1);
});

it("shows the inspection reason without a retry for a successfully inspected empty page",async()=>{
 const adapter={...createDemoAdapter(),listTextRuns:vi.fn().mockResolvedValue({runs:[],reason:"No editable text on this page."})};
 render(<svg><ExistingTextLayer adapter={adapter} page={page}/></svg>);
 expect(await screen.findByText("No editable text on this page.")).toBeVisible();
 expect(screen.queryByRole("alert")).toBeNull();
 expect(screen.queryByRole("button",{name:"Retry finding text"})).toBeNull();
});

it.each([[false,false],[false,true],[true,false],[true,true]])("returns keyboard focus after applying (paragraph moved: %s, focus left page: %s)",async (moved,moveFocus)=>{
 let finish!:(result:{runs:(typeof run)[]})=>void;
 const neighbor={...run,objectIndex:0,text:"Before the edit",bounds:{...run.bounds,y:10}};
 const updated={...run,objectIndex:3,text:"Updated paragraph",bounds:{...run.bounds,y:moved?210:run.bounds.y}};
 const bounds={x:20,y:210,width:150,height:55};
 const listTextRuns=vi.fn().mockResolvedValueOnce({runs:[neighbor,run]})
  .mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;}));
 const adapter={...createDemoAdapter(),listTextRuns};
 function EditFixture(){
  const [sourceId,setSourceId]=useState(page.sourceId);
  const [editing,setEditing]=useState(false);
  return <div>
   <button type="button">Other control</button>
   <div data-page-id={page.id} aria-label="Page to edit" tabIndex={-1}>
    <svg><ExistingTextLayer adapter={adapter} page={{...page,sourceId}} editedParagraphBounds={moved&&sourceId==="updated-cache-ui"?bounds:undefined} onEditText={()=>setEditing(true)}/></svg>
   </div>
   {editing&&<Modal title="Edit text" onClose={()=>setEditing(false)}>
    <button type="button" onClick={()=>{setSourceId("updated-cache-ui");setEditing(false);}}>Apply edit</button>
   </Modal>}
  </div>;
 }
 render(<EditFixture/>);
 const original=await screen.findByRole("button",{name:"Edit text: Original paragraph"});
 act(()=>original.focus());
 fireEvent.keyDown(original,{key:"Enter"});
 fireEvent.click(screen.getByRole("button",{name:"Apply edit"}));
 await waitFor(()=>expect(screen.getByLabelText("Page to edit")).toHaveFocus());
 expect(original).not.toBeInTheDocument();
 if(moveFocus)act(()=>screen.getByRole("button",{name:"Other control"}).focus());
 await waitFor(()=>expect(listTextRuns).toHaveBeenCalledTimes(2));
 await act(async()=>finish({runs:[neighbor,updated]}));
 const target=moveFocus?screen.getByRole("button",{name:"Other control"}):await screen.findByRole("button",{name:"Edit text: Updated paragraph"});
 expect(target).toHaveFocus();
});
