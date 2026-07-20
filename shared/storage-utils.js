/**
 * StreamShield — Storage Utilities
 * Typed wrappers around storage API (browser / chrome) for preferences, usage tracking, and custom skip maps.
 */

import { STORAGE_KEYS as KEYS, LIMITS, DEFAULT_PREFS, DEFAULT_AI_SETTINGS } from './constants.js';

/**
 * Cross-browser API safeguard initializer.
 *
 * Vivaldi and Brave expose a `globalThis.browser` object, but it is
 * NOT a complete, Promise-based WebExtension polyfill like Firefox's.
 * We must prefer `chrome` whenever it has `chrome.runtime` (all
 * Chromium-based browsers including Vivaldi/Brave), and only fall
 * back to `browser` for true Gecko/Firefox environments.
 */
const browserAPI = (() => {
  if (typeof chrome !== 'undefined' && chrome.runtime) return chrome;
  if (typeof globalThis.browser !== 'undefined') return globalThis.browser;
  return null;
})();

/**
 * Get the current month key in "YYYY-MM" format.
 * @returns {string}
 */
function getCurrentMonthKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * Get user preferences from storage.
 * @returns {Promise<{enabled: boolean, filler: boolean, gore: boolean, horror: boolean, nsfw: boolean, skipMode: string, muteJumpscares: boolean, theme: string}>}
 */
export async function getPreferences() {
  try {
    if (!browserAPI?.storage?.local) return { ...DEFAULT_PREFS };
    const result = await browserAPI.storage.local.get(KEYS.PREFERENCES);
    return { ...DEFAULT_PREFS, ...(result[KEYS.PREFERENCES] || {}) };
  } catch (error) {
    console.error('[StreamShield] Error reading preferences from storage:', error);
    return { ...DEFAULT_PREFS };
  }
}

/**
 * Save user preferences to storage.
 * @param {Object} prefs — Partial preferences to merge
 * @returns {Promise<Object>} Merged preferences
 */
export async function setPreferences(prefs) {
  try {
    const current = await getPreferences();
    const merged = { ...current, ...prefs };
    if (browserAPI?.storage?.local) {
      await browserAPI.storage.local.set({ [KEYS.PREFERENCES]: merged });
    }
    return merged;
  } catch (error) {
    console.error('[StreamShield] Error writing preferences to storage:', error);
    return { ...DEFAULT_PREFS, ...prefs };
  }
}

/**
 * Get usage data, auto-resetting if the month has changed.
 * @returns {Promise<{skipCount: number, monthKey: string}>}
 */
export async function getUsage() {
  const defaultUsage = { skipCount: 0, monthKey: getCurrentMonthKey() };
  try {
    if (!browserAPI?.storage?.local) return defaultUsage;
    const result = await browserAPI.storage.local.get(KEYS.USAGE);
    const usage = result[KEYS.USAGE] || defaultUsage;

    // Auto-reset on new month
    if (usage.monthKey !== getCurrentMonthKey()) {
      const reset = { skipCount: 0, monthKey: getCurrentMonthKey() };
      await browserAPI.storage.local.set({ [KEYS.USAGE]: reset });
      return reset;
    }
    return usage;
  } catch (error) {
    console.error('[StreamShield] Error fetching usage from storage:', error);
    return defaultUsage;
  }
}

/**
 * Increment the skip counter. Returns the updated usage.
 * @returns {Promise<{skipCount: number, monthKey: string}>}
 */
export async function incrementUsage() {
  try {
    const usage = await getUsage();
    usage.skipCount += 1;
    if (browserAPI?.storage?.local) {
      await browserAPI.storage.local.set({ [KEYS.USAGE]: usage });
    }
    return usage;
  } catch (error) {
    console.error('[StreamShield] Error updating skip usage counter:', error);
    return { skipCount: 1, monthKey: getCurrentMonthKey() };
  }
}

/**
 * Get time saved analytics.
 * @returns {Promise<{totalSeconds: number, byCategory: Record<string, number>}>}
 */
export async function getTimeSaved() {
  try {
    if (!browserAPI?.storage?.local) return { totalSeconds: 0, byCategory: {} };
    const result = await browserAPI.storage.local.get(KEYS.TIME_SAVED);
    return result[KEYS.TIME_SAVED] || { totalSeconds: 0, byCategory: {} };
  } catch (error) {
    console.error('[StreamShield] Error getting time saved analytics:', error);
    return { totalSeconds: 0, byCategory: {} };
  }
}

/**
 * Record seconds saved for a skip segment.
 * @param {number} seconds
 * @param {string} category
 * @returns {Promise<{totalSeconds: number, byCategory: Record<string, number>}>}
 */
