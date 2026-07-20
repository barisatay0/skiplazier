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
  getAISettings,
  getAIMaps,
  saveAIMap,
  deleteAIMap,
  deleteAISegment,
  DEFAULT_PREFS,
  browserAPI,
} from '../shared/storage-utils.js';

import skipMapsData from '../data/skip-maps.json';

// ─────────────────────────────────────────────────────────────────────────────
// Skip-Map Storage & Merging
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Return static bundled skip maps (inlined at build time by esbuild).
 * Synchronous and non-blocking — avoids fetch() during SW wake up.
 * @returns {Record<string, object>} The parsed skip-maps keyed by "platform:videoId"
 */
function loadSkipMaps() {
  return skipMapsData || {};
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
// AI Analysis Engine (Gemini / OpenAI API REST Client)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Validate an API key / endpoint connection against the specified provider.
 * @param {string} apiKey
 * @param {string} provider - 'gemini' | 'groq' | 'anthropic' | 'openai' | 'local'
 * @param {string} model
 * @param {string} [customEndpoint]
 * @returns {Promise<{success: boolean, error?: string}>}
 */
async function testAIKey(apiKey, provider = 'gemini', model = 'gemini-2.5-flash', customEndpoint = 'http://localhost:11434/v1') {
  if (!apiKey && provider !== 'local') return { success: false, error: 'API key is empty' };

  try {
    if (provider === 'gemini') {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: 'Respond with JSON: {"status": "ok"}' }] }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson?.error?.message || `HTTP ${res.status} ${res.statusText}`);
      }
      return { success: true };
    }

    if (provider === 'groq') {
      const url = 'https://api.groq.com/openai/v1/chat/completions';
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: model || 'llama-3.3-70b-versatile',
          messages: [{ role: 'user', content: 'Respond with JSON: {"status": "ok"}' }],
          response_format: { type: 'json_object' },
        }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson?.error?.message || `Groq HTTP ${res.status} ${res.statusText}`);
      }
      return { success: true };
    }

    if (provider === 'anthropic') {
      const url = 'https://api.anthropic.com/v1/messages';
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: JSON.stringify({
          model: model || 'claude-3-5-haiku-20241022',
          max_tokens: 100,
          messages: [{ role: 'user', content: 'Respond with JSON: {"status": "ok"}' }],
        }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson?.error?.message || `Anthropic HTTP ${res.status} ${res.statusText}`);
      }
      return { success: true };
    }

    if (provider === 'openai' || provider === 'local') {
      const baseUrl = provider === 'local'
        ? (customEndpoint.replace(/\/+$/, '') + (customEndpoint.endsWith('/chat/completions') ? '' : '/chat/completions'))
        : 'https://api.openai.com/v1/chat/completions';

      const headers = { 'Content-Type': 'application/json' };
      if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;

      const res = await fetch(baseUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: model || 'gpt-4o-mini',
          messages: [{ role: 'user', content: 'Respond with JSON: {"status": "ok"}' }],
        }),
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

/**
 * Generate skip map segments for a video using AI.
 * @param {string} platform
 * @param {string} videoId
 * @param {string} [videoTitle]
 * @returns {Promise<Object>} Generated SkipMapEntry
 */
