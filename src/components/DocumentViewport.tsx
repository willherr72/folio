import type {CanvasParagraphView} from "../editor/paragraph-canvas";
import type {CanvasImageView} from "../editor/existing-image-canvas";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import type {ExistingImage} from "../editor/types";
import type { FolioAdapter } from "../editor/adapter";
import { pageVisibleRect, fromDisplayPoint, toDisplayPoint, rectVisibleOnPage } from "../editor/geometry";
import { mergeHighlightCharacters, registerHighlightViewport } from "../editor/annotation-selection";
import { pageAllows } from "../editor/protection";
import { registerPdfCopyViewport, type PdfCopyStatus } from "../editor/pdf-copy-selection";
import { selectableTextSpans } from "../editor/selectable-text";
import type {NavigationRequest,ReadingLocation} from '../editor/navigation-history';
import type { AnnotationRect, EditableTextRun, EditorTool, InkPoint, PagePlan } from "../editor/types";
import { readSearchPageText, type SearchMatch } from "../editor/search";
import type {ScrollPosition} from "../editor/workspace";
import { PageView } from "./PageView";

export interface PageHighlight { pageId: string; rects: AnnotationRect[] }

export interface DocumentViewportProps {
  onFollowPageLink?(owner:import('../editor/page-links').LinkOwner,link:import('../editor/types').PageLink):void;
  canvasImage?:CanvasImageView;
  canvasParagraph?:CanvasParagraphView;
  textEntry?:{pageId:string;opener:HTMLButtonElement};
  editedParagraph?:{pageId:string;sourceId:string;bounds:AnnotationRect};
  formSelection?:{pageId:string;annotationIndex?:number};
  formDirty?:boolean;
  onFormAnchor?:import('../editor/form-canvas-entry').FormAnchorCallback;
  onSelectFormField?(page:PagePlan,field:import("../editor/types").FormField):void;
  nativeNotes?:Map<string,import("../editor/types").NativeComment[]>;
  onOpenNativeComment?(pageId:string,note:import("../editor/types").NativeComment):void;
  onMoveNativeComment?(page:PagePlan,note:import("../editor/types").NativeComment,position:InkPoint):Promise<string|null>;
  captureViewRef?:MutableRefObject<(()=>ReadingLocation|null)|null>;
  layoutReadingLocation?: ReadingLocation | null;
  onNavigationComplete?(request:NavigationRequest,location:ReadingLocation|null):void;
  imageAspectLocked?:boolean;
  onTransformPageImage?(pageId:string,before:import("../editor/types").ImageOverlay,after:import("../editor/types").ImageOverlay):void;
  pendingImagePlacement?: import("../editor/use-image-placement").PendingImage | null;
  onMoveImage?(point:InkPoint):void;
  onPlaceImage?(point:InkPoint):void;
  searchMatches?: SearchMatch[];
  activeSearchMatchId?: string | null;
  initialScrollPosition?: ScrollPosition;
  onScrollPositionChange?(position: ScrollPosition): void;
  adapter: FolioAdapter;
  pages: PagePlan[];
  selectedPageId: string | null;
  selectedOverlayId: string | null;
  zoom: number;
  onZoomChange(zoom: number): void;
  viewMode: "continuous" | "single";
  tool: EditorTool;
  onEditText?(pageId: string, run: EditableTextRun): void;
  onEditImage?(pageId:string,image:ExistingImage):void;
  penColor: string;
  penWidth: number;
  pendingSignature: InkPoint[][] | null;
  interactionDisabled: boolean;
  navigationRequest: NavigationRequest | null;
  onSelectPage(id: string): void;
  onSelectOverlay(pageId: string, id: string | null): void;
  onAddText(pageId: string, point: InkPoint): void;
  onAddTextArea?(pageId: string, rect: AnnotationRect): void;
  onResizeTextArea?(pageId: string, id: string, rect: AnnotationRect): void;
  onPlaceSignature(pageId: string, point: InkPoint): void;
  onMoveOverlay(pageId: string, id: string, x: number, y: number, phase: "start" | "move" | "end"): void;
  onDraw(pageId: string, path: InkPoint[]): void;
  onHighlight?(changes: readonly PageHighlight[]): void;
  onHighlightError?(message: string): void;
  onCopyError?(message: string): void;
  onCopyStatus?(status: PdfCopyStatus): void;
  onAddComment?(pageId: string, point: InkPoint): void;
}

