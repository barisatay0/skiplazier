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
  GET_TIME_SAVED: "GET_TIME_SAVED",
  ANALYZE_WITH_AI: "ANALYZE_WITH_AI",
  TEST_AI_KEY: "TEST_AI_KEY",
  DELETE_AI_MAP: "DELETE_AI_MAP",
  DELETE_AI_SEGMENT: "DELETE_AI_SEGMENT"
};
var DEFAULT_PREFS = {
  enabled: true,
  filler: true,
  gore: false,
  horror: false,
  nsfw: false,
  skipMode: "auto",
  // 'auto' | 'prompt'
  muteJumpscares: false,
  theme: "dark"
};
var DEFAULT_AI_SETTINGS = {
  enabled: false,
  apiKey: "",
  provider: "gemini",
  // 'gemini' | 'groq' | 'anthropic' | 'openai' | 'local'
  model: "gemini-2.5-flash",
  customEndpoint: "http://localhost:11434/v1",
  customModel: "llama3.2",
  autoAnalyze: true
};
var STORAGE_KEYS = {
  PREFERENCES: "streamshield_preferences",
  USAGE: "streamshield_usage",
  PREMIUM: "streamshield_premium",
  EPISODES_WATCHED: "streamshield_episodes",
  TIME_SAVED: "streamshield_time_saved",
  CUSTOM_MAPS: "streamshield_custom_maps",
  AI_SETTINGS: "streamshield_ai_settings",
  AI_MAPS: "streamshield_ai_maps"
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
async function getAISettings() {
  try {
    if (!browserAPI?.storage?.local) return { ...DEFAULT_AI_SETTINGS };
    const result = await browserAPI.storage.local.get(STORAGE_KEYS.AI_SETTINGS);
    return { ...DEFAULT_AI_SETTINGS, ...result[STORAGE_KEYS.AI_SETTINGS] || {} };
  } catch (error) {
    console.error("[StreamShield] Error reading AI settings from storage:", error);
    return { ...DEFAULT_AI_SETTINGS };
  }
}
async function getAIMaps() {
  try {
    if (!browserAPI?.storage?.local) return {};
    const result = await browserAPI.storage.local.get(STORAGE_KEYS.AI_MAPS);
    return result[STORAGE_KEYS.AI_MAPS] || {};
  } catch (error) {
    console.error("[StreamShield] Error fetching AI maps:", error);
    return {};
  }
}
async function saveAIMap(platform, videoId, mapEntry) {
  try {
    const maps = await getAIMaps();
    const key = `${platform}:${videoId}`;
    maps[key] = mapEntry;
    if (browserAPI?.storage?.local) {
      await browserAPI.storage.local.set({ [STORAGE_KEYS.AI_MAPS]: maps });
    }
    return mapEntry;
  } catch (error) {
    console.error("[StreamShield] Error saving AI map entry:", error);
    throw error;
  }
}
async function deleteAIMap(platform, videoId) {
  try {
    const maps = await getAIMaps();
    const key = `${platform}:${videoId}`;
    if (maps[key]) {
      delete maps[key];
      if (browserAPI?.storage?.local) {
        await browserAPI.storage.local.set({ [STORAGE_KEYS.AI_MAPS]: maps });
      }
    }
    return true;
  } catch (error) {
    console.error("[StreamShield] Error deleting AI map:", error);
    throw error;
  }
}
async function deleteAISegment(platform, videoId, segmentIndex) {
  try {
    const maps = await getAIMaps();
    const key = `${platform}:${videoId}`;
    if (maps[key] && Array.isArray(maps[key].segments)) {
      maps[key].segments.splice(segmentIndex, 1);
      if (maps[key].segments.length === 0) {
        delete maps[key];
      }
      if (browserAPI?.storage?.local) {
        await browserAPI.storage.local.set({ [STORAGE_KEYS.AI_MAPS]: maps });
      }
    }
    return maps[key] || { platform, videoId, segments: [] };
  } catch (error) {
    console.error("[StreamShield] Error deleting AI segment:", error);
    throw error;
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
async function testAIKey(apiKey, provider = "gemini", model = "gemini-2.5-flash", customEndpoint = "http://localhost:11434/v1") {
  if (!apiKey && provider !== "local") return { success: false, error: "API key is empty" };
  try {
    if (provider === "gemini") {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: 'Respond with JSON: {"status": "ok"}' }] }],
          generationConfig: { responseMimeType: "application/json" }
        })
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson?.error?.message || `HTTP ${res.status} ${res.statusText}`);
      }
      return { success: true };
    }
    if (provider === "groq") {
      const url = "https://api.groq.com/openai/v1/chat/completions";
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: model || "llama-3.3-70b-versatile",
          messages: [{ role: "user", content: 'Respond with JSON: {"status": "ok"}' }],
          response_format: { type: "json_object" }
        })
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson?.error?.message || `Groq HTTP ${res.status} ${res.statusText}`);
      }
      return { success: true };
    }
    if (provider === "anthropic") {
      const url = "https://api.anthropic.com/v1/messages";
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true"
        },
        body: JSON.stringify({
          model: model || "claude-3-5-haiku-20241022",
          max_tokens: 100,
          messages: [{ role: "user", content: 'Respond with JSON: {"status": "ok"}' }]
        })
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson?.error?.message || `Anthropic HTTP ${res.status} ${res.statusText}`);
      }
      return { success: true };
    }
    if (provider === "openai" || provider === "local") {
      const baseUrl = provider === "local" ? customEndpoint.replace(/\/+$/, "") + (customEndpoint.endsWith("/chat/completions") ? "" : "/chat/completions") : "https://api.openai.com/v1/chat/completions";
      const headers = { "Content-Type": "application/json" };
      if (apiKey) headers["Authorization"] = `Bearer ${apiKey}`;
      const res = await fetch(baseUrl, {
        method: "POST",
        headers,
        body: JSON.stringify({
          model: model || "gpt-4o-mini",
          messages: [{ role: "user", content: 'Respond with JSON: {"status": "ok"}' }]
        })
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson?.error?.message || `HTTP ${res.status} ${res.statusText}`);
      }
      return { success: true };
    }
    return { success: false, error: `Unsupported provider: ${provider}` };
  } catch (err) {
    return { success: false, error: err.message };
  }
}
async function analyzeVideoWithAI(platform, videoId, videoTitle = "") {
  const aiSettings = await getAISettings();
  if (!aiSettings.apiKey && aiSettings.provider !== "local") {
    throw new Error("AI API Key is missing. Configure it in Extension Popup -> Settings.");
  }
  const systemPrompt = `You are StreamShield AI, a high-precision video content analysis engine.
Your task is to identify exact timestamp intervals (in seconds) for sensitive or skippable content categories in the provided video.

Target categories to evaluate: [filler, gore, horror, nsfw].

CATEGORY DEFINITIONS:
- "filler": Show intros, channel intros, outros, sponsor plugs, subscribe reminders, pre-song spoken dialogue/skits, post-song outros/credits, host monologues/presenter introductions between sketches, curtain transitions, or non-narrative padding.
- "gore": Graphic violence, blood, dismemberment, open wounds, body horror, visual comedy gore.
- "horror": Sudden loud audio/visual jumpscares, screamers, terrifying creature pop-ups, intense horror climaxes.
- "nsfw": Nudity, explicit sexual scenes, adult humor, intimate adult encounters.

GENERIC FORMAT GUIDELINES:

1. MUSIC VIDEOS & SONGS:
- Music videos and comedy songs often contain pre-song spoken intro skits (~0s to ~30s) and post-song credit outros -> mark as "filler".
- Explicit adult themes or suggestive scenes -> mark as "nsfw" or "gore".

2. FEATURE-LENGTH CINEMA FILMS:
- Continuous narrative feature films generally do NOT contain YouTube-style sponsor plugs or host monologues in the middle of the story.
- Identify ONLY Opening Studio Logos & Title Credits (~0s to ~120s) and End Credits (~last 2-5 minutes) as "filler".
- If a movie has no skippable mid-story content, do NOT invent fake mid-movie filler segments!

3. MULTI-SKETCH SHOWS & TV VARIETY EPISODES:
- Full-length TV episodes, variety programs, and sketch comedy shows contain MULTIPLE skippable filler intervals across their timeline.
- Identify opening theme intros, host presenter introductions between sketches, sponsor ads, and closing credit roll.

CRITICAL PRECISION RULES:
1. REASONABLE ESTIMATION: Analyze the video title and general content format to estimate timestamp intervals for intros, outros, NSFW scenes, and filler dialogue.
2. DO NOT SKIP CORE NARRATIVE UNLESS REQUESTED: Ensure category labels clearly describe the segment.
3. VALID TIMESTAMPS:
   - startTime must be >= 0.
   - endTime MUST be strictly greater than startTime (at least 3 seconds long).
   - Segments must not overlap for the same category.

OUTPUT FORMAT:
Return ONLY valid JSON matching this structure:
{
  "segments": [
    {
      "startTime": 0,
      "endTime": 22,
      "category": "filler",
      "label": "Opening Intro & Title Credits"
    },
    {
      "startTime": 920,
      "endTime": 1040,
      "category": "filler",
      "label": "Host Presenter Introduction"
    }
  ]
}
If no matching content: {"segments": []}`;
  const userPrompt = `Platform: ${platform}
Video ID: ${videoId}
Video Title: "${videoTitle || videoId}"

Analyze this video and provide exact skip segments for ALL skippable categories: [filler, gore, horror, nsfw].
If there is no content to skip, return {"segments": []}.`;
  let responseText = "";
  const provider = aiSettings.provider || "gemini";
  if (provider === "gemini") {
    const model = aiSettings.model || "gemini-2.5-flash";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(aiSettings.apiKey)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `${systemPrompt}

${userPrompt}` }] }],
        generationConfig: { responseMimeType: "application/json", maxOutputTokens: 2048 }
      })
    });
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson?.error?.message || `Gemini API HTTP ${res.status}`);
    }
    const data = await res.json();
    responseText = data.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
  } else if (provider === "groq") {
    const model = aiSettings.model || "llama-3.3-70b-versatile";
    const url = "https://api.groq.com/openai/v1/chat/completions";
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${aiSettings.apiKey}`
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt }
        ],
        response_format: { type: "json_object" },
        max_tokens: 2048
      })
    });
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson?.error?.message || `Groq API HTTP ${res.status}`);
    }
    const data = await res.json();
    responseText = data.choices?.[0]?.message?.content || "{}";
  } else if (provider === "anthropic") {
    const model = aiSettings.model || "claude-3-5-haiku-20241022";
    const url = "https://api.anthropic.com/v1/messages";
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": aiSettings.apiKey,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true"
      },
      body: JSON.stringify({
        model,
        max_tokens: 2048,
        system: systemPrompt,
        messages: [{ role: "user", content: userPrompt }]
      })
    });
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson?.error?.message || `Anthropic API HTTP ${res.status}`);
    }
    const data = await res.json();
    responseText = data.content?.[0]?.text || "{}";
  } else if (provider === "openai" || provider === "local") {
    const model = provider === "local" ? aiSettings.customModel || "llama3.2" : aiSettings.model || "gpt-4o-mini";
    const customEndpoint = aiSettings.customEndpoint || "http://localhost:11434/v1";
    const baseUrl = provider === "local" ? customEndpoint.replace(/\/+$/, "") + (customEndpoint.endsWith("/chat/completions") ? "" : "/chat/completions") : "https://api.openai.com/v1/chat/completions";
    const headers = { "Content-Type": "application/json" };
    if (aiSettings.apiKey) headers["Authorization"] = `Bearer ${aiSettings.apiKey}`;
    const res = await fetch(baseUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt }
        ]
      })
    });
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson?.error?.message || `AI API HTTP ${res.status}`);
    }
    const data = await res.json();
    responseText = data.choices?.[0]?.message?.content || "{}";
  }
  let parsed = {};
  try {
    const cleanedText = responseText.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
    parsed = JSON.parse(cleanedText);
  } catch (e) {
    console.error("[StreamShield] AI JSON parse error:", responseText);
    throw new Error("AI returned invalid JSON formatting.");
  }
  const rawSegments = Array.isArray(parsed.segments) ? parsed.segments : [];
  const validSegments = rawSegments.map((s) => ({
    ...s,
    startTime: Number(s.startTime),
    endTime: Number(s.endTime)
  })).filter(
    (s) => !isNaN(s.startTime) && !isNaN(s.endTime) && s.startTime >= 0 && s.endTime > s.startTime && CATEGORY_IDS.includes(s.category)
  );
  const entry = {
    platform,
    videoId,
    title: videoTitle || `AI Filtered ${videoId}`,
    source: "ai",
    segments: validSegments.sort((a, b) => a.startTime - b.startTime)
  };
  await saveAIMap(platform, videoId, entry);
  console.log(`[StreamShield] AI analysis completed for ${platform}:${videoId} via [${provider.toUpperCase()}] \u2014 generated ${validSegments.length} segment(s)`);
  return entry;
}
async function handleGetSkipMap(platform, videoId, videoTitle = "") {
  const maps = loadSkipMaps();
  const customMaps = await getCustomSkipMaps();
  const aiMaps = await getAIMaps();
  const key = `${platform}:${videoId}`;
  const staticEntry = maps[key] ?? null;
  const customEntry = customMaps[key] ?? null;
  let aiEntry = aiMaps[key] ?? null;
  if (!staticEntry && !customEntry && !aiEntry) {
    const aiSettings = await getAISettings();
    if (aiSettings.enabled && aiSettings.apiKey && aiSettings.autoAnalyze) {
      try {
        console.log(`[StreamShield] Auto-triggering AI skip map generation for ${key} ("${videoTitle}")`);
        aiEntry = await analyzeVideoWithAI(platform, videoId, videoTitle);
      } catch (err) {
        console.warn(`[StreamShield] Auto AI analysis failed for ${key}:`, err.message);
      }
    }
  }
  let combinedEntry = null;
  if (staticEntry || customEntry || aiEntry) {
    const base = staticEntry || customEntry || aiEntry;
    const staticSegs = staticEntry?.segments || [];
    const customSegs = customEntry?.segments || [];
    const aiSegs = aiEntry?.segments || [];
    const mergedSegments = [...staticSegs, ...customSegs, ...aiSegs].sort(
      (a, b) => a.startTime - b.startTime
    );
    const deduplicated = deduplicateSegments(mergedSegments);
    combinedEntry = {
      ...base,
      segments: deduplicated
    };
  } else {
    combinedEntry = null;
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
          const { platform, videoId, title } = message;
          if (!platform || !videoId) {
            sendResponse({ error: 'GET_SKIP_MAP requires "platform" and "videoId"' });
            return;
          }
          const result = await handleGetSkipMap(platform, videoId, title);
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
        // ── Test AI API Key ──────────────────────────────────────────────
        case MSG.TEST_AI_KEY: {
          const { apiKey, provider, model, customEndpoint } = message;
          const res = await testAIKey(apiKey, provider, model, customEndpoint);
          sendResponse(res);
          break;
        }
        // ── Analyze Video with AI ────────────────────────────────────────
        case MSG.ANALYZE_WITH_AI: {
          const { platform, videoId, title } = message;
          if (!platform || !videoId) {
            sendResponse({ error: "ANALYZE_WITH_AI requires platform and videoId" });
            return;
          }
          const aiMap = await analyzeVideoWithAI(platform, videoId, title);
          sendResponse({ success: true, skipMap: aiMap });
          break;
        }
        // ── Delete Entire AI Map ─────────────────────────────────────────
        case MSG.DELETE_AI_MAP: {
          const { platform, videoId } = message;
          if (!platform || !videoId) {
            sendResponse({ error: "DELETE_AI_MAP requires platform and videoId" });
            return;
          }
          await deleteAIMap(platform, videoId);
          sendResponse({ success: true });
          break;
        }
        // ── Delete Single AI Segment ─────────────────────────────────────
        case MSG.DELETE_AI_SEGMENT: {
          const { platform, videoId, segmentIndex } = message;
          if (!platform || !videoId || typeof segmentIndex !== "number") {
            sendResponse({ error: "DELETE_AI_SEGMENT requires platform, videoId, and segmentIndex" });
            return;
          }
          const updatedMap = await deleteAISegment(platform, videoId, segmentIndex);
          sendResponse({ success: true, skipMap: updatedMap });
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