async function analyzeVideoWithAI(platform, videoId, videoTitle = '') {
  const aiSettings = await getAISettings();
  if (!aiSettings.apiKey && aiSettings.provider !== 'local') {
    throw new Error('AI API Key is missing. Configure it in Extension Popup -> Settings.');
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

  let responseText = '';
  const provider = aiSettings.provider || 'gemini';

  if (provider === 'gemini') {
    const model = aiSettings.model || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(aiSettings.apiKey)}`;
    
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
        generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 2048 },
      }),
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson?.error?.message || `Gemini API HTTP ${res.status}`);
    }

    const data = await res.json();
    responseText = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
  } else if (provider === 'groq') {
    const model = aiSettings.model || 'llama-3.3-70b-versatile';
    const url = 'https://api.groq.com/openai/v1/chat/completions';

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${aiSettings.apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        response_format: { type: 'json_object' },
        max_tokens: 2048,
      }),
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson?.error?.message || `Groq API HTTP ${res.status}`);
    }

    const data = await res.json();
    responseText = data.choices?.[0]?.message?.content || '{}';
  } else if (provider === 'anthropic') {
    const model = aiSettings.model || 'claude-3-5-haiku-20241022';
    const url = 'https://api.anthropic.com/v1/messages';

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': aiSettings.apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model,
        max_tokens: 2048,
        system: systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
      }),
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson?.error?.message || `Anthropic API HTTP ${res.status}`);
    }

    const data = await res.json();
    responseText = data.content?.[0]?.text || '{}';
  } else if (provider === 'openai' || provider === 'local') {
    const model = provider === 'local' ? (aiSettings.customModel || 'llama3.2') : (aiSettings.model || 'gpt-4o-mini');
    const customEndpoint = aiSettings.customEndpoint || 'http://localhost:11434/v1';
    const baseUrl = provider === 'local'
      ? (customEndpoint.replace(/\/+$/, '') + (customEndpoint.endsWith('/chat/completions') ? '' : '/chat/completions'))
      : 'https://api.openai.com/v1/chat/completions';

    const headers = { 'Content-Type': 'application/json' };
    if (aiSettings.apiKey) headers['Authorization'] = `Bearer ${aiSettings.apiKey}`;

    const res = await fetch(baseUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson?.error?.message || `AI API HTTP ${res.status}`);
    }

    const data = await res.json();
    responseText = data.choices?.[0]?.message?.content || '{}';
  }

  let parsed = {};
  try {
    // Strip markdown codeblocks if AI wrapped response in ```json ... ```
    const cleanedText = responseText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    parsed = JSON.parse(cleanedText);
  } catch (e) {
    console.error('[StreamShield] AI JSON parse error:', responseText);
    throw new Error('AI returned invalid JSON formatting.');
  }

  const rawSegments = Array.isArray(parsed.segments) ? parsed.segments : [];
  const validSegments = rawSegments
    .map((s) => ({
      ...s,
      startTime: Number(s.startTime),
      endTime: Number(s.endTime),
    }))
    .filter(
      (s) =>
        !isNaN(s.startTime) &&
        !isNaN(s.endTime) &&
        s.startTime >= 0 &&
        s.endTime > s.startTime &&
        CATEGORY_IDS.includes(s.category)
    );

  const entry = {
    platform,
    videoId,
    title: videoTitle || `AI Filtered ${videoId}`,
    source: 'ai',
    segments: validSegments.sort((a, b) => a.startTime - b.startTime),
  };

  await saveAIMap(platform, videoId, entry);
  console.log(`[StreamShield] AI analysis completed for ${platform}:${videoId} via [${provider.toUpperCase()}] — generated ${validSegments.length} segment(s)`);

  return entry;
}

// ─────────────────────────────────────────────────────────────────────────────
// Message Handlers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Look up a skip map for a given platform + videoId and optionally enforce
 * episode limits for series content. Merges static bundled maps, custom user maps, and AI maps.
 *
 * @param {string} platform — e.g. "youtube", "netflix"
 * @param {string} videoId  — platform-specific video identifier
 * @returns {Promise<{skipMap: object|null, episodeLimitReached: boolean}>}
 */
async function handleGetSkipMap(platform, videoId, videoTitle = '') {
  const maps = loadSkipMaps();
  const customMaps = await getCustomSkipMaps();
  const aiMaps = await getAIMaps();

  const key = `${platform}:${videoId}`;
  const staticEntry = maps[key] ?? null;
  const customEntry = customMaps[key] ?? null;
  let aiEntry = aiMaps[key] ?? null;

  // If no map exists yet, and AI skipping + autoAnalyze is enabled with an API key, trigger AI analysis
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

  // Combine static, custom, and AI segments
  let combinedEntry = null;

  if (staticEntry || customEntry || aiEntry) {
    const base = staticEntry || customEntry || aiEntry;
    const staticSegs = staticEntry?.segments || [];
    const customSegs = customEntry?.segments || [];
    const aiSegs = aiEntry?.segments || [];

    const mergedSegments = [...staticSegs, ...customSegs, ...aiSegs].sort(
      (a, b) => a.startTime - b.startTime
    );

    // Deduplicate overlapping segments with identical category
    const deduplicated = deduplicateSegments(mergedSegments);

    combinedEntry = {
      ...base,
      segments: deduplicated,
    };
  } else {
    combinedEntry = null;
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
      loadSkipMaps();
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
      loadSkipMaps();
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
            sendResponse({ error: 'ANALYZE_WITH_AI requires platform and videoId' });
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
            sendResponse({ error: 'DELETE_AI_MAP requires platform and videoId' });
            return;
          }
          await deleteAIMap(platform, videoId);
          sendResponse({ success: true });
          break;
        }

        // ── Delete Single AI Segment ─────────────────────────────────────
        case MSG.DELETE_AI_SEGMENT: {
          const { platform, videoId, segmentIndex } = message;
          if (!platform || !videoId || typeof segmentIndex !== 'number') {
            sendResponse({ error: 'DELETE_AI_SEGMENT requires platform, videoId, and segmentIndex' });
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
