import {expect,it,vi} from 'vitest';
import {nativeAdapter} from '../src/editor/adapter';
const ipc=vi.hoisted(()=>vi.fn());vi.mock('@tauri-apps/api/core',()=>({invoke:ipc}));
it('inspects only an existing immutable source page without file paths or transforms',async()=>{
 const result={links:[],unsupportedCount:0,hiddenCount:0};ipc.mockResolvedValue(result);
 expect(await nativeAdapter.listPageLinks!('source',4)).toBe(result);
 expect(ipc).toHaveBeenCalledWith('list_page_links',{sourceId:'source',pageIndex:4});
});