interface ZoomAnchor { pageId: string; x: number; y: number; clientX: number; clientY: number }

const PAGE_PREFETCH_MARGIN = 500;
const GLYPH_SCROLL_SETTLE_MS = 80;
const FAST_SCROLL_PX_PER_MS = 2;
type PageSlotBounds = {id:string;rect:DOMRect};

function firstPageEndingAtOrAfter(
  pages: readonly PagePlan[], slots: ReadonlyMap<string,HTMLDivElement>, y: number,
): number | null {
  if (slots.size !== pages.length) return null;
  // The continuous layout is a vertical flex column. Slot rectangles stay in
  // document order across rotation, crop, zoom, and variable page sizes.
  let low = 0;
  let high = pages.length;
  while (low < high) {
    const middle = low + Math.floor((high - low) / 2);
    const slot = slots.get(pages[middle].id);
    if (!slot) return null;
    const rect = slot.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    if (rect.bottom < y) low = middle + 1;
    else high = middle;
  }
  return low;
}

function continuousPageBand(
  pages: readonly PagePlan[], slots: ReadonlyMap<string,HTMLDivElement>, top: number, bottom: number,
): PageSlotBounds[] | null {
  const start = firstPageEndingAtOrAfter(pages, slots, top);
  if (start === null) return null;
  const band: PageSlotBounds[] = [];
  for (let index = start; index < pages.length; index++) {
    const {id} = pages[index];
    const slot = slots.get(id);
    if (!slot) return null;
    const rect = slot.getBoundingClientRect();
    if (rect.top > bottom) break;
    band.push({id,rect});
  }
  return band;
}

function nearestPageAtY(
  { pages, viewMode }: Pick<DocumentViewportProps, "pages" | "viewMode">,
  slots: ReadonlyMap<string, HTMLDivElement>, y: number,
): PageSlotBounds | null {
  const index = viewMode === "continuous" ? firstPageEndingAtOrAfter(pages, slots, y) : null;
  // In a gap, only the pages bounding the gap can be nearest. Visit the
  // earlier page first so an exact tie preserves document order.
  const candidates = index === null ? slots : pages.slice(Math.max(0, index - 1), index + 1)
    .map(({ id }) => [id, slots.get(id)] as const);
  let nearest: PageSlotBounds | null = null;
  let closestDistance = Infinity;
  for (const [id, slot] of candidates) {
    const rect = slot?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) continue;
    const distance = Math.max(rect.top - y, y - rect.bottom, 0);
    if (distance < closestDistance) {
      nearest = { id, rect };
      closestDistance = distance;
    }
  }
  return nearest;
}

