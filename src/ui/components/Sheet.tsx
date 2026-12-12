import { useEffect, useRef, type ReactNode } from 'react';
import { tu as t, type StringKey } from '../../data/content';
import { Button } from './Button';
import { CloseIcon } from './Icons';

/**
 * Android Back closes an open overlay first (PROTOCOL_SPEC 2): opening pushes a history entry,
 * Back pops it and closes the overlay.
 */
export function useBackClose(open: boolean, onClose: () => void): void {
  const pushed = useRef(false);
  const cb = useRef(onClose);
  cb.current = onClose;
  useEffect(() => {
    if (!open) return;
    history.pushState({ overlay: true }, '', location.href);
    pushed.current = true;
    const onPop = () => {
      pushed.current = false;
      cb.current();
    };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      if (pushed.current) {
        pushed.current = false;
        history.back();
      }
    };
  }, [open]);
}

export function Sheet({ open, title, closeLabel, onClose, children }: { open: boolean; title: string; closeLabel: StringKey; onClose: () => void; children: ReactNode }) {
  useBackClose(open, onClose);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label={t(closeLabel)} className="absolute inset-0 bg-black/40" onClick={onClose} tabIndex={-1} />
      <div className="safe-b relative flex max-h-[90dvh] w-full max-w-[480px] flex-col gap-4 overflow-y-auto rounded-t-3xl bg-paper px-5 pt-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl font-semibold">{title}</h2>
          <button type="button" onClick={onClose} aria-label={t(closeLabel)} title={t(closeLabel)} className="-mr-2 inline-flex h-12 w-12 items-center justify-center rounded-full active:bg-accent-soft">
            <CloseIcon />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Confirm dialogs are drawn by the app, never browser dialogs (PROTOCOL_SPEC 2). */
export function ConfirmDialog({
  open,
  title,
  text,
  confirm,
  cancel,
  onConfirm,
  onCancel,
  danger = false,
}: {
  open: boolean;
  title?: string;
  text: string;
  confirm: string;
  cancel: string;
  onConfirm: () => void;
  onCancel: () => void;
  danger?: boolean;
}) {
  useBackClose(open, onCancel);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-5" role="alertdialog" aria-modal="true" aria-label={title ?? text}>
      <div className="absolute inset-0 bg-black/50" />
      <div className="relative flex w-full max-w-[420px] flex-col gap-4 rounded-3xl bg-paper p-5 shadow-xl">
        {title && <h2 className="text-xl font-semibold">{title}</h2>}
        <p>{text}</p>
        <div className="flex flex-col gap-2">
          <Button variant="primary" onClick={onConfirm} className={danger ? '!bg-warn !text-paper' : ''}>
            {confirm}
          </Button>
          <Button variant="quiet" onClick={onCancel}>
            {cancel}
          </Button>
        </div>
      </div>
    </div>
  );
}
