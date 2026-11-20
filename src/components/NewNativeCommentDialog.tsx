import {useRef,useState} from "react";
import type {InkPoint,NativeCommentReply} from "../editor/types";
import {Modal,type ModalFocusOrigin} from "./Modal";
import "./release-dialogs.css";

export function NewNativeCommentDialog({position,pageNumber,focusOrigin,onPost,onClose}:{
  position:InkPoint;
  pageNumber:number;
  focusOrigin?:ModalFocusOrigin|null;
  onPost(note:NativeCommentReply,position:InkPoint):Promise<void>;
  onClose():void;
}){
  const [text,setText]=useState("");
  const [author,setAuthor]=useState("");
  const [x,setX]=useState(String(position.x));
  const [y,setY]=useState(String(position.y));
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState<string|null>(null);
  const pending=useRef(false);
  const textInput=useRef<HTMLTextAreaElement>(null);
  const point={x:Number(x),y:Number(y)};
  const valid=!!text.trim()&&!!x.trim()&&!!y.trim()&&Number.isFinite(point.x)&&Number.isFinite(point.y)&&point.x>=0&&point.y>=0;
  const close=()=>{if(!pending.current)onClose();};
  const post=async()=>{
    if(pending.current||!valid)return;
    pending.current=true;setBusy(true);setError(null);
    try {
      await onPost({text,...(author.trim()?{author:author.trim()}:{})},point);
    } catch(error) {
      setError(error instanceof Error?error.message:String(error));
    } finally {
      pending.current=false;setBusy(false);
    }
  };
  return <Modal className="release-dialog" title="New PDF comment" description={`Page ${pageNumber}.`} onClose={close} initialFocusRef={textInput} fallbackFocus={focusOrigin}>
    <fieldset className="release-form native-comment-reply" disabled={busy}>
      <label>Author (optional)<input value={author} onChange={event=>setAuthor(event.target.value)}/></label>
      <label className="native-comment-text">Comment text<textarea ref={textInput} rows={6} value={text} onChange={event=>{setText(event.target.value);setError(null);}}/></label>
      <div className="native-comment-position">
        <label>PDF page X (pt)<input type="number" step="any" min={0} value={x} onChange={event=>{setX(event.target.value);setError(null);}}/></label>
        <label>PDF page Y (pt)<input type="number" step="any" min={0} value={y} onChange={event=>{setY(event.target.value);setError(null);}}/></label>
      </div>
      {error&&<p role="alert" className="error-note">{error}</p>}
    </fieldset>
    <div className="dialog-actions">
      <button type="button" className="button" disabled={busy} onClick={close}>Cancel</button>
      <button type="button" className="button primary" disabled={busy||!valid} onClick={()=>{void post();}}>Post comment</button>
    </div>
  </Modal>;
}
