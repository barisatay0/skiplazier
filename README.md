# SkipLazier — AI Smart Skip & Filter

A Chrome and Firefox extension that skips the parts of a video you do not want to see: intros, recaps, sponsors, filler, gore, horror and NSFW scenes. It works on YouTube, Netflix, Prime Video, Disney+, Crunchyroll, Twitch VODs and most sites with an HTML5 player.

## Features

- **This video at a glance** — the popup shows the parts to skip on a timeline, how much time they save, and lets you jump to or remove each one
- **8 categories** — Filler, Intro, Outro, Recap, Sponsor, Gore, Horror and Explicit scenes, each with its own switch
- **Skip it or Ask me first** — skip at once, or show a button (`Shift+S` or `]`)
- **Undo** — click or press `U`; an undone scene is offered again instead of being skipped
- **SponsorBlock** — community skip times for YouTube. Only a 4-character hash prefix of the video ID is sent; can be switched off
- **AI analysis** — Google Gemini, Groq, Anthropic Claude, OpenAI, or a local server (Ollama, LM Studio) with your own API key
- **Add a skip** — mark a part by hand; *Now* fills in the current position, and an unfinished entry is kept while you watch on
- **Import / export** — share or back up skip maps as JSON
- **Mute gore and horror** — mutes horror and gore scenes that are not skipped
- **Timeline markers, time-saved statistics, 15 themes** (one of them light)

## How a video gets its segments

1. **Your rules, imported maps and SponsorBlock** (YouTube) are combined.
2. If there are none, and *Scan new videos automatically* is on, the AI reads the **transcript** (text tracks, YouTube's transcript panel, or the subtitles seen so far on streaming services).
3. ***Scan with AI*** in the popup also captures up to 24 **frames** spread over the video, for providers with vision (Gemini, Claude, OpenAI). The video jumps around while this runs, so it never happens automatically. DRM-protected services do not allow frame capture.
4. With neither transcript nor frames, the AI only has the title. Such results are marked *asks first*: the player always asks before skipping them.

AI scans are limited to 15 per month (local AI is unlimited). *Developer → No AI scan limit* in Settings lifts the limit.

## Architecture

```
├── background/service-worker.js  # Message handlers, map lookup, AI analysis
├── content/
│   ├── content.js                # Video tracking, skip engine, overlays, markers
│   └── netflix-bridge.js         # Seeks through Netflix's player API (page world)
├── popup/                        # Toolbar popup
├── shared/
│   ├── constants.js              # Categories, messages, storage keys, platform adapters
│   ├── segments.js               # Validation, merging, transcript and time helpers
│   ├── themes.js                 # Colors of the popup and the cards on the video
│   ├── ai-providers.js           # Model lists and one REST client for all providers
│   ├── analysis-tiers.js         # SponsorBlock lookup and AI prompts
│   ├── storage-utils.js          # chrome.storage.local wrappers
│   └── license.js                # Paid plans (not active, see below)
├── data/skip-maps.json           # Bundled skip maps (empty; add verified maps here)
├── tests/                        # Unit and browser tests
├── scripts/build.js              # esbuild bundler
└── manifest.json                 # Base manifest, patched per browser at build time
```

## Development Setup

### Prerequisites

- Node.js 20+
- npm

### Install dependencies

```bash
npm install
```

### Build

```bash
# Build for both Chrome and Firefox
npm run build:all

# Build for Chrome only
npm run build:chrome

# Build for Firefox only
npm run build:firefox
```

Build output goes to `dist/chrome/` and `dist/firefox/`. `npm run dev:watch` rebuilds the Chrome version on every change.

### Test

```bash
npm test            # Unit tests
npm run test:e2e    # Loads the built extension into a real Chromium
```

The browser tests use an installed Chromium (`/usr/bin/chromium`, or set `CHROMIUM_PATH`). Without one, run `npx playwright-core install chromium` first. Google Chrome itself no longer accepts extensions from the command line.

### Load in Chrome (111+)

1. Run `npm run build:chrome`
2. Open `chrome://extensions`
3. Enable **Developer mode**
4. Click **Load unpacked** → select `dist/chrome/`

> **Important:** Always load from `dist/chrome/`, not the project root. The root `manifest.json` uses Firefox-style background script format and will not work in Chrome.

### Load in Firefox (128+)

1. Run `npm run build:firefox`
2. Open `about:debugging#/runtime/this-firefox`
3. Click **Load Temporary Add-on** → select `dist/firefox/manifest.json`

Tabs that were open before the installation need a reload.

### Local AI (Ollama)

Ollama rejects requests from extensions by default. Start it with:

```bash
OLLAMA_ORIGINS="chrome-extension://*,moz-extension://*" ollama serve
```

## Skip Map Data

Skip maps are JSON objects keyed by `platform:videoId`. On sites without their own adapter the platform is `generic` and the ID starts with the hostname. This is also the import format:

```json
{
  "maps": {
    "youtube:dQw4w9WgXcQ": {
      "title": "Example",
      "segments": [
        { "startTime": 0, "endTime": 18, "category": "intro", "label": "Music video opening" }
      ]
    }
  }
}
```

## Paid plans

The Pro and Credits cards are hidden because the store and license backend do not exist yet. To launch them: create the products, put their checkout URLs in `shared/license.js`, connect `validateLicense()` to a real backend, and set `PREMIUM_CONFIG.enabled` in `shared/constants.js`. That also hides the developer controls.

## License

MIT
