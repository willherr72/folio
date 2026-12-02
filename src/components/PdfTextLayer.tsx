import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { FolioAdapter } from "../editor/adapter";
import type { AnnotationRect, PagePlan, PageText } from "../editor/types";
import "./page-interactions.css";
import "./annotations.css";
import { registerHighlightLayer } from "../editor/annotation-selection";
import { copyPdfSelectionWithMissingPages, joinPdfTextFragments } from "../editor/pdf-copy-selection";
import { selectableTextSpans, selectedScalarText } from "../editor/selectable-text";
import {rectVisibleOnPage} from "../editor/geometry";

import { readPageReadingText } from "../editor/page-reading-text";
import { clearSearchTextCache, readSearchPageText } from "../editor/search";
export const clearPageTextCache = clearSearchTextCache;

// Extraction objects live in the bounded source-text cache. Weak keys let
// their measured geometry disappear when that cache/source is released.
const measuredScales = new WeakMap<PageText, Float64Array>();
const MAX_GLYPH_WIDTHS_PER_LAYER = 4096;

function usePageText(adapter: FolioAdapter, page: PagePlan, needsGeometry: boolean) {
  const canCopy = page.protection?.permissions.copyContent !== false;
  const key = JSON.stringify([page.sourceId, page.pageIndex]);
  const compact = !needsGeometry && !!adapter.getPageReadingText;
  const richProvider = adapter.getPageText, readingProvider = adapter.getPageReadingText;
  type State = {adapter: FolioAdapter; key: string; richProvider: typeof richProvider;
    readingProvider: typeof readingProvider; text?: PageText; reading?: string};
  const [state, setState] = useState<State>({adapter, key, richProvider, readingProvider});
  const owned = state.adapter === adapter && state.key === key &&
    state.richProvider === richProvider && state.readingProvider === readingProvider;
  useEffect(() => {
    let active = true;
    setState(previous => ({adapter, key, richProvider, readingProvider,
      reading: canCopy && !page.crop && previous.adapter === adapter && previous.key === key &&
        previous.richProvider === richProvider && previous.readingProvider === readingProvider ? previous.reading : undefined}));
    if (!canCopy || (!compact && !richProvider)) return;
    const request = compact
      ? readPageReadingText(adapter, page.sourceId, page.pageIndex).then(reading => ({reading}))
      : readSearchPageText(adapter, page.sourceId, page.pageIndex).then(text =>
          ({text, reading: text.characters.map(character => character.text).join("")}));
    request.then(result => {
      if (active) setState({adapter, key, richProvider, readingProvider, ...result});
    }).catch(() => {
      // Unavailable text must not interrupt viewing or fall back around permissions.
    });
    return () => { active = false; };
  }, [adapter, key, page.sourceId, page.pageIndex, canCopy, compact, richProvider, readingProvider]);
  return {
    text: canCopy && owned && !compact ? state.text : undefined,
    reading: canCopy && owned && !page.crop ? state.reading : undefined,
  };
}

