import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { register } from 'node:module';
import { installChromeMock, jsonResponse } from './helpers.js';

// esbuild inlines the JSON import at build time; Node needs an import attribute instead.
register('data:text/javascript,' + encodeURIComponent(`
  export async function load(url, context, next) {
    return next(url, url.endsWith('.json') ? { ...context, importAttributes: { type: 'json' } } : context);
  }`));

let tabReply = () => undefined;
const chromeMock = installChromeMock({ tabReply: (m) => tabReply(m) });
await import('../../background/service-worker.js');
const { PREMIUM_CONFIG } = await import('../../shared/constants.js');
const storage = await import('../../shared/storage-utils.js');

const KEY = { ai: 'skiplazier_ai_maps', prefs: 'skiplazier_preferences', usage: 'skiplazier_usage', settings: 'skiplazier_ai_settings' };
const AI_ON = { enabled: true, autoAnalyze: true, provider: 'local', customModel: 'm' };
const aiAnswer = (segments, confidence = 'high') =>
  jsonResponse({ choices: [{ message: { content: JSON.stringify({ segments, confidence }) } }] });

let requests;
let respond;
beforeEach(() => {
  for (const k of Object.keys(chromeMock.store)) delete chromeMock.store[k];
  requests = [];
  respond = () => new Response('Not Found', { status: 404 });
  tabReply = () => undefined;
  globalThis.fetch = async (url, init) => {
    requests.push({ url: String(url), body: init?.body && JSON.parse(init.body) });
    return respond(String(url));
  };
});

test('SponsorBlock: only a hash prefix is sent, the right video is picked and cached', async () => {
  const id = 'dQw4w9WgXcQ';
  respond = () => jsonResponse([
    { videoID: 'other', segments: [{ category: 'sponsor', segment: [0, 99] }] },
    { videoID: id, segments: [{ category: 'sponsor', segment: [10.5, 20.25] }, { category: 'preview', segment: [30, 40] }] },
  ]);
  const result = await chromeMock.send({ type: 'GET_SKIP_MAP', platform: 'youtube', videoId: id });
  assert.deepEqual(result.skipMap.segments.map((s) => [s.startTime, s.endTime, s.category]), [[10.5, 20.25, 'sponsor'], [30, 40, 'recap']]);
  const prefix = createHash('sha256').update(id).digest('hex').slice(0, 4);
  assert.ok(requests[0].url.includes(`/skipSegments/${prefix}?`) && !requests[0].url.includes(id));

  await chromeMock.send({ type: 'GET_SKIP_MAP', platform: 'youtube', videoId: id });
  assert.equal(requests.length, 1, 'second lookup uses the cache');

  await storage.hideSegment(`youtube:${id}`, result.sources[0].segments[0]);
  const after = await chromeMock.send({ type: 'GET_SKIP_MAP', platform: 'youtube', videoId: id });
  assert.deepEqual(after.skipMap.segments.map((s) => s.category), ['recap'], 'removed segment stays removed');
});

test('SponsorBlock: outages are not cached, and the switch turns it off', async () => {
  respond = () => new Response('', { status: 500 });
  const ask = () => chromeMock.send({ type: 'GET_SKIP_MAP', platform: 'youtube', videoId: 'aaaaaaaaaaa' });
  assert.equal((await ask()).skipMap, null);
  await ask();
  assert.equal(requests.length, 2);
  await storage.setPreferences({ useSponsorBlock: false });
  await ask();
  assert.equal(requests.length, 2);
});

test('looking up a map never starts an AI scan, it only reports that one is due', async () => {
  chromeMock.store[KEY.settings] = AI_ON;
  const result = await chromeMock.send({ type: 'GET_SKIP_MAP', platform: 'netflix', videoId: '1' });
  assert.equal(result.autoAnalyze, true);
  assert.equal(requests.length, 0);
});

test('automatic analysis sends the transcript, clamps to the duration and never seeks for frames', async () => {
  chromeMock.store[KEY.settings] = AI_ON;
  const asked = [];
  tabReply = (m) => {
    asked.push(m.type);
    return { title: 'Episode 1', duration: 100, channelName: 'Chan', transcript: '[0:01] Previously on Example' };
  };
  respond = () => aiAnswer([{ startTime: 0, endTime: 20, category: 'recap' }, { startTime: 90, endTime: 500, category: 'outro' }]);

  assert.deepEqual(await chromeMock.send({ type: 'AUTO_ANALYZE', platform: 'netflix', videoId: '2' }), { started: true });
  assert.deepEqual(asked, ['EXTRACT_SUBTITLES']);
  const user = requests[0].body.messages[1].content;
  assert.ok(user.includes('Previously on Example') && user.includes('100 seconds') && user.includes('Chan'));

  const { skipMap, autoAnalyze } = await chromeMock.send({ type: 'GET_SKIP_MAP', platform: 'netflix', videoId: '2' });
  assert.deepEqual(skipMap.segments.map((s) => s.endTime), [20, 100]);
  assert.equal(skipMap.segments[0].confidence, undefined);
  assert.equal(autoAnalyze, false);
});

