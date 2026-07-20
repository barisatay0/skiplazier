/**
 * StreamShield — Content Script (content.js)
 * ===========================================================================
 * Runs in the ISOLATED WORLD on netflix.com and youtube.com.
 * Cannot use ES module imports; everything is self-contained in an IIFE.
 *
 * Responsibilities:
 *  1. Detect platform (Netflix / YouTube) from hostname
 *  2. Extract video ID from URL
 *  3. Observe DOM for <video> elements via MutationObserver
 *  4. Handle SPA navigation (YouTube: yt-navigate-finish, Netflix: URL polling)
 *  5. Fetch skip maps from the service worker
 *  6. Run a requestAnimationFrame loop checking currentTime against segments
 *  7. Enforce freemium limits and user preferences
 *  8. Show toast overlay (Shadow DOM) on skip
 *  9. Show limit-reached overlay when free quota is exhausted
 * 10. Sync preferences in real-time via chrome.storage.onChanged
 * ===========================================================================
 */
(function StreamShieldContentScript() {
  'use strict';

  // =========================================================================
  // § 1 — INLINED CONSTANTS (synced with shared/constants.js)
  // =========================================================================

  const CATEGORIES = {
    filler: {
      id: 'filler',
      label: 'Filler & Fluff',
      icon: '💤',
      svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 19 22 12 13 5 13 19"/><polygon points="2 19 11 12 2 5 2 19"/></svg>`,
      color: '#8B8FE8',
    },
    gore: {
      id: 'gore',
      label: 'Gore & Graphic Violence',
      icon: '🩸',
      svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>`,
      color: '#E85D5D',
    },
    horror: {
      id: 'horror',
      label: 'Horror & Jumpscares',
      icon: '👻',
      svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 10h.01M15 10h.01M12 2a8 8 0 0 0-8 8v11l3-3 3 3 2-2 2 2 3-3 3 3V10a8 8 0 0 0-8-8z"/></svg>`,
      color: '#E8A84C',
    },
    nsfw: {
      id: 'nsfw',
      label: 'NSFW / Explicit Content',
      icon: '🔞',
      svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`,
      color: '#D94FB3',
    },
  };

  const MSG = {
    GET_SKIP_MAP: 'GET_SKIP_MAP',
    CHECK_USAGE: 'CHECK_USAGE',
    INCREMENT_USAGE: 'INCREMENT_USAGE',
    LIMIT_REACHED: 'LIMIT_REACHED',
    CONTENT_READY: 'CONTENT_READY',
    PREFS_UPDATED: 'PREFS_UPDATED',
    OPEN_PREMIUM: 'OPEN_PREMIUM',
    SAVE_CUSTOM_SEGMENT: 'SAVE_CUSTOM_SEGMENT',
    DELETE_CUSTOM_SEGMENT: 'DELETE_CUSTOM_SEGMENT',
    GET_TIME_SAVED: 'GET_TIME_SAVED',
  };

  const STORAGE_KEYS = {
    PREFERENCES: 'streamshield_preferences',
    USAGE: 'streamshield_usage',
    PREMIUM: 'streamshield_premium',
    EPISODES_WATCHED: 'streamshield_episodes',
    TIME_SAVED: 'streamshield_time_saved',
    CUSTOM_MAPS: 'streamshield_custom_maps',
    AI_MAPS: 'streamshield_ai_maps',
    AI_SETTINGS: 'streamshield_ai_settings',
  };

  const LIMITS = {
    FREE_SKIPS_PER_MONTH: 15,
    FREE_EPISODES_PER_SERIES: 2,
  };

  const DEFAULT_PREFS = {
    enabled: true,
    filler: true,
    gore: false,
    horror: false,
    nsfw: false,
    skipMode: 'auto',
    muteJumpscares: false,
    theme: 'dark',
  };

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
  // § 1.5 — THEME PALETTES & COLOR UTILS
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
   * Identify the streaming platform from the current hostname.
   * @returns {'netflix'|'youtube'|null}
   */
  function detectPlatform() {
    const host = window.location.hostname;
    if (host.includes('netflix.com')) return 'netflix';
    if (host.includes('youtube.com')) return 'youtube';
    return null;
  }

  /**
   * Extract the video / content ID from the current URL.
   * Netflix: /watch/<id>  →  id
   * YouTube: ?v=<id>      →  id
   * @param {'netflix'|'youtube'} platform
   * @returns {string|null}
   */
  function extractVideoId(platform) {
    const url = new URL(window.location.href);

    if (platform === 'netflix') {
      const match = url.pathname.match(/\/watch\/(\d+)/);
      return match ? match[1] : null;
    }

    if (platform === 'youtube') {
      return url.searchParams.get('v') || null;
    }

    return null;
  }

  // =========================================================================
  // § 3 — STATE
  // =========================================================================

  /** The detected platform for this page */
  const platform = detectPlatform();
  if (!platform) return; // Not a supported site — bail out silently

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

  /** Set of segment indices where the user dismissed the limit overlay */
  const dismissedLimitSegments = new Set();

  /** User preferences (kept in sync via storage listener) */
  let prefs = { ...DEFAULT_PREFS };

  /** Freemium usage state */
  let usageState = { limitReached: false, skipCount: 0, maxSkips: LIMITS.FREE_SKIPS_PER_MONTH };

  /** Whether user has premium subscription */
  let isPremium = false;

  /** Timestamp of the last skip to prevent rapid re-triggers */
  let lastSkipTime = -Infinity;

  /** Small tolerance (seconds) to avoid re-triggering the same segment */
  const SKIP_TOLERANCE = 0.5;

  /** Whether a rAF loop is currently running */
  let rafRunning = false;

  /** rAF handle so we can cancel on cleanup */
  let rafHandle = null;

  /** Last known URL for SPA navigation polling (Netflix) */
  let lastUrl = window.location.href;

  /** Set of segment indices already skipped in the current playback pass */
  const recentlySkipped = new Set();

  /** Timestamp (ms) when StreamShield last triggered a programmatic seek */
  let lastProgrammaticSeekTime = 0;

  /** Audio mute backup state when muting jumpscares */
  let isTempMuted = false;
  let originalMuteState = false;

  // =========================================================================
  // § 4 — SERVICE WORKER MESSAGING HELPERS
  // =========================================================================

  /**
   * Send a message to the service worker and return the response.
   * @param {string} type  — MSG constant
   * @param {Object} [data] — optional payload
   * @returns {Promise<any>}
   */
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
  // § 5 — PREFERENCES & USAGE SYNC
  // =========================================================================

  /**
   * Load initial preferences and usage state from chrome.storage.local.
   * Uses direct local storage first to guarantee non-blocking offline readiness.
   */
  async function loadPreferencesAndUsage() {
    try {
      const result = await chrome.storage.local.get([
        STORAGE_KEYS.PREFERENCES,
        STORAGE_KEYS.PREMIUM,
        STORAGE_KEYS.USAGE,
      ]);
      prefs = { ...DEFAULT_PREFS, ...(result[STORAGE_KEYS.PREFERENCES] || {}) };
      isPremium = result[STORAGE_KEYS.PREMIUM] === true;

      const rawUsage = result[STORAGE_KEYS.USAGE] || { skipCount: 0 };
      usageState = {
        limitReached: !isPremium && (rawUsage.skipCount || 0) >= LIMITS.FREE_SKIPS_PER_MONTH,
        skipCount: rawUsage.skipCount || 0,
        maxSkips: LIMITS.FREE_SKIPS_PER_MONTH,
        isPremium,
      };
    } catch (err) {
      console.warn('[StreamShield] Failed to load preferences from storage:', err);
    }

    try {
      const limitInfo = await sendMsg(MSG.CHECK_USAGE);
      if (limitInfo) {
        usageState = limitInfo;
      }
    } catch (err) {
      console.warn('[StreamShield] SW check usage offline (using cached storage state):', err.message);
    }
  }

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'local') return;

    if (changes[STORAGE_KEYS.PREFERENCES]) {
      prefs = { ...DEFAULT_PREFS, ...(changes[STORAGE_KEYS.PREFERENCES].newValue || {}) };
      renderTimelineMarkers();
    }

    if (changes[STORAGE_KEYS.PREMIUM]) {
      isPremium = changes[STORAGE_KEYS.PREMIUM].newValue === true;
      renderTimelineMarkers();
    }

    if (changes[STORAGE_KEYS.USAGE]) {
      const usage = changes[STORAGE_KEYS.USAGE].newValue;
      if (usage) {
        usageState.skipCount = usage.skipCount;
        usageState.limitReached = !isPremium && usage.skipCount >= LIMITS.FREE_SKIPS_PER_MONTH;
      }
    }

    if (changes[STORAGE_KEYS.AI_MAPS] || changes[STORAGE_KEYS.CUSTOM_MAPS]) {
      fetchSkipMap();
    }
  });

  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === MSG.PREFS_UPDATED && message.preferences) {
      prefs = { ...DEFAULT_PREFS, ...message.preferences };
      renderTimelineMarkers();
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
      const videoTitle = (document.querySelector('h1.ytd-watch-metadata')?.textContent || document.title || '')
        .replace(/\s*-\s*YouTube$/i, '')
        .trim();

      console.log(`[StreamShield] Fetching skip map for ${platform}:${currentVideoId} ("${videoTitle}")`);
      const response = await sendMsg(MSG.GET_SKIP_MAP, {
        platform,
        videoId: currentVideoId,
        title: videoTitle,
      });

      fetchSkipMapRetryCount = 0; // Reset retry counter on success
      const skipMap = response?.skipMap || (response?.segments ? response : null);
      if (skipMap && skipMap.segments && Array.isArray(skipMap.segments)) {
        segments = skipMap.segments.slice().sort((a, b) => a.startTime - b.startTime);
        console.log(`[StreamShield] Loaded ${segments.length} segment(s) for video ${currentVideoId}`);
      } else {
        segments = [];
        console.log(`[StreamShield] No skip map found for video ${currentVideoId}`);
      }

      // Check series episode limit (Task 14)
      if (response?.episodeLimitReached && !isPremium) {
        showLimitOverlay("You've used all free episodes for this series.");
      }
    } catch (err) {
      segments = [];
      fetchSkipMapRetryCount++;

      if (fetchSkipMapRetryCount <= 3) {
        console.warn(`[StreamShield] Failed to fetch skip map (attempt ${fetchSkipMapRetryCount}/3):`, err.message);
        fetchSkipMapRetryTimer = setTimeout(() => {
          if (currentVideoId) {
            fetchSkipMap();
          }
        }, 1500);
      } else {
        console.error(
          '[StreamShield] Service worker is unreachable. If using Vivaldi/Brave/Chrome, ' +
          'ensure you loaded the extension from "dist/chrome/" (NOT the project root folder) in chrome://extensions.'
        );
      }
    }

    undoneSegments.clear();
    recentlySkipped.clear();
    revisitedSegments.clear();
    dismissedLimitSegments.clear();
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

        if (!isPremium && usageState.limitReached) {
          if (!dismissedLimitSegments.has(i)) {
            showLimitOverlay(i);
          }
          return;
        }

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
        console.log('[StreamShield] Temporarily muted audio during horror/gore segment');
      } else if (!inHorrorSegment && isTempMuted) {
        activeVideo.muted = originalMuteState;
        isTempMuted = false;
        console.log('[StreamShield] Restored original audio mute state');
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

    console.log(`[StreamShield] Skipping segment [${seg.startTime}s - ${seg.endTime}s] (${seg.category}: ${seg.label || 'Filtered content'})`);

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
        console.log(`[StreamShield] Chaining skip into close segment [${nextSeg.startTime}s - ${nextSeg.endTime}s] (${nextSeg.category})`);
        recentlySkipped.add(j);
        targetTime = nextSeg.endTime;
      }
    }

    const skipDuration = Math.round(targetTime - startTime);

    // Seek to end of (chained) segment
    activeVideo.currentTime = targetTime;

    // Show toast notification
    showToast(seg, segIndex, skipDuration, startTime);

    // Increment usage and record duration saved
    sendMsg(MSG.INCREMENT_USAGE, { duration: skipDuration, category: seg.category }).then((response) => {
      if (response && response.usage) {
        usageState.skipCount = response.usage.skipCount || usageState.skipCount + 1;
        usageState.limitReached = !isPremium && usageState.skipCount >= LIMITS.FREE_SKIPS_PER_MONTH;
      }
    }).catch((err) => {
      console.warn('[StreamShield] Failed to increment usage:', err);
    });
  }


  // =========================================================================
  // § 8 — TOAST OVERLAY (Shadow DOM via plain div)
  // =========================================================================

  /**
   * Create a plain <div> with an attached Shadow DOM root.
   *
   * We intentionally avoid customElements.define() because Chrome content
   * scripts run in an ISOLATED WORLD whose custom-element registry is
   * separate from the page's registry.  Elements registered there are not
   * recognised by the page renderer, so shadow DOM content never renders.
   * Plain divs with manually-attached shadow roots work identically on
   * every browser.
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
          z-index: 2147483647;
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

  // streamshield-prompt: uses createShadowContainer() — see § 8

  let currentPrompt = null;
  let activePromptIndex = null;

  function showPromptOverlay(seg, segIndex) {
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
          z-index: 2147483647;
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
  // § 9 — LIMIT-REACHED OVERLAY
  // =========================================================================

  /** Reference to the limit overlay custom element */
  let limitOverlay = null;
  let activeLimitSegmentIndex = null;

  /**
   * Define the <streamshield-limit> custom element for the paywall overlay.
   */
  // streamshield-limit: uses createShadowContainer() — see § 8

  /**
   * Show the "limit reached" overlay centered on the video player.
   * Displays an upgrade CTA and a dismiss link.
   */
  function showLimitOverlay(reasonOrSegIndex) {
    let reasonText = null;
    if (typeof reasonOrSegIndex === 'number') {
      activeLimitSegmentIndex = reasonOrSegIndex;
    } else if (typeof reasonOrSegIndex === 'string') {
      reasonText = reasonOrSegIndex;
    }

    // Don't show if already visible
    if (limitOverlay && limitOverlay.isConnected) return;

    const titleText = reasonText || `You've used all ${LIMITS.FREE_SKIPS_PER_MONTH} free skips this month`;
    const themeColors = getThemeColors();

    const overlay = createShadowContainer();
    overlay.style.pointerEvents = 'none';

    overlay.shadowRoot.innerHTML = `
      <style>
        :host {
          position: absolute;
          inset: 0;
          z-index: 2147483647;
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif, 'Apple Color Emoji', 'Segoe UI Emoji', 'Segoe UI Symbol', 'Noto Color Emoji', 'Twemoji', 'Android Emoji', 'EmojiSymbols';
        }

        .ss-limit-backdrop {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(0, 0, 0, 0.72);
          backdrop-filter: blur(6px);
          -webkit-backdrop-filter: blur(6px);
          animation: ss-overlay-in 0.3s ease forwards;
        }

        .ss-limit-card {
          pointer-events: auto;
          text-align: center;
          padding: 40px 48px;
          max-width: 400px;
          background: ${themeColors.bgCard};
          backdrop-filter: blur(24px);
          -webkit-backdrop-filter: blur(24px);
          border: 1px solid ${themeColors.accent}44;
          border-radius: 20px;
          box-shadow: 0 24px 64px rgba(0, 0, 0, 0.6), 0 0 24px ${themeColors.accent}22;
          color: ${themeColors.textPrimary};
        }

        .ss-limit-icon {
          font-size: 48px;
          margin-bottom: 16px;
        }

        .ss-limit-title {
          font-size: 20px;
          font-weight: 700;
          color: ${themeColors.textPrimary};
          margin: 0 0 8px;
          line-height: 1.3;
        }

        .ss-limit-subtitle {
          font-size: 14px;
          color: rgba(240, 240, 245, 0.6);
          margin: 0 0 28px;
          line-height: 1.5;
        }

        .ss-limit-cta {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding: 14px 36px;
          border: none;
          border-radius: 12px;
          background: linear-gradient(135deg, ${themeColors.buttonBg}, ${themeColors.accentHover});
          color: ${themeColors.buttonText};
          font-size: 15px;
          font-weight: 600;
          cursor: pointer;
          transition: transform 0.15s ease, box-shadow 0.2s ease, filter 0.15s ease;
          font-family: inherit;
          box-shadow: 0 4px 20px ${themeColors.accent}66;
        }

        .ss-limit-cta:hover {
          transform: translateY(-1px) scale(1.02);
          filter: brightness(1.15);
          box-shadow: 0 6px 28px ${themeColors.accent}88;
        }

        .ss-limit-cta:active {
          transform: scale(0.98);
        }

        .ss-limit-dismiss {
          display: block;
          margin-top: 18px;
          padding: 8px;
          background: none;
          border: none;
          color: rgba(240, 240, 245, 0.5);
          font-size: 13px;
          cursor: pointer;
          text-decoration: underline;
          text-underline-offset: 3px;
          transition: color 0.2s ease;
          font-family: inherit;
        }

        .ss-limit-dismiss:hover {
          color: rgba(240, 240, 245, 0.8);
        }

        @keyframes ss-overlay-in {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }
      </style>

      <div class="ss-limit-backdrop">
        <div class="ss-limit-card">
          <div class="ss-limit-icon">
            <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color: ${themeColors.accent};"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
          </div>
          <h2 class="ss-limit-title">${escapeHTML(titleText)}</h2>
          <p class="ss-limit-subtitle">
            Upgrade to StreamShield Premium for unlimited skips, all categories,
            and early access to new features.
          </p>
          <button class="ss-limit-cta" type="button">Upgrade to Premium</button>
          <button class="ss-limit-dismiss" type="button">Continue without skipping</button>
        </div>
      </div>
    `;

    // Wire up dismiss
    const dismissBtn = overlay.shadowRoot.querySelector('.ss-limit-dismiss');
    dismissBtn.addEventListener('click', () => {
      if (activeLimitSegmentIndex !== null) {
        dismissedLimitSegments.add(activeLimitSegmentIndex);
      }
      dismissLimitOverlay();
    });

    // Wire up CTA (for now, just opens the popup — in production this would
    // navigate to a Stripe checkout or similar)
    const ctaBtn = overlay.shadowRoot.querySelector('.ss-limit-cta');
    ctaBtn.addEventListener('click', () => {
      // Send message to service worker to open premium page
      sendMsg(MSG.OPEN_PREMIUM).catch(() => {});
      dismissLimitOverlay();
    });

    // Insert into video container
    const container = findVideoContainer();
    if (container) {
      const pos = getComputedStyle(container).position;
      if (pos === 'static') {
        container.style.position = 'relative';
      }
      container.appendChild(overlay);
    } else {
      overlay.style.position = 'fixed';
      document.body.appendChild(overlay);
    }

    limitOverlay = overlay;
  }

  /**
   * Remove the limit-reached overlay from the DOM.
   */
  function dismissLimitOverlay() {
    if (limitOverlay) {
      limitOverlay.remove();
      limitOverlay = null;
    }
    activeLimitSegmentIndex = null;
  }

  // =========================================================================
  // § 10 — VIDEO ELEMENT DISCOVERY & CONTAINER HELPERS
  // =========================================================================

  /**
   * Find the "main" video element on the page.
   * On YouTube, the primary player is usually #movie_player video.
   * On Netflix, it's the largest playing <video>.
   * @returns {HTMLVideoElement|null}
   */
  function findMainVideo() {
    if (platform === 'youtube') {
      const ytVideo = document.querySelector('#movie_player video, video.html5-main-video');
      if (ytVideo) return ytVideo;
    }

    if (platform === 'netflix') {
      const netflixVideo = document.querySelector('.watch-video--player-view video, .NFPlayer video, [data-uia="player"] video');
      if (netflixVideo) return netflixVideo;
    }

    /** @type {NodeListOf<HTMLVideoElement>} */
    const videos = document.querySelectorAll('video');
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
      if (v.src || v.querySelector('source')) score += 1e6;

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

    if (platform === 'youtube') {
      // YouTube's player container
      return (
        document.querySelector('#movie_player') ||
        document.querySelector('.html5-video-player') ||
        activeVideo.closest('.html5-video-container') ||
        activeVideo.parentElement
      );
    }

    if (platform === 'netflix') {
      // Netflix's player container
      return (
        activeVideo.closest('.watch-video--player-view') ||
        activeVideo.closest('.NFPlayer') ||
        activeVideo.closest('[data-uia="player"]') ||
        activeVideo.parentElement
      );
    }

    return activeVideo.parentElement;
  }

  // =========================================================================
  // § 11 — VIDEO EVENT LISTENERS
  // =========================================================================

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

      // Clean up dismissedLimitSegments for segments that the user scrubbed out of
      for (const segIdx of Array.from(dismissedLimitSegments)) {
        const s = segments[segIdx];
        if (s && (ct < s.startTime - 2 || ct > s.endTime + 2)) {
          dismissedLimitSegments.delete(segIdx);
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
   * ensuring StreamShield works seamlessly when playback happens behind active windows!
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

  // streamshield-markers: uses createShadowContainer() — see § 8

  let timelineMarkersEl = null;

  /**
   * Find platform timeline scrubber container element.
   */
  function findScrubberBar() {
    if (platform === 'youtube') {
      return (
        document.querySelector('.ytp-progress-bar') ||
        document.querySelector('.html5-progress-bar') ||
        document.querySelector('.ytp-progress-bar-container')
      );
    }

    if (platform === 'netflix') {
      return (
        document.querySelector('.scrubber-bar-container') ||
        document.querySelector('[data-uia="timeline"]') ||
        document.querySelector('.nf-player-progress-bar') ||
        document.querySelector('.timeline-bar')
      );
    }

    return null;
  }

  function formatTimeShort(sec) {
    if (isNaN(sec)) return '00:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  /**
   * Render skip segment visual markers directly onto the video progress scrubber bar.
   */
  function renderTimelineMarkers() {
    if (!activeVideo || !activeVideo.duration || segments.length === 0) {
      removeTimelineMarkers();
      return;
    }

    const scrubber = findScrubberBar();
    if (!scrubber) return;

    if (!timelineMarkersEl || !timelineMarkersEl.isConnected) {
      removeTimelineMarkers();
      timelineMarkersEl = createShadowContainer();

      const pos = getComputedStyle(scrubber).position;
      if (pos === 'static') {
        scrubber.style.position = 'relative';
      }
      scrubber.appendChild(timelineMarkersEl);
    }

    const duration = activeVideo.duration;
    const themeColors = getThemeColors();

    let markerStyles = `
      <style>
        :host {
          position: absolute;
          inset: 0;
          pointer-events: none;
          z-index: 20;
        }

        .ss-markers-track {
          position: absolute;
          inset: 0;
          pointer-events: none;
        }

        .ss-marker-item {
          position: absolute;
          top: 0;
          bottom: 0;
          pointer-events: auto;
          cursor: pointer;
          border-radius: 2px;
          opacity: 0.9;
          box-shadow: 0 0 6px ${themeColors.accent}aa, 0 0 2px rgba(0, 0, 0, 0.8);
          border-left: 2px solid ${themeColors.accent};
          border-right: 2px solid ${themeColors.accent};
          transition: transform 0.15s ease, opacity 0.15s ease, filter 0.15s ease, box-shadow 0.15s ease;
        }

        .ss-marker-item:hover {
          opacity: 1;
          transform: scaleY(1.4);
          filter: brightness(1.3);
          box-shadow: 0 0 10px ${themeColors.accent}, 0 0 4px ${themeColors.accent};
          z-index: 30;
        }
      </style>
      <div class="ss-markers-track">
    `;

    segments.forEach((seg, index) => {
      if (!prefs[seg.category]) return;
      const cat = CATEGORIES[seg.category] || { icon: '⏭️', label: seg.category, color: '#8C6CFF' };
      const startPct = Math.max(0, Math.min(100, (seg.startTime / duration) * 100));
      const endPct = Math.max(0, Math.min(100, (seg.endTime / duration) * 100));
      const widthPct = Math.max(0.4, endPct - startPct);

      const titleText = `${cat.icon} ${cat.label} [${formatTimeShort(seg.startTime)} - ${formatTimeShort(seg.endTime)}] — ${seg.label || 'Filtered content'}`;
      const markerBg = (prefs.theme && prefs.theme !== 'dark')
        ? `linear-gradient(180deg, ${themeColors.accent}, ${cat.color})`
        : cat.color;

      markerStyles += `
        <div class="ss-marker-item"
             data-start-time="${seg.startTime}"
             style="left: ${startPct}%; width: ${widthPct}%; background: ${markerBg};"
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
   * Required because both Netflix and YouTube are SPAs that inject
   * video elements dynamically.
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
      dismissLimitOverlay();
    }

    activeVideo = video;
    attachVideoListeners();
    console.log('[StreamShield] Attached to main video element');

    // Extract video ID
    const videoId = extractVideoId(platform);
    if (videoId && videoId !== currentVideoId) {
      currentVideoId = videoId;
      await fetchSkipMap();
    }

    startSkipEngine();

    // Notify service worker that content script is active
    sendMsg(MSG.CONTENT_READY, { platform, videoId: currentVideoId }).catch(() => {});
  }

  // =========================================================================
  // § 13 — SPA NAVIGATION HANDLING
  // =========================================================================

  /**
   * YouTube fires a custom event when navigation completes.
   */
  function setupYouTubeNavigationListener() {
    document.addEventListener('yt-navigate-finish', () => {
      handleNavigationChange();
    });

    // Also listen for popstate (back/forward buttons)
    window.addEventListener('popstate', () => {
      handleNavigationChange();
    });
  }

  /**
   * Netflix doesn't fire a clean navigation event.
   * We poll for URL changes.
   */
  /** Netflix URL polling interval handle */
  let netflixIntervalId = null;

  function setupNetflixNavigationListener() {
    if (netflixIntervalId !== null) {
      clearInterval(netflixIntervalId);
    }

    netflixIntervalId = setInterval(() => {
      if (window.location.href !== lastUrl) {
        lastUrl = window.location.href;
        handleNavigationChange();
      }
    }, 1000);

    // Also listen for popstate
    window.addEventListener('popstate', () => {
      handleNavigationChange();
    });
  }

  function clearNetflixNavigationListener() {
    if (netflixIntervalId !== null) {
      clearInterval(netflixIntervalId);
      netflixIntervalId = null;
    }
  }

  /**
   * Handle a navigation change within the SPA.
   * Re-extracts the video ID and fetches a new skip map if it changed.
   */
  async function handleNavigationChange() {
    lastUrl = window.location.href;

    const newVideoId = extractVideoId(platform);

    if (newVideoId !== currentVideoId) {
      // New video — reset state
      stopSkipEngine();
      dismissToast();
      dismissLimitOverlay();

      currentVideoId = newVideoId;

      if (currentVideoId) {
        await fetchSkipMap();

        // Video element may still be the same DOM node (YouTube reuses it)
        // or it may be swapped (Netflix)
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
  // § 14 — INITIALISATION
  // =========================================================================

  /**
   * Main entry point. Runs once when the content script is injected.
   */
  async function init() {
    console.log(`[StreamShield] Content script initialized on platform: ${platform}`);

    // Load prefs and usage
    await loadPreferencesAndUsage();

    // Set up DOM observer for <video> elements
    startDOMObserver();

    // Set up SPA navigation listeners
    if (platform === 'youtube') {
      setupYouTubeNavigationListener();
    } else if (platform === 'netflix') {
      setupNetflixNavigationListener();
    }

    // Try to extract video ID immediately (page may already be on /watch)
    const videoId = extractVideoId(platform);
    if (videoId) {
      currentVideoId = videoId;
      console.log(`[StreamShield] Detected initial video ID: ${videoId}`);
      await fetchSkipMap();
    }
  }

  // =========================================================================
  // § 15 — CLEANUP ON EXTENSION CONTEXT INVALIDATION
  // =========================================================================

  /**
   * Tear down all StreamShield state. Called when the extension is
   * reloaded/updated (context invalidated) or the page unloads.
   */
  function cleanup() {
    stopSkipEngine();
    dismissToast();
    dismissPromptOverlay();
    dismissLimitOverlay();
    removeTimelineMarkers();

    if (activeVideo) {
      detachVideoListeners();
      activeVideo = null;
    }

    if (domObserver) {
      domObserver.disconnect();
      domObserver = null;
    }

    clearNetflixNavigationListener();

    // Restore muted state if we had temp-muted
    if (isTempMuted && activeVideo) {
      activeVideo.muted = originalMuteState;
      isTempMuted = false;
    }

    console.log('[StreamShield] Cleanup complete');
  }

  // Detect extension context invalidation (extension reload/update)
  // and clean up orphaned listeners / rAF loops.
  const contextCheckInterval = setInterval(() => {
    if (!chrome.runtime?.id) {
      clearInterval(contextCheckInterval);
      cleanup();
      console.warn('[StreamShield] Extension context invalidated — cleaned up');
    }
  }, 5000);

  // Also clean up on page unload
  window.addEventListener('pagehide', cleanup);

  // Kick it off
  init();
})();
