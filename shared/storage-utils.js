/**
 * SkipLazier — Storage Utilities
 * Typed wrappers around storage API (browser / chrome) for preferences, usage tracking,
 * custom skip maps, and collection import/export.
 */

import {
  STORAGE_KEYS as KEYS,
  LEGACY_STORAGE_KEYS,
  LIMITS,
  DEFAULT_PREFS,
  DEFAULT_AI_SETTINGS,
  PREMIUM_CONFIG,
} from './constants.js';
import { sanitizeSegments, segmentId, unionSegments } from './segments.js';
import { resolveModel } from './ai-providers.js';
import { normalizePrefs } from './preferences.js';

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
 * Serialize read-modify-write updates. Web Locks are shared by the popup and the
 * background, so two simultaneous updates can no longer overwrite each other.
 */
let lockQueue = Promise.resolve();
function withStorageLock(task) {
  if (globalThis.navigator?.locks) return navigator.locks.request('skiplazier-storage', task);
  const run = lockQueue.then(task);
  lockQueue = run.catch(() => {});
  return run;
}

// ─────────────────────────────────────────────────────────────────────────────
// Data Migration (streamshield_* → skiplazier_*)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Migrate data from legacy streamshield_* storage keys to skiplazier_*.
 * Only runs once — sets a migration flag after completion.
 * @returns {Promise<boolean>} true if migration was performed
 */
export async function migrateFromLegacyStorage() {
  return withStorageLock(async () => {
    try {
      if (!browserAPI?.storage?.local) return false;

      const result = await browserAPI.storage.local.get(KEYS.DATA_MIGRATED);
      if (result[KEYS.DATA_MIGRATED]) return false; // Already migrated

      const legacyKeys = Object.values(LEGACY_STORAGE_KEYS);
      const legacyData = await browserAPI.storage.local.get(legacyKeys);

      const hasLegacyData = legacyKeys.some((key) => legacyData[key] !== undefined);
      if (!hasLegacyData) {
        await browserAPI.storage.local.set({ [KEYS.DATA_MIGRATED]: true });
        return false;
      }

      // Map legacy keys to new keys
      const migration = {};
      const keyMapping = {
        [LEGACY_STORAGE_KEYS.PREFERENCES]: KEYS.PREFERENCES,
        [LEGACY_STORAGE_KEYS.USAGE]: KEYS.USAGE,
        [LEGACY_STORAGE_KEYS.PREMIUM]: KEYS.PREMIUM,
        [LEGACY_STORAGE_KEYS.EPISODES_WATCHED]: KEYS.EPISODES_WATCHED,
        [LEGACY_STORAGE_KEYS.TIME_SAVED]: KEYS.TIME_SAVED,
        [LEGACY_STORAGE_KEYS.CUSTOM_MAPS]: KEYS.CUSTOM_MAPS,
        [LEGACY_STORAGE_KEYS.AI_SETTINGS]: KEYS.AI_SETTINGS,
        [LEGACY_STORAGE_KEYS.AI_MAPS]: KEYS.AI_MAPS,
      };

      for (const [oldKey, newKey] of Object.entries(keyMapping)) {
        if (legacyData[oldKey] !== undefined) {
          migration[newKey] = legacyData[oldKey];
        }
      }

      migration[KEYS.DATA_MIGRATED] = true;

      await browserAPI.storage.local.set(migration);

      // Clean up legacy keys
      await browserAPI.storage.local.remove(legacyKeys);

      console.log('[SkipLazier] Successfully migrated data from legacy storage keys');
      return true;
    } catch (error) {
      console.error('[SkipLazier] Error during data migration:', error);
      return false;
    }
  });
}

/**
 * Versions up to 2.0 stored SponsorBlock results among the AI maps, where they never
 * expired and were labelled "AI". Drop them: they are fetched again on demand.
 */