export function PdfTextLayer({ adapter, page, pageNumber, selectable: requestedSelectable, highlighting = false, onHighlight }: {
  adapter: FolioAdapter; page: PagePlan; pageNumber: number; selectable: boolean; highlighting?: boolean; onHighlight?(rects: AnnotationRect[]): void;
}) {
  const {width:pageWidth,height:pageHeight,crop} = page;
  const {text, reading} = usePageText(adapter, page, requestedSelectable || !!page.crop);
  const selectable = requestedSelectable && !!text;
  const intrinsicRotation = text?.intrinsicRotation ?? 0;
  const sideways = intrinsicRotation === 90 || intrinsicRotation === 270;
  const startAtRight = intrinsicRotation === 90 || intrinsicRotation === 180;
  const startAtBottom = intrinsicRotation === 180 || intrinsicRotation === 270;
  // Uncropped logical reading needs no hit targets or duplicated glyph boxes.
  const characters = useMemo(() => text && (selectable || page.crop) ? selectableTextSpans(text) : [], [text, selectable, page.crop]);
  const glyphs = useMemo(() => selectable ? characters.map(character => ({
    character,
    left: character.x + (startAtRight ? character.width : 0),
    top: character.y + (startAtBottom ? character.height : 0),
    height: Math.max(1, sideways ? character.width : character.height),
    hidden: !!crop && !rectVisibleOnPage({
      ...character, width: Math.max(.001, character.width), height: Math.max(.001, character.height),
    },{width:pageWidth,height:pageHeight,crop}),
  })) : [], [selectable,characters,startAtRight,startAtBottom,sideways,pageWidth,pageHeight,crop]);
  const logicalRuns = useMemo(() => {
    if (selectable) return [];
    if (!page.crop) return reading ? [{ start: 0, text: reading, hidden: false }] : [];
    if (!text) return [];
    const runs: Array<{ start: number; text: string; hidden: boolean }> = [];
    for (const character of characters) {
      const hidden = !!page.crop && !rectVisibleOnPage({ ...character, width: Math.max(.001, character.width), height: Math.max(.001, character.height) }, page);
      const previous = runs[runs.length - 1];
      if (previous && previous.hidden === hidden) previous.text += character.text;
      else runs.push({ start: character.start, text: character.text, hidden });
    }
    return runs;
  }, [characters, text, reading, selectable, page.crop]);
  const layerRef = useRef<HTMLDivElement>(null);
  const glyphHost = useRef<HTMLDivElement>(null);
  const highlightCallback = useRef(onHighlight);
  highlightCallback.current = onHighlight;
  useLayoutEffect(() => {
    if (!highlighting || !selectable || !text) return;
    const layer = layerRef.current;
    if (!layer) return;
    return registerHighlightLayer(layer, { characters: text.characters, rotation: intrinsicRotation, onHighlight: rects => highlightCallback.current?.(rects) });
  }, [highlighting, selectable, text, intrinsicRotation]);
  useLayoutEffect(() => {
    const host = glyphHost.current;
    if (!selectable || !text || !host || !glyphs.length) return;
    const document = host.ownerDocument;
    let measured = crop ? undefined : measuredScales.get(text);
    if (!measured) {
      // Measure representative glyphs under the same CSS before the full
      // selection layer exists, so the width read lays out only the probes.
      type Probe = {span:HTMLSpanElement;width?:number};
      const byStyle = new Map<string, Probe>();
      const fragment = document.createDocumentFragment();
      const measurementForGlyph = glyphs.map(({character,left,top,height,hidden})=>{
        if (hidden) return undefined;
        const key = `${left}:${height}:${character.text}`;
        const existing = byStyle.get(key);
        if (existing) return existing;
        const span = document.createElement("span");
        span.setAttribute("aria-hidden","true");
        span.style.cssText = `left:${left}px;top:${top}px;height:${height}px;font-size:${height}px;visibility:hidden`;
        span.textContent = character.text;
        fragment.append(span);
        const probe:Probe = {span};
        if (byStyle.size < MAX_GLYPH_WIDTHS_PER_LAYER) byStyle.set(key,probe);
        return probe;
      });
      host.append(fragment);
      measured = new Float64Array(glyphs.length);
      for (const [index,{character}] of glyphs.entries()) {
        const probe = measurementForGlyph[index];
        const naturalWidth = probe ? (probe.width ??= probe.span.offsetWidth) : 0;
        const width = sideways ? character.height : character.width;
        measured[index] = width > 0 && naturalWidth > 0 ? width / naturalWidth : 1;
      }
      if(!crop)measuredScales.set(text, measured);
    }
    // The span nodes have no individual handlers. React owns the host and
    // leaves its contents alone so ordinary viewport updates keep DOM ranges.
    const selectionLayer = document.createDocumentFragment();
    for (const [index,{character,left,top,height,hidden}] of glyphs.entries()) {
      const span = document.createElement("span");
      span.hidden = hidden;
      span.dataset.pdfCharacter = String(character.start);
      span.dataset.pdfCharacterEnd = String(character.end);
      span.style.cssText = `left:${left}px;top:${top}px;font-size:${height}px;height:${height}px;transform:rotate(${intrinsicRotation}deg) scaleX(${measured[index]})`;
      span.textContent = character.text;
      selectionLayer.append(span);
    }
    host.replaceChildren(selectionLayer);
    return () => { host.replaceChildren(); };
  }, [selectable,text,glyphs,sideways,intrinsicRotation,crop]);

  useLayoutEffect(() => {
    if (!selectable) return;
    const copy = (event: ClipboardEvent) => {
      const selection = window.getSelection();
      const layer = layerRef.current;
      if (event.defaultPrevented || !event.clipboardData || !selection?.rangeCount || selection.isCollapsed || !layer?.contains(selection.anchorNode)) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest("input, textarea, [contenteditable=true]")) return;
      // Browser layout inserts separators between positioned spans. Extract the
      // selected character nodes instead, retaining PDFium's exact whitespace.
      const scope = layer.closest(".document-viewport");
      const layers = scope ? scope.querySelectorAll('.pdf-text-layer[data-selectable="true"]') : [layer];
      const fragments: string[] = [];
      const byPage = new Map<string,string>();
      for (const selectedLayer of layers) {
        const pieces: string[] = [];
        for (let index = 0; index < selection.rangeCount; index++) {
          const range = selection.getRangeAt(index);
          selectedLayer.querySelectorAll('[data-pdf-character]').forEach((span) => {
            if((span as HTMLElement).hidden)return;
            const node = span.firstChild;
            if (!node || !range.intersectsNode(node)) return;
            const value = node.textContent ?? "";
            const start = range.startContainer === node ? range.startOffset : 0;
            const end = range.endContainer === node ? range.endOffset : value.length;
            pieces.push(selectedScalarText(value, start, end));
          });
        }
        const fragment = pieces.join("");
        fragments.push(fragment);
        const pageId=selectedLayer.closest<HTMLElement>(".document-page")?.dataset.pageId;
        if(pageId)byPage.set(pageId,fragment);
      }
      if(scope&&copyPdfSelectionWithMissingPages(scope,selection,byPage,event))return;
      event.clipboardData.setData("text/plain", joinPdfTextFragments(fragments));
      event.preventDefault();
    };
    document.addEventListener("copy", copy);
    return () => document.removeEventListener("copy", copy);
  }, [selectable]);

  return <foreignObject className="pdf-text-host" width={page.width} height={page.height} pointerEvents={selectable ? "auto" : "none"}>
    <div ref={layerRef} className="pdf-text-layer" role="document" aria-label={`Page ${pageNumber} text`} data-selectable={selectable} data-highlighting={highlighting && selectable}>
      {selectable ? <div ref={glyphHost} className="pdf-glyph-host"/> :
        logicalRuns.map(run => <span key={run.start} className="pdf-logical-text" hidden={run.hidden}>{run.text}</span>)}
      {highlighting && ((!adapter.getPageText) || (text && !text.characters.some(character => character.text.trim()))) && <div className="annotation-empty-cue">No embedded text to highlight on this page. Use a comment instead.</div>}
    </div>
  </foreignObject>;
}
