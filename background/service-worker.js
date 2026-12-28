/**
 * SkipLazier — Background Service Worker (MV3)
 *
 * Handles all extension messaging, skip-map lookups, usage tracking,
 * and lifecycle events. Follows MV3 service-worker best practices:
 *   • All event listeners registered synchronously at the top level
 *   • No persistent global state — chrome.storage for anything durable
 *   • ES module imports to load bundled JSON (SW has no DOM)
 *   • `return true` keeps the channel open for async message handlers
 */

import { MSG, STORAGE_KEYS, CATEGORY_IDS } from '../shared/constants.js';
import {
  getPreferences,
  setPreferences,
  incrementUsage,
  recordTimeSaved,
  getCustomSkipMaps,
  saveCustomSegment,
  getAISettings,
  getAIMaps,
  saveAIMap,
  checkAILimit,
  incrementAIScanUsage,
  getImportedMaps,
  getCachedSponsorBlock,
  cacheSponsorBlock,
  getHiddenSegments,
  getUsage,
  getLists,
  saveList,
  migrateFromLegacyStorage,
  removeLegacySponsorBlockMaps,
  DEFAULT_PREFS,
} from '../shared/storage-utils.js';
import {
  fetchSponsorBlockSegments,
  buildAnalysisSystemPrompt,
  buildAnalysisUserPrompt,
  determineTier,
} from '../shared/analysis-tiers.js';
import { PROVIDERS, callAI, isAIConfigured } from '../shared/ai-providers.js';
import { LIST_MAX_AGE_MS, fetchList, normalizeListUrl } from '../shared/lists.js';
import { fitTranscript, mergeSegments, parseAIJson, sanitizeSegments, segmentId } from '../shared/segments.js';

import bundledMaps from '../data/skip-maps.json';

// ─────────────────────────────────────────────────────────────────────────────
// AI Analysis Engine
// ─────────────────────────────────────────────────────────────────────────────

/** Running analyses by video key, so one video is never analyzed twice at once. */
const runningAnalyses = new Map();

/** When an automatic analysis last failed, to avoid retrying (and paying) in a loop. */
const failedAnalyses = new Map();
const FAILURE_COOLDOWN_MS = 10 * 60 * 1000;

/** Ask the content script that plays `videoId` for something; null when nobody answers. */
async function askPlayer(target, message) {
  if (!target?.tabId) return null;
  try {
    const options = target.frameId === undefined ? {} : { frameId: target.frameId };
    return (await chrome.tabs.sendMessage(target.tabId, message, options)) || null;
  } catch {
    return null; // No content script (tab opened before the extension was installed)
  }
}

/**
 * Generate skip segments for a video with the configured AI provider.
 * @param {{platform: string, videoId: string, title: string}} video
 * @param {{tabId?: number, frameId?: number}} target - Where the video is playing
 * @param {{captureFrames: boolean}} options - Frame capture seeks through the video, so
 *   it only runs for scans the user starts by hand
 * @returns {Promise<Object>} Generated SkipMapEntry
 */
async function runAnalysis({ platform, videoId, title }, target, { captureFrames }) {
  const settings = await getAISettings();
  if (!isAIConfigured(settings)) {
    throw new Error('Add an API key in Settings first.');
  }
  if ((await checkAILimit()).aiLimitReached) {
    throw new Error('All AI scans of this month are used.');
  }
  const provider = PROVIDERS[settings.provider];

  const player = await askPlayer(target, { type: MSG.EXTRACT_SUBTITLES, videoId });
  const capture = captureFrames && provider.vision
    ? await askPlayer(target, { type: MSG.CAPTURE_FRAMES, videoId })
    : null;

  const transcript = player?.transcript ? fitTranscript(player.transcript, provider.transcriptChars) : '';
  const frames = capture?.frames || [];
  const evidence = { hasSubtitles: transcript.length > 10, hasFrames: frames.length > 0 };
  const tier = determineTier({ ...evidence, framesBlocked: Boolean(capture?.error) });
  console.log(`[SkipLazier] AI analysis of ${platform}:${videoId}, tier ${tier.tier}: ${tier.description}`);

  const reply = await callAI(settings, {
    system: buildAnalysisSystemPrompt(evidence),
    user: buildAnalysisUserPrompt({
      platform,
      videoId,
      videoTitle: player?.title || title,
      subtitleTranscript: transcript,
      videoDuration: player?.duration,
      channelName: player?.channelName,
      chapters: player?.chapters,
    }),
    frames,
  });
  const parsed = parseAIJson(reply);

  // Without a transcript or frames the timestamps are guesses: the player asks before skipping.
  const guessed = tier.method === 'metadata' || parsed.confidence === 'low';
  const segments = sanitizeSegments(parsed.segments, player?.duration).map((seg) =>
    guessed ? { ...seg, confidence: 'low' } : seg
  );

  const entry = {
    platform,
    videoId,
    title: player?.title || title || videoId,
    source: 'ai',
    analysisTier: tier.tier,
    analysisMethod: tier.method,
    confidence: guessed ? 'low' : parsed.confidence || 'medium',
    segments,
  };
  await saveAIMap(platform, videoId, entry);
  await incrementAIScanUsage();
  console.log(`[SkipLazier] AI analysis done: ${segments.length} segment(s)`);
  return entry;
}