test('analysis without transcript or frames is marked low confidence', async () => {
  chromeMock.store[KEY.settings] = AI_ON;
  respond = () => aiAnswer([{ startTime: 0, endTime: 20, category: 'intro' }]);
  const res = await chromeMock.send({ type: 'ANALYZE_WITH_AI', platform: 'netflix', videoId: '3', tabId: 1 });
  assert.equal(res.skipMap.segments[0].confidence, 'low');
});

test('parallel requests for one video share a single scan; failures are not retried at once', async () => {
  chromeMock.store[KEY.settings] = AI_ON;
  respond = () => aiAnswer([]);
  const message = { type: 'AUTO_ANALYZE', platform: 'netflix', videoId: '4' };
  await Promise.all([chromeMock.send(message), chromeMock.send(message)]);
  assert.equal(requests.length, 1);
  assert.equal(chromeMock.store[KEY.usage].aiScanCount, 1);

  respond = () => jsonResponse({ error: { message: 'overloaded' } }, 503);
  const failing = { ...message, videoId: '5' };
  assert.match((await chromeMock.send(failing)).error, /overloaded/);
  assert.deepEqual(await chromeMock.send(failing), { started: false });
  assert.equal(chromeMock.store[KEY.usage].aiScanCount, 1, 'a failed scan is not counted');
});

test('paid plans: the monthly limit stops cloud scans but not local ones', async (ctx) => {
  PREMIUM_CONFIG.enabled = true;
  ctx.after(() => { PREMIUM_CONFIG.enabled = false; });
  const month = new Date();
  chromeMock.store[KEY.usage] = { skipCount: 0, aiScanCount: 15, monthKey: `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}` };
  chromeMock.store[KEY.settings] = { ...AI_ON, provider: 'gemini', apiKey: 'k' };
  const scan = () => chromeMock.send({ type: 'ANALYZE_WITH_AI', platform: 'netflix', videoId: '6', tabId: 1 });
  assert.match((await scan()).error, /are used/);
  chromeMock.store[KEY.settings] = AI_ON;
  respond = () => aiAnswer([]);
  assert.equal((await scan()).success, true);
});

test('undoing a skip takes back its statistics', async () => {
  await chromeMock.send({ type: 'RECORD_SKIP', duration: 30, category: 'intro' });
  await chromeMock.send({ type: 'RECORD_SKIP', duration: 10, category: 'intro' });
  await chromeMock.send({ type: 'UNDO_SKIP', duration: 30, category: 'intro' });
  assert.deepEqual(await storage.getTimeSaved(), { totalSeconds: 10, byCategory: { intro: 10 } });
  assert.equal((await storage.getUsage()).skipCount, 1);
});

test('simultaneous writes do not lose updates', async () => {
  await Promise.all(Array.from({ length: 20 }, (_, i) =>
    chromeMock.send({ type: 'SAVE_CUSTOM_SEGMENT', platform: 'x', videoId: 'v', segment: { startTime: i, endTime: i + 1, category: 'filler' } })
  ));
  assert.equal((await storage.getCustomSkipMaps())['x:v'].segments.length, 20);
});

test('invalid custom segments and unknown messages are rejected', async () => {
  const save = (segment) => chromeMock.send({ type: 'SAVE_CUSTOM_SEGMENT', platform: 'x', videoId: 'v', segment });
  assert.match((await save({ startTime: 9, endTime: 3, category: 'filler' })).error, /Validation/);
  assert.match((await save({ startTime: 1, endTime: 3, category: 'nope' })).error, /Validation/);
  assert.match((await chromeMock.send({ type: 'toString' })).error, /Unknown message/);
});

