/**
 * SkipLazier — Background Service Worker (MV3)
 *
 * Handles all extension messaging, skip-map lookups, usage tracking,
 * and lifecycle events. Follows MV3 service-worker best practices:
 *   • All event listeners registered synchronously at the top level
 *   • No persistent global state — chrome.storage for anything durable
 *   • ES module imports to load bundled JSON (SW has no DOM)
 *   • IIFE + return true pattern for async message handlers
 */

import { MSG, STORAGE_KEYS, LIMITS, CATEGORY_IDS, SPONSORBLOCK_API, ANALYSIS_CONFIG } from '../shared/constants.js';
import {
  getPreferences,
  setPreferences,
  getUsage,
  incrementUsage,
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
  checkAILimit,
  incrementAIScanUsage,
  importMaps,
  exportMaps,
  getImportedMaps,
  migrateFromLegacyStorage,
  DEFAULT_PREFS,
  browserAPI,
} from '../shared/storage-utils.js';
import {
  fetchSponsorBlockSegments,
  buildAnalysisSystemPrompt,
  buildAnalysisUserPrompt,
  buildGeminiMultimodalBody,
  determineTier,
} from '../shared/analysis-tiers.js';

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
 * Deduplicate and merge overlapping segments, per category.
 * @param {Array<Object>} segments
 * @returns {Array<Object>}
 */
