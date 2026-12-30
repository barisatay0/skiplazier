# CLAUDE.md — Claude Code Operational Guide for SkipLazier

@AGENTS.md

> `AGENTS.md` is the canonical architecture, line-map, messaging, storage, and invariant reference. This file defines Claude Code–specific execution discipline, token-budget rules, step-by-step change recipes, and fast debugging playbooks so tasks finish in minimal turns and minimal context.

---

## 1. Claude Code Token-Budget & Tool Discipline

Apply these rules on every session to keep token consumption low:

1. **Trust the maps in `AGENTS.md` before searching.** Do not run broad `find`, `ls -R`, or repo-wide `Grep` just to orient yourself — every file, export, message type, storage key, and section line range is already indexed in `AGENTS.md`.
2. **Always slice-read large files with `offset` + `limit`:**
   - `content/content.js` (1,422 lines) — read only the target `§` section (see `AGENTS.md` §5).
   - `shared/storage-utils.js` (886 lines) — read only the target domain block.
   - `popup/popup.js` (860 lines) — read only the target tab/controller block.
3. **Hard ignore list (never Read / Grep / Glob):**
   - `dist/`, `release/`, `node_modules/`, `package-lock.json`, `LICENSE`, `icons/*.png`, `tests/fixtures/video.webm`, `release/screenshots/`.
4. **Minimize Bash output & test loops:**
   - While iterating, run the single affected unit test file: `node --test tests/unit/<suite>.test.js`.
   - Run full `npm test` once after all edits are complete.
   - Only run `npm run test:e2e` when changes touch runtime browser behavior (`content/`, `popup/`, `background/`, `manifest.json`, `scripts/build.js`) — do not waste turns running Playwright for pure `shared/` math, i18n, theme, or docs edits.
5. **Batch independent calls in one turn:** Read multiple related files in parallel; make independent edits in parallel; chain build + test checks with `&&`.
6. **Never re-read files already in context** unless external commands modified them.
7. **Compact cleanly:** If a multi-feature session grows long, suggest or use `/compact` right after a verified commit rather than mid-edit.

---

## 2. Quick Command & Guardrail Card

```bash
# Fast unit iteration (pick the matching suite)
node --test tests/unit/<suite>.test.js

# Full unit verification (~1s)
npm test

# Browser builds & release archives
npm run build:chrome
npm run build:firefox
npm run build:all
npm run package

# Full Chromium E2E (builds Chrome first; needs Chromium / CHROMIUM_PATH)
npm run test:e2e
```

**Top 8 "Never Do" Guardrails:**
1. Never use `innerHTML` / `outerHTML` / `insertAdjacentHTML` / `eval` — use `el()`/`svgNode()` (`content.js`) or `h()`/`svg()` (`popup.js`).
2. Never add an English UI string without its matching `TURKISH` entry in `shared/i18n.js` (same `{placeholders}`).
3. Never set `video.currentTime` directly on Netflix — always use `seekTo()`.
4. Never trigger AI analysis inside `lookupSkipMap()` (`GET_SKIP_MAP`).
5. Never put API keys in URLs — headers only.
6. Never do storage read-modify-write outside `withStorageLock()`.
7. Never edit `dist/` directly or bump only one of `package.json` / `manifest.json`.
8. Never flip `PREMIUM_CONFIG.enabled` to `true` unless explicitly instructed.

---

## 3. Step-by-Step Change Recipes

Use these recipes to hit every required touchpoint on the first try.

### Recipe 1: Add or Update a Platform Adapter / Site Skip Button
1. Read `shared/constants.js` (L196–404) and `shared/site-hints.js`.
2. Add/update the adapter in `PLATFORM_ADAPTERS` **before** `GENERIC_ADAPTER` (order matters):
   - Set `hostPatterns` (exact domain strings or `RegExp`; avoid substring false matches like `notnetflix.com`).
   - Implement `extractVideoId(url)` returning `string | null`.
   - Set `drm: true` if canvas frame capture is blocked; add `SUBTITLE_SELECTORS[id]` if DRM DOM subtitles exist.
   - Set `seekViaBridge: true` only if a MAIN-world bridge script is added to `manifest.json` + `scripts/build.js`.
