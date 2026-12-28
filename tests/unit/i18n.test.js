import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TURKISH, formatDuration, setLanguage, t } from '../../shared/i18n.js';
import { SPONSORBLOCK_LABELS } from '../../shared/analysis-tiers.js';
import { CATEGORIES } from '../../shared/constants.js';

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

/** Everything a user can read, collected from the sources. */
export function visibleStrings() {
  const html = read('popup/popup.html').replace(/<!--.*?-->/gs, '').replace(/<head>.*?<\/head>/s, '').replace(/<(svg|script).*?<\/\1>/gs, '');
  const paid = html.slice(html.indexOf('id="premium-section"'), html.indexOf('</section>', html.indexOf('id="premium-section"')));
  const page = html.replace(paid, '');
  const texts = [...page.matchAll(/>([^<>]+)</g), ...page.matchAll(/(?:aria-label|placeholder|title)="([^"]+)"/g)].map((m) => m[1]);
  const code = ['popup/popup.js', 'content/content.js'].map(read).join('\n');
  const calls = [...code.matchAll(/\bt\(\s*(?:[\w.= ]+ \? )?'((?:[^'\\]|\\.)*)'(?: : '((?:[^'\\]|\\.)*)')?/g)].flatMap((m) => [m[1], m[2]]);
  const errors = ['popup/popup.js', 'shared/lists.js'].map(read).join('\n');
  calls.push(...[...errors.matchAll(/new Error\('((?:[^'\\]|\\.)*)'\)|\btext: '([^']+)'/g)].map((m) => m[1] || m[2]));
  calls.push(...[...code.matchAll(/ACTION_LABELS = \{([^}]*)\}/g)].flatMap((m) => [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1])));
  calls.push(...Object.values(SPONSORBLOCK_LABELS));
  const labels = Object.values(CATEGORIES).flatMap(({ label, description }) => [label, description]);
  return [...new Set([...texts, ...calls, ...labels].filter(Boolean).map((s) => s.replace(/\s+/g, ' ').trim()))]
    .filter((s) => /[a-z]{2}/i.test(s) && !/^(Shift\+|https?:|skiplazier$|SkipLazier$|Türkçe|English|llama)/.test(s));
}

test('everything visible has a Turkish text', () => {
  assert.deepEqual(visibleStrings().filter((s) => !(s in TURKISH)), []);
});

test('translations keep their placeholders', () => {
  const names = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
  assert.deepEqual(Object.entries(TURKISH).filter(([en, tr]) => names(en) !== names(tr)), []);
});

test('language can be switched and unknown texts pass through', () => {
  setLanguage('tr');
  assert.equal(t('Skip {name}?', { name: 'özet' }), 'özet atlansın mı?');
  assert.equal(formatDuration(3725), '1sa 2dk');
  assert.equal(t('not translated'), 'not translated');
  setLanguage('en');
  assert.deepEqual([45, 60, 872, 3600, 7500].map(formatDuration), ['45s', '1m', '14m 32s', '1h', '2h 5m']);
});
