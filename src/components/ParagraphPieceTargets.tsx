import {useState, type KeyboardEvent} from "react";
import {MAX_PARAGRAPH_PIECES} from "../editor/paragraph-preview";
import type {AnnotationRect, EditableTextRun} from "../editor/types";

interface Props {
  runs: EditableTextRun[];
  selected: number[];
  enabled?: boolean;
  visibleBounds(bounds: AnnotationRect): AnnotationRect | null;
  onToggle(index: number): void;
}

export function ParagraphPieceTargets({runs, selected, enabled = true, visibleBounds, onToggle}: Props) {
  const [focused, setFocused] = useState<number>();
  const selectedIds = new Set(selected);
  const targets = runs.flatMap(run => {
    const bounds = visibleBounds(run.bounds);
    if (!bounds) return [];
    const pressed = selectedIds.has(run.objectIndex);
    return [{run, bounds, pressed, disabled: !enabled || (!pressed && selected.length >= MAX_PARAGRAPH_PIECES)}];
  });
  const available = targets.filter(target => !target.disabled);
  const tabStop = (available.find(({run}) => run.objectIndex === focused) ?? available.find(target => target.pressed) ?? available[0])?.run.objectIndex;

  const navigate = (event: KeyboardEvent<SVGRectElement>, index: number) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) onToggle(index);
      return;
    }
    const group = event.currentTarget.parentElement;
    if (!group) return;
    const pieces = Array.from(group.querySelectorAll<SVGRectElement>('rect[aria-disabled="false"]'));
    const current = pieces.indexOf(event.currentTarget);
    let next: number;
    switch (event.key) {
      case "ArrowDown": case "ArrowRight": next = Math.min(current + 1, pieces.length - 1); break;
      case "ArrowUp": case "ArrowLeft": next = Math.max(0, current - 1); break;
      case "Home": next = 0; break;
      case "End": next = pieces.length - 1; break;
      default: return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (next !== current) pieces[next]?.focus();
  };

  return <g role="group" aria-label="Paragraph text pieces" aria-description="Use arrow keys to move and Enter or Space to select or deselect a piece.">
    {targets.map(({run, bounds, pressed, disabled}) => <rect key={run.objectIndex} {...bounds}
      className={`paragraph-piece-target${pressed ? " selected" : ""}`} role="button"
      tabIndex={run.objectIndex === tabStop && !disabled ? 0 : -1}
      aria-label={`Select text piece: ${run.text}`} aria-pressed={pressed} aria-disabled={disabled}
      onFocus={() => { if (!disabled) setFocused(run.objectIndex); }}
      onClick={event => {
        event.stopPropagation();
        if (disabled) return;
        event.currentTarget.focus({preventScroll: true});
        onToggle(run.objectIndex);
      }}
      onKeyDown={event => { if (!disabled) navigate(event, run.objectIndex); }}/>) }
  </g>;
}
