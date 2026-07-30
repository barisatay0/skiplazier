/**
 * SkipLazier — Content Script (content.js)
 * ===========================================================================
 * Runs in the ISOLATED WORLD on streaming platforms.
 *
 * Responsibilities:
 *  1. Detect platform adapter from hostname (fallback to generic)
 *  2. Extract video ID from URL using adapter
 *  3. Observe DOM for <video> elements via MutationObserver
 *  4. Handle SPA navigation using adapter events or polling
 *  5. Fetch skip maps from the service worker
 *  6. Run a requestAnimationFrame loop checking currentTime against segments
 *  7. Enforce user preferences
 *  8. Show toast and prompt overlays (Shadow DOM) on skip
 *  9. Sync preferences in real-time via chrome.storage.onChanged
 * ===========================================================================
 */
import {
  CATEGORIES,
  MSG,
  STORAGE_KEYS,
  DEFAULT_PREFS,
  PLATFORM_ADAPTERS,
  GENERIC_ADAPTER,
  SUBTITLE_SELECTORS,
  ANALYSIS_CONFIG,
} from '../shared/constants.js';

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
  // § 1 — THEME PALETTES & COLOR UTILS
  // =========================================================================

  const THEME_PALETTES = {
    dark: {
      accent: '#6C63FF',
      accentHover: '#8C6CFF',
      bgCard: 'rgba(20, 20, 35, 0.92)',
      textPrimary: '#f0f0f5',
      buttonBg: '#6C63FF',
      buttonText: '#ffffff',
    },
    github: {
      accent: '#238636',
      accentHover: '#2ea043',
      bgCard: 'rgba(22, 27, 34, 0.94)',
      textPrimary: '#c9d1d9',
      buttonBg: '#238636',
      buttonText: '#ffffff',
    },
    gitea: {
      accent: '#608a4f',
      accentHover: '#71a05d',
      bgCard: 'rgba(34, 39, 46, 0.94)',
      textPrimary: '#adbac7',
      buttonBg: '#608a4f',
      buttonText: '#ffffff',
    },
    youtube: {
      accent: '#ff0000',
      accentHover: '#cc0000',
      bgCard: 'rgba(31, 31, 31, 0.94)',
      textPrimary: '#f1f1f1',
      buttonBg: '#ff0000',
      buttonText: '#ffffff',
    },
    netflix: {
      accent: '#e50914',
      accentHover: '#b80710',
      bgCard: 'rgba(24, 24, 24, 0.94)',
      textPrimary: '#ffffff',
      buttonBg: '#e50914',
      buttonText: '#ffffff',
    },
    amazon: {
      accent: '#00a8e1',
      accentHover: '#0084b3',
      bgCard: 'rgba(27, 37, 48, 0.94)',
      textPrimary: '#ffffff',
      buttonBg: '#00a8e1',
      buttonText: '#ffffff',
    },
    disney: {
      accent: '#0063e5',
      accentHover: '#004ecb',
      bgCard: 'rgba(16, 30, 56, 0.94)',
      textPrimary: '#f0f4fd',
      buttonBg: '#0063e5',
      buttonText: '#ffffff',
    },
    starwars: {
      accent: '#ffe81f',
      accentHover: '#d4bf00',
      bgCard: 'rgba(17, 17, 17, 0.95)',
      textPrimary: '#ffe81f',
      buttonBg: '#ffe81f',
      buttonText: '#000000',
    },
    cyberpunk: {
      accent: '#fcee0a',
      accentHover: '#00f0ff',
      bgCard: 'rgba(25, 5, 57, 0.94)',
      textPrimary: '#00f0ff',
      buttonBg: '#fcee0a',
      buttonText: '#000000',
    },
    dracula: {
      accent: '#bd93f9',
      accentHover: '#ff79c6',
      bgCard: 'rgba(40, 42, 54, 0.94)',
      textPrimary: '#f8f8f2',
      buttonBg: '#bd93f9',
      buttonText: '#282a36',
    },
    nord: {
      accent: '#88c0d0',
      accentHover: '#81a1c1',
      bgCard: 'rgba(43, 52, 66, 0.94)',
      textPrimary: '#eceff4',
      buttonBg: '#88c0d0',
      buttonText: '#2e3440',
    },
    monokai: {
      accent: '#f92672',
      accentHover: '#a6e22e',
      bgCard: 'rgba(39, 40, 34, 0.94)',
      textPrimary: '#f8f8f2',
      buttonBg: '#f92672',
      buttonText: '#ffffff',
    },
    matrix: {
      accent: '#00ff66',
      accentHover: '#00cc52',
      bgCard: 'rgba(0, 31, 16, 0.95)',
      textPrimary: '#00ff66',
      buttonBg: '#00ff66',
      buttonText: '#000f08',
    },
    sunset: {
      accent: '#ff8b94',
      accentHover: '#ffaaa5',
      bgCard: 'rgba(43, 16, 47, 0.94)',
      textPrimary: '#ffd3b6',
      buttonBg: '#ff8b94',
      buttonText: '#1a0c1e',
    },
  };

  /**
   * Return color palette for current selected theme.
   * @returns {Object}
   */
  function getThemeColors() {
    return THEME_PALETTES[prefs.theme] || THEME_PALETTES.dark;
  }

  // =========================================================================
  // § 2 — PLATFORM DETECTION & VIDEO ID EXTRACTION
  // =========================================================================

  /**
   * Identify the streaming platform adapter from the current hostname.
   * Falls back to GENERIC_ADAPTER.
   * @returns {Object}
   */
  function detectAdapter() {
    const host = window.location.hostname;
    for (const adapter of PLATFORM_ADAPTERS) {
      if (adapter.hostPatterns.some(pattern => host.includes(pattern))) {
        return adapter;
      }
    }
    return GENERIC_ADAPTER;
  }

  /**
   * Extract the video / content ID from the current URL using the adapter.
   * @param {Object} adapter
   * @returns {string|null}
   */
  function extractVideoId(adapter) {
    return adapter.extractVideoId(window.location.href);
  }

  // =========================================================================
  // § 3 — STATE
  // =========================================================================

  /** The detected adapter for this page */
  const adapter = detectAdapter();

  /** Currently tracked <video> element */
  let activeVideo = null;

  /** Current video ID (may change on SPA navigation) */
  let currentVideoId = null;

  /** Cached skip-map segments sorted by startTime */
  let segments = [];

  /** Set of segment indices the user has "undone" */
  const undoneSegments = new Set();

  /** Set of segment indices that were skipped and then manually rewound by the user */
  const revisitedSegments = new Set();

  /** User preferences (kept in sync via storage listener) */
  let prefs = { ...DEFAULT_PREFS };

  /** Timestamp of the last skip to prevent rapid re-triggers */
  let lastSkipTime = -Infinity;

  /** Small tolerance (seconds) to avoid re-triggering the same segment */
  const SKIP_TOLERANCE = 0.5;

  /** Whether a rAF loop is currently running */
  let rafRunning = false;

  /** rAF handle so we can cancel on cleanup */
  let rafHandle = null;

  /** Last known URL for SPA navigation polling */
  let lastUrl = window.location.href;

  /** Set of segment indices already skipped in the current playback pass */
  const recentlySkipped = new Set();

  /** Timestamp (ms) when SkipLazier last triggered a programmatic seek */
  let lastProgrammaticSeekTime = 0;

  /** Audio mute backup state when muting jumpscares */
  let isTempMuted = false;
  let originalMuteState = false;

  // =========================================================================
  // § 4 — SERVICE WORKER MESSAGING HELPERS
  // =========================================================================

  /**
   * Send a message to the service worker with automatic retry & exponential backoff.
   * Handles cold-starts when the MV3 Service Worker is waking up from idle state.
   * @param {string} type — MSG constant
   * @param {Object} [data] — optional payload
   * @param {number} [retries=3] — max attempt count
   * @param {number} [delayMs=200] — initial retry delay
   * @returns {Promise<any>}
   */
  async function sendMsg(type, data = {}, retries = 3, delayMs = 200) {
    for (let i = 0; i <= retries; i++) {
      try {
        if (!chrome.runtime?.id) {
          throw new Error('Extension context invalidated (extension reloaded)');
        }
        const response = await new Promise((resolve, reject) => {
          chrome.runtime.sendMessage({ type, ...data }, (res) => {
            if (chrome.runtime.lastError) {
              reject(new Error(chrome.runtime.lastError.message));
            } else {
              resolve(res);
            }
          });
        });
        return response;
      } catch (err) {
        if (i === retries || err.message?.includes('context invalidated')) {
          throw err;
        }
        await new Promise((r) => setTimeout(r, Math.round(delayMs * Math.pow(1.5, i))));
      }
    }
  }

  // =========================================================================
  // § 5 — PREFERENCES SYNC
  // =========================================================================

  /**
   * Load initial preferences from chrome.storage.local.
   * Uses direct local storage first to guarantee non-blocking offline readiness.
   */
  async function loadPreferences() {
    try {
      const result = await chrome.storage.local.get([
        STORAGE_KEYS.PREFERENCES
      ]);
      prefs = { ...DEFAULT_PREFS, ...(result[STORAGE_KEYS.PREFERENCES] || {}) };
    } catch (err) {
      console.warn('[SkipLazier] Failed to load preferences from storage:', err);
    }
  }

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'local') return;

    if (changes[STORAGE_KEYS.PREFERENCES]) {
      prefs = { ...DEFAULT_PREFS, ...(changes[STORAGE_KEYS.PREFERENCES].newValue || {}) };
      renderTimelineMarkers();
    }

    if (changes[STORAGE_KEYS.AI_MAPS] || changes[STORAGE_KEYS.CUSTOM_MAPS]) {
      fetchSkipMap();
    }
  });

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.type === MSG.PREFS_UPDATED && message.preferences) {
      prefs = { ...DEFAULT_PREFS, ...message.preferences };
      renderTimelineMarkers();
    }

    if (message?.type === MSG.EXTRACT_SUBTITLES) {
      (async () => {
        try {
          const subtitles = await extractSubtitles();
          const transcript = formatSubtitlesForAI(subtitles);
          sendResponse({
            success: subtitles.length > 0,
            subtitles,
            transcript,
            count: subtitles.length,
          });
        } catch (err) {
          sendResponse({ success: false, subtitles: [], transcript: '', error: err.message });
        }
      })();
      return true; // Keep message channel open for async response
    }

    if (message?.type === MSG.CAPTURE_FRAMES) {
      (async () => {
        try {
          const result = await captureFrames(
            message.interval || ANALYSIS_CONFIG.frameInterval,
            message.maxFrames || ANALYSIS_CONFIG.maxFrames
          );
          sendResponse(result);
        } catch (err) {
          sendResponse({ success: false, frames: [], error: err.message });
        }
      })();
      return true; // Keep message channel open for async response
    }
  });

  // =========================================================================
  // § 6 — SKIP MAP FETCHING
  // =========================================================================

  /** Timer handle for scheduled skip-map retry on transient SW network errors */
  let fetchSkipMapRetryTimer = null;
  /** Counter for fetchSkipMap retry attempts to prevent infinite loops */
  let fetchSkipMapRetryCount = 0;

  async function fetchSkipMap() {
    if (!currentVideoId) {
      segments = [];
      fetchSkipMapRetryCount = 0;
      return;
    }

    if (fetchSkipMapRetryTimer) {
      clearTimeout(fetchSkipMapRetryTimer);
      fetchSkipMapRetryTimer = null;
    }

    try {
      let videoTitle = document.title;
      if (adapter.titleSelector) {
        const titleEl = document.querySelector(adapter.titleSelector);
        if (titleEl) {
          videoTitle = titleEl.textContent;
        }
      }
      if (!videoTitle || videoTitle.length < 3 || videoTitle === 'Embedded Video' || videoTitle.includes('player') || videoTitle.includes('embed')) {
        const metaOg = document.querySelector('meta[property="og:title"]')?.content;
        const h1Title = document.querySelector('h1')?.textContent;
        videoTitle = metaOg || h1Title || videoTitle || window.location.hostname;
      }
      if (adapter.titleSuffix) {
        videoTitle = videoTitle.replace(adapter.titleSuffix, '');
      }
      videoTitle = (videoTitle || '').trim();

      console.log(`[SkipLazier] Fetching skip map for ${adapter.id}:${currentVideoId} ("${videoTitle}")`);
      const response = await sendMsg(MSG.GET_SKIP_MAP, {
        platform: adapter.id,
        videoId: currentVideoId,
        title: videoTitle,
      });

      fetchSkipMapRetryCount = 0; // Reset retry counter on success
      const skipMap = response?.skipMap || (response?.segments ? response : null);
      if (skipMap && skipMap.segments && Array.isArray(skipMap.segments)) {
        segments = skipMap.segments.slice().sort((a, b) => a.startTime - b.startTime);
        console.log(`[SkipLazier] Loaded ${segments.length} segment(s) for video ${currentVideoId}`);
      } else {
        segments = [];
        console.log(`[SkipLazier] No skip map found for video ${currentVideoId}`);
      }
    } catch (err) {
      segments = [];
      fetchSkipMapRetryCount++;

      if (fetchSkipMapRetryCount <= 3) {
        console.warn(`[SkipLazier] Failed to fetch skip map (attempt ${fetchSkipMapRetryCount}/3):`, err.message);
        fetchSkipMapRetryTimer = setTimeout(() => {
          if (currentVideoId) {
            fetchSkipMap();
          }
        }, 1500);
      } else {
        console.error(
          '[SkipLazier] Service worker is unreachable. If using Vivaldi/Brave/Chrome, ' +
          'ensure you loaded the extension from "dist/chrome/" (NOT the project root folder) in chrome://extensions.'
        );
      }
    }

    undoneSegments.clear();
    recentlySkipped.clear();
    revisitedSegments.clear();
    lastSkipTime = -Infinity;
    renderTimelineMarkers();
  }

  // =========================================================================
  // § 7 — SKIP ENGINE (requestAnimationFrame LOOP)
  // =========================================================================

  function startSkipEngine() {
    if (rafRunning) return;
    rafRunning = true;

    function tick() {
      if (!rafRunning || !activeVideo) {
        rafRunning = false;
        return;
      }

      if (prefs.enabled) {
        checkAndSkip();
      }

      rafHandle = requestAnimationFrame(tick);
    }

    rafHandle = requestAnimationFrame(tick);
  }

  function stopSkipEngine() {
    rafRunning = false;
    if (rafHandle !== null) {
      cancelAnimationFrame(rafHandle);
      rafHandle = null;
    }
  }

  function checkAndSkip() {
    if (!activeVideo || activeVideo.paused) return;

    if (activeVideo.seeking || (Date.now() - lastProgrammaticSeekTime < 150)) return;

    const ct = activeVideo.currentTime;

    // Check for Mute Jumpscares logic
    let inHorrorSegment = false;

    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];

      if (seg.startTime > ct + SKIP_TOLERANCE) break;

      if (ct >= seg.startTime && ct < seg.endTime) {
        if (!prefs[seg.category]) continue;

        // If audio muting is enabled for horror/gore
        if (prefs.muteJumpscares && (seg.category === 'horror' || seg.category === 'gore')) {
          inHorrorSegment = true;
        }

        if (recentlySkipped.has(i)) continue;

        const isRevisitedOrUndone = undoneSegments.has(i) || revisitedSegments.has(i);

        // If skipMode is prompt OR segment was explicitly revisited/undone, ask user if they want to skip
        if (prefs.skipMode === 'prompt' || isRevisitedOrUndone) {
          showPromptOverlay(seg, i);
        } else {
          performSkip(i, seg);
        }
        return;
      }
    }

    // Audio Safety Mute application
    if (prefs.muteJumpscares) {
      if (inHorrorSegment && !isTempMuted) {
        originalMuteState = activeVideo.muted;
        activeVideo.muted = true;
        isTempMuted = true;
        console.log('[SkipLazier] Temporarily muted audio during horror/gore segment');
      } else if (!inHorrorSegment && isTempMuted) {
        activeVideo.muted = originalMuteState;
        isTempMuted = false;
        console.log('[SkipLazier] Restored original audio mute state');
      }
    }

    // Auto-dismiss prompt overlay when currentTime passes segment end time or scrubbed away
    if (currentPrompt && activePromptIndex !== null && segments[activePromptIndex]) {
      const activeSeg = segments[activePromptIndex];
      if (ct >= activeSeg.endTime || ct < activeSeg.startTime - SKIP_TOLERANCE) {
        dismissPromptOverlay();
      }
    }
  }

  function performSkip(segIndex, seg) {
    const startTime = seg.startTime;

    console.log(`[SkipLazier] Skipping segment [${seg.startTime}s - ${seg.endTime}s] (${seg.category}: ${seg.label || 'Filtered content'})`);

    lastProgrammaticSeekTime = Date.now();
    lastSkipTime = seg.endTime;
    recentlySkipped.add(segIndex);
    undoneSegments.delete(segIndex);
    revisitedSegments.delete(segIndex);

    dismissPromptOverlay();

    // If we were temp muted, restore audio before seek
    if (isTempMuted) {
      activeVideo.muted = originalMuteState;
      isTempMuted = false;
    }

    // Check if seg.endTime lands inside or within 0.5s of ANOTHER enabled segment (Segment Chaining)
    let targetTime = seg.endTime;
    for (let j = 0; j < segments.length; j++) {
      if (j === segIndex || recentlySkipped.has(j)) continue;
      const nextSeg = segments[j];
      if (!prefs[nextSeg.category]) continue;
      if (undoneSegments.has(j) || revisitedSegments.has(j)) continue;

      if (targetTime >= nextSeg.startTime - 0.5 && targetTime < nextSeg.endTime) {
        console.log(`[SkipLazier] Chaining skip into close segment [${nextSeg.startTime}s - ${nextSeg.endTime}s] (${nextSeg.category})`);
        recentlySkipped.add(j);
        targetTime = nextSeg.endTime;
      }
    }

    const skipDuration = Math.round(targetTime - startTime);

    // Seek to end of (chained) segment
    activeVideo.currentTime = targetTime;

    // Show toast notification
    showToast(seg, segIndex, skipDuration, startTime);

    // Send analytics
    sendMsg(MSG.INCREMENT_USAGE, { duration: skipDuration, category: seg.category }).catch((err) => {
      console.warn('[SkipLazier] Failed to send skip metrics:', err);
    });
  }


  // =========================================================================
  // § 8 — TOAST OVERLAY (Shadow DOM via plain div)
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

  /** Reference to the current toast element (only one at a time) */
  let currentToast = null;
  let toastDismissTimer = null;

  /**
   * Show a toast notification when a segment is skipped.
   *
   * @param {Object} seg        — segment that was skipped
   * @param {number} segIndex   — index for undo tracking
   * @param {number} duration   — skip duration in seconds
   * @param {number} startTime  — original start time (for undo seek-back)
   */
  function showToast(seg, segIndex, duration, startTime) {
    if (prefs.showOverlayUI === false) return;
    // Remove any existing toast
    dismissToast();

    const cat = CATEGORIES[seg.category] || { icon: '⏭️', label: seg.category, color: '#888' };
    const themeColors = getThemeColors();

    const toast = createShadowContainer();
    toast.style.pointerEvents = 'none';

    toast.shadowRoot.innerHTML = `
      <style>
        :host {
          position: absolute;
          bottom: 80px;
          right: 20px;
          z-index: 2147483644;
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif, 'Apple Color Emoji', 'Segoe UI Emoji', 'Segoe UI Symbol', 'Noto Color Emoji', 'Twemoji', 'Android Emoji', 'EmojiSymbols';
          pointer-events: none;
        }

        .ss-toast {
          pointer-events: auto;
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 12px 18px;
          min-width: 260px;
          max-width: 380px;
          background: ${themeColors.bgCard};
          backdrop-filter: blur(20px) saturate(1.8);
          -webkit-backdrop-filter: blur(20px) saturate(1.8);
          border: 1px solid ${themeColors.accent}44;
          border-radius: 14px;
          box-shadow:
            0 8px 32px rgba(0, 0, 0, 0.45),
            0 0 12px ${themeColors.accent}33;
          color: ${themeColors.textPrimary};
          font-size: 13px;
          line-height: 1.4;
          animation: ss-slide-in 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards;
          transition: opacity 0.3s ease, transform 0.3s ease;
        }

        .ss-toast.ss-fade-out {
          opacity: 0;
          transform: translateY(8px) scale(0.96);
        }

        .ss-icon {
          font-size: 22px;
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          width: 36px;
          height: 36px;
          border-radius: 10px;
          background: ${themeColors.accent}22;
        }

        .ss-body {
          flex: 1;
          min-width: 0;
        }

        .ss-title {
          font-weight: 600;
          font-size: 13px;
          color: ${themeColors.accent};
          margin-bottom: 2px;
        }

        .ss-desc {
          font-size: 12px;
          color: rgba(240, 240, 245, 0.7);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .ss-undo {
          flex-shrink: 0;
          padding: 6px 14px;
          border: 1px solid ${themeColors.accent}88;
          border-radius: 8px;
          background: ${themeColors.buttonBg};
          color: ${themeColors.buttonText};
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
          transition: transform 0.15s ease, background 0.2s ease, filter 0.2s ease;
          font-family: inherit;
          line-height: 1;
          box-shadow: 0 2px 8px ${themeColors.accent}44;
        }

        .ss-undo:hover {
          background: ${themeColors.accentHover};
          filter: brightness(1.15);
          transform: scale(1.03);
        }

        .ss-undo:active {
          transform: scale(0.95);
        }

        .ss-progress {
          position: absolute;
          bottom: 0;
          left: 18px;
          right: 18px;
          height: 2px;
          border-radius: 1px;
          background: rgba(255, 255, 255, 0.08);
          overflow: hidden;
        }

        .ss-progress-bar {
          height: 100%;
          background: ${themeColors.accent};
          border-radius: 1px;
          animation: ss-progress-shrink 4s linear forwards;
        }

        @keyframes ss-slide-in {
          from {
            opacity: 0;
            transform: translateY(16px) scale(0.92);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        @keyframes ss-progress-shrink {
          from { width: 100%; }
          to   { width: 0%; }
        }
      </style>

      <div class="ss-toast" role="status" aria-live="polite">
        <div class="ss-icon">${cat.svg || cat.icon}</div>
        <div class="ss-body">
          <div class="ss-title">Skipped ${duration}s of ${escapeHTML(cat.label)}</div>
          <div class="ss-desc" title="${escapeHTML(seg.label || '')}">${escapeHTML(seg.label || 'Content filtered')}</div>
        </div>
        <button class="ss-undo" aria-label="Undo skip" type="button">Undo</button>
        <div class="ss-progress"><div class="ss-progress-bar"></div></div>
      </div>
    `;

    // Wire up Undo button
    const undoBtn = toast.shadowRoot.querySelector('.ss-undo');
    undoBtn.textContent = 'Undo [U]';
    undoBtn.addEventListener('click', () => {
      undoneSegments.add(segIndex);
      recentlySkipped.delete(segIndex);
      if (activeVideo) {
        activeVideo.currentTime = startTime;
      }
      dismissToast();
    });

    // Insert the toast into the video player container
    const container = findVideoContainer();
    if (container) {
      const pos = getComputedStyle(container).position;
      if (pos === 'static') {
        container.style.position = 'relative';
      }
      container.appendChild(toast);
    } else {
      toast.style.position = 'fixed';
      document.body.appendChild(toast);
    }

    currentToast = toast;

    // Auto-dismiss after 4 seconds
    toastDismissTimer = setTimeout(() => {
      fadeOutToast();
    }, 4000);
  }

  /**
   * Fade out the current toast, then remove it from the DOM.
   */
  function fadeOutToast() {
    if (!currentToast) return;
    const inner = currentToast.shadowRoot?.querySelector('.ss-toast');
    if (inner) {
      inner.classList.add('ss-fade-out');
      setTimeout(() => {
        dismissToast();
      }, 300);
    } else {
      dismissToast();
    }
  }

  /**
   * Immediately remove the toast from the DOM.
   */
  function dismissToast() {
    if (toastDismissTimer) {
      clearTimeout(toastDismissTimer);
      toastDismissTimer = null;
    }
    if (currentToast) {
      currentToast.remove();
      currentToast = null;
    }
  }

  // =========================================================================
  // § 8.5 — PROMPT TO SKIP OVERLAY (Shadow DOM Custom Element)
  // =========================================================================

  let currentPrompt = null;
  let activePromptIndex = null;

  function showPromptOverlay(seg, segIndex) {
    if (prefs.showOverlayUI === false) return;
    if (currentPrompt && activePromptIndex === segIndex) return;
    dismissPromptOverlay();

    activePromptIndex = segIndex;
    const cat = CATEGORIES[seg.category] || { icon: '⏭️', label: seg.category, color: '#8C6CFF' };
    const duration = Math.round(seg.endTime - seg.startTime);
    const isPreviouslyHandled = undoneSegments.has(segIndex) || revisitedSegments.has(segIndex);
    const titlePrefix = isPreviouslyHandled ? 'Revisited' : 'Upcoming';
    const themeColors = getThemeColors();

    const promptEl = createShadowContainer();
    promptEl.style.pointerEvents = 'none';

    promptEl.shadowRoot.innerHTML = `
      <style>
        :host {
          position: absolute;
          bottom: 90px;
          right: 20px;
          z-index: 2147483645;
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif, 'Apple Color Emoji', 'Segoe UI Emoji', 'Segoe UI Symbol', 'Noto Color Emoji', 'Twemoji', 'Android Emoji', 'EmojiSymbols';
          pointer-events: none;
        }

        .ss-prompt-card {
          pointer-events: auto;
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 12px 18px;
          background: ${themeColors.bgCard};
          backdrop-filter: blur(20px);
          -webkit-backdrop-filter: blur(20px);
          border: 1px solid ${themeColors.accent}66;
          border-radius: 14px;
          box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5), 0 0 16px ${themeColors.accent}33;
          color: ${themeColors.textPrimary};
          font-size: 13px;
          animation: ss-prompt-in 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        .ss-prompt-icon {
          font-size: 24px;
        }

        .ss-prompt-info {
          display: flex;
          flex-direction: column;
        }

        .ss-prompt-title {
          font-weight: 700;
          color: ${themeColors.accent};
        }

        .ss-prompt-sub {
          font-size: 11px;
          color: rgba(240, 240, 245, 0.7);
        }

        .ss-prompt-btn {
          margin-left: 8px;
          padding: 8px 16px;
          border: none;
          border-radius: 8px;
          background: ${themeColors.buttonBg};
          color: ${themeColors.buttonText};
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          font-family: inherit;
          box-shadow: 0 4px 12px ${themeColors.accent}55;
          transition: transform 0.15s ease, filter 0.15s ease, background 0.15s ease;
        }

        .ss-prompt-btn:hover {
          background: ${themeColors.accentHover};
          filter: brightness(1.15);
          transform: scale(1.03);
        }

        .ss-prompt-btn:active {
          transform: scale(0.97);
        }

        @keyframes ss-prompt-in {
          from { opacity: 0; transform: translateY(12px) scale(0.95); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
      </style>

      <div class="ss-prompt-card">
        <div class="ss-prompt-icon">${cat.svg || cat.icon}</div>
        <div class="ss-prompt-info">
          <span class="ss-prompt-title">${titlePrefix} ${escapeHTML(cat.label)} (${duration}s)</span>
          <span class="ss-prompt-sub">${escapeHTML(seg.label || 'Filter segment detected')}</span>
        </div>
        <button class="ss-prompt-btn" type="button">Skip [Shift+S]</button>
      </div>
    `;

    const skipBtn = promptEl.shadowRoot.querySelector('.ss-prompt-btn');
    skipBtn.addEventListener('click', () => {
      performSkip(segIndex, seg);
    });

    const container = findVideoContainer();
    if (container) {
      const pos = getComputedStyle(container).position;
      if (pos === 'static') container.style.position = 'relative';
      container.appendChild(promptEl);
    } else {
      promptEl.style.position = 'fixed';
      document.body.appendChild(promptEl);
    }

    currentPrompt = promptEl;
  }

  function dismissPromptOverlay() {
    if (currentPrompt) {
      currentPrompt.remove();
      currentPrompt = null;
      activePromptIndex = null;
    }
  }

  // =========================================================================
  // § 8.6 — KEYBOARD SHORTCUTS LISTENER
  // =========================================================================

  document.addEventListener('keydown', (e) => {
    // Avoid triggering when user is typing into input fields
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || document.activeElement?.isContentEditable) {
      return;
    }

    if (e.key === 'u' || e.key === 'U') {
      if (currentToast) {
        const undoBtn = currentToast.shadowRoot?.querySelector('.ss-undo');
        if (undoBtn) {
          e.preventDefault();
          undoBtn.click();
        }
      }
    }

    if ((e.shiftKey && (e.key === 's' || e.key === 'S')) || e.key === ']') {
      if (currentPrompt) {
        const skipBtn = currentPrompt.shadowRoot?.querySelector('.ss-prompt-btn');
        if (skipBtn) {
          e.preventDefault();
          skipBtn.click();
        }
      }
    }
  });


  // =========================================================================
  // § 10 — VIDEO ELEMENT DISCOVERY & CONTAINER HELPERS
  // =========================================================================

  /**
   * Deep query selector that traverses across Light DOM and Shadow DOM roots.
   * @param {string} selector
   * @param {Document|Element|ShadowRoot} [root=document]
   * @returns {Array<Element>}
   */
  function queryDeepSelectorAll(selector, root = document) {
    let elements = [];
    try {
      if (root.querySelectorAll) {
        elements = Array.from(root.querySelectorAll(selector));
      }
      const shadowHosts = root.querySelectorAll ? root.querySelectorAll('*') : [];
      for (let i = 0; i < shadowHosts.length; i++) {
        if (shadowHosts[i].shadowRoot) {
          elements = elements.concat(queryDeepSelectorAll(selector, shadowHosts[i].shadowRoot));
        }
      }
    } catch {
      /* ignore invalid selector errors in deep trees */
    }
    return elements;
  }

  /**
   * Find the "main" video element on the page based on adapter configuration.
   * Traverses across both Light DOM and Shadow DOM roots.
   * @returns {HTMLVideoElement|null}
   */
  function findMainVideo() {
    if (adapter.videoSelectors.length > 0) {
      for (const selector of adapter.videoSelectors) {
        const found = document.querySelector(selector);
        if (found && found.tagName === 'VIDEO') return found;
      }
    }

    const videos = queryDeepSelectorAll('video');
    if (videos.length === 0) return null;
    if (videos.length === 1) return videos[0];

    // Multiple videos — pick the largest one that has a source/is playing
    let best = null;
    let bestScore = -1;

    videos.forEach((v) => {
      // Score: prefer larger dimensions, non-paused, has source
      const area = (v.videoWidth || v.clientWidth || 0) * (v.videoHeight || v.clientHeight || 0);
      let score = area;
      if (!v.paused) score += 1e9; // Strongly prefer playing video
      if (v.src || v.querySelector('source') || v.srcObject) score += 1e6;

      if (score > bestScore) {
        bestScore = score;
        best = v;
      }
    });

    return best;
  }

  /**
   * Find the visual container for the video player (for overlay positioning).
   * @returns {HTMLElement|null}
   */
  function findVideoContainer() {
    if (!activeVideo) return null;

    if (adapter.containerSelectors.length > 0) {
      for (const selector of adapter.containerSelectors) {
        const container = activeVideo.closest(selector) || document.querySelector(selector);
        if (container) return container;
      }
    }

    return activeVideo.parentElement;
  }

  // =========================================================================
  // § 11 — VIDEO EVENT LISTENERS & BACKGROUND WORK
  // =========================================================================

  /**
   * Attach event listeners to the active video element.
   * Tracks user seeking, background playback via timeupdate, and rate changes.
   */
  function attachVideoListeners() {
    if (!activeVideo) return;

    activeVideo.addEventListener('seeking', onVideoSeeking);
    activeVideo.addEventListener('seeked', onVideoSeeked);
    activeVideo.addEventListener('play', onVideoPlay);
    activeVideo.addEventListener('pause', onVideoPause);
    activeVideo.addEventListener('timeupdate', onVideoTimeUpdate);
    activeVideo.addEventListener('ratechange', onVideoRateChange);
    activeVideo.addEventListener('loadedmetadata', onVideoMetadataLoaded);
    activeVideo.addEventListener('durationchange', onVideoMetadataLoaded);

    // Initial check for timeline markers
    renderTimelineMarkers();
  }

  /**
   * Detach event listeners from the old video element.
   */
  function detachVideoListeners() {
    if (!activeVideo) return;

    activeVideo.removeEventListener('seeking', onVideoSeeking);
    activeVideo.removeEventListener('seeked', onVideoSeeked);
    activeVideo.removeEventListener('play', onVideoPlay);
    activeVideo.removeEventListener('pause', onVideoPause);
    activeVideo.removeEventListener('timeupdate', onVideoTimeUpdate);
    activeVideo.removeEventListener('ratechange', onVideoRateChange);
    activeVideo.removeEventListener('loadedmetadata', onVideoMetadataLoaded);
    activeVideo.removeEventListener('durationchange', onVideoMetadataLoaded);

    removeTimelineMarkers();
  }

  function onVideoSeeking() {
    // Suppress skip checks during active scrub drag
  }

  /**
   * Fast-forward / Scrubbing stability:
   * Triggers immediately on seeked event. If user fast-forwarded into a skip segment,
   * evaluates skip instantly without waiting for rAF tick.
   */
  function onVideoSeeked() {
    if (!activeVideo) return;
    
    if (Date.now() - lastProgrammaticSeekTime > 600) {
      // Manual scrub or fast-forward
      const ct = activeVideo.currentTime;

      // Move recentlySkipped segments to revisitedSegments if user rewound back into/before them
      for (const segIdx of Array.from(recentlySkipped)) {
        const s = segments[segIdx];
        if (s && ct < s.endTime - 0.5) {
          recentlySkipped.delete(segIdx);
          revisitedSegments.add(segIdx);
        }
      }

      lastSkipTime = -Infinity;
      // Evaluate skip immediately after fast-forwarding
      checkAndSkip();
    }
  }

  function onVideoPlay() {
    startSkipEngine();
  }

  function onVideoPause() {
    // Background execution continues on timeupdate if still playing in PIP/background
  }

  /**
   * Background Playback Support:
   * HTML5 <video> timeupdate fires natively at ~4Hz even in background/unfocused tabs,
   * ensuring SkipLazier works seamlessly when playback happens behind active windows!
   */
  function onVideoTimeUpdate() {
    if (prefs.enabled && activeVideo && !activeVideo.paused) {
      checkAndSkip();
    }
  }

  function onVideoRateChange() {
    if (prefs.enabled) {
      checkAndSkip();
    }
  }

  function onVideoMetadataLoaded() {
    renderTimelineMarkers();
  }

  // =========================================================================
  // § 11.5 — VISUAL TIMELINE MARKERS OVERLAY
  // =========================================================================

  let timelineMarkersEl = null;

  /**
   * Find platform timeline scrubber container element.
   */
  function findScrubberBar() {
    if (adapter.scrubberSelectors.length > 0) {
      return document.querySelector(adapter.scrubberSelectors.join(', '));
    }
    return null;
  }

  function formatTimeShort(sec) {
    if (isNaN(sec)) return '00:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function renderTimelineMarkers() {
    if (prefs.showTimelineMarkers === false || !activeVideo || !activeVideo.duration || segments.length === 0) {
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
    const themeColors = getThemeColors();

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
          opacity: 0.95;
          box-shadow: 0 0 6px rgba(0, 0, 0, 0.7);
          transition: transform 0.15s ease, opacity 0.15s ease, filter 0.15s ease;
        }

        .ss-marker-item:hover {
          opacity: 1;
          transform: scaleY(1.5);
          filter: brightness(1.3);
          box-shadow: 0 0 10px ${themeColors.accent}, 0 0 4px #ffffff;
          z-index: 10000;
        }
      </style>
      <div class="ss-markers-track">
    `;

    segments.forEach((seg) => {
      if (!prefs[seg.category]) return;
      const cat = CATEGORIES[seg.category] || { icon: '⏭️', label: seg.category, color: '#8C6CFF' };
      const startPct = Math.max(0, Math.min(100, (seg.startTime / duration) * 100));
      const endPct = Math.max(0, Math.min(100, (seg.endTime / duration) * 100));
      const widthPct = Math.max(0.5, endPct - startPct);

      const titleText = `${cat.icon} ${cat.label} [${formatTimeShort(seg.startTime)} - ${formatTimeShort(seg.endTime)}] — ${seg.label || 'Filtered content'}`;
      const markerBg = cat.color || themeColors.accent;

      markerStyles += `
        <div class="ss-marker-item"
             data-start-time="${seg.startTime}"
             style="left: ${startPct}%; width: ${widthPct}%; background: ${markerBg}; border-left: 2px solid #ffffff; border-right: 2px solid #ffffff;"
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
        const startTime = parseFloat(item.getAttribute('data-start-time'));
        if (!isNaN(startTime) && activeVideo) {
          activeVideo.currentTime = startTime;
        }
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
  // § 12 — MUTATION OBSERVER — DETECT <video> INSERTION
  // =========================================================================

  /** MutationObserver instance */
  let domObserver = null;

  /**
   * Start observing the DOM for <video> element insertions.
   */
  let isObserverRafPending = false;

  function startDOMObserver() {
    if (domObserver) return;

    domObserver = new MutationObserver(() => {
      if (isObserverRafPending) return;
      isObserverRafPending = true;

      requestAnimationFrame(() => {
        isObserverRafPending = false;
        const video = findMainVideo();
        if (video && video !== activeVideo) {
          onVideoFound(video);
        }
      });
    });

    domObserver.observe(document.documentElement, {
      childList: true,
      subtree: true,
    });

    // Also check immediately (video may already exist)
    const existing = findMainVideo();
    if (existing) {
      onVideoFound(existing);
    }
  }

  /**
   * Called when a (new) main video element is found.
   * @param {HTMLVideoElement} video
   */
  async function onVideoFound(video) {
    // Detach from old video
    if (activeVideo && activeVideo !== video) {
      detachVideoListeners();
      stopSkipEngine();
      dismissToast();
    }

    activeVideo = video;
    attachVideoListeners();
    console.log('[SkipLazier] Attached to main video element');

    // Extract video ID
    const videoId = extractVideoId(adapter);
    if (videoId && videoId !== currentVideoId) {
      currentVideoId = videoId;
      await fetchSkipMap();
    }

    startSkipEngine();

    // Notify service worker that content script is active
    sendMsg(MSG.CONTENT_READY, { platform: adapter.id, videoId: currentVideoId }).catch(() => {});
  }

  // =========================================================================
  // § 13 — SPA NAVIGATION HANDLING
  // =========================================================================

  /** URL polling interval handle */
  let pollingIntervalId = null;

  function setupNavigationListeners() {
    // Listen for custom SPA events defined by the adapter
    if (adapter.spaEvents && adapter.spaEvents.length > 0) {
      for (const eventName of adapter.spaEvents) {
        document.addEventListener(eventName, () => {
          handleNavigationChange();
        });
      }
    }

    // Standard history API and popstate listeners
    window.addEventListener('popstate', () => {
      handleNavigationChange();
    });
    
    // Monkey-patch pushState/replaceState to detect SPA navigations
    const originalPushState = history.pushState;
    history.pushState = function() {
      originalPushState.apply(this, arguments);
      handleNavigationChange();
    };
    
    const originalReplaceState = history.replaceState;
    history.replaceState = function() {
      originalReplaceState.apply(this, arguments);
      handleNavigationChange();
    };

    // Polling fallback if adapter requires it
    if (adapter.usePollNavigation) {
      pollingIntervalId = setInterval(() => {
        if (window.location.href !== lastUrl) {
          handleNavigationChange();
        }
      }, 1000);
    }
  }

  function clearNavigationListeners() {
    if (pollingIntervalId !== null) {
      clearInterval(pollingIntervalId);
      pollingIntervalId = null;
    }
  }

  /**
   * Handle a navigation change within the SPA.
   * Re-extracts the video ID and fetches a new skip map if it changed.
   */
  async function handleNavigationChange() {
    if (window.location.href === lastUrl) return;
    lastUrl = window.location.href;

    const newVideoId = extractVideoId(adapter);

    if (newVideoId !== currentVideoId) {
      // New video — reset state
      stopSkipEngine();
      dismissToast();
      dismissPromptOverlay();

      currentVideoId = newVideoId;

      if (currentVideoId) {
        await fetchSkipMap();

        // Video element may still be the same DOM node
        // or it may be swapped
        const video = findMainVideo();
        if (video) {
          if (video !== activeVideo) {
            detachVideoListeners();
            activeVideo = video;
            attachVideoListeners();
          }
          startSkipEngine();
        }
        // If no video yet, the MutationObserver will pick it up
      } else {
        // Navigated away from a watch page
        currentVideoId = null;
        segments = [];
        activeVideo = null;
      }
    }
  }

  // =========================================================================
  // § 13.5 — SUBTITLE EXTRACTION & FRAME CAPTURE
  // =========================================================================

  /**
   * Extract subtitles/captions from the active video.
   * Tries multiple methods:
   * 1. HTML5 TextTrack API (WebVTT <track> elements)
   * 2. DOM-rendered subtitle elements (for DRM platforms like Netflix)
   * @returns {Promise<Array<{start: number, end: number, text: string}>>}
   */
  async function extractSubtitles() {
    const results = [];

    // Method 1: HTML5 TextTrack API
    if (activeVideo && activeVideo.textTracks) {
      for (let i = 0; i < activeVideo.textTracks.length; i++) {
        const track = activeVideo.textTracks[i];
        if (track.kind === 'subtitles' || track.kind === 'captions') {
          // Ensure track is loaded
          if (track.mode === 'disabled') {
            track.mode = 'hidden';
          }

          // Wait briefly for cues to load
          await new Promise((r) => setTimeout(r, 500));

          if (track.cues && track.cues.length > 0) {
            for (let j = 0; j < track.cues.length; j++) {
              const cue = track.cues[j];
              results.push({
                start: Math.round(cue.startTime * 10) / 10,
                end: Math.round(cue.endTime * 10) / 10,
                text: cue.text?.replace(/\n/g, ' ').trim() || '',
              });
            }
            console.log(`[SkipLazier] Extracted ${results.length} subtitle cues via TextTrack API`);
            return results;
          }
        }
      }
    }

    // Method 2: DOM-rendered subtitle elements (Netflix, Amazon, etc.)
    const platformId = adapter.id;
    const selectorSets = [
      ...(SUBTITLE_SELECTORS[platformId] || []),
      ...SUBTITLE_SELECTORS.generic,
    ];

    // Collect visible subtitle text over a sampling window
    const subtitleSamples = [];
    const sampleDuration = 10000; // Sample for 10 seconds
    const sampleInterval = 500;   // Check every 500ms
    const startTime = Date.now();
    const seenTexts = new Set();

    while (Date.now() - startTime < sampleDuration) {
      const currentTime = activeVideo?.currentTime || 0;

      for (const selector of selectorSets) {
        const elements = document.querySelectorAll(selector);
        elements.forEach((el) => {
          const text = el.textContent?.trim();
          if (text && text.length > 1 && !seenTexts.has(text)) {
            seenTexts.add(text);
            subtitleSamples.push({
              start: Math.round(currentTime * 10) / 10,
              end: Math.round((currentTime + 2) * 10) / 10, // Estimate 2s duration
              text,
            });
          }
        });
      }

      await new Promise((r) => setTimeout(r, sampleInterval));
    }

    if (subtitleSamples.length > 0) {
      console.log(`[SkipLazier] Extracted ${subtitleSamples.length} subtitle samples via DOM scraping`);
    } else {
      console.log('[SkipLazier] No subtitles found via TextTrack or DOM methods');
    }

    return subtitleSamples;
  }

  /**
   * Format subtitle entries into a timestamped transcript string for AI analysis.
   * @param {Array<{start: number, end: number, text: string}>} subtitles
   * @returns {string}
   */
  function formatSubtitlesForAI(subtitles) {
    if (!subtitles || subtitles.length === 0) return '';

    return subtitles
      .map((s) => {
        const startMin = Math.floor(s.start / 60);
        const startSec = Math.floor(s.start % 60);
        return `[${String(startMin).padStart(2, '0')}:${String(startSec).padStart(2, '0')}] ${s.text}`;
      })
      .join('\n');
  }

  /**
   * Capture video frames via canvas for visual AI analysis.
   * Handles DRM detection (black frames) and CORS errors gracefully.
   *
   * @param {number} [interval=5] - Seconds between frame captures
   * @param {number} [maxFrames=24] - Maximum number of frames to capture
   * @returns {Promise<{success: boolean, frames: Array<{time: number, data: string}>, error?: string}>}
   */
  async function captureFrames(interval = ANALYSIS_CONFIG.frameInterval, maxFrames = ANALYSIS_CONFIG.maxFrames) {
    if (!activeVideo) {
      return { success: false, frames: [], error: 'No active video element' };
    }

    const duration = activeVideo.duration;
    if (!duration || isNaN(duration) || duration <= 0) {
      return { success: false, frames: [], error: 'Video duration unavailable' };
    }

    const canvas = document.createElement('canvas');
    canvas.width = ANALYSIS_CONFIG.frameWidth;
    canvas.height = ANALYSIS_CONFIG.frameHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    const frames = [];
    let drmDetected = false;

    // Calculate sample times evenly across the video
    const totalSamples = Math.min(maxFrames, Math.floor(duration / interval));
    const sampleTimes = [];
    for (let i = 0; i < totalSamples; i++) {
      sampleTimes.push(Math.min(i * interval + 2, duration - 1)); // Start 2s in, avoid last second
    }

    // Save original video state
    const originalTime = activeVideo.currentTime;
    const wasPaused = activeVideo.paused;
    if (!wasPaused) activeVideo.pause();

    try {
      for (const time of sampleTimes) {
        // Seek to target time
        activeVideo.currentTime = time;
        await new Promise((resolve) => {
          const onSeeked = () => {
            activeVideo.removeEventListener('seeked', onSeeked);
            resolve();
          };
          activeVideo.addEventListener('seeked', onSeeked);
          // Timeout fallback
          setTimeout(resolve, 2000);
        });

        // Small delay for frame to render
        await new Promise((r) => setTimeout(r, 100));

        try {
          // Draw video to canvas
          ctx.drawImage(activeVideo, 0, 0, ANALYSIS_CONFIG.frameWidth, ANALYSIS_CONFIG.frameHeight);

          // Check for DRM black frame
          const imageData = ctx.getImageData(0, 0, ANALYSIS_CONFIG.frameWidth, ANALYSIS_CONFIG.frameHeight);
          const pixels = imageData.data;
          let totalBrightness = 0;
          const samplePixels = Math.min(1000, pixels.length / 4);
          const step = Math.floor(pixels.length / 4 / samplePixels);

          for (let p = 0; p < samplePixels; p++) {
            const idx = p * step * 4;
            totalBrightness += (pixels[idx] + pixels[idx + 1] + pixels[idx + 2]) / 3;
          }
          const avgBrightness = totalBrightness / samplePixels;

          if (avgBrightness < ANALYSIS_CONFIG.blackFrameThreshold) {
            // DRM-protected content — canvas returns black
            console.warn('[SkipLazier] Black frame detected (possible DRM). Aborting frame capture.');
            drmDetected = true;
            break;
          }

          // Convert to base64 JPEG
          const dataUrl = canvas.toDataURL('image/jpeg', ANALYSIS_CONFIG.jpegQuality);
          const base64 = dataUrl.replace(/^data:image\/jpeg;base64,/, '');

          frames.push({
            time: Math.round(time),
            data: base64,
          });

        } catch (canvasErr) {
          if (canvasErr.name === 'SecurityError') {
            console.warn('[SkipLazier] Canvas tainted (CORS). Aborting frame capture.');
            drmDetected = true;
            break;
          }
          console.warn(`[SkipLazier] Frame capture error at ${time}s:`, canvasErr.message);
          // Continue to next frame
        }
      }
    } finally {
      // Restore original video state
      activeVideo.currentTime = originalTime;
      if (!wasPaused) {
        try { activeVideo.play(); } catch { /* ignore autoplay restrictions */ }
      }
    }

    if (drmDetected && frames.length === 0) {
      return {
        success: false,
        frames: [],
        error: 'DRM-protected content detected. Frame capture unavailable.',
      };
    }

    console.log(`[SkipLazier] Captured ${frames.length} frames (DRM: ${drmDetected})`);
    return {
      success: frames.length > 0,
      frames,
      error: drmDetected ? 'Partial capture — some frames blocked by DRM' : undefined,
    };
  }

  // =========================================================================
  // § 14 — INITIALISATION
  // =========================================================================

  /**
   * Main entry point. Runs once when the content script is injected.
   */
  async function init() {
    console.log(`[SkipLazier] Content script initialized on adapter: ${adapter.id}`);

    // Load prefs
    await loadPreferences();

    // Set up DOM observer for <video> elements
    startDOMObserver();

    // Set up SPA navigation listeners
    setupNavigationListeners();

    // Try to extract video ID immediately (page may already be on a watch URL)
    const videoId = extractVideoId(adapter);
    if (videoId) {
      currentVideoId = videoId;
      console.log(`[SkipLazier] Detected initial video ID: ${videoId}`);
      await fetchSkipMap();
    }
  }

  // =========================================================================
  // § 15 — CLEANUP ON EXTENSION CONTEXT INVALIDATION
  // =========================================================================

  /**
   * Tear down all SkipLazier state. Called when the extension is
   * reloaded/updated (context invalidated) or the page unloads.
   */
  function cleanup() {
    stopSkipEngine();
    dismissToast();
    dismissPromptOverlay();
    removeTimelineMarkers();

    // Restore muted state if we had temp-muted BEFORE detaching
    if (isTempMuted && activeVideo) {
      activeVideo.muted = originalMuteState;
      isTempMuted = false;
    }

    if (activeVideo) {
      detachVideoListeners();
      activeVideo = null;
    }

    if (domObserver) {
      domObserver.disconnect();
      domObserver = null;
    }

    clearNavigationListeners();

    console.log('[SkipLazier] Cleanup complete');
  }

  // Detect extension context invalidation (extension reload/update)
  // and clean up orphaned listeners / rAF loops.
  const contextCheckInterval = setInterval(() => {
    if (!chrome.runtime?.id) {
      clearInterval(contextCheckInterval);
      cleanup();
      console.warn('[SkipLazier] Extension context invalidated — cleaned up');
    }
  }, 5000);

  // Also clean up on page unload
  window.addEventListener('pagehide', cleanup);

  // Kick it off
  init();
})();
