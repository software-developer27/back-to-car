// Settings and data (PROTOCOL_SPEC 2, CONTENT section 4).
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { tu as t } from '../../data/content';
import { APP_VERSION } from '../../data/content';
import { useRt, STORE_BUILD } from '../../state/context';
import type { Backup } from '../../engine/backup';
import type { AlarmSoundId, LeadMin } from '../../engine/types';
import { fmtDateLong, parseIso } from '../../engine/format';
import { ChoiceRow, LinkRow, Page, Row, Section, Toggle } from '../components/Page';
import { Button } from '../components/Button';
import { ConfirmDialog } from '../components/Sheet';
import { useOverlay } from '../overlays';

export function SettingsScreen() {
  const rt = useRt();
  const nav = useNavigate();
  const s = rt.settings;
  const file = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Backup | null>(null);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const canVibrate = rt.engine.env.canVibrate;

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    // Revision 3, finding 11: size limit and read errors handled in the runtime.
    const r = await rt.readImport(f);
    if (!r.ok) rt.showToast({ key: r.error }, 6000);
    else setPending(r.backup);
    if (file.current) file.current.value = '';
  };

  return (
    <Page title={t('settings.title')}>
      <Section title={t('settings.guidance')}>
        <Toggle
          label={t('settings.vibration')}
          desc={canVibrate ? t('settings.vibration.desc') : t('settings.vibration.unavailable')}
          checked={s.vibration && canVibrate}
          disabled={!canVibrate}
          onChange={(v) => rt.updateSettings((x) => ({ ...x, vibration: v }))}
        />
      </Section>

      <Section title={t('settings.meter')}>
        <Row>
          <span>{t('settings.lead')}</span>
          <span className="text-[15px] leading-snug text-muted">{t('settings.lead.desc')}</span>
          <ChoiceRow<LeadMin>
            label={t('settings.lead')}
            value={s.reminderLeadMin}
            options={([5, 10, 15, 30] as const).map((v) => ({ value: v, label: t(`settings.lead.${v}`) }))}
            onChange={(v) => rt.updateSettings((x) => ({ ...x, reminderLeadMin: v }))}
          />
        </Row>
        {/* Revision 3 (your test note 2): the alarm while the app is on screen; choosing a sound plays it. */}
        <Row>
          <span>{t('settings.alarmSound')}</span>
          <span className="text-[15px] leading-snug text-muted">{t('settings.alarmSound.desc')}</span>
          <ChoiceRow<AlarmSoundId>
            label={t('settings.alarmSound')}
            value={s.alarmSound}
            options={(['chime', 'beeps', 'rising', 'off'] as const).map((v) => ({ value: v, label: t(`settings.alarmSound.${v}`) }))}
            onChange={(v) => {
              if (v !== 'off') rt.previewSound(v);
              void rt.updateSettings((x) => ({ ...x, alarmSound: v }));
            }}
          />
          {s.alarmSound !== 'off' && (
            <Button variant="secondary" className="self-start" onClick={() => rt.previewSound(s.alarmSound)}>
              {t('settings.alarmSound.play')}
            </Button>
          )}
        </Row>
        {/* Revision 3 (R46): only when the build has a push server. */}
        {rt.push && (
          <>
            <Toggle label={t('settings.pushAlarm')} desc={t('settings.pushAlarm.desc')} checked={s.pushAlarm} onChange={(v) => void rt.setPushAlarm(v)} />
            {s.pushAlarm && (
              <Row>
                <span className="text-[15px] leading-snug text-muted">{t('settings.pushAlarm.sound')}</span>
              </Row>
            )}
          </>
        )}
      </Section>

      <Section title={t('settings.colours')}>
        <Row>
          <ChoiceRow
            label={t('settings.colours')}
            value={s.colours}
            options={[
              { value: 'system', label: t('settings.colours.system') },
              { value: 'light', label: t('settings.colours.light') },
              { value: 'dark', label: t('settings.colours.dark') },
            ]}
            onChange={(v) => rt.updateSettings((x) => ({ ...x, colours: v }))}
          />
        </Row>
      </Section>

      <Section title={t('settings.data')}>
        <Row>
          <div className="flex items-baseline justify-between gap-3">
            <span>{t('settings.storage')}</span>
            <span className="font-semibold">
              {t(rt.persisted === true ? 'settings.storage.yes' : rt.persisted === false ? 'settings.storage.no' : 'settings.storage.unknown')}
            </span>
          </div>
          {rt.persisted !== null && (
            <span className="text-[15px] leading-snug text-muted">{t(rt.persisted ? 'settings.storage.yesDesc' : 'settings.storage.noDesc')}</span>
          )}
          {rt.persisted !== true && (
            <Button variant="secondary" className="self-start" onClick={() => void rt.askPersist()}>
              {t('settings.storage.ask')}
            </Button>
          )}
        </Row>
        <LinkRow label={t('settings.exportCsv')} desc={t('settings.exportCsv.desc')} onClick={() => rt.exportCsv()} />
        <LinkRow label={t('settings.exportJson')} desc={t('settings.exportJson.desc')} onClick={() => rt.exportJson()} />
        <LinkRow label={t('settings.import')} desc={t('settings.import.desc')} onClick={() => file.current?.click()} />
        <LinkRow label={t('settings.reset')} desc={t('settings.reset.desc')} onClick={() => setConfirmReset(true)} />
        <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
      </Section>

      <Section title={t('settings.help')}>
        <LinkRow label={t('settings.tips')} onClick={() => nav('/tips')} />
        <LinkRow label={t('settings.about')} onClick={() => nav('/about')} />
        {rt.installPrompt && <LinkRow label={t('settings.install')} desc={t('settings.install.desc')} onClick={() => void rt.install()} />}
        {rt.updateReady && (
          <Row>
            <span>{t('settings.update')}</span>
            <Button variant="secondary" className="self-start" onClick={() => rt.updateReady?.()}>
              {t('settings.update.reload')}
            </Button>
          </Row>
        )}
        <Row>
          <span className="text-muted">
            {t('settings.version', { version: APP_VERSION })}
            {rt.offlineReady && ` · ${t('settings.offlineReady')}`}
          </span>
        </Row>
      </Section>

      {!STORE_BUILD && (
        <Section title={t('testing.title')}>
          <Row>
            <span className="text-[15px] text-muted">{t('testing.desc')}</span>
          </Row>
          <Toggle label={t('testing.panel')} desc={t('testing.panel.desc')} checked={s.testing.panel} onChange={(v) => rt.updateSettings((x) => ({ ...x, testing: { ...x.testing, panel: v } }))} />
          <Toggle
            label={t('testing.ignoreCompass')}
            desc={t('testing.ignoreCompass.desc')}
            checked={s.testing.ignoreCompass}
            onChange={(v) => rt.updateSettings((x) => ({ ...x, testing: { ...x.testing, ignoreCompass: v } }))}
          />
          <Row>
            <span>{t('testing.parkMethod')}</span>
            <ChoiceRow
              label={t('testing.parkMethod')}
              value={s.testing.parkMethod}
              options={[
                { value: 'A', label: t('testing.parkMethod.A') },
                { value: 'B', label: t('testing.parkMethod.B') },
              ]}
              onChange={(v) => rt.updateSettings((x) => ({ ...x, testing: { ...x.testing, parkMethod: v } }))}
            />
          </Row>
          <Row>
            <span>{t('testing.alarmForm')}</span>
            <ChoiceRow
              label={t('testing.alarmForm')}
              value={s.testing.alarmForm}
              options={[
                { value: 'A', label: t('testing.alarmForm.A') },
                { value: 'B', label: t('testing.alarmForm.B') },
              ]}
              onChange={(v) => rt.updateSettings((x) => ({ ...x, testing: { ...x.testing, alarmForm: v } }))}
            />
          </Row>
          <Toggle
            label={t('testing.trueNorth')}
            desc={t('testing.trueNorth.desc')}
            checked={s.testing.trueNorth}
            onChange={(v) => rt.updateSettings((x) => ({ ...x, testing: { ...x.testing, trueNorth: v } }))}
          />
          <LinkRow label={t('testing.preview')} onClick={() => nav('/inspect')} />
        </Section>
      )}

      <ImportDialog
        backup={pending}
        currentCount={rt.spots.length}
        onCancel={() => setPending(null)}
        onMerge={async () => {
          const b = pending!;
          setPending(null);
          await rt.importMerge(b);
        }}
        onReplace={() => setConfirmReplace(true)}
      />
      <ConfirmDialog
        open={confirmReplace}
        text={t('import.replaceConfirm', { n: rt.spots.length })}
        confirm={t('import.replaceConfirmButton')}
        cancel={t('import.cancel')}
        danger
        onCancel={() => setConfirmReplace(false)}
        onConfirm={async () => {
          const b = pending!;
          setConfirmReplace(false);
          setPending(null);
          await rt.importReplace(b);
        }}
      />
      <ConfirmDialog
        open={confirmReset}
        title={t('reset.title')}
        text={t('reset.text')}
        confirm={t('reset.confirm')}
        cancel={t('reset.cancel')}
        danger
        onCancel={() => setConfirmReset(false)}
        onConfirm={async () => {
          setConfirmReset(false);
          await rt.reset();
        }}
      />
    </Page>
  );
}

