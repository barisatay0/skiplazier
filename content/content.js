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
  DEFAULT_PREFS,
  SUBTITLE_SELECTORS,
  ANALYSIS_CONFIG,
  resolveAdapter,
} from '../shared/constants.js';
import { themeVars } from '../shared/themes.js';
import { segmentId, formatDuration, formatTimestamp, frameSampleTimes, parseTimeToSeconds } from '../shared/segments.js';

(function SkipLazierContentScript() {
  'use strict';

  /**
   * Helper function to sanitize user input for HTML string interpolation (XSS defense).
   * @param {string} str
   * @returns {string}
   */
  function escapeHTML(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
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

  /** Skip-map segments sorted by startTime */
  let segments = [];

  /** IDs of segments already skipped in this playback */
  const skippedSegments = new Set();

  /** IDs of segments the user undid or rewound into: ask instead of skipping again */
  const revisitedSegments = new Set();

  /** User preferences (kept in sync via storage listener) */
  let prefs = { ...DEFAULT_PREFS };

  /** requestAnimationFrame handle of the skip loop */
  let rafHandle = null;

  /** Timestamp (ms) when SkipLazier last seeked; also set until the seek has landed */
  let lastOwnSeek = 0;
  let ownSeekPending = false;

  /** No skipping before this timestamp: after an SPA navigation the old video may still play */
  let suspendedUntil = 0;

  /** True while frames are being captured for an AI scan */
  let isCapturing = false;

  /** Audio mute backup state when muting horror/gore */
  let isTempMuted = false;
  let originalMuteState = false;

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
      const result = await chrome.storage.local.get(STORAGE_KEYS.PREFERENCES);
      prefs = { ...DEFAULT_PREFS, ...(result[STORAGE_KEYS.PREFERENCES] || {}) };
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
      prefs = { ...DEFAULT_PREFS, ...(prefsChange.newValue || {}) };
      dismissPromptOverlay();
      checkAndSkip();
      renderTimelineMarkers();
      if (lookupChanged) scheduleMapRefresh();
    }

    const mapKeys = ['AI_MAPS', 'CUSTOM_MAPS', 'IMPORTED_MAPS', 'HIDDEN_SEGMENTS'];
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
        transcript: formatSubtitlesForAI(await extractSubtitles()),
      }),
      [MSG.CAPTURE_FRAMES]: captureFrames,
      [MSG.JUMP_TO]: async () => ({ success: jumpTo(message.time) }),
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

    segments = response?.skipMap?.segments || [];
    console.log(`[SkipLazier] ${segments.length} segment(s) for ${adapter.id}:${videoId}`);
    dismissPromptOverlay();
    renderTimelineMarkers();

    if (response?.autoAnalyze && autoAnalyzedId !== videoId) {
      autoAnalyzedId = videoId;
      // Give the page time to show the title and captions of this video
      setTimeout(() => {
        if (currentVideoId !== videoId || !activeVideo) return;
        sendMsg(MSG.AUTO_ANALYZE, { platform: adapter.id, videoId, title: getVideoTitle() }).catch(() => {});
      }, 3000);
    }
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

  /** Whether a segment may be skipped without asking. */
  function isAutoSkippable(seg) {
    return (
      prefs.skipMode !== 'prompt' &&
      seg.confidence !== 'low' &&
      !revisitedSegments.has(segmentId(seg))
    );
  }

  function checkAndSkip() {
    if (!activeVideo || isCapturing) return;
    if (!prefs.enabled || isAdPlaying()) {
      applySafetyMute(false);
      dismissPromptOverlay();
      return;
    }
    if (activeVideo.paused || activeVideo.seeking) return;
    if (Date.now() - lastOwnSeek < 150 || Date.now() < suspendedUntil) return;

    const ct = activeVideo.currentTime;
    const current = segments.filter((seg) => ct >= seg.startTime && ct < seg.endTime);
    const target = current.find((seg) => prefs[seg.category] && !skippedSegments.has(segmentId(seg)));

    if (target && isAutoSkippable(target)) {
      performSkip(target);
      return;
    }

    // Muting works on its own: it also covers scenes whose category is not being skipped
    applySafetyMute(
      prefs.muteJumpscares && current.some((seg) => seg.category === 'horror' || seg.category === 'gore')
    );

    if (target) showPromptOverlay(target);
    else dismissPromptOverlay();
  }

  function applySafetyMute(shouldMute) {
    if (!activeVideo || shouldMute === isTempMuted) return;
    if (shouldMute) {
      originalMuteState = activeVideo.muted;
      activeVideo.muted = true;
    } else if (activeVideo.muted) {
      // Still muted, so the user did not change it meanwhile: restore
      activeVideo.muted = originalMuteState;
    }
    isTempMuted = shouldMute;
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
    ownSeekPending = true;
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
      if (!prefs[next.category] || !isAutoSkippable(next)) continue;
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
    applySafetyMute(false);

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
  function showCard(seg, { className, title, button, buttonClass, extra = '', bottom = 80 }) {
    const cat = CATEGORIES[seg.category];
    const card = createShadowContainer();
    card.style.cssText = `${themeVars(prefs.theme)};bottom:${bottom}px`;
    card.shadowRoot.innerHTML = `
      <style>${CARD_CSS}</style>
      <div class="ss-card ${className}" role="status">
        <div class="ss-icon" style="background: ${cat.color}">${cat.svg}</div>
        <div class="ss-body">
          <div class="ss-title">${escapeHTML(title)}</div>
          ${seg.label ? `<div class="ss-desc" title="${escapeHTML(seg.label)}">${escapeHTML(seg.label)}</div>` : ''}
        </div>
        <button class="ss-action ${buttonClass}" type="button">${button}</button>
        ${extra}
      </div>
    `;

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

    const { label, color } = CATEGORIES[seg.category];
    const toast = showCard(seg, {
      className: 'ss-toast',
      title: `Skipped ${label.toLowerCase()} · ${formatDuration(duration)}`,
      button: 'Undo <kbd>U</kbd>',
      buttonClass: 'ss-undo',
      extra: `<div class="ss-progress" style="background: ${color}"></div>`,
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

    const name = CATEGORIES[seg.category].label.toLowerCase();
    let title = `Skip ${name}?`;
    if (revisitedSegments.has(id)) title = `Skip ${name} again?`;
    else if (seg.confidence === 'low') title = `Skip possible ${name}?`;

    const prompt = showCard(seg, {
      className: 'ss-prompt-card',
      title,
      button: `Skip ${formatDuration(Math.round(seg.endTime - seg.startTime))} <kbd>⇧S</kbd>`,
      buttonClass: 'ss-primary ss-prompt-btn',
      extra: '<button class="ss-close" type="button" title="Keep watching" aria-label="Keep watching">×</button>',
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
      resetPlaybackState();
      dismissToast();
      removeTimelineMarkers();
      if (videoId) {
        if (hadVideo) suspendedUntil = Date.now() + 800;
        fetchSkipMap();
      } else {
        sendMsg(MSG.CLEAR_BADGE).catch(() => {});
      }
    } else if (segments.length && !timelineMarkersEl?.isConnected) {
      renderTimelineMarkers(); // The player rebuilt its controls
    }
  }

  function resetPlaybackState() {
    skippedSegments.clear();
    revisitedSegments.clear();
    dismissPromptOverlay();
    applySafetyMute(false);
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
    durationchange: renderTimelineMarkers,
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
    applySafetyMute(false);
    dismissToast();
    dismissPromptOverlay();
    removeTimelineMarkers();
    for (const [name, handler] of Object.entries(videoEvents)) activeVideo.removeEventListener(name, handler);
    activeVideo = null;
  }

  function onVideoSeeked() {
    if (isCapturing) return;
    if (ownSeekPending) {
      ownSeekPending = false;
      return;
    }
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

  function renderTimelineMarkers() {
    if (
      prefs.showTimelineMarkers === false || !prefs.enabled || segments.length === 0 ||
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
    let markerStyles = `
      <style>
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
      </style>
      <div class="ss-markers-track">
    `;

    segments.forEach((seg, index) => {
      if (!prefs[seg.category]) return;
      const cat = CATEGORIES[seg.category];
      const startPct = Math.max(0, Math.min(100, (seg.startTime / duration) * 100));
      const endPct = Math.max(0, Math.min(100, (seg.endTime / duration) * 100));
      const widthPct = Math.max(0.5, endPct - startPct);

      const titleText = `${cat.label} ${formatTimestamp(seg.startTime)}–${formatTimestamp(seg.endTime)}${seg.label ? `: ${seg.label}` : ''}`;

      markerStyles += `
        <div class="ss-marker-item"
             data-index="${index}"
             style="left: ${startPct}%; width: ${widthPct}%; background: ${cat.color};"
             title="${escapeHTML(titleText)}">
        </div>
      `;
    });

    markerStyles += `</div>`;
    timelineMarkersEl.shadowRoot.innerHTML = markerStyles;

    // Attach click listeners to markers so clicking them seeks to segment start
    timelineMarkersEl.shadowRoot.querySelectorAll('.ss-marker-item').forEach((item) => {
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        e.preventDefault();
        const seg = segments[item.dataset.index];
        if (seg && activeVideo) jumpTo(seg.startTime);
      });
    });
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
    }, 1000);
    syncPage();
  }

  function onPageHide(event) {
    // A page in the back/forward cache can return, so keep it working
    if (event.persisted) applySafetyMute(false);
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
