import {useEffect,useId,useMemo,useRef,useState} from 'react';
import type {FolioAdapter} from './adapter';
import type {DocumentInfo} from './types';
const release=(url?:string)=>{if(url?.startsWith('blob:'))URL.revokeObjectURL(url);};
/** Render immutable source bytes, with no second composition of baked edits. */
export function useSourceRaster(adapter:FolioAdapter,info:DocumentInfo|null,pageIndex:number,revision:number,width=900){
 const sourceId=info?.id;
 const request=useMemo(()=>sourceId?{adapter,sourceId,pageIndex,width}:null,[adapter,sourceId,pageIndex,width,revision]);
 const id=useId(),sequence=useRef(0);
 const [state,setState]=useState<{request:NonNullable<typeof request>;key:string;url?:string;error?:string}>();
 useEffect(()=>{
  if(!request)return;
  let alive=true,url:string|undefined;
  const key=`${id}:${++sequence.current}`;
  void Promise.resolve().then(()=>request.adapter.renderPage(request.sourceId,request.pageIndex,request.width)).then(value=>{
   if(!alive){release(value);return;}
   if(typeof value!=='string'||!value)throw new Error('The PDF page could not be rendered.');
   url=value;setState({request,key,url});
  }).catch(error=>{if(alive)setState({request,key,error:(error instanceof Error?error.message:String(error))||'The PDF page could not be rendered.'});});
  return()=>{alive=false;release(url);};
 },[id,request]);
 const current=state?.request===request?state:undefined;
 return {key:current?.key,url:current?.url,error:current?.error,loading:!!request&&!current};
}
