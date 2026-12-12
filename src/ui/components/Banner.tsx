import { tu as t, type StringKey, type Vars } from '../../data/content';
import { CloseIcon, InfoIcon, WarnIcon } from './Icons';

export function Banner({
  msg,
  tone = 'warn',
  action,
  onAction,
  onHide,
}: {
  msg: { key: StringKey; vars?: Vars };
  tone?: 'warn' | 'info';
  action?: StringKey;
  onAction?: () => void;
  onHide?: () => void;
}) {
  return (
    <div
      role={tone === 'warn' ? 'alert' : 'status'}
      className="flex w-full items-start gap-3 rounded-2xl border border-line bg-card px-4 py-3 text-[17px] leading-snug shadow-sm"
    >
      <span className={`mt-0.5 shrink-0 ${tone === 'warn' ? 'text-warn' : 'text-accent-text'}`}>{tone === 'warn' ? <WarnIcon /> : <InfoIcon />}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p>{t(msg.key, msg.vars)}</p>
        {action && onAction && (
          <button type="button" onClick={onAction} className="self-start rounded-xl border-2 border-accent-text px-4 py-2 font-semibold text-accent-text min-h-[48px] active:bg-accent-soft">
            {t(action)}
          </button>
        )}
      </div>
      {onHide && (
        <button
          type="button"
          onClick={onHide}
          aria-label={t('banner.hide')}
          title={t('banner.hide')}
          className="-mr-2 -mt-1 inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-muted active:bg-accent-soft"
        >
          <CloseIcon size={20} />
        </button>
      )}
    </div>
  );
}
