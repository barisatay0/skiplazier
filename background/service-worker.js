/**
 * StreamShield — Background Service Worker (MV3)
 *
 * Handles all extension messaging, skip-map lookups, usage tracking,
 * and lifecycle events. Follows MV3 service-worker best practices:
 *   • All event listeners registered synchronously at the top level
 *   • No persistent global state — chrome.storage for anything durable
 *   • fetch() to load bundled JSON (SW has no DOM)
 *   • IIFE + return true pattern for async message handlers
 */

import { MSG, STORAGE_KEYS, LIMITS, PLATFORMS, CATEGORY_IDS } from '../shared/constants.js';
import {
  getPreferences,
  setPreferences,
  getUsage,
  incrementUsage,
  isPremium,
  checkSkipLimit,
  trackEpisode,
  getTimeSaved,
  recordTimeSaved,
  getCustomSkipMaps,
  saveCustomSegment,
  deleteCustomSegment,
  DEFAULT_PREFS,
  browserAPI,
} from '../shared/storage-utils.js';

// ─────────────────────────────────────────────────────────────────────────────
// Skip-Map Cache (in-memory, re-populated on each SW wake-up)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * In-memory cache of the skip-maps data.
 * This is acceptable for static bundled data — the SW will re-fetch
 * it from disk when it restarts after being terminated.
 * @type {Record<string, object> | null}
 */
let skipMapsCache = null;

/**
 * Load skip-maps.json from the extension bundle into the in-memory cache.
 * Uses chrome.runtime.getURL to resolve the path relative to the extension root.
 * Idempotent — subsequent calls return the already-loaded data.
 *
 * @returns {Promise<Record<string, object>>} The parsed skip-maps keyed by "platform:videoId"
 * @throws {Error} If the fetch or parse fails
 */
async function loadSkipMaps() {
  if (skipMapsCache) {
    return skipMapsCache;
  }

  const url = chrome.runtime.getURL('data/skip-maps.json');

  try {
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`Failed to fetch skip-maps.json: ${response.status} ${response.statusText}`);
    }

    skipMapsCache = await response.json();
    console.log(`[StreamShield] Loaded ${Object.keys(skipMapsCache).length} skip-map entries`);
    return skipMapsCache;
  } catch (error) {
    console.error('[StreamShield] Error loading skip-maps:', error);
    // Reset cache so the next caller can retry
    skipMapsCache = null;
    throw error;
  }
}

/**
 * Deduplicate and merge overlapping segments with identical category.
 * @param {Array<Object>} segments - Sorted by startTime
 * @returns {Array<Object>}
 */
function deduplicateSegments(segments) {
  if (!segments || segments.length <= 1) return segments || [];

  const deduplicated = [];

  for (const seg of segments) {
    if (deduplicated.length === 0) {
      deduplicated.push({ ...seg });
      continue;
    }

    const prev = deduplicated[deduplicated.length - 1];

    if (prev.category === seg.category && seg.startTime <= prev.endTime) {
      prev.endTime = Math.max(prev.endTime, seg.endTime);
      if (seg.label && seg.label !== prev.label) {
        prev.label = prev.label ? `${prev.label} / ${seg.label}` : seg.label;
      }
    } else {
      deduplicated.push({ ...seg });
    }
  }

  return deduplicated;
}

// ─────────────────────────────────────────────────────────────────────────────
// Message Handlers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Look up a skip map for a given platform + videoId and optionally enforce
 * episode limits for series content. Merges static bundled maps with custom user maps.
 *
 * @param {string} platform — e.g. "youtube", "netflix"
 * @param {string} videoId  — platform-specific video identifier
 * @returns {Promise<{skipMap: object|null, episodeLimitReached: boolean}>}
 */
