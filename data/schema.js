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

/**
 * @typedef {Object} UserPreferences
 * @property {boolean} enabled - Master enable toggle
 * @property {boolean} filler - Skip filler category
 * @property {boolean} intro - Skip intro category
 * @property {boolean} outro - Skip outro category
 * @property {boolean} recap - Skip recap category
 * @property {boolean} sponsor - Skip sponsor category
 * @property {boolean} gore - Skip gore category
 * @property {boolean} horror - Skip horror category
 * @property {boolean} nsfw - Skip nsfw category
 * @property {'auto'|'prompt'} skipMode - Skip behavior mode
 * @property {boolean} muteJumpscares - Mute audio during horror/gore segments
 * @property {boolean} useSponsorBlock - Look up community segments for YouTube
 * @property {string} theme - UI color theme identifier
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
 * @property {Record<string, SkipMapEntry>} maps - All exported skip maps keyed by platform:videoId
 */

/**
 * Schema version marker
 */
export const SCHEMA_VERSION = '2.0.0';
