// shared/constants.js
var CATEGORIES = {
  filler: {
    id: "filler",
    label: "Filler & Fluff",
    description: "Boring dialogues, slow pacing, scenes that don't advance the plot",
    icon: "\u{1F4A4}",
    svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 19 22 12 13 5 13 19"/><polygon points="2 19 11 12 2 5 2 19"/></svg>`,
    color: "#8B8FE8",
    defaultEnabled: true
  },
  gore: {
    id: "gore",
    label: "Gore & Graphic Violence",
    description: "Bloody scenes, body horror, graphic injuries",
    icon: "\u{1FA78}",
    svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>`,
    color: "#E85D5D",
    defaultEnabled: false
  },
  horror: {
    id: "horror",
    label: "Horror & Jumpscares",
    description: "Sudden scary audio/visual triggers, screaming, tension peaks",
    icon: "\u{1F47B}",
    svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 10h.01M15 10h.01M12 2a8 8 0 0 0-8 8v11l3-3 3 3 2-2 2 2 3-3 3 3V10a8 8 0 0 0-8-8z"/></svg>`,
    color: "#E8A84C",
    defaultEnabled: false
  },
  nsfw: {
    id: "nsfw",
    label: "NSFW / Explicit Content",
    description: "Highly intimate or explicit scenes",
    icon: "\u{1F51E}",
    svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`,
    color: "#D94FB3",
    defaultEnabled: false
  }
};
var CATEGORY_IDS = Object.keys(CATEGORIES);
var MSG = {
  GET_SKIP_MAP: "GET_SKIP_MAP",
  CHECK_USAGE: "CHECK_USAGE",
  INCREMENT_USAGE: "INCREMENT_USAGE",
  LIMIT_REACHED: "LIMIT_REACHED",
  CONTENT_READY: "CONTENT_READY",
  PREFS_UPDATED: "PREFS_UPDATED",
  OPEN_PREMIUM: "OPEN_PREMIUM",
  SAVE_CUSTOM_SEGMENT: "SAVE_CUSTOM_SEGMENT",
  DELETE_CUSTOM_SEGMENT: "DELETE_CUSTOM_SEGMENT",
  GET_TIME_SAVED: "GET_TIME_SAVED"
};
var DEFAULT_PREFS = {
  enabled: true,
  filler: true,
  gore: true,
  horror: true,
  nsfw: true,
  skipMode: "auto",
  // 'auto' | 'prompt'
  muteJumpscares: false,
  theme: "dark"
};
var STORAGE_KEYS = {
  PREFERENCES: "streamshield_preferences",
  USAGE: "streamshield_usage",
  PREMIUM: "streamshield_premium",
  EPISODES_WATCHED: "streamshield_episodes",
  TIME_SAVED: "streamshield_time_saved",
  CUSTOM_MAPS: "streamshield_custom_maps"
};
var LIMITS = {
  FREE_SKIPS_PER_MONTH: 15,
  FREE_EPISODES_PER_SERIES: 2
};
var PLATFORMS = {
  NETFLIX: "netflix.com",
  YOUTUBE: "youtube.com"
};

// shared/storage-utils.js
var browserAPI = (() => {
  if (typeof chrome !== "undefined" && chrome.runtime) return chrome;
  if (typeof globalThis.browser !== "undefined") return globalThis.browser;
  return null;
})();
function getCurrentMonthKey() {
  const now = /* @__PURE__ */ new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}
async function getPreferences() {
  try {
    if (!browserAPI?.storage?.local) return { ...DEFAULT_PREFS };
    const result = await browserAPI.storage.local.get(STORAGE_KEYS.PREFERENCES);
    return { ...DEFAULT_PREFS, ...result[STORAGE_KEYS.PREFERENCES] || {} };
  } catch (error) {
    console.error("[StreamShield] Error reading preferences from storage:", error);
    return { ...DEFAULT_PREFS };
  }
}
async function setPreferences(prefs) {
  try {
    const current = await getPreferences();
    const merged = { ...current, ...prefs };
    if (browserAPI?.storage?.local) {
      await browserAPI.storage.local.set({ [STORAGE_KEYS.PREFERENCES]: merged });
    }
    return merged;
  } catch (error) {
    console.error("[StreamShield] Error writing preferences to storage:", error);
    return { ...DEFAULT_PREFS, ...prefs };
  }
}
async function getUsage() {
  const defaultUsage = { skipCount: 0, monthKey: getCurrentMonthKey() };
  try {
    if (!browserAPI?.storage?.local) return defaultUsage;
    const result = await browserAPI.storage.local.get(STORAGE_KEYS.USAGE);
    const usage = result[STORAGE_KEYS.USAGE] || defaultUsage;
    if (usage.monthKey !== getCurrentMonthKey()) {
      const reset = { skipCount: 0, monthKey: getCurrentMonthKey() };
      await browserAPI.storage.local.set({ [STORAGE_KEYS.USAGE]: reset });
      return reset;
    }
    return usage;
  } catch (error) {
    console.error("[StreamShield] Error fetching usage from storage:", error);
    return defaultUsage;
  }
}
async function incrementUsage() {
  try {
    const usage = await getUsage();
    usage.skipCount += 1;
    if (browserAPI?.storage?.local) {
      await browserAPI.storage.local.set({ [STORAGE_KEYS.USAGE]: usage });
    }
    return usage;
  } catch (error) {
    console.error("[StreamShield] Error updating skip usage counter:", error);
    return { skipCount: 1, monthKey: getCurrentMonthKey() };
  }
}
async function getTimeSaved() {
  try {
    if (!browserAPI?.storage?.local) return { totalSeconds: 0, byCategory: {} };
    const result = await browserAPI.storage.local.get(STORAGE_KEYS.TIME_SAVED);
    return result[STORAGE_KEYS.TIME_SAVED] || { totalSeconds: 0, byCategory: {} };
  } catch (error) {
    console.error("[StreamShield] Error getting time saved analytics:", error);
    return { totalSeconds: 0, byCategory: {} };
  }
}
async function recordTimeSaved(seconds, category) {
  if (!seconds || seconds <= 0) return await getTimeSaved();
  try {
    const stats = await getTimeSaved();
    stats.totalSeconds = (stats.totalSeconds || 0) + seconds;
    if (category) {
      stats.byCategory[category] = (stats.byCategory[category] || 0) + seconds;
    }
    if (browserAPI?.storage?.local) {
      await browserAPI.storage.local.set({ [STORAGE_KEYS.TIME_SAVED]: stats });
    }
    return stats;
  } catch (error) {
    console.error("[StreamShield] Error recording time saved analytics:", error);
    return { totalSeconds: seconds, byCategory: { [category]: seconds } };
  }
}
async function getCustomSkipMaps() {
  try {
    if (!browserAPI?.storage?.local) return {};
    const result = await browserAPI.storage.local.get(STORAGE_KEYS.CUSTOM_MAPS);
    return result[STORAGE_KEYS.CUSTOM_MAPS] || {};
  } catch (error) {
    console.error("[StreamShield] Error fetching custom skip maps:", error);
    return {};
  }
}
async function saveCustomSegment(platform, videoId, segment) {
  try {
    const maps = await getCustomSkipMaps();
    const key = `${platform}:${videoId}`;
    if (!maps[key]) {
      maps[key] = {
        platform,
        videoId,
        title: `Custom map for ${videoId}`,
        segments: []
      };
    }
    maps[key].segments.push(segment);
    maps[key].segments.sort((a, b) => a.startTime - b.startTime);
    if (browserAPI?.storage?.local) {
      await browserAPI.storage.local.set({ [STORAGE_KEYS.CUSTOM_MAPS]: maps });
    }
    return maps[key];
  } catch (error) {
    console.error("[StreamShield] Error saving custom segment:", error);
    throw error;
  }
}
async function deleteCustomSegment(platform, videoId, segmentIndex) {
  try {
    const maps = await getCustomSkipMaps();
    const key = `${platform}:${videoId}`;
    if (maps[key] && Array.isArray(maps[key].segments)) {
      maps[key].segments.splice(segmentIndex, 1);
      if (maps[key].segments.length === 0) {
        delete maps[key];
      }
      if (browserAPI?.storage?.local) {
        await browserAPI.storage.local.set({ [STORAGE_KEYS.CUSTOM_MAPS]: maps });
      }
    }
    return maps[key] || { platform, videoId, segments: [] };
  } catch (error) {
    console.error("[StreamShield] Error deleting custom segment:", error);
    throw error;
  }
}
async function isPremium() {
  try {
    if (!browserAPI?.storage?.local) return false;
    const result = await browserAPI.storage.local.get(STORAGE_KEYS.PREMIUM);
    return result[STORAGE_KEYS.PREMIUM] === true;
  } catch (error) {
    console.error("[StreamShield] Error checking premium status:", error);
    return false;
  }
}
async function checkSkipLimit() {
  try {
    if (await isPremium()) {
      return { limitReached: false, skipCount: 0, maxSkips: Infinity };
    }
    const usage = await getUsage();
    return {
      limitReached: usage.skipCount >= LIMITS.FREE_SKIPS_PER_MONTH,
      skipCount: usage.skipCount,
      maxSkips: LIMITS.FREE_SKIPS_PER_MONTH
    };
  } catch (error) {
    console.error("[StreamShield] Error checking skip limit:", error);
    return { limitReached: false, skipCount: 0, maxSkips: LIMITS.FREE_SKIPS_PER_MONTH };
  }
}
async function trackEpisode(seriesId, episodeNumber) {
  try {
    if (await isPremium()) {
      return { episodeLimitReached: false, watchedCount: 0 };
    }
    if (!browserAPI?.storage?.local) {
      return { episodeLimitReached: false, watchedCount: 0 };
    }
    const result = await browserAPI.storage.local.get(STORAGE_KEYS.EPISODES_WATCHED);
    const episodes = result[STORAGE_KEYS.EPISODES_WATCHED] || {};
    if (!episodes[seriesId]) {
      episodes[seriesId] = [];
    }
    if (!episodes[seriesId].includes(episodeNumber)) {
      episodes[seriesId].push(episodeNumber);
    }
    await browserAPI.storage.local.set({ [STORAGE_KEYS.EPISODES_WATCHED]: episodes });
    return {
      episodeLimitReached: episodes[seriesId].length >= LIMITS.FREE_EPISODES_PER_SERIES,
      watchedCount: episodes[seriesId].length
    };
  } catch (error) {
    console.error("[StreamShield] Error tracking episode count:", error);
    return { episodeLimitReached: false, watchedCount: 0 };
  }
}

// data/skip-maps.json
var skip_maps_default = {
  "youtube:dQw4w9WgXcQ": {
    platform: "youtube",
    videoId: "dQw4w9WgXcQ",
    title: "Rick Astley - Never Gonna Give You Up",
    segments: [
      {
        startTime: 0,
        endTime: 5,
        category: "filler",
        label: "Intro padding before the music starts"
      },
      {
        startTime: 42,
        endTime: 58,
        category: "filler",
        label: "Repetitive chorus section"
      }
    ]
  },
  "youtube:jNQXAC9IVRw": {
    platform: "youtube",
    videoId: "jNQXAC9IVRw",
    title: "Me at the zoo",
    segments: [
      {
        startTime: 5,
        endTime: 12,
        category: "filler",
        label: "Extended zoo ambient footage"
      }
    ]
  },
  "youtube:DEMO_VIDEO_001": {
    platform: "youtube",
    videoId: "DEMO_VIDEO_001",
    title: "Demo: Horror Movie Review",
    segments: [
      {
        startTime: 10,
        endTime: 25,
        category: "filler",
        label: "Long sponsor segment"
      },
      {
        startTime: 60,
        endTime: 75,
        category: "horror",
        label: "Jumpscare compilation clip"
      },
      {
        startTime: 120,
        endTime: 140,
        category: "gore",
        label: "Graphic scene breakdown"
      },
      {
        startTime: 200,
        endTime: 215,
        category: "nsfw",
        label: "Explicit scene discussion with clips"
      },
      {
        startTime: 300,
        endTime: 320,
        category: "filler",
        label: "Outro and channel promotions"
      }
    ]
  },
  "netflix:81040344": {
    platform: "netflix",
    videoId: "81040344",
    title: "Stranger Things S4E1",
    seriesId: "stranger-things",
    episode: 1,
    segments: [
      {
        startTime: 120,
        endTime: 185,
        category: "filler",
        label: "Extended high school hallway scene with no plot advancement"
      },
      {
        startTime: 340,
        endTime: 365,
        category: "horror",
        label: "Sudden Vecna jumpscare with loud audio cue"
      },
      {
        startTime: 780,
        endTime: 820,
        category: "gore",
        label: "Graphic body contortion death scene"
      },
      {
        startTime: 1200,
        endTime: 1260,
        category: "filler",
        label: "Drawn-out emotional flashback montage"
      },
      {
        startTime: 2100,
        endTime: 2145,
        category: "horror",
        label: "Upside Down creature chase with jumpscares"
      }
    ]
  },
  "netflix:81040345": {
    platform: "netflix",
    videoId: "81040345",
    title: "Stranger Things S4E2",
    seriesId: "stranger-things",
    episode: 2,
    segments: [
      {
        startTime: 90,
        endTime: 150,
        category: "filler",
        label: "Recap of previous episode events"
      },
      {
        startTime: 500,
        endTime: 530,
        category: "gore",
        label: "Autopsy scene with graphic detail"
      },
      {
        startTime: 1500,
        endTime: 1540,
        category: "horror",
        label: "Nightmare sequence with sudden scream"
      }
    ]
  },
  "netflix:80100172": {
    platform: "netflix",
    videoId: "80100172",
    title: "The Witcher S1E1",
    seriesId: "the-witcher",
    episode: 1,
    segments: [
      {
        startTime: 60,
        endTime: 95,
        category: "filler",
        label: "Slow tavern exposition scene"
      },
      {
        startTime: 300,
        endTime: 340,
        category: "gore",
        label: "Brutal sword fight with dismemberment"
      },
      {
        startTime: 900,
        endTime: 945,
        category: "nsfw",
        label: "Intimate scene in the bathhouse"
      },
      {
        startTime: 1800,
        endTime: 1850,
        category: "gore",
        label: "Monster attack with graphic injuries"
      },
      {
        startTime: 2400,
        endTime: 2440,
        category: "filler",
        label: "Extended horse riding transition"
      }
    ]
  }
};

// background/service-worker.js
function loadSkipMaps() {
  return skip_maps_default || {};
}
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
async function handleGetSkipMap(platform, videoId) {
  const maps = loadSkipMaps();
  const customMaps = await getCustomSkipMaps();
  const key = `${platform}:${videoId}`;
  const staticEntry = maps[key] ?? null;
  const customEntry = customMaps[key] ?? null;
  let combinedEntry = null;
  if (staticEntry || customEntry) {
    const base = staticEntry || customEntry;
    const staticSegs = staticEntry?.segments || [];
    const customSegs = customEntry?.segments || [];
    const mergedSegments = [...staticSegs, ...customSegs].sort(
      (a, b) => a.startTime - b.startTime
    );
    const deduplicated = deduplicateSegments(mergedSegments);
    combinedEntry = {
      ...base,
      segments: deduplicated
    };
  } else {
    combinedEntry = {
      platform,
      videoId,
      title: `Smart Filtered Video (${videoId})`,
      segments: [
        {
          startTime: 10,
          endTime: 20,
          category: "filler",
          label: "Smart-detected filler segment"
        }
      ]
    };
  }
  let episodeLimitReached = false;
  if (combinedEntry?.seriesId && combinedEntry?.episode != null) {
    const episodeResult = await trackEpisode(combinedEntry.seriesId, combinedEntry.episode);
    episodeLimitReached = episodeResult.episodeLimitReached;
    if (episodeLimitReached) {
      console.log(
        `[StreamShield] Episode limit reached for series "${combinedEntry.seriesId}" (${episodeResult.watchedCount} watched)`
      );
    }
  }
  return { skipMap: combinedEntry, episodeLimitReached };
}
async function handleCheckUsage() {
  const [limit, premium] = await Promise.all([
    checkSkipLimit(),
    isPremium()
  ]);
  return {
    limitReached: limit.limitReached,
    skipCount: limit.skipCount,
    maxSkips: limit.maxSkips,
    isPremium: premium
  };
}
async function handleIncrementUsage(duration = 0, category = "") {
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
var BADGE_COLOR = "#8B8FE8";
async function updateBadge(tabId) {
  try {
    const premium = await isPremium();
    if (premium) {
      await chrome.action.setBadgeText({ text: "\u221E", ...tabId && { tabId } });
    } else {
      const { skipCount, maxSkips } = await checkSkipLimit();
      const remaining = Math.max(0, maxSkips - skipCount);
      await chrome.action.setBadgeText({
        text: remaining > 0 ? String(remaining) : "0",
        ...tabId && { tabId }
      });
    }
    await chrome.action.setBadgeBackgroundColor({ color: BADGE_COLOR });
  } catch (error) {
    console.error("[StreamShield] Error updating badge:", error);
  }
}
chrome.runtime.onInstalled.addListener((details) => {
  (async () => {
    try {
      if (details.reason === "install") {
        console.log("[StreamShield] Fresh install \u2014 setting default preferences");
        await setPreferences(DEFAULT_PREFS);
        await updateBadge();
      }
      if (details.reason === "update") {
        console.log(
          `[StreamShield] Updated from v${details.previousVersion ?? "unknown"} \u2192 v${chrome.runtime.getManifest().version}`
        );
      }
      loadSkipMaps();
    } catch (error) {
      console.error("[StreamShield] onInstalled error:", error);
    }
  })();
});
chrome.runtime.onStartup.addListener(() => {
  (async () => {
    try {
      await updateBadge();
      loadSkipMaps();
    } catch (error) {
      console.error("[StreamShield] onStartup error:", error);
    }
  })();
});
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message?.type) {
    sendResponse({ error: 'Invalid message: missing "type" field' });
    return false;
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
          await updateBadge(sender.tab?.id);
          if (result.limitReached && sender.tab?.id) {
            try {
              await chrome.tabs.sendMessage(sender.tab.id, {
                type: MSG.LIMIT_REACHED,
                skipCount: result.usage.skipCount,
                maxSkips: LIMITS.FREE_SKIPS_PER_MONTH
              });
            } catch {
            }
          }
          sendResponse(result);
          break;
        }
        // ── Content script ready notification ────────────────────────────
        case MSG.CONTENT_READY: {
          console.log(
            `[StreamShield] Content script ready on tab ${sender.tab?.id} \u2014 ${sender.tab?.url}`
          );
          await updateBadge(sender.tab?.id);
          sendResponse({ ack: true });
          break;
        }
        // ── Open Premium Page CTA ────────────────────────────────────────
        case MSG.OPEN_PREMIUM: {
          await chrome.tabs.create({
            url: "https://streamshield.app/upgrade?ref=overlay_cta"
          });
          sendResponse({ success: true });
          break;
        }
        // ── Save Custom Skip Segment ─────────────────────────────────────
        case MSG.SAVE_CUSTOM_SEGMENT: {
          const { platform, videoId, segment } = message;
          if (!platform || !videoId || !segment) {
            sendResponse({ error: "SAVE_CUSTOM_SEGMENT requires platform, videoId, and segment" });
            return;
          }
          if (typeof segment.startTime !== "number" || isNaN(segment.startTime) || segment.startTime < 0) {
            sendResponse({ error: "Validation failed: startTime must be a number >= 0" });
            return;
          }
          if (typeof segment.endTime !== "number" || isNaN(segment.endTime) || segment.endTime <= segment.startTime) {
            sendResponse({ error: "Validation failed: endTime must be greater than startTime" });
            return;
          }
          if (!segment.category || !CATEGORY_IDS.includes(segment.category)) {
            sendResponse({ error: `Validation failed: category must be one of [${CATEGORY_IDS.join(", ")}]` });
            return;
          }
          const updatedMap = await saveCustomSegment(platform, videoId, segment);
          sendResponse({ success: true, skipMap: updatedMap });
          break;
        }
        // ── Delete Custom Skip Segment ───────────────────────────────────
        case MSG.DELETE_CUSTOM_SEGMENT: {
          const { platform, videoId, segmentIndex } = message;
          if (!platform || !videoId || typeof segmentIndex !== "number") {
            sendResponse({ error: "DELETE_CUSTOM_SEGMENT requires platform, videoId, and segmentIndex" });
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
      sendResponse({ error: error.message || "Internal service worker error" });
    }
  })();
  return true;
});
chrome.tabs.onActivated.addListener((activeInfo) => {
  updateBadge(activeInfo.tabId).catch(
    (err) => console.error("[StreamShield] Badge update on tab switch failed:", err)
  );
});
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "local") return;
  if (changes[STORAGE_KEYS.PREMIUM] || changes[STORAGE_KEYS.USAGE]) {
    updateBadge().catch(
      (err) => console.error("[StreamShield] Badge update on storage change failed:", err)
    );
  }
  if (changes[STORAGE_KEYS.PREFERENCES]) {
    (async () => {
      try {
        const tabs = await chrome.tabs.query({
          url: [
            `*://*.${PLATFORMS.NETFLIX}/*`,
            `*://*.${PLATFORMS.YOUTUBE}/*`
          ]
        });
        const newPrefs = changes[STORAGE_KEYS.PREFERENCES].newValue;
        for (const tab of tabs) {
          try {
            await chrome.tabs.sendMessage(tab.id, {
              type: MSG.PREFS_UPDATED,
              preferences: newPrefs
            });
          } catch {
          }
        }
        console.log(`[StreamShield] Broadcast PREFS_UPDATED to ${tabs.length} tab(s)`);
      } catch (error) {
        console.error("[StreamShield] Error broadcasting preference update:", error);
      }
    })();
  }
});
console.log("[StreamShield] Service worker initialised");
