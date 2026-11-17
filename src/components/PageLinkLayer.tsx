import type {PageLink,PagePlan} from '../editor/types';
import {primaryLinkActivation,visibleLinkRegions,type LinkOwner} from '../editor/page-links';
import './page-links.css';

interface Props {
 page:PagePlan;links:readonly PageLink[];
 destinationPageNumber(link:PageLink):number|null;
 onFollow(owner:LinkOwner,link:PageLink):void;
}
export function PageLinkLayer({page,links,destinationPageNumber,onFollow}:Props){
 return <>{links.map(link=>{
  const regions=visibleLinkRegions(link,page);if(!regions.length)return null;
  const number=destinationPageNumber(link),available=number!==null&&Number.isInteger(number)&&number>0&&number<=10_000;
  const label=available?`Go to page ${number}`:'Destination unavailable';
  return <g key={`${page.sourceId}:${page.pageIndex}:${link.annotationIndex}`} className="page-link" data-reader-link="true" role="link" aria-label={label} aria-disabled={available?undefined:true} tabIndex={available?0:-1} style={{pointerEvents:'none'}}
   onKeyDown={event=>{
    if(event.key!=='Enter'||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
    event.preventDefault();event.stopPropagation();if(available)onFollow(page,link);
   }}
   onClick={event=>{
    // Screen-reader/programmatic activation has no pointer gesture. Real pointer
    // hits are handled by the reader underneath these transparent focus regions.
    if(event.detail!==0||!primaryLinkActivation(event,true))return;
    event.preventDefault();event.stopPropagation();if(available)onFollow(page,link);
   }}>
   {regions.map((points,i)=><polygon key={i} className="page-link-region" points={points.map(p=>`${p.x},${p.y}`).join(' ')} fill="transparent" stroke="none" vectorEffect="non-scaling-stroke"/>)}
  </g>;
 })}</>;
}
