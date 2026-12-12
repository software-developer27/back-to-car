import { tu as t, tipIds, type StringKey } from '../../data/content';
import { Page } from '../components/Page';

/** The only reading material in the app: 11 short tips, plain words, no tags (CONTENT 5). */
export function TipsScreen() {
  return (
    <Page title={t('tips.title')}>
      {tipIds.map((id) => (
        <article key={id} id={`tip-${id}`} className="flex flex-col gap-2 rounded-2xl border border-line bg-card p-4">
          <h2 className="text-[20px] font-semibold leading-snug">{t(`tips.${id}.title` as StringKey)}</h2>
          <p className="leading-relaxed">{t(`tips.${id}.text` as StringKey)}</p>
        </article>
      ))}
    </Page>
  );
}
