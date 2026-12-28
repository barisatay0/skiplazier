/**
 * SkipLazier — What websites themselves say about a video: their own "Skip intro"
 * buttons and chapter titles. Exact, free, and no AI involved.
 */

/**
 * Skip buttons per platform. `>>>` steps into a shadow root. The category is a
 * fallback for when the text of the button does not tell.
 */
export const SKIP_BUTTONS = {
  netflix: [
    ['[data-uia="player-skip-intro"]', 'intro'],
    ['[data-uia="player-skip-recap"]', 'recap'],
    ['[data-uia="player-skip-preplay"]', 'recap'],
    ['[data-uia^="next-episode-seamless-button"]', 'outro'],
  ],
  amazon: [
    ['[class*="skipelement"]', 'intro'],
    ['[class*="nextupcard-button"]', 'outro'],
  ],
  disney: [
    ['skip-overlay >>> skip-button >>> button', 'intro'],
    ['.skip__button', 'intro'],
    ['up-next-lite-v1 >>> button', 'outro'],
  ],
  crunchyroll: [['button:has(svg[data-testid="skip-intro-icon"])', 'intro']],
  max: [
    ['button[class*="SkipButton-"]', 'intro'],
    ['button[class*="UpNextButton-"]', 'outro'],
  ],
  paramount: [
    ['button.skip-button', 'intro'],
    ['[class*="end-card-panel-"] button.play-button', 'outro'],
  ],
};

const RECAP = /recap|previously|zusammenfassung|rückblick|résumé|resumen|resumo|riassunto|özet|あらすじ/i;
const OUTRO = /credits|outro|ending|next episode|abspann|nächste folge|générique de fin|créditos|sonraki bölüm|kapanış/i;
const INTRO = /intro|opening|vorspann|générique|abertura|cabecera|sigla|jenerik|jeneriği|オープニング|소개|wstęp/i;
const SKIP = /\b(skip|passer|ignorer|saltar|omitir|pular|salta|überspringen|overslaan|atla|pomiń)\b|スキップ|건너뛰기/i;

/** Category named by the text of a skip button, or null. */
export function categoryFromText(text) {
  if (RECAP.test(text)) return 'recap';
  if (OUTRO.test(text)) return 'outro';
  return INTRO.test(text) ? 'intro' : null;
}

function queryDeep(root, path) {
  let scope = root;
  const steps = path.split(' >>> ');
  for (const [i, step] of steps.entries()) {
    const el = scope?.querySelector(step);
    if (!el || i === steps.length - 1) return el || null;
    scope = el.shadowRoot;
  }
  return null;
}

const describe = (el) => `${el.getAttribute('aria-label') || ''} ${el.textContent}`.replace(/\s+/g, ' ').trim();
const isVisible = (el) => (el.checkVisibility ? el.checkVisibility({ opacityProperty: true }) : el.clientWidth > 0);

/**
 * Find the skip buttons shown right now.
 * @param {string} platform
 * @param {Element|null} player - On unknown sites, only buttons inside the player count
 * @returns {Array<{button: HTMLElement, category: string}>}
 */
export function findSkipButtons(platform, player) {
  const known = SKIP_BUTTONS[platform];
  if (known) {
    return known
      .map(([path, fallback]) => ({ button: queryDeep(document, path), fallback }))
      .filter(({ button }) => button && isVisible(button))
      .map(({ button, fallback }) => ({ button, category: categoryFromText(describe(button)) || fallback }));
  }
  if (platform === 'youtube' || platform === 'twitch' || !player) return [];
  return [...player.querySelectorAll('button, [role="button"]')]
    .map((button) => ({ button, text: describe(button) }))
    .filter(({ button, text }) => text.length < 40 && SKIP.test(text) && categoryFromText(text) && isVisible(button))
    .map(({ button, text }) => ({ button, category: categoryFromText(text) }));
}

/* ─── Chapters ─── */

const CHAPTERS = [
  ['sponsor', /\bsponsor(s|ed|ship)?\b|^(ad|ads|advert(isement)?|promo|reklam|werbung)$/i],
  ['recap', /^(recap|previously( on.*)?|last (time|week|episode)|özet)$/i],
  ['outro', /^(outro|end(ing)?( ?screen| cards?| credits)?|credits|kapanış|bitiş|abspann)$/i],
  // Often a real introduction to the subject, so the player asks first
  ['intro', /^(intro|opening|title sequence|giriş|jenerik)$/i, 'low'],
];

/**
 * Turn chapter titles such as "Sponsor" or "Outro" into segments.
 * @param {Array<{start: number, title: string}>} chapters
 */
export function segmentsFromChapters(chapters, duration) {
  const segments = [];
  chapters.forEach(({ start, title }, i) => {
    const match = CHAPTERS.find(([, pattern]) => pattern.test(title.trim()));
    const endTime = chapters[i + 1]?.start ?? duration;
    // One chapter covering much of the video is not an intro or an ad
    if (!match || !(endTime > start) || endTime - start > Math.max(120, duration * 0.2)) return;
    const [category, , confidence] = match;
    segments.push({ startTime: start, endTime, category, label: title.trim(), ...(confidence && { confidence }) });
  });
  return segments;
}