export async function removeLegacySponsorBlockMaps() {
  return withStorageLock(async () => {
    const maps = await getAIMaps();
    const kept = Object.entries(maps).filter(([, entry]) => entry.source !== 'sponsorblock');
    if (kept.length < Object.keys(maps).length) {
      await browserAPI?.storage?.local.set({ [KEYS.AI_MAPS]: Object.fromEntries(kept) });
    }
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Preferences
// ─────────────────────────────────────────────────────────────────────────────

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
 * @returns {Promise<Object>}
 */
export async function getPreferences() {
  try {
    if (!browserAPI?.storage?.local) return { ...DEFAULT_PREFS };
    const result = await browserAPI.storage.local.get(KEYS.PREFERENCES);
    return normalizePrefs(result[KEYS.PREFERENCES]);
  } catch (error) {
    console.error('[SkipLazier] Error reading preferences from storage:', error);
    return { ...DEFAULT_PREFS };
  }
}

/**
 * Save user preferences to storage.
 * @param {Object} prefs — Partial preferences to merge
 * @returns {Promise<Object>} Merged preferences
 */
export async function setPreferences(prefs) {
  return withStorageLock(async () => {
    try {
      const current = await getPreferences();
      const merged = { ...current, ...prefs };
      if (browserAPI?.storage?.local) {
        await browserAPI.storage.local.set({ [KEYS.PREFERENCES]: merged });
      }
      return merged;
    } catch (error) {
      console.error('[SkipLazier] Error writing preferences to storage:', error);
      return { ...DEFAULT_PREFS, ...prefs };
    }
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Usage Tracking
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Get usage data, auto-resetting if the month has changed.
 * @returns {Promise<{skipCount: number, aiScanCount: number, monthKey: string}>}
 */
export async function getUsage() {
  const defaultUsage = { skipCount: 0, aiScanCount: 0, monthKey: getCurrentMonthKey() };
  try {
    if (!browserAPI?.storage?.local) return defaultUsage;
    const result = await browserAPI.storage.local.get(KEYS.USAGE);
    const usage = result[KEYS.USAGE] || defaultUsage;

    // Auto-reset on new month
    if (usage.monthKey !== getCurrentMonthKey()) {
      const reset = { skipCount: 0, aiScanCount: 0, monthKey: getCurrentMonthKey() };
      await browserAPI.storage.local.set({ [KEYS.USAGE]: reset });
      return reset;
    }
    return { ...defaultUsage, ...usage };
  } catch (error) {
    console.error('[SkipLazier] Error fetching usage from storage:', error);
    return defaultUsage;
  }
}

/**
 * Increment the skip counter. Returns the updated usage.
 * @param {number} [delta=1] - Pass -1 when a skip is undone
 * @returns {Promise<{skipCount: number, aiScanCount: number, monthKey: string}>}
 */
export async function incrementUsage(delta = 1) {
  return withStorageLock(async () => {
    try {
      const usage = await getUsage();
      usage.skipCount = Math.max(0, usage.skipCount + delta);
      if (browserAPI?.storage?.local) {
        await browserAPI.storage.local.set({ [KEYS.USAGE]: usage });
      }
      return usage;
    } catch (error) {
      console.error('[SkipLazier] Error updating skip usage counter:', error);
      return { skipCount: 1, aiScanCount: 0, monthKey: getCurrentMonthKey() };
    }
  });
}

/**
 * Increment the AI scan counter. Returns the updated usage.
 * @returns {Promise<Object>}
 */
export async function incrementAIScanUsage() {
  return withStorageLock(async () => {
    try {
      const usage = await getUsage();
      usage.aiScanCount = (usage.aiScanCount || 0) + 1;
      if (browserAPI?.storage?.local) {
        await browserAPI.storage.local.set({ [KEYS.USAGE]: usage });
      }
      return usage;
    } catch (error) {
      console.error('[SkipLazier] Error updating AI scan counter:', error);
      return { skipCount: 0, aiScanCount: 1, monthKey: getCurrentMonthKey() };
    }
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Time Saved Analytics
// ─────────────────────────────────────────────────────────────────────────────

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
    console.error('[SkipLazier] Error getting time saved analytics:', error);
    return { totalSeconds: 0, byCategory: {} };
  }
}

/**
 * Record seconds saved for a skip segment.
 * @param {number} seconds - Negative to take back an undone skip
 * @param {string} category
 * @returns {Promise<{totalSeconds: number, byCategory: Record<string, number>}>}
 */
export async function recordTimeSaved(seconds, category) {
  return withStorageLock(async () => {
    if (!seconds) return await getTimeSaved();

    try {
      const stats = await getTimeSaved();
      stats.totalSeconds = Math.max(0, (stats.totalSeconds || 0) + seconds);
      if (category) {
        stats.byCategory[category] = Math.max(0, (stats.byCategory[category] || 0) + seconds);
      }
      if (browserAPI?.storage?.local) {
        await browserAPI.storage.local.set({ [KEYS.TIME_SAVED]: stats });
      }
      return stats;
    } catch (error) {
      console.error('[SkipLazier] Error recording time saved analytics:', error);
      return { totalSeconds: seconds, byCategory: { [category]: seconds } };
    }
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Custom Skip Maps
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Get all user-defined custom skip maps.
 * @returns {Promise<Record<string, Object>>}
 */
export async function getCustomSkipMaps() {
  try {
    if (!browserAPI?.storage?.local) return {};
    const result = await browserAPI.storage.local.get(KEYS.CUSTOM_MAPS);
    return result[KEYS.CUSTOM_MAPS] || {};
  } catch (error) {
    console.error('[SkipLazier] Error fetching custom skip maps:', error);
    return {};
  }
}

/**
 * Save a custom segment to storage for a specific platform & videoId.
 * @param {string} platform
 * @param {string} videoId
 * @param {Object} segment
 * @param {string} [title] - Video title shown in the saved maps list
 * @returns {Promise<Object>} Updated custom skip map entry
 */
export async function saveCustomSegment(platform, videoId, segment, title = '') {
  return withStorageLock(async () => {
    try {
      const maps = await getCustomSkipMaps();
      const key = `${platform}:${videoId}`;

      if (!maps[key]) {
        maps[key] = {
          platform,
          videoId,
          title: title || `Custom map for ${videoId}`,
          segments: [],
        };
      }

      maps[key].segments.push(segment);
      // Sort segments by startTime
      maps[key].segments.sort((a, b) => a.startTime - b.startTime);

      if (browserAPI?.storage?.local) {
        await browserAPI.storage.local.set({ [KEYS.CUSTOM_MAPS]: maps });
      }
      return maps[key];
    } catch (error) {
      console.error('[SkipLazier] Error saving custom segment:', error);
      throw error;
    }
  });
}

/**
 * Delete a custom segment by index for a platform & videoId.
 * @param {string} platform
 * @param {string} videoId
 * @param {number} segmentIndex
 * @returns {Promise<Object>} Updated custom skip map entry
 */
export async function deleteCustomSegment(platform, videoId, segmentIndex) {
  return withStorageLock(async () => {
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
      console.error('[SkipLazier] Error deleting custom segment:', error);
      throw error;
    }
  });
}

/**
 * Delete every custom segment of a video.
 * @param {string} key - The platform:videoId key
 */
export async function deleteCustomMap(key) {
  return withStorageLock(async () => {
    const maps = await getCustomSkipMaps();
    delete maps[key];
    await browserAPI?.storage?.local.set({ [KEYS.CUSTOM_MAPS]: maps });
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Community segments (SponsorBlock)
// ─────────────────────────────────────────────────────────────────────────────

const SPONSORBLOCK_TTL_MS = 24 * 60 * 60 * 1000;
const SPONSORBLOCK_MAX_ENTRIES = 300;

/** @returns {Promise<Array<Object>|null>} Cached segments, or null when missing or stale */
export async function getCachedSponsorBlock(videoId) {
  const result = (await browserAPI?.storage?.local.get(KEYS.SPONSORBLOCK_CACHE)) || {};
  const entry = result[KEYS.SPONSORBLOCK_CACHE]?.[videoId];
  return entry && Date.now() - entry.fetchedAt < SPONSORBLOCK_TTL_MS ? entry.segments : null;
}

/** Cache a SponsorBlock answer (an empty one too), dropping the oldest entries. */
export async function cacheSponsorBlock(videoId, segments) {
  return withStorageLock(async () => {
    const result = (await browserAPI?.storage?.local.get(KEYS.SPONSORBLOCK_CACHE)) || {};
    const cache = { ...result[KEYS.SPONSORBLOCK_CACHE], [videoId]: { fetchedAt: Date.now(), segments } };
    const newest = Object.entries(cache)
      .sort((a, b) => b[1].fetchedAt - a[1].fetchedAt)
      .slice(0, SPONSORBLOCK_MAX_ENTRIES);
    await browserAPI?.storage?.local.set({ [KEYS.SPONSORBLOCK_CACHE]: Object.fromEntries(newest) });
  });
}

/** IDs of community segments the user removed from a video. */
export async function getHiddenSegments(key) {
  const result = (await browserAPI?.storage?.local.get(KEYS.HIDDEN_SEGMENTS)) || {};
  return result[KEYS.HIDDEN_SEGMENTS]?.[key] || [];
}

/** Hide a community segment, so it stays gone when SponsorBlock is queried again. */
export async function hideSegment(key, seg) {
  return withStorageLock(async () => {
    const result = (await browserAPI?.storage?.local.get(KEYS.HIDDEN_SEGMENTS)) || {};
    const hidden = result[KEYS.HIDDEN_SEGMENTS] || {};
    hidden[key] = [...new Set([...(hidden[key] || []), segmentId(seg)])];
    await browserAPI?.storage?.local.set({ [KEYS.HIDDEN_SEGMENTS]: hidden });
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Premium & Limits
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Check if the user is a premium subscriber or in dev test mode.
 * @returns {Promise<boolean>}
 */
export async function isPremium() {
  try {
    if (!browserAPI?.storage?.local) return false;
    const result = await browserAPI.storage.local.get(KEYS.PREMIUM);
    return result[KEYS.PREMIUM] === true;
  } catch (error) {
    console.error('[SkipLazier] Error checking premium status:', error);
    return false;
  }
}

/**
 * Set premium status (useful for testing and dev mode).
 * @param {boolean} status
 * @returns {Promise<boolean>}
 */
export async function setPremium(status) {
  try {
    if (browserAPI?.storage?.local) {
      await browserAPI.storage.local.set({ [KEYS.PREMIUM]: status });
    }
    return status;
  } catch (error) {
    console.error('[SkipLazier] Error setting premium status:', error);
    return false;
  }
}

/**
 * Check if the free-tier AI scan limit has been reached.
 * There is only a limit while paid plans are enabled: until then every scan runs on the
 * user's own key or computer.
 * @returns {Promise<{aiLimitReached: boolean, aiScanCount: number, maxAIScans: number, unlimited: false|'free'|'premium'|'local'}>}
 */
export async function checkAILimit() {
  try {
    const premium = await isPremium();
    const aiSettings = await getAISettings();

    let unlimited = false;
    if (!PREMIUM_CONFIG.enabled) unlimited = 'free';
    else if (premium) unlimited = 'premium';
    else if (aiSettings.provider === 'local') unlimited = 'local';
    const usage = await getUsage();
    if (unlimited) {
      return { aiLimitReached: false, aiScanCount: usage.aiScanCount || 0, maxAIScans: Infinity, unlimited };
    }

    return {
      aiLimitReached: (usage.aiScanCount || 0) >= LIMITS.FREE_AI_SCANS_PER_MONTH,
      aiScanCount: usage.aiScanCount || 0,
      maxAIScans: LIMITS.FREE_AI_SCANS_PER_MONTH,
      unlimited: false,
    };
  } catch (error) {
    console.error('[SkipLazier] Error checking AI scan limit:', error);
    return { aiLimitReached: false, aiScanCount: 0, maxAIScans: LIMITS.FREE_AI_SCANS_PER_MONTH, unlimited: false };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// AI Settings & Maps
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Get AI settings from storage.
 * @returns {Promise<Object>}
 */
export async function getAISettings() {
  try {
    if (!browserAPI?.storage?.local) return { ...DEFAULT_AI_SETTINGS };
    const result = await browserAPI.storage.local.get(KEYS.AI_SETTINGS);
    const settings = { ...DEFAULT_AI_SETTINGS, ...(result[KEYS.AI_SETTINGS] || {}) };
    if (settings.provider !== 'local') settings.model = resolveModel(settings.provider, settings.model);
    if (settings.apiKey && !settings.apiKeys[settings.provider]) {
      settings.apiKeys = { ...settings.apiKeys, [settings.provider]: settings.apiKey };
    }
    return settings;
  } catch (error) {
    console.error('[SkipLazier] Error reading AI settings from storage:', error);
    return { ...DEFAULT_AI_SETTINGS };
  }
}

/**
 * Save AI settings to storage.
 * @param {Object} aiSettings — Partial AI settings to merge
 * @returns {Promise<Object>} Merged AI settings
 */
export async function setAISettings(aiSettings) {
  return withStorageLock(async () => {
    try {
      const current = await getAISettings();
      const merged = { ...current, ...aiSettings };
      if (browserAPI?.storage?.local) {
        await browserAPI.storage.local.set({ [KEYS.AI_SETTINGS]: merged });
      }
      return merged;
    } catch (error) {
      console.error('[SkipLazier] Error writing AI settings to storage:', error);
      return { ...DEFAULT_AI_SETTINGS, ...aiSettings };
    }
  });
}

/**
 * Get all AI-generated skip maps from storage.
 * @returns {Promise<Record<string, Object>>}
 */
export async function getAIMaps() {
  try {
    if (!browserAPI?.storage?.local) return {};
    const result = await browserAPI.storage.local.get(KEYS.AI_MAPS);
    return result[KEYS.AI_MAPS] || {};
  } catch (error) {
    console.error('[SkipLazier] Error fetching AI maps:', error);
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
  return withStorageLock(async () => {
    try {
      const maps = await getAIMaps();
      const key = `${platform}:${videoId}`;
      maps[key] = mapEntry;

      if (browserAPI?.storage?.local) {
        await browserAPI.storage.local.set({ [KEYS.AI_MAPS]: maps });
      }
      return mapEntry;
    } catch (error) {
      console.error('[SkipLazier] Error saving AI map entry:', error);
      throw error;
    }
  });
}

/**
 * Delete an AI-generated skip map by platform & videoId.
 * @param {string} platform
 * @param {string} videoId
 * @returns {Promise<boolean>}
 */
export async function deleteAIMap(platform, videoId) {
  return withStorageLock(async () => {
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
      console.error('[SkipLazier] Error deleting AI map:', error);
      throw error;
    }
  });
}

/**
 * Delete an individual segment from an AI-generated skip map.
 * @param {string} platform
 * @param {string} videoId
 * @param {number} segmentIndex
 * @returns {Promise<Object>} Updated AI map entry
 */
export async function deleteAISegment(platform, videoId, segmentIndex) {
  return withStorageLock(async () => {
    try {
      const maps = await getAIMaps();
      const key = `${platform}:${videoId}`;

      if (maps[key] && Array.isArray(maps[key].segments)) {
        // An emptied map is kept: it marks the video as already analyzed.
        maps[key].segments.splice(segmentIndex, 1);
        if (browserAPI?.storage?.local) {
          await browserAPI.storage.local.set({ [KEYS.AI_MAPS]: maps });
        }
      }
      return maps[key] || { platform, videoId, segments: [] };
    } catch (error) {
      console.error('[SkipLazier] Error deleting AI segment:', error);
      throw error;
    }
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Collection: Import / Export
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Get collection metadata.
 * @returns {Promise<Object>}
 */
export async function getCollectionMeta() {
  try {
    if (!browserAPI?.storage?.local) return { totalImported: 0 };
    const result = await browserAPI.storage.local.get(KEYS.COLLECTION_META);
    return result[KEYS.COLLECTION_META] || { totalImported: 0 };
  } catch (error) {
    console.error('[SkipLazier] Error reading collection metadata:', error);
    return { totalImported: 0 };
  }
}

/**
 * Get all imported skip maps.
 * @returns {Promise<Record<string, Object>>}
 */
export async function getImportedMaps() {
  try {
    if (!browserAPI?.storage?.local) return {};
    const result = await browserAPI.storage.local.get(KEYS.IMPORTED_MAPS);
    return result[KEYS.IMPORTED_MAPS] || {};
  } catch (error) {
    console.error('[SkipLazier] Error fetching imported maps:', error);
    return {};
  }
}

/**
 * Import skip maps from a parsed JSON bundle.
 * Validates each entry and merges into imported maps storage.
 * @param {Object} bundle - Parsed JSON bundle with a `maps` property
 * @returns {Promise<{imported: number, skipped: number, errors: string[]}>}
 */
export async function importMaps(bundle) {
  return withStorageLock(async () => {
    const result = { imported: 0, skipped: 0, errors: [] };

    try {
      if (!bundle || typeof bundle !== 'object') {
        result.errors.push('Invalid import bundle format');
        return result;
      }

      const maps = bundle.maps || bundle;
      if (typeof maps !== 'object' || Array.isArray(maps)) {
        result.errors.push('Bundle must contain a "maps" object');
        return result;
      }

      const existing = await getImportedMaps();

      for (const [key, entry] of Object.entries(maps)) {
        const separator = key.indexOf(':');
        if (separator < 1 || separator === key.length - 1) {
          result.skipped++;
          result.errors.push(`Skipped "${key}": key must look like "platform:videoId"`);
          continue;
        }

        const validSegments = sanitizeSegments(entry?.segments);
        if (validSegments.length === 0) {
          result.skipped++;
          result.errors.push(`Skipped "${key}": no valid segments`);
          continue;
        }

        if (existing[key]) {
          existing[key].segments = unionSegments(existing[key].segments, validSegments);
        } else {
          existing[key] = {
            platform: key.slice(0, separator),
            videoId: key.slice(separator + 1),
            title: String(entry.title || ''),
            segments: validSegments,
            source: 'imported',
            importedAt: new Date().toISOString(),
          };
        }

        result.imported++;
      }

      if (browserAPI?.storage?.local) {
        await browserAPI.storage.local.set({ [KEYS.IMPORTED_MAPS]: existing });

        // Update collection metadata
        const meta = await getCollectionMeta();
        meta.totalImported = Object.keys(existing).length;
        meta.lastImportDate = new Date().toISOString();
        await browserAPI.storage.local.set({ [KEYS.COLLECTION_META]: meta });
      }

      return result;
    } catch (error) {
      console.error('[SkipLazier] Error importing maps:', error);
      result.errors.push(error.message);
      return result;
    }
  });
}

/**
 * Export all user maps (custom + AI + imported) as a JSON-serializable bundle.
 * @returns {Promise<Object>} Export bundle
 */
export async function exportMaps() {
  return withStorageLock(async () => {
    try {
      const custom = await getCustomSkipMaps();
      const ai = await getAIMaps();
      const imported = await getImportedMaps();

      const allMaps = {};

      // Merge all sources; a video present in several keeps the segments of each
      for (const [source, maps] of Object.entries({ custom, ai, imported })) {
        for (const [key, entry] of Object.entries(maps)) {
          if (!entry.segments?.length) continue;
          if (allMaps[key]) {
            allMaps[key].segments = unionSegments(allMaps[key].segments, entry.segments);
          } else {
            allMaps[key] = { ...entry, source };
          }
        }
      }

      // Update export metadata
      if (browserAPI?.storage?.local) {
        const meta = await getCollectionMeta();
        meta.lastExportDate = new Date().toISOString();
        await browserAPI.storage.local.set({ [KEYS.COLLECTION_META]: meta });
      }

      return {
        version: '2.0.0',
        exportedAt: new Date().toISOString(),
        exportedBy: `SkipLazier v${browserAPI?.runtime?.getManifest?.().version || ''}`,
        mapCount: Object.keys(allMaps).length,
        maps: allMaps,
      };
    } catch (error) {
      console.error('[SkipLazier] Error exporting maps:', error);
      throw error;
    }
  });
}

/**
 * Delete one segment of an imported map (and the map once it is empty).
 * @param {string} key - The platform:videoId key
 * @param {number} segmentIndex
 */
export async function deleteImportedSegment(key, segmentIndex) {
  return withStorageLock(async () => {
    const maps = await getImportedMaps();
    if (!maps[key]) return;
    maps[key].segments.splice(segmentIndex, 1);
    if (maps[key].segments.length === 0) delete maps[key];
    await browserAPI?.storage?.local.set({ [KEYS.IMPORTED_MAPS]: maps });
  });
}

/**
 * Delete an imported map by key.
 * @param {string} key - The platform:videoId key
 * @returns {Promise<boolean>}
 */
export async function deleteImportedMap(key) {
  return withStorageLock(async () => {
    try {
      const maps = await getImportedMaps();
      if (maps[key]) {
        delete maps[key];
        if (browserAPI?.storage?.local) {
          await browserAPI.storage.local.set({ [KEYS.IMPORTED_MAPS]: maps });

          const meta = await getCollectionMeta();
          meta.totalImported = Object.keys(maps).length;
          await browserAPI.storage.local.set({ [KEYS.COLLECTION_META]: meta });
        }
      }
      return true;
    } catch (error) {
      console.error('[SkipLazier] Error deleting imported map:', error);
      throw error;
    }
  });
}

/**
 * Remember all saved rules so that a deletion can be undone.
 * @returns {Promise<() => Promise<void>>} Restores the rules as they were
 */
export async function snapshotMaps() {
  const keys = [KEYS.CUSTOM_MAPS, KEYS.AI_MAPS, KEYS.IMPORTED_MAPS, KEYS.HIDDEN_SEGMENTS, KEYS.LISTS];
  const saved = await browserAPI.storage.local.get(keys);
  return () => withStorageLock(() =>
    browserAPI.storage.local.set(Object.fromEntries(keys.map((key) => [key, saved[key] ?? {}]))));
}

// ─────────────────────────────────────────────────────────────────────────────
// Rules per channel or site
// ─────────────────────────────────────────────────────────────────────────────

/** @returns {Promise<Record<string, {label: string, off?: boolean, start?: number, end?: number}>>} */
export async function getSourceRules() {
  return (await browserAPI.storage.local.get(KEYS.SOURCE_RULES))[KEYS.SOURCE_RULES] || {};
}

/** Change the rule of a channel or site; a rule that no longer does anything is removed. */
export async function setSourceRule(key, label, changes) {
  return withStorageLock(async () => {
    const rules = await getSourceRules();
    const rule = { ...rules[key], ...changes, label };
    if (rule.off || rule.start || rule.end) rules[key] = rule;
    else delete rules[key];
    await browserAPI.storage.local.set({ [KEYS.SOURCE_RULES]: rules });
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Lists the user subscribed to
// ─────────────────────────────────────────────────────────────────────────────

/** @returns {Promise<Record<string, {name: string, updatedAt: number, maps: Object}>>} by address */
export async function getLists() {
  return (await browserAPI.storage.local.get(KEYS.LISTS))[KEYS.LISTS] || {};
}

/** Save a list; with `onlyIfPresent`, one that was removed meanwhile stays removed. */
export async function saveList(url, list, { onlyIfPresent = false } = {}) {
  return withStorageLock(async () => {
    const lists = await getLists();
    if (onlyIfPresent && !lists[url]) return;
    await browserAPI.storage.local.set({ [KEYS.LISTS]: { ...lists, [url]: list } });
  });
}

export async function deleteList(url) {
  return withStorageLock(async () => {
    const lists = await getLists();
    delete lists[url];
    await browserAPI.storage.local.set({ [KEYS.LISTS]: lists });
  });
}

// Re-export constants & API handle
export { KEYS, LIMITS, DEFAULT_PREFS, DEFAULT_AI_SETTINGS, browserAPI };
