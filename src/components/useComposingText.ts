import {useRef,useState} from "react";

/** Keep IME input visible without changing the text used by a checked preview. */
export function useComposingText(value:string,onCommit:(value:string)=>void) {
  const active=useRef(false);
  const [draft,setDraft]=useState<string|null>(null);
  type InputEvent={currentTarget:HTMLInputElement|HTMLTextAreaElement};
  const reset=()=>{
    active.current=false;
    setDraft(null);
  };
  const commit=(text:string)=>{
    if(text!==value)onCommit(text);
  };
  const finish=(event:InputEvent)=>{
    if(!active.current)return;
    reset();
    commit(event.currentTarget.value);
  };
  return {
    composing:draft!==null,
    isComposing:()=>active.current,
    reset,
    input:{
      value:draft??value,
      onCompositionStart:(event:InputEvent)=>{
        active.current=true;
        setDraft(event.currentTarget.value);
      },
      onCompositionEnd:finish,
      onBlur:finish,
      onChange:(event:InputEvent)=>{
        const text=event.currentTarget.value;
        if(active.current)setDraft(text);
        else commit(text);
      },
    },
  };
}
