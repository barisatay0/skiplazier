# SkipLazier Privacy Policy

*Last updated: December 30, 2026*

**[Türkçe özet](#türkçe-özet)**

SkipLazier has no backend server of its own, no user accounts, no analytics, no telemetry, and no advertising. All settings, saved skip segments, statistics, and optional API keys stay in your browser's local extension storage (`chrome.storage.local` / `browser.storage.local`).

## What is stored locally

The extension stores the following data solely on your device:

- Your preferences (per-category skip actions, theme, language, feature toggles).
- Skip maps you create, import, subscribe to, or generate with AI.
- Per-channel / per-site rules and hidden segments.
- Local time-saved and scan-count statistics.
- A temporary cache of SponsorBlock lookup results.
- Your optional AI provider configuration (including API keys you enter, stored locally per provider).

You can clear this data at any time from the extension's Settings or by removing the extension.

## External network requests

SkipLazier only contacts external services in the following cases:

1. **SponsorBlock (YouTube only, enabled by default — can be turned off in Settings):**  
   To look up community-submitted skip segments, the extension computes a SHA-256 hash of the YouTube video ID and sends **only the first 4 hex characters (2 bytes)** of that hash to `https://sponsor.ajay.app/api/skipSegments/<prefix>`. SponsorBlock does not receive the full video ID or URL, though your IP address is necessarily visible to the SponsorBlock server as part of a standard HTTPS request. SponsorBlock is governed by its own [privacy policy](https://wiki.sponsor.ajay.app/w/Privacy_Policy).

2. **Optional AI analysis (disabled by default, requires your own API key or local server):**  
   If you enable AI analysis and configure a provider, requests go directly from your browser to that provider—never through SkipLazier's developer:
   - **Providers:** Google Gemini (`generativelanguage.googleapis.com`), Groq (`api.groq.com`), Anthropic (`api.anthropic.com`), OpenAI (`api.openai.com`), or a local OpenAI-compatible endpoint you configure (e.g., Ollama / LM Studio on `localhost`).
   - **Data sent:** video title, channel name, duration, chapters, and subtitle/caption transcript (if available). Up to 24 low-resolution JPEG video frames are sent **only** when you manually click *Scan with AI* and use a vision-capable provider.
   - API keys are sent in request headers only to the matching provider. Your chosen provider's privacy policy applies to those requests.

3. **Optional subscribed skip lists (only if you add a list URL):**  
   When you subscribe to a list URL under *Settings → Lists and codes from others*, the extension fetches that JSON file over HTTPS (`credentials: 'omit'`) on addition and refreshes it roughly once every 24 hours.

## Data sharing & selling

SkipLazier does not sell, rent, trade, or transfer your data to data brokers or advertising networks.

## Permissions explained

- **`storage`:** saves your preferences, skip maps, rules, statistics, and optional API keys locally.
- **`tabs`:** communicates with the active video tab (for example, jumping to timestamps, marking segments, or reading subtitles/frames during a scan you request).
- **`<all_urls>` host permission & content scripts:** allows SkipLazier to detect HTML5 video players and apply skip actions on supported streaming sites and general video pages, as well as to contact the external endpoints listed above when enabled.

## Open source & contact

SkipLazier is free software under the GPL-3.0 license. Source code and issue tracking are available at:

https://github.com/barisatay0/skiplazier

---

## Türkçe Özet

SkipLazier'in kendi sunucusu, hesabı, analitik/telemetri aracı veya reklamı yoktur. Tüm ayarlar, kaydettiğin atlama noktaları, istatistikler ve isteğe bağlı girdiğin API anahtarları yalnızca tarayıcının yerel depolama alanında (`storage.local`) tutulur.

Dış servislere yalnızca şu üç durumda istek gönderilir:

1. **SponsorBlock (yalnızca YouTube, varsayılan olarak açık, Ayarlar'dan kapatılabilir):** Video ID'sinin SHA-256 özetinin yalnızca **ilk 4 hex karakteri** `https://sponsor.ajay.app/api/skipSegments/<prefix>` adresine gönderilir; tam video ID veya URL gönderilmez.
2. **İsteğe bağlı yapay zekâ analizi (varsayılan olarak kapalı):** Kendi API anahtarını girdiğinde veya yerel sunucu (Ollama/LM Studio) tanımladığında video başlığı, kanal adı, bölümler, altyazı ve yalnızca elle *Scan with AI* dediğinde (görüntü destekli modellerde) en fazla 24 düşük çözünürlüklü kare doğrudan seçtiğin sağlayıcıya gönderilir.
3. **İsteğe bağlı abone olunan listeler:** Yalnızca senin eklediğin `https://` adresindeki JSON listesi, `credentials: 'omit'` ile indirilir ve günde bir kez yenilenir.
