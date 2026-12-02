import {cleanup,fireEvent,render,screen,waitFor,act,within} from '@testing-library/react';
import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import {App} from '../src/App';
import {PageJumpDialog} from '../src/components/PageJumpDialog';
import {nativeAdapter} from '../src/editor/adapter';
import {clearSearchTextCache} from '../src/editor/search';
import {clearRenderCache} from '../src/components/PageView';
import * as readingHistory from '../src/editor/navigation-history';
const back=()=>screen.getByRole('button',{name:'Back to previous view'});
const forward=()=>screen.getByRole('button',{name:'Forward to next view'});
function rect(left:number,top:number,width:number,height:number):DOMRect{return {left,top,width,height,right:left+width,bottom:top+height,x:left,y:top,toJSON(){}};}
beforeEach(()=>{
 localStorage.clear();
 vi.spyOn(nativeAdapter,'openPdf').mockResolvedValue({id:'nav-source',name:'Navigation.pdf',pages:Array.from({length:3},()=>({width:600,height:1000})),bookmarks:[{id:'end',title:'Ending',level:0,destination:{kind:'array',value:[{kind:'page',value:'2'},{kind:'name',value:[70,105,116]}]}}]});
 vi.spyOn(nativeAdapter,'renderPage').mockResolvedValue('data:image/png;base64,');
 vi.spyOn(nativeAdapter,'closeDocument').mockResolvedValue();
 vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,'getPageText').mockResolvedValue({characters:[..."Needle"].map((text,i)=>({text,x:40+i*6,y:300,width:6,height:12}))});
 vi.spyOn(HTMLElement.prototype,'getBoundingClientRect').mockImplementation(function(this:HTMLElement){
  if(this.classList.contains('document-viewport'))return rect(0,0,500,400);
  if(this.classList.contains('document-page')){
   const host=this.closest('.document-viewport')!;let top=38;
   for(const slot of host.querySelectorAll<HTMLElement>('.document-page')){if(slot===this)break;top+=parseFloat(slot.style.height)+24;}
   return rect(42-host.scrollLeft,top-host.scrollTop,parseFloat(this.style.width),parseFloat(this.style.height));
  }
  return rect(0,0,0,0);
 });
});
afterEach(()=>{cleanup();clearSearchTextCache(['nav-source','nav-other']);clearRenderCache(['nav-source','nav-other']);vi.restoreAllMocks();});
async function open(){render(<App initialDemo={false}/>);fireEvent.click(screen.getByRole('button',{name:'Open a PDF'}));await screen.findByRole('tab',{name:'Navigation.pdf'});}
it.each([
 {from:'continuous',to:'single',fromTop:1204,toTop:280,reset:false,defaultZoom:90},
 {from:'single',to:'continuous',fromTop:280,toTop:1204,reset:false,defaultZoom:90},
 {from:'single',to:'continuous',fromTop:280,toTop:1204,reset:true,defaultZoom:90},
 {from:'single',to:'continuous',fromTop:280,toTop:1159.8,reset:true,defaultZoom:100},
])('keeps the active reading position from $from to $to (reset: $reset, zoom: $defaultZoom)',async({from,to,fromTop,toTop,reset,defaultZoom})=>{
 localStorage.setItem('folio.preferences.v1',JSON.stringify({viewMode:from,defaultZoom}));
 await open();
 fireEvent.click(screen.getByRole('button',{name:'Next page'}));
 const host=screen.getByRole('main',{name:'Document'});
 expect(screen.getByText('Page 2 of 3')).toBeInTheDocument();
 host.scrollTop=fromTop;
 fireEvent.click(screen.getByRole('button',{name:'Settings'}));
 const settings=within(screen.getByRole('dialog',{name:'Settings'}));
 if(reset)fireEvent.click(settings.getByRole('button',{name:'Reset defaults'}));
 else fireEvent.change(settings.getByRole('combobox',{name:'Page view'}),{target:{value:to}});
 fireEvent.click(settings.getByRole('button',{name:'Done'}));
 expect(screen.getByRole('main',{name:'Document'})).toBe(host);
 expect(screen.getByText('Page 2 of 3')).toBeInTheDocument();
 expect(host.scrollTop).toBeCloseTo(toTop);
 fireEvent.click(back());
 expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();
 expect(back()).toBeDisabled();
});
it('returns after bookmark and page jumps with reading position/zoom, without editing undo or dirty changes',async()=>{
 await open();expect(back()).toBeDisabled();
 const host=screen.getByRole('main',{name:'Document'});host.scrollTop=280;fireEvent.scroll(host);
 fireEvent.click(screen.getByRole('button',{name:'Bookmarks'}));fireEvent.click(screen.getByRole('treeitem',{name:/Ending/}));
 expect(screen.getByText('Page 3 of 3')).toBeInTheDocument();expect(back()).toBeEnabled();
 fireEvent.click(screen.getByRole('button',{name:'Zoom in'}));fireEvent.click(back());
 expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();expect(host.scrollTop).toBeCloseTo(280);expect(screen.getByTitle(/Reset zoom/)).toHaveTextContent('90%');
 expect(screen.getByRole('button',{name:'Undo'})).toBeDisabled();expect(screen.queryByLabelText('Unsaved changes')).not.toBeInTheDocument();
 fireEvent.keyDown(window,{key:'ArrowRight',altKey:true});expect(screen.getByText('Page 3 of 3')).toBeInTheDocument();expect(screen.getByTitle(/Reset zoom/)).toHaveTextContent('100%');
 fireEvent.keyDown(window,{key:'ArrowLeft',altKey:true});fireEvent.click(screen.getByRole('button',{name:'Next page'}));expect(screen.getByText('Page 2 of 3')).toBeInTheDocument();expect(forward()).toBeDisabled();
});
it('isolates tabs, skips deleted pages, and leaves edit undo usable',async()=>{
 await open();fireEvent.click(screen.getByRole('button',{name:'Next page'}));fireEvent.click(screen.getByRole('button',{name:'Next page'}));
 vi.mocked(nativeAdapter.openPdf).mockResolvedValue({id:'nav-other',name:'Other.pdf',pages:[{width:600,height:1000}]});
 fireEvent.click(screen.getByRole('button',{name:'Open'}));await screen.findByRole('tab',{name:'Other.pdf'});expect(back()).toBeDisabled();
 fireEvent.click(screen.getByRole('tab',{name:'Navigation.pdf'}));expect(back()).toBeEnabled();fireEvent.click(back());
 expect(screen.getByText('Page 2 of 3')).toBeInTheDocument();fireEvent.click(screen.getByRole('button',{name:'Delete page'}));
 expect(screen.getByText(/Page \d of 2/)).toBeInTheDocument();fireEvent.click(forward());expect(screen.getByText('Page 2 of 2')).toBeInTheDocument();
 fireEvent.click(back());expect(screen.getByText('Page 1 of 2')).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Undo'}));expect(screen.getByText(/Page \d of 3/)).toBeInTheDocument();
});
it('dismisses Find on return, and does not intercept typing or modal shortcuts',async()=>{
 await open();fireEvent.click(screen.getByRole('button',{name:'Next page'}));
 fireEvent.click(screen.getByRole('button',{name:'Find'}));const input=screen.getByRole('searchbox');
 fireEvent.keyDown(input,{key:'ArrowLeft',altKey:true});expect(screen.getByText('Page 2 of 3')).toBeInTheDocument();
 fireEvent.change(input,{target:{value:'Needle'}});await screen.findByText('1 of 3');
 fireEvent.click(back());expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();expect(screen.getByText('Page 2 of 3')).toBeInTheDocument();
 await act(async()=>{await new Promise(resolve=>setTimeout(resolve,250));});expect(screen.getByText('Page 2 of 3')).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Go to page'}));expect(back()).toBeDisabled();fireEvent.keyDown(window,{key:'ArrowLeft',altKey:true});expect(screen.getByText('Page 2 of 3')).toBeInTheDocument();
});
it('opens Go to page from the keyboard and returns focus on cancel and submit',async()=>{
 await open();
 const origin=screen.getByRole('button',{name:'Go to page'});
 origin.focus();fireEvent.click(origin);
 const input=screen.getByRole('spinbutton',{name:'Page number'});
 expect(input).toHaveFocus();
 fireEvent.keyDown(input,{key:'Escape'});
 await waitFor(()=>expect(origin).toHaveFocus());
 expect(back()).toBeDisabled();
 fireEvent.keyDown(origin,{key:'g',ctrlKey:true});
 const dialog=screen.getByRole('dialog',{name:'Go to page'});
 const pageNumber=screen.getByRole('spinbutton',{name:'Page number'});
 expect(pageNumber).toHaveFocus();
 fireEvent.change(pageNumber,{target:{value:'3'}});
 fireEvent.submit(dialog.querySelector('form')!);
 await waitFor(()=>expect(origin).toHaveFocus());
 expect(origin).toHaveTextContent('Page 3 of 3');expect(back()).toBeEnabled();
 fireEvent.keyDown(origin,{key:'ArrowLeft',altKey:true});
 expect(origin).toHaveTextContent('Page 1 of 3');
 expect(screen.getByRole('button',{name:'Undo'})).toBeDisabled();
 expect(screen.queryByLabelText('Unsaved changes')).not.toBeInTheDocument();
});
it('leaves Ctrl+G alone in search, during composition, and in another modal',async()=>{
 await open();
 const origin=screen.getByRole('button',{name:'Go to page'});
 fireEvent.keyDown(origin,{key:'g',ctrlKey:true,isComposing:true});
 expect(screen.queryByRole('dialog',{name:'Go to page'})).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Find'}));
 const search=screen.getByRole('searchbox');
 fireEvent.keyDown(search,{key:'g',ctrlKey:true});
 expect(search).toBeInTheDocument();
 expect(screen.queryByRole('dialog',{name:'Go to page'})).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Settings'}));
 fireEvent.keyDown(window,{key:'g',ctrlKey:true});
 expect(screen.queryByRole('dialog',{name:'Go to page'})).not.toBeInTheDocument();
});
it('resolves page labels independently from physical numbers and offers repeated labels as choices',async()=>{
 vi.mocked(nativeAdapter.openPdf).mockResolvedValue({id:'nav-source',name:'Navigation.pdf',
  pages:Array.from({length:4},()=>({width:600,height:1000})),pageLabels:['i','1','Appendix','Appendix']});
 await open();
 const origin=screen.getByRole('button',{name:'Go to page'});
 origin.focus();fireEvent.keyDown(origin,{key:'g',ctrlKey:true});
 const dialog=screen.getByRole('dialog',{name:'Go to page'});
 fireEvent.click(within(dialog).getByRole('checkbox',{name:'Go by page label'}));
 const label=within(dialog).getByRole('textbox',{name:'Page label'});
 expect(label).toHaveFocus();
 fireEvent.change(label,{target:{value:'Appendix'}});fireEvent.click(within(dialog).getByRole('button',{name:'Go'}));
 const matches=within(dialog).getByRole('group',{name:'Pages with this label'});
 expect(within(matches).getByRole('button',{name:'Page 3'})).toHaveFocus();
 expect(within(matches).getByRole('button',{name:'Page 4'})).toBeVisible();
 expect(origin).toHaveTextContent('Page 1 of 4');
 fireEvent.click(within(matches).getByRole('button',{name:'Page 4'}));
 await waitFor(()=>expect(origin).toHaveFocus());
 expect(origin).toHaveTextContent('Page 4 of 4');
 fireEvent.keyDown(origin,{key:'ArrowLeft',altKey:true});
 expect(origin).toHaveTextContent('Page 1 of 4');
 fireEvent.keyDown(origin,{key:'g',ctrlKey:true});
 const next=screen.getByRole('dialog',{name:'Go to page'});
 fireEvent.click(within(next).getByRole('checkbox',{name:'Go by page label'}));
 const nextLabel=within(next).getByRole('textbox',{name:'Page label'});
 fireEvent.change(nextLabel,{target:{value:'1'}});fireEvent.click(within(next).getByRole('button',{name:'Go'}));
 await waitFor(()=>expect(origin).toHaveFocus());
 expect(origin).toHaveTextContent('Page 2 of 4');
 fireEvent.keyDown(origin,{key:'g',ctrlKey:true});
 const number=screen.getByRole('spinbutton',{name:'Page number'});
 fireEvent.change(number,{target:{value:'1'}});fireEvent.click(screen.getByRole('button',{name:'Go'}));
 expect(origin).toHaveTextContent('Page 1 of 4');
 expect(screen.getByRole('button',{name:'Undo'})).toBeDisabled();
});
it.each([
 ['Appendix',0],
 ['Appendix ',1],
 ['  ',2],
] as const)('opens the exact embedded label %j before considering trimmed matches',(value,index)=>{
 const onGo=vi.fn();
 render(<PageJumpDialog current={3} total={4} labels={['Appendix','Appendix ','  ',undefined]} onGo={onGo} onClose={vi.fn()}/>);
 fireEvent.click(screen.getByRole('checkbox',{name:'Go by page label'}));
 fireEvent.change(screen.getByRole('textbox',{name:'Page label'}),{target:{value}});
 fireEvent.click(screen.getByRole('button',{name:'Go'}));
 expect(onGo.mock.calls).toEqual([[index]]);
});
it('offers all whitespace-tolerant matches when there is no exact label',()=>{
 const onGo=vi.fn();
 render(<PageJumpDialog current={0} total={3} labels={['Appendix','Appendix ','  ']} onGo={onGo} onClose={vi.fn()}/>);
 fireEvent.click(screen.getByRole('checkbox',{name:'Go by page label'}));
 const input=screen.getByRole('textbox',{name:'Page label'});
 fireEvent.change(input,{target:{value:' Appendix '}});
 fireEvent.click(screen.getByRole('button',{name:'Go'}));
 const matches=within(screen.getByRole('group',{name:'Pages with this label'}));
 expect(matches.getAllByRole('button',{name:/^Page \d+$/})).toHaveLength(2);
 fireEvent.click(matches.getByRole('button',{name:'Page 2'}));
 expect(onGo.mock.calls).toEqual([[1]]);
 fireEvent.change(input,{target:{value:''}});
 fireEvent.click(screen.getByRole('button',{name:'Go'}));
 expect(screen.getByRole('alert')).toHaveTextContent('No page has that label.');
});
it('can reach later label matches without mounting the whole list',()=>{
 const onGo=vi.fn();
 render(<PageJumpDialog current={0} total={29} labels={Array(29).fill('Appendix')} onGo={onGo} onClose={vi.fn()}/>);
 fireEvent.click(screen.getByRole('checkbox',{name:'Go by page label'}));
 const label=screen.getByRole('textbox',{name:'Page label'});
 fireEvent.click(screen.getByRole('button',{name:'Go'}));
 const matches=within(screen.getByRole('group',{name:'Pages with this label'}));
 expect(matches.getAllByRole('button',{name:/^Page \d+$/})).toHaveLength(12);
 expect(matches.queryByRole('button',{name:'Page 29'})).not.toBeInTheDocument();
 fireEvent.click(matches.getByRole('button',{name:'Next matches'}));
 expect(matches.getByRole('button',{name:'Page 13'})).toHaveFocus();
 fireEvent.click(matches.getByRole('button',{name:'Next matches'}));
 fireEvent.click(matches.getByRole('button',{name:'Page 29'}));
 expect(onGo).toHaveBeenCalledOnce();
 expect(onGo).toHaveBeenCalledWith(28);
 fireEvent.change(label,{target:{value:'Unknown'}});
 expect(screen.queryByRole('group',{name:'Pages with this label'})).not.toBeInTheDocument();
});
it('shows the embedded label in navigation, thumbnails, and the reordered organizer',async()=>{
 vi.mocked(nativeAdapter.openPdf).mockResolvedValue({id:'nav-source',name:'Navigation.pdf',
  pages:Array.from({length:3},()=>({width:600,height:1000})),pageLabels:['iv','Chapter 1',null]});
 await open();
 const jump=screen.getByRole('button',{name:'Go to page'});
 expect(jump).toHaveTextContent('Page 1 of 3');
 expect(jump).toHaveAccessibleDescription('Page label: iv');
 const thumbnails=screen.getByRole('group',{name:'Page thumbnails'});
 const first=within(thumbnails).getByRole('button',{name:'Page 1 of 3'});
 expect(first).toHaveAccessibleDescription('Page label: iv');
 expect(within(first).getByText('iv')).toBeVisible();
 await waitFor(()=>expect(within(thumbnails).getByRole('button',{name:'Page 3 of 3'})).not.toHaveAttribute('aria-describedby'));
 fireEvent.click(screen.getByRole('button',{name:'Organize pages'}));
 const organizer=within(screen.getByRole('dialog',{name:'Organize pages'}));
 const second=organizer.getByRole('option',{name:'Page 2 of 3'});
 expect(second).toHaveAccessibleDescription('Page label: Chapter 1');
 expect(within(second).getByText('Chapter 1')).toBeVisible();
 fireEvent.click(second);
 fireEvent.click(organizer.getByRole('button',{name:'Move to start'}));
 expect(organizer.getByRole('option',{name:'Page 1 of 3'})).toHaveAccessibleDescription('Page label: Chapter 1');
 fireEvent.click(organizer.getByRole('button',{name:'Apply arrangement'}));
 expect(within(thumbnails).getByRole('button',{name:'Page 1 of 3'})).toHaveAccessibleDescription('Page label: Chapter 1');
});
it('does not repeat an already followed search result after a modal or tab switch',async()=>{
 await open();fireEvent.click(screen.getByRole('button',{name:'Find'}));fireEvent.change(screen.getByRole('searchbox'),{target:{value:'Needle'}});await screen.findByText('1 of 3');
 const host=screen.getByRole('main',{name:'Document'});host.scrollTop=480;fireEvent.scroll(host);
 fireEvent.click(screen.getByRole('button',{name:'Settings'}));fireEvent.click(screen.getByRole('button',{name:'Done'}));
 expect(host.scrollTop).toBe(480);
 vi.mocked(nativeAdapter.openPdf).mockResolvedValue({id:'nav-other',name:'Other.pdf',pages:[{width:600,height:1000}]});
 fireEvent.click(screen.getByRole('button',{name:'Open'}));await screen.findByRole('tab',{name:'Other.pdf'});
 fireEvent.click(screen.getByRole('tab',{name:'Navigation.pdf'}));expect(screen.getByRole('main',{name:'Document'}).scrollTop).toBe(480);
});
it('does not create a Back entry for an unchanged view spanning several short pages',async()=>{
 vi.mocked(nativeAdapter.openPdf).mockResolvedValue({id:'nav-source',name:'Navigation.pdf',pages:Array.from({length:4},()=>({width:600,height:100}))});
 await open();const host=screen.getByRole('main',{name:'Document'});expect(host.scrollTop).toBe(0);
 fireEvent.click(screen.getByRole('button',{name:'Page 1 of 4'}));expect(host.scrollTop).toBe(0);expect(back()).toBeDisabled();
});
it('follows a query re-entered after a no-match edit, without replaying modal/tab returns',async()=>{
 await open();fireEvent.click(screen.getByRole('button',{name:'Find'}));const input=screen.getByRole('searchbox');
 fireEvent.change(input,{target:{value:'Needle'}});await screen.findByText('1 of 3');
 const host=screen.getByRole('main',{name:'Document'});host.scrollTop=1600;fireEvent.scroll(host);
 fireEvent.change(input,{target:{value:'Needlex'}});await screen.findByText('No matches');
 fireEvent.change(input,{target:{value:'Needle'}});await screen.findByText('1 of 3');
 expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();expect(host.scrollTop).toBeLessThan(500);
});
it('unavailable history shortcuts preserve Find and the active editing tool',async()=>{
 await open();fireEvent.click(screen.getByRole('button',{name:'Find'}));expect(back()).toBeDisabled();
 fireEvent.keyDown(window,{key:'ArrowLeft',altKey:true});expect(screen.getByRole('searchbox')).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Close search'}));fireEvent.click(screen.getByRole('button',{name:'Draw'}));
 fireEvent.keyDown(window,{key:'ArrowRight',altKey:true});expect(screen.getByRole('button',{name:'Draw'})).toHaveClass('active');
});
it.each([false,true])('retains a later protected hit and reading history during a partial tab-return search (navigation key: %s)',async pressNavigation=>{
 const protection={documentId:'nav-protected-origin',revision:1,owner:false,permissions:{copyContent:false,editContent:false,annotate:true,fillForms:true,assemble:false,print:true,printHighQuality:false}};
 vi.mocked(nativeAdapter.openPdf).mockResolvedValue({id:'nav-source',name:'Navigation.pdf',pages:Array.from({length:2},()=>({width:600,height:1000})),protection});
 let delay=false,laterRequested=false,finishLater!:(value:{matches:{x:number;y:number;width:number;height:number}[][];hasText:boolean;truncated:boolean})=>void;
 const reply={matches:[[{x:40,y:300,width:36,height:12}]],hasText:true,truncated:false};
 const requests=vi.spyOn(nativeAdapter as Required<typeof nativeAdapter>,'searchPage').mockImplementation(async(_source,index)=>{
  if(delay&&index===1){laterRequested=true;return new Promise(resolve=>{finishLater=resolve;});}
  return reply;
 });
 const recorded=vi.spyOn(readingHistory,'recordNavigation');
 await open();fireEvent.click(screen.getByRole('button',{name:'Find'}));
 fireEvent.click(screen.getByRole('checkbox',{name:'Whole words'}));
 fireEvent.change(screen.getByRole('searchbox'),{target:{value:'Needle'}});await screen.findByText('1 of 2');
 fireEvent.keyDown(screen.getByRole('searchbox'),{key:'F3'});await screen.findByText('2 of 2');
 const host=screen.getByRole('main',{name:'Document'});host.scrollTop=1500;fireEvent.scroll(host);
 delay=true;
 vi.mocked(nativeAdapter.openPdf).mockResolvedValue({id:'nav-other',name:'Other.pdf',pages:[{width:600,height:1000}]});
 fireEvent.click(screen.getByRole('button',{name:'Open'}));await screen.findByRole('tab',{name:'Other.pdf'});
 fireEvent.click(screen.getByRole('tab',{name:'Navigation.pdf'}));
 const before=recorded.mock.calls.length;
 await waitFor(()=>expect(laterRequested).toBe(true));
 expect(screen.getByRole('main',{name:'Document'}).scrollTop).toBe(1500);
 expect(recorded).toHaveBeenCalledTimes(before);
 expect(screen.getByRole('button',{name:'Next match'})).toBeDisabled();
 if(pressNavigation)fireEvent.keyDown(screen.getByRole('searchbox'),{key:'F3'});
 await act(async()=>finishLater(reply));await screen.findByText('2 of 2');
 expect(screen.getByRole('main',{name:'Document'}).scrollTop).toBe(1500);
 expect(recorded).toHaveBeenCalledTimes(before);
 expect(requests).toHaveBeenLastCalledWith('nav-source',1,'Needle',{matchCase:false,wholeWords:true});
 expect(screen.getByRole('button',{name:'Undo'})).toBeDisabled();
});
