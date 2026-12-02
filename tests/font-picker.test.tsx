import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { FontPicker } from "../src/components/FontPicker";
import { ExistingTextDialog } from "../src/components/ExistingTextDialog";
import { TextGroupDialog } from "../src/components/TextGroupDialog";
import { drainFontAcquisitions, fontApi, fontFamily, retainCustomFonts, releaseUnownedFont } from "../src/editor/custom-fonts";
const id="b".repeat(64),info={id,name:"Local Serif",weight:400,italic:false,coverage:[[32,126]] as [number,number][]};
const secondId="c".repeat(64),secondInfo={...info,id:secondId,name:"Local Sans",weight:700};
function deferred<T>() { let resolve!:(value:T)=>void; const promise=new Promise<T>(done=>resolve=done); return {promise,resolve}; }
beforeEach(()=>{
  vi.stubGlobal("FontFace",class{load(){return Promise.resolve(this);}});
  Object.defineProperty(document,"fonts",{configurable:true,value:{add:vi.fn(),delete:vi.fn()}});
  vi.spyOn(fontApi,"listInstalled").mockResolvedValue([{id:"installed",name:"Local Serif",supported:true},{id:"second",name:"Local Sans",supported:true},{id:"blocked",name:"Restricted Font",supported:false,reason:"Embedding is restricted"}]);
  vi.spyOn(fontApi,"loadInstalled").mockResolvedValue(info);
  vi.spyOn(fontApi,"importFont").mockResolvedValue(info);
  vi.spyOn(fontApi,"info").mockResolvedValue(info);
  vi.spyOn(fontApi,"bytes").mockResolvedValue(new Uint8Array([1,2]).buffer);
  vi.spyOn(fontApi,"release").mockResolvedValue();
});
afterEach(async()=>{cleanup();retainCustomFonts(new Set());await Promise.all([releaseUnownedFont(id),releaseUnownedFont(secondId)]);vi.restoreAllMocks();vi.unstubAllGlobals();});
it("searches installed fonts and explains unsupported choices",async()=>{
  render(<FontPicker text="Hello" onChoose={vi.fn()} onClose={vi.fn()}/>);
  await screen.findByText("Local Serif");
  expect(screen.getByRole("button",{name:/Restricted Font/})).toBeDisabled();
  expect(screen.getByText("Embedding is restricted")).toBeVisible();
  fireEvent.change(screen.getByRole("searchbox",{name:"Search fonts"}),{target:{value:"local"}});
  expect(screen.queryByText("Restricted Font")).not.toBeInTheDocument();
});
it("offers installed faces that cover the complete recovery sample before loading any font",async()=>{
  vi.mocked(fontApi.listInstalled).mockResolvedValue([
    {id:"installed",name:"Local Serif",supported:true,coversSample:false},
    {id:"second",name:"Local Sans",supported:true,coversSample:true},
    {id:"blocked",name:"Restricted Font",supported:false,reason:"Embedding is restricted"},
  ]);
  vi.mocked(fontApi.loadInstalled).mockResolvedValue({...secondInfo,coverage:[[32,126],[0x1efc,0x1efd]]});
  render(<FontPicker previewSourceMatch sourceFontName="Local Serif" text="ỼỽỼ" onChoose={vi.fn()} onClose={vi.fn()}/>);
  const incomplete=await screen.findByRole("button",{name:"Local Serif"});
  const covers=screen.getByRole("button",{name:"Local Sans"});
  expect(fontApi.listInstalled).toHaveBeenCalledWith("ỼỽỼ");
  expect(incomplete).toBeDisabled();
  expect(incomplete).toHaveAccessibleDescription("Missing characters from the selected text");
  expect(covers).toHaveAccessibleDescription("Covers the selected characters");
  expect(within(screen.getByRole("list",{name:"Installed fonts"})).getAllByRole("button")[0]).toBe(covers);
  expect(fontApi.loadInstalled).not.toHaveBeenCalled();
  fireEvent.click(covers);
  expect(await screen.findByRole("region",{name:"Font preview"})).toHaveTextContent("ỼỽỼ");
  expect(fontApi.loadInstalled).toHaveBeenCalledWith("second");
});
it("checks the complete sample in the manual picker without selecting a source match",async()=>{
  vi.mocked(fontApi.listInstalled).mockResolvedValue([
    {id:"installed",name:"Local Serif",supported:true,coversSample:false},
    {id:"second",name:"Local Sans",supported:true,coversSample:true},
  ]);
  render(<FontPicker sourceFontName="Local Sans" text="Hello Ω" onChoose={vi.fn()} onClose={vi.fn()}/>);
  const unsupported=await screen.findByRole("button",{name:"Local Serif"});
  expect(fontApi.listInstalled).toHaveBeenCalledWith("Hello Ω");
  expect(unsupported).toBeDisabled();
  expect(screen.getByRole("button",{name:"Local Sans"})).toBeEnabled();
  expect(fontApi.loadInstalled).not.toHaveBeenCalled();
  expect(screen.getByRole("button",{name:"Apply font"})).toBeDisabled();
});
it("refreshes the coverage when the text changes and ignores the old reply",async()=>{
  const original=deferred<Awaited<ReturnType<typeof fontApi.listInstalled>>>();
  vi.mocked(fontApi.listInstalled).mockReturnValueOnce(original.promise)
    .mockResolvedValueOnce([{id:"installed",name:"Local Serif",supported:true,coversSample:true}]);
  const props={onChoose:vi.fn(),onClose:vi.fn()};
  const view=render(<FontPicker {...props} text="Hello Ω"/>);
  view.rerender(<FontPicker {...props} text="Hello"/>);
  const font=await screen.findByRole("button",{name:"Local Serif"});
  expect(font).toBeEnabled();
  expect(font).toHaveAccessibleDescription("Covers the selected characters");
  await act(async()=>original.resolve([{id:"installed",name:"Local Serif",supported:true,coversSample:false}]));
  expect(screen.getByRole("button",{name:"Local Serif"})).toBeEnabled();
  expect(vi.mocked(fontApi.listInstalled).mock.calls).toEqual([["Hello Ω"],["Hello"]]);
});
it("keeps font discovery available when the sample exceeds the native UTF-8 limit",async()=>{
  render(<FontPicker text={"Ω".repeat(2049)} onChoose={vi.fn()} onClose={vi.fn()}/>);
  expect(await screen.findByRole("button",{name:"Local Serif"})).toBeEnabled();
  expect(fontApi.listInstalled).toHaveBeenCalledWith(undefined);
});
it("previews current text in the loaded face and applies only on explicit confirmation",async()=>{
  const choose=vi.fn();render(<FontPicker text="Hello" onChoose={choose} onClose={vi.fn()}/>);
  expect(screen.getByRole("button",{name:"Apply font"})).toBeDisabled();
  fireEvent.click(await screen.findByRole("button",{name:"Local Serif"}));
  const preview=await screen.findByLabelText("Font preview");
  expect(preview).toHaveTextContent("Hello");
  expect(preview).toHaveStyle({fontFamily:fontFamily(id),fontKerning:"none",fontVariantLigatures:"none"});
  expect(choose).not.toHaveBeenCalled();
  expect(document.fonts.add).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole("button",{name:"Apply font"}));
  await waitFor(()=>expect(choose).toHaveBeenCalledWith(info));
  fireEvent.click(screen.getByRole("button",{name:"Apply font"}));
  expect(choose).toHaveBeenCalledOnce();
  expect(fontApi.release).not.toHaveBeenCalled();
});
it("keeps the picker open and releases an imported font that cannot represent the current text",async()=>{
  const choose=vi.fn();render(<FontPicker text="Missing 🙂" onChoose={choose} onClose={vi.fn()}/>);
  fireEvent.click(screen.getByRole("button",{name:"Import font…"}));
  expect(await screen.findByRole("alert")).toHaveTextContent("U+1F642");
  expect(choose).not.toHaveBeenCalled();
  expect(fontApi.release).toHaveBeenCalledWith(id);
});
it.each(["cancelled","missing glyphs","accepted"])("keeps the current preview until an import is validated (%s)",async outcome=>{
  const imported=deferred<typeof info|null>();
  vi.mocked(fontApi.importFont).mockReturnValue(imported.promise);
  const choose=vi.fn();
  render(<FontPicker text="Hello" onChoose={choose} onClose={vi.fn()}/>);
  const face=await screen.findByRole("button",{name:"Local Serif"});
  fireEvent.click(face);
  await screen.findByLabelText("Font preview");
  fireEvent.click(screen.getByRole("button",{name:"Import font…"}));
  const apply=screen.getByRole("button",{name:"Apply font"});
  expect(apply).toBeDisabled();
  await waitFor(()=>expect(fontApi.importFont).toHaveBeenCalledOnce());
  await act(async()=>imported.resolve(outcome==="cancelled"?null:
    outcome==="missing glyphs"?{...secondInfo,coverage:[[32,32]]}:secondInfo));
  await waitFor(()=>expect(apply).toBeEnabled());
  const retained=outcome==="accepted"?secondInfo:info;
  expect(screen.getByLabelText("Font preview")).toHaveStyle({fontFamily:fontFamily(retained.id)});
  expect(face).toHaveAttribute("aria-pressed",String(outcome!=="accepted"));
  if(outcome==="accepted")await waitFor(()=>expect(fontApi.release).toHaveBeenCalledWith(id));
  else expect(fontApi.release).not.toHaveBeenCalledWith(id);
  if(outcome==="missing glyphs"){
    expect(screen.getByRole("alert")).toHaveTextContent("U+0048");
    await waitFor(()=>expect(fontApi.release).toHaveBeenCalledWith(secondId));
  }
  fireEvent.click(apply);
  expect(choose).toHaveBeenCalledOnce();
  expect(choose).toHaveBeenCalledWith(retained);
});
it("releases a late import when its dialog unmounts",async()=>{
  let resolve!:(value:typeof info)=>void;vi.mocked(fontApi.importFont).mockImplementation(()=>new Promise(done=>resolve=done));
  const choose=vi.fn(),view=render(<FontPicker text="Hello" onChoose={choose} onClose={vi.fn()}/>);
  fireEvent.click(screen.getByRole("button",{name:"Import font…"}));
  await waitFor(()=>expect(fontApi.importFont).toHaveBeenCalled());view.unmount();resolve(info);
  await waitFor(()=>expect(fontApi.release).toHaveBeenCalledWith(id));expect(choose).not.toHaveBeenCalled();
});
it("loads no font bytes just to show the installed catalog",async()=>{
  render(<FontPicker text="Hello" onChoose={vi.fn()} onClose={vi.fn()}/>);
  await screen.findByRole("button",{name:"Local Serif"});
  expect(fontApi.bytes).not.toHaveBeenCalled();
  expect(fontApi.loadInstalled).not.toHaveBeenCalled();
});
it.each(["cancel", "apply"])("previews the unique installed source match when recovering a missing glyph (%s)", async action => {
  const onApply = vi.fn();
  const candidate = {url:"data:image/png;base64,AA",apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};
  const onPreview = vi.fn()
    .mockRejectedValueOnce(new Error("The embedded font has no verified glyph for U+0068 (h). Choose an explicit substitute font to use this character."))
    .mockResolvedValue(candidate);
  render(<ExistingTextDialog
    run={{objectIndex:0,text:"Original text",fontName:"ABCDEF+LocalSerif",fontSize:12,
      bounds:{x:20,y:30,width:100,height:12},supported:true,canSubstitute:true}}
    busy={false} error={null} onApply={onApply} onCancel={vi.fn()} onPreview={onPreview}
  />);
  const draft = screen.getByRole("textbox", {name:"Replacement text"});
  fireEvent.change(draft,{target:{value:"Original this text"}});
  fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
  await screen.findByRole("alert");
  fireEvent.click(screen.getByRole("button",{name:"Choose substitute font…"}));
  const picker = screen.getByRole("dialog",{name:"Choose a substitute font"});
  expect(await within(picker).findByLabelText("Font preview")).toHaveTextContent("Original this text");
  expect(fontApi.loadInstalled).toHaveBeenCalledOnce();
  expect(fontApi.loadInstalled).toHaveBeenCalledWith("installed");
  expect(within(picker).getByRole("button",{name:"Apply font"})).toBeEnabled();
  expect(onApply).not.toHaveBeenCalled();
  expect(onPreview).toHaveBeenCalledOnce();
  fireEvent.click(within(picker).getByRole("button",{name:action === "apply" ? "Apply font" : "Cancel"}));
  expect(draft).toHaveValue("Original this text");
  expect(draft).toHaveFocus();
  if (action === "cancel") {
    await waitFor(()=>expect(fontApi.release).toHaveBeenCalledWith(id));
    return;
  }
  fireEvent.load(await screen.findByRole("img",{name:"Rendered PDF page with replacement text"}));
  expect(onPreview).toHaveBeenLastCalledWith("Original this text",id,expect.any(AbortSignal));
  expect(onApply).not.toHaveBeenCalled();
  expect(candidate.apply).not.toHaveBeenCalled();
  const apply = screen.getByRole("button",{name:"Apply changes"});
  expect(apply).toBeEnabled();
  fireEvent.click(apply);
  expect(candidate.apply).toHaveBeenCalledOnce();
});

