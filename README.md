# SkipLazier

A Chrome and Firefox extension that deals with the parts of a video you do not want to see: intros, recaps, sponsors, filler, gore, horror and explicit scenes. It works on YouTube, Netflix, Prime Video, Disney+, Crunchyroll, HBO Max, Paramount+, Twitch VODs and most sites with an HTML5 player. No account and no server of its own; AI is optional.

**[Türkçe kurulum](#türkçe)** · [Install](#install) · [Features](#features) · [Development](#development-setup) · [Privacy](PRIVACY.md)

## Install

No store listing yet, but nothing has to be built:

1. On this page choose **Code → Download ZIP** and unpack it to a folder you keep.
2. **Firefox (128+):** open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on** and choose `dist/firefox/manifest.json`. Firefox removes it when it closes.
   **Chrome, Edge, Brave (111+):** open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and choose the folder `dist/chrome`.
3. Answer the welcome page, and reload video pages that were already open.

Sponsors, intros and recaps are skipped from then on. Everything else is in the popup, and *Settings → Help and about* lists the keys.

## Features

- **An action per category** — skip, ask first, play at 2×, mute, hide the picture, or off
- **Presses "Skip intro" for you** — also recaps and, if you like, "Next episode", on the streaming sites above
- **SponsorBlock and YouTube chapters** — times from other viewers, and chapters named "Sponsor" or "Outro"
- **Mark while you watch** — `Shift+A` where a part starts, `Shift+A` where it ends, pick a category, done
- **Rules per channel or site** — never skip on a channel you support, or always skip its first or last seconds
- **Share** — copy a code for one video, or subscribe to a list someone publishes (see below)
- **Undo** — click or press `U`; an undone part is offered again instead of being skipped. `Shift+S` or `]` accepts an offer
- **This video at a glance** — a timeline of the parts, the time they save, and buttons to jump to or remove each one
- **AI analysis** — Google Gemini, Groq, Anthropic Claude, OpenAI, or a local server (Ollama, LM Studio) with your own API key
- **English and Turkish**, time-saved statistics, import and export, 15 themes

Hiding sensitive scenes only works where such scenes are known. It is not a parental control.

## How a video gets its segments

1. **Your own parts, imported ones, lists, SponsorBlock and chapters** are combined. Skip buttons of the site work on top of that.
2. If nothing is stored for the video or known to SponsorBlock, and *Scan new videos automatically* is on, the AI reads the **transcript** (text tracks, YouTube's transcript panel, or the subtitles seen so far on streaming services).
3. ***Scan with AI*** in the popup also captures up to 24 **frames** spread over the video, for providers with vision (Gemini, Claude, OpenAI). The video jumps around while this runs, so it never happens automatically. DRM-protected services do not allow frame capture.
4. With neither transcript nor frames, the AI only has the title. The player always asks before skipping such results.

Automatic scans stop at a monthly number you set (30 by default), so they cannot run up a bill. Scans with a local model do not count.

## Publish a list

1. Mark parts, then use *Settings → Saved videos → Export all*.
2. Optionally add a `"name"` next to `"maps"` in the file.
3. Put the file anywhere with an `https://` address, such as a GitHub repository.
4. Others paste that address under *Settings → Lists and codes from others*. It is refreshed once a day.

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
│   ├── preferences.js            # Actions per category, channel rules, old settings
│   ├── site-hints.js             # Skip buttons of sites, chapter titles
│   ├── lists.js                  # Subscribed lists and share codes
│   ├── i18n.js                   # Turkish texts, keyed by the English ones
│   ├── themes.js                 # Colors of the popup and the cards on the video
│   ├── ai-providers.js           # Model lists and one REST client for all providers
│   ├── analysis-tiers.js         # SponsorBlock lookup and AI prompts
│   ├── storage-utils.js          # chrome.storage.local wrappers
│   └── license.js                # Paid plans (not active, see below)
├── _locales/                     # Description shown by the browser and the stores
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

### Load your build

As under [Install](#install), after `npm run build:all`. Always load a folder inside `dist/`, not the project root: its `manifest.json` is patched per browser at build time.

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

The Pro and Credits cards are hidden because the store and license backend do not exist yet. To launch them: create the products, put their checkout URLs in `shared/license.js`, connect `validateLicense()` to a real backend, and set `PREMIUM_CONFIG.enabled` in `shared/constants.js`. That also brings back the monthly limit on scans.

## Türkçe

SkipLazier, videolarda görmek istemediğin yerleri atlayan bir Chrome ve Firefox eklentisidir: sponsorlar, jenerikler, özetler, istersen kanlı, korkunç ya da cinsel sahneler. Hesap istemez, yapay zekâ isteğe bağlıdır, arayüzü Türkçedir.

1. Bu sayfada **Code → Download ZIP** ile indir ve silmeyeceğin bir klasöre çıkar.
2. **Firefox:** `about:debugging#/runtime/this-firefox` sayfasında **Geçici Eklenti Yükle**'ye bas, `dist/firefox/manifest.json` dosyasını seç. Firefox kapanınca eklenti kalkar.
   **Chrome, Edge, Brave:** `chrome://extensions` sayfasında **Geliştirici modu**'nu aç, **Paketlenmemiş öğe yükle**'ye bas, `dist/chrome` klasörünü seç.
3. Açılan sayfadaki soruları yanıtla ve zaten açık olan video sekmelerini yenile.

Videodayken `U` atlamayı geri alır, `Shift+S` atlama sorusunu onaylar, `Shift+A` bir yerin başını ve sonunu işaretler.

## Credits

Skip times for YouTube come from [SponsorBlock](https://sponsor.ajay.app/), used under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Commercial use of that data needs permission from its maintainers.

## License

Copyright © 2026 Barış Atay

SkipLazier is free software under the [GNU General Public License, version 3](LICENSE). You may use, change and share it; if you distribute a changed version, its source code has to be available under the same license. It comes without any warranty.