export function DocumentViewport(props: DocumentViewportProps) {
  const linkPageNumbers=useMemo(()=>{
    const byId=new Map<string,number>(),bySource=new Map<string,Map<number,number>>();
    props.pages.forEach((page,index)=>{
      byId.set(page.id,index+1);let source=bySource.get(page.sourceId);
      if(!source){source=new Map();bySource.set(page.sourceId,source);}
      if(!source.has(page.pageIndex))source.set(page.pageIndex,index+1);
    });return{byId,bySource};
  },[props.pages]);
  const searchByPage = useMemo(() => {
    const grouped = new Map<string, SearchMatch[]>();
    for (const match of props.searchMatches ?? []) {
      const matches = grouped.get(match.pageId) ?? [];
      matches.push(match);
      grouped.set(match.pageId, matches);
    }
    return grouped;
  }, [props.searchMatches]);
  const hostRef = useRef<HTMLElement>(null);
  const slots = useRef(new Map<string, HTMLDivElement>());
  const latest = useRef(props);
  latest.current = props;
  const [{nearby, textReady}, setMountedRange] = useState(() => {
    const pageId = props.selectedPageId ?? props.pages[0]?.id;
    const initial = new Set(pageId ? [pageId] : []);
    return {nearby:initial,textReady:initial};
  });
  const [activePage, setActivePage] = useState<string | null>(null);
  const textGesture = useRef(false);
  const selectedTextPages = useRef(new Set<string>());
  const pendingHighlight = useRef<object | null>(null);
  const glyphSettleTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastScroll = useRef({ top: 0, time: 0 });
  const zoomAnchor = useRef<ZoomAnchor | null>(null);
  // Browser scroll events also follow explicit navigation. Keep its page until
  // the viewport moves again, even when a taller neighbor occupies more pixels.
  const navigationPosition = useRef<{pageId:string;top:number;left:number}|null>(null);
  const renderedPages = props.viewMode === "single"
    ? props.pages.filter((page) => page.id === (props.selectedPageId ?? props.pages[0]?.id)||page.id===props.canvasImage?.pageId||page.id===props.canvasParagraph?.pageId)
    : props.pages;

  const captureView=useCallback((preferredPageId?:string):ReadingLocation|null=>{
    const host=hostRef.current;if(!host)return null;
    const viewport=host.getBoundingClientRect(),x=viewport.left+viewport.width/2,y=viewport.top+viewport.height/2;
    if(!viewport.width||!viewport.height)return null;
    const current = latest.current;
    const navigation = navigationPosition.current;
    const preferred = preferredPageId ?? (navigation && navigation.top === host.scrollTop && navigation.left === host.scrollLeft && navigation.pageId === current.selectedPageId ? navigation.pageId : null);
    const preferredRect = preferred ? slots.current.get(preferred)?.getBoundingClientRect() : undefined;
    const nearest = preferred && preferredRect && preferredRect.width > 0 && preferredRect.height > 0
      ? {id: preferred, rect: preferredRect} : nearestPageAtY(current, slots.current, y);
    if (!nearest) return null;
    const page = current.pages[(linkPageNumbers.byId.get(nearest.id) ?? 0) - 1];
    if (!page) return null;
    const scale=current.zoom/100,visible=pageVisibleRect(page);
    return {pageId:page.id,zoom:current.zoom,point:fromDisplayPoint({x:visible.x+(x-nearest.rect.left)/scale,y:visible.y+(y-nearest.rect.top)/scale},page.width,page.height,page.rotation)};
  },[linkPageNumbers.byId]);
  useLayoutEffect(()=>{
    const ref=props.captureViewRef;if(!ref)return;
    ref.current=captureView;return()=>{if(ref.current===captureView)ref.current=null;};
  },[props.captureViewRef,captureView]);

  const measure = useCallback((selectPage = false) => {
    const host = hostRef.current;
    if (!host) return;
    const viewport = host.getBoundingClientRect();
    const current = latest.current;
    const top = viewport.top - PAGE_PREFETCH_MARGIN;
    const bottom = viewport.bottom + PAGE_PREFETCH_MARGIN;
    const bounds = (current.viewMode === "continuous" ? continuousPageBand(current.pages,slots.current,top,bottom) : null)
      ?? Array.from(slots.current,([id,element])=>({id,rect:element.getBoundingClientRect()}));
    const next = new Set<string>();
    const showing = new Set<string>();
    const prepareGlyphs = glyphSettleTimer.current === undefined || textGesture.current;
    let bestPage: string | null = null;
    let bestVisible = 0;
    for (const {id,rect} of bounds) {
      if (rect.bottom >= top && rect.top <= bottom) next.add(id);
      const visible = Math.max(0, Math.min(rect.bottom, viewport.bottom) - Math.max(rect.top, viewport.top));
      if (visible > 0 && prepareGlyphs) showing.add(id);
      if (visible > bestVisible) { bestVisible = visible; bestPage = id; }
    }
    setMountedRange((previous) => {
      // Native ranges depend on their text nodes, including pages traversed
      // while scrolling. After pointerup, keep just the layers in an active
      // reading selection until the browser clears that selection.
      if (textGesture.current) for (const id of previous.nearby) next.add(id);
      for (const id of selectedTextPages.current) {next.add(id);showing.add(id);}
      // Keep glyph nodes for pages already visited while their rasters are
      // mounted, including pages retained during a native text gesture.
      for (const id of previous.textReady) if (next.has(id)) showing.add(id);
      const sameNearby = previous.nearby.size === next.size && [...next].every(id=>previous.nearby.has(id));
      const sameText = previous.textReady.size === showing.size && [...showing].every(id=>previous.textReady.has(id));
      return sameNearby && sameText ? previous : {nearby:next,textReady:showing};
    });
    if (selectPage && !current.interactionDisabled && current.viewMode === "continuous" && bestPage && bestPage !== current.selectedPageId) current.onSelectPage(bestPage);
    return bestPage;
  }, []);

  const resumeGlyphs = useCallback(() => {
    clearTimeout(glyphSettleTimer.current);
    glyphSettleTimer.current = undefined;
  }, []);
  useLayoutEffect(() => resumeGlyphs, [resumeGlyphs]);

  useLayoutEffect(() => {
    const anchor = zoomAnchor.current;
    const host = hostRef.current;
    if (anchor && host) {
      const slot = slots.current.get(anchor.pageId);
      if (slot) {
        const rect = slot.getBoundingClientRect();
        host.scrollLeft += rect.left + anchor.x * rect.width - anchor.clientX;
        host.scrollTop += rect.top + anchor.y * rect.height - anchor.clientY;
      }
      zoomAnchor.current = null;
    }
    if (host) lastScroll.current = { top: host.scrollTop, time: performance.now() };
    resumeGlyphs();
    measure();
  }, [props.zoom, props.pages, props.viewMode, measure, resumeGlyphs]);

  useEffect(() => {
    let releaseTimer: ReturnType<typeof setTimeout> | undefined;
    const syncSelectedPages = () => {
      const current=latest.current, host=hostRef.current, selection=window.getSelection();
      const next=new Set<string>();
      if (host && current.tool === "select" && current.viewMode === "continuous" &&
          !current.interactionDisabled && !current.pendingSignature && !current.canvasParagraph &&
          selection && !selection.isCollapsed && selection.anchorNode && selection.focusNode &&
          host.contains(selection.anchorNode) && host.contains(selection.focusNode)) {
        for (const layer of host.querySelectorAll<HTMLElement>('.pdf-text-layer[data-selectable="true"]')) {
          const pageId=layer.closest<HTMLElement>(".document-page")?.dataset.pageId;
          if (!pageId) continue;
          for (let index=0;index<selection.rangeCount;index++) {
            if (selection.getRangeAt(index).intersectsNode(layer)) {next.add(pageId);break;}
          }
        }
      }
      const previous=selectedTextPages.current;
      if(previous.size===next.size&&[...next].every(id=>previous.has(id)))return false;
      selectedTextPages.current=next;
      return true;
    };
    const selectionChanged = () => {
      if (!textGesture.current && syncSelectedPages()) measure();
    };
    const release = () => {
      clearTimeout(releaseTimer);
      // Native document listeners finish gathering selected glyphs first.
      releaseTimer = setTimeout(() => {
        textGesture.current=false;syncSelectedPages();setActivePage(null);measure();
      }, 0);
    };
    document.addEventListener("pointerup", release);
    document.addEventListener("pointercancel", release);
    document.addEventListener("selectionchange", selectionChanged);
    return () => {
      clearTimeout(releaseTimer);document.removeEventListener("pointerup", release);
      document.removeEventListener("pointercancel", release);
      document.removeEventListener("selectionchange", selectionChanged);
    };
  }, [measure]);
  useLayoutEffect(() => {
    textGesture.current=false;selectedTextPages.current.clear();measure();
  }, [props.tool, props.viewMode, props.interactionDisabled, props.pendingSignature, props.canvasParagraph, props.pages, props.adapter, measure]);
  useLayoutEffect(()=>{
    const host=hostRef.current;
    if(!host||props.viewMode!=="continuous"||props.tool!=="select"||props.interactionDisabled||props.pendingSignature||props.canvasParagraph)return;
    return registerPdfCopyViewport(host,()=>latest.current);
  },[props.viewMode,props.tool,props.interactionDisabled,props.pendingSignature,props.canvasParagraph,props.pages,props.adapter]);

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host || props.tool !== "highlight" || props.viewMode !== "continuous" || props.interactionDisabled || props.canvasParagraph) return;
    const unregister = registerHighlightViewport(host, (first, last, visibleRects) => {
      const owner = latest.current;
      const from = owner.pages.findIndex(page => page.id === first);
      const through = owner.pages.findIndex(page => page.id === last);
      if (from < 0 || through <= from || !visibleRects.has(first) || !visibleRects.has(last)) return;
      const request = {};
      pendingHighlight.current = request;
      const isCurrent = () => {
        const current = latest.current;
        return pendingHighlight.current === request && current.pages === owner.pages && current.adapter === owner.adapter
          && current.tool === "highlight" && current.viewMode === "continuous" && !current.interactionDisabled && !current.canvasParagraph;
      };
      const complete = async () => {
        const changes: PageHighlight[] = [];
        for (let index = from; index <= through; index++) {
          const page = owner.pages[index];
          if (!pageAllows(page, "annotate") || !pageAllows(page, "copyContent")) continue;
          let rects = visibleRects.get(page.id);
          if (rects === undefined) {
            const text = await readSearchPageText(owner.adapter, page.sourceId, page.pageIndex);
            if (!isCurrent()) return;
            const characters = page.crop ? selectableTextSpans(text).flatMap(span =>
              rectVisibleOnPage({...span, width: Math.max(.001, span.width), height: Math.max(.001, span.height)}, page)
                ? text.characters.slice(span.start, span.end) : []) : text.characters;
            rects = mergeHighlightCharacters(characters, text.intrinsicRotation);
          }
          if (rects.length) changes.push({pageId:page.id, rects});
        }
        if (changes.length && isCurrent()) latest.current.onHighlight?.(changes);
      };
      void complete().catch(error => {
        if (isCurrent()) latest.current.onHighlightError?.(`Couldn’t finish the highlight. ${error instanceof Error ? error.message : String(error)}`);
      }).finally(() => {
        if (pendingHighlight.current === request) pendingHighlight.current = null;
      });
    });
    return () => {pendingHighlight.current = null; unregister();};
  }, [props.tool, props.viewMode, props.interactionDisabled, props.canvasParagraph]);

  // A single-page offset cannot be reused in a continuous document.
  const openingPosition = useRef(props.initialScrollPosition).current;
  const restoreRawPosition = useRef(!openingPosition?.viewMode || openingPosition.viewMode === props.viewMode).current;
  const restoreInNewLayout = useRef(!restoreRawPosition);
  const lastNavigation = useRef<string | null>(openingPosition && restoreRawPosition && props.navigationRequest
    ? props.navigationRequest.pageId + ":" + props.navigationRequest.revision : null);
  useLayoutEffect(() => {
    const host = hostRef.current;
    if (host && openingPosition && restoreRawPosition) {
      host.scrollTop = openingPosition.top;
      host.scrollLeft = openingPosition.left;
      lastScroll.current = { top: host.scrollTop, time: performance.now() };
      measure();
    }
  }, []);
  const previousMode = useRef(props.viewMode);
  useLayoutEffect(() => {
    const request = props.navigationRequest;
    const token = request ? `${request.pageId}:${request.revision}` : null;
    const modeChanged = previousMode.current !== props.viewMode;
    const restoringLayout = restoreInNewLayout.current;
    const goToSelectedPage = modeChanged || restoringLayout;
    previousMode.current = props.viewMode;
    if (!goToSelectedPage && (!request || token === lastNavigation.current)) return;
    const targetId = goToSelectedPage ? props.selectedPageId : request?.pageId;
    const target = slots.current.get(targetId ?? "");
    const host = hostRef.current;
    if (!target || !host) return;
    restoreInNewLayout.current = false;
    lastNavigation.current = token;
    const rect = target.getBoundingClientRect();
    const viewport = host.getBoundingClientRect();
    const page = props.pages.find((item) => item.id === targetId);
    const matchRect = !goToSelectedPage ? request?.rect : undefined;
    const savedLocation = restoringLayout ? openingPosition?.location : modeChanged ? props.layoutReadingLocation : undefined;
    const savedPoint = savedLocation?.pageId===targetId ? savedLocation?.point : undefined;
    const anchor = savedPoint&&Number.isFinite(savedPoint.x)&&Number.isFinite(savedPoint.y)
      ? savedPoint : goToSelectedPage ? undefined : request?.point;
    if(page&&anchor){
      const point=toDisplayPoint(anchor,page.width,page.height,page.rotation),scale=props.zoom/100,visible=pageVisibleRect(page);
      host.scrollLeft=Math.max(0,host.scrollLeft+rect.left-viewport.left+(page.crop?Math.max(0,Math.min(visible.width,point.x-visible.x)):point.x)*scale-viewport.width/2);
      host.scrollTop=Math.max(0,host.scrollTop+rect.top-viewport.top+(page.crop?Math.max(0,Math.min(visible.height,point.y-visible.y)):point.y)*scale-viewport.height/2);
    } else if (page && matchRect) {
      const start = toDisplayPoint({ x: matchRect.x, y: matchRect.y }, page.width, page.height, page.rotation);
      const end = toDisplayPoint({ x: matchRect.x + matchRect.width, y: matchRect.y + matchRect.height }, page.width, page.height, page.rotation);
      const scale = props.zoom / 100,visible=pageVisibleRect(page);
      const width = Math.abs(end.x - start.x) * scale, height = Math.abs(end.y - start.y) * scale;
      host.scrollLeft = Math.max(0, host.scrollLeft + rect.left - viewport.left + Math.max(0,Math.min(visible.width,Math.min(start.x, end.x)-visible.x)) * scale - Math.max(24, (viewport.width - width) / 2));
      host.scrollTop = Math.max(0, host.scrollTop + rect.top - viewport.top + Math.max(0,Math.min(visible.height,Math.min(start.y, end.y)-visible.y)) * scale - Math.max(24, (viewport.height - height) / 2));
    } else host.scrollTop += rect.top - viewport.top - 38;
    navigationPosition.current = targetId ? {pageId:targetId,top:host.scrollTop,left:host.scrollLeft} : null;
    lastScroll.current = { top: host.scrollTop, time: performance.now() };
    resumeGlyphs();
    measure();
    if(request?.focusPage&&!goToSelectedPage)target.focus({preventScroll:true});
    if(request&&!goToSelectedPage)props.onNavigationComplete?.(request,captureView());
  }, [props.navigationRequest, props.selectedPageId, props.pages, props.viewMode, props.zoom, props.layoutReadingLocation, measure, captureView, resumeGlyphs]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey) return;
      event.preventDefault();
      const current = latest.current;
      if (current.interactionDisabled || event.deltaY === 0) return;
      const nextZoom = Math.max(50, Math.min(200, current.zoom + (event.deltaY < 0 ? 10 : -10)));
      if (nextZoom === current.zoom) return;
      const nearest = nearestPageAtY(current, slots.current, event.clientY);
      if (nearest) {
        zoomAnchor.current = { pageId: nearest.id, x: (event.clientX - nearest.rect.left) / nearest.rect.width, y: (event.clientY - nearest.rect.top) / nearest.rect.height, clientX: event.clientX, clientY: event.clientY };
      }
      current.onZoomChange(nextZoom);
    };
    host.addEventListener("wheel", onWheel, { passive: false });
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => measure());
    observer?.observe(host);
    return () => { host.removeEventListener("wheel", onWheel); observer?.disconnect(); };
  }, [measure]);

  return <main ref={hostRef} className="viewport document-viewport" aria-label="Document" onScroll={(event) => {
    const position={top:event.currentTarget.scrollTop,left:event.currentTarget.scrollLeft};
    const navigation=navigationPosition.current;
    const navigated=!!navigation&&navigation.top===position.top&&navigation.left===position.left;
    if(!navigated)navigationPosition.current=null;
    const previousScroll = lastScroll.current;
    const distance = Math.abs(position.top - previousScroll.top);
    if (distance > 0) {
      const now = performance.now();
      lastScroll.current = { top: position.top, time: now };
      const fast = distance >= 120 || (distance >= 24 && distance >= (now - previousScroll.time) * FAST_SCROLL_PX_PER_MS);
      // Keep raster prefetch and page tracking live while skipping glyph work
      // for pages that only pass through the viewport during a scroll burst.
      if (props.viewMode === "continuous" && !navigated && !textGesture.current && (fast || glyphSettleTimer.current !== undefined)) {
        clearTimeout(glyphSettleTimer.current);
        glyphSettleTimer.current = setTimeout(() => {
          glyphSettleTimer.current = undefined;
          measure();
        }, GLYPH_SCROLL_SETTLE_MS);
      }
    }
    const bestPage=measure(!navigated);
    if(props.onScrollPositionChange){
      const pageId=navigated?navigation.pageId:bestPage;
      const location=pageId?captureView(pageId):null;
      props.onScrollPositionChange({...position,viewMode:props.viewMode,...(location?{location}:{})});
    }
  }}
    onPointerDownCapture={(event) => {
      pendingHighlight.current = null;
      if (props.interactionDisabled) return;
      textGesture.current = !!(event.target as Element).closest('[data-selectable="true"]');
      if (textGesture.current && glyphSettleTimer.current !== undefined) {
        resumeGlyphs();
        measure();
      }
      const page = (event.target as Element).closest<HTMLElement>("[data-page-id]");
      if (page) setActivePage(page.dataset.pageId ?? null);
    }}
    onPointerUpCapture={() => { if (!textGesture.current) setActivePage(null); }} onPointerCancelCapture={() => { if (!textGesture.current) setActivePage(null); }} onLostPointerCapture={() => { if (!textGesture.current) setActivePage(null); }}>
    <div className="document-pages">
      {renderedPages.map((page,index) => {
        const dimensions = pageVisibleRect(page);
        const pageNumber = linkPageNumbers.byId.get(page.id) ?? index + 1;
        const entryOrigin=props.textEntry?.pageId===page.id?props.textEntry.opener:undefined;
        const mounted = !!entryOrigin || props.canvasImage?.pageId===page.id || props.canvasParagraph?.pageId===page.id || nearby.has(page.id) || activePage === page.id || props.viewMode === "single";
        return <div key={page.id} className="document-page" data-page-id={page.id} aria-label={`Page ${pageNumber} container`} tabIndex={-1}
          ref={(element) => { if (element) slots.current.set(page.id, element); else slots.current.delete(page.id); }}
          style={{ display:props.viewMode==="single"&&page.id!==(props.selectedPageId??props.pages[0]?.id)?"none":undefined, width: dimensions.width * props.zoom / 100, height: dimensions.height * props.zoom / 100 }}>
          {mounted ? <PageView textEntryOrigin={entryOrigin} editedParagraphBounds={props.editedParagraph?.pageId===page.id&&props.editedParagraph.sourceId===page.sourceId?props.editedParagraph.bounds:undefined} canvasParagraph={props.canvasParagraph?.pageId===page.id?props.canvasParagraph:undefined} paragraphEditingActive={!!props.canvasParagraph} canvasImage={props.canvasImage?.pageId===page.id?props.canvasImage:undefined} imageEditingActive={!!props.canvasImage} adapter={props.adapter} page={page} pageNumber={pageNumber} zoom={props.zoom} tool={props.tool}
            allowTextSelection={props.viewMode==="single"||textReady.has(page.id)}
            renderPriority={props.viewMode==="single"||page.id===props.selectedPageId?"selected":"prefetch"}
            onFollowPageLink={props.onFollowPageLink} linkDestinationPageNumber={link=>link.target.pageIndex===page.pageIndex?linkPageNumbers.byId.get(page.id)??null:linkPageNumbers.bySource.get(page.sourceId)?.get(link.target.pageIndex)??null}
            formSelectedAnnotationIndex={props.formSelection?.pageId===page.id?props.formSelection.annotationIndex:undefined} formDirty={props.formDirty} onFormAnchor={props.onFormAnchor} onSelectPageFormField={field=>props.onSelectFormField?.(page,field)}
            nativeComments={props.nativeNotes?.get(page.sourceId)} onOpenPageComment={note=>props.onOpenNativeComment?.(page.id,note)} onMovePageComment={props.onMoveNativeComment?(note,position)=>props.onMoveNativeComment!(page,note,position):undefined}
            searchMatches={searchByPage.get(page.id)} activeSearchMatchId={props.activeSearchMatchId}
            selectedOverlayId={page.id === props.selectedPageId ? props.selectedOverlayId : null}
            imageAspectLocked={props.imageAspectLocked} onTransformImage={props.onTransformPageImage?(before,after)=>props.onTransformPageImage?.(page.id,before,after):undefined}
            pendingImage={props.pendingImagePlacement?.target.pageId===page.id?props.pendingImagePlacement.image:null} onMoveImage={props.onMoveImage} onPlaceImage={props.onPlaceImage}
            pendingSignature={props.pendingSignature} drawColor={props.penColor} drawWidth={props.penWidth} interactionDisabled={props.interactionDisabled||!!props.canvasParagraph}
            onActivate={() => props.onSelectPage(page.id)}
            onSelectOverlay={(id) => props.onSelectOverlay(page.id, id)}
            onAddText={(point) => props.onAddText(page.id, point)}
            onAddTextArea={rect=>props.onAddTextArea?.(page.id,rect)} onResizeTextArea={(id,rect)=>props.onResizeTextArea?.(page.id,id,rect)}
            onEditImage={image=>props.onEditImage?.(page.id,image)}
            onEditText={(run) => props.onEditText?.(page.id, run)}
            onPlaceSignature={(point) => props.onPlaceSignature(page.id, point)}
            onMoveOverlay={(id, x, y, phase) => props.onMoveOverlay(page.id, id, x, y, phase)}
            onHighlight={(rects) => props.onHighlight?.([{pageId:page.id,rects}])}
            onAddComment={(point) => props.onAddComment?.(page.id, point)}
            onDraw={(path) => props.onDraw(page.id, path)} />
            : <div className="page-placeholder" aria-label={`Page ${pageNumber} preview`} />}
        </div>;
      })}
    </div>
  </main>;
}
