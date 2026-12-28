/**
 * SkipLazier — Multi-Tier Analysis Engine
 * ===========================================================================
 * Implements a 4-tier waterfall analysis strategy:
 *   Tier 1: Community databases (SponsorBlock, bundled maps)
 *   Tier 2: Subtitle/caption extraction → AI transcript analysis
 *   Tier 3: Canvas frame capture → vision model analysis (manual scans)
 *   Tier 4: Enhanced text-only AI analysis (metadata-enriched fallback)
 * ===========================================================================
 */

import { SPONSORBLOCK_API, ANALYSIS_CONFIG } from './constants.js';
import { sanitizeSegments, formatTimestamp } from './segments.js';

// ─────────────────────────────────────────────────────────────────────────────
// Tier 1: Community Databases (SponsorBlock for YouTube)
// ─────────────────────────────────────────────────────────────────────────────

/** What SponsorBlock's own categories mean, shown next to a segment */
export const SPONSORBLOCK_LABELS = {
  sponsor: 'Paid promotion',
  selfpromo: 'Self-promotion',
  interaction: 'Reminder to like or subscribe',
  intro: 'Intro animation or pause',
  outro: 'End cards or credits',
  preview: 'Preview or recap',
  filler: 'Off-topic part',
  music_offtopic: 'Part without music',
};

/**
 * Fetch skip segments from SponsorBlock for a YouTube video.
 * Only the first 4 characters of the video ID's SHA-256 hash are sent, so the
 * service never learns which video is being watched.
 * @param {string} videoId - YouTube video ID
 * @returns {Promise<Array<Object>>} Segments (empty when the video is unknown)
 * @throws when the service cannot be reached, so callers do not cache the miss
 */
export async function fetchSponsorBlockSegments(videoId) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(videoId));
  const prefix = Array.from(new Uint8Array(digest).slice(0, 2), (b) => b.toString(16).padStart(2, '0')).join('');
  const categoryMap = ANALYSIS_CONFIG.sponsorBlockCategoryMap;
  const categories = encodeURIComponent(JSON.stringify(Object.keys(categoryMap)));

  const res = await fetch(`${SPONSORBLOCK_API}/skipSegments/${prefix}?categories=${categories}`, {
    signal: AbortSignal.timeout(6000),
  });
  if (res.status === 404) return []; // No segments for any video with this prefix
  if (!res.ok) throw new Error(`SponsorBlock HTTP ${res.status}`);

  const data = await res.json();
  const video = Array.isArray(data) ? data.find((v) => v.videoID === videoId) : null;
  return sanitizeSegments(
    (video?.segments || []).map((seg) => ({
      startTime: seg.segment?.[0],
      endTime: seg.segment?.[1],
      category: categoryMap[seg.category],
      label: SPONSORBLOCK_LABELS[seg.category] || seg.category,
    }))
  );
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
${!hasSubtitles && !hasFrames ? `
NO CONTENT AVAILABLE:
- You only have the title and metadata. Report a segment only if you actually know this exact video and its timing.
- Never guess timestamps from the title or from what is typical for the genre. An empty list is the correct answer when unsure.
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
  if (videoDuration) prompt += `Video Duration: ${Math.round(videoDuration)} seconds (${formatTimestamp(videoDuration)})\n`;
  if (chapters) prompt += `\nChapter Markers:\n${chapters}\n`;

  if (subtitleTranscript) {
    prompt += `\nSubtitle Transcript ([m:ss] text):\n${subtitleTranscript}\n`;
  }

  prompt += `\nAnalyze this video and provide exact skip segments for ALL skippable categories: [filler, intro, outro, recap, sponsor, gore, horror, nsfw].
If there is no content to skip, return {"segments": []}.`;

  return prompt;
}

/**
 * Determine which analysis tier to use based on available data.
 * @param {Object} options
 * @param {boolean} options.hasSubtitles
 * @param {boolean} options.hasFrames
 * @param {boolean} options.framesBlocked - True if DRM/CORS blocked frame capture
 * @returns {{ tier: number, method: string, description: string }}
 */
export function determineTier({ hasSubtitles, hasFrames, framesBlocked }) {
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
