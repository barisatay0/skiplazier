/**
 * SkipLazier — Shared Constants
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
  intro: {
    id: 'intro',
    label: 'Intro & Opening Credits',
    description: 'Opening credits, theme songs, title sequences',
    icon: '🎬',
    svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18"/><line x1="7" y1="2" x2="7" y2="22"/><line x1="17" y1="2" x2="17" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="2" y1="7" x2="7" y2="7"/><line x1="2" y1="17" x2="7" y2="17"/><line x1="17" y1="7" x2="22" y2="7"/><line x1="17" y1="17" x2="22" y2="17"/></svg>`,
    color: '#4FC3F7',
    defaultEnabled: false,
  },
  outro: {
    id: 'outro',
    label: 'Outro & End Credits',
    description: 'End credits, post-credit scenes, closing sequences',
    icon: '🔚',
    svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="2"/><line x1="9" y1="2" x2="9" y2="22"/><line x1="15" y1="2" x2="15" y2="22"/></svg>`,
    color: '#78909C',
    defaultEnabled: false,
  },
  recap: {
    id: 'recap',
    label: 'Recap & Previously On',
    description: '"Previously on..." recaps and episode summaries',
    icon: '⏪',
    svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 19 2 12 11 5 11 19"/><polygon points="22 19 13 12 22 5 22 19"/></svg>`,
    color: '#FFB74D',
    defaultEnabled: false,
  },
  sponsor: {
    id: 'sponsor',
    label: 'Sponsor & Ad Reads',
    description: 'Sponsored segments, ad reads, product placements',
    icon: '📢',
    svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
    color: '#81C784',
    defaultEnabled: false,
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
  IMPORT_MAPS: 'IMPORT_MAPS',
  EXPORT_MAPS: 'EXPORT_MAPS',
  EXTRACT_SUBTITLES: 'EXTRACT_SUBTITLES',
  CAPTURE_FRAMES: 'CAPTURE_FRAMES',
  ANALYSIS_TIER_UPDATE: 'ANALYSIS_TIER_UPDATE',
};

/** Default preferences (category defaults mirror CATEGORIES[x].defaultEnabled) */
export const DEFAULT_PREFS = {
  enabled: true,
  filler: true,
  intro: false,
  outro: false,
  recap: false,
  sponsor: false,
  gore: false,
  horror: false,
  nsfw: false,
  skipMode: 'auto', // 'auto' | 'prompt'
  muteJumpscares: false,
  showTimelineMarkers: true,
  showOverlayUI: true,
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

/** Skip modes */
export const SKIP_MODES = {
  AUTO: 'auto',
  PROMPT: 'prompt',
};

/** Freemium limits */
export const LIMITS = {
  FREE_AI_SCANS_PER_MONTH: 15,
};

/** SponsorBlock API base URL (YouTube only) */
export const SPONSORBLOCK_API = 'https://sponsor.ajay.app/api';

/** Analysis tier configuration */
export const ANALYSIS_CONFIG = {
  /** Seconds between frame captures */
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
  generic: ['.captions-text span', '.subtitles span', '.subtitle span', '[class*="caption"] span', '[class*="subtitle"] span'],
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
    hostPatterns: ['youtube.com', 'youtu.be', 'm.youtube.com'],
    extractVideoId: (url) => {
      const u = new URL(url);
      if (u.hostname === 'youtu.be') return u.pathname.slice(1) || null;
      return u.searchParams.get('v') || null;
    },
    videoSelectors: ['#movie_player video', 'video.html5-main-video'],
    containerSelectors: ['#movie_player', '.html5-video-player'],
    scrubberSelectors: ['.ytp-progress-bar', '.ytp-progress-bar-container'],
    spaEvents: ['yt-navigate-finish'],
    titleSelector: 'h1.ytd-watch-metadata',
    titleSuffix: /\s*-\s*YouTube$/i,
  },
  {
    id: 'netflix',
    label: 'Netflix',
    hostPatterns: ['netflix.com'],
    extractVideoId: (url) => {
      const match = new URL(url).pathname.match(/\/watch\/(\d+)/);
      return match ? match[1] : null;
    },
    videoSelectors: ['.watch-video--player-view video', '.NFPlayer video', '[data-uia="player"] video'],
    containerSelectors: ['.watch-video--player-view', '.NFPlayer', '[data-uia="player"]'],
    scrubberSelectors: ['.scrubber-bar-container', '[data-uia="timeline"]', '.nf-player-progress-bar'],
    spaEvents: [],
    usePollNavigation: true,
    titleSelector: null,
    titleSuffix: null,
  },
  {
    id: 'amazon',
    label: 'Amazon Prime Video',
    hostPatterns: ['primevideo.com', 'amazon.com'],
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
    spaEvents: [],
    usePollNavigation: true,
    titleSelector: null,
    titleSuffix: null,
  },
  {
    id: 'disney',
    label: 'Disney+',
    hostPatterns: ['disneyplus.com'],
    extractVideoId: (url) => {
      const match = new URL(url).pathname.match(/\/video\/([^/]+)/);
      return match ? match[1] : null;
    },
    videoSelectors: ['[data-testid="media-player"] video', '.btm-media-player video'],
    containerSelectors: ['[data-testid="media-player"]', '.btm-media-player'],
    scrubberSelectors: ['[data-testid="progress-bar"]', '[class*="progress-bar"]'],
    spaEvents: [],
    usePollNavigation: true,
    titleSelector: null,
    titleSuffix: null,
  },
  {
    id: 'crunchyroll',
    label: 'Crunchyroll',
    hostPatterns: ['crunchyroll.com'],
    extractVideoId: (url) => {
      const match = new URL(url).pathname.match(/\/watch\/([^/]+)/);
      return match ? match[1] : null;
    },
    videoSelectors: ['#vilosRoot video', '#player0 video'],
    containerSelectors: ['#vilosRoot', '#player0'],
    scrubberSelectors: [],
    spaEvents: [],
    usePollNavigation: true,
    titleSelector: null,
    titleSuffix: null,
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
    spaEvents: [],
    usePollNavigation: true,
    titleSelector: null,
    titleSuffix: null,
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
        if (match && match[1] && match[1].length > 2) return match[1];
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
    'input[type="range"]',
  ],
  spaEvents: [],
  usePollNavigation: true,
  titleSelector: null,
  titleSuffix: null,
};
