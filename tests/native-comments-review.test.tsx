import {cleanup,render,screen,within} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {ReviewList} from '../src/components/ReviewList';
import type {NativeComment,PagePlan} from '../src/editor/types';
afterEach(cleanup);
it('keeps native and overlay entries in workspace page order, including duplicate pages',()=>{
 const first:PagePlan={id:'a',sourceId:'source',pageIndex:0,width:300,height:400,rotation:0,overlays:[{id:'overlay',type:'comment',x:20,y:20,text:'Overlay first',color:'#ffff00'}]};
 const second={...first,id:'b',pageIndex:1,overlays:[]};
 const note:NativeComment={pageIndex:1,annotationIndex:3,text:'Native second',bounds:{x:10,y:10,width:18,height:18}};
 render(<ReviewList pages={[first,second,{...second,id:'duplicate'}]} selectedPageId='a' selectedOverlayId={null} disabled={false} onSelect={vi.fn()} onSelectNative={vi.fn()} nativeNotes={new Map([['source',[note]]])}/>);
 expect(within(screen.getByRole('region',{name:'Document review'})).getAllByRole('button').map(b=>b.getAttribute('aria-label'))).toEqual(['Page 1: Overlay first','Page 2: Native second','Page 3: Native second']);
});

it('opens one thread entry per page occurrence and keeps circular relationships visible',()=>{
 const page:PagePlan={id:'a',sourceId:'source',pageIndex:0,width:300,height:400,rotation:0,overlays:[]};
 const note:NativeComment={pageIndex:0,annotationIndex:1,text:'Parent',bounds:{x:10,y:10,width:18,height:18}};
 const reply={...note,annotationIndex:2,text:'Reply',replyTo:1};
 const nested={...note,annotationIndex:3,text:'Nested',replyTo:2};
 const circular={...note,annotationIndex:4,text:'Circular',replyTo:5};
 const secondCircular={...note,annotationIndex:5,text:'Other circular',replyTo:4};
 const open=vi.fn();
 render(<ReviewList pages={[page,{...page,id:'duplicate'}]} selectedPageId='a' selectedOverlayId={null} disabled={false} onSelect={vi.fn()} onSelectNative={open}
  nativeNotes={new Map([['source',[reply,nested,note,circular,secondCircular]]])}/>);
 expect(screen.queryByRole('button',{name:'Page 1: Reply'})).not.toBeInTheDocument();
 expect(screen.getByRole('button',{name:'Page 1: Parent'})).toHaveTextContent('2 replies');
 expect(screen.getByRole('button',{name:'Page 1: Circular'})).toBeInTheDocument();
 screen.getByRole('button',{name:'Page 2: Parent'}).click();
 expect(open).toHaveBeenCalledWith('duplicate',note);
});
