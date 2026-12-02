import {useLayoutEffect,useRef,useState} from "react";
import {Modal} from "./Modal";
import "./release-dialogs.css";

interface Props {
  current: number;
  total: number;
  labels?: readonly (string | undefined)[];
  onGo(index: number): void;
  onClose(): void;
}

const MATCHES_PER_VIEW = 12;

export function PageJumpDialog({current,total,labels,onGo,onClose}:Props){
  const [number, setNumber] = useState(String(current + 1));
  const [label, setLabel] = useState(labels?.[current] ?? "");
  const [byLabel, setByLabel] = useState(false);
  const [error, setError] = useState("");
  const [matches, setMatches] = useState<number[]>([]);
  const [matchOffset, setMatchOffset] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const firstMatch = useRef<HTMLButtonElement>(null);
  const hasLabels = labels?.some(Boolean);
  useLayoutEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, [byLabel]);
  useLayoutEffect(() => {
    firstMatch.current?.focus();
  }, [matches, matchOffset]);

  const clearFeedback = () => {
    setError("");
    setMatches([]);
    setMatchOffset(0);
  };

  const go = () => {
    if (byLabel) {
      const trimmed = label.trim();
      const exact: number[] = [];
      const fallback: number[] = [];
      if (label) labels?.forEach((item, index) => {
        if (item === label) exact.push(index);
        else if (trimmed && item?.trim() === trimmed) fallback.push(index);
      });
      const found = exact.length ? exact : fallback;
      clearFeedback();
      if (!found.length) setError("No page has that label.");
      else if (found.length === 1) onGo(found[0]);
      else setMatches(found);
      return;
    }
    const page = Number(number);
    if (!/^[1-9]\d*$/.test(number) || !Number.isSafeInteger(page) || page > total) {
      setError(`Enter a page number from 1 to ${total}.`);
    } else onGo(page - 1);
  };

  return <Modal title="Go to page" className="release-dialog" onClose={onClose} initialFocusRef={input}>
    <form noValidate onSubmit={event => { event.preventDefault(); go(); }}>
      <div className="release-form bookmark-form">
        <label>{byLabel ? "Page label" : "Page number"}
          <input ref={input} type={byLabel ? "text" : "number"} min={byLabel ? undefined : 1} max={byLabel ? undefined : total}
            value={byLabel ? label : number} onFocus={event => event.currentTarget.select()} onChange={event => {
              (byLabel ? setLabel : setNumber)(event.target.value);
              clearFeedback();
            }} aria-invalid={!!error}/>
        </label>
        {hasLabels && <label className="page-label-choice"><input type="checkbox" checked={byLabel} onChange={event => {
          setByLabel(event.target.checked);
          clearFeedback();
        }}/>Go by page label</label>}
        {error && <p role="alert" className="error-note">{error}</p>}
        {matches.length > 1 && <div className="page-label-matches" role="group" aria-label="Pages with this label">
          <p role="status">{matches.length > MATCHES_PER_VIEW
            ? `Showing ${matchOffset + 1}–${Math.min(matches.length, matchOffset + MATCHES_PER_VIEW)} of ${matches.length} matching pages.`
            : `${matches.length} pages have this label. Choose a page.`}</p>
          <div className="page-label-match-grid">
            {matches.slice(matchOffset, matchOffset + MATCHES_PER_VIEW).map((page, index) =>
              <button key={page} ref={index === 0 ? firstMatch : undefined} className="button" type="button" onClick={() => onGo(page)}>
                Page {page + 1}
              </button>)}
          </div>
          {matches.length > MATCHES_PER_VIEW && <div className="page-label-match-controls">
            <button className="button" type="button" disabled={matchOffset === 0}
              onClick={() => setMatchOffset(matchOffset - MATCHES_PER_VIEW)}>Previous matches</button>
            <button className="button" type="button" disabled={matchOffset + MATCHES_PER_VIEW >= matches.length}
              onClick={() => setMatchOffset(matchOffset + MATCHES_PER_VIEW)}>Next matches</button>
          </div>}
        </div>}
      </div>
      <div className="dialog-actions">
        <button className="button" type="button" onClick={onClose}>Cancel</button>
        <button className="button primary" type="submit">Go</button>
      </div>
    </form>
  </Modal>;
}
