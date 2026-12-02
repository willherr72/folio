import { useId, useLayoutEffect, useRef, type ReactNode, type RefObject, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";

interface ModalProps {
  title: string;
  children: ReactNode;
  onClose(): void;
  onEscape?(): void;
  onKeyDown?(event: KeyboardEvent<HTMLElement>): void;
  className?: string;
  description?: string;
  initialFocusRef?: RefObject<HTMLElement>;
  fallbackFocus?: ModalFocusOrigin | null;
  active?: boolean;
}

const focusableSelector = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';
type FocusTarget = HTMLElement | SVGElement;
const isFocusTarget = (element: Element | null): element is FocusTarget => element instanceof HTMLElement || element instanceof SVGElement;
const isAvailable = (element: FocusTarget) =>
  !element.matches(':disabled, input[type="hidden"]') && !element.closest('[hidden], [inert], [aria-hidden="true"]');
const dialogControls = (dialog: HTMLElement | null) =>
  Array.from(dialog?.querySelectorAll<HTMLElement>(focusableSelector) ?? []).filter(isAvailable);
export type ModalFocusOrigin = { target: FocusTarget; page: HTMLElement | null };

export function captureModalFocus(): ModalFocusOrigin | null {
  const target = document.activeElement;
  return isFocusTarget(target) ? { target, page: target.closest<HTMLElement>("[data-page-id]") } : null;
}

function focusTarget(target?: FocusTarget | null): boolean {
  if (!target || target === document.body || !target.isConnected || !isAvailable(target) || target.matches('[aria-disabled="true"]')) return false;
  target.focus({ preventScroll: true });
  return document.activeElement === target;
}

export function restoreFocusOrigin(origin?: ModalFocusOrigin | null): boolean {
  return focusTarget(origin?.target) || focusTarget(origin?.page);
}

export function Modal({ title, children, onClose, onEscape, onKeyDown, className = "", description, initialFocusRef, fallbackFocus, active = true }: ModalProps) {
  const dialogRef = useRef<HTMLElement>(null);
  const initialFocus = useRef(initialFocusRef);
  const openerRef = useRef<ModalFocusOrigin | null>(null);
  const compositionTarget = useRef<EventTarget | null>(null);
  const headingId = useId();
  const descriptionId = useId();

  useLayoutEffect(() => {
    if (!active) {
      compositionTarget.current = null;
      return;
    }
    openerRef.current ??= captureModalFocus();
    const previousFocus = openerRef.current;
    const dialog = dialogRef.current;
    const focusInside = () => {
      const preferred = initialFocus.current?.current;
      const target = preferred && dialog?.contains(preferred) && isAvailable(preferred)
        ? preferred : dialogControls(dialog)[0] ?? dialog;
      target?.focus();
    };
    focusInside();
    const background = Array.from(document.body.children)
      .filter((element): element is HTMLElement => element instanceof HTMLElement && element !== dialog?.parentElement)
      .map((element) => ({ element, inert: element.getAttribute("inert") }));
    background.forEach(({ element }) => element.setAttribute("inert", ""));
    const retainFocus = (event: FocusEvent) => {
      if (event.target instanceof Node && !dialog?.contains(event.target)) focusInside();
    };
    document.addEventListener("focusin", retainFocus);
    return () => {
      document.removeEventListener("focusin", retainFocus);
      background.forEach(({ element, inert }) => {
        if (inert === null) element.removeAttribute("inert");
        else element.setAttribute("inert", inert);
      });
      // React removes the dialog and re-enables its opener during this commit.
      queueMicrotask(() => {
        if (dialog?.isConnected) return;
        const active = document.activeElement;
        if (isFocusTarget(active) && active !== document.body && active.isConnected) return;
        if (restoreFocusOrigin(previousFocus) || restoreFocusOrigin(fallbackFocus)) return;
        const fallback = background.flatMap(({ element }) => Array.from(element.querySelectorAll(focusableSelector)).filter(isFocusTarget));
        fallback.some(focusTarget);
      });
    };
  }, [active, fallbackFocus]);

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (!active) return;
    event.stopPropagation();
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === "Escape") { event.preventDefault(); if(!event.repeat)(onEscape??onClose)(); return; }
    if (event.key !== "Tab") { onKeyDown?.(event); return; }
    const elements = dialogControls(dialogRef.current);
    const first = elements[0];
    const last = elements[elements.length - 1];
    if (!first) { event.preventDefault(); dialogRef.current?.focus(); }
    else if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
      event.preventDefault(); last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || document.activeElement === dialogRef.current)) {
      event.preventDefault(); first.focus();
    }
  };

  return createPortal(
    <div className="modal-backdrop" hidden={!active} style={active ? undefined : {display: "none"}} onPointerDown={(event) => { if (active && event.target === event.currentTarget) onClose(); }}>
      <section ref={dialogRef} className={`modal-dialog ${className}`} role="dialog" aria-modal="true" aria-labelledby={headingId}
        aria-describedby={description ? descriptionId : undefined} tabIndex={-1} onKeyDown={handleKeyDown}
        onCompositionStartCapture={event=>{if(active)compositionTarget.current=event.target;}}
        onCompositionEndCapture={event=>{if(compositionTarget.current===event.target)compositionTarget.current=null;}}
        onBlurCapture={event=>{if(compositionTarget.current===event.target)compositionTarget.current=null;}}
        onKeyDownCapture={event=>{
          // Keep input and modal shortcuts from claiming unmarked IME keys.
          // The browser can still perform its default composition action.
          if(active&&compositionTarget.current===event.target)event.stopPropagation();
        }}>
        <header className="modal-heading"><h2 id={headingId}>{title}</h2>{description && <p id={descriptionId}>{description}</p>}</header>
        {children}
      </section>
    </div>, document.body,
  );
}
