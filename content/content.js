/**
 * SkipLazier — Content Script (content.js)
 * ===========================================================================
 * Runs in the ISOLATED WORLD of every page and frame, but stays idle until the
 * frame plays a video worth handling.
 *
 * Responsibilities:
 *  1. Pick the platform adapter for the hostname (generic fallback)
 *  2. Track the main <video> and its ID, across SPA navigations
 *  3. Load the skip map from the service worker, request an AI scan when due
 *  4. Compare currentTime with the segments and skip, prompt or mute
 *  5. Show toast / prompt overlays and timeline markers (Shadow DOM)
 *  6. Hand subtitles, metadata and frames to the AI analysis
 *  7. Follow preference and map changes live via chrome.storage.onChanged
 * ===========================================================================
 */
import {
  CATEGORIES,
  MSG,
  STORAGE_KEYS,
  SUBTITLE_SELECTORS,
  ANALYSIS_CONFIG,
  resolveAdapter,
} from '../shared/constants.js';
import { actionFor, normalizePrefs, trimSegments } from '../shared/preferences.js';
import { findSkipButtons, segmentsFromChapters } from '../shared/site-hints.js';
import { formatDuration, setLanguage, t } from '../shared/i18n.js';
import { themeVars } from '../shared/themes.js';
import { segmentId, formatTimestamp, frameSampleTimes, parseTimeToSeconds } from '../shared/segments.js';

