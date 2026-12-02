import unicode from "../shared/search-unicode.json";
import type {PageSearchOptions} from "./types";

export const DEFAULT_SEARCH_OPTIONS:Readonly<PageSearchOptions>=Object.freeze({matchCase:false,wholeWords:false});
const folds=new Map(unicode.folds as [number,string][]);
const decompositions=new Map(unicode.decompositions as [number,string][]);
const combiningClasses=new Map(unicode.combiningClasses as [number,number][]);
// U+FB00–U+FB06 are typographic Latin ligatures. Leave other compatibility
// characters literal and keep the long s in the case-sensitive spelling.
const latinLigatures=["ff","fi","fl","ffi","ffl","ſt","st"] as const;
const pairKey=(left:number,right:number)=>left*0x110000+right;
const starterPairs=new Set(unicode.starterPairs.map(([left,right])=>pairKey(left,right)));
/** A single Unicode scalar's default case fold, without whitespace/query rules. */
export function foldSearchScalar(scalar:string):string {return folds.get(scalar.codePointAt(0)!)??scalar;}
const encoder=new TextEncoder();
const whitespace=/^[\u0009-\u000d\u0020\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]$/u;

function wordCode(cp:number|undefined):boolean {
 if(cp===undefined)return false;
 let low=0,high=unicode.wordRanges.length;
 while(low<high){const mid=(low+high)>>>1;const [start,end]=unicode.wordRanges[mid];if(cp<start)high=mid;else if(cp>end)low=mid+1;else return true;}
 return false;
}
function previous(value:string,offset:number):number {
 if(offset<=0)return -1;
 const last=value.charCodeAt(offset-1);
 return last>=0xdc00&&last<=0xdfff&&offset>1&&value.charCodeAt(offset-2)>=0xd800&&value.charCodeAt(offset-2)<=0xdbff?offset-2:offset-1;
}
function wordAt(value:string,offset:number):boolean {
 if(offset<0||offset>=value.length)return false;
 const cp=value.codePointAt(offset)!;
 if(wordCode(cp))return true;
 return (cp===0x27||cp===0x2019)&&wordCode(value.codePointAt(previous(value,offset)))&&wordCode(value.codePointAt(offset+1));
}
/** Whole-word boundaries in the canonical spelling used for matching. */
export function isWholeSearchMatch(value:string,start:number,end:number):boolean {
 return wordAt(value,start)&&wordAt(value,previous(value,end))&&!wordAt(value,previous(value,start))&&!wordAt(value,end);
}
function decompose(scalar:string):string {
 const cp=scalar.codePointAt(0)!;
 if(cp<128)return scalar;
 if(cp>=0xfb00&&cp<=0xfb06)return latinLigatures[cp-0xfb00];
 const syllable=cp-0xac00;
 if(syllable<0||syllable>=11172)return decompositions.get(cp)??scalar;
 const leading=0x1100+Math.floor(syllable/588);
 const vowel=0x1161+Math.floor(syllable%588/28);
 const trailing=syllable%28;
 return trailing?String.fromCodePoint(leading,vowel,0x11a7+trailing):String.fromCodePoint(leading,vowel);
}
function combinesAcross(left:number,right:number):boolean {
 if(right<128)return false;
 return combiningClasses.has(right)||starterPairs.has(pairKey(left,right))||
  (left>=0x1100&&left<=0x1112&&right>=0x1161&&right<=0x1175)||
  (left>=0x1161&&left<=0x1175&&right>=0x11a8&&right<=0x11c2);
}
function canonicalOrder(value:string):string {
 const ordered:string[]=[],marks:{scalar:string;class:number}[]=[];
 const flush=()=>{
  marks.sort((a,b)=>a.class-b.class);
  for(const {scalar} of marks)ordered.push(scalar);
  marks.length=0;
 };
 for(const scalar of value){
  const c=combiningClasses.get(scalar.codePointAt(0)!);
  if(c)marks.push({scalar,class:c});
  else{if(marks.length)flush();ordered.push(scalar);}
 }
 if(marks.length)flush();
 return ordered.join("");
}
function matchSpelling(decomposed:string,matchCase:boolean):string {
 if(decomposed.length===1&&decomposed.charCodeAt(0)<128)return matchCase?decomposed:foldSearchScalar(decomposed);
 const ordered=canonicalOrder(decomposed);
 if(matchCase)return ordered;
 const folded:string[]=[];
 for(const scalar of ordered)for(const part of foldSearchScalar(scalar))folded.push(decompose(part));
 return canonicalOrder(folded.join(""));
}
/** Canonical spelling for literal text. No search whitespace or word rules. */
export function canonicalSearchSpelling(value:string,matchCase:boolean):string {
 if(value.length===1&&value.charCodeAt(0)<128)return matchSpelling(value,matchCase);
 return matchSpelling(Array.from(value,decompose).join(""),matchCase);
}
function normalize(parts:Iterable<string>,matchCase:boolean,findMarks=false){
 const pieces:string[]=[],glyphs:number[]=[],edges=new Set([0]);let length=0,glyph=0,space=false;
 let segment="",first=0,last=0,previousScalar=0;
 const append=(piece:string,start:number,end:number)=>{
  edges.add(length);pieces.push(piece);
  for(let i=0;i<piece.length;i++)glyphs.push(start);
  // Decomposition and case folding preserve at least one scalar per input scalar.
  glyphs[glyphs.length-1]=end;
  length+=piece.length;edges.add(length);
 };
 const flush=()=>{
  if(!segment)return;
  append(matchSpelling(segment,matchCase),first,last);
  segment="";space=false;
 };
 for(const part of parts){
  for(const scalar of part){
   if(whitespace.test(scalar)){
    flush();
    if(length&&!space){append(" ",glyph,glyph);space=true;}
    continue;
   }
   const piece=decompose(scalar);
   if(segment&&(findMarks||!combinesAcross(previousScalar,piece.codePointAt(0)!)))flush();
   if(!segment)first=glyph;
   segment+=piece;last=glyph;
   previousScalar=piece.codePointAt(previous(piece,piece.length))!;
  }
  glyph++;
 }
 flush();
 if(space){pieces.pop();glyphs.pop();edges.delete(length);}
 return {value:pieces.join(""),glyphs,edges};
}

