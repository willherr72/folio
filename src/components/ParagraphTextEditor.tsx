import {StyledParagraphInput} from "./StyledParagraphInput";
import {useEffect,useLayoutEffect,useMemo,useRef,useState,type KeyboardEventHandler} from "react";
import {editStyledEditor,type StyledEditorState} from "../editor/styled-paragraph-editor";
import {styledText} from "../editor/styled-paragraph";
import {restoreStyledDomSelection,styledDomSelection} from "../editor/styled-paragraph-dom";
import {findParagraphMatches,nextParagraphMatch,paragraphFindText,preserveParagraphCase,type ParagraphMatch} from "../editor/paragraph-find";
import {useComposingText} from "./useComposingText";
interface Props {value:StyledEditorState;onChange(value:StyledEditorState):void;onError(message:string):void;onPendingInput?(pending:boolean):void;onKeyDown?:KeyboardEventHandler<HTMLDivElement>;disabled?:boolean;busy?:boolean}
/** Search owns only the current immutable draft; PDF admission remains native. */
export function ParagraphTextEditor({value,onChange,onError,onPendingInput,onKeyDown,disabled=false,busy=false}:Props){
 const [open,setOpen]=useState(false),[query,setQuery]=useState(""),[replacement,setReplacement]=useState("");
 const [matchCase,setMatchCase]=useState(false),[wholeWords,setWholeWords]=useState(false),[error,setError]=useState<string|null>(null);
 const [preserveCase,setPreserveCase]=useState(false);
 const findText=useComposingText(query,setQuery),replacementText=useComposingText(replacement,setReplacement);
 const composing=findText.composing||replacementText.composing;
 const host=useRef<HTMLDivElement>(null),input=useRef<HTMLDivElement>(null),find=useRef<HTMLTextAreaElement>(null),replaceField=useRef<HTMLTextAreaElement>(null);
 const pendingFindFocus=useRef<"find"|"replace"|null>(null);
 const latest=useRef(value);latest.current=value;
 const text=styledText(value.present.draft),selection=value.present.selection;
 const result=useMemo(()=>{try{return {matches:findParagraphMatches(text,query,{matchCase,wholeWords}),error:null};}catch(error){return {matches:[] as readonly ParagraphMatch[],error:error instanceof Error?error.message:String(error)};}},[text,query,matchCase,wholeWords]);
 const matches=result.matches,index=matches.findIndex(match=>match.start===selection.start&&match.end===selection.end);
 const options={matchCase,wholeWords};
 // The current selection can be a literal match that overlaps one found by
 // starting at the beginning. Check it with the full paragraph's boundaries.
 const overlappingMatch=(range:ParagraphMatch)=>{
  if(result.error||range.start===range.end)return;
  const match=findParagraphMatches(text,query,options,range.start)[0];
  if(match?.start===range.start&&match.end===range.end)return match;
 };
 const selectedMatch=matches[index]??overlappingMatch(selection);
 const withLiveSelection=()=>{
  const root=input.current?.querySelector<HTMLElement>('[role="textbox"]');
  if(root&&root.ownerDocument.activeElement===root&&root.textContent===text){
   // The browser may have moved the selection before its queued event arrives.
   try{
    const range=styledDomSelection(root);
    if(range)return editStyledEditor(value,{type:"select",...range});
   }catch{/* Keep the last valid range if the browser splits a grapheme. */}
  }
  return value;
 };
 const focusDraft=()=>requestAnimationFrame(()=>{const root=input.current?.querySelector<HTMLElement>('[role="textbox"]');if(root){const range=latest.current.present.selection;root.focus();restoreStyledDomSelection(root,range);}});
 const focusFindField=(field:"find"|"replace")=>{
  const target=field==="replace"?replaceField.current:find.current;
  target?.focus();target?.select();
 };
 const show=(forReplacement=false)=>{
  if(disabled)return;
  const current=open?value:withLiveSelection();
  if(current!==value)onChange(current);
  const range=current.present.selection;
  const selectedText=!open?text.slice(range.start,range.end):"";
  if(selectedText)setQuery(selectedText);
  const field=forReplacement&&(selectedText||query)?"replace":"find";
  if(open)focusFindField(field);
  else{pendingFindFocus.current=field;setOpen(true);}
 };
 const resetComposition=()=>{findText.reset();replacementText.reset();};
 const close=()=>{resetComposition();setOpen(false);focusDraft();};
 useLayoutEffect(()=>{
  if(open&&pendingFindFocus.current){focusFindField(pendingFindFocus.current);pendingFindFocus.current=null;}
 },[open]);
 useLayoutEffect(()=>{resetComposition();setOpen(false);setQuery("");setReplacement("");setError(null);setMatchCase(false);setWholeWords(false);setPreserveCase(false);},[value.original]);
 useEffect(()=>setError(null),[query,replacement,matchCase,wholeWords,preserveCase,value.present.draft]);
 const navigate=(direction:1|-1)=>{
  if(disabled||composing||!matches.length)return;
  const current=withLiveSelection(),range=current.present.selection;
  const followsOverlap=direction===1&&!matches.some(match=>match.start===range.start&&match.end===range.end)&&overlappingMatch(range);
  const following=followsOverlap?findParagraphMatches(text,query,options,range.end)[0]:undefined;
  const match=following??nextParagraphMatch(matches,range,direction);if(match){onChange(editStyledEditor(current,{type:"select",...match}));focusDraft();}
 };
 const replace=(all:boolean,keepFieldFocus=false)=>{
  const ranges=all?matches:selectedMatch?[selectedMatch]:[];
  if(disabled||busy||composing||result.error||!ranges.length)return;
  try{
   const insert=paragraphFindText(replacement);
   const replacements=preserveCase&&!matchCase?ranges.map(range=>({
    ...range,replacement:preserveParagraphCase(text.slice(range.start,range.end),insert),
   })):ranges;
   let next=editStyledEditor(value,{type:"replace-many",expectedText:text,ranges:replacements,text:insert});
   if(!all){
    const end=next.present.selection.end;
    // Replace advances past its output. Next match still wraps on request.
    const match=findParagraphMatches(styledText(next.present.draft),query,options,end)[0];
    next=editStyledEditor(next,{type:"select",...(match??{start:end,end})});
   }
   onChange(next);setError(null);if(!keepFieldFocus)focusDraft();
  }catch(error){setError(error instanceof Error?error.message:String(error));}
 };
 const keydown=(event:KeyboardEvent)=>{
  if((event.target===find.current&&findText.isComposing())||(event.target===replaceField.current&&replacementText.isComposing())){
   event.stopPropagation();return;
  }
  if(event.defaultPrevented||event.isComposing||event.keyCode===229||disabled)return;
  const key=event.key.toLowerCase();
  if((event.ctrlKey||event.metaKey)&&!event.altKey&&(key==="f"||key==="h")){event.preventDefault();event.stopPropagation();show(key==="h");}
  else if(open&&event.key==="Escape"){event.preventDefault();event.stopPropagation();if(!event.repeat)close();}
  else if(open&&event.target===replaceField.current&&event.key==="Enter"&&event.ctrlKey&&!event.altKey&&!event.metaKey&&!event.shiftKey){
   event.preventDefault();event.stopPropagation();if(!event.repeat)replace(false,true);
  }
  else if(open&&((event.key==="F3"&&!event.ctrlKey&&!event.metaKey&&!event.altKey)||(event.key==="Enter"&&event.target===find.current))){event.preventDefault();event.stopPropagation();navigate(event.shiftKey?-1:1);}
 };
 useLayoutEffect(()=>{
  const scope=host.current?.closest<HTMLElement>('.paragraph-workspace-panel, [role="dialog"]')??host.current;if(!scope)return;
  // Formatting/position controls share this owner. Portals live outside its DOM
  // scope. Rebind at each commit so native events use render-current search state.
  scope.addEventListener("keydown",keydown,true);return()=>scope.removeEventListener("keydown",keydown,true);
 });
 const status=!query?"Enter text to find in this paragraph.":index>=0?`${index+1} of ${matches.length} matches`:selectedMatch?"Match selected":matches.length?`${matches.length} ${matches.length===1?"match":"matches"}`:"No matches";
 return <div ref={host} className="paragraph-text-editor">
  <button className="button" disabled={disabled} aria-expanded={open} onClick={()=>show()}>Find and replace…</button>
  {open&&<section className="paragraph-find" aria-label="Find and replace in paragraph">
   <strong>Current paragraph</strong>
   <label>Find in paragraph<textarea ref={find} rows={1} {...findText.input} disabled={disabled}/></label>
   <div className="paragraph-find-options"><label><input type="checkbox" disabled={disabled} checked={matchCase} onChange={event=>setMatchCase(event.target.checked)}/>Match case</label><label><input type="checkbox" disabled={disabled} checked={wholeWords} onChange={event=>setWholeWords(event.target.checked)}/>Whole words</label></div>
   <div className="paragraph-selection-actions"><button className="button" disabled={disabled||composing||!matches.length||!!result.error} onClick={()=>navigate(-1)}>Previous match</button><button className="button" disabled={disabled||composing||!matches.length||!!result.error} onClick={()=>navigate(1)}>Next match</button></div>
   <label>Replace with in paragraph<textarea ref={replaceField} rows={2} {...replacementText.input} disabled={disabled} aria-keyshortcuts="Control+Enter"/></label>
   <div className="paragraph-find-options"><label><input type="checkbox" disabled={disabled||matchCase} checked={preserveCase} onChange={event=>setPreserveCase(event.target.checked)}/>Preserve case</label></div>
   <div className="paragraph-selection-actions"><button className="button" title="Ctrl+Enter in the replacement field" disabled={disabled||busy||composing||!selectedMatch||!!result.error} onClick={()=>replace(false)}>Replace</button><button className="button" disabled={disabled||busy||composing||!matches.length||!!result.error} onClick={()=>replace(true)}>Replace all</button><button className="button" onClick={close}>Close find</button></div>
   <p role="status">{status}</p>{(result.error||error)&&<p role="alert" className="existing-text-error">{result.error||error}</p>}
  </section>}
  <div ref={input} onKeyDown={onKeyDown}><StyledParagraphInput value={value} onChange={onChange} onError={onError} onPendingInput={onPendingInput} disabled={disabled}/></div>
 </div>;
}
