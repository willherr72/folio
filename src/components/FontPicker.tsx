import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Check, LoaderCircle, Search, Type, Upload } from "lucide-react";
import type { TextOverlay } from "../editor/types";
import { useShapedText } from "../editor/shaped-text";
import { PreparedOverlayInk } from "./TextOverlayPresentation";
import { Modal } from "./Modal";
import { sourceFontNameKey } from "../editor/source-font-name";
import { acquireFontInOrder, customTextError, ensureCustomFont, flushFontReleases, fontApi, fontFamily, holdCustomFont, type FontInfo, type InstalledFont } from "../editor/custom-fonts";
import "./release-dialogs.css";
import "./font-picker.css";

interface FontPickerProps {
  text: string;
  textErrorMessage?: string;
  shaping?: TextOverlay["shaping"];
  area?: TextOverlay["area"];
  fontSize?: number;
  title?: string;
  description?: string;
  currentFontId?: string;
  sourceFontName?: string;
  previewSourceMatch?: boolean;
  onChoose(info: FontInfo): void;
  onClose(): void;
}
type Choice = { kind: "installed"; font: InstalledFont } | { kind: "import" } | { kind: "current"; id: string };
const sampleEncoder = new TextEncoder();
const MAX_FONT_SAMPLE_BYTES = 4096;
interface TemporaryFont { info: FontInfo; releaseLease(releaseIfUnowned?: boolean): Promise<void>; transferred?: boolean; release?: Promise<void> }
function dispose(font: TemporaryFont | null) {
  if (!font || font.transferred) return Promise.resolve();
  return font.release ??= font.releaseLease();
}
function styleName(info: FontInfo) {
  const weight = info.weight >= 800 ? "Extra bold" : info.weight >= 700 ? "Bold" : info.weight >= 600 ? "Semibold" : info.weight >= 500 ? "Medium" : info.weight <= 300 ? "Light" : "Regular";
  return `${weight}${info.italic ? " · Italic" : ""}`;
}

