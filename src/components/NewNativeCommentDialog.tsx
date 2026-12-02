import {useId,useRef,useState} from "react";
import type {InkPoint,NativeCommentDraft,NativeCommentPositionRange} from "../editor/types";
import {commentSubjectError,validCommentSubject} from "../editor/native-comments";
import {Modal,type ModalFocusOrigin} from "./Modal";
import "./release-dialogs.css";

export function NewNativeCommentDialog({position,positionRange,isCropped,pageNumber,focusOrigin,onPost,onClose}:{
  position:InkPoint;
  positionRange:NativeCommentPositionRange;
  isCropped:boolean;
  pageNumber:number;
  focusOrigin?:ModalFocusOrigin|null;
  onPost(note:NativeCommentDraft,position:InkPoint):Promise<void>;
  onClose():void;
}){
  const [text,setText]=useState("");
  const [author,setAuthor]=useState("");
  const [subject,setSubject]=useState("");
  const subjectErrorId=useId();
  const [x,setX]=useState(String(position.x));
  const [y,setY]=useState(String(position.y));
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState<string|null>(null);
  const pending=useRef(false);
  const textInput=useRef<HTMLTextAreaElement>(null);
  const point={x:Number(x),y:Number(y)};
  const {minX,minY,maxX,maxY}=positionRange;
  const validPosition=!!x.trim()&&!!y.trim()&&point.x>=minX&&point.x<=maxX&&point.y>=minY&&point.y<=maxY;
  const validSubject=validCommentSubject(subject);
  const valid=validSubject&&!!text.trim()&&validPosition;
  const close=()=>{if(!pending.current)onClose();};
  const post=async()=>{
    if(pending.current||!valid)return;
    pending.current=true;setBusy(true);setError(null);
    try {
      const trimmedAuthor=author.trim(),trimmedSubject=subject.trim();
      await onPost({text,...(trimmedAuthor?{author:trimmedAuthor}:{}),...(trimmedSubject?{subject:trimmedSubject}:{})},point);
    } catch(error) {
      setError(error instanceof Error?error.message:String(error));
    } finally {
      pending.current=false;setBusy(false);
    }
  };
  return <Modal className="release-dialog" title="New PDF comment" description={`Page ${pageNumber}.`} onClose={close} initialFocusRef={textInput} fallbackFocus={focusOrigin}>
    <fieldset className="release-form native-comment-reply" disabled={busy}>
      <label>Author (optional)<input value={author} onChange={event=>setAuthor(event.target.value)}/></label>
      <label>Subject (optional)<input value={subject} aria-invalid={!validSubject} aria-describedby={validSubject?undefined:subjectErrorId}
        onChange={event=>{setSubject(event.target.value);setError(null);}}/></label>
      {!validSubject&&<p id={subjectErrorId} role="alert" className="error-note">{commentSubjectError}</p>}
      <label className="native-comment-text">Comment text<textarea ref={textInput} rows={6} value={text} onChange={event=>{setText(event.target.value);setError(null);}}/></label>
      <div className="native-comment-position">
        <label>PDF page X (pt)<input type="number" step="any" min={minX} max={maxX} value={x} onChange={event=>{setX(event.target.value);setError(null);}}/></label>
        <label>PDF page Y (pt)<input type="number" step="any" min={minY} max={maxY} value={y} onChange={event=>{setY(event.target.value);setError(null);}}/></label>
      </div>
      {!validPosition&&<p>Place the entire comment icon inside {isCropped?"the visible crop":"the page"}.</p>}
      {error&&<p role="alert" className="error-note">{error}</p>}
    </fieldset>
    <div className="dialog-actions">
      <button type="button" className="button" disabled={busy} onClick={close}>Cancel</button>
      <button type="button" className="button primary" disabled={busy||!valid} onClick={()=>{void post();}}>Post comment</button>
    </div>
  </Modal>;
}
