import React, { useLayoutEffect, useRef, useState } from 'react';

export function DialogSurface({ isOpen, onClose, labelledBy, className, children }) {
  const dialogRef = useRef(null);
  const [retainForExit, setRetainForExit] = useState(false);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen) {
      if (!dialog.open) dialog.showModal();
      setRetainForExit(true);
      return;
    }

    if (dialog.open) dialog.close();
    const transitions = (dialog.getAnimations?.() || []).filter(animation => animation.transitionProperty);
    if (!transitions.length) {
      setRetainForExit(false);
      return;
    }

    let cancelled = false;
    Promise.allSettled(transitions.map(transition => transition.finished)).then(() => {
      if (!cancelled) setRetainForExit(false);
    });
    return () => { cancelled = true; };
  }, [isOpen]);

  if (!isOpen && !retainForExit) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={labelledBy}
      inert={isOpen ? undefined : ''}
      onCancel={event => {
        event.preventDefault();
        onClose();
      }}
      className={`workspace-dialog fixed inset-0 m-0 h-full w-full max-h-none max-w-none overflow-y-auto bg-transparent p-0 ${className}`}
    >
      {children}
    </dialog>
  );
}
