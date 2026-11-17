import {expect,it} from "vitest";
import {nextBookmarkMatch} from "../src/editor/bookmark-typeahead";

it("starts after the focused row, wraps, and repeats a letter to cycle",()=>{
 const titles=["Alpha","Beta","Bravo","Blue"];
 const first=nextBookmarkMatch(titles,0,"B",0,null);expect(first.index).toBe(1);
 const second=nextBookmarkMatch(titles,1,"b",100,first.state);expect(second.index).toBe(2);
 const third=nextBookmarkMatch(titles,2,"b",200,second.state);expect(third.index).toBe(3);
 expect(nextBookmarkMatch(titles,3,"b",300,third.state).index).toBe(1);
 expect(nextBookmarkMatch(titles,0,"a",400,null).index).toBe(0);
});
it("extends rapid prefixes on the current match and retains unmatched prefixes",()=>{
 const titles=["Alpha","Beta","Bravo"];
 const first=nextBookmarkMatch(titles,0,"b",0,null);
 const second=nextBookmarkMatch(titles,1,"r",100,first.state);expect(second.index).toBe(2);
 const third=nextBookmarkMatch(titles,2,"a",200,second.state);expect(third.index).toBe(2);
 const missing=nextBookmarkMatch(titles,2,"x",300,third.state);expect(missing.index).toBeNull();
 expect(missing.state.prefix).toBe("brax");
});
it("expires at 800ms, and a clock reversal starts a new prefix",()=>{
 const titles=["Alpha","Beta","River"],state=nextBookmarkMatch(titles,0,"b",1000,null).state;
 expect(nextBookmarkMatch(titles,1,"r",1799,state).index).toBeNull();
 expect(nextBookmarkMatch(titles,1,"r",1800,state).index).toBe(2);
 expect(nextBookmarkMatch(titles,1,"r",999,state).index).toBe(2);
});
it("matches NFC titles, case, supplementary scalars and the displayed untitled fallback",()=>{
 const titles=["Alpha","E\u0301clair","🐧 Notes",""];
 expect(nextBookmarkMatch(titles,0,"É",1,null).index).toBe(1);
 expect(nextBookmarkMatch(titles,0,"🐧",1,null).index).toBe(2);
 expect(nextBookmarkMatch(titles,0,"u",1,null).index).toBe(3);
});
it("supports spaces inside an active prefix and bounds retained scalars",()=>{
 const titles=["Alpha","Chapter 1","Chapter 2"];
 let state=null as ReturnType<typeof nextBookmarkMatch>["state"]|null,index=0;
 for(const key of "Chapter 2"){
  const next=nextBookmarkMatch(titles,index,key,10,state);state=next.state;if(next.index!==null)index=next.index;
 }
 expect(index).toBe(2);
 const bounded=nextBookmarkMatch(["a".repeat(200)],0,"b",10,{prefix:"a".repeat(128),at:9});
 expect([...bounded.state.prefix]).toHaveLength(128);expect(bounded.index).toBeNull();
 expect(nextBookmarkMatch([],0,"a",0,null).index).toBeNull();
});
it("finds the final supported row without changing the supplied title list",()=>{
 const titles=Array.from({length:4000},(_,i)=>i===3999?"Zebra":"Chapter "+i),before=[...titles];
 expect(nextBookmarkMatch(titles,0,"z",1,null).index).toBe(3999);expect(titles).toEqual(before);
});
it("normalizes the complete input sequence and folds sigma consistently at every prefix",()=>{
 const titles=["Alpha","Echo","Éclair","ΟΔΟΣ","ΟΣ","ΟΣΑ"];
 const e=nextBookmarkMatch(titles,0,"e",1,null);expect(e.index).toBe(1);
 expect(nextBookmarkMatch(titles,1,"\u0301",2,e.state).index).toBe(2);
 const omicron=nextBookmarkMatch(titles,0,"Ο",1,null);expect(omicron.index).toBe(3);
 const sigma=nextBookmarkMatch(titles,3,"Σ",2,omicron.state);expect(sigma.index).toBe(4);
 expect(nextBookmarkMatch(titles,4,"Α",3,sigma.state).index).toBe(5);
 const repeated=nextBookmarkMatch(titles,3,"ο",2,omicron.state);expect(repeated.index).toBe(4);
 const boundary=nextBookmarkMatch(["é".repeat(80)],0,"\u0301",10,{prefix:"e\u0301".repeat(63)+"e",at:9});
 expect([...boundary.state.prefix]).toHaveLength(128);expect(boundary.index).toBe(0);
});