/** Run an analysis, sharing the result when the same video is already being analyzed. */
function analyzeVideo(video, target, options) {
  const key = `${video.platform}:${video.videoId}`;
  if (runningAnalyses.has(key)) return runningAnalyses.get(key);

  // Calling an extension API resets the 30s idle timer that would stop the worker mid-request.
  const keepAlive = setInterval(() => chrome.runtime.getPlatformInfo(), 20000);
  const run = runAnalysis(video, target, options).finally(() => {
    clearInterval(keepAlive);
    runningAnalyses.delete(key);
  });
  runningAnalyses.set(key, run);
  return run;
}

/** Whether a video without any known segments should be analyzed without being asked. */
async function shouldAutoAnalyze(key) {
  const settings = await getAISettings();
  if (!settings.enabled || !settings.autoAnalyze || !isAIConfigured(settings)) return false;
  if (Date.now() - (failedAnalyses.get(key) || 0) < FAILURE_COOLDOWN_MS) return false;
  if (settings.provider !== 'local' && (await getUsage()).aiScanCount >= settings.autoLimit) return false;
  return !(await checkAILimit()).aiLimitReached;
}

// ─────────────────────────────────────────────────────────────────────────────
// Badge Management
// ─────────────────────────────────────────────────────────────────────────────

const BADGE_COLOR = '#8B8FE8';

/**
 * Set the badge for a specific tab to show active segment count.
 * @param {number} tabId
 * @param {number} count
 */
