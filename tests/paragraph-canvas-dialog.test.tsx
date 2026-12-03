import {act,cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,beforeEach,expect,it,vi} from "vitest";
import {StyledParagraphDialog} from "../src/components/StyledParagraphDialog";
import {TextParagraphDialog} from "../src/components/TextParagraphDialog";
import {fontApi,flushFontReleases,type FontInfo} from "../src/editor/custom-fonts";
import {Modal} from "../src/components/Modal";
import {createDemoAdapter} from "../src/editor/adapter";
import type {CanvasParagraphView} from "../src/editor/paragraph-canvas";
import {styledEditorFixture} from "./fixtures/styled-editor-data";
vi.mock("../src/components/FontPicker",()=>({FontPicker:({onClose,onChoose}:{onClose:()=>void;onChoose:(font:FontInfo)=>void})=><Modal title="Test fonts" onClose={onClose}><button onClick={onClose}>Close fonts</button><button onClick={()=>onChoose({id:"b".repeat(64),name:"Canvas font",weight:400,italic:false,coverage:[[32,255]]})}>Choose test font</button></Modal>}));
const selection=styledEditorFixture(),anchor={objectIndex:0,text:"one ",fontName:"Courier",fontSize:12,bounds:{x:20,y:30,width:30,height:12},supported:true};
beforeEach(()=>{vi.spyOn(fontApi,"release").mockResolvedValue(undefined);});
afterEach(async()=>{cleanup();await flushFontReleases();vi.restoreAllMocks();});
it.each(["styled","uniform"])("checks and applies a %s paragraph from the keyboard only after its raster is ready",async kind=>{
 const candidate={id:"keyboard-preview",name:"Preview",pages:[{width:400,height:500}]};
 const preview=vi.fn().mockResolvedValue(candidate);
 const adapter={...createDemoAdapter(),listTextRuns:vi.fn().mockResolvedValue({runs:[anchor]}),
  suggestStyledParagraph:vi.fn().mockResolvedValue(selection),inspectStyledParagraph:vi.fn(),previewStyledParagraph:preview,
  suggestTextParagraph:vi.fn().mockResolvedValue({...selection,fontName:"Courier",fontSize:12,color:"#000000"}),inspectTextParagraph:vi.fn(),
  previewTextParagraph:preview,renderPage:vi.fn().mockResolvedValue("data:page"),closeDocument:vi.fn().mockResolvedValue(undefined)};
 const canvas={pageId:"p",sessionKey:"s",zoom:100,onLocate:vi.fn(),onModalChange:vi.fn(),
  renderCanvas:({editedRaster:raster}:CanvasParagraphView)=>raster?<img data-testid="edited-paragraph-raster" src={raster.url} onLoad={raster.onImageLoad}/>:null};
 const onApply=vi.fn().mockReturnValue(true),Dialog=kind==="styled"?StyledParagraphDialog:TextParagraphDialog;
 render(<Dialog adapter={adapter} sourceId="source" pageIndex={0} pageWidth={400} pageHeight={500} anchor={anchor} onApply={onApply} onCancel={vi.fn()} canvas={canvas}/>);
 const input=await screen.findByRole("textbox",{name:"Paragraph text"});
 const key=(options:KeyboardEventInit={})=>fireEvent.keyDown(input,{key:"Enter",ctrlKey:true,...options});
 key({isComposing:true});
 key({repeat:true});
 key({shiftKey:true});
 expect(preview).not.toHaveBeenCalled();
 expect(onApply).not.toHaveBeenCalled();
 key();
 expect(preview).toHaveBeenCalledOnce();
 const raster=await screen.findByTestId("edited-paragraph-raster");
 key({shiftKey:true});
 expect(onApply).not.toHaveBeenCalled();
 fireEvent.load(raster);
 await waitFor(()=>expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled());
 key({shiftKey:true,repeat:true});
 expect(onApply).not.toHaveBeenCalled();
 key({shiftKey:true});
 expect(onApply).toHaveBeenCalledWith(candidate);
 expect(preview).toHaveBeenCalledOnce();
});
it.each(["styled","uniform"])("previews the latest %s draft only when automatic preview is enabled",async kind=>{
 const preview=vi.fn().mockResolvedValue({id:"auto-preview",name:"preview",pages:[{width:400,height:500}]});
 const adapter={...createDemoAdapter(),listTextRuns:vi.fn().mockResolvedValue({runs:[anchor]}),suggestStyledParagraph:vi.fn().mockResolvedValue(selection),inspectStyledParagraph:vi.fn(),previewStyledParagraph:preview,
  suggestTextParagraph:vi.fn().mockResolvedValue({...selection,text:"one two",fontName:"Courier",fontSize:12,color:"#000000"}),inspectTextParagraph:vi.fn(),previewTextParagraph:preview,renderPage:vi.fn().mockResolvedValue("data:page"),closeDocument:vi.fn().mockResolvedValue(undefined)};
 const canvas={pageId:"p",sessionKey:"s",zoom:100,onLocate:vi.fn(),onModalChange:vi.fn(),renderCanvas:({editedRaster:raster}:CanvasParagraphView)=>raster?<img data-testid="edited-paragraph-raster" src={raster.url} onLoad={raster.onImageLoad} onError={raster.onImageError}/>:null};
 const onApply=vi.fn();
 const Dialog=kind==="styled"?StyledParagraphDialog:TextParagraphDialog;
 render(<Dialog adapter={adapter} sourceId="auto-preview-source" pageIndex={0} pageWidth={400} pageHeight={500} anchor={anchor} onApply={onApply} onCancel={vi.fn()} canvas={canvas}/>);
 const input=await screen.findByRole("textbox",{name:"Paragraph text"});
 const type=(text:string)=>{
  if(kind==="uniform")fireEvent.change(input,{target:{value:text}});
  else act(()=>input.dispatchEvent(new InputEvent("beforeinput",{bubbles:true,cancelable:true,inputType:"insertText",data:text})));
 };
 const automatic=screen.getByRole("checkbox",{name:"Preview as you edit"});
 expect(automatic).not.toBeChecked();
 type("Manual draft");
 await act(async()=>{await new Promise(resolve=>setTimeout(resolve,400));});
 expect(preview).not.toHaveBeenCalled();
 fireEvent.click(automatic);
 if(kind==="uniform"){
  fireEvent.compositionStart(input);type("Composing");
  await act(async()=>{await new Promise(resolve=>setTimeout(resolve,400));});
  expect(preview).not.toHaveBeenCalled();
  fireEvent.compositionEnd(input);
 }
 type("Next draft");type("final");
 expect(preview).not.toHaveBeenCalled();
 await waitFor(()=>expect(preview).toHaveBeenCalledOnce());
 fireEvent.load(await screen.findByTestId("edited-paragraph-raster"));await waitFor(()=>expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled());
 const submitted=preview.mock.lastCall;
 expect(JSON.stringify(submitted)).toContain("final");
 expect(onApply).not.toHaveBeenCalled();
 const original=screen.getByRole("button",{name:"Original"});
 const edited=screen.getByRole("button",{name:"Edited"});
 const apply=screen.getByRole("button",{name:"Apply paragraph"});
 expect(edited).toHaveAttribute("aria-pressed","true");
 fireEvent.click(original);
 type("Another draft");
 await waitFor(()=>expect(preview).toHaveBeenCalledTimes(2));
 fireEvent.load(await screen.findByTestId("edited-paragraph-raster"));
 await waitFor(()=>expect(apply).toBeEnabled());
 expect(original).toHaveAttribute("aria-pressed","true");
 fireEvent.click(screen.getByRole("button",{name:"Preview paragraph"}));
 expect(apply).toBeDisabled();
 fireEvent.load(await screen.findByTestId("edited-paragraph-raster"));
 await waitFor(()=>expect(apply).toBeEnabled());
 expect(edited).toHaveAttribute("aria-pressed","true");
 type("Do not render");fireEvent.click(automatic);
 await act(async()=>{await new Promise(resolve=>setTimeout(resolve,400));});
 expect(preview).toHaveBeenCalledTimes(3);
 expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeDisabled();
});
it.each([
 ["styled","Cancel adjustment"],["uniform","Check selection"],
 ["styled","different pieces"],["uniform","different pieces"],
])("keeps queued %s previews associated with the draft after %s",async (kind,action)=>{
 const preview=vi.fn().mockResolvedValue({id:"queued-preview",name:"preview",pages:[{width:400,height:500}]});
 const next={...selection,objectIndices:[0],text:"one ",runs:[selection.runs[0]],styles:[selection.styles[0]]};
 const uniform={...selection,fontName:"Courier",fontSize:12,color:"#000000"};
 const adapter={...createDemoAdapter(),listTextRuns:vi.fn().mockResolvedValue({runs:[anchor,{...anchor,objectIndex:1,text:"two"}]}),
  suggestStyledParagraph:vi.fn().mockResolvedValue(selection),inspectStyledParagraph:vi.fn().mockResolvedValue(next),previewStyledParagraph:preview,
  suggestTextParagraph:vi.fn().mockResolvedValue(uniform),inspectTextParagraph:vi.fn().mockResolvedValue({...uniform,objectIndices:[0],text:"one "}),
  previewTextParagraph:preview,renderPage:vi.fn().mockResolvedValue("data:page"),closeDocument:vi.fn().mockResolvedValue(undefined)};
 const canvas={pageId:"p",sessionKey:"s",zoom:100,onLocate:vi.fn(),onModalChange:vi.fn(),renderCanvas:({editedRaster:raster}:CanvasParagraphView)=>raster?<img data-testid="edited-paragraph-raster" src={raster.url} onLoad={raster.onImageLoad} onError={raster.onImageError}/>:null};
 const Dialog=kind==="styled"?StyledParagraphDialog:TextParagraphDialog;
 render(<Dialog adapter={adapter} sourceId="queued-preview-source" pageIndex={0} pageWidth={400} pageHeight={500} anchor={anchor} onApply={vi.fn()} onCancel={vi.fn()} canvas={canvas}/>);
 const input=await screen.findByRole("textbox",{name:"Paragraph text"});
 fireEvent.click(screen.getByRole("checkbox",{name:"Preview as you edit"}));
 if(kind==="uniform")fireEvent.change(input,{target:{value:"Old queued draft"}});
 else act(()=>input.dispatchEvent(new InputEvent("beforeinput",{bubbles:true,cancelable:true,inputType:"insertText",data:"Old queued draft"})));
 fireEvent.click(screen.getByRole("button",{name:"Adjust selection"}));
 await act(async()=>{await new Promise(resolve=>setTimeout(resolve,400));});
 expect(preview).not.toHaveBeenCalled();
 if(action==="different pieces"){
  fireEvent.click(screen.getByRole("checkbox",{name:"two"}));
  fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
  if(kind==="styled"){
   const startFresh=await screen.findByRole("button",{name:"Start new draft"});
   expect(preview).not.toHaveBeenCalled();
   fireEvent.click(startFresh);
  }
  const current=await screen.findByRole("textbox",{name:"Paragraph text"});
  expect(current).not.toBe(input);
  await act(async()=>{await new Promise(resolve=>setTimeout(resolve,400));});
  expect(preview).not.toHaveBeenCalled();
 }else{
  fireEvent.click(screen.getByRole("button",{name:action}));
  expect(preview).not.toHaveBeenCalled();
  await waitFor(()=>expect(preview).toHaveBeenCalledOnce());
  expect(JSON.stringify(preview.mock.lastCall)).toContain("Old queued draft");
  fireEvent.load(await screen.findByTestId("edited-paragraph-raster"));await waitFor(()=>expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled());
 }
});
it.each(["styled","uniform"])("keeps %s controls in the workspace and updates the complete area",async kind=>{
 let view!:CanvasParagraphView;
 const preview=vi.fn().mockResolvedValue({id:"preview",name:"preview",pages:[{width:400,height:500}]}),adapter={...createDemoAdapter(),listTextRuns:vi.fn().mockResolvedValue({runs:[anchor]}),suggestStyledParagraph:vi.fn().mockResolvedValue(selection),inspectStyledParagraph:vi.fn(),previewStyledParagraph:preview,suggestTextParagraph:vi.fn().mockResolvedValue({...selection,text:"one two",fontName:"Courier",fontSize:12,color:"#000000"}),inspectTextParagraph:vi.fn(),previewTextParagraph:preview,renderPage:vi.fn().mockResolvedValue("data:page"),closeDocument:vi.fn().mockResolvedValue(undefined)};
 const props={adapter,sourceId:"source",pageIndex:0,pageWidth:400,pageHeight:500,anchor,onApply:vi.fn().mockReturnValue(true),onCancel:vi.fn(),canvas:{pageId:"p",sessionKey:"s",zoom:100,onLocate:vi.fn(),onModalChange:vi.fn(),renderCanvas:(v:CanvasParagraphView)=>{view=v;const raster=v.editedRaster;return <div data-testid="main-page">{raster&&<img data-testid="edited-paragraph-raster" src={raster.url} onLoad={raster.onImageLoad} onError={raster.onImageError}/>}</div>;}}};
 const Dialog=kind==="styled"?StyledParagraphDialog:TextParagraphDialog;render(<Dialog {...props}/>);
 await screen.findByRole("textbox",{name:"Paragraph text"});expect(screen.queryByRole("dialog")).toBeNull();await waitFor(()=>expect(view?.enabled).toBe(true));
 act(()=>view.onChange({x:25,y:35,width:180,height:90}));expect(screen.getByRole("spinbutton",{name:"Area width (pt)"})).toHaveValue(180);expect(screen.getByRole("spinbutton",{name:"Area height (pt)"})).toHaveValue(90);
 await waitFor(()=>expect(preview).toHaveBeenCalledOnce());fireEvent.load(await screen.findByTestId("edited-paragraph-raster"));await waitFor(()=>expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeEnabled());
 fireEvent.change(screen.getByRole("spinbutton",{name:"Left (pt)"}),{target:{value:""}});expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeDisabled();
});

