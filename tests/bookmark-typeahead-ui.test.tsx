import {act,cleanup,fireEvent,render,screen} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import {BookmarkSidebar} from "../src/components/BookmarkSidebar";
import {createDemoAdapter} from "../src/editor/adapter";
import {createSession} from "../src/editor/workspace";
import type {DocumentBookmark,PdfValue} from "../src/editor/types";

afterEach(()=>{cleanup();vi.restoreAllMocks();});
const destination:PdfValue={kind:"array",value:[{kind:"page",value:"1"},{kind:"name",value:[70,105,116]}]};
const make=(title:string,index:number):DocumentBookmark=>({id:String(index),title,level:0,destination});
function setup(bookmarks=["Alpha","Beta","Bravo","Chapter 1","Chapter 2","River"].map(make),readOnly=false){
 const document=createSession({id:"source",name:"Book.pdf",pages:[{width:300,height:400},{width:300,height:400}],bookmarks},createDemoAdapter(),100).history.present;
 const props={document,disabled:false,readOnly,onNavigate:vi.fn(),onAdd:vi.fn(),onEdit:vi.fn(),onMove:vi.fn(),onRemove:vi.fn(),onDiscardError:vi.fn()};
 const view=render(<BookmarkSidebar {...props}/>);
 const row=(title:string)=>screen.getByRole("treeitem",{name:new RegExp("^"+title+" —")});
 act(()=>row("Alpha").focus());
 return {props,view,row};
}
const key=(value:string,other={})=>fireEvent.keyDown(document.activeElement!,{key:value,...other});

it("selects visible title prefixes without navigating or changing the document",()=>{
 const {props,row}=setup(),original=JSON.stringify(props.document);
 key("b");expect(row("Beta")).toHaveFocus();expect(row("Beta")).toHaveAttribute("aria-selected","true");
 key("r");expect(row("Bravo")).toHaveFocus();key("a");expect(row("Bravo")).toHaveFocus();
 expect(props.onNavigate).not.toHaveBeenCalled();expect(JSON.stringify(props.document)).toBe(original);
 key("Enter");expect(props.onNavigate).toHaveBeenCalledOnce();expect(props.onNavigate).toHaveBeenCalledWith(props.document.pages[1].id);
});
it("cycles a repeated letter, wraps, and does not focus collapsed descendants",()=>{
 const {row}=setup([make("Alpha",0),{...make("Hidden parent",1),closed:true}, {...make("Beta hidden",2),level:1},make("Beta",3),make("Bravo",4)]);
 key("b");expect(row("Beta")).toHaveFocus();key("b");expect(row("Bravo")).toHaveFocus();key("b");expect(row("Beta")).toHaveFocus();
 expect(screen.queryByRole("treeitem",{name:/^Beta hidden/})).not.toBeInTheDocument();
 expect(row("Hidden parent")).toHaveAttribute("aria-expanded","false");
});
it("resets after navigation and after focus leaves the tree",()=>{
 const {row}=setup();key("b");key("ArrowDown");expect(row("Bravo")).toHaveFocus();key("c");expect(row("Chapter 1")).toHaveFocus();
 act(()=>screen.getByRole("button",{name:"Add bookmark…"}).focus());act(()=>row("Beta").focus());
 key("r");expect(row("River")).toHaveFocus();
});
it("resets a prefix when a branch is toggled with the pointer",()=>{
 const {row}=setup([make("Alpha",0),make("Beta",1),{...make("Branch child",2),level:1},make("River",3)]);
 key("b");expect(row("Beta")).toHaveFocus();fireEvent.click(screen.getByRole("button",{name:"Collapse Beta"}));
 key("r");expect(row("River")).toHaveFocus();expect(row("Beta")).toHaveAttribute("aria-expanded","false");
});
it("expires the prefix and preserves standalone Space activation",()=>{
 let now=100;vi.spyOn(Date,"now").mockImplementation(()=>now);
 const {props,row}=setup();key("b");now+=800;key("r");expect(row("River")).toHaveFocus();
 now+=800;key(" ");expect(props.onNavigate).toHaveBeenCalledOnce();
});
it("extends active prefixes with spaces without accidentally activating a page",()=>{
 const {props,row}=setup();for(const letter of "Chapter 2")key(letter);
 expect(row("Chapter 2")).toHaveFocus();expect(props.onNavigate).not.toHaveBeenCalled();
 key("Enter");expect(props.onNavigate).toHaveBeenCalledOnce();
});
it("ignores modified, composing and dead/process keys, including default behavior",()=>{
 const {row}=setup();
 for(const extra of [{ctrlKey:true},{altKey:true},{metaKey:true},{isComposing:true}])expect(key("b",extra)).toBe(true);
 expect(key("Dead")).toBe(true);expect(key("Process")).toBe(true);expect(row("Alpha")).toHaveFocus();
 key("B",{shiftKey:true});expect(row("Beta")).toHaveFocus();
});
it("resets on bookmark data changes and disabled transitions; read-only still navigates",()=>{
 const {props,view,row}=setup(undefined,true);key("b");expect(row("Beta")).toHaveFocus();
 view.rerender(<BookmarkSidebar {...props} disabled/>);expect(key("r")).toBe(true);expect(row("Beta")).toHaveFocus();
 view.rerender(<BookmarkSidebar {...props}/>);key("r");expect(row("River")).toHaveFocus();
 view.rerender(<BookmarkSidebar {...props} document={{...props.document,bookmarks:[...props.document.bookmarks!]}}/>);
 key("b");expect(row("Beta")).toHaveFocus();key("Enter");expect(props.onNavigate).toHaveBeenCalledOnce();
});
it("does not activate or intercept an IME Enter carrying the 229 sentinel",()=>{
 const {props,row}=setup();expect(key("Enter",{keyCode:229,isComposing:false})).toBe(true);
 expect(props.onNavigate).not.toHaveBeenCalled();expect(row("Alpha")).toHaveFocus();
});
it("retains the prefix across bare Shift before a shifted letter or space",()=>{
 const {props,row}=setup();key("b");expect(key("Shift",{shiftKey:true})).toBe(true);
 key("R",{shiftKey:true});expect(row("Bravo")).toHaveFocus();expect(props.onNavigate).not.toHaveBeenCalled();
 key("Home");key("b");key("Shift",{shiftKey:true});key(" ",{shiftKey:true});
 expect(props.onNavigate).not.toHaveBeenCalled();expect(row("Beta")).toHaveFocus();
});
it("clears a previous row's prefix after an independent internal focus transfer",()=>{
 const {props,row}=setup();key("b");expect(row("Beta")).toHaveFocus();
 act(()=>row("Alpha").focus());key("r");expect(row("River")).toHaveFocus();
 key("Home");key("b");act(()=>row("Alpha").focus());key(" ");
 expect(props.onNavigate).toHaveBeenCalledOnce();expect(row("Alpha")).toHaveFocus();
});
