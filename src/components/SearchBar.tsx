import { useLayoutEffect, useRef } from "react";
import { ChevronDown, ChevronUp, Search, X } from "lucide-react";
import "./search.css";
import {DEFAULT_SEARCH_OPTIONS} from "../editor/search-matching";
import { stepSearchIndex, type SearchProgress } from "../editor/search";
import type {PageSearchOptions} from "../editor/types";

export interface SearchBarProps {
  query: string;
  onQueryChange(query: string): void;
  index: number;
  total: number;
  searching: boolean;
  progress?: SearchProgress;
  error: string | null;
  hasText: boolean;
  options?:PageSearchOptions;
  onOptionsChange?(options:PageSearchOptions):void;
  focusRequest?:number;
  onNext(): void;
  onPrevious(): void;
  onClose(): void;
  onRetry?(): void;
  onShowResults?(): void;
  onReplace?():void;
  onReplaceMatch?():void;
}

export function SearchBar({ query, onQueryChange, index, total, searching, progress, error, hasText, options=DEFAULT_SEARCH_OPTIONS,onOptionsChange,focusRequest=0,onNext, onPrevious, onClose,onRetry,onShowResults,onReplace,onReplaceMatch }: SearchBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const navigationPending = !total || (searching && index >= total);
  const previousEnabled = stepSearchIndex(index, total, searching, -1) !== undefined;
  const nextEnabled = stepSearchIndex(index, total, searching, 1) !== undefined;
  useLayoutEffect(() => { inputRef.current?.focus(); inputRef.current?.select(); }, [focusRequest]);
  const position = `${Math.max(0, Math.min(index, total - 1)) + 1} of ${total}`;
  const progressLabel = progress?.retrying ? "Pages retried" : "Pages checked";
  let status = hasText ? "No matches" : "No searchable text";
  if (!query.trim()) status = "Find words or phrases";
  else if (searching) {
    const found = navigationPending ? `${total} found` : `${position} found`;
    const activity = progress?.retrying ? "Retrying…" : "Searching…";
    status = total ? `${found} · ${activity}` : activity;
  } else if (total) status = position;
  else if (error) status = "Search incomplete";
  return <section className="search-bar" aria-label="Document search" onKeyDown={(event) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) {event.stopPropagation();return;}
    if(event.ctrlKey&&!event.metaKey&&!event.altKey&&event.key==="Tab")return;
    if((event.ctrlKey||event.metaKey)&&!event.altKey&&event.key.toLowerCase()==="s")return;
    event.stopPropagation();
    if ((event.ctrlKey||event.metaKey)&&!event.altKey&&event.key.toLowerCase()==="f") {event.preventDefault();inputRef.current?.focus();inputRef.current?.select();}
    else if (onReplace&&(event.ctrlKey||event.metaKey)&&!event.altKey&&event.key.toLowerCase()==="h") {event.preventDefault();onReplace();}
    else if (event.key === "Escape") { event.preventDefault(); onClose(); }
    else if (!event.ctrlKey && !event.metaKey && !event.altKey &&
      (event.key === "F3" || (event.key === "Enter" && event.target === inputRef.current))) {
      event.preventDefault();
      if (event.shiftKey && previousEnabled) onPrevious();
      else if (!event.shiftKey && nextEnabled) onNext();
    }
  }}>
    <div className="search-controls"><Search size={16} aria-hidden="true" />
      <input ref={inputRef} type="search" aria-label="Find in document" placeholder="Find in document" value={query} onChange={(event) => onQueryChange(event.target.value)} />
      <span className="search-count" role="status" aria-live="polite">{status}</span>
      <button className="icon-button" aria-label="Previous match" title="Previous match (Shift+Enter or Shift+F3)" disabled={!previousEnabled} onClick={onPrevious}><ChevronUp size={17} /></button>
      <button className="icon-button" aria-label="Next match" title="Next match (Enter or F3)" disabled={!nextEnabled} onClick={onNext}><ChevronDown size={17} /></button>
      {onReplace&&<button type="button" aria-label="Replace text" title="Replace text (Ctrl+H)" onClick={onReplace}>Replace…</button>}
      <button className="icon-button" aria-label="Close search" title="Close search (Escape)" onClick={onClose}><X size={17} /></button>
    </div>
    {(onOptionsChange||onShowResults||onReplaceMatch)&&<div className="search-options">
      {onOptionsChange&&<>
        <label><input type="checkbox" checked={options.matchCase} onChange={event=>onOptionsChange({...options,matchCase:event.target.checked})}/>Match case</label>
        <label><input type="checkbox" checked={options.wholeWords} onChange={event=>onOptionsChange({...options,wholeWords:event.target.checked})}/>Whole words</label>
      </>}
      {onShowResults&&<button type="button" aria-haspopup="dialog" disabled={!total} onClick={onShowResults}>Results by page</button>}
      {onReplaceMatch&&<button type="button" disabled={navigationPending} onClick={onReplaceMatch}>Replace this match</button>}
    </div>}
    {progress && progress.total > 0 && <div className="search-progress">
      <progress aria-label={progressLabel} value={progress.completed} max={progress.total}/>
      <span aria-hidden="true">{progressLabel} {progress.completed} of {progress.total}</span>
    </div>}
    {error && <p className="search-error" role="alert">{error}</p>}
    {onRetry && <button type="button" className="button" onClick={() => {
      inputRef.current?.focus();
      onRetry();
    }}>Retry failed pages</button>}
  </section>;
}
