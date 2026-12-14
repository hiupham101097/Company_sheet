import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

export function Modal({ isOpen, onClose, title, children, maxWidth = 'max-w-xl' }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const [hasOpened, setHasOpened] = useState(false);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen) {
      if (!dialog.open) dialog.showModal();
      setHasOpened(true);
      return;
    }

    if (dialog.open) dialog.close();
    const transitions = dialog.getAnimations();
    if (transitions.length === 0) {
      setHasOpened(false);
      return;
    }

    let reopened = false;
    Promise.allSettled(transitions.map(transition => transition.finished)).then(() => {
      if (!reopened) setHasOpened(false);
    });
    return () => { reopened = true; };
  }, [isOpen]);

  if (!isOpen && !hasOpened) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="workspace-dialog fixed inset-0 m-0 h-full w-full max-h-none max-w-none overflow-y-auto bg-transparent p-0 backdrop:bg-transparent"
    >
    <div className="flex min-h-full items-center justify-center p-3 sm:p-4 md:p-6">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/40"
        onClick={onClose}
      />

      {/* Modal Card */}
      <div
        className={`workspace-dialog-panel relative w-full ${maxWidth} bg-white rounded-2xl shadow-soft-xl border border-pastel-200 overflow-hidden z-10 flex flex-col max-h-[92vh] my-auto`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-3.5 sm:py-4 border-b border-pastel-100 bg-gradient-to-r from-pastel-50/90 to-white shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-2 h-5 rounded-full bg-pastel-500 shrink-0" />
            <h3 id={titleId} className="text-sm sm:text-base font-bold text-slate-800 tracking-tight truncate">{title}</h3>
          </div>
          <button
            type="button"
            aria-label="Đóng hộp thoại"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 flex-1 overflow-y-auto overscroll-contain">{children}</div>
      </div>
    </div>
    </dialog>
  );
}
