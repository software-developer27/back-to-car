import { useState } from 'react';
import { tu as t } from '../../data/content';
import { useRt } from '../../state/context';
import { Button } from '../components/Button';
import { ConfirmDialog } from '../components/Sheet';

/** R42: saved data opens but fails the check → Download a copy, then Delete all and start again. Never a loop. */
export function RecoveryScreen() {
  const rt = useRt();
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="safe-t safe-b mx-auto flex min-h-[100dvh] w-full max-w-[480px] flex-col gap-5 bg-paper px-5 pt-8">
      <h1 className="text-[26px] font-bold leading-tight">{t('recovery.title')}</h1>
      <p>{t('recovery.text')}</p>
      <Button onClick={() => rt.downloadRaw()}>{t('recovery.download')}</Button>
      {rt.recoveryBlocked && (
        <p role="alert" className="text-warn">
          {t('recovery.blocked')}
        </p>
      )}
      <Button variant="secondary" onClick={() => setConfirm(true)}>
        {t('recovery.reset')}
      </Button>
      <ConfirmDialog
        open={confirm}
        text={t('recovery.resetConfirm')}
        confirm={t('recovery.reset')}
        cancel={t('reset.cancel')}
        danger
        onCancel={() => setConfirm(false)}
        onConfirm={async () => {
          setConfirm(false);
          await rt.recoveryReset();
        }}
      />
    </div>
  );
}
