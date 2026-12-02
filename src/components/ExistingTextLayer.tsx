import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import type { FolioAdapter } from "../editor/adapter";
import type { AnnotationRect, EditableTextRun, PagePlan } from "../editor/types";
import "./existing-text.css";
import {rectVisibleOnPage,toDisplayPoint} from "../editor/geometry";
import {readExistingTextRuns,type ExistingTextInspection} from "../editor/existing-text-cache";

interface ExistingTextLayerProps {
  adapter: FolioAdapter;
  page: PagePlan;
  disabled?: boolean;
  suspended?: boolean;
  editedParagraphBounds?: AnnotationRect;
  textEntryOrigin?: HTMLButtonElement;
  onEditText?(run: EditableTextRun): void;
}

const identity = (run: EditableTextRun) => run.objectPath ? `form:${run.objectPath.join(".")}` : `text:${run.objectIndex}`;
const midline = (run: EditableTextRun) => run.bounds.y + run.bounds.height / 2;

function nearestRun(runs: EditableTextRun[], position: { x: number; y: number }) {
  let nearest = 0;
  let bestDistance = Infinity;
  for (const [index, run] of runs.entries()) {
    const distance = (run.bounds.x - position.x) ** 2 + (midline(run) - position.y) ** 2;
    if (distance < bestDistance) {
      nearest = index;
      bestDistance = distance;
    }
  }
  return nearest;
}

function verticalNeighbor(runs: EditableTextRun[], index: number, direction: 1 | -1, page: PagePlan) {
  const quarterTurn = page.rotation === 90 || page.rotation === 270;
  const displayed = (run: EditableTextRun) => {
    const { x, y, width, height } = run.bounds;
    const center = toDisplayPoint({ x: x + width / 2, y: y + height / 2 }, page.width, page.height, page.rotation);
    return { ...center, halfWidth: (quarterTurn ? height : width) / 2, halfHeight: (quarterTurn ? width : height) / 2 };
  };
  const from = displayed(runs[index]);
  let nearest = index;
  let bestDistance = Infinity;
  for (const [candidateIndex, run] of runs.entries()) {
    const to = displayed(run);
    const vertical = direction * (to.y - from.y);
    // Ignore small baseline and font-size differences between pieces on the same line.
    if (vertical <= Math.min(from.halfHeight, to.halfHeight)) continue;
    const horizontal = Math.max(0, Math.abs(to.x - from.x) - from.halfWidth - to.halfWidth);
    const distance = vertical * vertical + horizontal * horizontal;
    if (distance < bestDistance) {
      nearest = candidateIndex;
      bestDistance = distance;
    }
  }
  return nearest;
}

