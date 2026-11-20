import { useEffect, useState, type KeyboardEvent } from "react";
import type { FolioAdapter } from "../editor/adapter";
import type { EditableTextRun, PagePlan, TextRuns } from "../editor/types";
import "./existing-text.css";
import {rectVisibleOnPage} from "../editor/geometry";
import {readExistingTextRuns} from "../editor/existing-text-cache";

interface ExistingTextLayerProps {
  adapter: FolioAdapter;
  page: PagePlan;
  disabled?: boolean;
  suspended?: boolean;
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

export function ExistingTextLayer({ adapter, page, disabled, suspended, onEditText }: ExistingTextLayerProps) {
  const key = `${page.sourceId}:${page.pageIndex}`;
  const inactive = disabled || suspended;
  const [state, setState] = useState<{ key: string; adapter: FolioAdapter; result?: TextRuns }>({ key, adapter });
  const [focused, setFocused] = useState<{ key: string; adapter: FolioAdapter; pageId: string; id: string; x: number; y: number } | null>(null);
  useEffect(() => {
    if (suspended) return;
    let active = true;
    const load = async () => {
      try {
        const result = await readExistingTextRuns(adapter,page.sourceId,page.pageIndex);
        if (active) setState({ key, adapter, result });
      } catch (error) {
        if (active) setState({ key, adapter, result: { runs: [], reason: error instanceof Error ? error.message : String(error) } });
      }
    };
    void load();
    return () => { active = false; };
  }, [adapter, key, page.sourceId, page.pageIndex, suspended]);
  const result = state.key === key && state.adapter === adapter ? state.result : undefined;
  const runs = result?.runs.filter(run => run.bounds.width > 0 && run.bounds.height > 0&&(!page.crop||rectVisibleOnPage(run.bounds,page))) ?? [];
  const remembered = focused?.pageId === page.id && focused.adapter === adapter ? focused : null;
  const focusedIndex = remembered?.key === key ? runs.findIndex(run => identity(run) === remembered.id) : -1;
  const tabStop = focusedIndex >= 0 ? focusedIndex : remembered && runs.length ? nearestRun(runs, remembered) : 0;
  const navigate = (event: KeyboardEvent<SVGRectElement>, index: number, run: EditableTextRun) => {
    if (inactive || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.nativeEvent.isComposing) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault(); event.stopPropagation();
      if (!event.repeat) onEditText?.(run);
      return;
    }
    let next: number;
    switch (event.key) {
      case "ArrowDown": case "ArrowRight": next = Math.min(index + 1, runs.length - 1); break;
      case "ArrowUp": case "ArrowLeft": next = Math.max(index - 1, 0); break;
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
  return <g className="existing-text-layer" role="group" aria-label="Existing PDF text" display={suspended ? "none" : undefined} aria-hidden={suspended || undefined} onPointerDown={event => event.stopPropagation()}>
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
    {message && <foreignObject x={(page.crop?.x??0)+12} y={(page.crop?.y??0)+12} width={Math.max(1, (page.crop?.width??page.width) - 24)} height={Math.max(1,Math.min(120, (page.crop?.height??page.height) - 24))} pointerEvents="none">
      <div className="existing-text-cue" role="status">{message}</div>
    </foreignObject>}
  </g>;
}