function ImportDialog({
  backup,
  currentCount,
  onCancel,
  onMerge,
  onReplace,
}: {
  backup: Backup | null;
  currentCount: number;
  onCancel: () => void;
  onMerge: () => void;
  onReplace: () => void;
}) {
  const ref = useOverlay(!!backup, onCancel);
  if (!backup) return null;
  const exported = parseIso(backup.exportedAt);
  void currentCount;
  const n = backup.spots.length;
  const active = backup.spots.filter((s) => s.status === 'active').length;
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-5">
      <div className="absolute inset-0 bg-black/50" onClick={onCancel} />
      <div ref={ref} role="dialog" aria-modal="true" aria-label={t('import.title')} tabIndex={-1} className="relative flex w-full max-w-[420px] flex-col gap-4 rounded-3xl bg-paper p-5 shadow-xl outline-none">
        <h2 className="text-xl font-semibold">{t('import.title')}</h2>
        {/* 5.11 revision 2: a missing or invalid exportedAt gives the summary without a date */}
        <p>{exported !== null ? t('import.summary', { n, active, dateLong: fmtDateLong(exported) }) : t('import.summaryNoDate', { n, active })}</p>
        <div className="flex flex-col gap-2">
          <Button variant="secondary" onClick={onReplace}>
            {t('import.replace')}
          </Button>
          <Button variant="secondary" onClick={onMerge}>
            {t('import.merge')}
          </Button>
          <Button variant="quiet" onClick={onCancel}>
            {t('import.cancel')}
          </Button>
        </div>
      </div>
    </div>
  );
}