export function FontPicker({ text, textErrorMessage, shaping, area, fontSize = 24, title = "Choose a font", description = "Preview an installed font or import your own. The selected font is included when you save your PDF.", currentFontId, sourceFontName, previewSourceMatch = false, onChoose, onClose }: FontPickerProps) {
  const [fonts, setFonts] = useState<InstalledFont[] | null>(null);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<FontInfo | null>(null);
  const [selectedInstalledId, setSelectedInstalledId] = useState<string | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [applied, setApplied] = useState(false);
  const active = useRef(false), running = useRef(false), applying = useRef(false), version = useRef(0);
  const pending = useRef<(Choice & { version: number }) | null>(null);
  const previewFont = useRef<TemporaryFont | null>(null), loadingFont = useRef<TemporaryFont | null>(null);
  const searchRef = useRef<HTMLInputElement>(null), listRef = useRef<HTMLUListElement>(null);
  const searched = useRef(false);
  const catalogSample = useRef<string | undefined>(undefined);
  const catalogOpened = useRef(false);
  const initialText = useRef(text);
  const openingVersion = useRef(0);
  const latestText = useRef(text);
  latestText.current = text;
  const latestTextError=useRef(textErrorMessage);latestTextError.current=textErrorMessage;
  const latestShaping = useRef(shaping);
  latestShaping.current = shaping;
  const latestArea = useRef(area);
  latestArea.current = area;
  const labelId = useId();
  const sourceKey = sourceFontNameKey(sourceFontName);
  const sampleText = area ? text.replace(/\r\n/g, "\n") : text;
  const sample = !shaping && sampleText.length <= MAX_FONT_SAMPLE_BYTES && sampleText.trim()
    && sampleEncoder.encode(sampleText).length <= MAX_FONT_SAMPLE_BYTES ? sampleText : undefined;
  const coverage = (font: InstalledFont) => sample !== undefined && catalogSample.current === sample ? font.coversSample : undefined;
  const selectable = (font: InstalledFont) => font.supported && coverage(font) !== false;
  const matchesSource = (font:InstalledFont) => selectable(font) && !!sourceKey && sourceFontNameKey(font.name) === sourceKey;

  const discard = () => {
    const previous = previewFont.current;
    previewFont.current = null;
    void dispose(previous);
    void dispose(loadingFont.current);
  };
  const cancel = () => {
    if (!active.current) return;
    active.current = false;
    version.current++;
    pending.current = null;
    discard();
    onClose();
  };

  // Keep one native load in flight. Rapid selections replace the queued choice;
  // stale results are released before the next font is loaded.
  const processChoices = async () => {
    if (running.current) return;
    running.current = true;
    try {
      while (active.current && pending.current) {
        const choice = pending.current;
        pending.current = null;
        await acquireFontInOrder(async () => {
          let owned: TemporaryFont | null = null;
          const isCurrent = () => active.current && choice.version === version.current;
          try {
            await flushFontReleases();
            if (!isCurrent()) return;
            const info = choice.kind === "installed" ? await fontApi.loadInstalled(choice.font.id)
              : choice.kind === "current" ? await fontApi.info(choice.id) : await fontApi.importFont();
            if (!info) return;
            owned = { info, releaseLease: holdCustomFont(info.id) };
            if (!isCurrent()) return;
            loadingFont.current = owned;
            const problem = customTextError(info, latestArea.current ? latestText.current.replace(/\r\n/g, "\n") : latestText.current, !!latestShaping.current);
            if (problem) throw new Error(latestTextError.current??problem);
            await ensureCustomFont(info.id, info);
            if (!isCurrent()) return;
            const previous = previewFont.current;
            previewFont.current = owned;
            loadingFont.current = null;
            setSelectedInstalledId(choice.kind === "installed" ? choice.font.id : null);
            setSelected(info);
            void dispose(previous);
          } catch (error) {
            if (isCurrent()) setError(error instanceof Error ? error.message : String(error));
          } finally {
            if (loadingFont.current === owned) loadingFont.current = null;
            if (previewFont.current !== owned) await dispose(owned);
            if (isCurrent()) setBusy(false);
          }
        });
      }
    } finally {
      running.current = false;
    }
  };
  const choose = (choice: Choice) => {
    if (!active.current || applying.current) return;
    if (choice.kind === "installed" && selectedInstalledId === choice.font.id && previewFont.current) {
      version.current++;
      pending.current = null;
      void dispose(loadingFont.current);
      setBusy(false);
      setError(null);
      return;
    }
    // Keep the checked face until its replacement passes coverage and loads.
    void dispose(loadingFont.current);
    pending.current = { ...choice, version: ++version.current };
    setBusy(true);
    setError(null);
    void processChoices();
  };

  useEffect(() => {
    active.current = true;
    openingVersion.current = version.current;
    return () => {
      active.current = false;
      version.current++;
      pending.current = null;
      discard();
    };
  }, []);
  useEffect(() => {
    let cancelled = false;
    setFonts(null);
    setCatalogError(null);
    void fontApi.listInstalled(sample).then(value => {
      if (cancelled) return;
      const firstCatalog = !catalogOpened.current;
      catalogOpened.current = true;
      catalogSample.current = sample;
      setFonts(value);
      // The catalog can arrive after the user has started searching or
      // importing a font. Only suggest a preview on an untouched picker.
      if (firstCatalog && previewSourceMatch && text === initialText.current && latestText.current === text
        && !currentFontId && !searched.current && version.current === openingVersion.current) {
        const [match, otherMatch] = value.filter(matchesSource);
        if (match && !otherMatch) choose({ kind:"installed", font:match });
      }
    }).catch(error => {
      if (!cancelled) { setFonts([]); setCatalogError(error instanceof Error ? error.message : String(error)); }
    });
    return () => { cancelled = true; };
  }, [sample]);
  useEffect(() => {
    if (currentFontId) choose({ kind: "current", id: currentFontId });
  }, [currentFontId]);

  const shaped = useShapedText(selected && shaping ? {
    type: "text", id: "font-preview", x: 0, y: 0, fontSize, color: "#222222",
    text, fontId: selected.id, shaping, area,
  } : undefined);
  const preparing = !!selected && !!shaping && (!shaped || shaped.status === "loading");
  const textProblem=selected ? customTextError(selected, area ? text.replace(/\r\n/g, "\n") : text, !!shaping) : null;
  const problem = (textProblem ? textErrorMessage??textProblem : null)
    ?? (shaped?.status === "error" ? shaped.error : null);
  const canPreview = selected && !problem && (!shaping || shaped?.status === "ready");
  const apply = () => {
    const owned = previewFont.current;
    if (!active.current || applying.current || busy || preparing || !owned || problem) return;
    // Transfer before calling the parent, which may synchronously unmount us.
    applying.current = true;
    owned.transferred = true;
    previewFont.current = null;
    try {
      onChoose(owned.info);
      void owned.releaseLease(false);
      if (active.current) setApplied(true);
    } catch (error) {
      owned.transferred = false;
      applying.current = false;
      if (active.current) {
        previewFont.current = owned;
        setError(error instanceof Error ? error.message : String(error));
      } else void dispose(owned);
    }
  };
  const filtered = fonts?.filter(font => font.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const rank = (font: InstalledFont) => matchesSource(font) ? 0 : coverage(font) === true ? 1 : coverage(font) === false ? 3 : 2;
  const visible = filtered?.sort((a, b) => rank(a) - rank(b));
  const tabStop = visible?.find(font => selectable(font) && font.id === focusedId)?.id ?? visible?.find(selectable)?.id;
  const navigateFonts = (event: KeyboardEvent<HTMLUListElement>) => {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    const buttons = Array.from(listRef.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []);
    if (!buttons.length) return;
    event.preventDefault();
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1
      : Math.max(0, Math.min(buttons.length - 1, index + (event.key === "ArrowDown" ? 1 : -1)));
    buttons[next].focus();
  };

  return <Modal title={title} description={description} onClose={cancel} initialFocusRef={searchRef} className="release-dialog font-picker">
    <div className="font-picker-body">
      {sourceFontName?.trim() && <p className="font-picker-source">Source PDF font: <strong>{sourceFontName}</strong>. Name matches appear first. Check the PDF preview before applying; appearance can differ.</p>}
      <label className="font-picker-search">Search fonts
        <span><Search size={16} aria-hidden="true"/><input ref={searchRef} type="search" value={query} placeholder="Search installed fonts" onChange={event => {
          searched.current = true;
          setQuery(event.target.value);
        }}/></span>
      </label>
      <div className="font-picker-columns">
        <div className="font-picker-catalog">
          <div className="font-picker-section-heading"><h3 id={`${labelId}-list`}>Installed fonts</h3>{fonts && <span>{visible?.length} of {fonts.length}</span>}</div>
          <ul ref={listRef} className="font-picker-list" aria-labelledby={`${labelId}-list`} aria-busy={fonts === null} onKeyDown={navigateFonts}>
            {fonts === null ? <li className="font-picker-empty" role="status">Finding installed fonts…</li>
              : visible?.length ? visible.map((font, index) => {
                const covers = coverage(font);
                const reason = !font.supported ? font.reason ?? "This font format is not supported yet."
                  : covers === false ? "Missing characters from the selected text"
                  : covers === true ? "Covers the selected characters" : null;
                const match = matchesSource(font);
                const descriptionIds = [
                  match ? `${labelId}-match-${index}` : null,
                  reason ? `${labelId}-reason-${index}` : null,
                ].filter(Boolean).join(" ") || undefined;
                return <li className="font-picker-item" key={font.id}>
                <button type="button" disabled={!selectable(font) || applied} aria-pressed={selectedInstalledId === font.id}
                  aria-describedby={descriptionIds} tabIndex={font.id === tabStop ? 0 : -1}
                  onFocus={() => setFocusedId(font.id)} onClick={() => choose({ kind: "installed", font })}>
                  <span>{font.name}</span>{selectedInstalledId === font.id && <Check size={15} aria-hidden="true"/>}
                </button>
                {match && <p id={`${labelId}-match-${index}`}>Source name match</p>}
                {reason && <p id={`${labelId}-reason-${index}`}>{reason}</p>}
              </li>;
              }) : <li className="font-picker-empty">{catalogError ? "Installed fonts could not be loaded. You can still import a font file." : "No matching fonts. Try another name or import a font file."}</li>}
          </ul>
        </div>
        <div className="font-picker-preview-column">
          <div className="font-picker-section-heading"><h3>Preview</h3><span>Your text</span></div>
          <div className={`font-picker-preview-card${canPreview ? " has-font" : ""}`} aria-busy={busy || preparing}>
            {canPreview ? <>
              <div className="font-picker-face-info"><strong>{selected!.name}</strong><span>{styleName(selected!)}</span></div>
              {shaping && shaped?.result ? <div className="font-picker-sample" role="region" aria-label="Font preview">
                <svg role="img" aria-label={text} width="100%" height={Math.max(32, shaped.result.bounds.height + 8)} viewBox={`${shaped.result.bounds.x - 4} ${shaped.result.bounds.y - 4} ${Math.max(1, shaped.result.bounds.width) + 8} ${Math.max(1, shaped.result.bounds.height) + 8}`} preserveAspectRatio="xMinYMid meet">
                  <PreparedOverlayInk result={shaped.result} fontSize={fontSize}/>
                </svg>
              </div> : <div className="font-picker-sample" role="region" aria-label="Font preview" style={{ fontFamily: fontFamily(selected!.id), fontKerning: "none", fontVariantLigatures: "none", fontFeatureSettings: '\"kern\" 0, \"liga\" 0, \"clig\" 0', fontSynthesis: "none" }}>{text}</div>}
            </> : <div className="font-picker-placeholder">
              {busy || preparing ? <LoaderCircle size={26} className="font-picker-spinner" aria-hidden="true"/> : <Type size={28} aria-hidden="true"/>}
              <strong>{busy ? "Preparing preview…" : error || problem ? "Preview unavailable" : "Find the right font"}</strong>
              <p role={busy || preparing ? "status" : undefined}>{preparing ? "Preparing shaped text." : busy ? "Loading your selected font." : "Select a font to see your text here."}</p>
            </div>}
          </div>
        </div>
      </div>
      {(error || problem) && <p className="error-note font-picker-error" role="alert">{error || problem}</p>}
      {shaped?.status === "error" && shaped.retry && <button type="button" className="button" onClick={shaped.retry}>Retry preview</button>}
      {catalogError && <p className="error-note font-picker-error" role="alert">{catalogError}</p>}
    </div>
    <footer className="dialog-actions font-picker-actions">
      <button type="button" className="button font-picker-import" disabled={busy || applied} onClick={() => choose({ kind: "import" })}><Upload size={14} aria-hidden="true"/>Import font…</button>
      <button type="button" className="button" onClick={cancel}>Cancel</button>
      <button type="button" className="button primary" disabled={busy || preparing || !selected || !!problem || applied} onClick={apply}>Apply font</button>
    </footer>
  </Modal>;
}
