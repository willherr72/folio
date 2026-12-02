import {act,cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,beforeEach,expect,it,vi} from "vitest";
import {ExistingTextDialog} from "../src/components/ExistingTextDialog";
import {customFontState,ensureCustomFont,fontApi,flushFontReleases,releaseUnownedFont,retainCustomFonts} from "../src/editor/custom-fonts";
const id="e".repeat(64), info={id,name:"DejaVu Serif",weight:400,italic:false,coverage:[[32,126],[233,233]] as [number,number][]};
const run={objectIndex:1,text:"Original",fontName:"ABCDEF+Example",fontSize:14,bounds:{x:30,y:40,width:100,height:15},supported:true,isEmbedded:true,canSubstitute:true};
vi.mock("../src/components/FontPicker",()=>({FontPicker:({onChoose,onClose}:any)=><div role="dialog" aria-label="Substitute"><button onClick={()=>onChoose(info)}>Use previewed substitute</button><button onClick={onClose}>Back to editing</button></div>}));
beforeEach(async()=>{
 vi.stubGlobal("FontFace",class{load(){return Promise.resolve(this);}});
 Object.defineProperty(document,"fonts",{configurable:true,value:{add:vi.fn(),delete:vi.fn()}});
 vi.spyOn(fontApi,"info").mockResolvedValue(info);vi.spyOn(fontApi,"bytes").mockResolvedValue(new Uint8Array([1,2,3]).buffer);vi.spyOn(fontApi,"release").mockResolvedValue();
 await ensureCustomFont(id,info);
});
afterEach(async()=>{cleanup();await act(async()=>{await Promise.resolve();await flushFontReleases();});retainCustomFonts(new Set());await releaseUnownedFont(id);vi.restoreAllMocks();vi.unstubAllGlobals();});
it.each([false,true])("retains typed replacement and requires an explicit font, form=%s",async(form)=>{
 const selected={...run,...(form?{objectPath:[1,0,0]}:{})};
 const apply=vi.fn(),cancel=vi.fn();const view=render(<ExistingTextDialog run={selected} busy={false} error={null} onApply={apply} onCancel={cancel}/>);
 fireEvent.change(screen.getByRole("textbox",{name:"Replacement text"}),{target:{value:"New café"}});
 view.rerender(<ExistingTextDialog run={selected} busy={false} error="The subset lacks é. Choose a substitute font." onApply={apply} onCancel={cancel}/>);
 fireEvent.click(screen.getByRole("button",{name:"Choose substitute font…"}));
 fireEvent.click(screen.getByRole("button",{name:"Use previewed substitute"}));
 expect(screen.getByRole("textbox",{name:"Replacement text"})).toHaveValue("New café");
 expect(screen.getByLabelText("Replacement font preview")).toHaveStyle({fontFamily:"FolioFont_"+id});
 expect(apply).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole("button",{name:"Apply changes"}));expect(apply).toHaveBeenCalledWith("New café",id);
});
it("allows a same-text form font change and resetting the font keeps the draft",()=>{
 const apply=vi.fn();render(<ExistingTextDialog run={{...run,objectPath:[1,0,0]}} busy={false} error={null} onApply={apply} onCancel={vi.fn()}/>);
 fireEvent.click(screen.getByRole("button",{name:"Choose substitute font…"}));fireEvent.click(screen.getByRole("button",{name:"Use previewed substitute"}));
 expect(screen.getByRole("button",{name:"Apply changes"})).toBeEnabled();fireEvent.click(screen.getByRole("button",{name:"Apply changes"}));expect(apply).toHaveBeenCalledWith("Original",id);
 fireEvent.change(screen.getByRole("textbox",{name:"Replacement text"}),{target:{value:"New café"}});fireEvent.click(screen.getByRole("button",{name:"Use original font"}));
 expect(screen.getByRole("textbox",{name:"Replacement text"})).toHaveValue("New café");expect(screen.queryByLabelText("Replacement font preview")).not.toBeInTheDocument();
});
it("selects one whole unsupported grapheme at a time with the current substitute",()=>{
 const apply=vi.fn();
 render(<ExistingTextDialog run={run} busy={false} error={null} onApply={apply} onCancel={vi.fn()}/>);
 fireEvent.click(screen.getByRole("button",{name:"Choose substitute font…"}));
 fireEvent.click(screen.getByRole("button",{name:"Use previewed substitute"}));
 const input=screen.getByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
 const family="👩‍👧";
 fireEvent.change(input,{target:{value:`New ${family} and ${family}`}});
 expect(screen.getByRole("alert")).toHaveTextContent("U+1F469");
 expect(screen.getByRole("button",{name:"Apply changes"})).toBeDisabled();
 const select=()=>fireEvent.click(screen.getByRole("button",{name:"Select unsupported character"}));
 select();
 expect(input).toHaveFocus();
 expect([input.selectionStart,input.selectionEnd]).toEqual([4,4+family.length]);
 fireEvent.change(input,{target:{value:`New person and ${family}`}});
 select();
 expect([input.selectionStart,input.selectionEnd]).toEqual([15,15+family.length]);
 fireEvent.change(input,{target:{value:"New e\u0301"}});
 select();
 expect([input.selectionStart,input.selectionEnd]).toEqual([4,6]);
 fireEvent.change(input,{target:{value:"New é"}});
 expect(screen.queryByRole("button",{name:"Select unsupported character"})).not.toBeInTheDocument();
 expect(screen.queryByRole("alert")).toBeNull();
 fireEvent.click(screen.getByRole("button",{name:"Apply changes"}));
 expect(apply).toHaveBeenCalledWith("New é",id);
});
it("does not offer substitution for an unsafe layout",()=>{
 render(<ExistingTextDialog run={{...run,supported:false,canSubstitute:false,reason:"Clipping is unsupported"}} busy={false} error={null} onApply={vi.fn()} onCancel={vi.fn()}/>);
 expect(screen.queryByRole("button",{name:"Choose substitute font…"})).not.toBeInTheDocument();
 expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
});
it("keeps a font lease until an in-flight apply finishes even when the dialog unmounts",async()=>{
 let finish!:()=>void;const apply=vi.fn(()=>new Promise<void>(resolve=>finish=resolve));
 const view=render(<ExistingTextDialog run={run} busy={false} error={null} onApply={apply} onCancel={vi.fn()}/>);
 fireEvent.click(screen.getByRole("button",{name:"Choose substitute font…"}));fireEvent.click(screen.getByRole("button",{name:"Use previewed substitute"}));
 fireEvent.click(screen.getByRole("button",{name:"Apply changes"}));view.unmount();
 await act(async()=>{await Promise.resolve();});expect(fontApi.release).not.toHaveBeenCalled();expect(customFontState(id)?.status).toBe("ready");
 await act(async()=>finish());await waitFor(()=>expect(fontApi.release).toHaveBeenCalledWith(id));
});