3. If the platform renders native skip buttons, add `[selector, fallbackCategory]` entries to `SKIP_BUTTONS[id]` in `shared/site-hints.js` (use `>>>` to pierce open Shadow DOM).
4. Add URL/ID test cases in `tests/unit/platforms.test.js` (and button text cases in `tests/unit/rules.test.js` if adding keywords).
5. Verify: `node --test tests/unit/platforms.test.js tests/unit/rules.test.js`.

### Recipe 2: Add or Edit Visible UI Copy / Popup Controls
1. Edit `popup/popup.html` / `popup/popup.js` / `content/content.js` using DOM builders (`h()`, `el()`) — never `innerHTML`.
2. Wrap all dynamic strings in `t('English text', { placeholder })`. Static HTML text nodes and `aria-label` / `placeholder` / `title` attributes are auto-translated by `translatePage()`.
3. Add exact English → Turkish entries to `TURKISH` in `shared/i18n.js` with matching `{placeholder}` names.
4. Note `tests/unit/i18n.test.js` regexes: `t(...)` calls, `new Error('...')` in `popup.js`/`lists.js`, `text: '...'`, `ACTION_LABELS`, `SPONSORBLOCK_LABELS`, and `CATEGORIES` labels/descriptions are all checked automatically.
5. Verify: `node --test tests/unit/i18n.test.js`.

### Recipe 3: Add or Update an AI Provider / Model
1. Read `shared/ai-providers.js` (203L) and `shared/constants.js` (L111–122).
2. Update `PROVIDERS` (`label`, `keyUrl`, `vision`, `transcriptChars`, `models`). If retiring an older default model, add its ID to `RETIRED_MODELS` so existing users auto-migrate via `resolveModel()`.
3. Ensure `buildRequest()` puts credentials strictly in `headers` (never URL) and handles `frames` if `vision: true`.
4. Ensure `readReply()` ignores reasoning/thought blocks and throws descriptive errors on refusals or empty output.
5. If adding a brand-new provider: also add `<option>` in `popup/popup.html` (`#ai-provider`), Turkish label in `shared/i18n.js`, and disclose the endpoint in `PRIVACY.md`.
6. Verify: `node --test tests/unit/ai-providers.test.js tests/unit/i18n.test.js`.

### Recipe 4: Add or Modify a Skip Category or Segment Action
1. Update `CATEGORIES` and `DEFAULT_PREFS` in `shared/constants.js`.
2. If changing actions, update `ACTIONS` and `normalizePrefs()` in `shared/preferences.js`, `ACTION_LABELS` in `popup/popup.js`, and `applyEffects()` + `showEffectCard()` in `content/content.js`.
3. If adding a category, place it into `pacing` or `SENSITIVE` in `popup/popup.js` (`buildFilters()`, L437–454), update `buildAnalysisSystemPrompt()` & `buildAnalysisUserPrompt()` in `shared/analysis-tiers.js`, update `data/schema.js`, and add Turkish translations in `shared/i18n.js`.
4. Verify: `npm test` (checks `rules`, `segments`, `i18n`, `background`).

### Recipe 5: Add a New Runtime Message (`MSG.*`)
1. Add the constant to `MSG` in `shared/constants.js` (L70–88).
2. Register the async handler:
   - **SW target:** add `[MSG.NEW_TYPE]` to `handlers` in `background/service-worker.js` (L269–341). Call `requireVideo(message)` if `platform`/`videoId` are required.
   - **Content target:** add `[MSG.NEW_TYPE]` to `jobs` inside `onRuntimeMessage()` in `content/content.js` (L200–220). Keep the `!activeVideo || !currentVideoId` guard so inactive iframes stay silent.
3. Add a unit test in `tests/unit/background.test.js` (uses `installChromeMock` from `tests/unit/helpers.js`).
4. Verify: `node --test tests/unit/background.test.js`.

### Recipe 6: Add a Storage Key or Mutator
1. Add `STORAGE_KEYS.<NAME>: 'skiplazier_<name>'` in `shared/constants.js` (L125–141).
2. Implement getter + `withStorageLock()`-wrapped mutator in `shared/storage-utils.js`.
3. Wire live reactivity into `onStorageChanged()` in `content/content.js` (L162–189) and `handleStorageChange()` in `popup/popup.js` (L735–750) if changes must reflect immediately across open tabs/popup.
4. If the data should survive undo-deletions, include the key in `snapshotMaps()` (`shared/storage-utils.js` L832–837).
5. Verify: `node --test tests/unit/background.test.js`.

