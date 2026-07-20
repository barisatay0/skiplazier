/**
 * StreamShield — Data Schemas & JSDoc Type Definitions
 */

/**
 * @typedef {Object} SkipSegment
 * @property {number} startTime - Start timestamp in seconds
 * @property {number} endTime - End timestamp in seconds
 * @property {'filler'|'gore'|'horror'|'nsfw'} category - Category identifier
 * @property {string} [label] - Optional display label or scene description
 */

/**
 * @typedef {Object} SkipMapEntry
 * @property {string} platform - "netflix" | "youtube"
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
 * @property {boolean} gore - Skip gore category
 * @property {boolean} horror - Skip horror category
 * @property {boolean} nsfw - Skip nsfw category
 * @property {'auto'|'prompt'} skipMode - Skip behavior mode
 * @property {boolean} muteJumpscares - Mute audio during horror/gore segments
 * @property {string} theme - UI color theme identifier
 */

/**
 * Schema version marker
 */
export const SCHEMA_VERSION = '1.0.0';