it.each(["styled","uniform"])("serializes %s native work and keeps the canvas mounted under the font modal",async kind=>{
 let view!:CanvasParagraphView,finish!:(value:any)=>void;
 const preview=vi.fn().mockImplementation(()=>new Promise(resolve=>finish=resolve)),closed=vi.fn().mockResolvedValue(undefined);
 const adapter={...createDemoAdapter(),listTextRuns:vi.fn().mockResolvedValue({runs:[anchor]}),suggestStyledParagraph:vi.fn().mockResolvedValue(selection),inspectStyledParagraph:vi.fn(),previewStyledParagraph:preview,suggestTextParagraph:vi.fn().mockResolvedValue({...selection,text:"one two",fontName:"Courier",fontSize:12,color:"#000000"}),inspectTextParagraph:vi.fn(),previewTextParagraph:preview,renderPage:vi.fn().mockResolvedValue("data:page"),closeDocument:closed};
 const modal=vi.fn(),props={adapter,sourceId:"source",pageIndex:0,pageWidth:400,pageHeight:500,anchor,onApply:vi.fn().mockReturnValue(true),onCancel:vi.fn(),canvas:{pageId:"p",sessionKey:"s",zoom:100,onLocate:vi.fn(),onModalChange:modal,renderCanvas:(v:CanvasParagraphView)=>{view=v;const raster=v.editedRaster;return <div data-testid="main-page">{raster&&<img data-testid="edited-paragraph-raster" src={raster.url} onLoad={raster.onImageLoad} onError={raster.onImageError}/>}</div>;}}};
 const Dialog=kind==="styled"?StyledParagraphDialog:TextParagraphDialog;render(<Dialog {...props}/>);await screen.findByRole("textbox",{name:"Paragraph text"});await waitFor(()=>expect(view.enabled).toBe(true));
 act(()=>view.onChange({...selection.bounds,width:240}));
 const node=screen.getByTestId("main-page");fireEvent.click(screen.getByRole("button",{name:"Choose substitute font…"}));expect(screen.getByRole("dialog",{name:"Test fonts"})).toBeInTheDocument();expect(screen.getByTestId("main-page")).toBe(node);expect(modal).toHaveBeenLastCalledWith(true);
 await act(async()=>{await new Promise(resolve=>setTimeout(resolve,400));});expect(preview).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole("button",{name:"Choose test font"}));expect(screen.queryByRole("dialog")).toBeNull();expect(props.onCancel).not.toHaveBeenCalled();expect(modal).toHaveBeenLastCalledWith(false);
 fireEvent.click(screen.getByRole("button",{name:"Preview paragraph"}));fireEvent.change(screen.getByRole("spinbutton",{name:"Left (pt)"}),{target:{value:"21"}});
 expect(screen.getByRole("button",{name:"Preview paragraph"})).toBeDisabled();expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeDisabled();expect(preview).toHaveBeenCalledOnce();
 await act(async()=>finish({id:"stale",name:"preview",pages:[{width:400,height:500}]}));await waitFor(()=>expect(closed).toHaveBeenCalledWith("stale"));expect(screen.getByRole("button",{name:"Preview paragraph"})).toBeEnabled();expect(screen.getByRole("button",{name:"Apply paragraph"})).toBeDisabled();
 await act(async()=>{await new Promise(resolve=>setTimeout(resolve,450));});expect(preview).toHaveBeenCalledOnce();
});
