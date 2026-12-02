import {clearPageReadingTextCache} from "./page-reading-text";
import {rectVisibleOnPage} from "./geometry";
import { acquireShapedText } from "./shaped-text";
import { fontRevision, subscribeFonts } from "./custom-fonts";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { FolioAdapter } from "./adapter";
import { textOverlayCharacters, rotateTextRect } from "./text-overlay-geometry";
import type { PagePlan, PageText, PdfTextCharacter,PageSearchResult,PageSearchOptions } from "./types";
import {DEFAULT_SEARCH_OPTIONS,MAX_SEARCH_QUERY_BYTES,normalizeSearchQuery,searchCharacterRanges} from "./search-matching";
import {selectedScalarText} from "./selectable-text";
import {pageAllows} from "./protection";
export {normalizeSearchQuery} from "./search-matching";

/** Use an exact selection from one visible page as an editable Find query. */
export function selectedPdfSearchQuery(selection: Selection | null, pages: readonly PagePlan[]): string | undefined {
  if (selection?.rangeCount !== 1 || selection.isCollapsed) return;
  const range = selection.getRangeAt(0);
  const first = range.startContainer.parentElement;
  const last = range.endContainer.parentElement;
  const host = first?.parentElement;
  if (!first || !last || first.firstChild !== range.startContainer || last.firstChild !== range.endContainer ||
      !host?.matches(".pdf-glyph-host") || last.parentElement !== host ||
      !host.parentElement?.matches('.pdf-text-layer[data-selectable="true"]') ||
      !host.closest(".document-viewport")) return;
  const slot = host.closest<HTMLElement>(".document-page");
  const page = pages.find(page => page.id === slot?.dataset.pageId);
  if (!slot || slot.style.display === "none" || !page || !pageAllows(page, "copyContent")) return;

  let text = "";
  for (let span: Element | null = first; span; span = span.nextElementSibling) {
    if (!span.matches("span[data-pdf-character]:not([hidden])")) return;
    const value = span.textContent ?? "";
    const start = span === first ? range.startOffset : 0;
    const end = span === last ? range.endOffset : value.length;
    if (text.length + end - start > MAX_SEARCH_QUERY_BYTES) return;
    text += selectedScalarText(value, start, end);
    if (span === last) break;
  }
  // A search input strips line breaks. Replace them with spaces to keep words apart.
  const query = text.replace(/\s+/gu, " ").trim();
  try {
    return normalizeSearchQuery(query) ? query : undefined;
  } catch {
    return undefined;
  }
}

/** Coordinates are page units, after source rotation and before editor rotation. */
export interface SearchRect { x: number; y: number; width: number; height: number }
export interface SearchMatch { id: string; pageId: string; rects: SearchRect[]; overlayId?: string }
type SearchPageBounds = Pick<PagePlan,"crop"|"width"|"height">;

export function stepSearchIndex(index: number, total: number, searching: boolean, direction: -1 | 1): number | undefined {
  if (!total || (searching && index >= total)) return;
  const next = Math.min(index, total - 1) + direction;
  if (searching) return next >= 0 && next < total ? next : undefined;
  return (next + total) % total;
}

function visibleMatch(page: SearchPageBounds, match: SearchMatch): boolean {
  return match.rects.some(rect => rect.width > 0 && rect.height > 0 && rectVisibleOnPage(rect,page));
}

/** Navigate to visible ink without changing the complete match used for highlighting. */
export function searchNavigationRect(page: SearchPageBounds, match: Pick<SearchMatch,"rects">): SearchRect | undefined {
  const crop=page.crop??{x:0,y:0,width:page.width,height:page.height};
  for(const rect of match.rects){
    const x=Math.max(rect.x,crop.x),y=Math.max(rect.y,crop.y);
    const width=Math.min(rect.x+rect.width,crop.x+crop.width)-x;
    const height=Math.min(rect.y+rect.height,crop.y+crop.height)-y;
    if(width>0&&height>0)return {x,y,width,height};
  }
  return undefined;
}

