import {useEffect,useId,useRef,useState} from "react";
import "./release-dialogs.css";
import {Modal,type ModalFocusOrigin} from "./Modal";
import type {NativeComment,NativeCommentChanges,NativeCommentReply,PagePlan} from "../editor/types";
import {displayDimensions} from "../editor/geometry";
import {displayNativeCommentBounds,nativeCommentPosition,nativeMarkupLabel} from "../editor/native-comments";

const subjectBytes = new TextEncoder();
const maxSubjectBytes = 4096;

export function NativeCommentDialog({comment,page,pageNumber,reason,thread,onSwitchComment,focusOrigin,onApply,onDelete,onPostReply,onClose}:{comment:NativeComment;page:PagePlan;pageNumber:number;reason?:string|null;thread?:readonly NativeComment[];onSwitchComment?(note:NativeComment):void;focusOrigin?:ModalFocusOrigin|null;onApply(changes:NativeCommentChanges):Promise<void>;onDelete?():Promise<void>;onPostReply?(reply:NativeCommentReply):Promise<void>;onClose():void}){
 const bounds=displayNativeCommentBounds(comment.bounds,page),size=displayDimensions(page.width,page.height,page.rotation);
 const [text,setText]=useState(comment.text),[left,setLeft]=useState(String(bounds.x)),[top,setTop]=useState(String(bounds.y)),[color,setColor]=useState(comment.color??"#ffcc00");
 const [subject,setSubject]=useState(comment.subject??"");
 const subjectErrorId=useId();
 const [colorEdited,setColorEdited]=useState(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState<string|null>(null);
 const [reply,setReply]=useState<NativeCommentReply|null>(null);
 const pending=useRef(false),alive=useRef(true);
 const textInput=useRef<HTMLTextAreaElement>(null);
 const replyInput=useRef<HTMLTextAreaElement>(null);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 const isReply=comment.replyTo!==undefined;
 const markupLabel=comment.markup?nativeMarkupLabel[comment.markup]:undefined;
 const hasIconControls=!isReply&&!comment.markup;
 const subjectChanged=!isReply&&subject!==(comment.subject??"")&&subject.trim()!==(comment.subject??"");
 const validSubject=!subjectChanged||(!/[\u0000-\u001f\u007f-\u009f]/.test(subject)&&subjectBytes.encode(subject).length<=maxSubjectBytes);
 const positionChanged=hasIconControls&&(left!==String(bounds.x)||top!==String(bounds.y)),colorChanged=hasIconControls&&!!comment.canChangeColor&&colorEdited&&color!==comment.color;
 const changed=text!==comment.text||positionChanged||colorChanged||subjectChanged;
 const validText=!isReply||!!text.trim();
 const x=Number(left),y=Number(top);
 const validPosition=!positionChanged||(left.trim()!==""&&top.trim()!==""&&Number.isFinite(x)&&Number.isFinite(y)&&x>=0&&y>=0&&x+bounds.width<=size.width+0.01&&y+bounds.height<=size.height+0.01);
 const close=()=>{if(!pending.current)onClose();};
 const discardChanges = () => {
  if (pending.current) return;
  setText(comment.text);
  setSubject(comment.subject??"");
  setLeft(String(bounds.x));
  setTop(String(bounds.y));
  setColor(comment.color ?? "#ffcc00");
  setColorEdited(false);
  setError(null);
  textInput.current?.focus();
 };
 const run=async(action:()=>Promise<void>,completed?:()=>void)=>{
  if(pending.current)return;
  pending.current=true;setBusy(true);setError(null);
  try{await action();if(alive.current)completed?.();}catch(value){if(alive.current)setError(value instanceof Error?value.message:String(value));}
  finally{pending.current=false;if(alive.current)setBusy(false);}
 };
 const apply=()=>{
  if(!changed||!validText||!validPosition||!validSubject||reason||reply)return;
  const changes:NativeCommentChanges={text};
  if(positionChanged)changes.position=nativeCommentPosition({...bounds,x,y},page);
  if(colorChanged)changes.color=color;
  if(subjectChanged)changes.subject=subject.trim();
  void run(()=>onApply(changes));
 };
 const remove=()=>{if(onDelete&&!reason&&!comment.deleteReason&&!reply)void run(onDelete);};
 const composing=reply!==null;
 useEffect(()=>{if(composing)replyInput.current?.focus();},[composing]);
 const postReply=()=>{
  if(!reply?.text.trim()||!onPostReply||changed)return;
  const author=reply.author?.trim();
  void run(()=>onPostReply({text:reply.text,...(author?{author}:{})}),()=>setReply(null));
 };
 return <Modal className="release-dialog" title={markupLabel?`${markupLabel} note`:"PDF comment"} description={hasIconControls?`Page ${pageNumber}. The original comment icon and popup are preserved.`:`Page ${pageNumber}.`} onClose={close} initialFocusRef={textInput} fallbackFocus={focusOrigin}>
  <div className="release-form">
  {comment.author&&<p>Author: {comment.author}</p>}
  {!isReply&&!reason?<label>Subject (optional)<input value={subject} readOnly={composing} disabled={busy}
   aria-invalid={!validSubject} aria-describedby={validSubject?undefined:subjectErrorId} onChange={event=>{setSubject(event.target.value);setError(null);}}/></label>
   :comment.subject&&<p>Subject: {comment.subject}</p>}
  <label className="native-comment-text">Comment text<textarea ref={textInput} rows={8} value={text} readOnly={!!reason||composing} disabled={busy} onChange={event=>{setText(event.target.value);setError(null);}}/></label>
  {thread&&thread.length>1&&<section className="native-comment-thread" aria-label="Comment thread">
   <h3>Comment thread</h3>
   <ol>{thread.map((note,index)=>{
    const current=note.annotationIndex===comment.annotationIndex;
    const label=index===0?"Original comment":note.author?`Reply by ${note.author}`:"Reply";
    const detail=note.text.trim();
    const excerpt=detail.length>160?detail.slice(0,160).replace(/[\uD800-\uDBFF]$/,"")+"…":detail||"Empty comment";
    return <li key={note.annotationIndex} aria-current={current?"true":undefined}>
     {current?<span>{label} · Open</span>:<button type="button" className="button" disabled={busy||changed||composing} aria-label={`View ${label[0].toLowerCase()+label.slice(1)}`} onClick={()=>{if(!pending.current&&!changed&&!composing)onSwitchComment?.(note);}}>{label}</button>}
     {!current&&<p>{excerpt}</p>}
    </li>;
   })}</ol>
   {changed&&<button type="button" className="button" disabled={busy} onClick={discardChanges}>Discard changes</button>}
  </section>}
  {hasIconControls&&<div className="native-comment-position">
   <label>Left (pt)<input type="number" step="any" min={0} max={Math.max(0,size.width-bounds.width)} value={left} disabled={busy||!!reason||composing} onChange={event=>setLeft(event.target.value)}/></label>
   <label>Top (pt)<input type="number" step="any" min={0} max={Math.max(0,size.height-bounds.height)} value={top} disabled={busy||!!reason||composing} onChange={event=>setTop(event.target.value)}/></label>
   <label>Comment color<input type="color" value={color} disabled={busy||!!reason||!comment.canChangeColor||composing} onChange={event=>{setColor(event.target.value);setColorEdited(true);}}/></label>
  </div>}
  {reply&&<fieldset className="native-comment-reply" disabled={busy}>
   <legend>Write a reply</legend>
   <label>Reply author (optional)<input value={reply.author??""} onChange={event=>setReply({...reply,author:event.target.value})}/></label>
   <label className="native-comment-text">Reply text<textarea ref={replyInput} rows={4} value={reply.text} onChange={event=>{setReply({...reply,text:event.target.value});setError(null);}}/></label>
   <div className="dialog-actions">
    <button type="button" className="button" onClick={()=>{setReply(null);setError(null);textInput.current?.focus();}}>Discard reply</button>
    <button type="button" className="button primary" disabled={!reply.text.trim()} onClick={postReply}>Post reply</button>
   </div>
  </fieldset>}
  {!validPosition&&<p>Place the entire comment icon inside the page.</p>}
  {hasIconControls&&comment.canChangeColor===false&&<p>This icon has a custom appearance. Its original color is preserved.</p>}
  {changed&&!validText&&<p>Enter reply text.</p>}
  {!validSubject&&<p id={subjectErrorId} role="alert" className="error-note">Use a single-line subject within 4,096 UTF-8 bytes.</p>}
  {reason&&<p>{reason}</p>}{!reason&&comment.deleteReason&&<p>{comment.deleteReason}</p>}
  {error&&<p role="alert" className="error-note">{error}</p>}{busy&&<p role="status">Updating comment…</p>}
  </div>
  <div className="dialog-actions">
   {onDelete&&<button className="button danger" disabled={busy||!!reason||!!comment.deleteReason||composing} onClick={remove}>{markupLabel?`Delete ${markupLabel.toLowerCase()}`:isReply?"Delete reply":"Delete comment"}</button>}
   {onPostReply&&!composing&&<button type="button" className="button" disabled={busy||changed} onClick={()=>{setReply({text:""});setError(null);}}>Reply</button>}
   <button className="button" disabled={busy} onClick={close}>{changed||reply?.text||reply?.author?"Discard draft":"Close"}</button>
   <button className="button primary" disabled={busy||!!reason||!changed||!validText||!validPosition||!validSubject||composing} onClick={apply}>Apply comment</button>
  </div>
 </Modal>;
}