it.each(["cancel","apply"])("recovers an incompatible draft font through the source match (%s)", async action => {
  vi.mocked(fontApi.info).mockResolvedValue(secondInfo);
  vi.mocked(fontApi.loadInstalled).mockImplementation(async fontId=>fontId==="second"?secondInfo:{...info,coverage:[[32,126],[233,233]]});
  const candidate={url:"data:image/png;base64,AA",apply:vi.fn(),release:vi.fn().mockResolvedValue(undefined)};
  const onPreview=vi.fn().mockResolvedValue(candidate);
  render(<ExistingTextDialog
    run={{objectIndex:0,text:"Original text",fontName:"ABCDEF+LocalSerif",fontSize:12,
      bounds:{x:20,y:30,width:100,height:12},supported:true,canSubstitute:true}}
    busy={false} error={null} onApply={vi.fn()} onCancel={vi.fn()} onPreview={onPreview}
  />);
  const draft=screen.getByRole("textbox",{name:"Replacement text"});
  fireEvent.click(screen.getByRole("button",{name:"Choose substitute font…"}));
  fireEvent.click(await screen.findByRole("button",{name:"Local Sans"}));
  const preview=await screen.findByLabelText("Font preview");
  expect(preview).toHaveTextContent("Original text");
  fireEvent.click(screen.getByRole("button",{name:"Apply font"}));
  fireEvent.change(draft,{target:{value:"Original café"}});
  expect(screen.getByRole("alert")).toHaveTextContent("U+00E9");
  const recovery=screen.getByRole("button",{name:"Choose substitute font…"});
  expect(recovery).toHaveAttribute("aria-keyshortcuts","Control+Enter");
  fireEvent.keyDown(draft,{key:"Enter",ctrlKey:true});
  const picker=screen.getByRole("dialog",{name:"Choose a substitute font"});
  expect(await within(picker).findByLabelText("Font preview")).toHaveTextContent("Original café");
  expect(fontApi.loadInstalled).toHaveBeenLastCalledWith("installed");
  expect(fontApi.info).not.toHaveBeenCalled();
  expect(onPreview).not.toHaveBeenCalled();
  fireEvent.click(within(picker).getByRole("button",{name:action==="apply"?"Apply font":"Cancel"}));
  expect(draft).toHaveValue("Original café");
  if(action==="cancel"){
    expect(screen.getByRole("alert")).toHaveTextContent("U+00E9");
    expect(onPreview).not.toHaveBeenCalled();
    return;
  }
  const rendered=await screen.findByRole("img",{name:"Rendered PDF page with replacement text"});
  expect(screen.getByRole("button",{name:"Apply changes"})).toBeDisabled();
  fireEvent.load(rendered);
  expect(onPreview).toHaveBeenCalledOnce();
  expect(onPreview).toHaveBeenCalledWith("Original café",id,expect.any(AbortSignal));
  expect(screen.getByRole("button",{name:"Apply changes"})).toBeEnabled();
  expect(candidate.apply).not.toHaveBeenCalled();
});

