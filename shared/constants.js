/**
 * SkipLazier — Shared Constants
 * Central source of truth for categories, message types, storage keys, and limits.
 */

/** Skip categories with display metadata */
export const CATEGORIES = {
  filler: {
    id: 'filler',
    label: 'Filler',
    description: 'Slow scenes that don\'t move the plot',
    svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 19 22 12 13 5 13 19"/><polygon points="2 19 11 12 2 5 2 19"/></svg>`,
    color: '#8B8FE8',
  },
  intro: {
    id: 'intro',
    label: 'Intro',
    description: 'Opening credits and theme songs',
    svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18"/><line x1="7" y1="2" x2="7" y2="22"/><line x1="17" y1="2" x2="17" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="2" y1="7" x2="7" y2="7"/><line x1="2" y1="17" x2="7" y2="17"/><line x1="17" y1="7" x2="22" y2="7"/><line x1="17" y1="17" x2="22" y2="17"/></svg>`,
    color: '#4FC3F7',
  },
  outro: {
    id: 'outro',
    label: 'Outro',
    description: 'End credits and closing scenes',
    svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="2"/><line x1="9" y1="2" x2="9" y2="22"/><line x1="15" y1="2" x2="15" y2="22"/></svg>`,
    color: '#78909C',
  },
  recap: {
    id: 'recap',
    label: 'Recap',
    description: '"Previously on…" summaries',
    svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 19 2 12 11 5 11 19"/><polygon points="22 19 13 12 22 5 22 19"/></svg>`,
    color: '#F7CE46',
  },
  sponsor: {
    id: 'sponsor',
    label: 'Sponsor',
    description: 'Ad reads and product placement',
    svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
    color: '#81C784',
  },
  gore: {
    id: 'gore',
    label: 'Gore',
    description: 'Blood and graphic injuries',
    svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>`,
    color: '#E85D5D',
  },
  horror: {
    id: 'horror',
    label: 'Horror',
    description: 'Jumpscares, screaming, tension',
    svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 10h.01M15 10h.01M12 2a8 8 0 0 0-8 8v11l3-3 3 3 2-2 2 2 3-3 3 3V10a8 8 0 0 0-8-8z"/></svg>`,
    color: '#F0883E',
  },
  nsfw: {
    id: 'nsfw',
    label: 'Explicit scenes',
    description: 'Nudity and intimate scenes',
    svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`,
    color: '#D94FB3',
  },
};

/** All category IDs as an array */
export const CATEGORY_IDS = Object.keys(CATEGORIES);

/** Message types for chrome.runtime messaging */
export const MSG = {
  // content script / popup → background
  GET_SKIP_MAP: 'GET_SKIP_MAP',
  AUTO_ANALYZE: 'AUTO_ANALYZE',
  ANALYZE_WITH_AI: 'ANALYZE_WITH_AI',
  RECORD_SKIP: 'RECORD_SKIP',
  UNDO_SKIP: 'UNDO_SKIP',
  CLEAR_BADGE: 'CLEAR_BADGE',
  GET_TAB_URL: 'GET_TAB_URL',
  SAVE_CUSTOM_SEGMENT: 'SAVE_CUSTOM_SEGMENT',
  TEST_AI_KEY: 'TEST_AI_KEY',
  ADD_LIST: 'ADD_LIST',
  // background / popup → content script
  GET_STREAM_INFO: 'GET_STREAM_INFO',
  EXTRACT_SUBTITLES: 'EXTRACT_SUBTITLES',
  CAPTURE_FRAMES: 'CAPTURE_FRAMES',
  JUMP_TO: 'JUMP_TO',
  START_MARK: 'START_MARK',
};

/** Default preferences. Each category holds an action, see shared/preferences.js. */
export const DEFAULT_PREFS = {
  enabled: true,
  filler: 'skip',
  intro: 'skip',
  outro: 'off',
  recap: 'skip',
  sponsor: 'skip',
  gore: 'off',
  horror: 'off',
  nsfw: 'off',
  showTimelineMarkers: true,
  showOverlayUI: true,
  useSkipButtons: true,
  useChapters: true,
  useSponsorBlock: true,
  theme: 'dark',
  language: 'auto', // 'auto' | 'en' | 'tr'
  onboarded: false,
};

/** Default AI settings */
export const DEFAULT_AI_SETTINGS = {
  enabled: false,
  apiKey: '', // key of the selected provider
  apiKeys: {}, // one key per provider, so switching never sends a key to the wrong service
  provider: 'gemini', // 'gemini' | 'groq' | 'anthropic' | 'openai' | 'local'
  model: 'gemini-3.8-flash',
  customEndpoint: 'http://localhost:11434/v1',
  customModel: 'llama3.2',
  autoAnalyze: true,
  autoLimit: 30, // no more automatic scans once this many ran in a month
};

/** Storage keys — prefixed with skiplazier_ */
export const STORAGE_KEYS = {
  PREFERENCES: 'skiplazier_preferences',
  USAGE: 'skiplazier_usage',
  PREMIUM: 'skiplazier_premium',
  EPISODES_WATCHED: 'skiplazier_episodes',
  TIME_SAVED: 'skiplazier_time_saved',
  CUSTOM_MAPS: 'skiplazier_custom_maps',
  AI_SETTINGS: 'skiplazier_ai_settings',
  AI_MAPS: 'skiplazier_ai_maps',
  COLLECTION_META: 'skiplazier_collection_meta',
  IMPORTED_MAPS: 'skiplazier_imported_maps',
  SPONSORBLOCK_CACHE: 'skiplazier_sponsorblock_cache',
  HIDDEN_SEGMENTS: 'skiplazier_hidden_segments',
  SOURCE_RULES: 'skiplazier_source_rules',
  LISTS: 'skiplazier_lists',
  DATA_MIGRATED: 'skiplazier_data_migrated',
};

/** Legacy storage keys for migration */
export const LEGACY_STORAGE_KEYS = {
  PREFERENCES: 'streamshield_preferences',
  USAGE: 'streamshield_usage',
  PREMIUM: 'streamshield_premium',
  EPISODES_WATCHED: 'streamshield_episodes',
  TIME_SAVED: 'streamshield_time_saved',
  CUSTOM_MAPS: 'streamshield_custom_maps',
  AI_SETTINGS: 'streamshield_ai_settings',
  AI_MAPS: 'streamshield_ai_maps',
};

/** Freemium limits */
export const LIMITS = {
  FREE_AI_SCANS_PER_MONTH: 15,
};

/**
 * Paid plans. The store and the license backend do not exist yet, so purchase
 * buttons stay hidden. Set `enabled` to true once the checkout URLs in
 * shared/license.js are live; that also hides the developer controls.
 */
export const PREMIUM_CONFIG = { enabled: false };

/** SponsorBlock API base URL (YouTube only) */
export const SPONSORBLOCK_API = 'https://sponsor.ajay.app/api';

/** Analysis tier configuration */
export const ANALYSIS_CONFIG = {
  /** Minimum seconds between frame captures (frames are spread over the whole video) */
  frameInterval: 5,
  /** Maximum number of frames to capture per analysis */
  maxFrames: 24,
  /** Resolution for captured frames */
  frameWidth: 480,
  frameHeight: 270,
  /** JPEG quality for frame compression (0-1) */
  jpegQuality: 0.6,
  /** Pixel value threshold below which a frame is considered 'black' (DRM) */
  blackFrameThreshold: 10,
  /** SponsorBlock category mapping to SkipLazier categories */
  sponsorBlockCategoryMap: {
    'sponsor': 'sponsor',
    'intro': 'intro',
    'outro': 'outro',
    'selfpromo': 'filler',
    'interaction': 'filler',
    'preview': 'recap',
    'music_offtopic': 'filler',
    'filler': 'filler',
  },
};

/** Subtitle CSS selectors for DRM platforms */
export const SUBTITLE_SELECTORS = {
  netflix: ['.player-timedtext span', '.player-timedtext-text-container span'],
  amazon: ['.atvwebplayersdk-captions-text', '.atvwebplayersdk-captions-overlay span'],
  disney: ['[data-testid="subtitle-text"]', '.subtitle-renderer span'],
  crunchyroll: ['.vilosTextSubtitle span'],
};

/**
 * Platform adapter registry — each entry defines how to detect, extract video IDs,
 * find video elements, find containers, and find scrubber bars for a known platform.
 *
 * The `generic` adapter is always used as the fallback for unknown sites.
 * Order matters — first match wins.
 */
export const PLATFORM_ADAPTERS = [
  {
    id: 'youtube',
    label: 'YouTube',
    hostPatterns: ['youtube.com', 'youtube-nocookie.com', 'youtu.be'],
    extractVideoId: (url) => {
      const u = new URL(url);
      if (u.hostname === 'youtu.be') return u.pathname.slice(1) || null;
      const match = u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]{11})/);
      return match ? match[1] : u.searchParams.get('v') || null;
    },
    videoSelectors: ['#shorts-player video', '#movie_player video', 'video.html5-main-video'],
    containerSelectors: ['#shorts-player', '#movie_player', '.html5-video-player'],
    scrubberSelectors: ['.ytp-progress-bar', '.ytp-progress-bar-container'],
    spaEvents: ['yt-navigate-finish'],
    adSelector: '.ad-showing',
    channelSelector: 'ytd-watch-metadata #channel-name a, #owner #channel-name a',
    titleSelector: 'h1.ytd-watch-metadata',
    titleSuffix: /\s*-\s*YouTube$/i,
  },
  {
    id: 'netflix',
    label: 'Netflix',
    /** Setting video.currentTime crashes the Netflix player; seek through content/netflix-bridge.js */
    seekViaBridge: true,
    drm: true,
    hostPatterns: ['netflix.com'],
    extractVideoId: (url) => {
      const match = new URL(url).pathname.match(/\/watch\/(\d+)/);
      return match ? match[1] : null;
    },
    videoSelectors: ['.watch-video--player-view video', '.NFPlayer video', '[data-uia="player"] video'],
    containerSelectors: ['.watch-video--player-view', '.NFPlayer', '[data-uia="player"]'],
    scrubberSelectors: ['.scrubber-bar-container', '[data-uia="timeline"]', '.nf-player-progress-bar'],
  },
  {
    id: 'amazon',
    label: 'Amazon Prime Video',
    drm: true,
    hostPatterns: ['primevideo.com', /(^|\.)amazon\.(com|co\.uk|de|co\.jp|fr|it|es|ca|in|com\.tr|com\.br|com\.mx|com\.au|nl|se|pl)$/],
    extractVideoId: (url) => {
      const u = new URL(url);
      const match = u.pathname.match(/\/detail\/([^/]+)/);
      if (match) return match[1];
      const gti = u.searchParams.get('gti');
      if (gti) return gti;
      return null;
    },
    videoSelectors: ['.webPlayerElement video', '[class*="webPlayer"] video', '.atvwebplayersdk-overlays-container video'],
    containerSelectors: ['.webPlayerElement', '[class*="webPlayer"]', '.atvwebplayersdk-overlays-container'],
    scrubberSelectors: ['.atvwebplayersdk-timeindicator-bar', '[class*="progressbar"]'],
  },
  {
    id: 'disney',
    label: 'Disney+',
    drm: true,
    hostPatterns: ['disneyplus.com'],
    extractVideoId: (url) => {
      const match = new URL(url).pathname.match(/\/(?:video|play)\/([^/]+)/);
      return match ? match[1] : null;
    },
    videoSelectors: ['[data-testid="media-player"] video', '.btm-media-player video'],
    containerSelectors: ['[data-testid="media-player"]', '.btm-media-player'],
    scrubberSelectors: ['[data-testid="progress-bar"]', '[class*="progress-bar"]'],
  },
  {
    id: 'crunchyroll',
    label: 'Crunchyroll',
    drm: true,
    hostPatterns: ['crunchyroll.com'],
    extractVideoId: (url) => {
      const match = new URL(url).pathname.match(/\/watch\/([^/]+)/);
      return match ? match[1] : null;
    },
    videoSelectors: ['#vilosRoot video', '#player0 video'],
    containerSelectors: ['#vilosRoot', '#player0'],
    scrubberSelectors: [],
  },
  {
    id: 'max',
    label: 'HBO Max',
    drm: true,
    hostPatterns: ['max.com', 'hbomax.com'],
    extractVideoId: (url) => {
      const match = new URL(url).pathname.match(/\/video\/watch\/([\w-]+)/);
      return match ? match[1] : null;
    },
    videoSelectors: ['video'],
    containerSelectors: ['[data-testid="playerContainer"]', '[class*="PlayerContainer"]'],
    scrubberSelectors: [],
  },
  {
    id: 'paramount',
    label: 'Paramount+',
    drm: true,
    hostPatterns: ['paramountplus.com'],
    extractVideoId: (url) => {
      const match = new URL(url).pathname.match(/\/(?:video|movies\/[^/]+)\/([\w-]+)/);
      return match ? match[1] : null;
    },
    videoSelectors: ['video'],
    containerSelectors: ['.video-player', '[class*="video-player"]'],
    scrubberSelectors: [],
  },
  {
    id: 'twitch',
    label: 'Twitch',
    hostPatterns: ['twitch.tv'],
    extractVideoId: (url) => {
      const match = new URL(url).pathname.match(/\/videos\/(\d+)/);
      return match ? match[1] : null;
    },
    videoSelectors: ['.video-player__container video', '[data-a-target="video-player"] video'],
    containerSelectors: ['.video-player__container', '[data-a-target="video-player"]'],
    scrubberSelectors: ['.seekbar-bar', '[data-a-target="player-seekbar"]'],
  },
];

/**
 * Generic fallback adapter — used when no known platform matches.
 * Works on any site or embedded iframe that has a <video> element (e.g. RapidFrame, CloseLoad, Filemoon, JWPlayer, etc.)
 */
export const GENERIC_ADAPTER = {
  id: 'generic',
  label: 'Web Player',
  hostPatterns: [],
  extractVideoId: (url) => {
    try {
      const u = new URL(url);
      const patterns = [
        /\/watch\/([^/?#]+)/,
        /\/video\/([^/?#]+)/,
        /\/embed\/([^/?#]+)/,
        /\/e\/([^/?#]+)/,
        /\/f\/([^/?#]+)/,
        /\/d\/([^/?#]+)/,
        /\/play\/([^/?#]+)/,
        /\/v\/([^/?#]+)/,
        /[?&]v=([^&#]+)/,
        /[?&]id=([^&#]+)/,
        /[?&]file=([^&#]+)/,
        /[?&]url=([^&#]+)/,
      ];
      for (const pattern of patterns) {
        const match = u.href.match(pattern);
        if (match && match[1].length > 2) return `${u.hostname}_${match[1]}`;
      }
      // Fallback: sanitized domain + pathname
      const cleanPath = u.pathname.replace(/\//g, '_').replace(/^_|_$/g, '');
      return cleanPath ? `${u.hostname}_${cleanPath}` : u.hostname;
    } catch {
      return 'generic_video';
    }
  },
  videoSelectors: [
    'video',
    '[class*="player"] video',
    '[id*="player"] video',
    '.jw-video',
    '.vjs-tech',
    '.plyr__video-wrapper video',
  ],
  containerSelectors: [
    '[class*="player-container"]',
    '[class*="player_container"]',
    '[class*="video-container"]',
    '[class*="video_container"]',
    '[id*="player"]',
    '.jwplayer',
    '.video-js',
    '.plyr',
    '.clappr',
  ],
  scrubberSelectors: [
    '.jw-progress',
    '.vjs-progress-control',
    '.plyr__progress',
    '.clappr-seekbar',
    '[class*="progress-bar"]',
    '[class*="progressbar"]',
    '[class*="seekbar"]',
    '[class*="scrubber"]',
    '[class*="timeline"]',
  ],
};

/** Find the adapter for a hostname (exact domain or subdomain); falls back to the generic one. */
export function resolveAdapter(hostname) {
  const matches = (pattern) =>
    pattern instanceof RegExp
      ? pattern.test(hostname)
      : hostname === pattern || hostname.endsWith(`.${pattern}`);
  return PLATFORM_ADAPTERS.find((a) => a.hostPatterns.some(matches)) || GENERIC_ADAPTER;
}
