// Developer Inspector (#/inspect): every string by key and a link to every preset (5.13).
// Not in a store build (R43). Plain labels; not listed in CONTENT.md.
import { useMemo, useState } from 'react';
import { strings } from '../../data/content';
import { PRESETS } from '../../preview/presets';
import { Page } from '../components/Page';

export default function Inspector() {
  const [q, setQ] = useState('');
  const entries = useMemo(() => Object.entries(strings).filter(([k, v]) => !q || k.includes(q) || v.toLowerCase().includes(q.toLowerCase())), [q]);
  const base = location.pathname;
  return (
    <Page title="Inspector" back="/settings">
      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Preview presets ({Object.keys(PRESETS).length})</h2>
        <div className="flex flex-wrap gap-2">
          {Object.entries(PRESETS).map(([name, p]) => (
            <a key={name} className="rounded-full border border-edge px-3 py-1 text-[15px] text-accent-text" href={`${base}?mode=preview&preset=${name}#${p.route ?? '/'}`}>
              {name}
            </a>
          ))}
        </div>
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Strings ({entries.length})</h2>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by key or text" className="min-h-[48px] rounded-xl border-2 border-edge bg-card px-3" />
        <dl className="flex flex-col divide-y divide-line rounded-2xl border border-line bg-card text-[15px]">
          {entries.map(([k, v]) => (
            <div key={k} className="flex flex-col gap-0.5 px-3 py-2">
              <dt className="font-mono text-[13px] text-muted">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </section>
    </Page>
  );
}
