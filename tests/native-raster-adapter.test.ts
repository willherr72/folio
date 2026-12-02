import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {nativeAdapter} from '../src/editor/adapter';
import type {PagePlan} from '../src/editor/types';

const invoke = vi.hoisted(() => vi.fn());
vi.mock('@tauri-apps/api/core', () => ({invoke}));

const page: PagePlan = {
  id: 'page', sourceId: 'source', pageIndex: 2, width: 300, height: 400, rotation: 90, overlays: [],
};
const parts = vi.fn();
beforeEach(() => {
  invoke.mockReset();
  parts.mockReset();
  vi.stubGlobal('Blob', class {
    constructor(data: BlobPart[], options: BlobPropertyBag) {
      parts(data, options);
    }
  });
  vi.stubGlobal('URL', {createObjectURL: vi.fn(() => 'blob:page-raster')});
});
afterEach(() => vi.unstubAllGlobals());

it.each([
  ['renderPagePlan', 'render_page_plan', 2400],
  ['renderPrintPage', 'render_print_page', 2800],
] as const)('%s passes the owned IPC buffer directly to the PNG Blob', async (method, command, width) => {
  const buffer = Uint8Array.of(137, 80, 78, 71).buffer;
  invoke.mockResolvedValue(buffer);
  expect(await nativeAdapter[method]!(page, 2800)).toBe('blob:page-raster');
  expect(invoke).toHaveBeenCalledWith(command, {plan: page, width});
  expect(parts.mock.calls[0][0][0]).toBe(buffer);
  expect(parts.mock.calls[0][1]).toEqual({type: 'image/png'});
});

it.each([
  ['offset typed array', Uint8Array.of(99, 137, 80, 78, 71, 88).subarray(1, 5)],
  ['serialized array', [137, 80, 78, 71]],
] as const)('preserves PNG bytes returned as an %s', async (_format, response) => {
  invoke.mockResolvedValue(response);
  await nativeAdapter.renderPagePlan!(page, 826);
  expect(Array.from(new Uint8Array(parts.mock.calls[0][0][0]))).toEqual([137, 80, 78, 71]);
});
