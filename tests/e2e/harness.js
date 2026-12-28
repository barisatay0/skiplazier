/** Loads dist/chrome into a real Chromium and serves a test page with a two-minute video. */
import http from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const file = (name) => readFileSync(new URL(`../fixtures/${name}`, import.meta.url));
const extensionPath = new URL('../../dist/chrome', import.meta.url).pathname;
const video = file('video.webm');

/** Answer a (range) request for the test video. */
export function videoResponse(rangeHeader) {
  const [, from = 0, to] = /bytes=(\d+)-(\d*)/.exec(rangeHeader || '') || [];
  const start = Number(from);
  const end = to ? Number(to) : video.length - 1;
  return {
    status: 206,
    headers: {
      'Content-Type': 'video/webm', 'Accept-Ranges': 'bytes', 'Content-Length': String(end - start + 1),
      'Content-Range': `bytes ${start}-${end}/${video.length}`,
    },
    body: video.subarray(start, end + 1),
  };
}

export const playerHtml = (captions = true) => `<!DOCTYPE html><meta charset="utf-8"><title>Example Episode</title>
<body style="margin:0;background:#111"><div class="video-container watch-video--player-view" style="position:relative;width:960px;height:540px">
<video src="/video.webm" controls autoplay style="width:100%;height:100%">
${captions ? '<track kind="captions" src="/captions.vtt" srclang="en">' : ''}</video></div>`;

export async function startServer() {
  const aiRequests = [];
  const state = { aiReply: { segments: [], confidence: 'high' } };
  const server = http.createServer((req, res) => {
    const path = req.url.split('?')[0];
    if (path === '/video.webm') {
      const { status, headers, body } = videoResponse(req.headers.range);
      return res.writeHead(status, headers).end(body);
    }
    if (path === '/list.json') return res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(state.list));
    if (path === '/captions.vtt') return res.writeHead(200, { 'Content-Type': 'text/vtt' }).end(file('captions.vtt'));
    if (path === '/v1/chat/completions') {
      let body = '';
      req.on('data', (chunk) => { body += chunk; });
      req.on('end', () => {
        aiRequests.push(JSON.parse(body));
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(state.aiReply) } }] }));
      });
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html' });
    if (path.startsWith('/article')) return res.end('<title>Article</title><p>No video here</p>');
    if (path.startsWith('/framed')) return res.end('<title>Host page</title><iframe src="/watch/framed1" width="980" height="560" allow="autoplay"></iframe>');
    res.end(playerHtml());
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { origin: `http://127.0.0.1:${server.address().port}`, aiRequests, state, close: () => { server.closeAllConnections(); server.close(); } };
}

export async function launch({ welcome = false, locale = 'en-US' } = {}) {
  const executablePath = [process.env.CHROMIUM_PATH, '/usr/bin/chromium', chromium.executablePath()].find((p) => p && existsSync(p));
  if (!executablePath) throw new Error('Chromium not found: set CHROMIUM_PATH or run "npx playwright-core install chromium"');
  const context = await chromium.launchPersistentContext('', {
    executablePath,
    headless: true,
    locale,
    viewport: { width: 1000, height: 600 },
    args: [
      `--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`,
      '--autoplay-policy=no-user-gesture-required', '--mute-audio', `--lang=${locale}`,
    ],
  });
  const worker = context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker'));
  const store = (items) => worker.evaluate((data) => chrome.storage.local.set(data), items);
  const read = (key) => worker.evaluate(async (k) => (await chrome.storage.local.get(k))[k], key);

  // onInstalled writes the defaults; wait so it cannot overwrite what a test stores
  for (let i = 0; i < 50 && !(await read('skiplazier_preferences')); i++) await new Promise((r) => setTimeout(r, 50));

  // Most tests are about people who have seen the welcome page
  if (!welcome) await store({ skiplazier_preferences: { ...(await read('skiplazier_preferences')), onboarded: true } });

  return {
    context, worker, store, read,
    setPrefs: async (prefs) => store({ skiplazier_preferences: { ...(await read('skiplazier_preferences')), ...prefs } }),
    setRules: (key, segments) => store({ skiplazier_custom_maps: { [key]: { title: 'Example Episode', segments } } }),
    /** Open the popup for the page in the foreground. */
    async openPopup(page) {
      const popup = await context.newPage();
      await popup.setViewportSize({ width: 380, height: 580 });
      const errors = [];
      popup.on('pageerror', (e) => errors.push(e.message));
      await page.bringToFront();
      await popup.goto(`chrome-extension://${new URL(worker.url()).host}/popup/popup.html`);
      return { popup, errors };
    },
    close: () => context.close(),
  };
}

export const time = (page) => page.evaluate(() => document.querySelector('video').currentTime);
export const waitForTime = (page, min) =>
  page.waitForFunction((t) => document.querySelector('video')?.currentTime >= t, min, { timeout: 8000 });
export const seek = (page, t) => page.evaluate((to) => { document.querySelector('video').currentTime = to; }, t);