async function handleGetSkipMap(platform, videoId) {
  const maps = await loadSkipMaps();
  const customMaps = await getCustomSkipMaps();

  const key = `${platform}:${videoId}`;
  const staticEntry = maps[key] ?? null;
  const customEntry = customMaps[key] ?? null;

  // Combine static and custom segments
  let combinedEntry = null;

  if (staticEntry || customEntry) {
    const base = staticEntry || customEntry;
    const staticSegs = staticEntry?.segments || [];
    const customSegs = customEntry?.segments || [];

    const mergedSegments = [...staticSegs, ...customSegs].sort(
      (a, b) => a.startTime - b.startTime
    );

    // Deduplicate overlapping segments with identical category
    const deduplicated = deduplicateSegments(mergedSegments);

    combinedEntry = {
      ...base,
      segments: deduplicated,
    };
  }

  let episodeLimitReached = false;

  // If this is a series episode, track it and check the episode limit
  if (combinedEntry?.seriesId && combinedEntry?.episode != null) {
    const episodeResult = await trackEpisode(combinedEntry.seriesId, combinedEntry.episode);
    episodeLimitReached = episodeResult.episodeLimitReached;

    if (episodeLimitReached) {
      console.log(
        `[StreamShield] Episode limit reached for series "${combinedEntry.seriesId}" ` +
        `(${episodeResult.watchedCount} watched)`
      );
    }
  }

  return { skipMap: combinedEntry, episodeLimitReached };
}

/**
 * Check current usage stats against the free-tier limit.
 *
 * @returns {Promise<{limitReached: boolean, skipCount: number, maxSkips: number, isPremium: boolean}>}
 */
async function handleCheckUsage() {
  const [limit, premium] = await Promise.all([
    checkSkipLimit(),
    isPremium(),
  ]);

  return {
    limitReached: limit.limitReached,
    skipCount: limit.skipCount,
    maxSkips: limit.maxSkips,
    isPremium: premium,
  };
}

/**
 * Increment the skip counter, record time saved, and report back limit status.
 *
 * @param {number} [duration] — Seconds saved during skip
 * @param {string} [category] — Category skipped
 * @returns {Promise<{usage: {skipCount: number, monthKey: string}, limitReached: boolean}>}
 */
async function handleIncrementUsage(duration = 0, category = '') {
  const usage = await incrementUsage();
  if (duration > 0) {
    await recordTimeSaved(duration, category);
  }

  const premium = await isPremium();
  const limitReached = !premium && usage.skipCount >= LIMITS.FREE_SKIPS_PER_MONTH;

  if (limitReached) {
    console.log(
      `[StreamShield] Free-tier skip limit reached (${usage.skipCount}/${LIMITS.FREE_SKIPS_PER_MONTH})`
    );
  }

  return { usage, limitReached };
}

// ─────────────────────────────────────────────────────────────────────────────
// Badge Management
// ─────────────────────────────────────────────────────────────────────────────

/** StreamShield accent colour used for the action badge */
const BADGE_COLOR = '#8B8FE8';

/**
 * Update the extension badge to reflect the number of remaining skips
 * for the current tab, or clear it if no skips are available.
 *
 * @param {number} [tabId] — specific tab to update (omit for global)
 */
