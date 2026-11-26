import {useRef,type KeyboardEvent as ReactKeyboardEvent} from "react";

/** Use the same enabled controls for keyboard and pointer requests. */
export function usePreviewCommitShortcuts(applyReady=true){
 const previewButton=useRef<HTMLButtonElement|null>(null),applyButton=useRef<HTMLButtonElement>(null);
 const onKeyDown=(event:ReactKeyboardEvent<HTMLElement>)=>{
  if(event.defaultPrevented||event.nativeEvent.isComposing||event.keyCode===229
   ||event.key!=="Enter"||!event.ctrlKey||event.altKey||event.metaKey)return;
  event.preventDefault();
  event.stopPropagation();
  if(event.repeat)return;
  if(!event.shiftKey)previewButton.current?.click();
  else if(applyReady)applyButton.current?.click();
 };
 return {previewButton,applyButton,onKeyDown};
}
