import { tu as t } from '../../data/content';
import { useLocation } from 'react-router-dom';
import { useRt } from '../../state/context';

/** Undo toast and short notices, above the main button. */
export function Toast() {
  const rt = useRt();
  const loc = useLocation();
  const toast = rt.toast;
  // Above the main button where there is one (Saving, Car saved, Find); else near the bottom.
  const overButton = loc.pathname === '/' && rt.engine.mode !== 'park';
  if (!toast || rt.clock.now() > toast.until) return null;
  const action =
    toast.action === 'undoFound' ? () => rt.undoFound() : toast.action === 'undoDelete' ? () => void rt.undoDelete() : null;
  return (
    <div className={`pointer-events-none fixed inset-x-0 z-30 flex justify-center px-4 ${overButton ? 'bottom-[104px]' : 'safe-b bottom-0'}`} aria-live="polite">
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
    </div>
  );
}
