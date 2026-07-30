/**
 * SkipLazier — Multi-Tier Analysis Engine
 * ===========================================================================
 * Implements a 4-tier waterfall analysis strategy:
 *   Tier 1: Community databases (SponsorBlock, bundled maps)
 *   Tier 2: Subtitle/caption extraction → AI transcript analysis
 *   Tier 3: Canvas frame capture → Gemini Vision multimodal analysis
 *   Tier 4: Enhanced text-only AI analysis (metadata-enriched fallback)
 * ===========================================================================
 */

import {
  SPONSORBLOCK_API,
  ANALYSIS_CONFIG,
  CATEGORY_IDS,
} from './constants.js';

// ─────────────────────────────────────────────────────────────────────────────
// Tier 1: Community Databases (SponsorBlock for YouTube)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Fetch skip segments from SponsorBlock for a YouTube video.
 * @param {string} videoId - YouTube video ID
 * @returns {Promise<{success: boolean, segments: Array, source: string}>}
 */
export async function fetchSponsorBlockSegments(videoId) {
  try {
    const categories = JSON.stringify([
      'sponsor', 'intro', 'outro', 'selfpromo', 'interaction', 'preview',
      'music_offtopic', 'filler'
    ]);
    const url = `${SPONSORBLOCK_API}/skipSegments?videoID=${encodeURIComponent(videoId)}&categories=${encodeURIComponent(categories)}`;

    const res = await fetch(url, {
      method: 'GET',
      headers: { 'Accept': 'application/json' },
    });

    if (res.status === 404) {
      // No segments found for this video — normal case
      return { success: false, segments: [], source: 'sponsorblock' };
    }

    if (!res.ok) {
      console.warn(`[SkipLazier] SponsorBlock API HTTP ${res.status}`);
      return { success: false, segments: [], source: 'sponsorblock' };
    }

    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) {
      return { success: false, segments: [], source: 'sponsorblock' };
    }

    const mapped = data
      .map((seg) => {
        const mappedCategory = ANALYSIS_CONFIG.sponsorBlockCategoryMap[seg.category];
        if (!mappedCategory || !CATEGORY_IDS.includes(mappedCategory)) return null;

        return {
          startTime: Math.round(seg.segment[0]),
          endTime: Math.round(seg.segment[1]),
          category: mappedCategory,
          label: `${seg.category} (SponsorBlock)`,
          source: 'sponsorblock',
        };
      })
      .filter(Boolean)
      .filter((s) => s.endTime > s.startTime && s.startTime >= 0);

    return {
      success: mapped.length > 0,
      segments: mapped,
      source: 'sponsorblock',
    };
  } catch (err) {
    console.warn('[SkipLazier] SponsorBlock fetch error:', err.message);
    return { success: false, segments: [], source: 'sponsorblock' };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Tier 2 & 3: AI Analysis with Subtitles and/or Frames
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Build the system prompt for AI analysis.
 * @param {Object} options
 * @param {boolean} options.hasSubtitles - Whether subtitle transcript is included
 * @param {boolean} options.hasFrames - Whether video frames are included
 * @returns {string}
 */
export function buildAnalysisSystemPrompt({ hasSubtitles = false, hasFrames = false } = {}) {
  const inputDescription = [];
  if (hasFrames) inputDescription.push('video frames captured at regular intervals');
  if (hasSubtitles) inputDescription.push('a timestamped subtitle/caption transcript');
  if (inputDescription.length === 0) inputDescription.push('the video title and metadata');

  return `You are SkipLazier AI, a high-precision video content analysis engine.
Your task is to identify exact timestamp intervals (in seconds) for sensitive or skippable content categories in the provided video.

You have been provided: ${inputDescription.join(' and ')}.

Target categories to evaluate: [filler, intro, outro, recap, sponsor, gore, horror, nsfw].

CATEGORY DEFINITIONS:
- "filler": Boring dialogues, slow pacing, scenes that don't advance the plot, non-narrative padding, host monologues.
- "intro": Opening credits, theme songs, title sequences, channel intros.
- "outro": End credits, post-credit scenes, closing sequences.
- "recap": "Previously on..." recaps and episode summaries.
- "sponsor": Sponsored segments, ad reads, product placements, subscribe reminders.
- "gore": Graphic violence, blood, dismemberment, open wounds, body horror.
- "horror": Sudden loud audio/visual jumpscares, screamers, terrifying creature pop-ups, intense tension peaks.
- "nsfw": Nudity, explicit sexual scenes, adult humor, highly intimate or explicit scenes.

GENERIC FORMAT GUIDELINES:
1. MUSIC VIDEOS & SONGS:
- Pre-song skits (~0s to ~30s) -> mark as "intro" or "filler".
- Post-song credits -> mark as "outro".
2. FEATURE-LENGTH CINEMA FILMS:
- Identify Opening Studio Logos & Title Credits (~0s to ~120s) -> "intro".
- End Credits (~last 2-5 minutes) -> "outro".
- Do NOT invent fake mid-movie filler segments.
3. MULTI-SKETCH SHOWS & TV VARIETY EPISODES:
- Opening theme intros -> "intro".
- Sponsor ads -> "sponsor".
- Closing credit roll -> "outro".
${hasSubtitles ? `
SUBTITLE ANALYSIS INSTRUCTIONS:
- Use the timestamped transcript to identify dialogue patterns that indicate segment boundaries.
- "Previously on..." or recap dialogue at the start -> "recap".
- Sponsor mentions ("brought to you by", "use code", "check out") -> "sponsor".
- Outro dialogue ("thanks for watching", "subscribe", "see you next time") -> "outro".
- Use subtitle timestamps to determine precise segment boundaries.
` : ''}${hasFrames ? `
VISUAL ANALYSIS INSTRUCTIONS:
- Analyze the provided video frames for visual content classification.
- Look for title cards, credit rolls, sponsor logos, graphic content, etc.
- Correlate visual changes with content boundaries.
- Use frame timestamps to determine segment boundaries.
` : ''}
CRITICAL PRECISION RULES:
1. Base your analysis on the actual content provided (${inputDescription.join(', ')}).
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
      "category": "intro",
      "label": "Opening Intro & Title Credits"
    }
  ],
  "analysisMethod": "${hasFrames ? 'visual+text' : hasSubtitles ? 'subtitle' : 'metadata'}",
  "confidence": "high|medium|low"
}
If no matching content: {"segments": [], "analysisMethod": "${hasFrames ? 'visual+text' : hasSubtitles ? 'subtitle' : 'metadata'}", "confidence": "low"}`;
}

/**
 * Build the user prompt with all available context.
 * @param {Object} options
 * @param {string} options.platform
 * @param {string} options.videoId
 * @param {string} options.videoTitle
 * @param {string} [options.subtitleTranscript] - Formatted subtitle text with timestamps
 * @param {number} [options.videoDuration] - Video duration in seconds
 * @param {string} [options.channelName] - Channel/creator name
 * @param {string} [options.chapters] - Chapter markers if available
 * @returns {string}
 */
export function buildAnalysisUserPrompt({
  platform,
  videoId,
  videoTitle,
  subtitleTranscript,
  videoDuration,
  channelName,
  chapters,
}) {
  let prompt = `Platform: ${platform}
Video ID: ${videoId}
Video Title: "${videoTitle || videoId}"\n`;

  if (channelName) prompt += `Channel/Creator: ${channelName}\n`;
  if (videoDuration) prompt += `Video Duration: ${Math.round(videoDuration)} seconds (${formatDuration(videoDuration)})\n`;
  if (chapters) prompt += `\nChapter Markers:\n${chapters}\n`;

  if (subtitleTranscript) {
    // Truncate to ~8000 chars to stay within token limits
    const truncated = subtitleTranscript.length > 8000
      ? subtitleTranscript.slice(0, 8000) + '\n... [transcript truncated]'
      : subtitleTranscript;
    prompt += `\nSubtitle Transcript:\n${truncated}\n`;
  }

  prompt += `\nAnalyze this video and provide exact skip segments for ALL skippable categories: [filler, intro, outro, recap, sponsor, gore, horror, nsfw].
If there is no content to skip, return {"segments": []}.`;

  return prompt;
}

/**
 * Build Gemini API request body for multimodal analysis (text + frames).
 * @param {string} systemPrompt
 * @param {string} userPrompt
 * @param {Array<{time: number, data: string}>} [frames] - Base64 JPEG frames
 * @returns {Object} Request body for Gemini generateContent API
 */
export function buildGeminiMultimodalBody(systemPrompt, userPrompt, frames = []) {
  const parts = [
    { text: `${systemPrompt}\n\n${userPrompt}` },
  ];

  // Add frame images as inline data
  if (frames && frames.length > 0) {
    parts.push({ text: `\n\nThe following ${frames.length} video frames are captured at regular intervals:` });
    for (const frame of frames) {
      parts.push({
        text: `[Frame at ${formatDuration(frame.time)}]`,
      });
      parts.push({
        inline_data: {
          mime_type: 'image/jpeg',
          data: frame.data,  // base64 without data URI prefix
        },
      });
    }
  }

  return {
    contents: [{ parts }],
    generationConfig: {
      responseMimeType: 'application/json',
      maxOutputTokens: 4096,
    },
  };
}

/**
 * Determine which analysis tier to use based on available data.
 * @param {Object} options
 * @param {string} options.platform
 * @param {boolean} options.hasSubtitles
 * @param {boolean} options.hasFrames
 * @param {boolean} options.framesBlocked - True if DRM/CORS blocked frame capture
 * @returns {{ tier: number, method: string, description: string }}
 */
export function determineTier({ platform, hasSubtitles, hasFrames, framesBlocked }) {
  if (hasFrames && hasSubtitles) {
    return { tier: 3, method: 'visual+subtitle', description: 'Frame capture + subtitle AI analysis' };
  }
  if (hasFrames) {
    return { tier: 3, method: 'visual', description: 'Frame capture AI analysis' };
  }
  if (hasSubtitles) {
    return { tier: 2, method: 'subtitle', description: 'Subtitle transcript AI analysis' };
  }
  return {
    tier: 4,
    method: 'metadata',
    description: framesBlocked
      ? 'Enhanced text-only AI analysis (DRM-protected content)'
      : 'Enhanced text-only AI analysis (no subtitles/frames available)',
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Format seconds into human-readable duration string.
 * @param {number} seconds
 * @returns {string}
 */
function formatDuration(seconds) {
  if (!seconds || isNaN(seconds)) return '0:00';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}
