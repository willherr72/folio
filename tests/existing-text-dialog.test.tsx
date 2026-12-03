import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ExistingTextDialog } from "../src/components/ExistingTextDialog";
import type { EditableTextRun } from "../src/editor/types";

const run: EditableTextRun = { objectIndex: 2, text: "Original text", fontName: "Helvetica", fontSize: 12, bounds: { x: 20, y: 30, width: 100, height: 12 }, supported: true };
const options = () => ({ run, busy: false, error: null, onApply: vi.fn(), onCancel: vi.fn() });
afterEach(cleanup);

describe("existing text dialog", () => {
  it("uses Ctrl+Enter to recover a rejected character when paragraph editing is unavailable", async () => {
    const onPreview = vi.fn().mockRejectedValue(new Error("The standard font cannot encode this character. Choose an explicit substitute font for U+03A9."));
    render(<ExistingTextDialog {...options()} run={{...run,canSubstitute:true}} onPreview={onPreview}/>);
    const field = screen.getByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
    fireEvent.change(field,{target:{value:"Total Ω"}});
    fireEvent.keyDown(field,{key:"Enter",ctrlKey:true});
    expect(await screen.findByRole("alert")).toHaveTextContent("U+03A9");
    expect(screen.getByRole("button",{name:"Apply changes"})).toBeDisabled();
    expect(screen.getByRole("button",{name:"Preview on page"})).toBeDisabled();
    fireEvent.click(screen.getByRole("button",{name:"Select unsupported character"}));
    expect(field).toHaveFocus();
    expect([field.selectionStart,field.selectionEnd]).toEqual([6,7]);
    fireEvent.keyDown(field,{key:"Enter",ctrlKey:true});
    const picker = await screen.findByRole("dialog",{name:"Choose a substitute font"});
    expect(onPreview).toHaveBeenCalledOnce();
    fireEvent.click(within(picker).getByRole("button",{name:"Cancel"}));
    expect(field).toHaveValue("Total Ω");
    expect(field).toHaveFocus();
    expect([field.selectionStart,field.selectionEnd]).toEqual([6,7]);
    fireEvent.change(field,{target:{value:"Total O"}});
    expect(screen.getByRole("button",{name:"Apply changes"})).toBeEnabled();
    expect(screen.getByRole("button",{name:"Preview on page"})).toBeEnabled();
  });
  it("lets users correct the rejected character without guessing among duplicates", async () => {
    const onPreview = vi.fn().mockRejectedValue(new Error("The embedded font has no verified glyph for U+03A9 (Ω). Choose an explicit substitute font to use this character."));
    render(<ExistingTextDialog {...options()} onPreview={onPreview}/>);
    const field = screen.getByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
    fireEvent.change(field,{target:{value:"Ω\u0301 Ω"}});
    fireEvent.keyDown(field,{key:"Enter",ctrlKey:true});
    expect(await screen.findByRole("alert")).toHaveTextContent("U+03A9");
    expect(screen.queryByRole("button",{name:"Select unsupported character"})).not.toBeInTheDocument();
    const next=screen.getByRole("button",{name:"Select next occurrence"});
    expect(next).toHaveAccessibleDescription(/U\+03A9/);
    expect(next).toHaveAttribute("aria-keyshortcuts","Control+Enter");
    field.setSelectionRange(0,0);
    fireEvent.keyDown(field,{key:"Enter",ctrlKey:true});
    expect([field.selectionStart,field.selectionEnd]).toEqual([0,2]);
    fireEvent.click(next);
    expect(field).toHaveFocus();
    expect([field.selectionStart,field.selectionEnd]).toEqual([3,4]);
    fireEvent.click(next);
    expect([field.selectionStart,field.selectionEnd]).toEqual([0,2]);
    expect(field).toHaveValue("Ω\u0301 Ω");
    expect(onPreview).toHaveBeenCalledOnce();
    fireEvent.change(field,{target:{value:"Ω\u0301"}});
    fireEvent.keyDown(field,{key:"Enter",ctrlKey:true});
    fireEvent.click(await screen.findByRole("button",{name:"Select unsupported character"}));
    expect([field.selectionStart,field.selectionEnd]).toEqual([0,2]);
  });
  it("keeps the zoom and scroll position across refreshed drafts",async()=>{
    const first={url:"data:image/png;base64,AA",apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};
    const second={...first,url:"data:image/png;base64,BB",release:vi.fn().mockResolvedValue(undefined)};
    const onPreview=vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(second);
    render(<ExistingTextDialog {...options()} previewPage={{width:300,height:400,rotation:0}} onPreview={onPreview}/>);
    const input=screen.getByRole("textbox",{name:"Replacement text"});
    const pane=()=>screen.getByRole("region",{name:"PDF preview image"});
    const zoom=()=>screen.getByRole("button",{name:"Zoom to edited text"});
    const dimensions=(width:number,height:number)=>Object.defineProperties(pane(),{
      clientWidth:{value:width},clientHeight:{value:height},scrollWidth:{value:width*2},scrollHeight:{value:height*3},
    });
    fireEvent.change(input,{target:{value:"First draft"}});
    fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
    await screen.findByAltText("Rendered PDF page with replacement text");
    dimensions(200,100);fireEvent.click(zoom());
    pane().scrollLeft=80;pane().scrollTop=90;fireEvent.scroll(pane());
    fireEvent.change(input,{target:{value:"Second draft"}});
    expect(first.release).toHaveBeenCalledOnce();
    expect(screen.queryByAltText("Rendered PDF page with replacement text")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
    const image=await screen.findByAltText("Rendered PDF page with replacement text");
    dimensions(400,200);fireEvent.load(image);
    expect(image).toHaveAttribute("src",second.url);
    expect(zoom()).toHaveAttribute("aria-pressed","true");
    expect(pane().scrollLeft).toBe(160);expect(pane().scrollTop).toBe(180);
  });
  it("automatically previews only the latest committed draft after typing pauses",async()=>{
    const candidate={url:"data:image/png;base64,AA",apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};
    const props=options(),onPreview=vi.fn().mockResolvedValue(candidate);
    render(<ExistingTextDialog {...props} onPreview={onPreview}/>);
    const input=screen.getByRole("textbox",{name:"Replacement text"});
    const automatic=screen.getByRole("checkbox",{name:"Preview as you edit"});
    expect(automatic).not.toBeChecked();
    fireEvent.click(automatic);
    fireEvent.compositionStart(input);
    fireEvent.change(input,{target:{value:"Composing text"}});
    await act(async()=>{await new Promise(resolve=>setTimeout(resolve,400));});
    expect(onPreview).not.toHaveBeenCalled();
    fireEvent.compositionEnd(input);
    fireEvent.change(input,{target:{value:"Committed final draft"}});
    await screen.findByRole("img",{name:"Rendered PDF page with replacement text"});
    expect(onPreview.mock.calls).toEqual([["Committed final draft",undefined,expect.any(AbortSignal)]]);
    expect(candidate.apply).not.toHaveBeenCalled();
    fireEvent.load(screen.getByAltText("Rendered PDF page with replacement text"));
    fireEvent.click(screen.getByRole("button",{name:"Apply changes"}));
    expect(candidate.apply).toHaveBeenCalledOnce();
  });
  it("retains a checked preview when composition is canceled",async()=>{
    const candidate={url:"data:image/png;base64,AA",apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};
    const onPreview=vi.fn().mockResolvedValue(candidate);
    render(<ExistingTextDialog {...options()} onPreview={onPreview}/>);
    const input=screen.getByRole("textbox",{name:"Replacement text"});
    const apply=screen.getByRole("button",{name:"Apply changes"});
    fireEvent.change(input,{target:{value:"Checked"}});
    fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
    const raster=await screen.findByAltText("Rendered PDF page with replacement text");
    fireEvent.load(raster);
    fireEvent.compositionStart(input);
    fireEvent.change(input,{target:{value:"Checked仮"}});
    expect(input).toHaveValue("Checked仮");
    expect(apply).toBeDisabled();
    expect(screen.getByAltText("Rendered PDF page with replacement text")).toBe(raster);
    expect(candidate.release).not.toHaveBeenCalled();
    fireEvent.change(input,{target:{value:"Checked"}});
    fireEvent.compositionEnd(input);
    expect(apply).toBeEnabled();
    expect(screen.getByAltText("Rendered PDF page with replacement text")).toBe(raster);
    fireEvent.compositionStart(input);
    fireEvent.change(input,{target:{value:"Checked確"}});
    fireEvent.compositionEnd(input,{data:"確"});
    expect(input).toHaveValue("Checked確");
    expect(candidate.release).toHaveBeenCalledOnce();
    expect(screen.queryByAltText("Rendered PDF page with replacement text")).not.toBeInTheDocument();
    expect(candidate.apply).not.toHaveBeenCalled();
  });
  it("waits for composition to finish before opening the line draft as a paragraph",()=>{
    const onEditParagraph=vi.fn();
    render(<ExistingTextDialog {...options()} onEditParagraph={onEditParagraph}/>);
    const input=screen.getByRole("textbox",{name:"Replacement text"});
    const edit=screen.getByRole("button",{name:"Edit paragraph…"});
    fireEvent.compositionStart(input);
    fireEvent.change(input,{target:{value:"Edited 仮"}});
    expect(edit).toBeDisabled();
    fireEvent.click(edit);
    expect(onEditParagraph).not.toHaveBeenCalled();
    fireEvent.change(input,{target:{value:"Edited 確"}});
    fireEvent.compositionEnd(input,{data:"確"});
    expect(edit).toBeEnabled();
    fireEvent.click(edit);
    expect(onEditParagraph).toHaveBeenCalledWith(expect.objectContaining({replacement:"Edited 確"}));
  });
  it("previews without applying and adopts the checked candidate once",async()=>{
    const props=options(),candidate={url:"data:image/png;base64,AA",apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)},onPreview=vi.fn().mockResolvedValue(candidate);
    render(<ExistingTextDialog {...props} onPreview={onPreview}/>);
    const input=screen.getByRole("textbox",{name:"Replacement text"});fireEvent.change(input,{target:{value:"Changed"}});fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
    expect(await screen.findByRole("img",{name:"Rendered PDF page with replacement text"})).toHaveAttribute("src",candidate.url);expect(input).toHaveFocus();expect(props.onApply).not.toHaveBeenCalled();
    fireEvent.load(screen.getByAltText("Rendered PDF page with replacement text"));
    fireEvent.click(screen.getByRole("button",{name:"Apply changes"}));expect(candidate.apply).toHaveBeenCalledOnce();expect(props.onApply).not.toHaveBeenCalled();
  });
  it("zooms to the selected text within the rotated crop without rebuilding the preview",async()=>{
    const candidate={url:"data:image/png;base64,AA",apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};
    const onPreview=vi.fn().mockResolvedValue(candidate);
    render(<ExistingTextDialog {...options()} run={{...run,bounds:{x:85,y:140,width:100,height:12}}} onPreview={onPreview}
      previewPage={{width:300,height:400,rotation:90,crop:{x:10,y:20,width:260,height:360}}}/>);
    fireEvent.change(screen.getByRole("textbox",{name:"Replacement text"}),{target:{value:"Changed"}});
    fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
    const image=await screen.findByRole("img",{name:"Rendered PDF page with replacement text"});
    const pane=screen.getByRole("region",{name:"PDF preview image"});
    Object.defineProperties(pane,{
      clientWidth:{value:360},clientHeight:{value:240},scrollWidth:{value:720},scrollHeight:{value:520},
    });
    const zoom=screen.getByRole("button",{name:"Zoom to edited text"});
    fireEvent.click(zoom);
    expect(zoom).toHaveAttribute("aria-pressed","true");
    expect(pane).toHaveAttribute("tabindex","0");
    expect(pane.scrollLeft).toBeCloseTo(288);
    expect(pane.scrollTop).toBeCloseTo(130);
    expect(image).toHaveAttribute("src",candidate.url);
    fireEvent.click(zoom);
    expect(zoom).toHaveAttribute("aria-pressed","false");
    expect(pane.scrollLeft).toBe(0);
    expect(pane.scrollTop).toBe(0);
    expect(onPreview).toHaveBeenCalledOnce();
    expect(candidate.release).not.toHaveBeenCalled();
    fireEvent.load(image);
    fireEvent.click(screen.getByRole("button",{name:"Apply changes"}));
    expect(candidate.apply).toHaveBeenCalledOnce();
  });
  it("discards a rendered preview on draft change and retains direct Apply",async()=>{
    const props=options(),candidate={url:"data:image/png;base64,AA",apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};
    render(<ExistingTextDialog {...props} onPreview={vi.fn().mockResolvedValue(candidate)}/>);const input=screen.getByRole("textbox",{name:"Replacement text"});
    fireEvent.change(input,{target:{value:"First"}});fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));await screen.findByRole("img");fireEvent.change(input,{target:{value:"Second"}});
    expect(screen.queryByRole("img")).not.toBeInTheDocument();expect(candidate.release).toHaveBeenCalledOnce();fireEvent.click(screen.getByRole("button",{name:"Apply changes"}));expect(props.onApply).toHaveBeenCalledWith("Second");expect(candidate.apply).not.toHaveBeenCalled();
  });
  it("retries an unreadable edited page and applies the same checked text candidate after it loads",async()=>{
    const props=options(),candidate={url:"data:image/png;base64,AA",renderEdited:vi.fn().mockResolvedValue("data:image/png;base64,BB"),
      apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};
    const onPreview=vi.fn().mockResolvedValue(candidate);
    render(<ExistingTextDialog {...props} onPreview={onPreview}/>);
    const input=screen.getByRole("textbox",{name:"Replacement text"});
    const apply=screen.getByRole("button",{name:"Apply changes"});
    fireEvent.change(input,{target:{value:"Changed"}});
    fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
    const first=await screen.findByAltText("Rendered PDF page with replacement text");
    expect(apply).toBeDisabled();fireEvent.error(first);expect(apply).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent("The edited page could not be displayed.");
    const retry=screen.getByRole("button",{name:"Retry edited preview"});
    const previewPanel=screen.getByRole("region",{name:"Page preview"});
    retry.focus();
    fireEvent.click(retry);
    expect(previewPanel).toHaveFocus();
    const next=await screen.findByAltText("Rendered PDF page with replacement text");
    expect(next).toHaveAttribute("src","data:image/png;base64,BB");expect(apply).toBeDisabled();
    const stop=screen.getByRole("button",{name:"Stop preview"});
    stop.focus();
    fireEvent.load(next);
    expect(previewPanel).toHaveFocus();
    expect(apply).toBeEnabled();fireEvent.click(apply);
    expect(onPreview).toHaveBeenCalledOnce();expect(candidate.renderEdited).toHaveBeenCalledOnce();
    expect(candidate.apply).toHaveBeenCalledOnce();expect(props.onApply).not.toHaveBeenCalled();
  });
  it("preserves draft focus if the edited page fails after the user returns to typing",async()=>{
    const candidate={url:"data:image/png;base64,AA",apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};
    render(<ExistingTextDialog {...options()} onPreview={vi.fn().mockResolvedValue(candidate)}/>);
    const input=screen.getByRole("textbox",{name:"Replacement text"});
    fireEvent.change(input,{target:{value:"Changed"}});
    fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
    const image=await screen.findByAltText("Rendered PDF page with replacement text");
    input.focus();
    fireEvent.error(image);
    expect(input).toHaveFocus();
    expect(input).toHaveValue("Changed");
  });
  it("shows the edited page after retrying from the original comparison view", async () => {
    const candidate = {
      url: null,
      renderError: "The edited page could not be displayed.",
      renderOriginal: vi.fn().mockResolvedValue("data:image/png;base64,AA"),
      renderEdited: vi.fn().mockResolvedValue("data:image/png;base64,BB"),
      apply: vi.fn(),
      release: vi.fn().mockResolvedValue(undefined),
    };
    const onPreview = vi.fn().mockResolvedValue(candidate);
    render(<ExistingTextDialog {...options()} onPreview={onPreview}/>);
    const input = screen.getByRole("textbox", {name: "Replacement text"});
    fireEvent.change(input, {target: {value: "Changed"}});
    fireEvent.click(screen.getByRole("button", {name: "Preview on page"}));
    fireEvent.click(await screen.findByRole("button", {name: "Show original page"}));
    const original = await screen.findByAltText("Original PDF page");
    fireEvent.load(original);
    expect(original).not.toHaveAttribute("aria-hidden");

    fireEvent.click(screen.getByRole("button", {name: "Retry edited preview"}));
    const edited = await screen.findByAltText("Rendered PDF page with replacement text");
    fireEvent.load(edited);
    expect(edited).not.toHaveAttribute("aria-hidden");
    expect(original).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByRole("button", {name: "Show original page"})).toBeEnabled();
    expect(input).toHaveValue("Changed");
    expect(onPreview).toHaveBeenCalledOnce();
    expect(candidate.release).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", {name: "Apply changes"}));
    expect(candidate.apply).toHaveBeenCalledOnce();
  });
  it("switches between the original and edited images without moving the zoom or recreating the edit",async()=>{
    const candidate={url:"data:image/png;base64,AA",renderOriginal:vi.fn().mockResolvedValue("data:image/png;base64,BB"),apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};
    const onPreview=vi.fn().mockResolvedValue(candidate);
    render(<ExistingTextDialog {...options()} previewPage={{width:300,height:400,rotation:0}} onPreview={onPreview}/>);
    fireEvent.change(screen.getByRole("textbox",{name:"Replacement text"}),{target:{value:"Changed"}});
    fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
    const edited=await screen.findByAltText("Rendered PDF page with replacement text");
    expect(candidate.renderOriginal).not.toHaveBeenCalled();
    const pane=screen.getByRole("region",{name:"PDF preview image"});
    const zoom=screen.getByRole("button",{name:"Zoom to edited text"});
    fireEvent.click(zoom);pane.scrollLeft=85;pane.scrollTop=130;
    fireEvent.click(screen.getByRole("button",{name:"Show original page"}));
    const original=await screen.findByAltText("Original PDF page");
    expect(edited).not.toHaveAttribute("aria-hidden");
    fireEvent.load(original);
    expect(original).not.toHaveAttribute("aria-hidden");expect(edited).toHaveAttribute("aria-hidden","true");
    expect(pane.scrollLeft).toBe(85);expect(pane.scrollTop).toBe(130);
    expect(zoom).toHaveAttribute("aria-pressed","true");
    fireEvent.click(screen.getByRole("button",{name:"Show edited page"}));
    expect(edited).not.toHaveAttribute("aria-hidden");expect(original).toHaveAttribute("aria-hidden","true");
    fireEvent.click(screen.getByRole("button",{name:"Show original page"}));
    expect(original).not.toHaveAttribute("aria-hidden");
    expect(candidate.renderOriginal).toHaveBeenCalledOnce();expect(onPreview).toHaveBeenCalledOnce();
    fireEvent.load(edited);
    fireEvent.click(screen.getByRole("button",{name:"Apply changes"}));
    expect(candidate.apply).toHaveBeenCalledOnce();
  });
  it("drops a late original image after the draft changes",async()=>{
    let finish!:(url:string)=>void;
    const candidate={url:"data:image/png;base64,AA",renderOriginal:vi.fn(()=>new Promise<string>(resolve=>{finish=resolve;})),apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};
    const props=options();
    render(<ExistingTextDialog {...props} onPreview={vi.fn().mockResolvedValue(candidate)}/>);
    const input=screen.getByRole("textbox",{name:"Replacement text"});
    fireEvent.change(input,{target:{value:"Changed"}});
    fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
    await screen.findByAltText("Rendered PDF page with replacement text");
    fireEvent.click(screen.getByRole("button",{name:"Show original page"}));
    fireEvent.change(input,{target:{value:"Newer"}});
    await act(async()=>finish("data:image/png;base64,BB"));
    expect(screen.queryByAltText("Original PDF page")).not.toBeInTheDocument();
    expect(candidate.release).toHaveBeenCalledOnce();
    expect(input).toHaveValue("Newer");
  });
  it("lets the user switch back before Original decodes and keeps the late image cached",async()=>{
    let finish!:(url:string)=>void;
    const candidate={url:"data:image/png;base64,AA",renderOriginal:vi.fn(()=>new Promise<string>(resolve=>{finish=resolve;})),apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};
    render(<ExistingTextDialog {...options()} onPreview={vi.fn().mockResolvedValue(candidate)}/>);
    fireEvent.change(screen.getByRole("textbox",{name:"Replacement text"}),{target:{value:"Changed"}});
    fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
    const edited=await screen.findByAltText("Rendered PDF page with replacement text");
    fireEvent.load(edited);
    fireEvent.click(screen.getByRole("button",{name:"Show original page"}));
    const back=screen.getByRole("button",{name:"Show edited page"});
    expect(back).toHaveAttribute("aria-disabled","false");
    expect(edited).toBeVisible();
    fireEvent.click(back);
    await act(async()=>finish("data:image/png;base64,BB"));
    const original=await screen.findByAltText("Original PDF page");
    fireEvent.load(original);
    expect(edited).toBeVisible();
    expect(original).toHaveAttribute("aria-hidden","true");
    fireEvent.click(screen.getByRole("button",{name:"Show original page"}));
    expect(original).toBeVisible();
    expect(candidate.renderOriginal).toHaveBeenCalledOnce();
  });
  it("keeps the Original view on automatic refresh and shows Edited on manual preview",async()=>{
    const first={url:"data:image/png;base64,AA",renderOriginal:vi.fn().mockResolvedValue("data:image/png;base64,BB"),apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};
    const second={...first,url:"data:image/png;base64,CC",renderOriginal:vi.fn().mockResolvedValue("data:image/png;base64,DD"),release:vi.fn().mockResolvedValue(undefined)};
    const third={...first,url:"data:image/png;base64,EE",renderOriginal:vi.fn()};
    const onPreview=vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(second).mockResolvedValueOnce(third);
    render(<ExistingTextDialog {...options()} onPreview={onPreview} previewPage={{width:300,height:400,rotation:0}}/>);
    const input=screen.getByRole("textbox",{name:"Replacement text"});
    fireEvent.click(screen.getByRole("checkbox",{name:"Preview as you edit"}));
    fireEvent.change(input,{target:{value:"First draft"}});
    await screen.findByAltText("Rendered PDF page with replacement text");
    fireEvent.click(screen.getByRole("button",{name:"Show original page"}));
    fireEvent.load(await screen.findByAltText("Original PDF page"));
    fireEvent.click(screen.getByRole("button",{name:"Zoom to edited text"}));
    fireEvent.change(input,{target:{value:"Second draft"}});
    const edited=await screen.findByAltText("Rendered PDF page with replacement text");
    expect(edited).toBeVisible();
    expect(edited).not.toHaveAttribute("aria-hidden");
    const original=await screen.findByAltText("Original PDF page");
    expect(original).toHaveAttribute("src", "data:image/png;base64,DD");
    expect(original).toHaveAttribute("aria-hidden","true");
    fireEvent.load(original);
    expect(original).toBeVisible();
    expect(second.renderOriginal).toHaveBeenCalledOnce();
    expect(first.release).toHaveBeenCalledOnce();
    fireEvent.change(input,{target:{value:"Third draft"}});
    fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
    expect(await screen.findByRole("img",{name:"Rendered PDF page with replacement text"})).toHaveAttribute("src","data:image/png;base64,EE");
    expect(third.renderOriginal).not.toHaveBeenCalled();
    expect(screen.getByRole("button",{name:"Zoom to edited text"})).toHaveAttribute("aria-pressed","true");
  });
  it("returns to the edited image when the restored original cannot be displayed",async()=>{
    const first={url:"data:image/png;base64,AA",renderOriginal:vi.fn().mockResolvedValue("data:image/png;base64,BB"),apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};
    const second={...first,url:"data:image/png;base64,CC",renderOriginal:vi.fn().mockResolvedValue("data:image/png;base64,DD")};
    render(<ExistingTextDialog {...options()} onPreview={vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(second)}/>);
    const input=screen.getByRole("textbox",{name:"Replacement text"});
    const preview=()=>fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
    fireEvent.change(input,{target:{value:"First draft"}});preview();
    await screen.findByAltText("Rendered PDF page with replacement text");
    fireEvent.click(screen.getByRole("button",{name:"Show original page"}));
    fireEvent.load(await screen.findByAltText("Original PDF page"));
    fireEvent.click(screen.getByRole("checkbox",{name:"Preview as you edit"}));
    fireEvent.change(input,{target:{value:"Second draft"}});
    fireEvent.error(await screen.findByAltText("Original PDF page"));
    expect(screen.getByRole("alert")).toHaveTextContent("The original page could not be displayed.");
    expect(screen.getByRole("img",{name:"Rendered PDF page with replacement text"})).toHaveAttribute("src","data:image/png;base64,CC");
    fireEvent.click(screen.getByRole("button",{name:"Show original page"}));
    fireEvent.load(await screen.findByAltText("Original PDF page"));
    expect(screen.getByRole("img",{name:"Original PDF page"})).toBeInTheDocument();
  });
  it.each([true,false])("returns focus from Stop preview when the native request settles (success: %s)",async success=>{
    const candidate={url:"data:image/png;base64,AA",apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};
    let settle!:()=>void;
    const onPreview=vi.fn(()=>new Promise<typeof candidate>((resolve,reject)=>{
      settle=()=>{if(success)resolve(candidate);else reject(new Error("Preview unavailable."));};
    }));
    render(<ExistingTextDialog {...options()} onPreview={onPreview}/>);
    const field=screen.getByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
    fireEvent.change(field,{target:{value:"Updated text"}});
    field.setSelectionRange(2,8,"backward");
    fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
    screen.getByRole("button",{name:"Stop preview"}).focus();
    await act(async()=>settle());
    if(success)expect(screen.getByRole("img")).toBeInTheDocument();
    else expect(screen.getByRole("alert")).toHaveTextContent("Preview unavailable.");
    expect(field).toHaveFocus();
    expect([field.selectionStart,field.selectionEnd,field.selectionDirection]).toEqual([2,8,"backward"]);
  });
  it("releases a late preview after cancellation without restoring its image",async()=>{
    const props=options(),candidate={url:"data:image/png;base64,AA",apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};let finish!:(value:typeof candidate)=>void;
    render(<ExistingTextDialog {...props} onPreview={()=>new Promise(resolve=>{finish=resolve;})}/>);fireEvent.change(screen.getByRole("textbox",{name:"Replacement text"}),{target:{value:"Changed"}});fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
    expect(screen.getByRole("button",{name:"Apply changes"})).toBeDisabled();fireEvent.click(screen.getByRole("button",{name:"Cancel"}));expect(props.onCancel).toHaveBeenCalledOnce();
    await act(async()=>finish(candidate));expect(candidate.release).toHaveBeenCalledOnce();expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });
  it.each(["native render","image load"])("stops a pending single-line preview without closing the editor (%s)",async phase=>{
    const props=options(),candidate={url:"data:image/png;base64,AA",apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};
    const next={...candidate,apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};
    let finish!:(result:typeof candidate)=>void;
    const onPreview=vi.fn().mockResolvedValueOnce(candidate).mockResolvedValueOnce(next);
    if(phase==="native render")onPreview.mockReset().mockReturnValueOnce(new Promise(resolve=>{finish=resolve;})).mockResolvedValueOnce(next);
    render(<ExistingTextDialog {...props} onPreview={onPreview}/>);
    const field=screen.getByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
    fireEvent.change(field,{target:{value:"Updated text"}});
    field.setSelectionRange(2,8,"backward");
    fireEvent.keyDown(field,{key:"Enter",ctrlKey:true});
    if(phase==="image load")await screen.findByRole("img",{name:"Rendered PDF page with replacement text"});
    expect(screen.getByRole("button",{name:"Stop preview"})).toBeEnabled();
    fireEvent.keyDown(field,{key:"Escape"});
    if(finish)await act(async()=>finish(candidate));
    expect(props.onCancel).not.toHaveBeenCalled();
    expect(candidate.release).toHaveBeenCalledOnce();
    expect(candidate.apply).not.toHaveBeenCalled();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(field).toHaveValue("Updated text");
    expect(field).toHaveFocus();
    expect([field.selectionStart,field.selectionEnd,field.selectionDirection]).toEqual([2,8,"backward"]);
    fireEvent.keyDown(field,{key:"Enter",ctrlKey:true});
    fireEvent.load(await screen.findByRole("img",{name:"Rendered PDF page with replacement text"}));
    fireEvent.keyDown(field,{key:"Enter",ctrlKey:true,shiftKey:true});
    expect(next.apply).toHaveBeenCalledOnce();
  });
  it.each(["draft","suspend","unmount"])("rejects a late preview after %s while preserving the typed input",async(mode)=>{
    const props=options(),candidate={url:"data:image/png;base64,AA",apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};let finish!:(value:typeof candidate)=>void;const onPreview=vi.fn(()=>new Promise<typeof candidate>(resolve=>finish=resolve));
    const view=render(<ExistingTextDialog {...props} onPreview={onPreview}/>);const input=screen.getByRole("textbox",{name:"Replacement text"});fireEvent.change(input,{target:{value:"First"}});fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
    if(mode==="draft")fireEvent.change(input,{target:{value:"Second"}});else if(mode==="suspend")view.rerender(<ExistingTextDialog {...props} onPreview={onPreview} suspended/>);else view.unmount();
    await act(async()=>finish(candidate));expect(candidate.release).toHaveBeenCalledOnce();expect(candidate.apply).not.toHaveBeenCalled();expect(screen.queryByRole("img")).not.toBeInTheDocument();
    if(mode==="draft")expect(input).toHaveValue("Second");
  });
  it.each(["Edit paragraph…","Edit together…"])("restores the reviewed single line after returning from %s",async action=>{
    const props=options(),candidate={url:"data:image/png;base64,AA",apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};
    const callbacks={onPreview:vi.fn().mockResolvedValue(candidate),onEditParagraph:vi.fn(),onEditTogether:vi.fn()};
    const view=render(<ExistingTextDialog {...props} {...callbacks}/>);
    const input=screen.getByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
    fireEvent.change(input,{target:{value:"Keep draft"}});
    fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
    const image=await screen.findByAltText("Rendered PDF page with replacement text");
    fireEvent.load(image);
    input.setSelectionRange(5,10,"backward");
    fireEvent.click(screen.getByRole("button",{name:action}));
    expect(candidate.release).not.toHaveBeenCalled();
    view.rerender(<ExistingTextDialog {...props} {...callbacks} suspended/>);
    expect(image).not.toBeVisible();
    expect(candidate.release).not.toHaveBeenCalled();
    view.rerender(<ExistingTextDialog {...props} {...callbacks}/>);
    expect(screen.getByRole("img",{name:"Rendered PDF page with replacement text"})).toBe(image);
    expect(input).toHaveFocus();
    expect([input.selectionStart,input.selectionEnd,input.selectionDirection]).toEqual([5,10,"backward"]);
    expect(screen.getByRole("button",{name:"Apply changes"})).toBeEnabled();
    fireEvent.click(screen.getByRole("button",{name:"Apply changes"}));
    expect(candidate.apply).toHaveBeenCalledOnce();
    expect(props.onApply).not.toHaveBeenCalled();
    view.unmount();
    expect(candidate.release).toHaveBeenCalledOnce();
  });
  it("keeps a refused preview draft editable and allows another preview",async()=>{
    const props=options(),candidate={url:"data:image/png;base64,AA",apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)},onPreview=vi.fn().mockRejectedValueOnce(new Error("Native refuses growth")).mockResolvedValue(candidate);
    render(<ExistingTextDialog {...props} onPreview={onPreview}/>);const input=screen.getByRole("textbox",{name:"Replacement text"});fireEvent.change(input,{target:{value:"Changed"}});fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));expect(await screen.findByRole("alert")).toHaveTextContent("Native refuses growth");expect(input).toHaveValue("Changed");
    fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));await screen.findByRole("img");expect(screen.queryByRole("alert")).not.toBeInTheDocument();expect(props.onApply).not.toHaveBeenCalled();
  });
  it("previews with Ctrl+Enter and applies only a ready preview with Ctrl+Shift+Enter",async()=>{
    const props=options(),candidate={url:"data:image/png;base64,AA",apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};
    const onPreview=vi.fn().mockResolvedValue(candidate);
    render(<ExistingTextDialog {...props} onPreview={onPreview}/>);
    const field=screen.getByRole("textbox",{name:"Replacement text"});
    fireEvent.change(field,{target:{value:"Updated text"}});
    const apply=()=>fireEvent.keyDown(field,{key:"Enter",ctrlKey:true,shiftKey:true});
    expect(apply()).toBe(false);
    expect(props.onApply).not.toHaveBeenCalled();
    expect(fireEvent.keyDown(field,{key:"Enter",ctrlKey:true})).toBe(false);
    const image=await screen.findByRole("img",{name:"Rendered PDF page with replacement text"});
    expect(onPreview).toHaveBeenCalledWith("Updated text",undefined,expect.any(AbortSignal));
    expect(apply()).toBe(false);
    expect(candidate.apply).not.toHaveBeenCalled();
    fireEvent.load(image);
    fireEvent.keyDown(field,{key:"Enter",ctrlKey:true,shiftKey:true,repeat:true});
    expect(candidate.apply).not.toHaveBeenCalled();
    expect(apply()).toBe(false);
    expect(candidate.apply).toHaveBeenCalledOnce();
    expect(props.onApply).not.toHaveBeenCalled();
  });
  it.each([
    "The replacement would overlap neighboring text.",
    "The replacement would overlap a neighboring annotation or form field.",
    "The selected or replacement text extends outside its clipping path.",
  ])("offers paragraph wrapping and transfers the draft and caret after %s",async refusal=>{
    const onEditParagraph=vi.fn(),onPreview=vi.fn().mockRejectedValue(new Error(`invalid request: ${refusal}`));
    const props={...options(),onEditParagraph,onPreview};
    const view=render(<ExistingTextDialog {...props}/>);
    const input=screen.getByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
    fireEvent.change(input,{target:{value:"Original this text"}});input.setSelectionRange(9,13,"backward");
    fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
    expect(await screen.findByRole("alert")).toHaveTextContent(refusal);
    expect(screen.queryByRole("button",{name:"Edit paragraph…"})).not.toBeInTheDocument();
    if(refusal==="The replacement would overlap neighboring text."){
      fireEvent.keyDown(input,{key:"Enter",ctrlKey:true});
      expect(props.onPreview).toHaveBeenCalledOnce();
      expect(screen.getByRole("button",{name:"Wrap in paragraph…"})).toHaveAttribute("aria-keyshortcuts","Control+Enter");
    }else fireEvent.click(screen.getByRole("button",{name:"Wrap in paragraph…"}));
    expect(onEditParagraph).toHaveBeenCalledWith({originalText:run.text,replacement:"Original this text",selection:{start:9,end:13,direction:"backward"},font:null,
      ...(refusal==="The replacement would overlap neighboring text."?{preferAnchorOnOverlap:true}:{})},true);
    view.rerender(<ExistingTextDialog {...props} suspended/>);
    view.rerender(<ExistingTextDialog {...props}/>);
    expect(screen.getByRole("alert")).toHaveTextContent(refusal);
    expect(screen.getByRole("button",{name:"Wrap in paragraph…"})).toBeEnabled();
    expect(input).toHaveFocus();
    expect([input.selectionStart,input.selectionEnd,input.selectionDirection]).toEqual([9,13,"backward"]);
  });
  it.each([false,true])("checks neighboring text with the intact draft when paragraph setup has failed=%s",async paragraphFailed=>{
    const onEditTogether=vi.fn(),onEditParagraph=paragraphFailed?vi.fn():undefined;
    const onPreview=vi.fn().mockRejectedValue(new Error("The replacement would overlap neighboring text."));
    const props={...options(),onEditTogether,onEditParagraph,onPreview};
    const view=render(<ExistingTextDialog {...props}/>);
    const field=screen.getByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
    fireEvent.change(field,{target:{value:"Original this text"}});field.setSelectionRange(9,13,"backward");
    fireEvent.keyDown(field,{key:"Enter",ctrlKey:true});
    await screen.findByRole("alert");
    if(paragraphFailed){
      fireEvent.keyDown(field,{key:"Enter",ctrlKey:true});expect(onEditParagraph).toHaveBeenCalledOnce();
      view.rerender(<ExistingTextDialog {...props} paragraphSetupError="This selection could not be opened as a paragraph."/>);
      expect(screen.getByRole("button",{name:"Wrap in paragraph…"})).toBeEnabled();
    }
    const recovery=screen.getByRole("button",{name:"Check with nearby text piece…"});
    expect(recovery).toHaveAttribute("aria-keyshortcuts","Control+Enter");
    expect(recovery).toHaveAccessibleDescription(/overlap neighboring text/);
    fireEvent.keyDown(field,{key:"Enter",ctrlKey:true});
    expect(onEditTogether).toHaveBeenCalledOnce();
    expect(onEditTogether).toHaveBeenCalledWith({originalText:run.text,replacement:"Original this text",selection:{start:9,end:13,direction:"backward"},font:null},true);
    expect(onPreview).toHaveBeenCalledOnce();expect(props.onApply).not.toHaveBeenCalled();
    expect(field).toHaveValue("Original this text");
  });
  it("keeps the normal paragraph action after a font error",async()=>{
    render(<ExistingTextDialog {...options()} onEditParagraph={vi.fn()} onPreview={vi.fn().mockRejectedValue(new Error("The embedded font has no verified glyph. Choose an explicit substitute font."))}/>);
    fireEvent.change(screen.getByRole("textbox",{name:"Replacement text"}),{target:{value:"Changed"}});
    fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
    await screen.findByRole("alert");
    expect(screen.getByRole("button",{name:"Edit paragraph…"})).toBeEnabled();
    expect(screen.queryByRole("button",{name:"Wrap in paragraph…"})).not.toBeInTheDocument();
  });
  it.each([
    "The replacement could not preserve the font, placement, or surrounding text.",
    "The edited PDF did not retain the exact replacement text. The original page has been kept.",
  ])("offers a checked paragraph preview after %s",async message=>{
    const onEditParagraph=vi.fn(),onPreview=vi.fn().mockRejectedValue(new Error(`invalid request: ${message}`));
    const props=options();
    render(<ExistingTextDialog {...props} onEditParagraph={onEditParagraph} onPreview={onPreview}/>);
    const field=screen.getByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
    fireEvent.change(field,{target:{value:"Original this text"}});
    field.setSelectionRange(9,13,"backward");
    fireEvent.keyDown(field,{key:"Enter",ctrlKey:true});
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.getByRole("button",{name:"Try in paragraph…"})).toHaveAccessibleDescription(`invalid request: ${message}`);
    expect(screen.getByRole("button",{name:"Apply changes"})).toBeDisabled();
    fireEvent.keyDown(field,{key:"Enter",ctrlKey:true});
    expect(onEditParagraph).toHaveBeenCalledWith({
      originalText:run.text,replacement:"Original this text",selection:{start:9,end:13,direction:"backward"},font:null,
    },true);
    expect(onPreview).toHaveBeenCalledOnce();
    expect(props.onApply).not.toHaveBeenCalled();
    fireEvent.change(field,{target:{value:"Shorter draft"}});
    expect(screen.queryByRole("button",{name:"Try in paragraph…"})).not.toBeInTheDocument();
    expect(screen.getByRole("button",{name:"Preview on page"})).toBeEnabled();
  });
  it("puts the substitute-font action at a verified missing-glyph error",async()=>{
    const error="invalid request: The embedded font has no verified glyph for U+00E9 (é). Choose an explicit substitute font to use this character.";
    render(<ExistingTextDialog {...options()} run={{...run,canSubstitute:true}} onPreview={vi.fn().mockRejectedValue(new Error(error))}/>);
    const field=screen.getByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
    fireEvent.change(field,{target:{value:"Original café"}});field.setSelectionRange(9,13,"backward");
    fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
    await screen.findByRole("alert");
    const choice=screen.getByRole("button",{name:"Choose substitute font…"});
    expect(choice).toHaveAccessibleDescription(error);
    fireEvent.click(choice);fireEvent.click(screen.getByRole("button",{name:"Cancel"}));
    expect(screen.getByRole("textbox",{name:"Replacement text"})).toHaveValue("Original café");
    expect(screen.getByRole<HTMLInputElement>("textbox",{name:"Replacement text"}).selectionDirection).toBe("backward");
  });
  it.each(["button","keyboard"])("can recover an individual missing character without substituting the full run (%s)",async method=>{
    const error="The standard font cannot encode this character. Choose an explicit substitute font for U+03A9.";
    const props=options(),onEditParagraph=vi.fn();
    const onPreview=vi.fn().mockRejectedValue(new Error(error));
    render(<ExistingTextDialog {...props} run={{...run,canSubstitute:true}} onEditParagraph={onEditParagraph} onPreview={onPreview}/>);
    const field=screen.getByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
    fireEvent.change(field,{target:{value:"Original text Ω"}});field.setSelectionRange(9,13,"backward");
    fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
    const selective=await screen.findByRole("button",{name:"Change font for individual characters…"});
    expect(selective).toHaveAccessibleDescription(error);
    expect(screen.getByRole("button",{name:"Choose substitute font…"})).toBeEnabled();
    if(method==="keyboard"){
      fireEvent.keyDown(field,{key:"Enter",ctrlKey:true,repeat:true});
      expect(onEditParagraph).not.toHaveBeenCalled();
      fireEvent.keyDown(field,{key:"Enter",ctrlKey:true});
    }else fireEvent.click(selective);
    expect(onEditParagraph).toHaveBeenCalledWith({originalText:run.text,replacement:"Original text Ω",selection:{start:9,end:13,direction:"backward"},font:null},true);
    expect(onPreview).toHaveBeenCalledOnce();
    expect(props.onApply).not.toHaveBeenCalled();
  });
  it("keeps the same replacement input mounted when entering and cancelling the font picker",()=>{
    render(<ExistingTextDialog {...options()} run={{...run,canSubstitute:true}}/>);
    const input=screen.getByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
    fireEvent.change(input,{target:{value:"Original draft text"}});
    input.focus();input.setSelectionRange(9,14,"backward");
    fireEvent.click(screen.getByRole("button",{name:"Choose substitute font…"}));
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    const picker=screen.getByRole("dialog",{name:"Choose a substitute font"});
    expect(input.isConnected).toBe(true);
    expect(picker).toBeVisible();
    fireEvent.click(within(picker).getByRole("button",{name:"Cancel"}));
    const restored=screen.getByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
    expect(restored).toBe(input);
    expect(restored).toHaveFocus();
    expect([restored.value,restored.selectionStart,restored.selectionEnd,restored.selectionDirection])
      .toEqual(["Original draft text",9,14,"backward"]);
  });
  it("keeps focus in the font picker while a pending page preview finishes",async()=>{
    const candidate={url:"data:image/png;base64,AA",apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};
    let finish!:(value:typeof candidate)=>void;
    render(<ExistingTextDialog {...options()} run={{...run,canSubstitute:true}}
      onPreview={()=>new Promise(resolve=>{finish=resolve;})}/>);
    const input=screen.getByRole("textbox",{name:"Replacement text"});
    fireEvent.change(input,{target:{value:"Replacement draft"}});
    fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
    fireEvent.click(screen.getByRole("button",{name:"Choose substitute font…"}));
    const picker=screen.getByRole("dialog",{name:"Choose a substitute font"});
    await act(async()=>finish(candidate));
    expect(picker).toContainElement(document.activeElement as HTMLElement);
    expect(screen.queryByRole("img",{name:"Rendered PDF page with replacement text"})).not.toBeInTheDocument();
    fireEvent.click(within(picker).getByRole("button",{name:"Cancel"}));
    expect(input).toHaveFocus();
    expect(await screen.findByRole("img",{name:"Rendered PDF page with replacement text"})).toBeVisible();
    expect(candidate.release).not.toHaveBeenCalled();
  });
  it("can apply the latest draft before its discarded preview finishes",async()=>{
    const props=options();
    const candidate={url:"data:image/png;base64,AA",apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};
    let finish!:(value:typeof candidate)=>void;
    render(<ExistingTextDialog {...props} onPreview={()=>new Promise(resolve=>{finish=resolve;})}/>);
    const input=screen.getByRole("textbox",{name:"Replacement text"});
    fireEvent.change(input,{target:{value:"First draft"}});
    fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
    fireEvent.change(input,{target:{value:"Second draft"}});
    const apply=screen.getByRole("button",{name:"Apply changes"});
    expect(apply).toBeEnabled();
    fireEvent.click(apply);
    expect(props.onApply).toHaveBeenCalledWith("Second draft");
    await act(async()=>finish(candidate));
    expect(candidate.release).toHaveBeenCalledOnce();
    expect(candidate.apply).not.toHaveBeenCalled();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });
  it("keeps the new preview pending when a discarded render settles first",async()=>{
    const props=options();
    const first={url:"data:image/png;base64,AA",apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};
    const second={url:"data:image/png;base64,BB",apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};
    let finishFirst!:(value:typeof first)=>void,finishSecond!:(value:typeof second)=>void;
    const onPreview=vi.fn()
      .mockImplementationOnce(()=>new Promise(resolve=>{finishFirst=resolve;}))
      .mockImplementationOnce(()=>new Promise(resolve=>{finishSecond=resolve;}));
    render(<ExistingTextDialog {...props} onPreview={onPreview}/>);
    const input=screen.getByRole("textbox",{name:"Replacement text"});
    const preview=screen.getByRole("button",{name:"Preview on page"});
    const apply=screen.getByRole("button",{name:"Apply changes"});
    fireEvent.change(input,{target:{value:"First draft"}});
    fireEvent.click(preview);
    fireEvent.change(input,{target:{value:"Second draft"}});
    fireEvent.click(preview);
    expect(onPreview).toHaveBeenNthCalledWith(2,"Second draft",undefined,expect.any(AbortSignal));
    await act(async()=>finishFirst(first));
    expect(first.release).toHaveBeenCalledOnce();
    expect(apply).toBeDisabled();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    await act(async()=>finishSecond(second));
    expect(screen.getByRole("img")).toHaveAttribute("src",second.url);
    fireEvent.load(screen.getByRole("img"));
    fireEvent.click(apply);
    expect(second.apply).toHaveBeenCalledOnce();
    expect(props.onApply).not.toHaveBeenCalled();
  });
  it("bounds discarded renders without blocking Apply for the latest draft",async()=>{
    const props=options();
    const candidate={url:"data:image/png;base64,AA",apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};
    const finish:Array<(value:typeof candidate)=>void>=[];
    const onPreview=vi.fn(()=>new Promise<typeof candidate>(resolve=>finish.push(resolve)));
    render(<ExistingTextDialog {...props} onPreview={onPreview}/>);
    const input=screen.getByRole("textbox",{name:"Replacement text"});
    const preview=screen.getByRole("button",{name:"Preview on page"});
    for(const text of ["First draft","Second draft","Third draft"]){
      fireEvent.change(input,{target:{value:text}});
      fireEvent.click(preview);
    }
    expect(onPreview).toHaveBeenCalledTimes(2);
    expect(preview).toBeDisabled();
    expect(screen.getByRole("button",{name:"Apply changes"})).toBeEnabled();
    await act(async()=>finish[0](candidate));
    expect(candidate.release).toHaveBeenCalledOnce();
    expect(preview).toBeEnabled();
    expect(input).toHaveValue("Third draft");
    await act(async()=>finish[1]({...candidate,release:vi.fn().mockResolvedValue(undefined)}));
  });
  it("passes the exact replacement and caret to paragraph preparation",()=>{
    const props=options(),onEditParagraph=vi.fn();
    render(<ExistingTextDialog {...props} onEditParagraph={onEditParagraph}/>);
    const input=screen.getByRole("textbox",{name:"Replacement text"}) as HTMLInputElement;
    fireEvent.change(input,{target:{value:"Original this text"}});
    input.setSelectionRange(9,13,"backward");
    fireEvent.click(screen.getByRole("button",{name:"Edit paragraph…"}));
    expect(onEditParagraph).toHaveBeenCalledWith({originalText:run.text,replacement:"Original this text",selection:{start:9,end:13,direction:"backward"},font:null});
    expect(props.onApply).not.toHaveBeenCalled();
  });
  it("shows the measured physical size without changing replacement identity",()=>{
    const props=options();const measured={...run,fontSize:1,displayFontSize:12};
    render(<ExistingTextDialog {...props} run={measured}/>);
    expect(screen.getByText("Helvetica · 12 pt")).toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox",{name:"Replacement text"}),{target:{value:"Changed"}});
    fireEvent.click(screen.getByRole("button",{name:"Apply changes"}));expect(props.onApply).toHaveBeenCalledWith("Changed");expect(measured.fontSize).toBe(1);
  });
  it.each(["Old", " Old ", "Old  "])("uses exact source text %j while retaining native selection identity",sourceText=>{
    const props=options();const identity={...run,text:"Old ",sourceText};
    render(<ExistingTextDialog {...props} run={identity}/>);
    const input=screen.getByRole("textbox",{name:"Replacement text"});
    expect(input).toHaveValue(sourceText);expect(screen.getByRole("button",{name:"Apply changes"})).toBeDisabled();
    fireEvent.change(input,{target:{value:"New "}});fireEvent.click(screen.getByRole("button",{name:"Apply changes"}));
    expect(props.onApply).toHaveBeenCalledWith("New ");expect(identity.text).toBe("Old ");
  });
  it("explains spacing limits while allowing an original-font edit",()=>{
    const props=options();
    const reason="Keep the original font to preserve this text’s word spacing.";
    const spaced={...run,objectPath:[1,0,0],canSubstitute:false,fontSubstitutionReason:reason};
    render(<ExistingTextDialog {...props} run={spaced}/>);
    expect(screen.getByText(reason)).toBeInTheDocument();
    expect(screen.queryByRole("button",{name:/Choose substitute/})).not.toBeInTheDocument();
    const input=screen.getByRole("textbox",{name:"Replacement text"});
    expect(input).not.toHaveAttribute("readonly");
    fireEvent.change(input,{target:{value:"Original text added"}});
    fireEvent.click(screen.getByRole("button",{name:"Apply changes"}));
    expect(props.onApply).toHaveBeenCalledWith("Original text added");
  });
  it("edits accented embedded form text with readable font and occurrence-specific limits",()=>{
    const props=options();const embedded={...run,objectPath:[1,0,0],text:"Café old",fontName:"ABCDEF+DejaVuSerif",fontDisplayName:"DejaVu Serif",isEmbedded:true,canSubstitute:false};
    render(<ExistingTextDialog {...props} run={embedded} onEditTogether={vi.fn()} onEditParagraph={vi.fn()}/>);
    expect(screen.getByText(/DejaVu Serif.*12/)).toBeInTheDocument();expect(screen.getByText(/Font substitution is not available for this occurrence/)).toBeInTheDocument();
    expect(screen.queryByRole("button",{name:/Choose substitute|Edit together/})).not.toBeInTheDocument();
    expect(screen.getByRole("button",{name:/Edit paragraph/})).toBeEnabled();
    fireEvent.change(screen.getByRole("textbox",{name:"Replacement text"}),{target:{value:"Café edit"}});fireEvent.click(screen.getByRole("button",{name:"Apply changes"}));expect(props.onApply).toHaveBeenCalledWith("Café edit");
  });
  it("prefers a verified display label to the PDF resource name", () => {
    const labelled={...run,fontName:`Folio${"b".repeat(64)}`,fontDisplayName:"DejaVu Serif"};
    render(<ExistingTextDialog {...options()} run={labelled}/>);
    expect(screen.getByText(/DejaVu Serif.*12/)).toBeInTheDocument();
    expect(screen.queryByText(new RegExp(labelled.fontName))).not.toBeInTheDocument();
  });
  it("focuses and selects the original, then submits the replacement through its form", () => {
    const props = options();
    render(<ExistingTextDialog {...props} />);
    const input = screen.getByRole("textbox", { name: "Replacement text" }) as HTMLInputElement;
    expect(input).toHaveFocus();
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe(run.text.length);
    expect(input).toHaveAttribute("maxlength", "4096");
    expect(screen.getByText(/Helvetica.*12/)).toBeInTheDocument();
    expect(screen.getByText(/extend into available space/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Apply changes" })).toBeDisabled();
    fireEvent.change(input, { target: { value: "Updated text" } });
    fireEvent.submit(input.closest("form")!);
    expect(props.onApply).toHaveBeenCalledWith("Updated text");
  });

  it("previews a longer single-line replacement within the native byte limit",async()=>{
    const props=options(),onEditParagraph=vi.fn();
    const onPreview=vi.fn().mockResolvedValue({url:"data:image/png;base64,AA",apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)});
    render(<ExistingTextDialog {...props} onEditParagraph={onEditParagraph} onPreview={onPreview}/>);
    const input=screen.getByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
    expect(input).toHaveAttribute("maxlength","4096");
    fireEvent.change(input,{target:{value:"é".repeat(2049)}});
    expect(screen.getByRole("alert")).toHaveTextContent("4,096-byte");
    const paragraph=screen.getByRole("button",{name:"Edit paragraph…"});
    expect(paragraph).toBeDisabled();
    const replacement="é".repeat(2048);
    fireEvent.change(input,{target:{value:replacement}});
    expect(input).toHaveValue(replacement);
    input.setSelectionRange(1000,1010,"backward");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("button",{name:"Preview on page"})).toBeEnabled();
    expect(screen.getByRole("button",{name:"Apply changes"})).toBeEnabled();
    fireEvent.keyDown(input,{key:"Enter",ctrlKey:true});
    expect(onPreview).toHaveBeenCalledWith(replacement,undefined,expect.any(AbortSignal));
    await screen.findByAltText("Rendered PDF page with replacement text");
    expect(onEditParagraph).not.toHaveBeenCalled();
    expect(props.onApply).not.toHaveBeenCalled();
  });

  it.each(["", "   ", "Original text", "control\u0001text", "é".repeat(2049)])("rejects invalid or unchanged replacement %j", value => {
    const props = options();
    render(<ExistingTextDialog {...props} />);
    const input = screen.getByRole("textbox", { name: "Replacement text" });
    fireEvent.change(input, { target: { value } });
    expect(screen.getByRole("button", { name: "Apply changes" })).toBeDisabled();
    fireEvent.submit(input.closest("form")!);
    expect(props.onApply).not.toHaveBeenCalled();
  });

  it("preserves typed text after an error and blocks escape, backdrop, cancellation and resubmission while busy", () => {
    const props = options();
    const view = render(<ExistingTextDialog {...props} />);
    const input = screen.getByRole("textbox", { name: "Replacement text" });
    fireEvent.change(input, { target: { value: "Longer replacement" } });
    view.rerender(<ExistingTextDialog {...props} busy />);
    fireEvent.keyDown(input, { key: "Escape" });
    fireEvent.pointerDown(screen.getByRole("dialog").parentElement!);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    fireEvent.submit(input.closest("form")!);
    expect(props.onCancel).not.toHaveBeenCalled();
    expect(props.onApply).not.toHaveBeenCalled();
    view.rerender(<ExistingTextDialog {...props} error="Replacement does not fit the existing text run." />);
    expect(input).toHaveValue("Longer replacement");
    expect(screen.getByRole("alert")).toHaveTextContent("does not fit");
    expect(screen.getByRole("button", { name: "Apply changes" })).toBeEnabled();
    fireEvent.keyDown(input, { key: "Escape" });
    expect(props.onCancel).toHaveBeenCalledOnce();
  });

  it("shows unsupported text and its reason without offering a replacement action", () => {
    const props = options();
    render(<ExistingTextDialog {...props} run={{ ...run, supported: false, reason: "Subset font cannot be preserved." }} />);
    expect(screen.getByText("Subset font cannot be preserved.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Apply changes" })).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
    expect(props.onApply).not.toHaveBeenCalled();
  });

  it("uses the shared modal focus trap and restores the opener when dismissed", async () => {
    const opener = document.createElement("button");
    document.body.append(opener);
    opener.focus();
    try {
      const view = render(<ExistingTextDialog {...options()} />);
      const input = screen.getByRole("textbox", { name: "Replacement text" });
      fireEvent.change(input, { target: { value: "New text" } });
      fireEvent.keyDown(input, { key: "Tab", shiftKey: true });
      expect(screen.getByRole("button", { name: "Apply changes" })).toHaveFocus();
      fireEvent.keyDown(document.activeElement!, { key: "Tab" });
      expect(input).toHaveFocus();
      view.unmount();
      await waitFor(() => expect(opener).toHaveFocus());
    } finally { opener.remove(); }
  });
});

