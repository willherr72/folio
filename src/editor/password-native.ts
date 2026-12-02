import {invoke} from "@tauri-apps/api/core";
import type {DocumentInfo} from "./types";
import {discardOpenedDocument} from "./discard-opened-document";

export interface PasswordChallenge {status:"passwordRequired";challengeId:string;name:string;incorrect:boolean}
type OpenOutcome={status:"opened";document:DocumentInfo}|PasswordChallenge;
export interface OpenPdfOptions {
 signal:AbortSignal;
 requestPassword(challenge:PasswordChallenge):Promise<string|null>;
}

/** A late reply owns a native source even after cancellation: release it explicitly. */
export async function openProtectedPdf({signal,requestPassword}:OpenPdfOptions,begin=()=>invoke<OpenOutcome|null>("begin_open_pdf")):Promise<DocumentInfo|null> {
 if(signal.aborted)return null;
 let token:string|null=null;
 const cancelToken=()=>{if(token)void invoke("cancel_open_pdf",{challengeId:token}).catch(()=>{});};
 signal.addEventListener("abort",cancelToken);
 try {
  let outcome=await begin();
  while(outcome?.status==="passwordRequired") {
   token=outcome.challengeId;
   if(signal.aborted)return null;
   let password=await requestPassword(outcome);
   if(password===null||signal.aborted)return null;
   try {outcome=await invoke<OpenOutcome>("submit_open_password",{challengeId:token,password});}
   finally {password="";}
  }
  token=null;
  if(outcome?.status!=="opened")return null;
  if(signal.aborted){await discardOpenedDocument(outcome.document,sourceId=>invoke<void>("close_document",{sourceId}));return null;}
  return outcome.document;
 } finally {
  signal.removeEventListener("abort",cancelToken);
  if(token)await invoke("cancel_open_pdf",{challengeId:token}).catch(()=>{});
 }
}

const MAX_SELECTED_PDFS=16;
export interface PdfBatchProgress {current:number;total:number}
export interface PdfBatchCallbacks {
 onOpen(document:DocumentInfo):void;
 onError(error:unknown):void;
 onSkip():void;
 onProgress(progress:PdfBatchProgress):void;
}
export type PdfBatchSource="picker"|"startup";
export const startupPdfBatchPending=()=>invoke<boolean>("startup_pdf_batch_pending");

export async function openProtectedPdfBatch(options:OpenPdfOptions,callbacks:PdfBatchCallbacks,source:PdfBatchSource="picker"):Promise<void> {
 const {signal}=options;
 if(signal.aborted)return;
 const selection=await invoke<{batchId:string;count:number}|null>(source==="startup"?"take_startup_pdf_batch":"pick_pdf_batch");
 if(!selection)return;
 const {batchId,count}=selection;
 let releasing:Promise<unknown>|undefined;
 const release=()=>{releasing??=invoke("release_pdf_batch",{batchId}).catch(()=>{});};
 signal.addEventListener("abort",release,{once:true});
 try{
  if(signal.aborted)return;
  if(typeof batchId!=="string"||!batchId||!Number.isInteger(count)||count<1||count>MAX_SELECTED_PDFS)throw new Error("Invalid multiple-PDF selection.");
  for(let index=0;index<count&&!signal.aborted;index++){
   callbacks.onProgress({current:index+1,total:count});
   let document:DocumentInfo|null;
   let skipped=false;
   try{document=await openProtectedPdf({signal,requestPassword:async challenge=>{
    const answer=await options.requestPassword(challenge);
    skipped=answer===null&&!signal.aborted;
    return answer;
   }},()=>invoke<OpenOutcome>("open_pdf_batch_next",{batchId}));}
   catch(error){if(!signal.aborted)callbacks.onError(error);continue;}
   if(!document){if(skipped&&!signal.aborted)callbacks.onSkip();continue;}
   if(signal.aborted){await discardOpenedDocument(document,sourceId=>invoke<void>("close_document",{sourceId}));return;}
   try{callbacks.onOpen(document);}
   catch(error){await discardOpenedDocument(document,sourceId=>invoke<void>("close_document",{sourceId})).catch(()=>{});throw error;}
  }
 }finally{
  signal.removeEventListener("abort",release);release();await releasing;
 }
}