export function ExistingTextLayer({ adapter, page, disabled, suspended, editedParagraphBounds, textEntryOrigin, onEditText }: ExistingTextLayerProps) {
  const key = `${page.sourceId}:${page.pageIndex}`;
  const inactive = disabled || suspended;
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ key: string; adapter: FolioAdapter; attempt: number; result: ExistingTextInspection }>();
  const [focused, setFocused] = useState<{ key: string; adapter: FolioAdapter; pageId: string; id: string; x: number; y: number } | null>(null);
  const layer = useRef<SVGGElement>(null);
  const retryButton = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  const handledFocusRefresh = useRef(new WeakSet<NonNullable<typeof state>>());
  useEffect(() => {
    if (suspended) return;
    let active = true;
    const load = async () => {
      try {
        const result = await readExistingTextRuns(adapter,page.sourceId,page.pageIndex);
        if (!active) return;
        restoreFocus.current = result.inspectionError === undefined && document.activeElement === retryButton.current;
        setState({ key, adapter, attempt, result });
      } catch (error) {
        if (active) setState(previous=>({key,adapter,attempt,result:{
          runs:previous?.key===key&&previous.adapter===adapter?previous.result.runs:[],
          inspectionError:error instanceof Error ? error.message : String(error),
        }}));
      }
    };
    void load();
    return () => { active = false; };
  }, [adapter, key, page.sourceId, page.pageIndex, suspended, attempt]);
  const current = state?.key === key && state.adapter === adapter ? state : undefined;
  const result = current?.result;
  const retrying = !!current && current.attempt !== attempt;
  const inspectionFailed = result?.inspectionError !== undefined;
  useLayoutEffect(()=>{
    if(!restoreFocus.current)return;
    restoreFocus.current=false;
    if(inactive||document.activeElement!==document.body)return;
    const target=layer.current?.querySelector<SVGRectElement>("rect[tabindex='0']")??layer.current;
    target?.focus({preventScroll:true});
  },[result,inactive]);
  const runs = result?.runs.filter(run => run.bounds.width > 0 && run.bounds.height > 0&&(!page.crop||rectVisibleOnPage(run.bounds,page))) ?? [];
  const remembered = focused?.pageId === page.id && focused.adapter === adapter ? focused : null;
  const focusedIndex = remembered?.key === key ? runs.findIndex(run => identity(run) === remembered.id) : -1;
  const movedIndex = editedParagraphBounds && remembered && remembered.key !== key
    ? runs.findIndex(run => {
        const frame = editedParagraphBounds;
        return midline(run) >= frame.y && midline(run) <= frame.y + frame.height &&
          run.bounds.x < frame.x + frame.width && run.bounds.x + run.bounds.width > frame.x;
      })
    : -1;
  const tabStop = focusedIndex >= 0 ? focusedIndex : movedIndex >= 0 ? movedIndex
    : remembered && runs.length ? nearestRun(runs, remembered) : 0;
  useLayoutEffect(() => {
    if (inactive || !current || !remembered || remembered.key === key || handledFocusRefresh.current.has(current)) return;
    handledFocusRefresh.current.add(current);
    const container = layer.current?.closest("[data-page-id]");
    // The editor may restore focus to the page while its new text controls are still loading.
    if (container && document.activeElement === container && (!editedParagraphBounds || movedIndex >= 0)) {
      layer.current?.querySelector<SVGRectElement>("rect[tabindex='0']")?.focus({ preventScroll: true });
    }
  }, [current, inactive, key, remembered, editedParagraphBounds, movedIndex]);
  useLayoutEffect(() => {
    if (inactive || !result || !textEntryOrigin || document.activeElement !== textEntryOrigin) return;
    const target = layer.current?.querySelector<SVGRectElement>("rect[tabindex='0']") ?? retryButton.current ?? layer.current;
    target?.focus();
  }, [inactive, result, textEntryOrigin]);
  const navigate = (event: KeyboardEvent<SVGRectElement>, index: number, run: EditableTextRun) => {
    if (inactive || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.nativeEvent.isComposing) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault(); event.stopPropagation();
      if (!event.repeat) onEditText?.(run);
      return;
    }
    let next: number;
    switch (event.key) {
      case "ArrowDown": next = verticalNeighbor(runs, index, 1, page); break;
      case "ArrowUp": next = verticalNeighbor(runs, index, -1, page); break;
      case "ArrowRight": next = Math.min(index + 1, runs.length - 1); break;
      case "ArrowLeft": next = Math.max(index - 1, 0); break;
      case "Home": next = 0; break;
      case "End": next = runs.length - 1; break;
      default: return;
    }
    event.preventDefault(); event.stopPropagation();
    const target = event.currentTarget.parentElement?.children.item(next);
    if (next !== index && target instanceof SVGElement) target.focus();
  };
  const message = !result ? "Finding text…" : !runs.length
    ? result.reason ?? (adapter.prepareOcrPage?"No editable text on this page. Use Recognize text to make a scan searchable. The scanned lettering stays unchanged.":"No editable text on this page. Scanned pages need text recognition.") : undefined;
  return <g ref={layer} tabIndex={-1} className="existing-text-layer" role="group" aria-label="Existing PDF text" display={suspended ? "none" : undefined} aria-hidden={suspended || undefined} onPointerDown={event => event.stopPropagation()}>
    {runs.map((run,index) => <rect key={identity(run)} {...run.bounds} className={`existing-text-run${run.supported ? "" : " unsupported"}`}
      data-text-object={run.objectPath ? undefined : run.objectIndex} data-text-path={run.objectPath?.join(".")} role="button" tabIndex={!inactive && index === tabStop ? 0 : -1} aria-disabled={inactive || undefined}
      aria-label={`${run.supported ? "Edit text" : "Inspect unsupported text"}: ${run.text}`}
      onFocus={() => {
        if (!inactive) setFocused({ key, adapter, pageId: page.id, id: identity(run), x: run.bounds.x, y: midline(run) });
      }}
      onClick={event => { event.stopPropagation(); if (!inactive) { event.currentTarget.focus({ preventScroll: true }); onEditText?.(run); } }}
      onKeyDown={event => navigate(event,index,run)}>
      <title>{run.supported ? "Edit this text" : run.reason ?? "This text cannot be edited safely."}</title>
    </rect>)}
    {(inspectionFailed||message) && <foreignObject x={(page.crop?.x??0)+12} y={(page.crop?.y??0)+12} width={Math.max(1, (page.crop?.width??page.width) - 24)} height={Math.max(1,Math.min(120, (page.crop?.height??page.height) - 24))} pointerEvents="none">
      <div className="existing-text-cue">
        {inspectionFailed ? <>
          {retrying?<div role="status">Finding text…</div>:<div role="alert">Couldn’t finish finding text.{result?.inspectionError&&<> {result.inspectionError}</>}</div>}
          <button ref={retryButton} type="button" className="button existing-text-retry" disabled={inactive} aria-disabled={retrying||undefined}
            onClick={event=>{event.stopPropagation();if(!retrying&&!inactive)setAttempt(value=>value+1);}}>Retry finding text</button>
        </> : <div role="status">{message}</div>}
      </div>
    </foreignObject>}
  </g>;
}