async function updateBadge(tabId) {
  try {
    const premium = await isPremium();

    if (premium) {
      // Premium users → show a "∞" indicator
      await chrome.action.setBadgeText({ text: '∞', ...(tabId && { tabId }) });
    } else {
      const { skipCount, maxSkips } = (await checkSkipLimit());
      const remaining = Math.max(0, maxSkips - skipCount);
      await chrome.action.setBadgeText({
        text: remaining > 0 ? String(remaining) : '0',
        ...(tabId && { tabId }),
      });
    }

    await chrome.action.setBadgeBackgroundColor({ color: BADGE_COLOR });
  } catch (error) {
    console.error('[StreamShield] Error updating badge:', error);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Event Listeners (registered synchronously at the top level — MV3 requirement)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * onInstalled — runs once on fresh install and on every update.
 * Sets default preferences for new users and logs lifecycle events.
 */
chrome.runtime.onInstalled.addListener((details) => {
  (async () => {
    try {
      if (details.reason === 'install') {
        console.log('[StreamShield] Fresh install — setting default preferences');
        await setPreferences(DEFAULT_PREFS);

        // Initialise the badge on install
        await updateBadge();
      }

      if (details.reason === 'update') {
        console.log(
          `[StreamShield] Updated from v${details.previousVersion ?? 'unknown'} → v${chrome.runtime.getManifest().version}`
        );
      }

      // Pre-warm the skip-map cache so the first lookup is fast
      await loadSkipMaps();
    } catch (error) {
      console.error('[StreamShield] onInstalled error:', error);
    }
  })();
});

/**
 * onStartup — fires when the browser profile starts (cold boot, not just SW wake).
 * Good place to refresh badge state.
 */
chrome.runtime.onStartup.addListener(() => {
  (async () => {
    try {
      await updateBadge();
      await loadSkipMaps();
    } catch (error) {
      console.error('[StreamShield] onStartup error:', error);
    }
  })();
});

/**
 * onMessage — central message router.
 *
 * Uses the IIFE + `return true` pattern to keep the message channel open
 * while the async handler executes (required by MV3 service workers).
 */
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // Validate incoming message structure
  if (!message?.type) {
    sendResponse({ error: 'Invalid message: missing "type" field' });
    return false; // synchronous response, no need to keep channel open
  }

  (async () => {
    try {
      switch (message.type) {
        // ── Skip-map lookup ──────────────────────────────────────────────
        case MSG.GET_SKIP_MAP: {
          const { platform, videoId } = message;

          if (!platform || !videoId) {
            sendResponse({ error: 'GET_SKIP_MAP requires "platform" and "videoId"' });
            return;
          }

          const result = await handleGetSkipMap(platform, videoId);
          sendResponse(result);
          break;
        }

        // ── Usage check ──────────────────────────────────────────────────
        case MSG.CHECK_USAGE: {
          const result = await handleCheckUsage();
          sendResponse(result);
          break;
        }

        // ── Increment skip counter ───────────────────────────────────────
        case MSG.INCREMENT_USAGE: {
          const { duration, category } = message;
          const result = await handleIncrementUsage(duration, category);

          // Refresh badge after usage changes
          await updateBadge(sender.tab?.id);

          // If limit reached, notify the content script proactively
          if (result.limitReached && sender.tab?.id) {
            try {
              await chrome.tabs.sendMessage(sender.tab.id, {
                type: MSG.LIMIT_REACHED,
                skipCount: result.usage.skipCount,
                maxSkips: LIMITS.FREE_SKIPS_PER_MONTH,
              });
            } catch {
              // Content script may have already unloaded — safe to ignore
            }
          }

          sendResponse(result);
          break;
        }

        // ── Content script ready notification ────────────────────────────
        case MSG.CONTENT_READY: {
          console.log(
            `[StreamShield] Content script ready on tab ${sender.tab?.id} — ${sender.tab?.url}`
          );
          // Refresh badge for this tab
          await updateBadge(sender.tab?.id);
          sendResponse({ ack: true });
          break;
        }

        // ── Open Premium Page CTA ────────────────────────────────────────
        case MSG.OPEN_PREMIUM: {
          await chrome.tabs.create({
            url: 'https://streamshield.app/upgrade?ref=overlay_cta',
          });
          sendResponse({ success: true });
          break;
        }

        // ── Save Custom Skip Segment ─────────────────────────────────────
        case MSG.SAVE_CUSTOM_SEGMENT: {
          const { platform, videoId, segment } = message;
          if (!platform || !videoId || !segment) {
            sendResponse({ error: 'SAVE_CUSTOM_SEGMENT requires platform, videoId, and segment' });
            return;
          }

          // Validation (Task 13)
          if (
            typeof segment.startTime !== 'number' ||
            isNaN(segment.startTime) ||
            segment.startTime < 0
          ) {
            sendResponse({ error: 'Validation failed: startTime must be a number >= 0' });
            return;
          }
          if (
            typeof segment.endTime !== 'number' ||
            isNaN(segment.endTime) ||
            segment.endTime <= segment.startTime
          ) {
            sendResponse({ error: 'Validation failed: endTime must be greater than startTime' });
            return;
          }
          if (!segment.category || !CATEGORY_IDS.includes(segment.category)) {
            sendResponse({ error: `Validation failed: category must be one of [${CATEGORY_IDS.join(', ')}]` });
            return;
          }

          const updatedMap = await saveCustomSegment(platform, videoId, segment);
          sendResponse({ success: true, skipMap: updatedMap });
          break;
        }

        // ── Delete Custom Skip Segment ───────────────────────────────────
        case MSG.DELETE_CUSTOM_SEGMENT: {
          const { platform, videoId, segmentIndex } = message;
          if (!platform || !videoId || typeof segmentIndex !== 'number') {
            sendResponse({ error: 'DELETE_CUSTOM_SEGMENT requires platform, videoId, and segmentIndex' });
            return;
          }
          const updatedMap = await deleteCustomSegment(platform, videoId, segmentIndex);
          sendResponse({ success: true, skipMap: updatedMap });
          break;
        }

        // ── Get Time Saved Stats ─────────────────────────────────────────
        case MSG.GET_TIME_SAVED: {
          const stats = await getTimeSaved();
          sendResponse(stats);
          break;
        }

        // ── Unknown message type ─────────────────────────────────────────
        default:
          console.warn(`[StreamShield] Unknown message type: "${message.type}"`);
          sendResponse({ error: `Unknown message type: "${message.type}"` });
      }
    } catch (error) {
      console.error(`[StreamShield] Error handling "${message.type}":`, error);
      sendResponse({ error: error.message || 'Internal service worker error' });
    }
  })();

  // MUST return true to signal that sendResponse will be called asynchronously
  return true;
});

