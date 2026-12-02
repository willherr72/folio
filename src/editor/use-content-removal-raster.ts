import {useEffect,useMemo,useState} from 'react';
import type {TextRemovalWorkflow} from './text-removal-workflow';
import type {RemovalPreview,TextRemovalSource} from './text-removal';
import type {ValidatedContentRaster} from './content-removal-raster';
interface State {request:object;source?:string;candidate?:string;disclosure?:string;raster?:ValidatedContentRaster;error?:string}
/** URLs belong to exactly one request effect, including late or partially created results. */
export function useContentRemovalRaster(workflow:TextRemovalWorkflow|null,source:TextRemovalSource|null,preview:RemovalPreview|null,page:number,revision:number){
 const request=useMemo(()=>workflow&&source?{workflow,preview,page}:null,[workflow,source,preview,page,revision]);
 const [state,setState]=useState<State>();
 useEffect(()=>{
  if(!request)return;
  let alive=true;const urls:string[]=[];
  const release=()=>{for(const url of urls.splice(0))URL.revokeObjectURL(url);};
  void request.workflow.raster(request.preview,request.page).then(raster=>{
   if(!alive)return;
   const make=(bytes:Uint8Array<ArrayBuffer>|null)=>{if(!bytes)return undefined;const url=URL.createObjectURL(new Blob([bytes],{type:'image/png'}));urls.push(url);return url;};
   const sourceUrl=make(raster.sourcePng),candidate=make(raster.candidatePng),disclosure=make(raster.disclosurePng);
   setState({request,source:sourceUrl,candidate,disclosure,raster});
  }).catch(error=>{release();if(alive)setState({request,error:(error instanceof Error?error.message:String(error))||'The removal comparison could not be rendered.'});});
  return()=>{alive=false;release();};
 },[request]);
 const current=state?.request===request?state:undefined;
 return {source:current?.source,candidate:current?.candidate,disclosure:current?.disclosure,raster:current?.raster,error:current?.error,loading:!!request&&!current};
}