function pasteLines(input:HTMLInputElement,value="first\r\nsecond"){return fireEvent.paste(input,{clipboardData:{getData:()=>value}});}
it("keeps a checked preview when a paste is rejected",async()=>{
 const props=options();
 const candidate={url:"data:image/png;base64,AA",apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};
 render(<ExistingTextDialog {...props} onPreview={vi.fn().mockResolvedValue(candidate)}/>);
 const input=screen.getByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
 fireEvent.change(input,{target:{value:"Checked replacement"}});
 fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
 await screen.findByRole("img",{name:"Rendered PDF page with replacement text"});
 expect(pasteLines(input,"invalid\ttext")).toBe(false);
 expect(screen.getByRole("alert")).toHaveTextContent("Use a single line");
 expect(input).toHaveValue("Checked replacement");
 expect(screen.getByRole("img",{name:"Rendered PDF page with replacement text"})).toBeInTheDocument();
 expect(candidate.release).not.toHaveBeenCalled();
 fireEvent.load(screen.getByAltText("Rendered PDF page with replacement text"));
 fireEvent.click(screen.getByRole("button",{name:"Apply changes"}));
 expect(candidate.apply).toHaveBeenCalledOnce();
 expect(props.onApply).not.toHaveBeenCalled();
 expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("keeps a staged paragraph paste when its replacement is rejected",()=>{
 const onEditParagraph=vi.fn();
 render(<ExistingTextDialog {...options()} onEditParagraph={onEditParagraph}/>);
 const input=screen.getByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
 input.select();
 expect(pasteLines(input,"First\nParagraph")).toBe(false);
 expect(pasteLines(input,"x".repeat(4097))).toBe(false);
 expect(screen.getByRole("alert")).toHaveTextContent("4,096 UTF-8 bytes");
 expect(input).toHaveValue("Original text");
 fireEvent.click(screen.getByRole("button",{name:"Paste as paragraph"}));
 expect(onEditParagraph).toHaveBeenCalledWith(expect.objectContaining({replacement:"First\nParagraph"}),true);
 expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
it("accepts a long single-line paste and rejects one that exceeds the remaining UTF-8 space",()=>{
 const props=options(),onEditParagraph=vi.fn();
 render(<ExistingTextDialog {...props} onEditParagraph={onEditParagraph}/>);
 const input=screen.getByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
 fireEvent.change(input,{target:{value:"keep THIS tail"}});
 input.setSelectionRange(5,9);
 const longText="é".repeat(2043);
 expect(pasteLines(input,longText+"a")).toBe(false);
 expect(input).toHaveValue("keep THIS tail");
 expect(screen.getByRole("alert")).toHaveTextContent("4,096 UTF-8 bytes");
 expect(pasteLines(input,longText)).toBe(true);
 expect(screen.queryByRole("alert")).not.toBeInTheDocument();
 expect(screen.queryByRole("button",{name:"Paste as paragraph"})).not.toBeInTheDocument();
 expect(onEditParagraph).not.toHaveBeenCalled();
});
it("rejects an oversized paste without truncation when paragraph editing is unavailable",()=>{
 render(<ExistingTextDialog {...options()}/>);
 const input=screen.getByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
 input.select();
 expect(pasteLines(input,"é".repeat(2049))).toBe(false);
 expect(input).toHaveValue(run.text);
 expect(screen.getByRole("alert")).toHaveTextContent("4,096 UTF-8 bytes");
});
it("snapshots typed text and caret for grouped editing instead of forwarding a click event",()=>{
 const begin=vi.fn();render(<ExistingTextDialog {...options()} onEditTogether={begin}/>);
 const input=screen.getByRole("textbox",{name:"Replacement text"}) as HTMLInputElement;
 fireEvent.change(input,{target:{value:"Original this"}});input.setSelectionRange(4,8,"backward");
 fireEvent.click(screen.getByRole("button",{name:"Edit together…"}));
 expect(begin).toHaveBeenCalledWith({originalText:run.text,replacement:"Original this",selection:{start:4,end:8,direction:"backward"},font:null});
 expect(Object.isFrozen(begin.mock.calls[0][0])).toBe(true);
});
it.each(["\r\n","\u2028","\u2029"])("stages a multiline paste (%j) without changing or applying the single-line draft",separator=>{
 const props=options(),onEditParagraph=vi.fn();render(<ExistingTextDialog {...props} onEditParagraph={onEditParagraph}/>);
 const input=screen.getByRole("textbox",{name:"Replacement text"}) as HTMLInputElement;
 fireEvent.change(input,{target:{value:"keep THIS tail"}});input.setSelectionRange(5,9,"backward");
 expect(pasteLines(input,`first${separator}second`)).toBe(false);expect(input).toHaveValue("keep THIS tail");expect(onEditParagraph).not.toHaveBeenCalled();
 expect(screen.getByRole("button",{name:"Apply changes"})).toBeDisabled();fireEvent.submit(input.closest("form")!);expect(props.onApply).not.toHaveBeenCalled();
 fireEvent.keyDown(input,{key:"Enter",ctrlKey:true});
 expect(onEditParagraph).toHaveBeenCalledWith({originalText:run.text,replacement:"keep first\nsecond tail",selection:{start:17,end:17,direction:"forward"},font:null},true);
 expect(Object.isFrozen(onEditParagraph.mock.calls[0][0])).toBe(true);
});
it("uses Shift+Enter to open a checked paragraph with a line break and retains the uncommitted input",()=>{
 const props=options(),onEditParagraph=vi.fn();
 const view=render(<ExistingTextDialog {...props} onEditParagraph={onEditParagraph}/>);
 const input=screen.getByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
 fireEvent.change(input,{target:{value:"keep THIS tail"}});input.setSelectionRange(5,10,"backward");
 expect(fireEvent.keyDown(input,{key:"Enter",shiftKey:true})).toBe(false);
 expect(onEditParagraph).toHaveBeenCalledWith({originalText:run.text,replacement:"keep \ntail",selection:{start:6,end:6,direction:"forward"},font:null});
 expect(input).toHaveValue("keep THIS tail");
 fireEvent.submit(input.closest("form")!);expect(props.onApply).not.toHaveBeenCalled();
 view.rerender(<ExistingTextDialog {...props} onEditParagraph={onEditParagraph} error="Paragraph mapping refused."/>);
 expect(screen.getByRole("alert")).toHaveTextContent("mapping refused");
 fireEvent.click(screen.getByRole("button",{name:"Discard line break"}));
 expect([input.selectionStart,input.selectionEnd,input.selectionDirection]).toEqual([5,10,"backward"]);
 expect(screen.getByRole("button",{name:"Apply changes"})).toBeEnabled();
});
it("leaves Shift+Enter to the IME during a composition",()=>{
 const props=options(),onEditParagraph=vi.fn();
 render(<ExistingTextDialog {...props} onEditParagraph={onEditParagraph}/>);
 const input=screen.getByRole("textbox",{name:"Replacement text"});
 fireEvent.compositionStart(input);
 expect(fireEvent.keyDown(input,{key:"Enter",shiftKey:true,isComposing:true})).toBe(true);
 fireEvent.submit(input.closest("form")!);
 expect(onEditParagraph).not.toHaveBeenCalled();
 expect(props.onApply).not.toHaveBeenCalled();
});
it("prevents Shift+Enter from submitting when paragraph editing is unavailable",()=>{
 const props=options();
 render(<ExistingTextDialog {...props}/>);
 const input=screen.getByRole("textbox",{name:"Replacement text"});
 fireEvent.change(input,{target:{value:"Updated line"}});
 expect(screen.getByRole("button",{name:"Apply changes"})).toBeEnabled();
 expect(fireEvent.keyDown(input,{key:"Enter",shiftKey:true})).toBe(false);
 expect(props.onApply).not.toHaveBeenCalled();
 expect(input).toHaveValue("Updated line");
});
it("discards the staged paste and restores its input selection without losing typed text",()=>{
 const props=options();render(<ExistingTextDialog {...props} onEditParagraph={vi.fn()}/>);const input=screen.getByRole("textbox",{name:"Replacement text"}) as HTMLInputElement;
 fireEvent.change(input,{target:{value:"keep THIS tail"}});input.setSelectionRange(5,9,"backward");pasteLines(input);
 fireEvent.click(screen.getByRole("button",{name:"Discard paste"}));expect(input).toHaveValue("keep THIS tail");expect(input).toHaveFocus();
 expect([input.selectionStart,input.selectionEnd,input.selectionDirection]).toEqual([5,9,"backward"]);
 expect(screen.queryByRole("button",{name:"Paste as paragraph"})).toBeNull();expect(screen.getByRole("button",{name:"Apply changes"})).toBeEnabled();
});
it("keeps the checked preview through a refused paragraph paste and discards only the paste on Escape",async()=>{
 const candidate={url:"data:image/png;base64,AA",apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};
 const props={...options(),onPreview:vi.fn().mockResolvedValue(candidate),onEditParagraph:vi.fn()};
 const view=render(<ExistingTextDialog {...props}/>);
 const input=screen.getByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
 fireEvent.change(input,{target:{value:"keep THIS tail"}});
 fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
 const image=await screen.findByAltText("Rendered PDF page with replacement text");
 fireEvent.load(image);input.setSelectionRange(5,9,"backward");pasteLines(input);
 const apply=screen.getByRole("button",{name:"Apply changes"});
 expect(apply).toBeDisabled();
 expect(image).toBeInTheDocument();
 fireEvent.click(screen.getByRole("button",{name:"Paste as paragraph"}));
 view.rerender(<ExistingTextDialog {...props} error="Paragraph mapping refused."/>);
 expect(screen.getByRole("alert")).toHaveTextContent("Paragraph mapping refused.");
 fireEvent.keyDown(input,{key:"Escape"});
 expect(props.onCancel).not.toHaveBeenCalled();
 expect(input).toHaveFocus();expect(input).toHaveValue("keep THIS tail");
 expect([input.selectionStart,input.selectionEnd,input.selectionDirection]).toEqual([5,9,"backward"]);
 expect(screen.queryByRole("button",{name:"Paste as paragraph"})).not.toBeInTheDocument();
 expect(image).toBeInTheDocument();expect(candidate.release).not.toHaveBeenCalled();
 fireEvent.click(apply);expect(candidate.apply).toHaveBeenCalledOnce();expect(props.onApply).not.toHaveBeenCalled();
});
it("clears stale staged content when the user types or pastes a new single line",()=>{
 render(<ExistingTextDialog {...options()} onEditParagraph={vi.fn()}/>);const input=screen.getByRole("textbox",{name:"Replacement text"}) as HTMLInputElement;
 pasteLines(input);fireEvent.change(input,{target:{value:"changed"}});expect(screen.queryByRole("button",{name:"Paste as paragraph"})).toBeNull();
 pasteLines(input);expect(pasteLines(input,"single line")).toBe(true);expect(screen.queryByRole("button",{name:"Paste as paragraph"})).toBeNull();
});
it("a second paste replaces the first using the still-visible input and new selection",()=>{
 const onEditParagraph=vi.fn();render(<ExistingTextDialog {...options()} onEditParagraph={onEditParagraph}/>);const input=screen.getByRole("textbox",{name:"Replacement text"}) as HTMLInputElement;
 pasteLines(input);input.setSelectionRange(0,8);pasteLines(input,"new\nvalue");fireEvent.click(screen.getByRole("button",{name:"Paste as paragraph"}));
 expect(onEditParagraph.mock.calls[0][0].replacement).toBe("new\nvalue text");
});
it("keeps the staged content and exposes parent preparation failures",()=>{
 const props={...options(),onEditParagraph:vi.fn()};const view=render(<ExistingTextDialog {...props}/>);const input=screen.getByRole("textbox",{name:"Replacement text"}) as HTMLInputElement;
 pasteLines(input);fireEvent.click(screen.getByRole("button",{name:"Paste as paragraph"}));view.rerender(<ExistingTextDialog {...props} error="This source paragraph cannot be mapped."/>);
 expect(screen.getByRole("alert")).toHaveTextContent("cannot be mapped");expect(screen.getByRole("button",{name:"Paste as paragraph"})).toBeEnabled();expect(input).toHaveValue(run.text);
});
it("disables staged actions while paragraph preparation is busy",()=>{
 const props={...options(),onEditParagraph:vi.fn()};const view=render(<ExistingTextDialog {...props}/>);const input=screen.getByRole("textbox",{name:"Replacement text"}) as HTMLInputElement;
 pasteLines(input);view.rerender(<ExistingTextDialog {...props} busy/>);expect(screen.getByRole("button",{name:"Paste as paragraph"})).toBeDisabled();expect(screen.getByRole("button",{name:"Discard paste"})).toBeDisabled();
 fireEvent.click(screen.getByRole("button",{name:"Paste as paragraph"}));expect(props.onEditParagraph).not.toHaveBeenCalled();
});
it("keeps the old single-line rejection when paragraph editing is unavailable",()=>{
 render(<ExistingTextDialog {...options()}/>);const input=screen.getByRole("textbox",{name:"Replacement text"}) as HTMLInputElement;
 expect(pasteLines(input)).toBe(false);expect(screen.getByRole("alert")).toHaveTextContent("single line");expect(screen.queryByRole("button",{name:"Paste as paragraph"})).toBeNull();
});
it("never offers a staged paste belonging to another source text owner",()=>{
 const props={...options(),onEditParagraph:vi.fn()};const view=render(<ExistingTextDialog {...props}/>);pasteLines(screen.getByRole("textbox",{name:"Replacement text"}) as HTMLInputElement);
 view.rerender(<ExistingTextDialog {...props} run={{...run,objectIndex:9,text:"Another source"}}/>);expect(screen.queryByRole("button",{name:"Paste as paragraph"})).toBeNull();
});