it("previews the installed source match for a checked group and keeps the draft when canceled", async () => {
  const runs=["One ","two"].map((text,objectIndex)=>({text,objectIndex,fontName:"ABCDEF+LocalSerif",
    fontSize:12,bounds:{x:objectIndex*22,y:10,width:22,height:12},supported:true}));
  const group={objectIndices:[0,1],text:"One two",fontName:"ABCDEF+LocalSerif",fontSize:12};
  const onInspect=vi.fn().mockResolvedValue(group),onEditParagraph=vi.fn(),onApply=vi.fn();
  const onPreview=vi.fn().mockRejectedValue(new Error("The embedded font has no verified glyph for U+0068 (h). Choose an explicit substitute font."));
  render(<TextGroupDialog anchor={runs[0]} runs={runs} busy={false} error={null}
    onInspect={onInspect} onApply={onApply} onPreview={onPreview} onEditParagraph={onEditParagraph} onCancel={vi.fn()}/>);
  fireEvent.click(screen.getByRole("checkbox",{name:"two"}));
  fireEvent.click(screen.getByRole("button",{name:"Check selection"}));
  const field=await screen.findByRole<HTMLInputElement>("textbox",{name:"Replacement text"});
  const replacement="One this two";
  fireEvent.change(field,{target:{value:replacement}});
  fireEvent.click(screen.getByRole("button",{name:"Preview on page"}));
  await screen.findByRole("alert");
  field.setSelectionRange(4,8,"backward");
  const previewFont=async()=>{
    fireEvent.click(screen.getByRole("button",{name:"Choose substitute font…"}));
    const picker=screen.getByRole("dialog",{name:"Choose a substitute font"});
    expect(await within(picker).findByLabelText("Font preview")).toHaveTextContent(replacement);
    return picker;
  };
  let picker=await previewFont();
  expect(fontApi.loadInstalled).toHaveBeenCalledOnce();
  expect(fontApi.loadInstalled).toHaveBeenCalledWith("installed");
  fireEvent.click(within(picker).getByRole("button",{name:"Cancel"}));
  expect(field).toHaveValue(replacement);
  expect(field).toHaveFocus();
  expect([field.selectionStart,field.selectionEnd,field.selectionDirection]).toEqual([4,8,"backward"]);
  expect(onEditParagraph).not.toHaveBeenCalled();
  picker=await previewFont();
  fireEvent.click(within(picker).getByRole("button",{name:"Apply font"}));
  expect(onEditParagraph).toHaveBeenCalledWith(group,{
    originalText:group.text,replacement,font:info,selection:{start:4,end:8,direction:"backward"},
  },true);
  expect(onInspect).toHaveBeenCalledOnce();
  expect(onApply).not.toHaveBeenCalled();
});

