import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {DocumentViewport} from '../src/components/DocumentViewport';
import {createDemoAdapter} from '../src/editor/adapter';
import {clearRenderCache} from '../src/components/PageView';
import type {PageLink,PagePlan} from '../src/editor/types';
afterEach(()=>{cleanup();clearRenderCache(['link-map-source','foreign']);});
const p=(id:string,pageIndex:number,sourceId='link-map-source'):PagePlan=>({id,sourceId,pageIndex,width:200,height:300,rotation:0,overlays:[]});
const link=(annotationIndex:number,pageIndex:number):PageLink=>({annotationIndex,regions:[[{x:10,y:10+annotationIndex*40},{x:80,y:10+annotationIndex*40},{x:80,y:30+annotationIndex*40},{x:10,y:30+annotationIndex*40}]],target:{pageIndex}});
it('labels live workspace destinations through reorder, duplicates, self links and missing targets',async()=>{
 const follow=vi.fn(),origin=p('origin',0),first=p('first',1),second=p('second',1),foreign=p('foreign',1,'foreign');
 const provider={...createDemoAdapter(),renderPage:vi.fn().mockResolvedValue('data:image/png;base64,'),listPageLinks:vi.fn(async(source:string,index:number)=>({links:source==='link-map-source'&&index===0?[link(0,1),link(1,0)]:[],unsupportedCount:0,hiddenCount:0}))};
 const props={adapter:provider,pages:[first,foreign,second,origin],selectedPageId:origin.id,selectedOverlayId:null,zoom:100,onZoomChange:vi.fn(),viewMode:'continuous'as const,tool:'select'as const,penColor:'#000000',penWidth:2,pendingSignature:null,interactionDisabled:false,navigationRequest:null,onSelectPage:vi.fn(),onSelectOverlay:vi.fn(),onAddText:vi.fn(),onPlaceSignature:vi.fn(),onMoveOverlay:vi.fn(),onDraw:vi.fn(),onFollowPageLink:follow};
 const view=render(<DocumentViewport {...props}/>);await screen.findByRole('link',{name:'Go to page 1'});expect(screen.getByRole('link',{name:'Go to page 4'})).toBeInTheDocument();
 view.rerender(<DocumentViewport {...props} pages={[origin,second,foreign,first]}/>);expect(await screen.findByRole('link',{name:'Go to page 2'})).toBeInTheDocument();
 fireEvent.keyDown(screen.getByRole('link',{name:'Go to page 2'}),{key:'Enter'});expect(follow).toHaveBeenCalledWith(expect.objectContaining({id:'origin',sourceId:'link-map-source',pageIndex:0}),expect.objectContaining({target:{pageIndex:1}}));
 view.rerender(<DocumentViewport {...props} pages={[origin,foreign]}/>);expect(await screen.findByRole('link',{name:'Destination unavailable'})).toHaveAttribute('aria-disabled','true');expect(screen.getByRole('link',{name:'Go to page 1'})).toBeInTheDocument();
});
