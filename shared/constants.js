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
    svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 19 22 12 13 5 13 19"/><polygon points="2 19 11 12 2 5 2 19"/></svg>`,
    color: '#8B8FE8',
    defaultEnabled: true,
  },
  gore: {
    id: 'gore',
    label: 'Gore & Graphic Violence',
    description: 'Bloody scenes, body horror, graphic injuries',
    icon: '🩸',
    svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>`,
    color: '#E85D5D',
    defaultEnabled: false,
  },
  horror: {
    id: 'horror',
    label: 'Horror & Jumpscares',
    description: 'Sudden scary audio/visual triggers, screaming, tension peaks',
    icon: '👻',
    svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 10h.01M15 10h.01M12 2a8 8 0 0 0-8 8v11l3-3 3 3 2-2 2 2 3-3 3 3V10a8 8 0 0 0-8-8z"/></svg>`,
    color: '#E8A84C',
    defaultEnabled: false,
  },
  nsfw: {
    id: 'nsfw',
    label: 'NSFW / Explicit Content',
    description: 'Highly intimate or explicit scenes',
    icon: '🔞',
    svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`,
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
  ANALYZE_WITH_AI: 'ANALYZE_WITH_AI',
  TEST_AI_KEY: 'TEST_AI_KEY',
  DELETE_AI_MAP: 'DELETE_AI_MAP',
  DELETE_AI_SEGMENT: 'DELETE_AI_SEGMENT',
};

/** Default preferences (category defaults mirror CATEGORIES[x].defaultEnabled) */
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

/** Default AI settings */
export const DEFAULT_AI_SETTINGS = {
  enabled: false,
  apiKey: '',
  provider: 'gemini', // 'gemini' | 'groq' | 'anthropic' | 'openai' | 'local'
  model: 'gemini-2.5-flash',
  customEndpoint: 'http://localhost:11434/v1',
  customModel: 'llama3.2',
  autoAnalyze: true,
};

/** Storage keys */
export const STORAGE_KEYS = {
  PREFERENCES: 'streamshield_preferences',
  USAGE: 'streamshield_usage',
  PREMIUM: 'streamshield_premium',
  EPISODES_WATCHED: 'streamshield_episodes',
  TIME_SAVED: 'streamshield_time_saved',
  CUSTOM_MAPS: 'streamshield_custom_maps',
  AI_SETTINGS: 'streamshield_ai_settings',
  AI_MAPS: 'streamshield_ai_maps',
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