it("lets a search take priority before the installed fonts arrive", async () => {
  const catalog = deferred<Awaited<ReturnType<typeof fontApi.listInstalled>>>();
  vi.mocked(fontApi.listInstalled).mockReturnValue(catalog.promise);
  render(<FontPicker previewSourceMatch sourceFontName="Local Serif" text="Hello" onChoose={vi.fn()} onClose={vi.fn()}/>);
  fireEvent.change(screen.getByRole("searchbox",{name:"Search fonts"}),{target:{value:"Other"}});
  await act(async()=>catalog.resolve([
    {id:"installed",name:"Local Serif",supported:true},
    {id:"other",name:"Other",supported:true},
  ]));
  expect(screen.getByRole("button",{name:"Other"})).toBeVisible();
  expect(fontApi.loadInstalled).not.toHaveBeenCalled();
});

it("leaves ambiguous installed source matches for the user to choose",async()=>{
  vi.mocked(fontApi.listInstalled).mockResolvedValue([
    {id:"one",name:"Local Serif",supported:true},
    {id:"two",name:"Local-Serif",supported:true},
  ]);
  render(<FontPicker previewSourceMatch sourceFontName="Local Serif" text="Hello" onChoose={vi.fn()} onClose={vi.fn()}/>);
  await screen.findByRole("button",{name:"Local-Serif"});
  expect(fontApi.loadInstalled).not.toHaveBeenCalled();
  expect(screen.getByRole("button",{name:"Apply font"})).toBeDisabled();
});

