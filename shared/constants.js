/**
 * StreamShield — Shared Constants
 * Central source of truth for categories, message types, storage keys, and limits.
 */

/** Skip categories with display metadata */
export const CATEGORIES = {
  filler: {
    id: 'filler',
    label: 'Filler & Fluff',
    description: 'Boring dialogues, slow pacing, scenes that don\'t advance the plot',
    icon: '💤',
    color: '#8B8FE8',
    defaultEnabled: true,
  },
  gore: {
    id: 'gore',
    label: 'Gore & Graphic Violence',
    description: 'Bloody scenes, body horror, graphic injuries',
    icon: '🩸',
    color: '#E85D5D',
    defaultEnabled: false,
  },
  horror: {
    id: 'horror',
    label: 'Horror & Jumpscares',
    description: 'Sudden scary audio/visual triggers, screaming, tension peaks',
    icon: '👻',
    color: '#E8A84C',
    defaultEnabled: false,
  },
  nsfw: {
    id: 'nsfw',
    label: 'NSFW / Explicit Content',
    description: 'Highly intimate or explicit scenes',
    icon: '🔞',
    color: '#D94FB3',
    defaultEnabled: false,
  },
};

/** All category IDs as an array */
export const CATEGORY_IDS = Object.keys(CATEGORIES);

/** Message types for chrome.runtime messaging */
export const MSG = {
  GET_SKIP_MAP: 'GET_SKIP_MAP',
  CHECK_USAGE: 'CHECK_USAGE',
  INCREMENT_USAGE: 'INCREMENT_USAGE',
  LIMIT_REACHED: 'LIMIT_REACHED',
  CONTENT_READY: 'CONTENT_READY',
  PREFS_UPDATED: 'PREFS_UPDATED',
  OPEN_PREMIUM: 'OPEN_PREMIUM',
  SAVE_CUSTOM_SEGMENT: 'SAVE_CUSTOM_SEGMENT',
  DELETE_CUSTOM_SEGMENT: 'DELETE_CUSTOM_SEGMENT',
  GET_TIME_SAVED: 'GET_TIME_SAVED',
};

/** Default preferences */
export const DEFAULT_PREFS = {
  enabled: true,
  filler: true,
  gore: false,
  horror: false,
  nsfw: false,
  skipMode: 'auto', // 'auto' | 'prompt'
  muteJumpscares: false,
  theme: 'dark',
};

/** Storage keys */
export const STORAGE_KEYS = {
  PREFERENCES: 'streamshield_preferences',
  USAGE: 'streamshield_usage',
  PREMIUM: 'streamshield_premium',
  EPISODES_WATCHED: 'streamshield_episodes',
  TIME_SAVED: 'streamshield_time_saved',
  CUSTOM_MAPS: 'streamshield_custom_maps',
};

/** Skip modes */
export const SKIP_MODES = {
  AUTO: 'auto',
  PROMPT: 'prompt',
};

/** Freemium limits */
export const LIMITS = {
  FREE_SKIPS_PER_MONTH: 15,
  FREE_EPISODES_PER_SERIES: 2,
};

/** Supported platform hostnames */
export const PLATFORMS = {
  NETFLIX: 'netflix.com',
  YOUTUBE: 'youtube.com',
};
