import { APP_VERSION, tu as t } from '../../data/content';
import { useRt } from '../../state/context';
import { wmmOutdated } from '../../data/wmmModel';
import { Page } from '../components/Page';

export function AboutScreen() {
  const rt = useRt();
  return (
    <Page title={t('about.title')} back="/settings">
      <div className="flex flex-col gap-1">
        <h2 className="text-[26px] font-bold">{t('about.name')}</h2>
        <p className="text-muted">{t('about.version', { version: APP_VERSION })}</p>
      </div>
      <p>{t('about.line')}</p>
      <p>{t(rt.push ? 'about.privacyPush' : 'about.privacy')}</p>
      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-card p-4 text-[16px] leading-relaxed">
        <p>{t('about.wmm')}</p>
        {wmmOutdated(rt.clock.now()) && <p className="text-warn">{t('about.wmmOutdated')}</p>}
        {/* Formulas written from scratch, so the MIT line (about.venessMit) is not needed. */}
        <p>{t('about.veness')}</p>
        <a href="./licences.txt" className="text-accent-text underline underline-offset-4">
          {t('about.licences')}
        </a>
      </div>
    </Page>
  );
}
