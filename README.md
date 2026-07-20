# StreamShield — AI Smart Skip & Filter

A cross-browser (Chrome + Firefox) extension that automatically skips filler, gore, horror, and NSFW scenes on Netflix and YouTube. Take control of your viewing experience.

## Features

- **Category-based skipping** — Toggle independent filters for Filler, Gore, Horror, and NSFW content
- **Multi-AI Provider Integration** — Supports **Google Gemini API**, **Groq Cloud API** (ultra-fast inference), **Anthropic Claude API**, **OpenAI API**, and **Local AI / Ollama / LM Studio** (custom endpoints)
- **Auto Skip & Prompt modes** — Skip automatically or get a prompt before each skip
- **Maps & Rules Manager** — Unified tab to view, add, inspect, and delete active or saved skip maps (Bundled, Custom, ✨ AI)
- **Episode & Sketch Show Recognition** — Optimized AI prompts for TV series, comedy sketch shows (e.g. *Çok Güzel Hareketler Bunlar*), intros, sketch transitions, and outros
- **Undo** — One-click (or press `U`) undo after every skip
- **Horror audio mute** — Temporarily mute audio during horror/gore segments
- **Freemium usage tracking** — 15 free skips/month with premium upgrade CTA
- **14 color themes** — Dark Neon, GitHub, YouTube, Netflix, Cyberpunk, Dracula, Nord, and more
- **Time saved analytics** — Track how much time StreamShield has saved you

## Architecture

```
├── background/           # MV3 Service Worker
│   └── service-worker.js # Message router, skip-map lookup, usage tracking
├── content/              # Content script (injected on Netflix/YouTube)
│   └── content.js        # Skip engine, overlays, timeline markers (IIFE)
├── popup/                # Browser action popup UI
│   ├── popup.html
│   ├── popup.css
│   └── popup.js
├── shared/               # Shared modules (imported by background + popup)
│   ├── constants.js      # Categories, MSG types, storage keys, limits
│   └── storage-utils.js  # chrome.storage.local wrappers
├── data/
│   ├── skip-maps.json    # Bundled skip map data
│   └── schema.js         # JSDoc type definitions
├── icons/                # Extension icons (16, 48, 128)
├── scripts/
│   └── build.js          # esbuild bundler for Chrome + Firefox
└── manifest.json         # Base manifest (patched per-browser at build time)
```

## Development Setup

### Prerequisites

- Node.js 18+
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

Build output goes to `dist/chrome/` and `dist/firefox/`.

### Load in Chrome

1. Run `npm run build:chrome`
2. Open `chrome://extensions`
3. Enable **Developer mode**
4. Click **Load unpacked** → select `dist/chrome/`

> **Important:** Always load from `dist/chrome/`, not the project root. The root `manifest.json` uses Firefox-style background script format and will not work in Chrome.

### Load in Firefox

1. Run `npm run build:firefox`
2. Open `about:debugging#/runtime/this-firefox`
3. Click **Load Temporary Add-on** → select `dist/firefox/manifest.json`

## Skip Map Data

Skip maps are JSON objects keyed by `platform:videoId` (e.g., `youtube:dQw4w9WgXcQ`). Each entry contains an array of segments with `startTime`, `endTime`, `category`, and optional `label`.

Users can also create custom skip segments via the popup's **Custom** tab, which are stored in `chrome.storage.local` and merged with bundled data at runtime.

## License

MIT
