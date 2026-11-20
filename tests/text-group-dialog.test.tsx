import {act, cleanup, fireEvent, render, screen} from "@testing-library/react";
import {afterEach, expect, it, vi} from "vitest";
import {useState} from "react";
import {TextGroupDialog} from "../src/components/TextGroupDialog";
import type {EditableTextRun, TextGroupPreview} from "../src/editor/types";
const runs: EditableTextRun[] = ["Hello ", "world", "!"].map((text, objectIndex)=>({text,objectIndex,fontName:"Helvetica",fontSize:12,bounds:{x:objectIndex*30,y:20,width:30,height:12},supported:true}));
const preview: TextGroupPreview = {objectIndices:[0,1],text:"Hello world",fontName:"Helvetica",fontSize:12};
const options=()=>({anchor:runs[0],runs,busy:false,error:null,onInspect:vi.fn().mockResolvedValue(preview),onApply:vi.fn(),onCancel:vi.fn()});
afterEach(cleanup);
it("previews the checked group by shortcut and applies only after the image loads",async()=>{
 const props=options(),candidate={url:"data:image/png;base64,AA",apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};
 const onPreview=vi.fn().mockResolvedValue(candidate);
 render(<TextGroupDialog {...props} onPreview={onPreview}/>);
 const piece=screen.getByRole("checkbox",{name:"world"});
 fireEvent.click(piece);
 expect(fireEvent.keyDown(piece,{key:"Enter",ctrlKey:true})).toBe(false);
 expect(onPreview).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
 const field=await screen.findByRole("textbox",{name:"Replacement text"});
 fireEvent.change(field,{target:{value:"Updated group"}});
 const apply=()=>fireEvent.keyDown(field,{key:"Enter",ctrlKey:true,shiftKey:true});
 expect(apply()).toBe(false);
 expect(props.onApply).not.toHaveBeenCalled();
 expect(fireEvent.keyDown(field,{key:"Enter",ctrlKey:true})).toBe(false);
 const image=await screen.findByRole("img",{name:"Rendered PDF page with replacement text"});
 expect(onPreview).toHaveBeenCalledWith(preview,"Updated group");
 expect(apply()).toBe(false);
 expect(candidate.apply).not.toHaveBeenCalled();
 fireEvent.load(image);
 expect(apply()).toBe(false);
 expect(candidate.apply).toHaveBeenCalledOnce();
 expect(props.onApply).not.toHaveBeenCalled();
});
it.each([
 {kind:"layout",message:"The replacement would extend outside the visible page.",action:"Wrap in paragraph…"},
 {kind:"font",message:"The embedded font has no verified glyph for U+00E9 (é). Choose an explicit substitute font.",action:"Change font for individual characters…"},
])("restores $kind recovery after a refused selection adjustment",async ({kind,message,action})=>{
 const props=options(),onEditParagraph=vi.fn();
 const onPreview=vi.fn().mockRejectedValue(new Error(message));
 function Editor(){
  const [error,setError]=useState<string|null>(null);
  return <TextGroupDialog {...props} error={error} onDraftChange={()=>setError(null)}
   onApply={()=>setError(message)} onPreview={onPreview} onEditParagraph={onEditParagraph}/>;
 }
 render(<Editor/>);
 fireEvent.click(screen.getByRole("checkbox",{name:"world"}));
 fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
 const field=await screen.findByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
 fireEvent.change(field,{target:{value:"Keep this café"}});
 field.setSelectionRange(4,8,"backward");
 fireEvent.click(screen.getByRole("button",{name:kind==="layout"?"Preview on page":"Apply changes"}));
 expect(await screen.findByRole("alert")).toHaveTextContent(message);
 expect(screen.getByRole("button",{name:action})).toBeEnabled();
 fireEvent.click(screen.getByRole("checkbox",{name:"!"}));
 expect(screen.queryByRole("alert")).not.toBeInTheDocument();
 expect(screen.queryByRole("button",{name:action})).not.toBeInTheDocument();
 props.onInspect.mockRejectedValueOnce(new Error("The selected pieces are on different lines."));
 fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
 expect(await screen.findByRole("alert")).toHaveTextContent("different lines");
 fireEvent.click(screen.getByRole("button",{name:"Cancel adjustment"}));
 expect(screen.getByRole("alert")).toHaveTextContent(message);
 fireEvent.click(screen.getByRole("button",{name:action}));
 expect(onEditParagraph).toHaveBeenCalledWith(preview,{
  originalText:preview.text,replacement:"Keep this café",font:null,selection:{start:4,end:8,direction:"backward"},
 },true);
});
it.each(["before check","pending check","refused check"])("restores the reviewed group when cancelling a selection adjustment (%s)",async phase=>{
 const candidate={url:"data:image/png;base64,AA",apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};
 const props=options(),onPreview=vi.fn().mockResolvedValue(candidate);
 render(<TextGroupDialog {...props} onPreview={onPreview}/>);
 fireEvent.click(screen.getByRole("checkbox",{name:"world"}));
 fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
 const field=await screen.findByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
 fireEvent.change(field,{target:{value:"Keep this"}});
 fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
 const image=await screen.findByAltText("Rendered PDF page with replacement text");
 fireEvent.load(image);
 field.setSelectionRange(3,8,"backward");
 const added=screen.getByRole("checkbox",{name:"!"});
 fireEvent.click(added);
 expect(screen.queryByRole("textbox",{name:"Replacement text"})).not.toBeInTheDocument();
 expect(screen.queryByRole("button",{name:"Apply changes"})).not.toBeInTheDocument();
 const cancel=screen.getByRole("button",{name:"Cancel adjustment"});
 const next={...preview,objectIndices:[0,1,2],text:"Hello world!"};
 let finish:((result:TextGroupPreview)=>void)|undefined;
 if(phase!=="before check"){
  if(phase==="pending check")props.onInspect.mockReturnValueOnce(new Promise(resolve=>{finish=resolve;}));
  else props.onInspect.mockRejectedValueOnce(new Error("This selection changes the layout."));
  fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
  if(phase==="refused check")expect(await screen.findByRole("alert")).toHaveTextContent("changes the layout");
 }
 if(phase==="pending check"){
  expect(cancel).toHaveFocus();
  fireEvent.keyDown(cancel,{key:"Escape"});
 }
 else fireEvent.click(cancel);
 if(finish)await act(async()=>finish?.(next));
 expect(added).not.toBeChecked();
 expect(field).toHaveFocus();
 expect(field).toHaveValue("Keep this");
 expect([field.selectionStart,field.selectionEnd,field.selectionDirection]).toEqual([3,8,"backward"]);
 expect(screen.getByRole("img",{name:"Rendered PDF page with replacement text"})).toBe(image);
 expect(candidate.release).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole("button",{name:"Apply changes"}));
 expect(candidate.apply).toHaveBeenCalledOnce();
 expect(props.onCancel).not.toHaveBeenCalled();
 expect(props.onApply).not.toHaveBeenCalled();
});
it("preserves the draft for paragraph preview after a recheck blocks line editing",async()=>{
 const candidate={url:"data:image/png;base64,AA",apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};
 const props=options(),onEditParagraph=vi.fn(),onPreview=vi.fn().mockResolvedValue(candidate);
 render(<TextGroupDialog {...props} onPreview={onPreview} onEditParagraph={onEditParagraph}/>);
 fireEvent.click(screen.getByRole("checkbox",{name:"world"}));
 fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
 const field=await screen.findByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
 fireEvent.change(field,{target:{value:"New text"}});
 fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
 const image=await screen.findByAltText("Rendered PDF page with replacement text");
 fireEvent.load(image);
 expect(screen.getByRole("button",{name:"Apply changes"})).toBeEnabled();
 field.setSelectionRange(0,3,"backward");
 props.onInspect.mockResolvedValueOnce({...preview,lineEditRefusal:"The selected pieces cannot be joined without changing their positions."});
 fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
 expect(await screen.findByRole("status")).toHaveTextContent("cannot be joined");
 expect(field).toHaveValue("New text");
 expect(image).not.toBeInTheDocument();
 expect(candidate.release).toHaveBeenCalledOnce();
 expect(screen.getByRole("button",{name:"Preview on page"})).toBeDisabled();
 expect(screen.getByRole("button",{name:"Apply changes"})).toBeDisabled();
 fireEvent.click(screen.getByRole("button",{name:"Edit as paragraph…"}));
 expect(onEditParagraph).toHaveBeenCalledWith(expect.objectContaining({text:preview.text}),{
  originalText:preview.text,replacement:"New text",selection:{start:0,end:3,direction:"backward"},font:null,
 });
 expect(onPreview).toHaveBeenCalledOnce();
 expect(candidate.apply).not.toHaveBeenCalled();
 expect(props.onApply).not.toHaveBeenCalled();
});
it.each([false,true])("opens a long checked group as a paragraph (edited=%s)",async edited=>{
 const props=options(),onEditParagraph=vi.fn(),onPreview=vi.fn();
 const pieces=[{...runs[0],text:"First ".repeat(90)},{...runs[1],text:"second ".repeat(70)+"end"}];
 const group={...preview,text:pieces[0].text+pieces[1].text};
 props.onInspect.mockResolvedValue(group);
 render(<TextGroupDialog {...props} anchor={pieces[0]} runs={pieces} onPreview={onPreview} onEditParagraph={onEditParagraph}/>);
 fireEvent.click(screen.getByRole("checkbox",{name:/^second /}));
 fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
 const field=await screen.findByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
 const replacement=edited?group.text.replace("First ","Fresh "):group.text;
 expect(field).toHaveAttribute("maxlength","4096");
 if(edited){
  fireEvent.change(field,{target:{value:"é".repeat(2049)}});
  expect(screen.getByRole("alert")).toHaveTextContent("4,096-byte");
  expect(screen.getByRole("button",{name:"Edit as paragraph…"})).toBeDisabled();
  fireEvent.change(field,{target:{value:replacement}});
 }
 expect(field).toHaveValue(replacement);
 expect(screen.queryByRole("alert")).not.toBeInTheDocument();
 field.setSelectionRange(538,545,"backward");
 expect(screen.getByRole("button",{name:"Preview on page"})).toBeDisabled();
 expect(screen.getByRole("button",{name:"Apply changes"})).toBeDisabled();
 const transfer=screen.getByRole("button",{name:"Edit as paragraph…"});
 expect(transfer).toBeEnabled();
 fireEvent.click(transfer);
 expect(onEditParagraph).toHaveBeenCalledWith(group,{
  originalText:group.text,replacement,selection:{start:538,end:545,direction:"backward"},font:null,
 });
 expect(onPreview).not.toHaveBeenCalled();
 expect(props.onApply).not.toHaveBeenCalled();
});
it("resets the zoom when the selected group changes",async()=>{
 const props=options(),wider={...preview,objectIndices:[0,1,2],text:"Hello world!"};
 props.onInspect.mockResolvedValueOnce(preview).mockResolvedValueOnce(wider);
 const onPreview=vi.fn().mockResolvedValue({url:"data:image/png;base64,AA",apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)});
 render(<TextGroupDialog {...props} previewPage={{width:90,height:100,rotation:0}} onPreview={onPreview}/>);
 fireEvent.click(screen.getByRole("checkbox",{name:"world"}));
 const previewGroup=async(text:string)=>{
  fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
  fireEvent.change(await screen.findByRole("textbox",{name:"Replacement text"}),{target:{value:text}});
  fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
  await screen.findByAltText("Rendered PDF page with replacement text");
  return screen.getByRole("button",{name:"Zoom to edited text"});
 };
 fireEvent.click(await previewGroup("Edited pair"));
 fireEvent.click(screen.getByRole("checkbox",{name:"!"}));
 expect(await previewGroup("Edited trio")).toHaveAttribute("aria-pressed","false");
});
it("coalesces grouped edits and cancels a queued preview when the group changes",async()=>{
 const candidate={url:"data:image/png;base64,AA",apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};
 const props=options(),onPreview=vi.fn().mockResolvedValue(candidate);
 render(<TextGroupDialog {...props} onPreview={onPreview}/>);
 fireEvent.click(screen.getByRole("checkbox",{name:"world"}));
 fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
 const input=await screen.findByRole("textbox",{name:"Replacement text"});
 fireEvent.click(screen.getByRole("checkbox",{name:"Preview as you edit"}));
 fireEvent.change(input,{target:{value:"Intermediate"}});
 fireEvent.change(input,{target:{value:"Final group"}});
 await screen.findByRole("img",{name:"Rendered PDF page with replacement text"});
 expect(onPreview.mock.calls).toEqual([[preview,"Final group"]]);
 expect(candidate.apply).not.toHaveBeenCalled();
 fireEvent.change(input,{target:{value:"Do not render"}});
 fireEvent.click(screen.getByRole("checkbox",{name:"world"}));
 await act(async()=>{await new Promise(resolve=>setTimeout(resolve,400));});
 expect(onPreview).toHaveBeenCalledOnce();
 expect(candidate.release).toHaveBeenCalledOnce();
});
it("keeps Original on automatic group refresh and opens Edited on manual preview or a new group",async()=>{
 const props=options(),wider={...preview,objectIndices:[0,1,2],text:"Hello world!"};
 props.onInspect.mockResolvedValueOnce(preview).mockResolvedValueOnce(wider);
 const renderOriginal=vi.fn().mockResolvedValue("data:image/png;base64,BB");
 const onPreview=vi.fn().mockResolvedValue({url:"data:image/png;base64,AA",renderOriginal,apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)});
 render(<TextGroupDialog {...props} onPreview={onPreview}/>);
 fireEvent.click(screen.getByRole("checkbox",{name:"world"}));
 const edit=async(text:string,manual=true)=>{
  fireEvent.change(await screen.findByRole("textbox",{name:"Replacement text"}),{target:{value:text}});
  if(manual)fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
  return screen.findByAltText("Rendered PDF page with replacement text");
 };
 fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
 await edit("Edited pair");
 fireEvent.click(screen.getByRole("button",{name:"Show original page"}));
 fireEvent.load(await screen.findByAltText("Original PDF page"));
 fireEvent.click(screen.getByRole("checkbox",{name:"Preview as you edit"}));
 expect(await edit("Updated pair",false)).toHaveAttribute("aria-hidden","true");
 fireEvent.load(await screen.findByAltText("Original PDF page"));
 expect(renderOriginal).toHaveBeenCalledTimes(2);
 expect(await edit("Manually reviewed pair")).not.toHaveAttribute("aria-hidden");
 expect(renderOriginal).toHaveBeenCalledTimes(2);
 fireEvent.click(screen.getByRole("button",{name:"Show original page"}));
 fireEvent.load(await screen.findByAltText("Original PDF page"));
 fireEvent.click(screen.getByRole("checkbox",{name:"!"}));
 fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
 expect(await edit("Edited trio",false)).not.toHaveAttribute("aria-hidden");
 expect(renderOriginal).toHaveBeenCalledTimes(3);
});
it("keeps grouped Apply disabled for a broken preview and restores direct Apply after discarding it",async()=>{
 const props=options(),candidate={url:"data:image/png;base64,AA",apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};
 render(<TextGroupDialog {...props} onPreview={vi.fn().mockResolvedValue(candidate)}/>);
 fireEvent.click(screen.getByRole("checkbox",{name:"world"}));
 fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
 fireEvent.change(await screen.findByRole("textbox",{name:"Replacement text"}),{target:{value:"Edited pair"}});
 const apply=screen.getByRole("button",{name:"Apply changes"});
 fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
 const image=await screen.findByAltText("Rendered PDF page with replacement text");
 expect(apply).toBeDisabled();
 fireEvent.error(image);expect(apply).toBeDisabled();
 fireEvent.click(screen.getByRole("button",{name:"Discard preview"}));
 expect(candidate.release).toHaveBeenCalledOnce();expect(apply).toBeEnabled();
 fireEvent.click(apply);expect(props.onApply).toHaveBeenCalledWith(preview,"Edited pair");
 expect(candidate.apply).not.toHaveBeenCalled();
});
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
 fireEvent.load(edited);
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
it("keeps the reviewed group and selection when Escape discards a staged line break",async()=>{
 const candidate={url:"data:image/png;base64,AA",apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};
 const props={...options(),onPreview:vi.fn().mockResolvedValue(candidate),onEditParagraph:vi.fn()};
 const view=render(<TextGroupDialog {...props}/>);
 fireEvent.click(screen.getByRole("checkbox",{name:"world"}));
 fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
 const input=await screen.findByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
 fireEvent.change(input,{target:{value:"Keep draft"}});
 fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
 const image=await screen.findByAltText("Rendered PDF page with replacement text");
 fireEvent.load(image);input.setSelectionRange(5,10,"backward");
 fireEvent.keyDown(input,{key:"Enter",shiftKey:true});
 view.rerender(<TextGroupDialog {...props} error="Paragraph mapping refused."/>);
 expect(props.onEditParagraph).toHaveBeenCalledOnce();
 const apply=screen.getByRole("button",{name:"Apply changes"});expect(apply).toBeDisabled();
 fireEvent.keyDown(input,{key:"Escape"});
 expect(props.onCancel).not.toHaveBeenCalled();
 expect(input).toHaveFocus();expect(input).toHaveValue("Keep draft");
 expect([input.selectionStart,input.selectionEnd,input.selectionDirection]).toEqual([5,10,"backward"]);
 expect(screen.queryByRole("button",{name:"Discard line break"})).not.toBeInTheDocument();
 expect(image).toBeInTheDocument();expect(candidate.release).not.toHaveBeenCalled();
 fireEvent.click(apply);expect(candidate.apply).toHaveBeenCalledOnce();expect(props.onApply).not.toHaveBeenCalled();
});
it("restores the reviewed group after returning from the paragraph editor",async()=>{
 const candidate={url:"data:image/png;base64,AA",apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};
 const props={...options(),onPreview:vi.fn().mockResolvedValue(candidate),onEditParagraph:vi.fn()};
 const view=render(<TextGroupDialog {...props}/>);
 fireEvent.click(screen.getByRole("checkbox",{name:"world"}));
 fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
 const input=await screen.findByRole("textbox",{name:"Replacement text"});
 fireEvent.change(input,{target:{value:"Keep draft"}});
 fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
 const image=await screen.findByAltText("Rendered PDF page with replacement text");
 fireEvent.load(image);
 fireEvent.keyDown(input,{key:"Enter",shiftKey:true});
 expect(candidate.release).not.toHaveBeenCalled();
 view.rerender(<TextGroupDialog {...props} suspended/>);
 expect(candidate.release).not.toHaveBeenCalled();
 expect(image).not.toBeVisible();
 view.rerender(<TextGroupDialog {...props}/>);
 expect(input).toHaveValue("Keep draft");
 expect(screen.getByRole("img",{name:"Rendered PDF page with replacement text"})).toBe(image);
 expect(screen.getByRole("button",{name:"Apply changes"})).toBeDisabled();
 fireEvent.click(screen.getByRole("button",{name:"Discard line break"}));
 fireEvent.click(screen.getByRole("button",{name:"Apply changes"}));
 expect(candidate.apply).toHaveBeenCalledOnce();
 expect(props.onApply).not.toHaveBeenCalled();
 view.unmount();
 expect(candidate.release).toHaveBeenCalledOnce();
});
it("uses Shift+Enter on an unchanged checked group and preserves its single-line draft",async()=>{
 const props=options(),onEditParagraph=vi.fn();
 render(<TextGroupDialog {...props} onEditParagraph={onEditParagraph}/>);
 fireEvent.click(screen.getByRole("checkbox",{name:"world"}));
 fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
 const input=await screen.findByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
 input.setSelectionRange(6,6);
 expect(fireEvent.keyDown(input,{key:"Enter",shiftKey:true})).toBe(false);
 expect(onEditParagraph).toHaveBeenCalledWith(preview,{
   originalText:"Hello world",replacement:"Hello \nworld",selection:{start:7,end:7,direction:"forward"},font:null,
 });
 expect(input).toHaveValue("Hello world");
 expect(screen.getByRole("button",{name:"Continue in paragraph…"})).toBeEnabled();
 fireEvent.keyDown(input,{key:"Enter",shiftKey:true,repeat:true});
 expect(onEditParagraph).toHaveBeenCalledOnce();
 expect(props.onApply).not.toHaveBeenCalled();
});
it("prevents Shift+Enter from submitting a group when paragraph editing is unavailable",async()=>{
 const props=options();
 render(<TextGroupDialog {...props}/>);
 fireEvent.click(screen.getByRole("checkbox",{name:"world"}));
 fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
 const input=await screen.findByRole("textbox",{name:"Replacement text"});
 fireEvent.change(input,{target:{value:"Updated pair"}});
 expect(screen.getByRole("button",{name:"Apply changes"})).toBeEnabled();
 expect(fireEvent.keyDown(input,{key:"Enter",shiftKey:true})).toBe(false);
 expect(props.onApply).not.toHaveBeenCalled();
 expect(input).toHaveValue("Updated pair");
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
it("keeps the reviewed page and exact draft when a same-group recheck succeeds",async()=>{
 const props=options();
 const candidate={url:"data:image/png;base64,AA",apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};
 const onPreview=vi.fn().mockResolvedValue(candidate);
 render(<TextGroupDialog {...props} onPreview={onPreview}/>);
 fireEvent.click(screen.getByRole("checkbox",{name:"world"}));
 const check=screen.getByRole("button",{name:"Check selection"});
 fireEvent.click(check);
 const field=await screen.findByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
 fireEvent.change(field,{target:{value:"Keep this group"}});
 fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
 const image=await screen.findByAltText("Rendered PDF page with replacement text");
 fireEvent.load(image);field.setSelectionRange(5,9,"backward");
 let finish!:(value:TextGroupPreview)=>void;
 props.onInspect.mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;}));
 fireEvent.click(check);
 const apply=screen.getByRole("button",{name:"Apply changes"});
 expect(apply).toBeDisabled();expect(field).toHaveAttribute("readonly");
 expect(image).toBeInTheDocument();expect(candidate.release).not.toHaveBeenCalled();
 fireEvent.change(field,{target:{value:"Ignored during the check"}});
 await act(async()=>finish({...preview,objectIndices:[0,1]}));
 expect(field).toHaveValue("Keep this group");expect(field).toHaveFocus();
 expect([field.selectionStart,field.selectionEnd,field.selectionDirection]).toEqual([5,9,"backward"]);
 expect(image).toBeInTheDocument();expect(onPreview).toHaveBeenCalledOnce();
 expect(apply).toBeEnabled();fireEvent.click(apply);
 expect(candidate.apply).toHaveBeenCalledOnce();expect(props.onApply).not.toHaveBeenCalled();
});
it.each(["failed check","different metrics"])("discards the old reviewed page after %s",async scenario=>{
 const props=options();
 const candidate={url:"data:image/png;base64,AA",apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};
 render(<TextGroupDialog {...props} onPreview={vi.fn().mockResolvedValue(candidate)}/>);
 fireEvent.click(screen.getByRole("checkbox",{name:"world"}));
 fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
 fireEvent.change(await screen.findByRole("textbox",{name:"Replacement text"}),{target:{value:"Keep this group"}});
 fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
 const image=await screen.findByAltText("Rendered PDF page with replacement text");fireEvent.load(image);
 if(scenario==="failed check")props.onInspect.mockRejectedValueOnce(new Error("Try again"));
 else props.onInspect.mockResolvedValueOnce({...preview,fontSize:14,displayFontSize:14});
 fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
 if(scenario==="failed check")expect(await screen.findByRole("alert")).toHaveTextContent("Try again");
 else expect(await screen.findByText("Helvetica · 14 pt")).toBeVisible();
 expect(image).not.toBeInTheDocument();expect(candidate.release).toHaveBeenCalledOnce();expect(candidate.apply).not.toHaveBeenCalled();
 if(scenario==="failed check")expect(screen.queryByRole("button",{name:"Apply changes"})).not.toBeInTheDocument();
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