interface TextEntry { adapter: FolioAdapter; sourceId: string; request: Promise<PageText>; characters: number }
const textCache = new Map<string, TextEntry>();
const MAX_TEXT_PAGES = 60;
const MAX_TEXT_CHARACTERS = 250_000;

function pruneTextCache() {
  let characters = Array.from(textCache.values()).reduce((sum, entry) => sum + entry.characters, 0);
  while (textCache.size > MAX_TEXT_PAGES || characters > MAX_TEXT_CHARACTERS) {
    const key = textCache.keys().next().value;
    if (key === undefined) break;
    characters -= textCache.get(key)!.characters;
    textCache.delete(key);
  }
}

export function clearSearchTextCache(sourceIds: string[]) {
  clearPageReadingTextCache(sourceIds);
  const sources = new Set(sourceIds);
  for (const [key, entry] of textCache) if (sources.has(entry.sourceId)) textCache.delete(key);
}

/** Share pending and completed extraction with the selectable PDF text layer. */
export function readSearchPageText(adapter: FolioAdapter, sourceId: string, pageIndex: number): Promise<PageText> {
  if (!adapter.getPageText) return Promise.resolve({ characters: [] });
  const key = JSON.stringify([sourceId, pageIndex]);
  let entry = textCache.get(key);
  if (entry?.adapter !== adapter) entry = undefined;
  if (!entry) {
    const next: TextEntry = { adapter, sourceId, characters: 0, request: Promise.resolve({ characters: [] }) };
    next.request = Promise.resolve().then(() => adapter.getPageText!(sourceId, pageIndex)).then((text) => {
      next.characters = text.characters.length;
      pruneTextCache();
      return text;
    }).catch((error: unknown) => {
      if (textCache.get(key) === next) textCache.delete(key);
      throw error;
    });
    entry = next;
  }
  textCache.delete(key);
  textCache.set(key, entry);
  pruneTextCache();
  return entry.request;
}

function mergeRects(characters: PdfTextCharacter[], vertical: boolean): SearchRect[] {
  const rects: SearchRect[] = [];
  for (const character of characters) {
    if (!character.text.trim() || character.width <= 0 || character.height <= 0) continue;
    const { x, y, width, height } = character;
    if (![x, y, width, height].every(Number.isFinite)) continue;
    const last = rects[rects.length - 1];
    const overlap = last ? vertical
      ? Math.min(last.x + last.width, x + width) - Math.max(last.x, x)
      : Math.min(last.y + last.height, y + height) - Math.max(last.y, y) : 0;
    const gap = last ? vertical
      ? Math.max(y - last.y - last.height, last.y - y - height, 0)
      : Math.max(x - last.x - last.width, last.x - x - width, 0) : Infinity;
    const thickness = last ? vertical ? Math.min(last.width, width) : Math.min(last.height, height) : 0;
    if (last && overlap >= thickness * 0.5 && gap <= thickness) {
      const right = Math.max(last.x + last.width, x + width), bottom = Math.max(last.y + last.height, y + height);
      last.x = Math.min(last.x, x); last.y = Math.min(last.y, y);
      last.width = right - last.x; last.height = bottom - last.y;
    } else rects.push({ x, y, width, height });
  }
  return rects;
}

function findTextMatches(pageId: string, text: PageText, query: string, options:PageSearchOptions, overlayId?:string): SearchMatch[] {
  const matches: SearchMatch[] = [];
  const vertical = text.intrinsicRotation === 90 || text.intrinsicRotation === 270;
  for(const {start,end,offset}of searchCharacterRanges(text.characters.map(character=>character.text),query,options)){
    const rects = mergeRects(text.characters.slice(start, end), vertical);
    matches.push({ id: `${pageId}:${overlayId===undefined?'source':`overlay:${overlayId}`}:${offset}`, pageId, rects,
      ...(overlayId===undefined?{}:{overlayId}) });
  }
  return matches;
}

