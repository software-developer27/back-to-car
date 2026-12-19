// Writes <slug>-app_SOURCE.md: every source file in one Markdown document, for a reviewer.
//   node scripts/source-md.mjs [output path]
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative, extname } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = process.argv[2] ?? join(root, 'back-to-car-app_SOURCE.md');
const SKIP_DIRS = new Set(['node_modules', 'dist', 'dist-store', 'shots', '.git', 'test-results', '.wrangler']);
const SKIP_FILES = new Set(['package-lock.json']);
// 5.13 rev 2: CONTENT.md and the WMM test files are included, so a reviewer can run `npm run check`.
// Revision 3: the spec changed in step 07, so it is included now.
const LEFT_OUT = {
  'docs/REVIEW_TRIAGE.md': 'step 04 review triage, unchanged copy',
};
const LANG = { '.ts': 'ts', '.tsx': 'tsx', '.mjs': 'js', '.js': 'js', '.json': 'json', '.css': 'css', '.html': 'html', '.svg': 'xml', '.md': 'markdown', '.COF': 'text', '': 'text' };

function walk(dir, acc = []) {
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (!SKIP_DIRS.has(name)) walk(p, acc);
    } else acc.push(relative(root, p).split('\\').join('/'));
  }
  return acc;
}
const all = walk(root).filter((f) => !SKIP_FILES.has(f) && !f.endsWith('_SOURCE.md') && !f.endsWith('.zip') && !f.endsWith('.dev.vars') && !/(^|\/)\.env\.local$/.test(f));
const binary = all.filter((f) => /\.(png|ico|webp|jpg)$/i.test(f));
const text = all.filter((f) => !binary.includes(f) && !(f in LEFT_OUT));

let md = `Project: back-to-car | Step: 07 (rev 4) | Date: 2026-12-19 | Model: Claude Opus 5.5\n\n# Back to Car: all source in one file\n\n`;
md += `For a reviewer. ${text.length} text files below, in folder order. To run the checks: write each file back to its path, then \`npm install\` and \`npm run check\` (the missing PNGs only warn). Not included: \`node_modules\`, builds, \`package-lock.json\`; images (${binary.join(', ')}); `;
md += Object.entries(LEFT_OUT).map(([f, why]) => `\`${f}\` (${why})`).join('; ') + '.\n\n## Files\n\n';
md += text.map((f) => `- \`${f}\``).join('\n') + '\n';
for (const f of text) {
  const body = readFileSync(join(root, f), 'utf8');
  const fence = body.includes('```') ? '````' : '```';
  md += `\n## ${f}\n\n${fence}${LANG[extname(f)] ?? 'text'}\n${body.replace(/\s+$/, '')}\n${fence}\n`;
}
writeFileSync(out, md);
console.log(`${out}: ${text.length} files, ${(md.length / 1024).toFixed(0)} KB`);