(function SkipLazierContentScript() {
  'use strict';

  /** Create a DOM element without HTML string interpolation. */
  function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
      if (value == null || value === false) continue;
      if (key === 'className') node.className = value;
      else node.setAttribute(key, value === true ? '' : value);
    }
    for (const child of children.flat()) {
      if (child == null || child === false) continue;
      node.append(child instanceof Node ? child : document.createTextNode(String(child)));
    }
    return node;
  }

  /** Parse a trusted static SVG icon string without using innerHTML. */
  function svgNode(markup) {
    const doc = new DOMParser().parseFromString(markup, 'image/svg+xml');
    return document.importNode(doc.documentElement, true);
  }

  // =========================================================================
  // § 2 — STATE
  // =========================================================================

  /** The adapter for this page */
  const adapter = resolveAdapter(window.location.hostname);

  /** Shortest video handled on unknown sites; filters out ads, previews and backgrounds */
  const MIN_GENERIC_DURATION = 60;

  /** Currently tracked <video> element */
  let activeVideo = null;

  /** ID of the video being played, null when there is nothing to handle */
  let currentVideoId = null;

  /** Segments of this video sorted by startTime: those of the skip map and the local ones */
  let segments = [];
  let mapSegments = [];

  /** Found on the page itself (chapters) or following from a channel rule */
  let localSegments = [];

  /** IDs the user removed in the popup */
  let hiddenIds = [];

  /** IDs of segments already skipped in this playback */
  const skippedSegments = new Set();

  /** IDs of segments the user undid or rewound into: ask instead of skipping again */
  const revisitedSegments = new Set();

  /** User preferences (kept in sync via storage listener) */
  let prefs = normalizePrefs();

  /** Rules per channel or site, and the one this video falls under */
  let sourceRules = {};
  let source = null;

  /** When the current video was first seen */
  let videoSince = 0;

  /** requestAnimationFrame handle of the skip loop */
  let rafHandle = null;

  /** Timestamp (ms) when SkipLazier last seeked; also set until the seek has landed */
  let lastOwnSeek = 0;
  let ownSeekTarget = null;

  /** No skipping before this timestamp: after an SPA navigation the old video may still play */
  let suspendedUntil = 0;

  /** True while frames are being captured for an AI scan */
  let isCapturing = false;

  /** What is being done to the scene right now, and the state to go back to */
  const applied = { mute: false, hide: false, fast: false };
  const original = { muted: false, opacity: '', rate: 1 };

  /** IDs of segments whose effect the user switched off */
  const effectsOff = new Set();

  /** Categories whose skip button of the site was already pressed for this video */
  const pressedButtons = new Set();

  const FAST_RATE = 2;

  // =========================================================================
  // § 3 — SERVICE WORKER MESSAGING
  // =========================================================================

  /**
   * Send a message to the service worker, retrying while it wakes up from idle.
   * @param {string} type — MSG constant
   * @param {Object} [data] — optional payload
   * @returns {Promise<any>}
   */
  async function sendMsg(type, data = {}) {
    const retries = 3;
    for (let i = 0; ; i++) {
      if (!chrome.runtime?.id) throw new Error('Extension context invalidated (extension reloaded)');
      try {
        return await chrome.runtime.sendMessage({ type, ...data });
      } catch (err) {
        if (i >= retries || err.message?.includes('context invalidated')) throw err;
        await new Promise((r) => setTimeout(r, 200 * 1.5 ** i));
      }
    }
  }

  // =========================================================================
  // § 4 — PREFERENCES & INCOMING MESSAGES
  // =========================================================================

  async function loadPreferences() {
    try {
      const result = await chrome.storage.local.get([STORAGE_KEYS.PREFERENCES, STORAGE_KEYS.SOURCE_RULES]);
      prefs = normalizePrefs(result[STORAGE_KEYS.PREFERENCES]);
      sourceRules = result[STORAGE_KEYS.SOURCE_RULES] || {};
      setLanguage(prefs.language);
    } catch (err) {
      console.warn('[SkipLazier] Failed to load preferences from storage:', err);
    }
  }

  let mapRefreshTimer = null;

  function onStorageChanged(changes, areaName) {
    if (areaName !== 'local') return;

    const prefsChange = changes[STORAGE_KEYS.PREFERENCES];
    if (prefsChange) {
      const lookupChanged =
        prefs.useSponsorBlock !== prefsChange.newValue?.useSponsorBlock ||
        prefs.enabled !== prefsChange.newValue?.enabled;
      prefs = normalizePrefs(prefsChange.newValue);
      setLanguage(prefs.language);
      dismissPromptOverlay();
      updateLocalSegments();
      renderTimelineMarkers();
      checkAndSkip();
      if (lookupChanged) scheduleMapRefresh();
    }

    const rulesChange = changes[STORAGE_KEYS.SOURCE_RULES];
    if (rulesChange) {
      sourceRules = rulesChange.newValue || {};
      updateLocalSegments();
      renderTimelineMarkers();
      checkAndSkip();
    }

    const mapKeys = ['AI_MAPS', 'CUSTOM_MAPS', 'IMPORTED_MAPS', 'HIDDEN_SEGMENTS', 'LISTS'];
    if (mapKeys.some((key) => changes[STORAGE_KEYS[key]])) scheduleMapRefresh();
  }

  function scheduleMapRefresh() {
    clearTimeout(mapRefreshTimer);
    mapRefreshTimer = setTimeout(fetchSkipMap, 100);
  }

  /**
   * Requests from the popup and the service worker. Every frame receives them, so only
   * the frame that plays the video may answer; the others stay silent.
   */
  function onRuntimeMessage(message, sender, sendResponse) {
    if (!activeVideo || !currentVideoId) return;
    if (message?.videoId && message.videoId !== currentVideoId) return;

    const jobs = {
      [MSG.GET_STREAM_INFO]: async () => getStreamInfo(),
      [MSG.EXTRACT_SUBTITLES]: async () => ({
        ...getStreamInfo(),
        chapters: readChapters().map((c) => `[${formatTimestamp(c.start)}] ${c.title}`).join('\n'),
        transcript: formatSubtitlesForAI(await extractSubtitles()),
      }),
      [MSG.CAPTURE_FRAMES]: captureFrames,
      [MSG.JUMP_TO]: async () => ({ success: jumpTo(message.time) }),
      [MSG.START_MARK]: async () => ({ success: startMark() }),
    };
    const job = jobs[message?.type];
    if (!job) return;

    job().then(sendResponse, (err) => sendResponse({ error: err.message }));
    return true; // Keep message channel open for async response
  }

  // =========================================================================
  // § 5 — SKIP MAP FETCHING
  // =========================================================================

  /** Increases with every fetch so a slow answer for an earlier video is ignored */
  let fetchToken = 0;

  /** Video an automatic AI scan was already requested for */
  let autoAnalyzedId = null;

  async function fetchSkipMap() {
    const token = ++fetchToken;
    const videoId = currentVideoId;
    if (!videoId) return;

    let response = null;
    try {
      response = await sendMsg(MSG.GET_SKIP_MAP, { platform: adapter.id, videoId });
      if (response?.error) throw new Error(response.error);
    } catch (err) {
      console.warn('[SkipLazier] Failed to fetch skip map:', err.message);
    }
    if (token !== fetchToken) return;

    mapSegments = response?.skipMap?.segments || [];
    hiddenIds = response?.hidden || [];
    console.log(`[SkipLazier] ${mapSegments.length} segment(s) for ${adapter.id}:${videoId}`);
    dismissPromptOverlay();
    updateLocalSegments();

    if (response?.autoAnalyze && autoAnalyzedId !== videoId) {
      autoAnalyzedId = videoId;
      // Give the page time to show the title and captions of this video
      setTimeout(() => {
        if (currentVideoId !== videoId || !activeVideo) return;
        sendMsg(MSG.AUTO_ANALYZE, { platform: adapter.id, videoId, title: getVideoTitle() }).catch(() => {});
      }, 3000);
    }
  }

  /** Chapters of a YouTube video, once the page shows those of this video. */
  function readChapters() {
    if (adapter.id !== 'youtube') return [];
    const chapters = new Map(); // The page lists them more than once
    for (const item of document.querySelectorAll('ytd-macro-markers-list-item-renderer')) {
      const link = item.querySelector('a#endpoint')?.href;
      const title = item.querySelector('h3[title], h4[title]')?.title;
      const start = parseTimeToSeconds(item.querySelector('#time')?.textContent);
      if (!link || adapter.extractVideoId(link) !== currentVideoId || !title || Number.isNaN(start)) continue;
      if (!chapters.has(start)) chapters.set(start, { start, title });
    }
    return [...chapters.values()].sort((a, b) => a.start - b.start);
  }

  /** The channel, or the site where channels are unknown. Null while the page still loads. */
  function readSource() {
    if (adapter.channelSelector && adapter.id === 'youtube') {
      const isWatchPage = window.location.pathname === '/watch';
      const shown = document.querySelector('ytd-watch-metadata')?.getAttribute('video-id');
      const link = document.querySelector(adapter.channelSelector);
      if (isWatchPage) {
        if (shown !== currentVideoId || !link?.textContent.trim()) return null;
        return { key: `youtube:${link.getAttribute('href')}`, label: link.textContent.trim(), kind: 'channel' };
      }
    }
    const host = window.location.hostname.replace(/^www\./, '');
    return { key: host, label: adapter.id === 'generic' ? host : adapter.label, kind: 'site' };
  }

  const activeRule = () => (source && sourceRules[source.key]) || null;
  const isEnabled = () => prefs.enabled && !activeRule()?.off;

  /** A channel rule may forbid skipping, so wait briefly until the page tells the channel. */
  const isSourcePending = () =>
    !source && Date.now() - videoSince < 5000 && Object.keys(sourceRules).some((key) => key.startsWith('youtube:'));

  /** Recompute what the page and the channel rule add. Cheap, so it runs every second. */
  function updateLocalSegments() {
    if (!activeVideo || !currentVideoId) return;
    source = readSource();
    const duration = isAdPlaying() ? NaN : activeVideo.duration;
    const overlaps = (seg) =>
      mapSegments.some((s) => s.category === seg.category && s.startTime < seg.endTime && s.endTime > seg.startTime);
    const fromChapters = prefs.useChapters && Number.isFinite(duration)
      ? segmentsFromChapters(readChapters(), duration).filter((seg) => !overlaps(seg) && !hiddenIds.includes(segmentId(seg)))
      : [];
    localSegments = [
      ...fromChapters.map((seg) => ({ ...seg, source: 'chapters' })),
      ...trimSegments(activeRule(), duration).map((seg) => ({ ...seg, source: 'rule' })),
    ];

    const next = [...mapSegments, ...localSegments].sort((a, b) => a.startTime - b.startTime);
    const changed = JSON.stringify(next) !== JSON.stringify(segments);
    segments = next;
    renderTimelineMarkers(changed);
  }

  // =========================================================================
  // § 6 — VIDEO METADATA
  // =========================================================================

  /** True while the platform plays an ad in the same <video> element. */
  function isAdPlaying() {
    return Boolean(adapter.adSelector && activeVideo?.closest(adapter.adSelector));
  }

  function getVideoTitle() {
    const pageTitle = (adapter.titleSelector && document.querySelector(adapter.titleSelector)?.textContent) || document.title;
    let title = pageTitle.trim();
    if (title.length < 3 || /\b(player|embed(ded)?)\b/i.test(title)) {
      title =
        document.querySelector('meta[property="og:title"]')?.content ||
        document.querySelector('h1')?.textContent ||
        title ||
        window.location.hostname;
    }
    return (adapter.titleSuffix ? title.replace(adapter.titleSuffix, '') : title).trim();
  }

  function getStreamInfo() {
    const inAd = isAdPlaying();
    return {
      platform: adapter.id,
      platformLabel: adapter.id === 'generic' ? window.location.hostname : adapter.label,
      videoId: currentVideoId,
      title: getVideoTitle(),
      channelName: (adapter.channelSelector && document.querySelector(adapter.channelSelector)?.textContent.trim()) || '',
      duration: !inAd && Number.isFinite(activeVideo.duration) ? activeVideo.duration : undefined,
      currentTime: inAd ? undefined : activeVideo.currentTime,
      source,
      localSegments,
    };
  }

  // =========================================================================
  // § 7 — SKIP ENGINE
  // =========================================================================

  function startSkipEngine() {
    if (rafHandle !== null) return;
    const tick = () => {
      if (!activeVideo || activeVideo.paused) {
        rafHandle = null; // The next "play" event starts the loop again
        return;
      }
      checkAndSkip();
      rafHandle = requestAnimationFrame(tick);
    };
    rafHandle = requestAnimationFrame(tick);
  }

  function stopSkipEngine() {
    if (rafHandle !== null) cancelAnimationFrame(rafHandle);
    rafHandle = null;
  }

  /** What to do with a segment now: guesses and undone skips are asked about first. */
  function currentAction(seg) {
    const action = actionFor(seg, prefs);
    return action === 'skip' && (seg.confidence === 'low' || revisitedSegments.has(segmentId(seg))) ? 'ask' : action;
  }

  function checkAndSkip() {
    if (!activeVideo || isCapturing) return;
    if (!isEnabled() || isAdPlaying()) {
      applyEffects(null);
      dismissPromptOverlay();
      return;
    }
    if (activeVideo.paused || activeVideo.seeking || isSourcePending()) return;
    if (Date.now() - lastOwnSeek < 150 || Date.now() < suspendedUntil) return;

    const ct = activeVideo.currentTime;
    const current = segments.filter((seg) => ct >= seg.startTime && ct < seg.endTime);
    const open = current.filter((seg) => !skippedSegments.has(segmentId(seg)));

    const target = open.find((seg) => currentAction(seg) === 'skip');
    if (target) {
      performSkip(target);
      return;
    }
    // The strongest effect wins where segments overlap
    const withEffect = current.filter((seg) => !effectsOff.has(segmentId(seg)));
    applyEffects(
      ['hide', 'mute', 'fast']
        .map((action) => withEffect.find((seg) => actionFor(seg, prefs) === action))
        .find(Boolean) || null
    );

    const question = open.find((seg) => currentAction(seg) === 'ask');
    if (question) showPromptOverlay(question);
    else dismissPromptOverlay();
  }

  /** Segment whose effect is on, and since when it plays fast */
  let effectSegment = null;
  let fastFrom = 0;

  /** Mute, hide or speed up the scene of `seg`, and undo that for null. */
  function applyEffects(seg) {
    if (!activeVideo) return;
    const action = seg && actionFor(seg, prefs);
    const video = activeVideo;

    const mute = action === 'mute' || action === 'hide';
    if (mute !== applied.mute) {
      if (mute) {
        original.muted = video.muted;
        video.muted = true;
      } else if (video.muted) {
        video.muted = original.muted; // Still muted, so the user did not change it meanwhile
      }
      applied.mute = mute;
    }

    const hide = action === 'hide';
    if (hide !== applied.hide) {
      if (hide) original.opacity = video.style.opacity;
      video.style.opacity = hide ? '0' : original.opacity;
      applied.hide = hide;
    }

    const fast = action === 'fast';
    if (fast !== applied.fast) {
      if (fast) {
        original.rate = video.playbackRate;
        fastFrom = video.currentTime;
        video.playbackRate = Math.max(FAST_RATE, original.rate);
      } else {
        const played = video.currentTime - fastFrom;
        const saved = Math.round(played / original.rate - played / Math.max(FAST_RATE, original.rate));
        if (video.playbackRate === Math.max(FAST_RATE, original.rate)) video.playbackRate = original.rate;
        if (saved > 0 && effectSegment && !video.seeking) {
          sendMsg(MSG.RECORD_SKIP, { duration: saved, category: effectSegment.category }).catch(() => {});
        }
      }
      applied.fast = fast;
    }

    const id = seg && segmentId(seg);
    if (id !== (effectSegment && segmentId(effectSegment))) {
      effectSegment = seg;
      dismissEffectCard();
      if (seg) showEffectCard(seg, action);
    }
  }

  /**
   * Move playback to `time`.
   * @returns {boolean} false when the platform refused the seek
   */
  function seekTo(time) {
    if (adapter.seekViaBridge) {
      const event = new CustomEvent('skiplazier:seek', { detail: time, cancelable: true });
      window.dispatchEvent(event);
      if (!event.defaultPrevented) return false;
    } else {
      activeVideo.currentTime = time;
    }
    lastOwnSeek = Date.now();
    ownSeekTarget = time;
    return true;
  }

  /** Go to a moment on purpose: a segment there plays, with an offer to skip it. */
  function jumpTo(time) {
    if (!Number.isFinite(time) || isAdPlaying()) return false;
    for (const seg of segments) {
      if (time < seg.startTime || time >= seg.endTime) continue;
      revisitedSegments.add(segmentId(seg));
      skippedSegments.delete(segmentId(seg));
    }
    return seekTo(time);
  }

  function performSkip(seg) {
    const from = activeVideo.currentTime;
    const chain = [segmentId(seg)];
    let target = seg.endTime;

    // Continue through enabled segments that start where this one ends
    for (const next of segments) {
      const id = segmentId(next);
      if (chain.includes(id) || skippedSegments.has(id)) continue;
      if (currentAction(next) !== 'skip') continue;
      if (target >= next.startTime - 0.5 && target < next.endTime) {
        chain.push(id);
        target = next.endTime;
      }
    }
    if (activeVideo.duration) target = Math.min(target, activeVideo.duration);

    chain.forEach((id) => {
      skippedSegments.add(id);
      revisitedSegments.delete(id);
    });
    dismissPromptOverlay();
    applyEffects(null);

    if (!seekTo(target)) {
      console.warn('[SkipLazier] The player did not accept the skip');
      return;
    }

    const duration = Math.max(1, Math.round(target - from));
    console.log(`[SkipLazier] Skipped ${formatTimestamp(from)} → ${formatTimestamp(target)} (${seg.category})`);
    showToast(seg, duration, () => undoSkip(chain, from, duration, seg.category));
    sendMsg(MSG.RECORD_SKIP, { duration, category: seg.category }).catch(() => {});
  }

  function undoSkip(chain, from, duration, category) {
    if (!activeVideo || !seekTo(from)) return;
    chain.forEach((id) => {
      skippedSegments.delete(id);
      revisitedSegments.add(id);
    });
    sendMsg(MSG.UNDO_SKIP, { duration, category }).catch(() => {});
  }

  /**
   * Press the site's own "Skip intro" button when that category is set to skip. Once per
   * category and video, so rewinding to an intro plays it.
   */
  function pressSkipButton() {
    if (!prefs.useSkipButtons || !isEnabled() || !activeVideo || activeVideo.paused || isAdPlaying() || isCapturing) return;
    if (!currentVideoId || Date.now() < suspendedUntil) return;
    const found = findSkipButtons(adapter.id, findVideoContainer())
      .find(({ category }) => prefs[category] === 'skip' && !pressedButtons.has(category));
    if (!found) return;

    const { button, category } = found;
    const from = activeVideo.currentTime;
    const videoId = currentVideoId;
    pressedButtons.add(category);
    button.click();
    console.log(`[SkipLazier] Pressed the skip button of the site (${category})`);

    // The player needs a moment; the jump tells how much was skipped
    let checks = 0;
    const timer = setInterval(() => {
      const gone = currentVideoId !== videoId || !activeVideo;
      const skipped = gone ? 0 : Math.round(activeVideo.currentTime - from - (checks + 1) * 0.25);
      if (skipped >= 3) {
        const seg = { category, startTime: from, endTime: activeVideo.currentTime };
        showToast(seg, skipped, () => {
          if (seekTo(from)) sendMsg(MSG.UNDO_SKIP, { duration: skipped, category }).catch(() => {});
        });
        sendMsg(MSG.RECORD_SKIP, { duration: skipped, category }).catch(() => {});
      }
      if (gone || skipped >= 3 || ++checks > 16) clearInterval(timer);
    }, 250);
  }

  // =========================================================================
  // § 8 — CARDS ON THE VIDEO (Shadow DOM via plain div)
  // =========================================================================

  /**
   * Create a plain <div> with an attached Shadow DOM root.
   *
   * @returns {HTMLDivElement} — a div with `.shadowRoot` already attached
   */
  function createShadowContainer() {
    const el = document.createElement('div');
    el.attachShadow({ mode: 'open' });
    return el;
  }

  // The host spans the player, so the card can adapt to the player's width
  const CARD_CSS = `
    :host {
      position: absolute; left: 12px; right: 20px;
      z-index: 2147483645; pointer-events: none;
      container-type: inline-size;
      font: 13px/1.35 system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
    }
    .ss-card {
      position: relative; box-sizing: border-box;
      width: fit-content; max-width: min(100%, 420px); margin-left: auto;
      display: flex; align-items: center; gap: 10px; padding: 8px;
      overflow: hidden; pointer-events: auto; text-align: left;
      background: var(--surface); color: var(--text);
      border: 1px solid var(--line); border-radius: 12px;
      box-shadow: 0 6px 24px rgb(0 0 0 / 0.4);
      transition: opacity 0.2s, transform 0.2s;
    }
    .ss-card.ss-fade-out { opacity: 0; transform: translateY(6px); }
    .ss-icon {
      flex: none; display: grid; place-items: center;
      width: 32px; height: 32px; border-radius: 7px; color: #12141c;
    }
    .ss-icon svg { width: 18px; height: 18px; }
    .ss-body { flex: 1; min-width: 0; padding-right: 6px; }
    .ss-title { font-weight: 600; white-space: nowrap; }
    .ss-desc { font-size: 12px; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    button { font: inherit; cursor: pointer; border: 0; border-radius: 7px; color: var(--text); }
    button:focus-visible { outline: 2px solid var(--text); outline-offset: 2px; }
    .ss-action {
      flex: none; display: flex; align-items: center; gap: 8px;
      height: 32px; padding: 0 10px; font-weight: 600; background: var(--raised);
    }
    .ss-action.ss-primary { background: var(--accent); color: var(--onAccent); }
    .ss-action:hover { filter: brightness(1.12); }
    select { font: inherit; font-size: 12px; margin-top: 2px; padding: 2px 4px; border-radius: 5px; border: 1px solid var(--line); background: var(--raised); color: var(--text); }
    kbd { font: inherit; font-size: 11px; font-weight: 500; opacity: 0.75; }
    .ss-close { flex: none; width: 28px; height: 32px; padding: 0; background: none; color: var(--muted); font-size: 18px; line-height: 1; }
    .ss-close:hover { background: var(--raised); color: var(--text); }
    .ss-progress {
      position: absolute; left: 0; bottom: 0; width: 100%; height: 2px;
      transform-origin: left; animation: ss-shrink 5s linear forwards;
    }
    /* Reaching for the button must not make the card disappear */
    .ss-card:hover .ss-progress, .ss-card:focus-within .ss-progress { animation-play-state: paused; }
    @keyframes ss-shrink { to { transform: scaleX(0); } }
    @media (prefers-reduced-motion: no-preference) {
      .ss-card { animation: ss-in 0.25s cubic-bezier(0.16, 1, 0.3, 1); }
      @keyframes ss-in { from { opacity: 0; transform: translateY(10px); } }
    }
    @container (max-width: 420px) { .ss-desc, kbd { display: none; } }
  `;

  /** Build a card and put it into the player. */
  function showCard(seg, { className, title, button, buttonClass, extra = null, bottom = 80, body = null }) {
    const cat = CATEGORIES[seg.category];
    const card = createShadowContainer();
    card.style.cssText = `${themeVars(prefs.theme)};bottom:${bottom}px`;

    const style = el('style', {}, CARD_CSS);
    const icon = el('div', { className: 'ss-icon', style: `background: ${cat.color}` }, svgNode(cat.svg));
    const titleEl = el('div', { className: 'ss-title' }, title[0].toLocaleUpperCase(t.language) + title.slice(1));
    const bodyContent = body || (seg.label ? el('div', { className: 'ss-desc', title: t(seg.label) }, t(seg.label)) : null);
    const bodyEl = el('div', { className: 'ss-body' }, titleEl, bodyContent);
    const actionBtn = el('button', { className: `ss-action ${buttonClass}`, type: 'button' }, button);
    const cardEl = el('div', { className: `ss-card ${className}`, role: 'status' }, icon, bodyEl, actionBtn, extra);
    card.shadowRoot.replaceChildren(style, cardEl);

    // Players react to clicks and keys anywhere on them, e.g. with pause
    for (const type of ['click', 'dblclick', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'keydown', 'keyup']) {
      card.addEventListener(type, (e) => e.stopPropagation());
    }

    const container = findVideoContainer();
    if (container) {
      if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
      container.appendChild(card);
    } else {
      card.style.position = 'fixed';
      document.body.appendChild(card);
    }
    return card;
  }

  const categoryName = (seg) => t(CATEGORIES[seg.category].label).toLocaleLowerCase(t.language);
  const closeButton = (label) =>
    el('button', { className: 'ss-close', type: 'button', title: label, 'aria-label': label }, '×');
  const progressBar = (color) =>
    el('div', { className: 'ss-progress', style: `background: ${color}` });
  const keyButton = (label, key) => [label, ' ', el('kbd', {}, key)];

  /** Reference to the current toast element (only one at a time) */
  let currentToast = null;

  /**
   * Show a toast notification when a segment is skipped.
   *
   * @param {Object} seg        — segment that was skipped
   * @param {number} duration   — skip duration in seconds
   * @param {Function} onUndo   — called when the user undoes the skip
   */
  function showToast(seg, duration, onUndo) {
    if (prefs.showOverlayUI === false) return;
    dismissToast();

    const { color } = CATEGORIES[seg.category];
    const toast = showCard(seg, {
      className: 'ss-toast',
      title: t('Skipped {name} · {time}', { name: categoryName(seg), time: formatDuration(duration) }),
      button: keyButton(t('Undo'), 'U'),
      buttonClass: 'ss-undo',
      extra: progressBar(color),
    });
    toast.shadowRoot.querySelector('.ss-undo').addEventListener('click', () => {
      dismissToast();
      onUndo();
    });
    // The shrinking bar is the timer, so hovering pauses both
    toast.shadowRoot.querySelector('.ss-progress').addEventListener('animationend', () => {
      toast.shadowRoot.querySelector('.ss-card').classList.add('ss-fade-out');
      setTimeout(() => { if (currentToast === toast) dismissToast(); }, 200);
    });
    currentToast = toast;
  }

  /** Immediately remove the toast from the DOM. */
  function dismissToast() {
    currentToast?.remove();
    currentToast = null;
  }

  /** Tells what is being done to the scene, with a way out. */
  let effectCard = null;

  function dismissEffectCard() {
    effectCard?.remove();
    effectCard = null;
  }

  function showEffectCard(seg, action) {
    if (prefs.showOverlayUI === false) return;
    const name = categoryName(seg);
    const time = formatDuration(seg.endTime - seg.startTime);
    const [title, button] = {
      hide: [t('Hiding {name} · {time}', { name, time }), t('Show')],
      mute: [t('Muted {name} · {time}', { name, time }), t('Unmute')],
      fast: [t('Playing {name} at {rate}×', { name, rate: FAST_RATE }), t('Normal speed')],
    }[action];
    effectCard = showCard(seg, {
      className: 'ss-effect', title, button, buttonClass: 'ss-stop-effect',
      // A hidden picture needs its explanation for as long as it is hidden
      extra: action === 'hide' ? null : progressBar(CATEGORIES[seg.category].color),
    });
    const card = effectCard;
    card.shadowRoot.querySelector('.ss-progress')?.addEventListener('animationend', () => card.remove());
    card.shadowRoot.querySelector('.ss-stop-effect').addEventListener('click', () => {
      effectsOff.add(segmentId(seg));
      applyEffects(null);
    });
  }

  // =========================================================================
  // § 8.4 — MARK A PART WHILE WATCHING
  // =========================================================================

  /** {from, videoId, card} while a part is being marked */
  let mark = null;

  function cancelMark() {
    mark?.card?.remove();
    mark = null;
  }

  /** @returns {boolean} whether marking started */
  function startMark() {
    if (!activeVideo || !currentVideoId || isAdPlaying()) return false;
    cancelMark();
    dismissToast();
    mark = { from: activeVideo.currentTime, videoId: currentVideoId };
    const seg = { category: 'filler', startTime: mark.from, endTime: mark.from };
    mark.card = showCard(seg, {
      className: 'ss-mark',
      title: t('Part starts at {time}', { time: formatTimestamp(mark.from) }),
      body: el('div', { className: 'ss-desc' }, t('Play or jump to where it ends')),
      button: keyButton(t('Ends here'), '⇧A'),
      buttonClass: 'ss-primary ss-mark-end',
      extra: closeButton(t('Cancel')),
    });
    mark.card.shadowRoot.querySelector('.ss-mark-end').addEventListener('click', finishMark);
    mark.card.shadowRoot.querySelector('.ss-close').addEventListener('click', cancelMark);
    return true;
  }

  /** The end is known: ask what it was and save it. */
  function finishMark() {
    if (!mark || !activeVideo) return;
    const [startTime, endTime] = [mark.from, activeVideo.currentTime].sort((a, b) => a - b);
    if (endTime - startTime < 1) return;
    mark.card.remove();

    const options = Object.values(CATEGORIES).map(({ id, label }) => el('option', { value: id }, t(label)));
    const { videoId } = mark;
    const card = showCard({ category: 'filler', startTime, endTime }, {
      className: 'ss-mark',
      title: `${formatTimestamp(startTime)}–${formatTimestamp(endTime)}`,
      body: el('select', { 'aria-label': t('What is it?') }, options),
      button: t('Save'),
      buttonClass: 'ss-primary ss-mark-save',
      extra: closeButton(t('Cancel')),
    });
    mark.card = card;
    const select = card.shadowRoot.querySelector('select');
    select.addEventListener('change', () => {
      const icon = card.shadowRoot.querySelector('.ss-icon');
      icon.style.background = CATEGORIES[select.value].color;
      icon.replaceChildren(svgNode(CATEGORIES[select.value].svg));
    });
    card.shadowRoot.querySelector('.ss-close').addEventListener('click', cancelMark);
    card.shadowRoot.querySelector('.ss-mark-save').addEventListener('click', async () => {
      const segment = { startTime: Math.round(startTime * 10) / 10, endTime: Math.round(endTime * 10) / 10, category: select.value };
      const title = card.shadowRoot.querySelector('.ss-title');
      try {
        const res = await sendMsg(MSG.SAVE_CUSTOM_SEGMENT, { platform: adapter.id, videoId, title: getVideoTitle(), segment });
        if (!res?.success) throw new Error(res?.error);
        title.textContent = t('Saved');
        setTimeout(() => { if (mark?.card === card) cancelMark(); }, 1200);
      } catch (err) {
        console.error('[SkipLazier] Could not save the part:', err);
        title.textContent = t('Could not be saved');
      }
    });
  }

  // =========================================================================
  // § 8.5 — PROMPT TO SKIP
  // =========================================================================

  let currentPrompt = null;
  let activePromptId = null;

  function showPromptOverlay(seg) {
    const id = segmentId(seg);
    if (prefs.showOverlayUI === false) return;
    if (currentPrompt && activePromptId === id) return;
    dismissPromptOverlay();

    const name = categoryName(seg);
    let title = t('Skip {name}?', { name });
    if (revisitedSegments.has(id)) title = t('Skip {name} again?', { name });
    else if (seg.confidence === 'low') title = t('Skip possible {name}?', { name });

    const prompt = showCard(seg, {
      className: 'ss-prompt-card',
      title,
      button: keyButton(t('Skip {time}', { time: formatDuration(seg.endTime - seg.startTime) }), '⇧S'),
      buttonClass: 'ss-primary ss-prompt-btn',
      extra: closeButton(t('Keep watching')),
      bottom: currentToast ? 140 : 80, // Above a toast that is still showing
    });
    prompt.shadowRoot.querySelector('.ss-prompt-btn').addEventListener('click', () => performSkip(seg));
    prompt.shadowRoot.querySelector('.ss-close').addEventListener('click', () => {
      skippedSegments.add(id); // Settled: no more questions unless the user rewinds
      dismissPromptOverlay();
    });
    activePromptId = id;
    currentPrompt = prompt;
  }

  function dismissPromptOverlay() {
    currentPrompt?.remove();
    currentPrompt = null;
    activePromptId = null;
  }

  // =========================================================================
  // § 9 — KEYBOARD SHORTCUTS
  // =========================================================================

  /** Click the button of an overlay, keeping the key press away from the player. */
  function triggerOverlay(event, overlay, selector) {
    const button = overlay?.shadowRoot?.querySelector(selector);
    if (!button) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    button.click();
  }

  function onKeyDown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const el = e.composedPath()[0];
    if (el?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el?.tagName)) return;

    const key = e.key.toLowerCase();
    if (key === 'u') triggerOverlay(e, currentToast, '.ss-undo');
    if (e.shiftKey && key === 'a' && activeVideo && currentVideoId) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!mark) startMark();
      else mark.card.shadowRoot.querySelector('.ss-mark-end, .ss-mark-save')?.click();
      return;
    }
    if ((e.shiftKey && key === 's') || key === ']') triggerOverlay(e, currentPrompt, '.ss-prompt-btn');
  }

  // =========================================================================
  // § 10 — VIDEO DISCOVERY & NAVIGATION
  // =========================================================================

  /** Find <video> elements inside open shadow roots (custom web players). */
  function findShadowVideos(root = document) {
    const found = [];
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot) found.push(...el.shadowRoot.querySelectorAll('video'), ...findShadowVideos(el.shadowRoot));
    }
    return found;
  }

  let pollCount = 0;

  /** Find the main video of the page. */
  function findMainVideo() {
    if (adapter.id !== 'generic') {
      const known = adapter.videoSelectors.flatMap((sel) => [...document.querySelectorAll(sel)]);
      const match = known.find((v) => v.clientWidth > 0) || known[0];
      if (match) return match;
    }

    let videos = [...document.querySelectorAll('video')];
    if (videos.length === 0) {
      if (activeVideo?.isConnected) return activeVideo; // Found in a shadow root earlier
      // Walking the whole DOM is slow, so do it only now and then
      videos = pollCount % 5 === 1 ? findShadowVideos() : [];
    }

    const score = (v) =>
      v.clientWidth * v.clientHeight + (v.paused ? 0 : 1e9) + (v.currentSrc || v.srcObject ? 1e6 : 0);
    return videos.sort((a, b) => score(b) - score(a))[0] || null;
  }

  /** On unknown sites, ignore ads, previews, decorative loops and live streams. */
  function isRelevantVideo(video) {
    if (adapter.id !== 'generic') return true;
    return (
      Number.isFinite(video.duration) &&
      video.duration >= MIN_GENERIC_DURATION &&
      video.clientWidth >= 200 &&
      !(video.loop && video.muted)
    );
  }

  /** Address of the tab, for platform players that run in a frame (e.g. Crunchyroll) */
  let tabUrl = '';

  function getVideoId() {
    const own = adapter.extractVideoId(window.location.href);
    if (own || adapter.id === 'generic' || window === window.top) return own;
    sendMsg(MSG.GET_TAB_URL).then((res) => { tabUrl = res?.url || ''; }).catch(() => {});
    if (!tabUrl || resolveAdapter(new URL(tabUrl).hostname) !== adapter) return null;
    return adapter.extractVideoId(tabUrl);
  }

  /** Bring the tracked video and its ID in line with the page. Cheap when nothing changed. */
  function syncPage() {
    pollCount++;
    const video = findMainVideo();
    if (video !== activeVideo) {
      detachVideo();
      if (video) attachVideo(video);
    }

    const videoId = video && isRelevantVideo(video) ? getVideoId() : null;
    if (videoId !== currentVideoId) {
      const hadVideo = currentVideoId !== null;
      currentVideoId = videoId;
      fetchToken++;
      segments = [];
      mapSegments = [];
      localSegments = [];
      source = null;
      videoSince = Date.now();
      effectsOff.clear();
      pressedButtons.clear();
      cancelMark();
      resetPlaybackState();
      dismissToast();
      removeTimelineMarkers();
      if (videoId) {
        if (hadVideo) suspendedUntil = Date.now() + 800;
        fetchSkipMap();
      } else {
        sendMsg(MSG.CLEAR_BADGE).catch(() => {});
      }
    } else {
      updateLocalSegments(); // Chapters load late, and players rebuild their controls
    }
  }

  function resetPlaybackState() {
    skippedSegments.clear();
    revisitedSegments.clear();
    dismissPromptOverlay();
    applyEffects(null);
  }

  /**
   * Find the visual container for the video player (for overlay positioning).
   * @returns {HTMLElement|null}
   */
  function findVideoContainer() {
    if (!activeVideo) return null;
    for (const selector of adapter.containerSelectors) {
      const container = activeVideo.parentElement?.closest(selector);
      if (container && container !== document.body) return container;
    }
    return activeVideo.parentElement;
  }

  // =========================================================================
  // § 11 — VIDEO EVENT LISTENERS
  // =========================================================================

  const videoEvents = {
    play: startSkipEngine,
    // Fires at ~4Hz in background tabs too, where requestAnimationFrame is paused
    timeupdate: checkAndSkip,
    seeked: onVideoSeeked,
    ended: resetPlaybackState, // A replay starts fresh
    durationchange: () => {
      updateLocalSegments();
      renderTimelineMarkers();
    },
  };

  function attachVideo(video) {
    activeVideo = video;
    for (const [name, handler] of Object.entries(videoEvents)) video.addEventListener(name, handler);
    if (!video.paused) startSkipEngine();
    renderTimelineMarkers();
  }

  function detachVideo() {
    if (!activeVideo) return;
    stopSkipEngine();
    applyEffects(null);
    dismissToast();
    dismissPromptOverlay();
    dismissEffectCard();
    cancelMark();
    removeTimelineMarkers();
    for (const [name, handler] of Object.entries(videoEvents)) activeVideo.removeEventListener(name, handler);
    activeVideo = null;
  }

  function onVideoSeeked() {
    if (isCapturing) return;
    // Players may land a little off. Further away, the user moved on while our jump still loaded.
    const isOwn = ownSeekTarget !== null && Math.abs(activeVideo.currentTime - ownSeekTarget) < 5;
    ownSeekTarget = null;
    if (isOwn) return;
    // The user rewound into or before a skipped segment: ask next time instead of skipping
    const ct = activeVideo.currentTime;
    for (const seg of segments) {
      const id = segmentId(seg);
      if (ct < seg.endTime - 0.5 && skippedSegments.delete(id)) revisitedSegments.add(id);
    }
    checkAndSkip();
  }

  // =========================================================================
  // § 11.5 — VISUAL TIMELINE MARKERS OVERLAY
  // =========================================================================

  let timelineMarkersEl = null;

  /**
   * Find platform timeline scrubber container element.
   */
  function findScrubberBar() {
    if (adapter.scrubberSelectors.length === 0) return null;
    // On unknown sites only trust controls that belong to this player
    const root = adapter.id === 'generic' ? findVideoContainer() : document;
    return root?.querySelector(adapter.scrubberSelectors.join(', ')) || null;
  }

  function renderTimelineMarkers(changed = true) {
    if (!changed && timelineMarkersEl?.isConnected) return;
    if (
      prefs.showTimelineMarkers === false || !isEnabled() || segments.length === 0 ||
      !Number.isFinite(activeVideo?.duration) || isAdPlaying()
    ) {
      removeTimelineMarkers();
      return;
    }

    let scrubber = findScrubberBar();
    let isFallback = false;

    if (!scrubber) {
      scrubber = findVideoContainer();
      isFallback = true;
    }

    if (!scrubber) {
      removeTimelineMarkers();
      return;
    }

    if (!timelineMarkersEl || !timelineMarkersEl.isConnected) {
      removeTimelineMarkers();
      timelineMarkersEl = createShadowContainer();

      const pos = getComputedStyle(scrubber).position;
      if (pos === 'static') {
        scrubber.style.position = 'relative';
      }
      scrubber.appendChild(timelineMarkersEl);
    }

    // Explicitly set dimensions and positioning on host element to prevent zero-height collapse
    timelineMarkersEl.style.position = 'absolute';
    timelineMarkersEl.style.pointerEvents = 'none';
    if (isFallback) {
      timelineMarkersEl.style.bottom = '0px';
      timelineMarkersEl.style.left = '0px';
      timelineMarkersEl.style.right = '0px';
      timelineMarkersEl.style.height = '8px';
      timelineMarkersEl.style.top = 'auto';
      timelineMarkersEl.style.width = '100%';
      timelineMarkersEl.style.zIndex = '99999';
    } else {
      timelineMarkersEl.style.top = '0px';
      timelineMarkersEl.style.left = '0px';
      timelineMarkersEl.style.right = '0px';
      timelineMarkersEl.style.bottom = '0px';
      timelineMarkersEl.style.width = '100%';
      timelineMarkersEl.style.height = '100%';
      timelineMarkersEl.style.zIndex = '9999';
    }

    const duration = activeVideo.duration;
    const style = el('style', {}, `
      :host {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
        z-index: 9999;
        display: block;
      }

      .ss-markers-track {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
      }

      .ss-marker-item {
        position: absolute;
        top: 0;
        bottom: 0;
        height: 100%;
        min-height: 6px;
        pointer-events: auto;
        cursor: pointer;
        border-radius: 2px;
        box-shadow: 0 0 0 1px rgb(0 0 0 / 0.55);
        transition: transform 0.15s ease, filter 0.15s ease;
      }

      .ss-marker-item:hover {
        transform: scaleY(1.5);
        filter: brightness(1.15);
        z-index: 10000;
      }
    `);

    const track = el('div', { className: 'ss-markers-track' });

    segments.forEach((seg, index) => {
      if (actionFor(seg, prefs) === 'off') return;
      const cat = CATEGORIES[seg.category];
      const startPct = Math.max(0, Math.min(100, (seg.startTime / duration) * 100));
      const endPct = Math.max(0, Math.min(100, (seg.endTime / duration) * 100));
      const widthPct = Math.max(0.5, endPct - startPct);

      const titleText = `${t(cat.label)} ${formatTimestamp(seg.startTime)}–${formatTimestamp(seg.endTime)}${seg.label ? `: ${seg.label}` : ''}`;
      const item = el('div', {
        className: 'ss-marker-item',
        'data-index': index,
        style: `left: ${startPct}%; width: ${widthPct}%; background: ${cat.color};`,
        title: titleText,
      });
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        e.preventDefault();
        if (activeVideo) jumpTo(seg.startTime);
      });
      track.appendChild(item);
    });

    timelineMarkersEl.shadowRoot.replaceChildren(style, track);
  }

  function removeTimelineMarkers() {
    if (timelineMarkersEl) {
      timelineMarkersEl.remove();
      timelineMarkersEl = null;
    }
  }

  // =========================================================================
  // § 13 — SUBTITLE EXTRACTION & FRAME CAPTURE
  // =========================================================================

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  /**
   * Read the subtitles of the active video, from the best source available:
   * the TextTrack API, YouTube's transcript panel, or the subtitles seen so far.
   * @returns {Promise<Array<{start: number, text: string}>>}
   */
  async function extractSubtitles() {
    const cues = await readTextTracks();
    if (cues.length > 0) return cues;
    if (adapter.id === 'youtube') return readYouTubeTranscript();
    return seenSubtitles.videoId === currentVideoId ? seenSubtitles.lines : [];
  }

  async function readTextTracks() {
    const tracks = [...activeVideo.textTracks].filter((t) => t.kind === 'subtitles' || t.kind === 'captions');
    // Prefer the track the user is watching
    tracks.sort((a, b) => (b.mode === 'showing') - (a.mode === 'showing'));

    for (const track of tracks) {
      const originalMode = track.mode;
      if (originalMode === 'disabled') track.mode = 'hidden'; // Makes the browser load the cues
      for (let i = 0; i < 15 && !track.cues?.length; i++) await wait(100);
      const lines = [...(track.cues || [])].map((cue) => ({
        start: cue.startTime,
        text: (cue.text || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(),
      }));
      track.mode = originalMode;
      if (lines.length > 0) return lines.filter((line) => line.text);
    }
    return [];
  }

  /**
   * YouTube serves its caption files only to its own player, but shows the whole
   * transcript in a side panel. Open that panel, read it and close it again.
   */
  async function readYouTubeTranscript() {
    const rowSelector = 'transcript-segment-view-model, ytd-transcript-segment-renderer';
    const readRows = () =>
      [...document.querySelectorAll(rowSelector)]
        .map((row) => ({
          start: parseTimeToSeconds(
            row.querySelector('[class*="SegmentViewModelTimestamp"], .segment-timestamp')?.textContent
          ),
          text: (row.querySelector('[role="text"], .segment-text')?.textContent || '').replace(/\s+/g, ' ').trim(),
        }))
        .filter((line) => line.text && !Number.isNaN(line.start));

    const alreadyOpen = readRows();
    if (alreadyOpen.length > 0) return alreadyOpen;

    const button = document.querySelector('ytd-video-description-transcript-section-renderer button');
    if (!button) return []; // Video without captions
    button.click();

    let rows = [];
    for (let i = 0; i < 40; i++) {
      await wait(200);
      const next = readRows();
      if (next.length > 0 && next.length === rows.length) break; // Finished rendering
      rows = next;
    }
    const panel = document.querySelector(rowSelector)?.closest('ytd-engagement-panel-section-list-renderer');
    panel?.querySelector('#visibility-button button')?.click();
    return rows;
  }

  /** Subtitles rendered on DRM platforms, collected while the video plays */
  let seenSubtitles = { videoId: null, lines: [] };

  function collectVisibleSubtitles() {
    if (!adapter.drm || !currentVideoId || !activeVideo || activeVideo.paused || isAdPlaying()) return;
    if (seenSubtitles.videoId !== currentVideoId) seenSubtitles = { videoId: currentVideoId, lines: [] };

    const selectors = SUBTITLE_SELECTORS[adapter.id];
    if (!selectors) return;
    const text = [...document.querySelectorAll(selectors.join(', '))]
      .filter((el) => !el.querySelector(selectors.join(', '))) // Innermost elements only
      .map((el) => el.textContent.trim())
      .join(' ')
      .trim();
    if (!text || seenSubtitles.lines.at(-1)?.text === text) return;
    seenSubtitles.lines.push({ start: activeVideo.currentTime, text });
  }

  /** Format subtitles as "[m:ss] text" lines, in playback order. */
  function formatSubtitlesForAI(subtitles) {
    return [...subtitles]
      .sort((a, b) => a.start - b.start)
      .map((s) => `[${formatTimestamp(s.start)}] ${s.text}`)
      .join('\n');
  }

  /**
   * Capture frames spread over the whole video for vision models. This seeks through the
   * video, so it only runs for scans the user started, and puts playback back afterwards.
   * @returns {Promise<{frames: Array<{time: number, data: string}>, error?: string}>}
   */
  async function captureFrames() {
    if (adapter.drm) return { frames: [], error: 'Protected video: frames cannot be captured' };
    const { frameInterval, maxFrames, frameWidth, frameHeight, jpegQuality, blackFrameThreshold } = ANALYSIS_CONFIG;
    const video = activeVideo;
    const times = isAdPlaying() ? [] : frameSampleTimes(video.duration, frameInterval, maxFrames);
    if (times.length === 0) return { frames: [], error: 'Video duration unavailable' };

    const canvas = document.createElement('canvas');
    canvas.width = frameWidth;
    canvas.height = frameHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    const frames = [];
    let error;
    const originalTime = video.currentTime;
    const wasPaused = video.paused;
    isCapturing = true;
    video.pause();

    const seek = (time) =>
      new Promise((resolve) => {
        const timer = setTimeout(done, 2500);
        function done() {
          clearTimeout(timer);
          video.removeEventListener('seeked', done);
          resolve();
        }
        video.addEventListener('seeked', done);
        video.currentTime = time;
      });

    try {
      for (const time of times) {
        if (video !== activeVideo) break; // Navigated away
        await seek(time);
        await wait(60); // Let the frame render
        ctx.drawImage(video, 0, 0, frameWidth, frameHeight);
        const { data } = ctx.getImageData(0, 0, frameWidth, frameHeight);
        let brightness = 0;
        let samples = 0;
        for (let i = 0; i < data.length; i += 4 * 131) {
          brightness += (data[i] + data[i + 1] + data[i + 2]) / 3;
          samples++;
        }
        // Fades to black are normal; they just carry no information
        if (brightness / samples < blackFrameThreshold) continue;
        frames.push({
          time,
          data: canvas.toDataURL('image/jpeg', jpegQuality).split(',')[1],
        });
      }
      if (frames.length === 0) error = 'Only black frames (protected video)';
    } catch (err) {
      error = err.message; // SecurityError: the video comes from another origin without CORS
    } finally {
      await seek(originalTime);
      isCapturing = false;
      if (!wasPaused) video.play().catch(() => {});
    }

    console.log(`[SkipLazier] Captured ${frames.length} of ${times.length} frames`);
    return { frames, error };
  }

  // =========================================================================
  // § 14 — INITIALISATION & CLEANUP
  // =========================================================================

  let pollTimer = null;

  async function init() {
    await loadPreferences();

    chrome.storage.onChanged.addListener(onStorageChanged);
    chrome.runtime.onMessage.addListener(onRuntimeMessage);
    document.addEventListener('keydown', onKeyDown, true);
    // Media events do not bubble, but they can be captured: reacts at once to new videos
    document.addEventListener('loadedmetadata', syncPage, true);
    document.addEventListener('play', syncPage, true);
    for (const eventName of adapter.spaEvents || []) document.addEventListener(eventName, syncPage);
    window.addEventListener('popstate', syncPage);
    window.addEventListener('pagehide', onPageHide);

    // Catches everything else: pushState navigations, rebuilt players, shadow DOM videos
    pollTimer = setInterval(() => {
      if (!chrome.runtime?.id) {
        cleanup(); // The extension was reloaded or updated; its new version takes over
        return;
      }
      syncPage();
      collectVisibleSubtitles();
      pressSkipButton();
    }, 1000);
    syncPage();
  }

  function onPageHide(event) {
    // A page in the back/forward cache can return, so keep it working
    if (event.persisted) applyEffects(null);
    else cleanup();
  }

  function cleanup() {
    clearInterval(pollTimer);
    clearTimeout(mapRefreshTimer);
    detachVideo();
    currentVideoId = null;
    document.removeEventListener('keydown', onKeyDown, true);
    document.removeEventListener('loadedmetadata', syncPage, true);
    document.removeEventListener('play', syncPage, true);
    for (const eventName of adapter.spaEvents || []) document.removeEventListener(eventName, syncPage);
    window.removeEventListener('popstate', syncPage);
    window.removeEventListener('pagehide', onPageHide);
  }

  init();
})();