export function findPageMatches(page: PagePlan, text: PageText, query: string,options:PageSearchOptions=DEFAULT_SEARCH_OPTIONS): SearchMatch[] {
  const needle = normalizeSearchQuery(query,options);
  if (!needle) return [];
  const matches = findTextMatches(page.id, text, query,options);
  for (const overlay of page.overlays) {
    if (overlay.type === "text") matches.push(...findTextMatches(page.id, textOverlayCharacters(overlay), query,options,overlay.id));
  }
  return matches.filter(match=>visibleMatch(page,match));
}

export interface SearchProgress { completed: number; total: number; retrying: boolean }
interface SearchResult {
  matches: SearchMatch[];
  searching: boolean;
  error: string | null;
  hasText: boolean;
  progress?: SearchProgress;
  retryFailedPages?(): void;
}
interface SearchState extends SearchResult { owner: object }
interface PageSearchOutcome {
  matches: SearchMatch[];
  hasText: boolean;
  error: string | null;
  retryable: boolean;
}
const SEARCH_PROGRESS_INTERVAL_MS = 50;
const SEARCH_WORK_SLICE_MS = 8;

export function useDocumentSearch(adapter: FolioAdapter, pages: PagePlan[], query: string, enabled: boolean, options: PageSearchOptions = DEFAULT_SEARCH_OPTIONS): SearchResult {
  const fonts = useSyncExternalStore(subscribeFonts, fontRevision);
  const {matchCase, wholeWords} = options;
  let needle = "", queryError: string | null = null;
  try { needle = normalizeSearchQuery(query, {matchCase, wholeWords}); }
  catch (error) { queryError = error instanceof Error ? error.message : String(error); }
  const owner = useMemo(() => ({}), [adapter, pages, needle, matchCase, wholeWords, enabled, fonts]);
  const [state, setState] = useState<SearchState | null>(null);
  useEffect(() => {
    if (!enabled || !needle || queryError) return;
    const flags = {matchCase, wholeWords};
    const outcomes: PageSearchOutcome[] = [];
    const restricted = new Map<string, Promise<PageSearchResult>>();
    const matches: SearchMatch[] = [];
    let cancelled = false, retrying = false;
    let hasText = false, firstError: string | null = null;
    let published: SearchState | undefined;
    let activePreparation: ReturnType<typeof acquireShapedText> | undefined;
    let progressTimer: ReturnType<typeof setTimeout> | undefined;

    async function searchPage(index: number): Promise<PageSearchOutcome | undefined> {
      const page = pages[index];
      const pageMatches: SearchMatch[] = [];
      let text: PageText = {characters: []};
      let hasText = false, error: string | null = null, retryable = false;
      const failed = (cause: unknown) => {
        error ??= cause instanceof Error ? cause.message : String(cause);
        retryable = true;
      };
      try {
        if (page.protection?.permissions.copyContent === false) {
          if (!adapter.searchPage) error = "Search for this protected PDF requires the desktop search service.";
          else {
            const key = JSON.stringify([page.sourceId, page.pageIndex]);
            let request = restricted.get(key);
            if (!request) {
              request = adapter.searchPage(page.sourceId, page.pageIndex, query, flags);
              restricted.set(key, request);
            }
            const found = await request;
            if (cancelled) return;
            pageMatches.push(...found.matches.map((rects,index) => ({id: `${page.id}:source:${index}`, pageId: page.id, rects})));
            hasText = found.hasText;
            if (found.truncated) error = "Search result limit reached. Refine the query to find more specific text.";
          }
        } else text = await readSearchPageText(adapter, page.sourceId, page.pageIndex);
      } catch (cause) { failed(cause); }
      if (cancelled) return;
      pageMatches.push(...findTextMatches(page.id, text, query, flags));
      for (const overlay of page.overlays) {
        if (overlay.type !== "text") continue;
        if (overlay.shaping) {
          const lease = acquireShapedText(overlay);
          activePreparation = lease;
          try {
            const prepared = await lease.promise;
            if (cancelled) return;
            const shaped = {intrinsicRotation: overlay.rotation ?? 0, characters: prepared.characters.map(character => ({text: character.text, ...rotateTextRect(overlay, character)}))};
            pageMatches.push(...findTextMatches(page.id, shaped, query, flags, overlay.id));
          } catch (cause) { failed(cause); }
          finally { lease.release(); if (activePreparation === lease) activePreparation = undefined; }
        } else pageMatches.push(...findTextMatches(page.id, textOverlayCharacters(overlay), query, flags, overlay.id));
        if (cancelled) return;
      }
      hasText ||= text.characters.some(character => !!character.text.trim()) || page.overlays.some(overlay => overlay.type === "text" && !!overlay.text.trim());
      return {matches: pageMatches.filter(match => visibleMatch(page, match)), hasText,
        error: error ? `Page ${index + 1}: ${error}` : null, retryable};
    }

    function include(outcome: PageSearchOutcome) {
      for (const match of outcome.matches) matches.push(match);
      hasText ||= outcome.hasText;
      firstError ??= outcome.error;
    }

    function publish(searching: boolean, replaceMatches = false) {
      clearTimeout(progressTimer);
      progressTimer = undefined;
      if (cancelled) return;
      const retryable = !searching && outcomes.some(outcome => outcome.retryable);
      const error = firstError ? `Some pages could not be searched. ${firstError}` : null;
      const snapshot = !replaceMatches && published?.matches.length === matches.length ? published.matches : [...matches];
      published = {owner, matches: snapshot, hasText, error, searching,
        progress: searching ? {completed: outcomes.length, total: pages.length, retrying: false} : undefined,
        retryFailedPages: retryable ? retryFailedPages : undefined};
      setState(published);
      if (!searching && !retryable) outcomes.length = 0;
    }

    async function retryFailedPages() {
      if (cancelled || retrying || !published?.retryFailedPages) return;
      retrying = true;
      const prior = published;
      const retryPages = outcomes.flatMap((outcome, index) => outcome.retryable ? [index] : []);
      let completed = 0;
      const publishRetryProgress = () => {
        progressTimer = undefined;
        if (!cancelled) setState({...prior, searching: true, error: null, retryFailedPages: undefined,
          progress: {completed, total: retryPages.length, retrying: true}});
      };
      publishRetryProgress();
      restricted.clear();
      for (const index of retryPages) {
        const refreshed = await searchPage(index);
        if (cancelled || !refreshed) return;
        outcomes[index] = refreshed;
        completed++;
        if (progressTimer === undefined && completed < retryPages.length) {
          progressTimer = setTimeout(publishRetryProgress, SEARCH_PROGRESS_INTERVAL_MS);
        }
      }
      // Preserve the old snapshot until the retried pages can be merged in order.
      matches.length = 0;
      hasText = false;
      firstError = null;
      for (const outcome of outcomes) include(outcome);
      retrying = false;
      publish(false, true);
    }

    async function searchDocument() {
      let sliceStarted = performance.now();
      for (let index = 0; index < pages.length; index++) {
        if (cancelled) return;
        const outcome = await searchPage(index);
        if (cancelled || !outcome) return;
        outcomes.push(outcome);
        include(outcome);
        const searching = index < pages.length - 1;
        if (!searching || !published || (matches.length && !published.matches.length) || (firstError && !published.error)) {
          publish(searching);
        } else if (progressTimer === undefined) {
          progressTimer = setTimeout(() => publish(true), SEARCH_PROGRESS_INTERVAL_MS);
        }
        // Cached extractions can resolve without returning to the browser.
        if (searching && performance.now() - sliceStarted >= SEARCH_WORK_SLICE_MS) {
          await new Promise<void>(resolve => setTimeout(resolve, 0));
          sliceStarted = performance.now();
        }
      }
      if (!pages.length) publish(false);
    }

    const timer = setTimeout(() => void searchDocument(), 120);
    return () => { cancelled = true; clearTimeout(timer); clearTimeout(progressTimer); activePreparation?.release(); };
  }, [owner, queryError]);

  if (!enabled || !needle || queryError) return {matches: [], searching: false, error: enabled ? queryError : null, hasText: false};
  if (state?.owner !== owner) {
    return {matches: [], searching: true, error: null, hasText: false,
      progress: {completed: 0, total: pages.length, retrying: false}};
  }
  return state;
}
