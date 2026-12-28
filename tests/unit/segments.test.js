import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizeSegments, mergeSegments, parseAIJson, frameSampleTimes, fitTranscript,
  parseTimeToSeconds, formatTimestamp, unionSegments,
} from '../../shared/segments.js';

const seg = (startTime, endTime, category = 'filler', extra = {}) => ({ startTime, endTime, category, ...extra });

test('sanitizeSegments drops invalid entries, clamps to the duration and strips unknown fields', () => {
  const result = sanitizeSegments([
    seg('50', '400', 'outro', { evil: 1 }),
    seg(10, 5), seg(-1, 5), seg(0, 5, 'unknown'), seg(NaN, 5), null, { startTime: null, endTime: 5, category: 'intro' },
    seg(0, 5, 'intro'), seg(500, 600),
  ], 300);
  assert.deepEqual(result, [seg(0, 5, 'intro'), seg(50, 300, 'outro')]);
  assert.deepEqual(sanitizeSegments('nope'), []);
});

test('mergeSegments joins overlaps per category without touching its input', () => {
  const input = [seg(0, 10, 'filler', { label: 'a' }), seg(5, 20, 'filler', { label: 'b' }), seg(5, 8, 'gore')];
  const copy = structuredClone(input);
  assert.deepEqual(mergeSegments(input), [seg(0, 20, 'filler', { label: 'a / b' }), seg(5, 8, 'gore')]);
  assert.deepEqual(input, copy);
});

test('a merged segment stays low-confidence only when all parts are', () => {
  const low = { confidence: 'low' };
  assert.equal(mergeSegments([seg(0, 10, 'gore', low), seg(5, 20, 'gore')])[0].confidence, undefined);
  assert.equal(mergeSegments([seg(0, 10, 'gore', low), seg(5, 20, 'gore', low)])[0].confidence, 'low');
});

test('unionSegments skips exact duplicates', () => {
  assert.equal(unionSegments([seg(0, 1)], [seg(0, 1), seg(2, 3)]).length, 2);
});

test('parseAIJson accepts fences and prose, rejects garbage', () => {
  assert.deepEqual(parseAIJson('Sure!\n```json\n{"segments": []}\n```\nDone.'), { segments: [] });
  assert.throws(() => parseAIJson('no json'), /invalid JSON/);
  assert.throws(() => parseAIJson('{broken}'), /invalid JSON/);
});

test('frameSampleTimes covers the whole video', () => {
  const times = frameSampleTimes(2400, 5, 24);
  assert.equal(times.length, 24);
  assert.ok(times[0] < 100 && times.at(-1) > 2300 && times.at(-1) < 2400);
  assert.equal(frameSampleTimes(20, 5, 24).length, 4);
  assert.deepEqual(frameSampleTimes(Infinity, 5, 24), []);
});

test('fitTranscript keeps the start and the end', () => {
  const lines = Array.from({ length: 1000 }, (_, i) => `[${i}] line`).join('\n');
  const fitted = fitTranscript(lines, 1000);
  assert.ok(fitted.length < 1150);
  assert.ok(fitted.startsWith('[0] line') && fitted.endsWith('[999] line') && fitted.includes('omitted'));
  assert.equal(fitTranscript('short', 1000), 'short');
});

test('time parsing and formatting', () => {
  assert.equal(parseTimeToSeconds('90'), 90);
  assert.equal(parseTimeToSeconds('1:30'), 90);
  assert.equal(parseTimeToSeconds(' 1:02:03.5 '), 3723.5);
  for (const bad of ['', 'abc', '1:2:3:4', '-5', '1:', undefined]) assert.ok(Number.isNaN(parseTimeToSeconds(bad)), String(bad));
  assert.equal(formatTimestamp(90), '1:30');
  assert.equal(formatTimestamp(3723), '1:02:03');
});
