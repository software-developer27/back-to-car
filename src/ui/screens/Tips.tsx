import { tu as t, tipIds, type StringKey } from '../../data/content';
import { useRt } from '../../state/context';
import { Page } from '../components/Page';

/** The only reading material in the app: 11 short tips, plain words, no tags (CONTENT 5). */
export function TipsScreen() {
  const rt = useRt();
  // The setting "Alarm when the app is closed" exists only in a build with an alarm server (R46).
  const textKey = (id: string) => (id === 'meter' && rt.push ? 'tips.meter.textPush' : `tips.${id}.text`) as StringKey;
  return (
    <Page title={t('tips.title')}>
      {tipIds.map((id) => (
        <article key={id} id={`tip-${id}`} className="flex flex-col gap-2 rounded-2xl border border-line bg-card p-4">
          <h2 className="text-[20px] font-semibold leading-snug">{t(`tips.${id}.title` as StringKey)}</h2>
          <p className="leading-relaxed">{t(textKey(id))}</p>
        </article>
      ))}
    </Page>
  );
}
