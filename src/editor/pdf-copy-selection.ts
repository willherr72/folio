import type {FolioAdapter} from "./adapter";
import {awaitOrCancel} from "./await-or-cancel";
import {rectVisibleOnPage} from "./geometry";
import {readPageReadingText} from "./page-reading-text";
import {pageAllows} from "./protection";
import {readSearchPageText} from "./search";
import {selectableTextSpans} from "./selectable-text";
import type {PagePlan} from "./types";

export type PdfCopyStatus = "copying" | "copied" | null;
interface CopyDocument {
  pages: readonly PagePlan[];
  adapter: FolioAdapter;
  onCopyError?(message: string): void;
  onCopyStatus?(status: PdfCopyStatus): void;
}

interface CopyViewport {
  current():CopyDocument;
  status:PdfCopyStatus;
  request?:{controller:AbortController; isCurrent():boolean};
}
const viewports = new WeakMap<Element, CopyViewport>();

function setCopyStatus(entry:CopyViewport,status:PdfCopyStatus){
  if(entry.status===status)return;
  entry.status=status;
  entry.current().onCopyStatus?.(status);
}

export function registerPdfCopyViewport(viewport: Element, current:()=>CopyDocument) {
  const entry:CopyViewport={current,status:null};
  viewports.set(viewport,entry);
  const cancel=()=>{
    entry.request?.controller.abort();
    entry.request=undefined;
    setCopyStatus(entry,null);
  };
  const selectionChanged=()=>{
    if(!entry.request||!entry.request.isCurrent())cancel();
  };
  // Any new Copy supersedes a pending write, including Copy from a text field.
  document.addEventListener("copy",cancel,true);
  document.addEventListener("selectionchange",selectionChanged);
  return () => {
    viewports.delete(viewport);cancel();
    document.removeEventListener("copy",cancel,true);
    document.removeEventListener("selectionchange",selectionChanged);
  };
}

export function joinPdfTextFragments(fragments: Iterable<string>): string {
  let text="";
  for(const fragment of fragments){
    if(!fragment)continue;
    if(text&&!/[\r\n]$/.test(text)&&!(/^[\r\n]/).test(fragment))text+="\n";
    text+=fragment;
  }
  return text;
}

async function readSelectedPage(adapter:FolioAdapter,page:PagePlan):Promise<string>{
  if(!page.crop&&adapter.getPageReadingText)return readPageReadingText(adapter,page.sourceId,page.pageIndex);
  const text=await readSearchPageText(adapter,page.sourceId,page.pageIndex);
  if(!page.crop)return text.characters.map(character=>character.text).join("");
  return selectableTextSpans(text).filter(span=>rectVisibleOnPage({
    ...span,width:Math.max(.001,span.width),height:Math.max(.001,span.height),
  },page)).map(span=>span.text).join("");
}

/** Use a deferred clipboard item only when the selection crosses unloaded text layers. */
export function copyPdfSelectionWithMissingPages(
  viewport:Element,selection:Selection,loaded:ReadonlyMap<string,string>,event:ClipboardEvent,
):boolean{
  const entry=viewports.get(viewport);
  if(!entry)return false;
  if(selection.rangeCount!==1)return false;
  const range=selection.getRangeAt(0);
  const {startContainer,endContainer,startOffset,endOffset}=range;
  const pageId=(node:Node)=>(node instanceof Element?node:node.parentElement)
    ?.closest<HTMLElement>(".document-page")?.dataset.pageId;
  const first=pageId(startContainer),last=pageId(endContainer);
  if(!first||!last||first===last||!loaded.has(first)||!loaded.has(last))return false;
  if(!viewport.contains(startContainer)||!viewport.contains(endContainer))return false;
  const owner=entry.current();
  const from=owner.pages.findIndex(page=>page.id===first),through=owner.pages.findIndex(page=>page.id===last);
  if(from<0||through<=from)return false;
  const pages=owner.pages.slice(from,through+1).filter(page=>pageAllows(page,"copyContent"));
  if(pages.every(page=>loaded.has(page.id)))return false;

  event.preventDefault();
  if(typeof ClipboardItem!=="function"||!navigator.clipboard?.write){
    owner.onCopyError?.("Couldn’t copy all selected pages. Try selecting fewer pages.");
    return true;
  }
  const controller=new AbortController();
  const isCurrent=()=>{
    if(viewports.get(viewport)!==entry||entry.request?.controller!==controller||controller.signal.aborted||selection.rangeCount!==1)return false;
    const current=entry.current(),actual=selection.getRangeAt(0);
    return current.pages===owner.pages&&current.adapter===owner.adapter&&
      actual.startContainer===startContainer&&actual.endContainer===endContainer&&
      actual.startOffset===startOffset&&actual.endOffset===endOffset&&
      !document.activeElement?.closest("input, textarea, [contenteditable=true]");
  };
  const request={controller,isCurrent};entry.request=request;setCopyStatus(entry,"copying");
  const collect=async()=>{
    const fragments:string[]=[];
    for(const page of pages){
      if(!isCurrent())throw new Error("The copied selection changed.");
      const existing=loaded.get(page.id);
      if(existing!==undefined){fragments.push(existing);continue;}
      const result=await awaitOrCancel(readSelectedPage(owner.adapter,page),controller.signal,()=>{});
      if(result.cancelled)throw new Error("The copied selection changed.");
      fragments.push(result.value);
    }
    if(!isCurrent())throw new Error("The copied selection changed.");
    return new Blob([joinPdfTextFragments(fragments)],{type:"text/plain"});
  };
  const write=async()=>{
    const content=collect();
    // The browser may refuse write before it starts waiting for the item.
    void content.catch(()=>{});
    try{
      await navigator.clipboard.write([new ClipboardItem({"text/plain":content})]);
      if(isCurrent())setCopyStatus(entry,"copied");
    }
    catch(error){
      if(isCurrent())entry.current().onCopyError?.(`Couldn’t copy all selected pages. ${error instanceof Error?error.message:String(error)}`);
    }finally{
      if(entry.request===request){
        controller.abort();entry.request=undefined;
        if(entry.status==="copying")setCopyStatus(entry,null);
      }
    }
  };
  void write();
  return true;
}