// Single ASCII code units each contribute one searchable code unit after
// case folding. Collapsed whitespace still needs an original-glyph mapping.
function normalizeAscii(parts:readonly string[],matchCase:boolean){
 const glyphs=new Uint32Array(parts.length);
 let value="",length=0,space=false;
 for(let index=0;index<parts.length;index++){
  const scalar=parts[index],code=scalar.charCodeAt(0);
  if(code===32||(code>=9&&code<=13)){
   if(!length||space)continue;
   value+=" ";
   space=true;
  }else{
   value+=!matchCase&&code>=65&&code<=90?String.fromCharCode(code+32):scalar;
   space=false;
  }
  glyphs[length++]=index;
 }
 return {value:space?value.slice(0,-1):value,glyphs,edges:undefined};
}

export const MAX_SEARCH_QUERY_BYTES = 1024;

export function normalizeSearchQuery(query:string,options:PageSearchOptions=DEFAULT_SEARCH_OPTIONS):string {
 if(query.length>MAX_SEARCH_QUERY_BYTES||encoder.encode(query).length>MAX_SEARCH_QUERY_BYTES)throw new Error("Search text is too long. Use at most 1,024 UTF-8 bytes.");
 for(const scalar of query){const cp=scalar.codePointAt(0)!;if(cp>=0xd800&&cp<=0xdfff)throw new Error("Use well-formed Unicode search text.");}
 return normalize([query],options.matchCase).value;
}

/** Original glyph indices; offset is only a normalized UTF16 navigation identity. */
export function* searchCharacterRanges(parts:Iterable<string>,query:string,options:PageSearchOptions=DEFAULT_SEARCH_OPTIONS):Generator<{start:number;end:number;offset:number}> {
 const needle=normalizeSearchQuery(query,options);if(!needle)return;
 // Read-only Find can still locate directly encoded combining marks. It must
 // not expose a mark that exists only inside a decomposed source scalar.
 const findMarks=Array.from(needle).every(scalar=>combiningClasses.has(scalar.codePointAt(0)!));
 const ascii=Array.isArray(parts)&&parts.every(part=>part.length===1&&part.charCodeAt(0)<128);
 const text=ascii?normalizeAscii(parts,options.matchCase):normalize(parts,options.matchCase,findMarks);
 let from=0;
 while(from<text.value.length){
  const offset=text.value.indexOf(needle,from);if(offset<0)return;
  const end=offset+needle.length;
  const accepted=(!text.edges||(text.edges.has(offset)&&text.edges.has(end)))&&(!options.wholeWords||isWholeSearchMatch(text.value,offset,end));
  if(accepted){yield {start:text.glyphs[offset],end:text.glyphs[end-1]+1,offset};from=end;}
  else from=offset+(text.value.codePointAt(offset)!>0xffff?2:1);
 }
}
