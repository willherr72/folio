import {canonicalSearchSpelling} from "./search-matching";
import {normalizeParagraphLineBreaks} from "./styled-paragraph";

export interface ParagraphMatch {readonly start:number;readonly end:number}
export interface ParagraphFindOptions {readonly matchCase:boolean;readonly wholeWords:boolean}
const graphemes=new Intl.Segmenter(undefined,{granularity:"grapheme"});
const words=new Intl.Segmenter(undefined,{granularity:"word"});
const encoder=new TextEncoder();
/** Literal draft text only; no regex/replacement expansion or HTML. */
export function paragraphFindText(text:string):string {
 if(typeof text!=="string"||text.length>8192)throw new Error("Use at most 4096 UTF-8 bytes of text.");
 text=normalizeParagraphLineBreaks(text);
 if(encoder.encode(text).length>4096)throw new Error("Use at most 4096 UTF-8 bytes of text.");
 if(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/.test(text))throw new Error("Use plain text and line breaks.");
 for(const c of text){const cp=c.codePointAt(0)!;if(cp>=0xd800&&cp<=0xdfff)throw new Error("Use well-formed Unicode text.");}
 return text;
}
export function findParagraphMatches(text:string,query:string,options:ParagraphFindOptions,from=0):readonly ParagraphMatch[]{
 query=paragraphFindText(query);if(!query)return Object.freeze([]);
 if(text.length>4096||encoder.encode(text).length>4096)throw new Error("Use a bounded paragraph draft.");
 // Normalize only for comparison. Both match endpoints must map to edges in
 // the unchanged draft so replacement uses complete graphemes and original styles.
 const pieces:string[]=[],edges=new Map<number,number>();
 let length=0,offset:number|undefined;
 for(const {segment,index} of graphemes.segment(text)){
  edges.set(length,index);
  if(index===from)offset=length;
  const piece=canonicalSearchSpelling(segment,options.matchCase);
  pieces.push(piece);length+=piece.length;
 }
 edges.set(length,text.length);
 if(from===text.length)offset=length;
 if(offset===undefined)throw new Error("Start searching at a paragraph character boundary.");
 const segments=options.wholeWords?Array.from(words.segment(text)):[];
 const starts=new Set(segments.filter(part=>part.isWordLike).map(part=>part.index));
 const ends=new Set(segments.filter(part=>part.isWordLike).map(part=>part.index+part.segment.length));
 const comparison=pieces.join(""),needle=canonicalSearchSpelling(query,options.matchCase);
 const matches:ParagraphMatch[]=[];
 while(offset<comparison.length){
  const found=comparison.indexOf(needle,offset);
  if(found<0)break;
  const normalizedEnd=found+needle.length;
  const start=edges.get(found),end=edges.get(normalizedEnd);
  if(start!==undefined&&end!==undefined&&(!options.wholeWords||(starts.has(start)&&ends.has(end)))){
   matches.push(Object.freeze({start,end}));offset=normalizedEnd;
  }else{
   // A rejected candidate can overlap a later valid match.
   offset=found+(comparison.codePointAt(found)!>0xffff?2:1);
  }
 }
 return Object.freeze(matches);
}
export function nextParagraphMatch(matches:readonly ParagraphMatch[],selection:ParagraphMatch,direction:1|-1):ParagraphMatch|null{
 if(!matches.length)return null;
 const selected=matches.findIndex(match=>match.start===selection.start&&match.end===selection.end);
 if(selected>=0)return matches[(selected+direction+matches.length)%matches.length];
 return direction===1?matches.find(match=>match.start>=selection.end)??matches[0]:[...matches].reverse().find(match=>match.end<=selection.start)??matches.at(-1)!;
}
