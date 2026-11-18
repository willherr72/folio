import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { FontPicker } from "../src/components/FontPicker";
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
