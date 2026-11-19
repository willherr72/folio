import type {PagePlan} from "./types";

export const PAGE_RANGE_EXAMPLE = "1, 3–5, 8–";

/** Format ascending, unique page numbers into the same syntax the picker accepts. */
export function formatPageRanges(numbers:readonly number[]):string{
 const ranges:string[]=[];
 for(let start=0;start<numbers.length;){
  let end=start;
  while(end+1<numbers.length&&numbers[end+1]===numbers[end]+1)end++;
  ranges.push(start===end?String(numbers[start]):`${numbers[start]}–${numbers[end]}`);
  start=end+1;
 }
 return ranges.join(", ");
}

export function selectPages(
 pages: PagePlan[],
 mode: "all"|"current"|"range",
 currentPageId: string|null,
 range: string,
 {openEnds=true}: {openEnds?:boolean} = {},
): PagePlan[] {
 if(!pages.length) throw new Error("There are no pages to select.");
 if(mode==="all")return pages;
 if(mode==="current"){const page=pages.find(page=>page.id===currentPageId);if(!page)throw new Error("Select a current page.");return [page];}
 const ranges: [start:number, end:number][]=[];
 for(const part of range.split(",")){
  const match=/^(?:(\d+)|(\d*)\s*[-–]\s*(\d*))$/.exec(part.trim());
  const [,single,first,last]=match??[];
  if(!single&&(!(first||last)||(!openEnds&&(!first||!last)))){
   const example=openEnds?`${PAGE_RANGE_EXAMPLE} or –4`:"1, 3–5";
   throw new Error(`Enter page numbers or ranges, for example ${example}.`);
  }
  const start=Number(single||first||1),end=Number(single||last||pages.length);
  if(start<1||end<start||end>pages.length)throw new Error("Page ranges must be between 1 and "+pages.length+".");
  ranges.push([start-1,end]);
 }
 // Sort once and visit each selected page at most once, even for overlapping ranges.
 ranges.sort(([a],[b])=>a-b);
 const selected:PagePlan[]=[];
 let coveredUntil=0;
 for(const [start,end] of ranges){
  for(let index=Math.max(start,coveredUntil);index<end;index++)selected.push(pages[index]);
  coveredUntil=Math.max(coveredUntil,end);
 }
 return selected;
}
