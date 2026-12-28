/**
 * SkipLazier — Segment helpers
 * Pure functions (no browser APIs) shared by the background, popup and content script.
 */

import { CATEGORY_IDS } from './constants.js';

/** Stable identity of a segment, independent of its position in a list. */
export function segmentId(seg) {
  return `${seg.category}:${seg.startTime}-${seg.endTime}`;
}

/**
 * Validate untrusted segments (AI output, imported files) and keep only known fields.
 * @param {Array<Object>} raw
 * @param {number} [duration] - Video length in seconds; segments are clamped to it
 * @returns {Array<Object>} Valid segments sorted by start time
 */
export function sanitizeSegments(raw, duration) {
  if (!Array.isArray(raw)) return [];
  const limit = Number.isFinite(duration) && duration > 0 ? duration : Infinity;

  return raw
    .filter((s) => s && typeof s === 'object' && s.startTime != null && s.endTime != null)
    .map((s) => {
      const seg = {
        startTime: Number(s.startTime),
        endTime: Math.min(Number(s.endTime), limit),
        category: s.category,
      };
      if (s.label) seg.label = String(s.label).slice(0, 200);
      if (s.confidence === 'low') seg.confidence = 'low';
      return seg;
    })
    .filter(
      (s) =>
        Number.isFinite(s.startTime) &&
        Number.isFinite(s.endTime) &&
        s.startTime >= 0 &&
        s.endTime > s.startTime &&
        CATEGORY_IDS.includes(s.category)
    )
    .sort((a, b) => a.startTime - b.startTime);
}

/**
 * Merge overlapping segments of the same category into one.
 * A merged segment is low-confidence only when every part of it is.
 */
export function mergeSegments(segments) {
  const byCategory = {};
  for (const seg of segments || []) (byCategory[seg.category] ||= []).push(seg);

  const merged = [];
  for (const list of Object.values(byCategory)) {
    let current = null;
    for (const seg of [...list].sort((a, b) => a.startTime - b.startTime)) {
      if (current && seg.startTime <= current.endTime) {
        current.endTime = Math.max(current.endTime, seg.endTime);
        if (seg.label && !current.label?.includes(seg.label)) {
          current.label = current.label ? `${current.label} / ${seg.label}` : seg.label;
        }
        if (seg.confidence !== 'low') delete current.confidence;
      } else {
        current = { ...seg };
        merged.push(current);
      }
    }
  }
  return merged.sort((a, b) => a.startTime - b.startTime);
}

/** Append the segments of `extra` that are not already in `base`. */
export function unionSegments(base, extra) {
  const seen = new Set(base.map(segmentId));
  return [...base, ...extra.filter((s) => !seen.has(segmentId(s)))].sort(
    (a, b) => a.startTime - b.startTime
  );
}

/** Extract the JSON object from a model reply that may contain code fences or prose. */
export function parseAIJson(text) {
  const start = String(text || '').indexOf('{');
  const end = String(text || '').lastIndexOf('}');
  if (start === -1 || end <= start) throw new Error('AI returned invalid JSON formatting.');
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    throw new Error('AI returned invalid JSON formatting.');
  }
}

/** Evenly spaced capture times over the whole video, never closer than `interval`. */
export function frameSampleTimes(duration, interval, maxFrames) {
  if (!Number.isFinite(duration) || duration <= 0) return [];
  const count = Math.max(1, Math.min(maxFrames, Math.floor(duration / interval)));
  const step = duration / count;
  return Array.from({ length: count }, (_, i) => Math.round((i + 0.5) * step * 10) / 10);
}

/**
 * Fit a transcript into `maxChars`, keeping the beginning and the end (intros and
 * outros live there) and telling the model which part is missing.
 */
export function fitTranscript(transcript, maxChars) {
  if (transcript.length <= maxChars) return transcript;
  const head = transcript.slice(0, Math.floor(maxChars * 0.7));
  const tail = transcript.slice(-Math.floor(maxChars * 0.3));
  return `${head.slice(0, head.lastIndexOf('\n') + 1 || head.length)}[... middle of the transcript omitted: do not report segments there ...]\n${tail.slice(tail.indexOf('\n') + 1)}`;
}

/** Parse "90", "1:30" or "1:02:03" into seconds (NaN when malformed). */
export function parseTimeToSeconds(value) {
  const text = String(value ?? '').trim();
  if (!/^\d+(:\d{1,2}){0,2}(\.\d+)?$/.test(text)) return NaN;
  return text.split(':').reduce((total, part) => total * 60 + parseFloat(part), 0);
}

/** Format a position as m:ss or h:mm:ss. */
export function formatTimestamp(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/** Format a length of time, e.g. "2h 5m", "14m 32s" or "45s". */
export function formatDuration(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return m ? `${h}h ${m}m` : `${h}h`;
  if (m > 0) return s ? `${m}m ${s}s` : `${m}m`;
  return `${s}s`;
}
