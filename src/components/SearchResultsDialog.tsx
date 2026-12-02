import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { SearchMatch } from "../editor/search";
import type { PagePlan } from "../editor/types";
import { Modal } from "./Modal";
import "./search.css";

interface Props {
  pages: readonly PagePlan[];
  matches: readonly SearchMatch[];
  activePageId?: string;
  searching: boolean;
  incomplete: boolean;
  onChoose(index: number): void;
  onClose(): void;
}

const ROWS_PER_VIEW = 16;
const filterText = (value: string) => value.trim().normalize("NFC").toLocaleLowerCase();

export function SearchResultsDialog({pages, matches, activePageId, searching, incomplete, onChoose, onClose}: Props) {
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const focusFirst = useRef(false);
  const [filter, setFilter] = useState("");
  const rows = useMemo(() => {
    const byPage = new Map<string, {index: number; count: number}>();
    matches.forEach(({pageId}, index) => {
      const row = byPage.get(pageId);
      if (row) row.count++;
      else byPage.set(pageId, {index, count: 1});
    });
    return pages.flatMap((page, index) => {
      const row = byPage.get(page.id);
      return row ? [{...row, pageId: page.id, number: index + 1, label: page.pageLabel}] : [];
    });
  }, [pages, matches]);
  const [offset, setOffset] = useState(() =>
    Math.floor(Math.max(0, rows.findIndex(row => row.pageId === activePageId)) / ROWS_PER_VIEW) * ROWS_PER_VIEW);
  const needle = filterText(filter);
  const filtered = needle ? rows.filter(row =>
    String(row.number) === needle || (row.label && filterText(row.label).includes(needle))) : rows;
  const start = Math.min(offset, Math.floor(Math.max(0, filtered.length - 1) / ROWS_PER_VIEW) * ROWS_PER_VIEW);
  const end = Math.min(filtered.length, start + ROWS_PER_VIEW);
  useLayoutEffect(() => {
    if (list.current) list.current.scrollTop = 0;
    if (focusFirst.current) {
      focusFirst.current = false;
      list.current?.querySelector("button")?.focus();
    }
  }, [start]);
  const changeView = (offset: number) => {
    focusFirst.current = true;
    setOffset(offset);
  };

  return <Modal title="Find results by page" className="search-results-dialog" initialFocusRef={input} onClose={onClose}>
    <div className="search-results-body">
      <label className="search-results-filter">Filter by page number or label
        <input ref={input} type="search" value={filter} onChange={event => {
          setFilter(event.target.value);
          setOffset(0);
        }}/>
      </label>
      <p className="search-results-summary" role="status">
        {filtered.length ? `Showing ${start + 1}–${end} of ${filtered.length} matching pages.` : "No matching pages for this filter."}
        {searching ? " Find is still searching." : incomplete ? " Some pages could not be searched." : ""}
      </p>
      <ul ref={list} className="search-results-pages" aria-label="Pages with matches">
        {filtered.slice(start, end).map(row => <li key={row.pageId}>
          <button type="button" className="button" aria-current={row.pageId === activePageId ? "page" : undefined}
            onClick={() => onChoose(row.index)}>
            <span>Page {row.number}{row.label && <> · <bdi>{row.label}</bdi></>}</span>
            <span>{row.count} {row.count === 1 ? "match" : "matches"}</span>
          </button>
        </li>)}
      </ul>
    </div>
    <div className="dialog-actions">
      {filtered.length > ROWS_PER_VIEW && <>
        <button type="button" className="button" disabled={start === 0}
          onClick={() => changeView(start - ROWS_PER_VIEW)}>Previous results</button>
        <button type="button" className="button" disabled={end >= filtered.length}
          onClick={() => changeView(start + ROWS_PER_VIEW)}>Next results</button>
      </>}
      <button type="button" className="button" onClick={onClose}>Close</button>
    </div>
  </Modal>;
}
