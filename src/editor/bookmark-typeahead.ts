import {foldSearchScalar} from "./search-matching";

/** Retain input scalars so NFC can compose across successive key events. */
export interface BookmarkTypeaheadState {prefix:string;at:number}
export const BOOKMARK_TYPEAHEAD_MS=800;

export function bookmarkTypeaheadActive(state:BookmarkTypeaheadState|null,now:number):state is BookmarkTypeaheadState {
 return state!==null&&now>=state.at&&now-state.at<BOOKMARK_TYPEAHEAD_MS;
}
const folded=(value:string)=>[...value.normalize("NFC")].map(foldSearchScalar).join("");

/** Searches only the caller's visible rows. Never activates a bookmark. */
export function nextBookmarkMatch(titles:readonly string[],currentIndex:number,key:string,now:number,previous:BookmarkTypeaheadState|null):{index:number|null;state:BookmarkTypeaheadState} {
 const active=bookmarkTypeaheadActive(previous,now);
 const cycle=active&&folded(previous.prefix)===folded(key);
 const prefix=active&&!cycle?previous.prefix+key:key;
 if([...prefix].length>128)return {index:null,state:{prefix:previous?.prefix??"",at:now}};
 const state={prefix,at:now},needle=folded(prefix),start=active&&!cycle?currentIndex:currentIndex+1;
 for(let offset=0;offset<titles.length;offset++){
  const index=((start+offset)%titles.length+titles.length)%titles.length;
  if(folded(titles[index]||"Untitled bookmark").startsWith(needle))return {index,state};
 }
 return {index:null,state};
}