/**
 * Tab activation listener — update badge when the user switches tabs so it
 * always reflects the current state.
 */
chrome.tabs.onActivated.addListener((activeInfo) => {
  updateBadge(activeInfo.tabId).catch((err) =>
    console.error('[StreamShield] Badge update on tab switch failed:', err)
  );
});

/**
 * Storage change listener — react to preference or premium-status changes
 * from the popup and refresh the badge accordingly.
 */
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== 'local') return;

  // If premium status or usage data changed, refresh the badge
  if (changes[STORAGE_KEYS.PREMIUM] || changes[STORAGE_KEYS.USAGE]) {
    updateBadge().catch((err) =>
      console.error('[StreamShield] Badge update on storage change failed:', err)
    );
  }

  // If preferences changed, notify all supported tabs
  if (changes[STORAGE_KEYS.PREFERENCES]) {
    (async () => {
      try {
        const tabs = await chrome.tabs.query({
          url: [
            `*://*.${PLATFORMS.NETFLIX}/*`,
            `*://*.${PLATFORMS.YOUTUBE}/*`,
          ],
        });

        const newPrefs = changes[STORAGE_KEYS.PREFERENCES].newValue;

        for (const tab of tabs) {
          try {
            await chrome.tabs.sendMessage(tab.id, {
              type: MSG.PREFS_UPDATED,
              preferences: newPrefs,
            });
          } catch {
            // Tab may not have the content script loaded — safe to ignore
          }
        }

        console.log(`[StreamShield] Broadcast PREFS_UPDATED to ${tabs.length} tab(s)`);
      } catch (error) {
        console.error('[StreamShield] Error broadcasting preference update:', error);
      }
    })();
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// Startup log
// ─────────────────────────────────────────────────────────────────────────────
console.log('[StreamShield] Service worker initialised');