test('export and import round-trip, including maps that exist in several sources', async () => {
  const s = (a, b) => ({ startTime: a, endTime: b, category: 'filler' });
  await storage.saveCustomSegment('youtube', 'a:b', s(0, 5), 'Title');
  await storage.importMaps({ maps: { 'youtube:a:b': { segments: [s(10, 20)] }, bad: { segments: [s(0, 1)] }, 'x:y': { segments: [{ startTime: 1 }] } } });
  const bundle = await storage.exportMaps();
  assert.equal(bundle.maps['youtube:a:b'].segments.length, 2);

  for (const k of Object.keys(chromeMock.store)) delete chromeMock.store[k];
  const result = await storage.importMaps(JSON.parse(JSON.stringify(bundle)));
  assert.deepEqual([result.imported, result.skipped], [1, 0]);
  const [entry] = Object.values(await storage.getImportedMaps());
  assert.deepEqual([entry.videoId, entry.title, entry.segments.length], ['a:b', 'Title', 2]);
  assert.equal((await storage.importMaps([1])).errors.length, 1);
});

test('updating from 2.0 keeps old preferences and drops mislabelled SponsorBlock maps', async () => {
  chromeMock.store.streamshield_preferences = { gore: true };
  chromeMock.store[KEY.ai] = { 'youtube:x': { source: 'sponsorblock', segments: [] }, 'youtube:y': { source: 'ai', segments: [] } };
  await chromeMock.listeners.installed({ reason: 'install' });
  assert.equal((await storage.getPreferences()).gore, 'skip');
  assert.equal(chromeMock.store[KEY.prefs].onboarded, undefined);
  assert.deepEqual(Object.keys(chromeMock.store[KEY.ai]), ['youtube:y']);
});

test('automatic scans stop at the number the user chose', async () => {
  chromeMock.store[KEY.settings] = { enabled: true, autoAnalyze: true, provider: 'gemini', apiKey: 'k', autoLimit: 1 };
  const isDue = async (videoId) => (await chromeMock.send({ type: 'GET_SKIP_MAP', platform: 'netflix', videoId })).autoAnalyze;
  assert.equal(await isDue('10'), true);
  await storage.incrementAIScanUsage();
  assert.equal(await isDue('11'), false);
});

test('lists: added once, looked up by video, refreshed daily, kept when offline', async () => {
  const list = (end) => jsonResponse({ name: 'Series', maps: {
    'netflix:7': { title: 'E1', segments: [{ startTime: 0, endTime: end, category: 'recap' }] },
    'netflix:8': { segments: [{ startTime: 5, endTime: 1, category: 'recap' }] },
  } });
  respond = () => list(40);
  const url = 'https://github.com/someone/skips/blob/main/list.json';
  assert.deepEqual(await chromeMock.send({ type: 'ADD_LIST', url }), { success: true, name: 'Series', count: 1 });
  assert.equal(requests[0].url, 'https://raw.githubusercontent.com/someone/skips/main/list.json');
  const lookup = () => chromeMock.send({ type: 'GET_SKIP_MAP', platform: 'netflix', videoId: '7' });
  let result = await lookup();
  assert.deepEqual([result.sources[0].name, result.skipMap.segments[0].endTime], ['Series', 40]);
  assert.equal(requests.length, 1, 'a fresh list is not loaded again');

  const age = () => { for (const l of Object.values(chromeMock.store.skiplazier_lists)) { l.updatedAt = 0; delete l.triedAt; } };
  const settle = () => new Promise((resolve) => setTimeout(resolve, 20));
  age();
  respond = () => new Response('', { status: 500 });
  await lookup();
  await settle();
  assert.equal((await lookup()).skipMap.segments[0].endTime, 40, 'the old copy stays');
  age();
  respond = () => list(50);
  await lookup();
  await settle();
  result = await lookup();
  assert.equal(result.skipMap.segments[0].endTime, 50);

  await storage.hideSegment('netflix:7', result.sources[0].segments[0]);
  assert.equal((await lookup()).skipMap, null, 'a part from a list can be hidden');
  assert.match((await chromeMock.send({ type: 'ADD_LIST', url: 'http://example.com/x' })).error, /https/);
  respond = () => new Response('<html>');
  assert.match((await chromeMock.send({ type: 'ADD_LIST', url: 'https://example.com/x' })).error, /no skip list/);
});

test('channel rules disappear once they do nothing', async () => {
  await storage.setSourceRule('youtube:/@a', 'A', { off: true });
  await storage.setSourceRule('youtube:/@a', 'A', { start: 8 });
  assert.deepEqual(await storage.getSourceRules(), { 'youtube:/@a': { off: true, start: 8, label: 'A' } });
  await storage.setSourceRule('youtube:/@a', 'A', { off: false, start: 0 });
  assert.deepEqual(await storage.getSourceRules(), {});
});