export async function recordTimeSaved(seconds, category) {
  if (!seconds || seconds <= 0) return await getTimeSaved();

  try {
    const stats = await getTimeSaved();
    stats.totalSeconds = (stats.totalSeconds || 0) + seconds;
    if (category) {
      stats.byCategory[category] = (stats.byCategory[category] || 0) + seconds;
    }
    if (browserAPI?.storage?.local) {
      await browserAPI.storage.local.set({ [KEYS.TIME_SAVED]: stats });
    }
    return stats;
  } catch (error) {
    console.error('[StreamShield] Error recording time saved analytics:', error);
    return { totalSeconds: seconds, byCategory: { [category]: seconds } };
  }
}

/**
 * Get all user-defined custom skip maps.
 * @returns {Promise<Record<string, {platform: string, videoId: string, title?: string, segments: Array<Object>}>>}
 */
export async function getCustomSkipMaps() {
  try {
    if (!browserAPI?.storage?.local) return {};
    const result = await browserAPI.storage.local.get(KEYS.CUSTOM_MAPS);
    return result[KEYS.CUSTOM_MAPS] || {};
  } catch (error) {
    console.error('[StreamShield] Error fetching custom skip maps:', error);
    return {};
  }
}

/**
 * Save a custom segment to storage for a specific platform & videoId.
 * @param {string} platform
 * @param {string} videoId
 * @param {Object} segment
 * @returns {Promise<Object>} Updated custom skip map entry
 */
export async function saveCustomSegment(platform, videoId, segment) {
  try {
    const maps = await getCustomSkipMaps();
    const key = `${platform}:${videoId}`;

    if (!maps[key]) {
      maps[key] = {
        platform,
        videoId,
        title: `Custom map for ${videoId}`,
        segments: [],
      };
    }

    maps[key].segments.push(segment);
    // Re-sort segments by startTime
    maps[key].segments.sort((a, b) => a.startTime - b.startTime);

    if (browserAPI?.storage?.local) {
      await browserAPI.storage.local.set({ [KEYS.CUSTOM_MAPS]: maps });
    }
    return maps[key];
  } catch (error) {
    console.error('[StreamShield] Error saving custom segment:', error);
    throw error;
  }
}

/**
 * Delete a custom segment by index for a platform & videoId.
 * @param {string} platform
 * @param {string} videoId
 * @param {number} segmentIndex
 * @returns {Promise<Object>} Updated custom skip map entry
 */
export async function deleteCustomSegment(platform, videoId, segmentIndex) {
  try {
    const maps = await getCustomSkipMaps();
    const key = `${platform}:${videoId}`;

    if (maps[key] && Array.isArray(maps[key].segments)) {
      maps[key].segments.splice(segmentIndex, 1);
      if (maps[key].segments.length === 0) {
        delete maps[key];
      }
      if (browserAPI?.storage?.local) {
        await browserAPI.storage.local.set({ [KEYS.CUSTOM_MAPS]: maps });
      }
    }
    return maps[key] || { platform, videoId, segments: [] };
  } catch (error) {
    console.error('[StreamShield] Error deleting custom segment:', error);
    throw error;
  }
}

/**
 * Check if the user is a premium subscriber.
 * @returns {Promise<boolean>}
 */
export async function isPremium() {
  try {
    if (!browserAPI?.storage?.local) return false;
    const result = await browserAPI.storage.local.get(KEYS.PREMIUM);
    return result[KEYS.PREMIUM] === true;
  } catch (error) {
    console.error('[StreamShield] Error checking premium status:', error);
    return false;
  }
}

/**
 * Check if the free-tier skip limit has been reached.
 * @returns {Promise<{limitReached: boolean, skipCount: number, maxSkips: number}>}
 */
export async function checkSkipLimit() {
  try {
    if (await isPremium()) {
      return { limitReached: false, skipCount: 0, maxSkips: Infinity };
    }
    const usage = await getUsage();
    return {
      limitReached: usage.skipCount >= LIMITS.FREE_SKIPS_PER_MONTH,
      skipCount: usage.skipCount,
      maxSkips: LIMITS.FREE_SKIPS_PER_MONTH,
    };
  } catch (error) {
    console.error('[StreamShield] Error checking skip limit:', error);
    return { limitReached: false, skipCount: 0, maxSkips: LIMITS.FREE_SKIPS_PER_MONTH };
  }
}

/**
 * Track episode usage for a series. Returns whether the limit is reached.
 * @param {string} seriesId
 * @param {number} episodeNumber
 * @returns {Promise<{episodeLimitReached: boolean, watchedCount: number}>}
 */
