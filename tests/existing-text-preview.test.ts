import {expect,it,vi} from 'vitest';
import {createDemoAdapter} from '../src/editor/adapter';
import type {EditorDocument,PagePlan,EditableTextRun} from '../src/editor/types';
import {prepareExistingTextEdit,prepareGroupedTextEdit,renderExistingTextCandidate} from '../src/editor/existing-text-preview';
const size={width:300,height:400};
const page:PagePlan={id:'selected',sourceId:'source',pageIndex:0,...size,rotation:90,crop:{x:10,y:10,width:280,height:380},overlays:[{type:'comment',id:'note',x:20,y:30,text:'Keep note',color:'#ffff00'}]};
const document:EditorDocument={name:'Source.pdf',pages:[{...page,id:'first'},page,{...page,id:'other',pageIndex:1}],selectedPageId:page.id,selectedOverlayId:null};
const run:EditableTextRun={objectIndex:2,text:'Native identity ',sourceText:'Native identity',fontName:'Helvetica',fontSize:12,bounds:{x:30,y:40,width:100,height:12},supported:true,canSubstitute:true};
const fresh=()=>({document:{id:'fresh',name:'Candidate.pdf',pages:[{...size},{...size},{...size}]},pageIndices:[0,2,1]});
const adapter=()=>({...createDemoAdapter(),listOccurrenceTextRuns:vi.fn(),replaceTextOccurrence:vi.fn().mockResolvedValue(fresh()),listOccurrenceFormTextRuns:vi.fn(),replaceFormTextOccurrence:vi.fn().mockResolvedValue(fresh()),replaceText:vi.fn(),replaceFormText:vi.fn(),closeDocument:vi.fn().mockResolvedValue(undefined),renderPagePlan:vi.fn().mockResolvedValue('data:image/png;base64,AA')});
it('prepares the exact root occurrence and retains crop, rotation and overlays without committing',async()=>{
 const a=adapter(),candidate=await prepareExistingTextEdit(a,document,page,run,'New this',undefined,()=>false);
 expect(a.replaceTextOccurrence).toHaveBeenCalledWith('source',[0,0,1],1,2,'Native identity ','New this',undefined,page.crop);expect(a.replaceText).not.toHaveBeenCalled();
 expect(candidate.previewPage).toEqual({...page,sourceId:'fresh',pageIndex:2,contentSourceId:undefined,protection:undefined});expect(document.pages[1]).toBe(page);
 await renderExistingTextCandidate(a,candidate,900);expect(a.renderPagePlan).toHaveBeenCalledWith(candidate.previewPage,900);
 await candidate.release();await candidate.release();expect(a.closeDocument).toHaveBeenCalledOnce();expect(a.closeDocument).toHaveBeenCalledWith('fresh');
});
it('uses the complete shared-form occurrence API with a copied path and explicit font',async()=>{
 const a=adapter(),path=[1,0,3],candidate=await prepareExistingTextEdit(a,document,page,{...run,objectPath:path},'New this','font-id',()=>false);
 expect(a.replaceFormTextOccurrence).toHaveBeenCalledWith('source',[0,0,1],1,path,'Native identity ','New this','font-id',page.crop);expect(a.replaceFormTextOccurrence.mock.calls[0][3]).not.toBe(path);expect(a.replaceFormText).not.toHaveBeenCalled();await candidate.release();
});
it('passes the workspace crop through grouped replacement',async()=>{
 const a={...adapter(),inspectOccurrenceTextGroup:vi.fn(),replaceTextGroupOccurrence:vi.fn().mockResolvedValue(fresh())};
 const group={objectIndices:[2,3],text:'Native identity',fontName:'Helvetica',fontSize:12};
 const candidate=await prepareGroupedTextEdit(a,document,page,group,'New this',()=>false);
 expect(a.replaceTextGroupOccurrence).toHaveBeenCalledWith('source',[0,0,1],1,group.objectIndices,group.text,'New this',page.crop);
 await candidate.release();
});
it('owns candidate metadata immediately and adopts it exactly once without closing its source',async()=>{
 const a=adapter(),raw=fresh();a.replaceTextOccurrence.mockResolvedValue(raw);
 const candidate=await prepareExistingTextEdit(a,document,page,run,'New',undefined,()=>false);raw.document.pages[2].width=900;raw.pageIndices[1]=0;
 expect(candidate.document.pages[2].width).toBe(300);expect(candidate.replacement!.pageIndices).toEqual([0,2,1]);expect(Object.isFrozen(candidate.document.pages[2])).toBe(true);
 candidate.adopt();await candidate.release();expect(a.closeDocument).not.toHaveBeenCalled();expect(()=>candidate.adopt()).toThrow();
});
it('never adopts or closes a borrowed source from another tab or undo history',async()=>{
 const a=adapter();a.replaceTextOccurrence.mockResolvedValue({...fresh(),document:{...fresh().document,id:'borrowed'}});
 await expect(prepareExistingTextEdit(a,document,page,run,'New',undefined,id=>id==='borrowed')).rejects.toThrow('new source');expect(a.closeDocument).not.toHaveBeenCalled();
});
it.each(['mapping','size','protection'])('refuses malformed %s and releases only the fresh candidate',async(kind)=>{
 const a=adapter(),raw:any=fresh();if(kind==='mapping')raw.pageIndices=[0,0,1];if(kind==='size')raw.document.pages[2].width=301;if(kind==='protection')raw.document.protection={owner:true};a.replaceTextOccurrence.mockResolvedValue(raw);
 await expect(prepareExistingTextEdit(a,document,page,run,'New',undefined,()=>false)).rejects.toThrow();expect(a.closeDocument).toHaveBeenCalledOnce();expect(a.closeDocument).toHaveBeenCalledWith('fresh');
});
it('retains legacy one-page behavior without requiring a complete-source API',async()=>{
 const a=adapter();a.listOccurrenceTextRuns=undefined as any;a.replaceText.mockResolvedValue({id:'legacy',name:'Page.pdf',pages:[size]});
 const candidate=await prepareExistingTextEdit(a,document,page,run,'New','font-id',()=>false);expect(a.replaceText).toHaveBeenCalledWith('source',0,2,'Native identity ','New','font-id');expect(candidate.previewPage.pageIndex).toBe(0);await candidate.release();
});
it('does not close a discarded candidate that has become owned by workspace history',async()=>{
 const a=adapter();let owned=false;const candidate=await prepareExistingTextEdit(a,document,page,run,'New',undefined,()=>owned);owned=true;await candidate.release();expect(a.closeDocument).not.toHaveBeenCalled();
});
it('does not fall back around native refusal and refuses unsupported font substitution before native work',async()=>{
 const a=adapter();a.replaceTextOccurrence.mockRejectedValue(new Error('Native layout refused'));
 await expect(prepareExistingTextEdit(a,document,page,run,'New',undefined,()=>false)).rejects.toThrow('Native layout refused');expect(a.replaceText).not.toHaveBeenCalled();expect(a.closeDocument).not.toHaveBeenCalled();
 await expect(prepareExistingTextEdit(a,document,page,{...run,canSubstitute:false},'New','font-id',()=>false)).rejects.toThrow();expect(a.replaceTextOccurrence).toHaveBeenCalledOnce();
});
