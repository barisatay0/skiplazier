import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { launch, playerHtml, seek, startServer, time, videoResponse, waitForTime } from './harness.js';

const rule = (startTime, endTime, category, extra = {}) => ({ startTime, endTime, category, label: `${category} scene`, ...extra });
const muted = (page) => page.evaluate(() => document.querySelector('video').muted);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let server;
before(async () => { server = await startServer(); });
after(() => server.close());

/** Run a test with its own browser profile. */
const withBrowser = (name, run) =>
  test(name, { timeout: 45000 }, async () => {
    const browser = await launch();
    try {
      await run(browser);
    } finally {
      await browser.close();
    }
  });

describe('extension', { concurrency: 3 }, () => {
  withBrowser('skips chained segments, undo returns and asks from then on', async ({ context, setPrefs, setRules, read }) => {
    await setPrefs({ intro: true });
    await setRules('generic:127.0.0.1_ep1', [rule(1, 30, 'intro'), rule(30, 50, 'filler'), rule(70, 80, 'gore')]);
    const page = await context.newPage();
    await page.goto(`${server.origin}/watch/ep1`);
    await waitForTime(page, 50);
    assert.ok((await time(page)) < 60);
    await page.getByText('Skipped intro · 49s').waitFor();
    assert.equal(await page.locator('.ss-marker-item').count(), 2, 'only enabled categories are marked');
    assert.equal((await read('skiplazier_time_saved')).totalSeconds, 49);

    await page.keyboard.press('u');
    await page.waitForFunction(() => document.querySelector('video').currentTime < 5);
    await page.getByText('Skip intro again?').waitFor();
    assert.ok((await time(page)) < 10, 'an undone segment is not skipped again');
    assert.equal((await read('skiplazier_time_saved')).totalSeconds, 0);

    await page.keyboard.press('Shift+S');
    await waitForTime(page, 30);
    await seek(page, 71);
    await pause(800);
    assert.ok((await time(page)) < 75, 'disabled categories play');
  });

  withBrowser('prompt mode and low-confidence segments ask first', async ({ context, setPrefs, setRules }) => {
    await setRules('generic:127.0.0.1_ep2', [rule(1, 30, 'filler', { confidence: 'low' }), rule(40, 60, 'filler')]);
    const page = await context.newPage();
    await page.goto(`${server.origin}/watch/ep2`);
    await page.getByText('Skip possible filler?').waitFor();
    await setPrefs({ skipMode: 'prompt' });
    await seek(page, 41);
    await page.getByText('Skip filler?').waitFor();
    assert.ok((await time(page)) < 45);
    await page.getByRole('button', { name: 'Keep watching' }).click();
    await pause(600);
    assert.equal(await page.locator('.ss-prompt-card').count(), 0, 'the question does not come back');
    await seek(page, 42);
    await page.locator('.ss-prompt-btn').click();
    await waitForTime(page, 60);
  });

  withBrowser('mutes horror scenes that are not skipped and restores the sound', async ({ context, setPrefs, setRules }) => {
    await setPrefs({ muteJumpscares: true });
    await setRules('generic:127.0.0.1_ep3', [rule(1, 4, 'horror')]);
    const page = await context.newPage();
    await page.goto(`${server.origin}/watch/ep3`);
    await page.waitForFunction(() => document.querySelector('video').muted);
    await waitForTime(page, 4.5);
    assert.equal(await muted(page), false);
    await seek(page, 2);
    await page.waitForFunction(() => document.querySelector('video').muted);
    await setPrefs({ enabled: false });
    await page.waitForFunction(() => !document.querySelector('video').muted);
  });

  withBrowser('follows SPA navigation and stays idle on pages without a video', async ({ context, worker, store }) => {
    const map = (segments) => ({ title: 't', segments });
    await store({ skiplazier_custom_maps: {
      'generic:127.0.0.1_one': map([rule(5, 40, 'filler')]),
      'generic:127.0.0.1_two': map([rule(60, 100, 'filler')]),
    } });
    const page = await context.newPage();
    await page.goto(`${server.origin}/watch/one`);
    await waitForTime(page, 40);
    await page.evaluate(() => history.pushState({}, '', '/watch/two'));
    await pause(2500);
    await seek(page, 61);
    await waitForTime(page, 100);

    const badge = () => worker.evaluate(async () => {
      const [tab] = await chrome.tabs.query({ active: true });
      return chrome.action.getBadgeText({ tabId: tab.id });
    });
    assert.equal(await badge(), '1');
    await page.goto(`${server.origin}/article`);
    await pause(1200);
    assert.equal(await badge(), '');
  });

  withBrowser('Netflix: seeks through the player API and never touches currentTime', async ({ context, setPrefs, setRules }) => {
    await setPrefs({ recap: true });
    await setRules('netflix:123', [rule(1, 30, 'recap')]);
    await context.route('https://www.netflix.com/**', (route) => route.fulfill(route.request().url().endsWith('.webm') ? videoResponse(route.request().headers().range) : {
      contentType: 'text/html',
      body: `${playerHtml(false)}<script>
        const video = document.querySelector('video');
        const native = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'currentTime');
        window.seeks = [];
        const player = { seek(ms) { seeks.push(ms); native.set.call(video, ms / 1000); } };
        window.netflix = { appContext: { state: { playerApp: { getAPI: () => ({ videoPlayer: {
          getAllPlayerSessionIds: () => ['motion-billboard-1', 'watch-2'],
          getVideoPlayerBySessionId: (id) => id === 'watch-2' && player,
        } }) } } } };
      </script>`,
    }));
    const page = await context.newPage();
    await page.goto('https://www.netflix.com/watch/123');
    await waitForTime(page, 30);
    assert.deepEqual(await page.evaluate(() => window.seeks), [30000]);
  });

  withBrowser('automatic AI scan reads captions and applies the result live', async ({ context, store, read }) => {
    server.state.aiReply = { segments: [rule(20, 60, 'filler')], confidence: 'high' };
    await store({ skiplazier_ai_settings: { enabled: true, autoAnalyze: true, provider: 'local', customModel: 'test', customEndpoint: `${server.origin}/v1` } });
    const page = await context.newPage();
    await page.goto(`${server.origin}/article`);
    await pause(1500);
    assert.equal(server.aiRequests.length, 0, 'pages without video are never analyzed');

    await page.goto(`${server.origin}/watch/ep-ai`);
    await page.locator('.ss-marker-item').first().waitFor({ state: 'attached', timeout: 12000 });
    assert.equal(server.aiRequests.length, 1);
    const prompt = server.aiRequests[0].messages[1].content;
    assert.match(prompt, /\[0:02\] Previously on Example Show/);
    assert.match(prompt, /\[1:30\] This video is brought to you/);
    assert.match(prompt, /120 seconds/);
    assert.equal((await read('skiplazier_ai_maps'))['generic:127.0.0.1_ep-ai'].analysisMethod, 'subtitle');
    await seek(page, 21);
    await waitForTime(page, 60);
  });

  withBrowser('frame capture samples the whole video and restores playback', async ({ context, worker }) => {
    const page = await context.newPage();
    await page.goto(`${server.origin}/watch/frames`);
    await waitForTime(page, 1);
    await pause(500);
    const result = await worker.evaluate(async () => {
      const [tab] = await chrome.tabs.query({ active: true });
      return chrome.tabs.sendMessage(tab.id, { type: 'CAPTURE_FRAMES' });
    });
    assert.equal(result.error, undefined);
    assert.equal(result.frames.length, 24);
    assert.ok(result.frames.at(-1).time > 110);
    assert.ok(result.frames.every((f) => f.data.length > 1000));
    assert.ok((await time(page)) < 10);
    assert.equal(await page.evaluate(() => document.querySelector('video').paused), false);
  });

  withBrowser('popup: finds a framed player, adds, jumps to and removes parts', async ({ context, openPopup, read }) => {
    const page = await context.newPage();
    await page.goto(`${server.origin}/framed`);
    const player = page.frameLocator('iframe');
    await player.locator('video').waitFor();
    await pause(1500);
    const { popup, errors } = await openPopup(page);
    await popup.getByRole('heading', { name: 'Example Episode' }).waitFor();
    await popup.getByText('Nothing to skip is known').waitFor();

    await popup.getByRole('button', { name: 'Add a skip' }).click();
    await popup.getByRole('button', { name: 'Start at the current position' }).click();
    await popup.waitForFunction(() => /^\d+:\d\d$/.test(document.getElementById('custom-start').value));
    await popup.fill('#custom-start', '1:00');
    await popup.reload();
    await popup.locator('#custom-start').waitFor();
    assert.equal(await popup.inputValue('#custom-start'), '1:00', 'a started entry survives closing the popup');
    await popup.fill('#custom-end', '0:30');
    await popup.click('#btn-add-segment');
    await popup.getByText('The end has to be later').waitFor();
    await popup.fill('#custom-end', '1:30');
    await popup.selectOption('#custom-category', 'intro');
    await popup.click('#btn-add-segment');

    await popup.getByText('Saved, but Intro is turned off').waitFor();
    await popup.getByText('in categories you have turned off').waitFor();
    await popup.getByRole('button', { name: 'Turn on Intro' }).click();
    await popup.getByText('1 part to skip, saving you 30s.').waitFor();
    assert.equal((await read('skiplazier_preferences')).intro, true);
    await player.locator('.ss-marker-item').waitFor({ state: 'attached' });

    await popup.getByRole('button', { name: 'Watch from 1:00' }).click();
    await player.getByText('Skip intro again?').waitFor();

    await popup.getByRole('button', { name: 'Remove Intro at 1:00' }).click();
    await popup.getByText('Nothing to skip is known').waitFor();
    assert.deepEqual(await read('skiplazier_custom_maps'), {});
    await popup.getByRole('button', { name: 'Undo' }).click();
    await popup.getByText('1:00–1:30').waitFor();
    assert.deepEqual(errors, []);
  });

  withBrowser('popup: settings, themes and pages without a video', async ({ context, openPopup, read }) => {
    const page = await context.newPage();
    await page.goto(`${server.origin}/article`);
    const { popup, errors } = await openPopup(page);
    await popup.getByText('No video on this page').waitFor();

    await popup.getByRole('tab', { name: 'Video' }).focus();
    await popup.keyboard.press('ArrowLeft');
    const open = (name) => popup.locator('summary', { hasText: name }).click();
    await open('Theme');
    await popup.getByText('Daylight').click();
    await popup.waitForFunction(() => getComputedStyle(document.body).backgroundColor === 'rgb(244, 245, 248)');
    assert.equal((await read('skiplazier_preferences')).theme, 'light');

    await open('AI detection');
    await popup.fill('#ai-api-key', 'gemini-key');
    await popup.selectOption('#ai-provider', 'local');
    assert.equal(await popup.inputValue('#ai-api-key'), '', 'a key is never carried over to another provider');
    await popup.fill('#ai-custom-endpoint', `${server.origin}/v1`);
    await popup.click('#btn-test-ai-key');
    await popup.getByText('Connected to Local AI').waitFor();
    await popup.click('#btn-save-ai-settings');
    await popup.getByText('Local AI, on request').waitFor();
    assert.equal(await popup.locator('#premium-section').isVisible(), false);
    assert.deepEqual(errors, []);
  });
});