it("carries a staged multiline paste through the font picker with the current immutable font",()=>{
 const paragraph=vi.fn();render(<ExistingTextDialog run={run} busy={false} error={null} onApply={vi.fn()} onCancel={vi.fn()} onEditParagraph={paragraph}/>);
 const input=screen.getByRole("textbox",{name:"Replacement text"}) as HTMLInputElement;input.setSelectionRange(0,run.text.length);
 fireEvent.paste(input,{clipboardData:{getData:()=>"café\r\nnext"}});
 fireEvent.click(screen.getByRole("button",{name:"Choose substitute font…"}));fireEvent.click(screen.getByRole("button",{name:"Use previewed substitute"}));
 fireEvent.click(screen.getByRole("button",{name:"Paste as paragraph"}));expect(paragraph.mock.calls[0][0]).toMatchObject({replacement:"café\nnext",font:{id},selection:{start:9,end:9}});
 expect(Object.isFrozen(paragraph.mock.calls[0][0].font.coverage)).toBe(true);expect(customFontState(id)?.status).toBe("ready");
 fireEvent.click(screen.getByRole("button",{name:"Use original font"}));fireEvent.click(screen.getByRole("button",{name:"Paste as paragraph"}));expect(paragraph.mock.calls[1][0].font).toBeNull();
});

it("keeps an unsupported staged paste separate from the input selection",()=>{
 render(<ExistingTextDialog run={run} busy={false} error={null} onApply={vi.fn()} onCancel={vi.fn()} onEditParagraph={vi.fn()}/>);
 fireEvent.click(screen.getByRole("button",{name:"Choose substitute font…"}));
 fireEvent.click(screen.getByRole("button",{name:"Use previewed substitute"}));
 const input=screen.getByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
 input.setSelectionRange(1,3,"backward");
 fireEvent.paste(input,{clipboardData:{getData:()=>"First\nUnsupported Ω"}});
 expect(screen.getByRole("alert")).toHaveTextContent("cannot display all of the pasted text");
 expect(screen.queryByRole("button",{name:"Select unsupported character"})).not.toBeInTheDocument();
 expect(input).toHaveValue("Original");
 fireEvent.click(screen.getByRole("button",{name:"Discard paste"}));
 expect([input.selectionStart,input.selectionEnd,input.selectionDirection]).toEqual([1,3,"backward"]);
});
