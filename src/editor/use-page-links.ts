import {useEffect,useMemo,useState} from 'react';
import type {FolioAdapter} from './adapter';
import type {PageLink,PagePlan} from './types';
import {snapshotPageLinks} from './page-links';

const EMPTY:readonly PageLink[]=Object.freeze([]);
export function usePageLinks(adapter:FolioAdapter,page:PagePlan,enabled:boolean):{links:readonly PageLink[];loading:boolean;error:boolean}{
 const list=adapter.listPageLinks;
 const request=useMemo(()=>({adapter,list,sourceId:page.sourceId,pageIndex:page.pageIndex,enabled}),[adapter,list,page.sourceId,page.pageIndex,enabled]);
 const [state,setState]=useState<{request:typeof request;links:readonly PageLink[];error:boolean}>();
 useEffect(()=>{
  if(!request.enabled||!request.list)return;
  let active=true;
  const failed=()=>{if(active)setState({request,links:EMPTY,error:true});};
  try{
   const work=request.list.call(request.adapter,request.sourceId,request.pageIndex);
   // Attach ownership copying directly to this provider's promise. Waiting for
   // a sibling request or an extra promise adoption would leave a mutation gap.
   Promise.resolve(work).then(value=>{
    if(!active)return;const owned=snapshotPageLinks(value);setState({request,links:owned.links,error:false});
   }).catch(failed);
  }catch{failed();}
  return()=>{active=false;};
 },[request]);
 const active=enabled&&!!list,ready=active&&state?.request===request;
 return{links:ready?state!.links:EMPTY,loading:active&&!ready,error:!!ready&&state!.error};
}