function deduplicateSegments(segments) {
  if (!segments || segments.length <= 1) return segments || [];

  const grouped = {};
  for (const seg of segments) {
    if (!grouped[seg.category]) grouped[seg.category] = [];
    grouped[seg.category].push({ ...seg });
  }

  const deduplicated = [];

  for (const cat in grouped) {
    const catSegs = grouped[cat].sort((a, b) => a.startTime - b.startTime);
    let current = null;

    for (const seg of catSegs) {
      if (!current) {
        current = { ...seg };
      } else if (seg.startTime <= current.endTime) {
        current.endTime = Math.max(current.endTime, seg.endTime);
        if (seg.label && seg.label !== current.label && !current.label?.includes(seg.label)) {
          current.label = current.label ? `${current.label} / ${seg.label}` : seg.label;
        }
      } else {
        deduplicated.push(current);
        current = { ...seg };
      }
    }
    if (current) deduplicated.push(current);
  }

  return deduplicated.sort((a, b) => a.startTime - b.startTime);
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
      const customEndpointFixed = (customEndpoint || '').replace(/\/+$/, '');
      const baseUrl = provider === 'local'
        ? (customEndpointFixed.endsWith('/chat/completions') ? customEndpointFixed : customEndpointFixed + '/chat/completions')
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
 * Enhanced with multi-tier analysis support (subtitles, frames, metadata).
 * @param {string} platform
 * @param {string} videoId
 * @param {string} [videoTitle]
 * @param {Object} [analysisData] - Additional data from content script
 * @param {string} [analysisData.subtitleTranscript] - Formatted subtitle transcript
 * @param {Array<{time: number, data: string}>} [analysisData.frames] - Base64 JPEG frames
 * @param {number} [analysisData.videoDuration] - Video duration in seconds
 * @param {string} [analysisData.channelName] - Channel/creator name
 * @returns {Promise<Object>} Generated SkipMapEntry
 */
async function analyzeVideoWithAI(platform, videoId, videoTitle = '', analysisData = {}) {
  const aiSettings = await getAISettings();
  if (!aiSettings.apiKey && aiSettings.provider !== 'local') {
    throw new Error('AI API Key is missing. Configure it in Extension Popup -> Settings.');
  }

  const { subtitleTranscript, frames, videoDuration, channelName } = analysisData;

  const hasSubtitles = Boolean(subtitleTranscript && subtitleTranscript.length > 10);
  const hasFrames = Boolean(frames && frames.length > 0);

  const tierInfo = determineTier({
    platform,
    hasSubtitles,
    hasFrames,
    framesBlocked: analysisData.framesBlocked || false,
  });

  console.log(`[SkipLazier] AI Analysis Tier ${tierInfo.tier}: ${tierInfo.description}`);
  console.log(`[SkipLazier]   Subtitles: ${hasSubtitles ? 'YES' : 'NO'}, Frames: ${hasFrames ? `YES (${frames?.length})` : 'NO'}`);

  const systemPrompt = buildAnalysisSystemPrompt({ hasSubtitles, hasFrames });
  const userPrompt = buildAnalysisUserPrompt({
    platform,
    videoId,
    videoTitle,
    subtitleTranscript: hasSubtitles ? subtitleTranscript : undefined,
    videoDuration,
    channelName,
  });

  let responseText = '';
  const provider = aiSettings.provider || 'gemini';

  if (provider === 'gemini') {
    const model = aiSettings.model || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(aiSettings.apiKey)}`;

    // Use multimodal body when frames are available
    const body = hasFrames
      ? buildGeminiMultimodalBody(systemPrompt, userPrompt, frames)
      : {
          contents: [{ parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
          generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 4096 },
        };
    
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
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
        max_tokens: 4096,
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
        max_tokens: 4096,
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
    const customEndpointFixed = (aiSettings.customEndpoint || '').replace(/\/+$/, '');
    const baseUrl = provider === 'local'
      ? (customEndpointFixed.endsWith('/chat/completions') ? customEndpointFixed : customEndpointFixed + '/chat/completions')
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
    const cleanedText = responseText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    parsed = JSON.parse(cleanedText);
  } catch (e) {
    console.error('[SkipLazier] AI JSON parse error:', responseText);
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
    analysisTier: tierInfo.tier,
    analysisMethod: tierInfo.method,
    confidence: parsed.confidence || (hasFrames ? 'high' : hasSubtitles ? 'medium' : 'low'),
    segments: validSegments.sort((a, b) => a.startTime - b.startTime),
  };

  await saveAIMap(platform, videoId, entry);
  console.log(`[SkipLazier] AI analysis completed for ${platform}:${videoId} via [${provider.toUpperCase()}] Tier ${tierInfo.tier} — generated ${validSegments.length} segment(s)`);

  return entry;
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
    const text = (count && count > 0) ? String(count) : '';
    await chrome.action.setBadgeText({ text, tabId });
    await chrome.action.setBadgeBackgroundColor({ color: BADGE_COLOR, tabId });
  } catch (err) {
    console.warn('[SkipLazier] Badge error:', err);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Message Handlers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Look up a skip map for a given platform + videoId.
 * Merges static bundled maps, imported maps, custom user maps, and AI maps.
 *
 * @param {string} platform — e.g. "youtube", "netflix"
 * @param {string} videoId  — platform-specific video identifier
 * @param {string} videoTitle
 * @param {number} tabId
 * @returns {Promise<{skipMap: object|null}>}
 */
async function handleGetSkipMap(platform, videoId, videoTitle = '', tabId) {
  const maps = loadSkipMaps();
  const importedMaps = await getImportedMaps();
  const customMaps = await getCustomSkipMaps();
  const aiMaps = await getAIMaps();

  const key = `${platform}:${videoId}`;
  const staticEntry = maps[key] ?? null;
  const importedEntry = importedMaps[key] ?? null;
  const customEntry = customMaps[key] ?? null;
  let aiEntry = aiMaps[key] ?? null;

  // Tier 1: Check SponsorBlock for YouTube
  if (platform === 'youtube' && videoId && !staticEntry && !importedEntry && !customEntry && !aiEntry) {
    try {
      console.log(`[SkipLazier] Tier 1: Checking SponsorBlock for youtube:${videoId}`);
      const sbResult = await fetchSponsorBlockSegments(videoId);
      if (sbResult.success && sbResult.segments.length > 0) {
        console.log(`[SkipLazier] SponsorBlock returned ${sbResult.segments.length} segment(s)`);
        // Store as AI map so it persists
        aiEntry = {
          platform,
          videoId,
          title: videoTitle || videoId,
          source: 'sponsorblock',
          analysisTier: 1,
          analysisMethod: 'community',
          confidence: 'high',
          segments: sbResult.segments,
        };
        await saveAIMap(platform, videoId, aiEntry);
      }
    } catch (err) {
      console.warn(`[SkipLazier] SponsorBlock lookup failed:`, err.message);
    }
  }

  // Tier 2-4: AI Analysis (if no data from Tier 1 or bundled maps)
  if (!staticEntry && !importedEntry && !customEntry && !aiEntry) {
    const aiSettings = await getAISettings();
    if (aiSettings.enabled && aiSettings.apiKey && aiSettings.autoAnalyze) {
      const limitInfo = await checkAILimit();
      if (!limitInfo.aiLimitReached) {
        try {
          console.log(`[SkipLazier] Tier 2-4: Auto-triggering AI analysis for ${key} ("${videoTitle}")`);

          // Request subtitle extraction and frame capture from content script
          let analysisData = { framesBlocked: false };

          if (tabId) {
            try {
              const subtitleResult = await chrome.tabs.sendMessage(tabId, { type: MSG.EXTRACT_SUBTITLES });
              if (subtitleResult?.success) {
                analysisData.subtitleTranscript = subtitleResult.transcript;
                console.log(`[SkipLazier] Extracted ${subtitleResult.count} subtitle entries`);
              }
            } catch (subErr) {
              console.warn('[SkipLazier] Subtitle extraction failed:', subErr.message);
            }

            // Only attempt frame capture for Gemini (vision-capable)
            if (aiSettings.provider === 'gemini') {
              try {
                const frameResult = await chrome.tabs.sendMessage(tabId, {
                  type: MSG.CAPTURE_FRAMES,
                  interval: ANALYSIS_CONFIG.frameInterval,
                  maxFrames: ANALYSIS_CONFIG.maxFrames,
                });
                if (frameResult?.success) {
                  analysisData.frames = frameResult.frames;
                  console.log(`[SkipLazier] Captured ${frameResult.frames.length} video frames`);
                } else if (frameResult?.error) {
                  analysisData.framesBlocked = true;
                  console.log(`[SkipLazier] Frame capture blocked: ${frameResult.error}`);
                }
              } catch (frameErr) {
                analysisData.framesBlocked = true;
                console.warn('[SkipLazier] Frame capture failed:', frameErr.message);
              }
            }
          }

          aiEntry = await analyzeVideoWithAI(platform, videoId, videoTitle, analysisData);
          await incrementAIScanUsage();
        } catch (err) {
          console.warn(`[SkipLazier] Auto AI analysis failed for ${key}:`, err.message);
        }
      } else {
        console.log(`[SkipLazier] Auto AI analysis skipped for ${key}: scan limit reached`);
      }
    }
  }

  let combinedEntry = null;

  if (staticEntry || importedEntry || customEntry || aiEntry) {
    const base = staticEntry || importedEntry || customEntry || aiEntry;
    const staticSegs = staticEntry?.segments || [];
    const importedSegs = importedEntry?.segments || [];
    const customSegs = customEntry?.segments || [];
    const aiSegs = aiEntry?.segments || [];

    const mergedSegments = [...staticSegs, ...importedSegs, ...customSegs, ...aiSegs].sort(
      (a, b) => a.startTime - b.startTime
    );

    const deduplicated = deduplicateSegments(mergedSegments);

    combinedEntry = {
      ...base,
      segments: deduplicated,
    };
  }

  if (tabId) {
    await setTabBadge(tabId, combinedEntry?.segments?.length || 0);
  }

  return { skipMap: combinedEntry };
}

// ─────────────────────────────────────────────────────────────────────────────
// Event Listeners (registered synchronously at the top level — MV3 requirement)
// ─────────────────────────────────────────────────────────────────────────────

chrome.runtime.onInstalled.addListener((details) => {
  (async () => {
    try {
      if (details.reason === 'install') {
        console.log('[SkipLazier] Fresh install — setting default preferences');
        await setPreferences(DEFAULT_PREFS);
      }

      if (details.reason === 'update') {
        console.log(
          `[SkipLazier] Updated from v${details.previousVersion ?? 'unknown'} → v${chrome.runtime.getManifest().version}`
        );
      }

      await migrateFromLegacyStorage();
      loadSkipMaps();
    } catch (error) {
      console.error('[SkipLazier] onInstalled error:', error);
    }
  })();
});

chrome.runtime.onStartup.addListener(() => {
  (async () => {
    try {
      await migrateFromLegacyStorage();
      loadSkipMaps();
    } catch (error) {
      console.error('[SkipLazier] onStartup error:', error);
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
        case MSG.GET_SKIP_MAP: {
          const { platform, videoId, title } = message;
          if (!platform || !videoId) {
            sendResponse({ error: 'GET_SKIP_MAP requires "platform" and "videoId"' });
            return;
          }
          const result = await handleGetSkipMap(platform, videoId, title, sender.tab?.id);
          sendResponse(result);
          break;
        }

        case MSG.INCREMENT_USAGE: {
          const { duration, category } = message;
          const usage = await incrementUsage();
          if (duration > 0) {
            await recordTimeSaved(duration, category);
          }
          sendResponse({ usage });
          break;
        }

        case MSG.CONTENT_READY: {
          console.log(
            `[SkipLazier] Content script ready on tab ${sender.tab?.id} — ${sender.tab?.url}`
          );
          sendResponse({ ack: true });
          break;
        }

        case MSG.OPEN_PREMIUM: {
          await chrome.tabs.create({
            url: 'https://skiplazier.app/upgrade?ref=overlay_cta',
          });
          sendResponse({ success: true });
          break;
        }

        case MSG.SAVE_CUSTOM_SEGMENT: {
          const { platform, videoId, segment } = message;
          if (!platform || !videoId || !segment) {
            sendResponse({ error: 'SAVE_CUSTOM_SEGMENT requires platform, videoId, and segment' });
            return;
          }
          if (typeof segment.startTime !== 'number' || isNaN(segment.startTime) || segment.startTime < 0) {
            sendResponse({ error: 'Validation failed: startTime must be a number >= 0' });
            return;
          }
          if (typeof segment.endTime !== 'number' || isNaN(segment.endTime) || segment.endTime <= segment.startTime) {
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

        case MSG.GET_TIME_SAVED: {
          const stats = await getTimeSaved();
          sendResponse(stats);
          break;
        }

        case MSG.TEST_AI_KEY: {
          const { apiKey, provider, model, customEndpoint } = message;
          const res = await testAIKey(apiKey, provider, model, customEndpoint);
          sendResponse(res);
          break;
        }

        case MSG.ANALYZE_WITH_AI: {
          const { platform, videoId, title } = message;
          if (!platform || !videoId) {
            sendResponse({ error: 'ANALYZE_WITH_AI requires platform and videoId' });
            return;
          }
          const limitInfo = await checkAILimit();
          if (limitInfo.aiLimitReached) {
            sendResponse({ error: 'Free AI scan limit reached for this month.' });
            return;
          }
          try {
            // Gather analysis data from content script
            let analysisData = { framesBlocked: false };
            const aiSettings = await getAISettings();

            // Find the active tab to request data from content script
            const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (activeTab?.id) {
              try {
                const subtitleResult = await chrome.tabs.sendMessage(activeTab.id, { type: MSG.EXTRACT_SUBTITLES });
                if (subtitleResult?.success) {
                  analysisData.subtitleTranscript = subtitleResult.transcript;
                }
              } catch { /* Content script may not be ready */ }

              if (aiSettings.provider === 'gemini') {
                try {
                  const frameResult = await chrome.tabs.sendMessage(activeTab.id, {
                    type: MSG.CAPTURE_FRAMES,
                    interval: ANALYSIS_CONFIG.frameInterval,
                    maxFrames: ANALYSIS_CONFIG.maxFrames,
                  });
                  if (frameResult?.success) {
                    analysisData.frames = frameResult.frames;
                  } else if (frameResult?.error) {
                    analysisData.framesBlocked = true;
                  }
                } catch {
                  analysisData.framesBlocked = true;
                }
              }
            }

            const aiMap = await analyzeVideoWithAI(platform, videoId, title, analysisData);
            await incrementAIScanUsage();
            sendResponse({ success: true, skipMap: aiMap });
          } catch (error) {
            sendResponse({ error: error.message });
          }
          break;
        }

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

        case MSG.IMPORT_MAPS: {
          const { bundle } = message;
          const result = await importMaps(bundle);
          sendResponse(result);
          break;
        }

        case MSG.EXPORT_MAPS: {
          const result = await exportMaps();
          sendResponse(result);
          break;
        }

        default:
          console.warn(`[SkipLazier] Unknown message type: "${message.type}"`);
          sendResponse({ error: `Unknown message type: "${message.type}"` });
      }
    } catch (error) {
      console.error(`[SkipLazier] Error handling "${message.type}":`, error);
      sendResponse({ error: error.message || 'Internal service worker error' });
    }
  })();

  return true;
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== 'local') return;

  if (changes[STORAGE_KEYS.PREFERENCES]) {
    (async () => {
      try {
        const tabs = await chrome.tabs.query({});
        const newPrefs = changes[STORAGE_KEYS.PREFERENCES].newValue;

        for (const tab of tabs) {
          try {
            await chrome.tabs.sendMessage(tab.id, {
              type: MSG.PREFS_UPDATED,
              preferences: newPrefs,
            });
          } catch {
            console.warn(`[SkipLazier] Could not send prefs update to tab ${tab.id}`);
          }
        }
        console.log(`[SkipLazier] Broadcast PREFS_UPDATED to tabs`);
      } catch (error) {
        console.error('[SkipLazier] Error broadcasting preference update:', error);
      }
    })();
  }
});

console.log('[SkipLazier] Service worker initialised');