async function setTabBadge(tabId, count) {
  if (!tabId) return;
  try {
    const text = count > 0 ? String(count) : '';
    await chrome.action.setBadgeText({ text, tabId });
    await chrome.action.setBadgeBackgroundColor({ color: BADGE_COLOR, tabId });
  } catch (err) {
    console.warn('[SkipLazier] Badge error:', err);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Skip-Map Lookup
// ─────────────────────────────────────────────────────────────────────────────

/** Refresh lists older than a day in the background; the lookup does not wait for it. */
let refreshingLists = false;
async function refreshLists(lists) {
  if (refreshingLists) return;
  refreshingLists = true;
  try {
    for (const [url, list] of Object.entries(lists)) {
      if (Date.now() - Math.max(list.updatedAt, list.triedAt || 0) < LIST_MAX_AGE_MS) continue;
      const next = await fetchList(url).catch((err) => {
        console.warn(`[SkipLazier] Could not refresh ${url}:`, err.message);
        return { ...list, triedAt: Date.now() }; // Keep the old copy and try again tomorrow
      });
      await saveList(url, next, { onlyIfPresent: true });
    }
  } finally {
    refreshingLists = false;
  }
}

/** Community segments for a YouTube video. */
async function getCommunitySegments(videoId) {
  let segments = await getCachedSponsorBlock(videoId);
  if (!segments) {
    try {
      segments = await fetchSponsorBlockSegments(videoId);
      await cacheSponsorBlock(videoId, segments);
    } catch (err) {
      console.warn('[SkipLazier] SponsorBlock lookup failed:', err.message);
      return [];
    }
  }
  return segments;
}

/**
 * Collect every known segment for a video. Never starts an AI analysis itself; it only
 * reports whether one is due, so opening the popup cannot use up a scan.
 * @returns {Promise<{skipMap: Object|null, sources: Array<{source: string, segments: Array}>, autoAnalyze: boolean}>}
 */
async function lookupSkipMap(platform, videoId) {
  const key = `${platform}:${videoId}`;
  const prefs = await getPreferences();
  const [imported, custom, ai, lists, hidden, community] = await Promise.all([
    getImportedMaps(),
    getCustomSkipMaps(),
    getAIMaps(),
    getLists(),
    getHiddenSegments(key),
    platform === 'youtube' && prefs.enabled && prefs.useSponsorBlock ? getCommunitySegments(videoId) : [],
  ]);

  const entries = { bundled: bundledMaps[key], imported: imported[key], custom: custom[key], ai: ai[key] };
  refreshLists(lists);
  // Segments from others cannot be deleted at their source, only hidden here
  const visible = (segments) => segments.filter((seg) => !hidden.includes(segmentId(seg)));
  const sources = [
    ...Object.entries(entries).map(([source, entry]) => ({ source, segments: entry?.segments || [] })),
    ...Object.values(lists).map(({ name, maps }) => ({ source: 'list', name, segments: visible(maps[key]?.segments || []) })),
    { source: 'sponsorblock', segments: visible(community) },
  ].filter(({ segments }) => segments.length);

  const known = sources.length > 0;
  const title = Object.values(entries).find((entry) => entry?.title)?.title || '';
  return {
    skipMap: known
      ? { platform, videoId, title, segments: mergeSegments(sources.flatMap((s) => s.segments)) }
      : null,
    sources,
    hidden,
    autoAnalyze: !known && !ai[key] && prefs.enabled && (await shouldAutoAnalyze(key)),
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Message Handlers
// ─────────────────────────────────────────────────────────────────────────────

function requireVideo(message) {
  if (!message.platform || !message.videoId) {
    throw new Error(`${message.type} requires "platform" and "videoId"`);
  }
}

const handlers = {
  async [MSG.GET_SKIP_MAP](message, sender) {
    requireVideo(message);
    const result = await lookupSkipMap(message.platform, message.videoId);
    await setTabBadge(sender.tab?.id, result.skipMap?.segments.length || 0);
    return result;
  },

  async [MSG.CLEAR_BADGE](message, sender) {
    await setTabBadge(sender.tab?.id, 0);
    return { success: true };
  },

  /** For players embedded in a frame whose own URL does not identify the video. */
  async [MSG.GET_TAB_URL](message, sender) {
    return { url: sender.tab?.url || '' };
  },

  /** Sent by the player for videos without known segments. The result arrives through storage. */
  async [MSG.AUTO_ANALYZE](message, sender) {
    requireVideo(message);
    const { platform, videoId } = message;
    const key = `${platform}:${videoId}`;
    if (!(await lookupSkipMap(platform, videoId)).autoAnalyze) return { started: false };
    try {
      await analyzeVideo(message, { tabId: sender.tab?.id, frameId: sender.frameId }, { captureFrames: false });
      return { started: true };
    } catch (err) {
      failedAnalyses.set(key, Date.now());
      throw err;
    }
  },

  /** Sent by the popup's "Analyze" button. */
  async [MSG.ANALYZE_WITH_AI](message) {
    requireVideo(message);
    const skipMap = await analyzeVideo(message, { tabId: message.tabId }, { captureFrames: true });
    return { success: true, skipMap };
  },

  async [MSG.RECORD_SKIP]({ duration, category }) {
    await recordTimeSaved(duration, category);
    return { usage: await incrementUsage() };
  },

  async [MSG.UNDO_SKIP]({ duration, category }) {
    await recordTimeSaved(-duration, category);
    return { usage: await incrementUsage(-1) };
  },

  async [MSG.SAVE_CUSTOM_SEGMENT](message) {
    requireVideo(message);
    const [segment] = sanitizeSegments([message.segment]);
    if (!segment) {
      throw new Error(`Validation failed: need 0 <= startTime < endTime and a category from [${CATEGORY_IDS.join(', ')}]`);
    }
    const skipMap = await saveCustomSegment(message.platform, message.videoId, segment, message.title);
    return { success: true, skipMap };
  },

  /** Subscribe to a list of skips published at an address. */
  async [MSG.ADD_LIST]({ url: text }) {
    const url = normalizeListUrl(String(text || ''));
    const list = await fetchList(url);
    await saveList(url, list);
    return { success: true, name: list.name, count: Object.keys(list.maps).length };
  },

  async [MSG.TEST_AI_KEY]({ settings }) {
    await callAI(settings, { user: 'Respond with JSON: {"status": "ok"}' });
    return { success: true };
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// Event Listeners (registered synchronously at the top level — MV3 requirement)
// ─────────────────────────────────────────────────────────────────────────────

chrome.runtime.onInstalled.addListener(async (details) => {
  try {
    // Migrate first: writing the defaults before it would hide the user's old preferences.
    await migrateFromLegacyStorage();
    await removeLegacySponsorBlockMaps();
    if (details.reason === 'install') {
      const stored = await chrome.storage.local.get(STORAGE_KEYS.PREFERENCES);
      if (!stored[STORAGE_KEYS.PREFERENCES]) {
        await setPreferences(DEFAULT_PREFS);
        // Nobody finds a new toolbar button by chance, so ask for the choices right away
        await chrome.tabs.create({ url: chrome.runtime.getURL('popup/popup.html') });
      }
    }
  } catch (error) {
    console.error('[SkipLazier] onInstalled error:', error);
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const handler = Object.hasOwn(handlers, message?.type || '') ? handlers[message.type] : null;
  if (!handler) {
    sendResponse({ error: `Unknown message type: "${message?.type}"` });
    return false;
  }
  handler(message, sender).then(sendResponse, (error) => {
    console.warn(`[SkipLazier] ${message.type} failed:`, error.message);
    sendResponse({ error: error.message || 'Internal service worker error' });
  });
  return true; // Keep the channel open for the async response
});
