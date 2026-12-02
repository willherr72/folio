import {Channel,invoke} from '@tauri-apps/api/core';
import type {AnnotationRect,PagePlan,PageSearchOptions} from './types';
import type {WorkspaceReplacementResult} from './workspace-replacement';

export interface WorkspaceReplacementIntent {query:string;replacement:string;options:PageSearchOptions;preserveCase?:boolean;selected?:Array<{pageId:string;matchIndex:number}>|null;scopePageId?:string;scopePageIds?:string[]}
export interface ReplacementResultView {filter:'all'|'checked'|'blocked';pageId?:string}
export interface ReplacementPageRefusal {pageId:string;message:string;matchIndices?:number[]}
export interface RetainedReplacementMatches {pageId:string;keys:string[]}
export type WorkspaceReplacementDraft=WorkspaceReplacementIntent&{pageRange?:string;resultView?:ReplacementResultView;pageRefusal?:ReplacementPageRefusal;retainedMatches?:RetainedReplacementMatches};
export interface ReplacementParagraphSpan {objectIndex:number;start:number;end:number}
export interface ReplacementMatchIdentity {key:string;objectIndex?:number;objectIndices?:number[]}
export interface WorkspaceReplacementMatch {matchIndex:number;overlayId:string|null;rects:AnnotationRect[];selected:boolean;blocker:string|null;unchanged?:true;blockerCode?:'missingFontCharacter';paragraphSpans?:ReplacementParagraphSpan[];matchIdentity?:ReplacementMatchIdentity;snippet?:{before:string;matched:string;after:string}}
export interface WorkspaceReplacementPlan {
 planId:string;query:string;replacement:string;options:PageSearchOptions;preserveCase?:boolean;
 pages:Array<{pageId:string;matches:WorkspaceReplacementMatch[]}>;
 selectedCount:number;blockedCount:number;affectedPageIds:string[];batchBlocker:string|null;canApply:boolean;
}
export interface NativeWorkspaceReplacementPreview {previewId:string;result:WorkspaceReplacementResult;affectedPageIds:string[];expiresInSeconds:number}
export interface WorkspaceReplacementProgress {completed:number;total:number}
export interface WorkspaceReplacementAdapter {
 beginWorkspaceReplacement(pages:PagePlan[]):Promise<string>;
 planWorkspaceReplacement(sessionId:string,intent:WorkspaceReplacementIntent,onProgress?:(value:WorkspaceReplacementProgress)=>void):Promise<WorkspaceReplacementPlan>;
 previewWorkspaceReplacement(sessionId:string,planId:string,onProgress?:(value:WorkspaceReplacementProgress)=>void):Promise<NativeWorkspaceReplacementPreview>;
 applyWorkspaceReplacement(sessionId:string,previewId:string):Promise<WorkspaceReplacementResult>;
 discardWorkspaceReplacementPreview?(sessionId:string,previewId:string):Promise<void>;
 cancelWorkspaceReplacement(sessionId:string):Promise<void>;
 releaseWorkspaceReplacement(sessionId:string):Promise<void>;
}
export const nativeWorkspaceReplacementAdapter:WorkspaceReplacementAdapter={
 beginWorkspaceReplacement:pages=>invoke('begin_workspace_replacement',{pages}),
 planWorkspaceReplacement:(sessionId,intent,onProgress)=>invoke('plan_workspace_replacement',{sessionId,intent,progress:new Channel<WorkspaceReplacementProgress>(onProgress)}),
 previewWorkspaceReplacement:(sessionId,planId,onProgress)=>invoke('preview_workspace_replacement',{sessionId,planId,progress:new Channel<WorkspaceReplacementProgress>(onProgress)}),
 applyWorkspaceReplacement:(sessionId,previewId)=>invoke('apply_workspace_replacement',{sessionId,previewId}),
 discardWorkspaceReplacementPreview:(sessionId,previewId)=>invoke('discard_workspace_replacement_preview',{sessionId,previewId}),
 cancelWorkspaceReplacement:sessionId=>invoke('cancel_workspace_replacement',{sessionId}),
 releaseWorkspaceReplacement:sessionId=>invoke('release_workspace_replacement',{sessionId}),
};