### Recipe 7: Add or Modify a Color Theme
1. Edit `THEMES` in `shared/themes.js` with all 8 hex values: `(label, bg, surface, raised, line, text, muted, accent, onAccent)`.
2. Ensure WCAG AA contrast ratios (`>= 4.5` for text/muted/onAccent pairs, `>= 3.0` for accent on surface).
3. Verify immediately: `node --test tests/unit/themes.test.js`.

### Recipe 8: Bump Version & Prepare Store Release
1. Update `"version"` in **both** `package.json` and `manifest.json`.
2. Update `PRIVACY.md` / `PUBLISHING.md` if permissions or external endpoints changed.
3. Run `npm test && npm run package` (generates `release/skiplazier-<v>-{chrome,firefox,source}.zip`).
4. Optionally run `npm run test:e2e` before tagging/pushing.

---

## 4. Fast Debugging Matrix

| Symptom | Root Cause | Where to Check |
|---|---|---|
| Netflix crashes with `M7375` on skip | Direct write to `video.currentTime` instead of bridge | `content/netflix-bridge.js`, `content/content.js` L473–484, `manifest.json` `world: "MAIN"` |
| Popup shows "No video on this page" on open tab | Tab was opened before extension install/reload (no content script injected) | Expected MV3 behavior; user must reload tab (handled by `#btn-reload`) |
| `i18n.test.js` fails after UI edit | Missing key in `TURKISH`, mismatched `{var}`, or unescaped quote in `t()` | `shared/i18n.js`, `tests/unit/i18n.test.js` L11–34 |
| `themes.test.js` fails | Contrast ratio below 4.5:1 (text/muted/onAccent) or 3:1 (accent on surface) | `shared/themes.js` |
| `platforms.test.js` fails on version | `package.json` and `manifest.json` versions differ | `package.json` L3, `manifest.json` L5 |
| Parallel storage writes lose segments | Read-modify-write missing `withStorageLock()` | `shared/storage-utils.js` L38–44 |
| SponsorBlock keeps failing silently vs caching empty | 404 caches `[]` (24h); 5xx/network must throw so miss is NOT cached | `shared/analysis-tiers.js` L48–49, `background/service-worker.js` L206–218 |
| Ollama returns HTTP 403 | Ollama blocks `chrome-extension://` & `moz-extension://` by default | Start Ollama with `OLLAMA_ORIGINS="chrome-extension://*,moz-extension://*"` |
| `npm run test:e2e` cannot launch browser | No Chromium binary found (Google Chrome blocks `--load-extension`) | Set `CHROMIUM_PATH=/usr/bin/chromium` or run `npx playwright-core install chromium` |
| AMO review rejects bundle | `innerHTML`/`outerHTML`/`eval` introduced or missing `source.zip` | Grep `innerHTML\|outerHTML\|eval` in `content/`, `popup/`, `background/`, `shared/`; review `PUBLISHING.md` |
| Service worker dies mid-AI scan | Scan exceeded 30s idle timeout without extension API activity | `background/service-worker.js` L142 (`getPlatformInfo()` keepalive every 20s) |
| Node fails importing `data/skip-maps.json` in tests | Node requires import attribute `{ type: 'json' }` unlike esbuild | Use the `register()` loader hook pattern from `tests/unit/background.test.js` L7–11 |

---

## 5. Pre-Commit Verification Gate

Choose the **minimal sufficient** gate based on what changed:

- **Docs only (`*.md`):** No build or tests required (verify links and accuracy).
- **`shared/*.js` only:** Run matching unit test(s), then `npm test`.
- **`background/`, `content/`, `popup/`, `manifest.json`, `scripts/build.js`:**
  1. `npm test`
  2. `npm run build:all` (verifies both Chrome and Firefox esbuild + manifest patches succeed)
  3. `npm run test:e2e` (whenever Chromium is available in the environment)
  4. Quick static safety check: confirm zero `innerHTML`/`outerHTML` added in touched files.
- **Before `git push`:** Check `git status` and `git diff --stat` to ensure no stray files or `dist/`/`release/` artifacts are staged.
