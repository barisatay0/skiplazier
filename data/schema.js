/**
 * SkipLazier — Data Schemas & JSDoc Type Definitions
 */

/**
 * @typedef {Object} SkipSegment
 * @property {number} startTime - Start timestamp in seconds
 * @property {number} endTime - End timestamp in seconds
 * @property {'filler'|'intro'|'outro'|'recap'|'sponsor'|'gore'|'horror'|'nsfw'} category - Category identifier
 * @property {string} [label] - Optional display label or scene description
 * @property {'low'} [confidence] - Set on AI guesses; the player asks before skipping
 */

/**
 * @typedef {Object} SkipMapEntry
 * @property {string} platform - Platform identifier (e.g. "youtube", "netflix", "generic", etc.)
 * @property {string} videoId - Platform specific video ID
 * @property {string} [title] - Video title
 * @property {string} [seriesId] - Series ID for TV shows
 * @property {number} [episode] - Episode number
 * @property {Array<SkipSegment>} segments - Array of skip segments
 */

/** @typedef {'skip'|'ask'|'fast'|'mute'|'hide'|'off'} SegmentAction - See shared/preferences.js */

/**
 * @typedef {Object} SourceRule - For one channel or site
 * @property {string} label - Name of the channel or site
 * @property {boolean} [off] - Never skip here
 * @property {number} [start] - Always skip this many seconds at the start
 * @property {number} [end] - Always skip this many seconds at the end
 */

/**
 * @typedef {Object} UserPreferences
 * @property {boolean} enabled - Master enable toggle
 * @property {SegmentAction} filler
 * @property {SegmentAction} intro
 * @property {SegmentAction} outro
 * @property {SegmentAction} recap
 * @property {SegmentAction} sponsor
 * @property {SegmentAction} gore
 * @property {SegmentAction} horror
 * @property {SegmentAction} nsfw
 * @property {boolean} useSkipButtons - Press the "Skip intro" buttons of streaming sites
 * @property {boolean} useChapters - Use YouTube chapters named "Sponsor", "Outro", ...
 * @property {boolean} useSponsorBlock - Look up community segments for YouTube
 * @property {string} theme - UI color theme identifier
 * @property {'auto'|'en'|'tr'} language - Language of the popup and the cards on the video
 * @property {boolean} onboarded - The welcome page was answered
 */

/**
 * @typedef {Object} CollectionEntry
 * @property {string} id - Unique entry ID (e.g. uuid or platform:videoId)
 * @property {string} platform - Platform identifier
 * @property {string} videoId - Video ID
 * @property {string} [title] - Video title
 * @property {string} [author] - Author alias who created this map
 * @property {string} [description] - Description of the skip map
 * @property {Array<SkipSegment>} segments - Array of skip segments
 * @property {string} [createdAt] - ISO date string when the entry was created
 * @property {string} [source] - Source of the entry: "custom", "ai", "imported", "community"
 */

/**
 * @typedef {Object} CollectionMeta
 * @property {number} totalImported - Total number of imported map entries
 * @property {string} [lastImportDate] - ISO date string of last import
 * @property {string} [lastExportDate] - ISO date string of last export
 */

/**
 * @typedef {Object} ExportBundle
 * @property {string} version - Schema version
 * @property {string} exportedAt - ISO date string
 * @property {string} exportedBy - Extension name and version
 * @property {string} [name] - Shown to people who subscribe to it as a list
 * @property {Record<string, SkipMapEntry>} maps - All exported skip maps keyed by platform:videoId
 */

/**
 * Schema version marker
 */
export const SCHEMA_VERSION = '2.0.0';
