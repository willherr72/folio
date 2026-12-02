/** Stage clipboard text without changing the single-line input or PDF. */
import type {StyledEditorRange} from "./styled-paragraph-editor";
import {MAX_PARAGRAPH_TEXT_BYTES,normalizeParagraphLineBreaks} from "./styled-paragraph";

export const MAX_SINGLE_LINE_TEXT_BYTES = 4096;
export const SINGLE_LINE_LENGTH_ERROR = "Use at most 4,096 UTF-8 bytes of replacement text.";
const utf8=new TextEncoder();

export function singleLineTextExceedsLimit(text:string):boolean {
 return text.length>MAX_SINGLE_LINE_TEXT_BYTES||utf8.encode(text).length>MAX_SINGLE_LINE_TEXT_BYTES;
}
export function hasParagraphLineBreak(text:string):boolean {
 return /[\r\n\u2028\u2029]/.test(text);
}

export function isParagraphBreakShortcut(event:KeyboardEvent):boolean {
 return event.key==="Enter"&&event.shiftKey&&!event.altKey&&!event.ctrlKey&&!event.metaKey
  &&!event.isComposing&&event.keyCode!==229;
}

export function singleLinePasteExceedsLimit(
 input:Pick<HTMLInputElement,"value"|"selectionStart"|"selectionEnd">,
 clipboard:string,
):boolean {
 const start=input.selectionStart??0,end=input.selectionEnd??start;
 if(input.value.length-(end-start)+clipboard.length>MAX_SINGLE_LINE_TEXT_BYTES)return true;
 return singleLineTextExceedsLimit(input.value.slice(0,start)+clipboard+input.value.slice(end));
}

export interface ParagraphPaste {
 readonly replacement:string;
 readonly selection:StyledEditorRange;
}
const graphemes=new Intl.Segmenter(undefined,{granularity:"grapheme"});
const controls=/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/;
const fail=(message:string):never=>{throw new Error(message);};

export function prepareParagraphPaste(text:string,selection:Readonly<{start:number;end:number}>,clipboard:string):ParagraphPaste {
 if(typeof text!=="string"||typeof clipboard!=="string"||text.length>MAX_PARAGRAPH_TEXT_BYTES||clipboard.length>2*MAX_PARAGRAPH_TEXT_BYTES)fail("The pasted paragraph is too long. Use less text.");
 if(!selection||!Number.isSafeInteger(selection.start)||!Number.isSafeInteger(selection.end)||selection.start<0||selection.end<selection.start||selection.end>text.length)fail("Select the text to replace before pasting.");
 const boundaries=new Set([0,text.length,...Array.from(graphemes.segment(text),part=>part.index)]);
 if(!boundaries.has(selection.start)||!boundaries.has(selection.end))fail("Select whole characters before pasting.");
 const inserted=normalizeParagraphLineBreaks(clipboard);
 const replacement=text.slice(0,selection.start)+inserted+text.slice(selection.end);
 if(replacement.length>MAX_PARAGRAPH_TEXT_BYTES||utf8.encode(replacement).length>MAX_PARAGRAPH_TEXT_BYTES)fail("The pasted paragraph is too long. Use less text.");
 if(controls.test(replacement))fail("Use plain text without tabs or control characters.");
 for(const character of replacement){const cp=character.codePointAt(0)!;if(cp>=0xd800&&cp<=0xdfff)fail("The pasted text contains an incomplete character.");}
 if(!replacement.trim())fail("Enter replacement text.");
 const insertedEnd=selection.start+inserted.length;
 // A trailing joiner or regional indicator can merge with the existing
 // suffix. Keep a collapsed caret after that whole resulting character.
 const caret=[...Array.from(graphemes.segment(replacement),part=>part.index),replacement.length].find(at=>at>=insertedEnd)!;
 return Object.freeze({replacement,selection:Object.freeze({start:caret,end:caret,direction:"forward" as const})});
}
