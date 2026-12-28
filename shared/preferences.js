/**
 * SkipLazier — What to do with each category, and rules per channel or site.
 */
import { CATEGORY_IDS, DEFAULT_PREFS } from './constants.js';

/** Everything the player can do with a segment. */
export const ACTIONS = ['skip', 'ask', 'fast', 'mute', 'hide', 'off'];

/**
 * Fill in defaults. Up to version 2.1 a category was on or off, with one skip mode and
 * one mute switch for all of them; those settings are translated.
 */
export function normalizePrefs(raw = {}) {
  const { skipMode, muteJumpscares, ...rest } = raw || {};
  const prefs = { ...DEFAULT_PREFS, ...rest };
  for (const id of CATEGORY_IDS) {
    if (prefs[id] === true) prefs[id] = skipMode === 'prompt' ? 'ask' : 'skip';
    else if (prefs[id] === false) prefs[id] = muteJumpscares && (id === 'gore' || id === 'horror') ? 'mute' : 'off';
    else if (!ACTIONS.includes(prefs[id])) prefs[id] = DEFAULT_PREFS[id];
  }
  // Settings from an earlier version: this is not a new user
  if (skipMode !== undefined) prefs.onboarded = true;
  return prefs;
}

/** The action for a segment: its own one, or that of its category. */
export function actionFor(seg, prefs) {
  return seg.action || prefs[seg.category] || 'off';
}

/** Segments that follow from "skip the first/last seconds" of a channel or site. */
export function trimSegments(rule, duration) {
  const segments = [];
  if (!rule || !Number.isFinite(duration)) return segments;
  const { start = 0, end = 0, label } = rule;
  // Never trim a video that would have little left, such as a short clip
  if (start + end > duration / 2) return segments;
  if (start > 0) segments.push({ startTime: 0, endTime: start, category: 'intro', label, action: 'skip' });
  if (end > 0) segments.push({ startTime: duration - end, endTime: duration, category: 'outro', label, action: 'skip' });
  return segments;
}