it("releases a suggested font that lacks coverage and allows another choice",async()=>{
  vi.mocked(fontApi.loadInstalled).mockImplementation(async fontId =>
    fontId === "installed" ? {...info,coverage:[[32,32]]} : secondInfo);
  const choose = vi.fn();
  render(<FontPicker previewSourceMatch sourceFontName="Local Serif" text="Hello" onChoose={choose} onClose={vi.fn()}/>);
  expect(await screen.findByRole("alert")).toHaveTextContent("U+0048");
  expect(screen.getByRole("button",{name:"Apply font"})).toBeDisabled();
  await waitFor(()=>expect(fontApi.release).toHaveBeenCalledWith(id));
  fireEvent.click(screen.getByRole("button",{name:"Local Sans"}));
  expect(await screen.findByLabelText("Font preview")).toHaveTextContent("Hello");
  expect(choose).not.toHaveBeenCalled();
});

it("shows the source face and promotes exact name matches without loading or applying one",async()=>{
  vi.mocked(fontApi.listInstalled).mockResolvedValue([
    {id:"other",name:"Aardvark Sans",supported:true},
    {id:"bold",name:"Local Serif Bold",supported:true},
    {id:"regular",name:"Local Serif",supported:true},
    {id:"bold-copy",name:"Local-Serif_Bold",supported:true},
  ]);
  const choose=vi.fn();render(<FontPicker sourceFontName="ABCDEF+LocalSerif-Bold" text="Hello" onChoose={choose} onClose={vi.fn()}/>);
  const list=screen.getByRole("list",{name:"Installed fonts"});
  await screen.findByRole("button",{name:"Local Serif Bold"});
  expect(within(list).getAllByRole("button").map(button=>button.textContent)).toEqual(["Local Serif Bold","Local-Serif_Bold","Aardvark Sans","Local Serif"]);
  expect(screen.getByText("ABCDEF+LocalSerif-Bold")).toBeVisible();
  expect(screen.getAllByText("Source name match")).toHaveLength(2);
  expect(screen.getByRole("button",{name:"Local Serif Bold"})).toHaveAccessibleDescription("Source name match");
  expect(screen.getByRole("button",{name:"Local Serif Bold"})).toHaveAttribute("tabindex","0");
  expect(fontApi.loadInstalled).not.toHaveBeenCalled();expect(fontApi.bytes).not.toHaveBeenCalled();expect(choose).not.toHaveBeenCalled();
  expect(screen.getByRole("button",{name:"Apply font"})).toBeDisabled();
  screen.getByRole("button",{name:"Local Serif Bold"}).focus();
  fireEvent.keyDown(list,{key:"ArrowDown"});expect(screen.getByRole("button",{name:"Local-Serif_Bold"})).toHaveFocus();
  fireEvent.keyDown(list,{key:"End"});expect(screen.getByRole("button",{name:"Local Serif"})).toHaveFocus();
  fireEvent.change(screen.getByRole("searchbox",{name:"Search fonts"}),{target:{value:"Aardvark"}});
  expect(within(list).getAllByRole("button").map(button=>button.textContent)).toEqual(["Aardvark Sans"]);
  expect(screen.queryByText("Source name match")).toBeNull();
});
it("keeps unsupported name matches disabled and in catalog order",async()=>{
  vi.mocked(fontApi.listInstalled).mockResolvedValue([{id:"other",name:"Aardvark",supported:true},{id:"blocked",name:"Local Serif",supported:false,reason:"Embedding is restricted"}]);
  render(<FontPicker sourceFontName="LocalSerif" text="Hello" onChoose={vi.fn()} onClose={vi.fn()}/>);
  await screen.findByRole("button",{name:"Local Serif"});
  expect(within(screen.getByRole("list",{name:"Installed fonts"})).getAllByRole("button").map(button=>button.textContent)).toEqual(["Aardvark","Local Serif"]);
  expect(screen.getByRole("button",{name:"Local Serif"})).toBeDisabled();expect(screen.queryByText("Source name match")).toBeNull();
});
it("releases the previous preview when switching and the last preview when canceled",async()=>{
  vi.mocked(fontApi.loadInstalled).mockImplementation(async value=>value==="second"?secondInfo:info);
  const close=vi.fn();render(<FontPicker text="Hello" onChoose={vi.fn()} onClose={close}/>);
  fireEvent.click(await screen.findByRole("button",{name:"Local Serif"}));
  await screen.findByLabelText("Font preview");
  fireEvent.click(screen.getByRole("button",{name:"Local Sans"}));
  await waitFor(()=>expect(screen.getByLabelText("Font preview")).toHaveStyle({fontFamily:fontFamily(secondId)}));
  expect(fontApi.release).toHaveBeenCalledWith(id);
  fireEvent.click(screen.getByRole("button",{name:"Cancel"}));
  await waitFor(()=>expect(fontApi.release).toHaveBeenCalledWith(secondId));
  expect(close).toHaveBeenCalledOnce();
});
it("keeps an installed preview when the next installed font cannot display the text",async()=>{
  const next={...secondInfo,coverage:[[32,32]] as [number,number][]};
  vi.mocked(fontApi.loadInstalled).mockResolvedValueOnce(info).mockResolvedValueOnce(next);
  const choose=vi.fn();
  render(<FontPicker text="Hello" onChoose={choose} onClose={vi.fn()}/>);
  const first=await screen.findByRole("button",{name:"Local Serif"});
  const second=screen.getByRole("button",{name:"Local Sans"});
  fireEvent.click(first);
  await screen.findByLabelText("Font preview");
  fireEvent.click(second);
  expect(await screen.findByRole("alert")).toHaveTextContent("U+0048");
  const apply=screen.getByRole("button",{name:"Apply font"});
  await waitFor(()=>expect(apply).toBeEnabled());
  expect(first).toHaveAttribute("aria-pressed","true");
  expect(second).toHaveAttribute("aria-pressed","false");
  expect(screen.getByLabelText("Font preview")).toHaveStyle({fontFamily:fontFamily(id)});
  expect(fontApi.release).toHaveBeenCalledWith(secondId);
  expect(fontApi.release).not.toHaveBeenCalledWith(id);
  fireEvent.click(apply);
  expect(choose).toHaveBeenCalledWith(info);
});
it("lets you return to the checked font while another installed choice is loading",async()=>{
  const pending=deferred<typeof secondInfo>();
  vi.mocked(fontApi.loadInstalled).mockResolvedValueOnce(info).mockReturnValueOnce(pending.promise);
  const choose=vi.fn();
  render(<FontPicker text="Hello" onChoose={choose} onClose={vi.fn()}/>);
  const first=await screen.findByRole("button",{name:"Local Serif"});
  fireEvent.click(first);
  await screen.findByLabelText("Font preview");
  fireEvent.click(screen.getByRole("button",{name:"Local Sans"}));
  await waitFor(()=>expect(fontApi.loadInstalled).toHaveBeenCalledTimes(2));
  fireEvent.click(first);
  const apply=screen.getByRole("button",{name:"Apply font"});
  expect(apply).toBeEnabled();
  await act(async()=>pending.resolve(secondInfo));
  await waitFor(()=>expect(fontApi.release).toHaveBeenCalledWith(secondId));
  expect(fontApi.loadInstalled).toHaveBeenCalledTimes(2);
  expect(screen.getByLabelText("Font preview")).toHaveStyle({fontFamily:fontFamily(id)});
  fireEvent.click(apply);
  expect(choose).toHaveBeenCalledWith(info);
});
it("allows cancel while a native font load is pending and cleans up its late result",async()=>{
  const pending=deferred<typeof info>();vi.mocked(fontApi.loadInstalled).mockReturnValue(pending.promise);
  const close=vi.fn(),choose=vi.fn();render(<FontPicker text="Hello" onChoose={choose} onClose={close}/>);
  fireEvent.click(await screen.findByRole("button",{name:"Local Serif"}));
  await waitFor(()=>expect(fontApi.loadInstalled).toHaveBeenCalled());
  fireEvent.click(screen.getByRole("button",{name:"Cancel"}));
  expect(close).toHaveBeenCalledOnce();
  await act(async()=>pending.resolve(info));
  await waitFor(()=>expect(fontApi.release).toHaveBeenCalledWith(id));
  expect(fontApi.bytes).not.toHaveBeenCalled();
  expect(choose).not.toHaveBeenCalled();
});
it("uses the latest requested preview without overlapping native loads",async()=>{
  const pending=deferred<typeof info>();
  vi.mocked(fontApi.loadInstalled).mockImplementation(value=>value==="installed"?pending.promise:Promise.resolve(secondInfo));
  render(<FontPicker text="Hello" onChoose={vi.fn()} onClose={vi.fn()}/>);
  fireEvent.click(await screen.findByRole("button",{name:"Local Serif"}));
  await waitFor(()=>expect(fontApi.loadInstalled).toHaveBeenCalledWith("installed"));
  fireEvent.click(screen.getByRole("button",{name:"Local Sans"}));
  expect(fontApi.loadInstalled).toHaveBeenCalledTimes(1);
  await act(async()=>pending.resolve(info));
  await waitFor(()=>expect(screen.getByLabelText("Font preview")).toHaveStyle({fontFamily:fontFamily(secondId)}));
  expect(fontApi.release).toHaveBeenCalledWith(id);
  expect(fontApi.bytes).toHaveBeenCalledTimes(1);
  expect(fontApi.bytes).toHaveBeenCalledWith(secondId);
});
it("cleans up a pending FontFace immediately on unmount and ignores its completion",async()=>{
  const face=deferred<FontFace>();vi.stubGlobal("FontFace",class{load(){return face.promise;}});
  const choose=vi.fn(),view=render(<FontPicker text="Hello" onChoose={choose} onClose={vi.fn()}/>);
  fireEvent.click(await screen.findByRole("button",{name:"Local Serif"}));
  await waitFor(()=>expect(fontApi.bytes).toHaveBeenCalledWith(id));
  view.unmount();
  await waitFor(()=>expect(fontApi.release).toHaveBeenCalledWith(id));
  await act(async()=>face.resolve({} as FontFace));
  expect(document.fonts.add).not.toHaveBeenCalled();
  expect(choose).not.toHaveBeenCalled();
});
it("preserves a preview font retained by active documents or history",async()=>{
  retainCustomFonts(new Set([id]));
  render(<FontPicker text="Hello" onChoose={vi.fn()} onClose={vi.fn()}/>);
  fireEvent.click(await screen.findByRole("button",{name:"Local Serif"}));
  await screen.findByLabelText("Font preview");
  fireEvent.click(screen.getByRole("button",{name:"Cancel"}));
  expect(fontApi.release).not.toHaveBeenCalled();
  expect(document.fonts.delete).not.toHaveBeenCalled();
});
it("supports a supplied current font and substitute-dialog wording",async()=>{
  retainCustomFonts(new Set([id]));
  render(<FontPicker title="Choose a substitute font" description="Preview a replacement for this text." currentFontId={id} text="Hello" onChoose={vi.fn()} onClose={vi.fn()}/>);
  expect(screen.getByRole("dialog",{name:"Choose a substitute font"})).toHaveAccessibleDescription("Preview a replacement for this text.");
  await screen.findByLabelText("Font preview");
  expect(fontApi.info).toHaveBeenCalledWith(id);
  expect(fontApi.loadInstalled).not.toHaveBeenCalled();
});
it("transfers the preview before a parent synchronously unmounts the dialog",async()=>{
  const choose=vi.fn(()=>view.unmount());
  const view=render(<FontPicker text="Hello" onChoose={choose} onClose={vi.fn()}/>);
  fireEvent.click(await screen.findByRole("button",{name:"Local Serif"}));
  await screen.findByLabelText("Font preview");
  fireEvent.click(screen.getByRole("button",{name:"Apply font"}));
  expect(choose).toHaveBeenCalledWith(info);
  expect(fontApi.release).not.toHaveBeenCalled();
});
it("revalidates changed text before allowing Apply",async()=>{
  const choose=vi.fn(),close=vi.fn();
  const view=render(<FontPicker text="Hello" onChoose={choose} onClose={close}/>);
  fireEvent.click(await screen.findByRole("button",{name:"Local Serif"}));
  await screen.findByLabelText("Font preview");
  view.rerender(<FontPicker text="🙂" onChoose={choose} onClose={close}/>);
  expect(screen.getByRole("alert")).toHaveTextContent("U+1F642");
  expect(screen.getByRole("button",{name:"Apply font"})).toBeDisabled();
  expect(screen.queryByLabelText("Font preview")).not.toBeInTheDocument();
  expect(choose).not.toHaveBeenCalled();
});
it("cancels a new dialog immediately while an older acquisition is still pending",async()=>{
  const pending=deferred<typeof info>();
  vi.mocked(fontApi.loadInstalled).mockImplementationOnce(()=>pending.promise).mockResolvedValue(info);
  const old=render(<FontPicker text="Hello" onChoose={vi.fn()} onClose={vi.fn()}/>);
  fireEvent.click(await screen.findByRole("button",{name:"Local Serif"}));
  await waitFor(()=>expect(fontApi.loadInstalled).toHaveBeenCalledTimes(1));
  old.unmount();
  const close=vi.fn(),choose=vi.fn();
  render(<FontPicker text="Hello" onChoose={choose} onClose={close}/>);
  fireEvent.click(await screen.findByRole("button",{name:"Local Serif"}));
  fireEvent.click(screen.getByRole("button",{name:"Cancel"}));
  expect(close).toHaveBeenCalledOnce();
  await act(async()=>pending.resolve(info));
  await waitFor(()=>expect(fontApi.release).toHaveBeenCalledWith(id));
  expect(fontApi.loadInstalled).toHaveBeenCalledTimes(1);
  expect(fontApi.bytes).not.toHaveBeenCalled();
  expect(choose).not.toHaveBeenCalled();
});
it("finishes canceled native acquisition cleanup before a new dialog registers the same font",async()=>{
  const oldResponse=deferred<typeof info>(),newResponse=deferred<typeof info>();
  let registered=false,loads=0;
  const events:string[]=[];
  vi.mocked(fontApi.loadInstalled).mockImplementation(()=>{
    registered=true;
    events.push(`load${++loads}`);
    return loads===1?oldResponse.promise:newResponse.promise;
  });
  vi.mocked(fontApi.release).mockImplementation(async()=>{registered=false;events.push("release");});
  vi.mocked(fontApi.bytes).mockImplementation(async()=>{
    events.push("bytes");
    if(!registered) throw new Error("The requested font is not loaded.");
    return new Uint8Array([1,2]).buffer;
  });
  const old=render(<FontPicker text="Hello" onChoose={vi.fn()} onClose={vi.fn()}/>);
  fireEvent.click(await screen.findByRole("button",{name:"Local Serif"}));
  await waitFor(()=>expect(fontApi.loadInstalled).toHaveBeenCalledTimes(1));
  old.unmount();
  render(<FontPicker text="Hello" onChoose={vi.fn()} onClose={vi.fn()}/>);
  fireEvent.click(await screen.findByRole("button",{name:"Local Serif"}));
  await act(async()=>{await Promise.resolve();});
  let drained=false;
  const drain=drainFontAcquisitions().then(()=>{drained=true;});
  // The first JS response arrives while the next font choice is pending.
  await act(async()=>oldResponse.resolve(info));
  await waitFor(()=>expect(fontApi.loadInstalled).toHaveBeenCalledTimes(2));
  expect(drained).toBe(false);
  await act(async()=>newResponse.resolve(info));
  await screen.findByLabelText("Font preview");
  await drain;
  expect(drained).toBe(true);
  expect(events).toEqual(["load1","release","load2","bytes"]);
  expect(screen.getByRole("button",{name:"Apply font"})).toBeEnabled();
});