export async function trackEpisode(seriesId, episodeNumber) {
  try {
    if (await isPremium()) {
      return { episodeLimitReached: false, watchedCount: 0 };
    }

    if (!browserAPI?.storage?.local) {
      return { episodeLimitReached: false, watchedCount: 0 };
    }

    const result = await browserAPI.storage.local.get(KEYS.EPISODES_WATCHED);
    const episodes = result[KEYS.EPISODES_WATCHED] || {};

    if (!episodes[seriesId]) {
      episodes[seriesId] = [];
    }
    if (!episodes[seriesId].includes(episodeNumber)) {
      episodes[seriesId].push(episodeNumber);
    }
    await browserAPI.storage.local.set({ [KEYS.EPISODES_WATCHED]: episodes });

    return {
      episodeLimitReached: episodes[seriesId].length >= LIMITS.FREE_EPISODES_PER_SERIES,
      watchedCount: episodes[seriesId].length,
    };
  } catch (error) {
    console.error('[StreamShield] Error tracking episode count:', error);
    return { episodeLimitReached: false, watchedCount: 0 };
  }
}

/**
 * Get AI settings from storage.
 * @returns {Promise<{enabled: boolean, apiKey: string, provider: string, model: string, autoAnalyze: boolean}>}
 */
export async function getAISettings() {
  try {
    if (!browserAPI?.storage?.local) return { ...DEFAULT_AI_SETTINGS };
    const result = await browserAPI.storage.local.get(KEYS.AI_SETTINGS);
    return { ...DEFAULT_AI_SETTINGS, ...(result[KEYS.AI_SETTINGS] || {}) };
  } catch (error) {
    console.error('[StreamShield] Error reading AI settings from storage:', error);
    return { ...DEFAULT_AI_SETTINGS };
  }
}

/**
 * Save AI settings to storage.
 * @param {Object} aiSettings — Partial AI settings to merge
 * @returns {Promise<Object>} Merged AI settings
 */
export async function setAISettings(aiSettings) {
  try {
    const current = await getAISettings();
    const merged = { ...current, ...aiSettings };
    if (browserAPI?.storage?.local) {
      await browserAPI.storage.local.set({ [KEYS.AI_SETTINGS]: merged });
    }
    return merged;
  } catch (error) {
    console.error('[StreamShield] Error writing AI settings to storage:', error);
    return { ...DEFAULT_AI_SETTINGS, ...aiSettings };
  }
}

/**
 * Get all AI-generated skip maps from storage.
 * @returns {Promise<Record<string, {platform: string, videoId: string, title?: string, segments: Array<Object>}>>}
 */
export async function getAIMaps() {
  try {
    if (!browserAPI?.storage?.local) return {};
    const result = await browserAPI.storage.local.get(KEYS.AI_MAPS);
    return result[KEYS.AI_MAPS] || {};
  } catch (error) {
    console.error('[StreamShield] Error fetching AI maps:', error);
    return {};
  }
}

/**
 * Save an AI-generated skip map entry to storage.
 * @param {string} platform
 * @param {string} videoId
 * @param {Object} mapEntry
 * @returns {Promise<Object>} Saved map entry
 */
export async function saveAIMap(platform, videoId, mapEntry) {
  try {
    const maps = await getAIMaps();
    const key = `${platform}:${videoId}`;
    maps[key] = mapEntry;

    if (browserAPI?.storage?.local) {
      await browserAPI.storage.local.set({ [KEYS.AI_MAPS]: maps });
    }
    return mapEntry;
  } catch (error) {
    console.error('[StreamShield] Error saving AI map entry:', error);
    throw error;
  }
}

/**
 * Delete an AI-generated skip map by platform & videoId.
 * @param {string} platform
 * @param {string} videoId
 * @returns {Promise<boolean>}
 */
export async function deleteAIMap(platform, videoId) {
  try {
    const maps = await getAIMaps();
    const key = `${platform}:${videoId}`;
    if (maps[key]) {
      delete maps[key];
      if (browserAPI?.storage?.local) {
        await browserAPI.storage.local.set({ [KEYS.AI_MAPS]: maps });
      }
    }
    return true;
  } catch (error) {
    console.error('[StreamShield] Error deleting AI map:', error);
    throw error;
  }
}

/**
 * Delete an individual segment from an AI-generated skip map.
 * @param {string} platform
 * @param {string} videoId
 * @param {number} segmentIndex
 * @returns {Promise<Object>} Updated AI map entry
 */
export async function deleteAISegment(platform, videoId, segmentIndex) {
  try {
    const maps = await getAIMaps();
    const key = `${platform}:${videoId}`;

    if (maps[key] && Array.isArray(maps[key].segments)) {
      maps[key].segments.splice(segmentIndex, 1);
      if (maps[key].segments.length === 0) {
        delete maps[key];
      }
      if (browserAPI?.storage?.local) {
        await browserAPI.storage.local.set({ [KEYS.AI_MAPS]: maps });
      }
    }
    return maps[key] || { platform, videoId, segments: [] };
  } catch (error) {
    console.error('[StreamShield] Error deleting AI segment:', error);
    throw error;
  }
}

// Re-export constants & API handle
export { KEYS, LIMITS, DEFAULT_PREFS, DEFAULT_AI_SETTINGS, browserAPI };
