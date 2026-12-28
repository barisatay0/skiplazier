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
const withBrowser = (name, run, options) =>
  test(name, { timeout: 45000 }, async () => {
    const browser = await launch(options);
    try {
      await run(browser);
    } finally {
      await browser.close();
    }
  });

describe('extension', { concurrency: 3 }, () => {
  withBrowser('skips chained segments, undo returns and asks from then on', async ({ context, setPrefs, setRules, read }) => {
    await setRules('generic:127.0.0.1_ep1', [rule(1, 30, 'intro'), rule(30, 50, 'filler'), rule(70, 80, 'gore')]);
    const page = await context.newPage();
    await page.goto(`${server.origin}/watch/ep1`);
    await waitForTime(page, 50);
    assert.ok((await time(page)) < 60);
    await page.getByText('Skipped intro · 49s').waitFor();
    assert.equal(await page.locator('.ss-marker-item').count(), 2, 'categories that are off are not marked');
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

  withBrowser('"Ask first" and low-confidence segments ask', async ({ context, setPrefs, setRules }) => {
    await setRules('generic:127.0.0.1_ep2', [rule(1, 30, 'filler', { confidence: 'low' }), rule(40, 60, 'filler')]);
    const page = await context.newPage();
    await page.goto(`${server.origin}/watch/ep2`);
    await page.getByText('Skip possible filler?').waitFor();
    await setPrefs({ filler: 'ask' });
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

  withBrowser('mutes, hides or speeds up scenes, restores everything, and can be stopped', async ({ context, setPrefs, setRules }) => {
    await setPrefs({ horror: 'mute', gore: 'hide', filler: 'fast' });
    await setRules('generic:127.0.0.1_ep3', [rule(1, 4, 'horror'), rule(20, 40, 'gore'), rule(60, 90, 'filler')]);
    const page = await context.newPage();
    await page.goto(`${server.origin}/watch/ep3`);
    const state = () => page.evaluate(() => {
      const v = document.querySelector('video');
      return [v.muted, v.style.opacity, v.playbackRate].join();
    });
    const becomes = async (expected) => {
      for (let i = 0; i < 40 && (await state()) !== expected; i++) await pause(100);
      assert.equal(await state(), expected);
    };
    await becomes('true,,1');
    await waitForTime(page, 4.5);
    await becomes('false,,1');

    await seek(page, 21);
    await becomes('true,0,1');
    await page.getByText('Hiding gore · 20s').waitFor();
    await setPrefs({ enabled: false });
    await becomes('false,,1');
    await setPrefs({ enabled: true });
    await becomes('true,0,1');
    await page.getByRole('button', { name: 'Show' }).click();
    await becomes('false,,1');

    await seek(page, 61);
    await becomes('false,,2');
    await page.getByRole('button', { name: 'Normal speed' }).click();
    await becomes('false,,1');
    await pause(500);
    assert.equal(await state(), 'false,,1', 'stays off once stopped');
  });

  withBrowser('rewinding while a skip still loads counts as the wish to watch', async ({ context, setRules }) => {
    await setRules('generic:127.0.0.1_back', [rule(3, 60, 'filler')]);
    const page = await context.newPage();
    await page.goto(`${server.origin}/watch/back`);
    await page.evaluate(() => {
      const video = document.querySelector('video');
      video.addEventListener('seeking', () => { if (video.currentTime >= 60) video.currentTime = 4; });
    });
    await page.getByText('Skip filler again?').waitFor();
    assert.ok((await time(page)) < 20);
  });

  withBrowser('Shift+A marks a part while watching', async ({ context, read }) => {
    const page = await context.newPage();
    await page.goto(`${server.origin}/watch/mark`);
    await waitForTime(page, 1);
    await pause(1200);
    await page.keyboard.press('Shift+A');
    await page.getByText('Part starts at 0:0').waitFor();
    await seek(page, 30);
    await pause(300);
    await page.getByRole('button', { name: 'Ends here' }).click();
    await page.getByLabel('What is it?').selectOption('sponsor');
    await page.getByRole('button', { name: 'Save' }).click();
    await page.getByText('Saved', { exact: true }).waitFor();
    const [segment] = (await read('skiplazier_custom_maps'))['generic:127.0.0.1_mark'].segments;
    assert.equal(segment.category, 'sponsor');
    assert.ok(segment.startTime < 10 && segment.endTime >= 30 && segment.endTime < 33, JSON.stringify(segment));
    await page.locator('.ss-marker-item').waitFor({ state: 'attached' });
    assert.equal(await page.evaluate(() => document.querySelector('video').paused), false);
  });

  withBrowser('site rules: skip the first seconds always, or never skip', async ({ context, setRules, store }) => {
    const rules = (value) => store({ skiplazier_source_rules: { '127.0.0.1': { label: '127.0.0.1', ...value } } });
    await rules({ start: 25 });
    await setRules('generic:127.0.0.1_rules', [rule(50, 80, 'filler')]);
    const page = await context.newPage();
    await page.goto(`${server.origin}/watch/rules`);
    await waitForTime(page, 25);
    await rules({ off: true });
    await pause(300);
    await seek(page, 51);
    await pause(1000);
    assert.ok((await time(page)) < 60, 'nothing is skipped on an excluded site');
    assert.equal(await page.locator('.ss-marker-item').count(), 0);
  });

  withBrowser('YouTube: chapters become parts, and a channel can be excluded', async ({ context, setPrefs, store }) => {
    await setPrefs({ useSponsorBlock: false });
    const chapters = [['0:00', 'Hello'], ['0:20', 'Sponsor'], ['0:35', 'The topic']];
    const body = `<!DOCTYPE html><meta charset="utf-8"><title>Talk - YouTube</title><body>
      <div id="movie_player" class="html5-video-player" style="position:relative;width:900px;height:500px">
      <video class="html5-main-video video-stream" src="/video.webm" autoplay style="width:100%;height:100%"></video></div>
      <ytd-watch-metadata video-id="abcdefghijk"><div id="channel-name"><a href="/@someone">Someone</a></div></ytd-watch-metadata>
      ${chapters.map(([at, title]) => `<ytd-macro-markers-list-item-renderer><a id="endpoint" href="/watch?v=abcdefghijk&t=1s">
        <h3 class="macro-markers" title="${title}">${title}</h3><div id="time">${at}</div></a></ytd-macro-markers-list-item-renderer>`).join('')}`;
    await context.route('https://www.youtube.com/**', (route) => route.fulfill(
      route.request().url().endsWith('.webm') ? videoResponse(route.request().headers().range) : { contentType: 'text/html', body }));
    const page = await context.newPage();
    await page.goto('https://www.youtube.com/watch?v=abcdefghijk');
    await waitForTime(page, 1);
    await page.locator('.ss-marker-item').waitFor({ state: 'attached' });
    await seek(page, 21);
    await waitForTime(page, 35);
    await page.getByText('Skipped sponsor').waitFor();

    await store({ skiplazier_source_rules: { 'youtube:/@someone': { label: 'Someone', off: true } } });
    await page.reload();
    await waitForTime(page, 1);
    await seek(page, 21);
    await pause(1500);
    assert.ok((await time(page)) < 30);
  });

  withBrowser('presses the skip button of the site, once per video', async ({ context, setPrefs }) => {
    await context.route('https://www.netflix.com/**', (route) => route.fulfill(route.request().url().endsWith('.webm') ? videoResponse(route.request().headers().range) : {
      contentType: 'text/html',
      body: `${playerHtml(false)}<button data-uia="player-skip-intro">Skip Intro</button><button data-uia="next-episode-seamless-button">Next Episode</button><script>
        window.presses = [];
        for (const b of document.querySelectorAll('button')) b.onclick = () => {
          presses.push(b.textContent);
          if (b.textContent === 'Skip Intro') document.querySelector('video').currentTime = 45;
        };
      </script>`,
    }));
    const page = await context.newPage();
    await page.goto('https://www.netflix.com/watch/9');
    await waitForTime(page, 45);
    await page.getByText('Skipped intro').waitFor();
    await pause(2200);
    assert.deepEqual(await page.evaluate(() => window.presses), ['Skip Intro'], 'credits are off, and the intro is not pressed twice');
    await setPrefs({ useSkipButtons: false });
    await page.goto('https://www.netflix.com/watch/10');
    await waitForTime(page, 3);
    assert.deepEqual(await page.evaluate(() => window.presses), []);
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
    await popup.selectOption('#custom-category', 'outro');
    await popup.click('#btn-add-segment');

    await popup.getByText('Saved, but Outro is turned off').waitFor();
    await popup.getByText('in categories you have turned off').waitFor();
    await popup.getByRole('button', { name: 'Turn on Outro' }).click();
    await popup.getByText('1 part to skip, saving you 30s.').waitFor();
    assert.equal((await read('skiplazier_preferences')).outro, 'skip');
    await player.locator('.ss-marker-item').waitFor({ state: 'attached' });

    await popup.getByRole('button', { name: 'Watch from 1:00' }).click();
    await player.getByText('Skip outro again?').waitFor();

    await popup.getByRole('button', { name: 'Remove Outro at 1:00' }).click();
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
    await open('Appearance');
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
    await open('Help and about');
    assert.match(await popup.getByRole('link', { name: 'Report a problem' }).getAttribute('href'), /github\.com\/barisatay0\/skiplazier\/issues\/new/);
    assert.equal(await popup.locator('#premium-section').isVisible(), false);
    assert.deepEqual(errors, []);
  });

  withBrowser('popup: rules for a site, sharing by code and by list', async ({ context, openPopup, setRules, read, store }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await setRules('generic:127.0.0.1_share', [rule(50, 80, 'filler')]);
    const page = await context.newPage();
    await page.goto(`${server.origin}/watch/share`);
    await waitForTime(page, 1);
    await pause(1200);
    const { popup, errors } = await openPopup(page);
    await popup.getByText('0:50–1:20').waitFor();
    await popup.getByRole('button', { name: 'Share' }).click();
    await popup.getByText('Code copied').waitFor();
    const code = await popup.evaluate(() => navigator.clipboard.readText());

    await popup.getByText('Only for 127.0.0.1').click();
    await popup.fill('#rule-start', '12');
    await popup.locator('#rule-start').blur();
    await popup.getByText('Your rule here').waitFor();
    assert.equal((await read('skiplazier_source_rules'))['127.0.0.1'].start, 12);
    await popup.locator('#rule-off').click();
    await popup.getByText('Nothing is skipped here').waitFor();

    await store({ skiplazier_custom_maps: {} });
    await popup.getByRole('tab', { name: 'Settings' }).click();
    await popup.locator('summary', { hasText: 'Lists and codes' }).click();
    const add = async (text) => {
      await popup.fill('#list-url', text);
      await popup.click('#btn-add-list');
    };
    await add(code);
    await popup.getByText('Added skips for Example Episode.').waitFor();
    assert.equal((await read('skiplazier_imported_maps'))['generic:127.0.0.1_share'].segments[0].endTime, 80);

    server.state.list = { name: 'My series', maps: { 'netflix:1': { title: 'E1', segments: [rule(1, 9, 'intro')] } } };
    await add(`${server.origin}/list.json`);
    await popup.getByText('My series added. Videos: 1.').waitFor();
    await popup.getByRole('button', { name: 'Remove My series' }).click();
    await popup.getByText('My series removed.').waitFor();
    assert.deepEqual(await read('skiplazier_lists'), {});
    await add('nonsense');
    await popup.getByText('Enter the full address').waitFor();
    assert.deepEqual(errors, []);
  });

  withBrowser('welcome: choices are applied, in Turkish on request', async ({ context, openPopup, read }) => {
    const page = await context.newPage();
    await page.goto(`${server.origin}/article`);
    const { popup, errors } = await openPopup(page);
    await popup.getByText('What should SkipLazier do for you?').waitFor();
    await popup.getByText('Hide gore, horror').click();
    await popup.getByText('Skip intros and recaps').click();
    await popup.getByRole('button', { name: 'Start' }).click();
    await popup.getByRole('button', { name: 'Try it on a video' }).waitFor();
    assert.ok(context.pages().some((p) => p !== popup && p.url().endsWith('/popup/popup.html')), 'the welcome page opens after the installation');
    const prefs = await read('skiplazier_preferences');
    assert.deepEqual([prefs.sponsor, prefs.intro, prefs.outro, prefs.gore, prefs.onboarded], ['skip', 'off', 'off', 'hide', true]);

    await popup.getByRole('tab', { name: 'Settings' }).click();
    await popup.locator('summary', { hasText: 'Appearance' }).click();
    await popup.selectOption('#language', 'tr');
    await popup.getByText('Bu sayfada video yok').waitFor();
    await popup.getByRole('tab', { name: 'Filtreler' }).click();
    assert.equal(await popup.locator('#action-gore option:checked').textContent(), 'Görüntüyü gizle');
    assert.deepEqual(errors, []);
  }, { welcome: true });
});
