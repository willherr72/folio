import {act, cleanup, fireEvent, render, screen} from "@testing-library/react";
import {afterEach, expect, it, vi} from "vitest";
import {TextGroupDialog} from "../src/components/TextGroupDialog";
import type {EditableTextRun, TextGroupPreview} from "../src/editor/types";
const runs: EditableTextRun[] = ["Hello ", "world", "!"].map((text, objectIndex)=>({text,objectIndex,fontName:"Helvetica",fontSize:12,bounds:{x:objectIndex*30,y:20,width:30,height:12},supported:true}));
const preview: TextGroupPreview = {objectIndices:[0,1],text:"Hello world",fontName:"Helvetica",fontSize:12};
const options=()=>({anchor:runs[0],runs,busy:false,error:null,onInspect:vi.fn().mockResolvedValue(preview),onApply:vi.fn(),onCancel:vi.fn()});
afterEach(cleanup);
it("zooms to the checked group and compares it without rebuilding the candidate",async()=>{
 const props=options(),original=vi.fn().mockResolvedValue("data:image/png;base64,BB");
 const candidate={url:"data:image/png;base64,AA",renderOriginal:original,apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};
 const onPreview=vi.fn().mockResolvedValue(candidate);
 render(<TextGroupDialog {...props} previewPage={{width:90,height:100,rotation:0}} onPreview={onPreview}/>);
 fireEvent.click(screen.getByRole("checkbox",{name:"world"}));
 fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
 fireEvent.change(await screen.findByRole("textbox",{name:"Replacement text"}),{target:{value:"Changed"}});
 fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
 const edited=await screen.findByAltText("Rendered PDF page with replacement text");
 const pane=screen.getByRole("region",{name:"PDF preview image"});
 Object.defineProperties(pane,{clientWidth:{value:90},clientHeight:{value:100},scrollWidth:{value:180},scrollHeight:{value:200}});
 fireEvent.click(screen.getByRole("button",{name:"Zoom to edited text"}));
 expect(pane.scrollLeft).toBe(15);
 fireEvent.click(screen.getByRole("button",{name:"Show original page"}));
 fireEvent.load(await screen.findByAltText("Original PDF page"));
 expect(edited).toHaveAttribute("aria-hidden","true");
 expect(pane.scrollLeft).toBe(15);
 fireEvent.click(screen.getByRole("button",{name:"Show edited page"}));
 expect(edited).not.toHaveAttribute("aria-hidden");
 expect(original).toHaveBeenCalledOnce();expect(onPreview).toHaveBeenCalledOnce();
 fireEvent.click(screen.getByRole("button",{name:"Apply changes"}));
 expect(candidate.apply).toHaveBeenCalledOnce();expect(props.onApply).not.toHaveBeenCalled();
});
it.each([["first\r\nsecond","Keep first\nsecond"],["x".repeat(1000),"Keep "+"x".repeat(1000)]])("stages a paragraph paste without changing the checked line",async(clipboard,replacement)=>{
 const props=options(),onEditParagraph=vi.fn();
 const view=render(<TextGroupDialog {...props} onEditParagraph={onEditParagraph}/>);
 fireEvent.click(screen.getByRole("checkbox",{name:"world"}));
 fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
 const field=await screen.findByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
 fireEvent.change(field,{target:{value:"Keep draft"}});
 field.setSelectionRange(5,10,"backward");
 const paste=(text:string)=>fireEvent.paste(field,{clipboardData:{getData:()=>text}});
 expect(paste(clipboard)).toBe(false);
 expect(field).toHaveValue("Keep draft");
 expect(screen.getByRole("button",{name:"Apply changes"})).toBeDisabled();
 expect(paste("z".repeat(4097))).toBe(false);
 expect(screen.getByRole("alert")).toHaveTextContent("too long");
 fireEvent.click(screen.getByRole("button",{name:"Paste as paragraph"}));
 expect(onEditParagraph).toHaveBeenCalledWith(preview,{
   originalText:preview.text,replacement,font:null,
   selection:{start:replacement.length,end:replacement.length,direction:"forward"},
 });
 view.rerender(<TextGroupDialog {...props} onEditParagraph={onEditParagraph} suspended/>);
 view.rerender(<TextGroupDialog {...props} onEditParagraph={onEditParagraph}/>);
 expect(screen.getByRole("button",{name:"Paste as paragraph"})).toBeEnabled();
 fireEvent.click(screen.getByRole("button",{name:"Discard paste"}));
 expect(field).toHaveValue("Keep draft");
 expect(field).toHaveFocus();
 expect([field.selectionStart,field.selectionEnd,field.selectionDirection]).toEqual([5,10,"backward"]);
 expect(screen.getByRole("button",{name:"Apply changes"})).toBeEnabled();
 expect(props.onApply).not.toHaveBeenCalled();
});
it("rejects a paste that would silently truncate the checked group draft",async()=>{
 const props=options();render(<TextGroupDialog {...props}/>);
 fireEvent.click(screen.getByRole("checkbox",{name:"world"}));
 fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
 const field=await screen.findByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
 fireEvent.change(field,{target:{value:"Keep draft"}});
 field.setSelectionRange(5,10);
 const paste=(length:number)=>fireEvent.paste(field,{clipboardData:{getData:()=>"x".repeat(length)}});
 expect(paste(996)).toBe(false);
 expect(field).toHaveValue("Keep draft");
 expect(screen.getByRole("alert")).toHaveTextContent("1,000");
 expect(paste(995)).toBe(true);
 expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
it("preserves the edited group and caret across a refused recheck and retry",async()=>{
 const props=options();render(<TextGroupDialog {...props}/>);
 fireEvent.click(screen.getByRole("checkbox",{name:"world"}));fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
 let field=await screen.findByRole("textbox",{name:"Replacement text"}) as HTMLInputElement;
 fireEvent.change(field,{target:{value:"Keep this group"}});field.setSelectionRange(5,9,"backward");
 props.onInspect.mockRejectedValueOnce(new Error("Try again"));
 fireEvent.click(screen.getByRole("button",{name:"Check selection"}));expect(await screen.findByRole("alert")).toHaveTextContent("Try again");
 fireEvent.click(screen.getByRole("button",{name:"Check selection"}));field=await screen.findByRole("textbox",{name:"Replacement text"}) as HTMLInputElement;
 expect(field).toHaveValue("Keep this group");expect(field).toHaveFocus();expect([field.selectionStart,field.selectionEnd,field.selectionDirection]).toEqual([5,9,"backward"]);
});
it("ignores a delayed group check after Back even before unmount",async()=>{
 let resolve!:(value:TextGroupPreview)=>void;const props=options(),back=vi.fn();props.onInspect.mockImplementation(()=>new Promise(done=>resolve=done));
 render(<TextGroupDialog {...props} onBack={back}/>);fireEvent.click(screen.getByRole("checkbox",{name:"world"}));fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
 fireEvent.click(screen.getByRole("button",{name:"Back to Edit text"}));await act(async()=>resolve(preview));
 expect(back).toHaveBeenCalledOnce();expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
});
it("refuses changed source text on a same-membership retry without losing the draft",async()=>{
 const props=options();render(<TextGroupDialog {...props}/>);fireEvent.click(screen.getByRole("checkbox",{name:"world"}));fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
 fireEvent.change(await screen.findByRole("textbox",{name:"Replacement text"}),{target:{value:"Keep this group"}});
 props.onInspect.mockResolvedValueOnce({...preview,text:"changed source"});fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
 expect(await screen.findByRole("alert")).toHaveTextContent("checked source text changed");
 fireEvent.click(screen.getByRole("button",{name:"Check selection"}));expect(await screen.findByRole("textbox",{name:"Replacement text"})).toHaveValue("Keep this group");
});
it("shows the group's measured size and preserves the inspected payload",async()=>{
 const measured={...preview,fontSize:1,displayFontSize:20.4};const props=options();render(<TextGroupDialog {...props} onInspect={vi.fn().mockResolvedValue(measured)}/>);
 fireEvent.click(screen.getByRole("checkbox",{name:"world"}));fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
 expect(await screen.findByText("Helvetica · 20.4 pt")).toBeInTheDocument();
 fireEvent.change(screen.getByRole("textbox",{name:"Replacement text"}),{target:{value:"Changed"}});fireEvent.click(screen.getByRole("button",{name:"Apply changes"}));expect(props.onApply).toHaveBeenCalledWith(measured,"Changed");expect(measured.fontSize).toBe(1);
});
it("shows the inspected group's embedded display label",async()=>{
 const labelled={...preview,fontName:`Folio${"c".repeat(64)}`,fontDisplayName:"DejaVu Serif"};
 const props=options();render(<TextGroupDialog {...props} onInspect={vi.fn().mockResolvedValue(labelled)}/>);
 fireEvent.click(screen.getByRole("checkbox",{name:"world"}));fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
 expect(await screen.findByText(/DejaVu Serif.*12/)).toBeInTheDocument();
 expect(screen.queryByText(new RegExp(labelled.fontName))).not.toBeInTheDocument();
});
it("bounds nearby choices, caps membership at eight and requires consecutive pieces",()=>{
 const many=Array.from({length:30},(_,objectIndex)=>({...runs[0],objectIndex,text:`Piece ${objectIndex}`}));
 const props=options();render(<TextGroupDialog {...props} anchor={many[10]} runs={many}/>);
 expect(screen.getAllByRole("checkbox")).toHaveLength(17);expect(screen.queryByRole("checkbox",{name:"Piece 1"})).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole("checkbox",{name:"Piece 12"}));expect(screen.getByRole("button",{name:"Check selection"})).toBeDisabled();
 fireEvent.click(screen.getByRole("checkbox",{name:"Piece 11"}));expect(screen.getByRole("button",{name:"Check selection"})).toBeEnabled();
 for(let index=13;index<=17;index++)fireEvent.click(screen.getByRole("checkbox",{name:`Piece ${index}`}));
 expect(screen.getByRole("checkbox",{name:"Piece 18"})).toBeDisabled();expect(screen.getByRole("checkbox",{name:"Piece 12"})).toBeEnabled();
});
it("requires explicit selection and native verification before showing a replacement",async()=>{
 const props=options();render(<TextGroupDialog {...props}/>);
 expect(screen.getByRole("checkbox",{name:/Hello/})).toBeChecked();
 expect(screen.getByRole("checkbox",{name:/Hello/})).toBeDisabled();
 expect(screen.getByRole("checkbox",{name:"world"})).not.toBeChecked();
 expect(screen.getByRole("button",{name:"Check selection"})).toBeDisabled();
 expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole("checkbox",{name:"world"}));
 fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
 const input=await screen.findByRole("textbox",{name:"Replacement text"});
 expect(props.onInspect).toHaveBeenCalledWith([0,1]);expect(input).toHaveValue("Hello world");
 fireEvent.change(input,{target:{value:"Hi world"}});fireEvent.submit(input.closest("form")!);
 expect(props.onApply).toHaveBeenCalledWith(preview,"Hi world");
});
it("invalidates a delayed check when selection changes and when cancelled",async()=>{
 let resolve!:(value:TextGroupPreview)=>void;const props=options();props.onInspect.mockImplementation(()=>new Promise(done=>{resolve=done;}));
 render(<TextGroupDialog {...props}/>);fireEvent.click(screen.getByRole("checkbox",{name:"world"}));fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
 fireEvent.click(screen.getByRole("checkbox",{name:"!"}));await act(async()=>resolve(preview));
 expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole("checkbox",{name:"!"}));fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
 fireEvent.click(screen.getByRole("button",{name:"Cancel"}));await act(async()=>resolve(preview));
 expect(props.onCancel).toHaveBeenCalledOnce();expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
});
it("keeps the draft after apply errors and blocks changing or cancelling during apply",async()=>{
 const props=options();const view=render(<TextGroupDialog {...props}/>);
 fireEvent.click(screen.getByRole("checkbox",{name:"world"}));fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
 const input=await screen.findByRole("textbox",{name:"Replacement text"});fireEvent.change(input,{target:{value:"A longer draft"}});
 view.rerender(<TextGroupDialog {...props} busy/>);fireEvent.keyDown(input,{key:"Escape"});
 expect(props.onCancel).not.toHaveBeenCalled();expect(screen.getByRole("checkbox",{name:"world"})).toBeDisabled();
 view.rerender(<TextGroupDialog {...props} error="Text does not fit"/>);
 expect(input).toHaveValue("A longer draft");expect(screen.getByRole("alert")).toHaveTextContent("Text does not fit");
 expect(screen.getByRole("button",{name:"Apply changes"})).toBeEnabled();
 fireEvent.click(screen.getByRole("checkbox",{name:"!"}));expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
});
