import { test } from 'node:test';
import assert from 'node:assert/strict';
import { actionFor, normalizePrefs, trimSegments } from '../../shared/preferences.js';
import { categoryFromText, segmentsFromChapters } from '../../shared/site-hints.js';
import { decodeShareCode, encodeShareCode, normalizeListUrl } from '../../shared/lists.js';

test('settings of version 2.1 become actions', () => {
  const old = { enabled: true, filler: true, intro: false, horror: false, gore: true, skipMode: 'auto', muteJumpscares: true, theme: 'nord' };
  const prefs = normalizePrefs(old);
  assert.deepEqual([prefs.filler, prefs.intro, prefs.horror, prefs.gore, prefs.theme], ['skip', 'off', 'mute', 'skip', 'nord']);
  assert.equal(prefs.onboarded, true, 'no welcome for people who already used it');
  assert.equal(prefs.skipMode, undefined);
  assert.equal(normalizePrefs({ ...old, skipMode: 'prompt' }).filler, 'ask');
  assert.equal(normalizePrefs({ filler: 'nonsense' }).filler, 'skip');
  assert.equal(normalizePrefs().onboarded, false);
});

test('channel rules trim the start and end, but never short clips', () => {
  const rule = { start: 8, end: 20, label: 'Chan' };
  assert.deepEqual(trimSegments(rule, 600).map((s) => [s.startTime, s.endTime]), [[0, 8], [580, 600]]);
  assert.equal(actionFor(trimSegments(rule, 600)[1], normalizePrefs()), 'skip', 'works although outros are off');
  assert.deepEqual(trimSegments(rule, 50), []);
  assert.deepEqual(trimSegments(rule, NaN), []);
  assert.deepEqual(trimSegments(null, 600), []);
});

test('skip buttons are recognized in several languages', () => {
  const cases = {
    'Skip Intro': 'intro', 'Jeneriği Atla': 'intro', 'INTRO ÜBERSPRINGEN': 'intro', 'Skip Recap': 'recap', 'Özeti atla': 'recap',
    'Skip Credits': 'outro', 'Next Episode': 'outro', 'Sonraki Bölüm': 'outro', 'Skip ad': null, 'Skip 10 seconds': null,
  };
  for (const [text, category] of Object.entries(cases)) assert.equal(categoryFromText(text), category, text);
});

test('chapters: only clear titles count, and long ones are content', () => {
  const chapters = [
    { start: 0, title: 'Intro' }, { start: 20, title: 'Introduction to sponsors of art' }, { start: 100, title: 'Sponsor: Acme' },
    { start: 160, title: 'Ending the war' }, { start: 400, title: 'Recap' }, { start: 900, title: 'Outro' },
  ];
  assert.deepEqual(
    segmentsFromChapters(chapters, 920).map((s) => [s.category, s.startTime, s.endTime, s.confidence]),
    [['intro', 0, 20, 'low'], ['sponsor', 20, 100, undefined], ['sponsor', 100, 160, undefined], ['outro', 900, 920, undefined]]
  );
});

test('share codes survive the trip, and damaged ones are refused', () => {
  const segments = [{ startTime: 1.5, endTime: 9, category: 'intro', label: 'Açılış 🎬', source: 'x' }];
  const { maps } = decodeShareCode(` ${encodeShareCode('netflix:80', 'Dizi 1. bölüm', segments)}\n`);
  assert.deepEqual(maps, { 'netflix:80': { title: 'Dizi 1. bölüm', segments: [{ startTime: 1.5, endTime: 9, category: 'intro', label: 'Açılış 🎬' }] } });
  assert.equal(decodeShareCode('https://example.com'), null);
  assert.throws(() => decodeShareCode('skiplazier:abc'), /damaged/);
});

test('list addresses', () => {
  assert.equal(normalizeListUrl('https://github.com/a/b/blob/main/x/y.json'), 'https://raw.githubusercontent.com/a/b/main/x/y.json');
  assert.throws(() => normalizeListUrl('http://example.com/a.json'), /https/);
  assert.throws(() => normalizeListUrl('file:///etc/passwd'), /https/);
  assert.throws(() => normalizeListUrl('abc'), /full address/);
});
