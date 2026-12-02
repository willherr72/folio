import { useRef } from "react";
import { Modal } from "./Modal";

interface ConfirmDialogProps {
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm(): void;
  onCancel(): void;
  onSave?(): void;
  saveLabel?: string;
}

export function ConfirmDialog({ title, description, confirmLabel, onConfirm, onCancel, onSave, saveLabel = "Save a copy and close" }: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  return <Modal title={title} description={description} onClose={onCancel} className="confirm-dialog" initialFocusRef={cancelRef}>
    <footer className="dialog-actions"><button ref={cancelRef} className="button" onClick={onCancel}>Keep editing</button>
      <button className={onSave ? "button" : "button primary"} onClick={onConfirm}>{confirmLabel}</button>
      {onSave&&<button className="button primary" onClick={onSave}>{saveLabel}</button>}
    </footer>
  </Modal>;
}
