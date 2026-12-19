import { tu as t } from '../../data/content';
import { useLocation } from 'react-router-dom';
import { useRt } from '../../state/context';
import type { Toast as ToastData } from '../../state/runtime';
import { isMainRoute } from '../routes';

/**
 * Undo toast and short notices, just above the main buttons (revision 3):
 * - finding 6: the live region is always in the page, so screen readers hear a toast when it appears;
 * - finding 7: the offset comes from the footer's measured height (--btc-footer), not a fixed 104 px,
 *   plus the test panel's (--btc-panel, revision 4, G6), which sits below the footer;
 * - finding 8: a plain notice shows next to an open Undo instead of hiding it.
 */
export function Toast() {
  const rt = useRt();
  const loc = useLocation();
  const now = rt.clock.now();
  const shown = [rt.notice, rt.toast].filter((x): x is ToastData => !!x && now <= x.until);
  const onMain = isMainRoute(loc.pathname);
  const overButton = onMain && rt.engine.mode !== 'park';
  return (
    <div
      className={`pointer-events-none fixed inset-x-0 z-30 flex flex-col items-center gap-2 px-4 ${overButton ? '' : 'safe-b'}`}
      style={{ bottom: overButton ? 'calc(var(--btc-footer, 96px) + var(--btc-panel, 0px) + 8px)' : onMain ? 'var(--btc-panel, 0px)' : 0 }}
      aria-live="polite"
      role="status"
    >
      {shown.map((toast) => (
        <ToastCard key={toast.id} toast={toast} />
      ))}
    </div>
  );
}

function ToastCard({ toast }: { toast: ToastData }) {
  const rt = useRt();
  const action = toast.action === 'undoFound' ? () => rt.undoFound() : toast.action === 'undoDelete' ? () => void rt.undoDelete() : null;
  return (
    <div className="pointer-events-auto flex w-full max-w-[440px] items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-paper shadow-lg">
      <div className="flex-1 text-[17px] leading-snug">
        <p>{t(toast.msg.key, toast.msg.vars)}</p>
        {toast.extra && <p className="mt-1 opacity-90">{t(toast.extra.key, toast.extra.vars)}</p>}
      </div>
      {action && (
        <button type="button" onClick={action} className="min-h-[48px] rounded-xl px-3 font-semibold text-paper underline underline-offset-4">
          {t('found.undo')}
        </button>
      )}
    </div>
  );
}
