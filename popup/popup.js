/**
 * SkipLazier — Popup Controller
 *
 * Four sections: the video of this tab, the filters, statistics and settings.
 * Every switch is saved at once; storage changes flow back into the page.
 */

import { CATEGORIES, CATEGORY_IDS, DEFAULT_AI_SETTINGS, DEFAULT_PREFS, MSG, STORAGE_KEYS, PREMIUM_CONFIG } from '../shared/constants.js';
import {
  getPreferences,
  setPreferences,
  getTimeSaved,
  getCustomSkipMaps,
  getAISettings,
  setAISettings,
  getAIMaps,
  getImportedMaps,
  deleteCustomSegment,
  deleteCustomMap,
  deleteAISegment,
  deleteAIMap,
  deleteImportedSegment,
  deleteImportedMap,
  hideSegment,
  snapshotMaps,
  importMaps,
  exportMaps,
  checkAILimit,
  getUsage,
  getSourceRules,
  setSourceRule,
  getLists,
  deleteList,
  browserAPI
} from '../shared/storage-utils.js';
import { PROVIDERS, isAIConfigured } from '../shared/ai-providers.js';
import { ACTIONS, actionFor, normalizePrefs } from '../shared/preferences.js';
import { decodeShareCode, encodeShareCode } from '../shared/lists.js';
import { formatDuration, setLanguage, t, translatePage } from '../shared/i18n.js';
import { formatTimestamp, parseTimeToSeconds, unionSegments } from '../shared/segments.js';
import { THEMES, getTheme, themeVars } from '../shared/themes.js';
import { getCheckoutUrl } from '../shared/license.js';

/* ──────────────────────────────────────────
   DOM Helpers
   ────────────────────────────────────────── */

const $ = (id) => document.getElementById(id);

/**
 * Create an element. Children are nodes or plain text, so nothing needs escaping.
 * Keys starting with "on" are listeners, `style` sets CSS text, others are attributes.
 */
function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else el.setAttribute(key, value === true ? '' : value);
  }
  el.append(...children.filter((child) => child != null && child !== false));
  return el;
}

/** Turn one of our own SVG strings into an element. */
function svg(markup) {
  const el = new DOMParser().parseFromString(
    markup.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" '), 'image/svg+xml'
  ).documentElement;
  return document.importNode(el, true);
}

const icon = (paths) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
const PLAY_ICON = icon('<path d="M7 4l13 8-13 8z"/>');
const REMOVE_ICON = icon('<path d="M6 6l12 12M18 6L6 18"/>');

const iconButton = (markup, label, onclick) =>
  h('button', { class: 'icon-btn', type: 'button', title: label, 'aria-label': label, onclick }, svg(markup));

const catColor = (id) => `--cat:${CATEGORIES[id].color}`;
const parts = (n) => t(n === 1 ? '{n} part' : '{n} parts', { n });

let noticeTimer = null;

/** Show a message at the bottom, optionally with a button. */
function notify(text, { error = false, action, onAction } = {}) {
  $('notice-text').textContent = text;
  $('notice').classList.toggle('error', error);
  $('notice-action').textContent = action || t('Close');
  $('notice-action').onclick = () => {
    $('notice').hidden = true;
    onAction?.();
  };
  $('notice').hidden = false;
  clearTimeout(noticeTimer);
  // Errors stay until they are closed
  if (!error) noticeTimer = setTimeout(() => { $('notice').hidden = true; }, 6000);
}

/** Run an action of the user and tell them when it fails. */
async function attempt(failure, action) {
  try {
    return await action();
  } catch (err) {
    console.error(`[SkipLazier] ${failure}`, err);
    notify(`${failure} ${t(err.message)}`, { error: true });
  }
}

/* ──────────────────────────────────────────
   State
   ────────────────────────────────────────── */

let prefs = normalizePrefs();

/** Tab the popup was opened on, and the video it plays (null when there is none) */
let tabId = null;
let stream = null;

/** Parts known for the video: `rows` per source, `merged` as the player uses them */
let rows = [];
let merged = [];

const streamKey = () => `${stream.platform}:${stream.videoId}`;

const SOURCES = {
  bundled: { text: 'Bundled' },
  chapters: { text: 'Chapter title', remove: (seg) => hideSegment(streamKey(), seg) },
  rule: { text: 'Your rule here' },
  list: { text: 'List', remove: (seg) => hideSegment(streamKey(), seg) },
  custom: { text: 'Added by you', remove: (seg, i) => deleteCustomSegment(stream.platform, stream.videoId, i) },
  ai: { text: 'AI', remove: (seg, i) => deleteAISegment(stream.platform, stream.videoId, i) },
  imported: { text: 'Imported', remove: (seg, i) => deleteImportedSegment(streamKey(), i) },
  sponsorblock: { text: 'SponsorBlock', remove: (seg) => hideSegment(streamKey(), seg) },
};

/** Delete rules, with a way back. */
async function removeWithUndo(message, remove) {
  await attempt(t('Could not remove it.'), async () => {
    const restore = await snapshotMaps();
    await remove();
    notify(message, { action: t('Undo'), onAction: () => attempt(t('Could not undo.'), restore) });
  });
}

/* ──────────────────────────────────────────
   Video
   ────────────────────────────────────────── */

const askTab = (message) =>
  tabId === null ? null : browserAPI.tabs.sendMessage(tabId, message).catch(() => null);

/** Follow the player: position, and which video it plays. */
async function syncStream() {
  // Only the frame that plays a video answers, which also covers embedded players
  const info = await askTab({ type: MSG.GET_STREAM_INFO });
  const next = info?.videoId ? info : null;
  const changed = !next || !stream || next.videoId !== stream.videoId || next.platform !== stream.platform;
  const lengthChanged = next?.duration !== stream?.duration ||
    JSON.stringify(next?.localSegments) !== JSON.stringify(stream?.localSegments);
  const sourceChanged = next?.source?.key !== stream?.source?.key;
  if (!next && !stream && !$('no-video').hidden) return;

  stream = next;
  $('no-video').hidden = Boolean(stream);
  $('has-video').hidden = !stream;
  if (!stream) return;

  $('video-title').textContent = stream.title;
  $('video-source').textContent =
    [stream.platformLabel, stream.source?.kind === 'channel' && stream.source.label].filter(Boolean).join(' · ');
  if (changed || sourceChanged) renderSourceRule();
  if (changed) {
    $('scan-hint').textContent = '';
    await Promise.all([loadSegments(), restoreDraft()]);
  } else if (lengthChanged) {
    await loadSegments();
  }
  updatePlayhead();
}

async function loadSegments() {
  if (!stream) return;
  const key = streamKey();
  const { platform, videoId } = stream;
  const response = await browserAPI.runtime.sendMessage({ type: MSG.GET_SKIP_MAP, platform, videoId })
    .catch((err) => ({ error: err.message }));
  if (!stream || streamKey() !== key) return;
  if (response?.error) console.error('[SkipLazier] Could not load the parts of this video:', response.error);

  const local = stream.localSegments || [];
  merged = [...(response?.skipMap?.segments || []), ...local];
  rows = [
    ...(response?.sources || []).flatMap(({ source, name, segments }) =>
      segments.map((seg, index) => ({ seg, index, source: SOURCES[source], name }))),
    ...local.map((seg) => ({ seg, index: 0, source: SOURCES[seg.source] })),
  ].sort((a, b) => a.seg.startTime - b.seg.startTime);
  renderSegments();
}

/** Total length of segments, counting overlaps once. */
function coveredTime(segments) {
  let total = 0;
  let end = 0;
  for (const seg of [...segments].sort((a, b) => a.startTime - b.startTime)) {
    total += Math.max(0, seg.endTime - Math.max(end, seg.startTime));
    end = Math.max(end, seg.endTime);
  }
  return total;
}

/** Whether the segment is skipped without a question. */
const isSkipped = (seg) => actionFor(seg, prefs) === 'skip' && seg.confidence !== 'low';

function summaryText() {
  if (!prefs.enabled) return t('SkipLazier is off, so this video plays in full.');
  if (sourceRule().off) return t('Nothing is skipped here, as you wished.');
  if (rows.length === 0) return t('Nothing to skip is known for this video yet.');
  const active = merged.filter((seg) => actionFor(seg, prefs) !== 'off');
  if (active.length === 0) return t('{parts} found, in categories you have turned off.', { parts: parts(rows.length) });
  const skipped = active.filter(isSkipped);
  const others = active.length - skipped.length;
  if (skipped.length === 0) return t('{parts} to handle as you set.', { parts: parts(others) });
  const text = t('{parts} to skip, saving you {time}.', { parts: parts(skipped.length), time: formatDuration(coveredTime(skipped)) });
  return others ? `${text} ${t('{n} more to handle.', { n: others })}` : text;
}

function renderSegments() {
  if (!stream) return;
  $('summary').textContent = summaryText();

  const { duration } = stream;
  $('time-end').textContent = duration ? formatTimestamp(duration) : '';
  $('timeline').replaceChildren(
    ...(duration ? rows : []).map(({ seg }) => h('i', {
      class: actionFor(seg, prefs) === 'off' ? 'off' : null,
      style: `${catColor(seg.category)};left:${(seg.startTime / duration) * 100}%;width:${((Math.min(seg.endTime, duration) - seg.startTime) / duration) * 100}%`,
      title: `${t(CATEGORIES[seg.category].label)} ${formatTimestamp(seg.startTime)}–${formatTimestamp(seg.endTime)}`,
    })),
    h('i', { class: 'playhead', id: 'playhead' })
  );
  updatePlayhead();

  $('btn-share').hidden = rows.length === 0;
  $('segment-list').replaceChildren(...rows.map(({ seg, index, source, name }) => {
    const label = t(CATEGORIES[seg.category].label);
    const action = actionFor(seg, prefs);
    const on = action !== 'off';
    const start = formatTimestamp(seg.startTime);
    const shownAction = action === 'skip' && seg.confidence === 'low' ? 'ask' : action;
    const details = [
      on && shownAction !== 'skip' && t(ACTION_LABELS[shownAction]), name || t(source.text), seg.label && t(seg.label),
    ].filter(Boolean).join(' · ');
    return h('li', { class: `row${on ? '' : ' off'}`, style: catColor(seg.category) },
      h('span', { class: 'chip' }),
      h('span', { class: 'row-text' },
        h('span', { class: 'row-title' }, label),
        h('span', { class: 'row-sub clip', title: details }, details)),
      h('span', { class: 'row-value' }, `${start}–${formatTimestamp(seg.endTime)}`),
      !on && h('button', {
        class: 'small-btn', type: 'button', 'aria-label': t('Turn on {name}', { name: label }),
        onclick: () => savePrefs({ [seg.category]: 'skip' }),
      }, t('Turn on')),
      iconButton(PLAY_ICON, t('Watch from {time}', { time: start }), () => askTab({ type: MSG.JUMP_TO, videoId: stream.videoId, time: seg.startTime })),
      source.remove && iconButton(REMOVE_ICON, t('Remove {name} at {time}', { name: label, time: start }), () =>
        removeWithUndo(t('{name} at {time} removed.', { name: label, time: start }), () => source.remove(seg, index))));
  }));
}

function updatePlayhead() {
  const { currentTime, duration } = stream || {};
  const playhead = $('playhead');
  if (playhead) {
    playhead.hidden = !(duration && currentTime !== undefined);
    playhead.style.left = `${(currentTime / duration) * 100}%`;
  }
  if (currentTime !== undefined) $('time-now').textContent = formatTimestamp(currentTime);
}

/* ─── Rule for this channel or site ─── */

let sourceRules = {};
const sourceRule = () => (stream?.source && sourceRules[stream.source.key]) || {};

function renderSourceRule() {
  const source = stream?.source;
  $('source-rule').hidden = !source;
  if (!source) return;
  const { off, start = 0, end = 0 } = sourceRule();
  $('source-name').textContent = t('Only for {name}', { name: source.label });
  $('value-source').textContent = off ? t('Never skips')
    : [start && t('first {n} s', { n: start }), end && t('last {n} s', { n: end })].filter(Boolean).join(', ');
  $('rule-off').checked = Boolean(off);
  if (document.activeElement !== $('rule-start')) $('rule-start').value = start;
  if (document.activeElement !== $('rule-end')) $('rule-end').value = end;
}

function saveSourceRule() {
  const seconds = (id) => Math.min(600, Math.max(0, Math.round(Number($(id).value) || 0)));
  const { key, label } = stream.source;
  attempt(t('Could not save the setting.'), () =>
    setSourceRule(key, label, { off: $('rule-off').checked, start: seconds('rule-start'), end: seconds('rule-end') }));
}

/* ─── Share ─── */

async function handleShare() {
  await attempt(t('Could not copy the code.'), async () => {
    // Only what belongs to the video: personal channel rules stay private
    const segments = unionSegments([], rows.filter(({ source }) => source !== SOURCES.rule).map(({ seg }) => seg));
    if (segments.length === 0) throw new Error('There is nothing to share.');
    await navigator.clipboard.writeText(encodeShareCode(streamKey(), stream.title, segments));
    notify(t('Code copied. Others paste it under Settings, Lists and codes.'));
  });
}

/* ─── Add a skip ─── */

const DRAFT_KEY = 'skiplazier_draft';
const DRAFT_FIELDS = ['custom-start', 'custom-end', 'custom-category', 'custom-label'];

function showForm(show) {
  $('custom-skip-form').hidden = !show;
  $('btn-show-form').setAttribute('aria-expanded', String(show));
}

/** The popup closes when the user returns to the video, so keep what was entered. */
function saveDraft() {
  if (!stream) return;
  const values = Object.fromEntries(DRAFT_FIELDS.map((id) => [id, $(id).value]));
  browserAPI.storage.session.set({ [DRAFT_KEY]: { key: streamKey(), values } });
}

async function restoreDraft() {
  const draft = (await browserAPI.storage.session.get(DRAFT_KEY))[DRAFT_KEY];
  if (!stream || draft?.key !== streamKey()) return showForm(false);
  for (const [id, value] of Object.entries(draft.values)) $(id).value = value;
  showForm(true);
}

async function handleUseCurrentTime(e) {
  const input = $(e.currentTarget.dataset.target);
  const info = await askTab({ type: MSG.GET_STREAM_INFO });
  if (info?.currentTime === undefined) return;
  input.value = formatTimestamp(info.currentTime);
  saveDraft();
}

function showFormError(text, inputs = []) {
  $('custom-error').hidden = !text;
  $('custom-error').textContent = text;
  for (const id of ['custom-start', 'custom-end']) $(id).setAttribute('aria-invalid', String(inputs.includes(id)));
  if (inputs.length) $(inputs[0]).focus();
}

async function handleCustomSkipSubmit(e) {
  e.preventDefault();
  if (!stream) return;
  const startTime = parseTimeToSeconds($('custom-start').value);
  const endTime = parseTimeToSeconds($('custom-end').value);
  const category = $('custom-category').value;

  if (isNaN(startTime)) return showFormError(t('Enter a start time like 1:30.'), ['custom-start']);
  if (isNaN(endTime)) return showFormError(t('Enter an end time like 2:15.'), ['custom-end']);
  if (endTime <= startTime) return showFormError(t('The end has to be later than the start.'), ['custom-end']);
  showFormError('');

  await attempt(t('Could not save the skip.'), async () => {
    const { platform, videoId, title } = stream;
    const response = await browserAPI.runtime.sendMessage({
      type: MSG.SAVE_CUSTOM_SEGMENT, platform, videoId, title,
      segment: { startTime, endTime, category, label: $('custom-label').value.trim() },
    });
    if (!response?.success) throw new Error(response?.error || '');

    await browserAPI.storage.session.remove(DRAFT_KEY);
    for (const id of ['custom-start', 'custom-end', 'custom-label']) $(id).value = '';
    showForm(false);
    const name = t(CATEGORIES[category].label);
    if (prefs[category] !== 'off') notify(t('{name} at {time} saved.', { name, time: formatTimestamp(startTime) }));
    else {
      notify(t('Saved, but {name} is turned off.', { name }), {
        action: t('Turn on'), onAction: () => savePrefs({ [category]: 'skip' }),
      });
    }
  });
}

/* ─── Scan with AI ─── */

async function handleScan() {
  if (!stream) return;
  if (!isAIConfigured(await getAISettings())) {
    selectTab('settings');
    $('settings-ai').open = true;
    $('ai-api-key').focus();
    notify(t('Add an API key first, or choose a model on your computer.'));
    return;
  }

  const { platform, videoId, title } = stream;
  const button = $('btn-ai-scan');
  button.disabled = true;
  button.textContent = t('Scanning…');
  $('scan-hint').textContent = t('This can take a minute. The picture may jump while it is being read.');
  try {
    const response = await browserAPI.runtime.sendMessage({ type: MSG.ANALYZE_WITH_AI, tabId, platform, videoId, title });
    if (!response?.skipMap) throw new Error(response?.error || 'The extension did not answer.');
    const { segments, confidence } = response.skipMap;
    if (segments.length === 0) $('scan-hint').textContent = t('Scan finished: nothing to skip in this video.');
    else {
      $('scan-hint').textContent = [
        t('The scan found {parts}.', { parts: parts(segments.length) }),
        confidence === 'low' && t('They are guesses from the title, so you will be asked before each one.'),
      ].filter(Boolean).join(' ');
    }
  } catch (err) {
    $('scan-hint').textContent = '';
    notify(`${t('The scan failed.')} ${t(err.message)}`, { error: true });
  } finally {
    button.disabled = false;
    button.textContent = t('Scan with AI');
  }
}

/* ──────────────────────────────────────────
   Preferences
   ────────────────────────────────────────── */

const savePrefs = (changes) => attempt(t('Could not save the setting.'), () => setPreferences(changes));

const ACTION_LABELS = {
  skip: 'Skip', ask: 'Ask first', fast: 'Play at 2×', mute: 'Mute', hide: 'Hide picture', off: 'Off',
};

const SENSITIVE = ['gore', 'horror', 'nsfw'];

function buildFilters() {
  const row = (id) => {
    const { label, description, svg: markup } = CATEGORIES[id];
    return h('label', { class: 'row', style: catColor(id) },
      h('span', { class: 'cat-icon' }, svg(markup)),
      h('span', { class: 'row-text' },
        h('span', { class: 'row-title' }, t(label)),
        h('span', { class: 'row-sub' }, t(description))),
      h('select', { id: `action-${id}`, 'data-action': id },
        ...ACTIONS.map((action) => new Option(t(ACTION_LABELS[action]), action))));
  };
  const pacing = ['intro', 'recap', 'sponsor', 'filler', 'outro'];
  $('filters-pacing').append(...pacing.map(row));
  $('filters-sensitive').append(...SENSITIVE.map(row));
  $('custom-category').append(...[...pacing, ...SENSITIVE].map((id) => new Option(t(CATEGORIES[id].label), id)));
}

function buildThemes() {
  $('theme-list').append(...Object.entries(THEMES).map(([id, { label }]) =>
    h('label', { class: 'theme', style: themeVars(id) },
      h('input', { type: 'radio', name: 'theme', value: id, onchange: () => savePrefs({ theme: id }) }),
      h('span', {}, label))));
}

function applyTheme(id) {
  document.body.style.cssText = themeVars(id);
  localStorage.setItem('theme', id); // Read before the first paint next time
}

function applyPreferences(next) {
  const { language } = prefs;
  prefs = normalizePrefs(next);
  if (isStarted && prefs.language !== language) return location.reload();
  for (const input of document.querySelectorAll('[data-pref]')) input.checked = Boolean(prefs[input.dataset.pref]);
  for (const select of document.querySelectorAll('[data-action]')) {
    select.value = prefs[select.dataset.action];
    select.classList.toggle('is-off', select.value === 'off');
  }
  $('language').value = prefs.language;

  document.body.classList.toggle('paused', !prefs.enabled);
  $('master-state').textContent = t(prefs.enabled ? 'On' : 'Off');

  applyTheme(prefs.theme);
  const selected = document.querySelector(`input[name="theme"][value="${prefs.theme}"]`);
  if (selected) selected.checked = true;
  $('value-theme').textContent = getTheme(prefs.theme).label;
  const sources = ['useSkipButtons', 'useChapters', 'useSponsorBlock'];
  $('value-sources').textContent = t('{n} of {total} on', { n: sources.filter((id) => prefs[id]).length, total: sources.length });
  $('value-display').textContent =
    [prefs.showOverlayUI && t('Messages'), prefs.showTimelineMarkers && t('Marks')].filter(Boolean).join(', ') || t('Nothing');
  renderSegments();
}

/* ──────────────────────────────────────────
   Stats
   ────────────────────────────────────────── */

async function renderStats() {
  const { totalSeconds = 0, byCategory = {} } = await getTimeSaved();
  $('no-stats').hidden = totalSeconds > 0;
  $('has-stats').hidden = totalSeconds <= 0;
  $('total-time-saved').textContent = formatDuration(totalSeconds);

  const shares = CATEGORY_IDS
    .map((id) => ({ id, seconds: byCategory[id] || 0 }))
    .filter(({ seconds }) => seconds > 0)
    .sort((a, b) => b.seconds - a.seconds);
  $('stats-share').replaceChildren(...shares.map(({ id, seconds }) => h('i', { style: `${catColor(id)};flex:${seconds}` })));
  $('stats-list').replaceChildren(...shares.map(({ id, seconds }) =>
    h('li', { class: 'row', style: catColor(id) },
      h('span', { class: 'chip' }),
      h('span', { class: 'row-text row-title' }, t(CATEGORIES[id].label)),
      h('span', { class: 'row-value' }, formatDuration(seconds)))));
}

/* ──────────────────────────────────────────
   Saved videos
   ────────────────────────────────────────── */

async function renderSavedMaps() {
  const [custom, ai, imported] = await Promise.all([getCustomSkipMaps(), getAIMaps(), getImportedMaps()]);
  const keys = [...new Set([custom, ai, imported].flatMap(Object.keys))];
  $('value-maps').textContent = keys.length || t('None');

  const list = keys.map((key) => {
    const sources = [[custom[key], SOURCES.custom], [ai[key], SOURCES.ai], [imported[key], SOURCES.imported]].filter(([map]) => map);
    const title = sources.find(([map]) => map.title)?.[0].title || key;
    const count = sources.reduce((sum, [map]) => sum + map.segments.length, 0);
    return h('li', { class: 'row' },
      h('span', { class: 'row-text' },
        h('span', { class: 'row-title clip', title }, title),
        h('span', { class: 'row-sub' }, [parts(count), ...sources.map(([, source]) => t(source.text))].join(' · '))),
      iconButton(REMOVE_ICON, t('Remove {name}', { name: title }), () => removeWithUndo(t('Saved parts removed.'), async () => {
        if (custom[key]) await deleteCustomMap(key);
        if (ai[key]) await deleteAIMap(ai[key].platform, ai[key].videoId);
        if (imported[key]) await deleteImportedMap(key);
      })));
  });
  $('saved-maps-list').replaceChildren(...(list.length ? list
    : [h('li', { class: 'hint' }, t('Videos you add skips to, scan or import are listed here.'))]));
}

async function handleImportFile(e) {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  await attempt(t('The file could not be imported.'), async () => {
    const { imported, skipped, errors } = await importMaps(JSON.parse(await file.text()));
    if (errors.length) console.warn('[SkipLazier] Import errors:', errors);
    notify([t('Videos imported: {n}.', { n: imported }), skipped && t('Left out: {n}.', { n: skipped })].filter(Boolean).join(' '), { error: errors.length > 0 });
  });
}

const handleExportMaps = () => attempt(t('Export failed.'), async () => {
  const blob = new Blob([JSON.stringify(await exportMaps(), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  h('a', { href: url, download: `skiplazier-maps-${new Date().toISOString().split('T')[0]}.json` }).click();
  URL.revokeObjectURL(url);
  notify(t('Saved parts exported.'));
});

/* ─── Lists and codes from others ─── */

async function renderLists() {
  const lists = Object.entries(await getLists());
  $('value-lists').textContent = lists.length || t('None');
  $('lists').replaceChildren(...lists.map(([url, { name, maps, updatedAt }]) =>
    h('li', { class: 'row' },
      h('span', { class: 'row-text' },
        h('span', { class: 'row-title clip', title: url }, name),
        h('span', { class: 'row-sub' }, t('{n} videos, updated {date}', {
          n: Object.keys(maps).length, date: new Date(updatedAt).toLocaleDateString(t.language),
        }))),
      iconButton(REMOVE_ICON, t('Remove {name}', { name }), () =>
        removeWithUndo(t('{name} removed.', { name }), () => deleteList(url))))));
}

async function handleAddList(e) {
  e.preventDefault();
  const text = $('list-url').value.trim();
  if (!text) return;
  $('btn-add-list').disabled = true;
  await attempt(t('Not added.'), async () => {
    const shared = decodeShareCode(text);
    if (shared) {
      await importMaps(shared);
      notify(t('Added skips for {name}.', { name: Object.values(shared.maps)[0].title || t('one video') }));
    } else {
      const res = await browserAPI.runtime.sendMessage({ type: MSG.ADD_LIST, url: text });
      if (!res?.success) throw new Error(res?.error || '');
      notify(t('{name} added. Videos: {n}.', { name: res.name, n: res.count }));
    }
    $('list-url').value = '';
  });
  $('btn-add-list').disabled = false;
}

/* ──────────────────────────────────────────
   AI Settings
   ────────────────────────────────────────── */

/** Value of the model option that reveals the free-text model field */
const CUSTOM_MODEL = '__custom__';

/** API keys typed or saved per provider while the popup is open */
let apiKeys = {};
let selectedProvider = 'gemini';

function updateProviderFields(provider, selectedModel) {
  const { models, keyUrl } = PROVIDERS[provider];
  const isLocal = provider === 'local';
  $('wrap-ai-model').hidden = isLocal;
  $('wrap-custom-endpoint').hidden = !isLocal;
  $('key-link').hidden = !keyUrl;
  if (keyUrl) $('key-link').href = keyUrl;
  $('ai-api-key').placeholder = isLocal ? t('Usually not needed') : '';

  $('ai-model').replaceChildren(
    ...[...models, { value: CUSTOM_MODEL, label: t('Another model…') }].map(({ value, label }) => new Option(label, value))
  );
  if (!isLocal) {
    const listed = !selectedModel || models.some((m) => m.value === selectedModel);
    $('ai-model').value = listed ? selectedModel || models[0].value : CUSTOM_MODEL;
    if (!listed) $('ai-custom-model').value = selectedModel;
  }
  updateCustomModelField();
}

function updateCustomModelField() {
  $('wrap-custom-model').hidden = $('ai-provider').value !== 'local' && $('ai-model').value !== CUSTOM_MODEL;
}

async function loadAISettings() {
  const ai = await getAISettings();
  $('toggle-ai-auto').checked = Boolean(ai.enabled && ai.autoAnalyze);
  $('auto-limit').value = ai.autoLimit;
  $('ai-provider').value = selectedProvider = ai.provider;
  apiKeys = { ...ai.apiKeys };
  $('ai-api-key').value = apiKeys[ai.provider] || '';
  $('ai-custom-endpoint').value = ai.customEndpoint;
  $('ai-custom-model').value = ai.customModel;
  updateProviderFields(ai.provider, ai.model);
  await updateAIStatus();
}

/** The state shown next to "AI detection", and the scan limit. */
async function updateAIStatus() {
  const ai = await getAISettings();
  const auto = ai.enabled && ai.autoAnalyze;
  $('value-ai').textContent = !isAIConfigured(ai) ? t('Not set up')
    : `${t(PROVIDERS[ai.provider].label)}, ${t(auto ? 'automatic' : 'on request')}`;

  const { unlimited, maxAIScans } = await checkAILimit();
  const { aiScanCount } = await getUsage();
  $('usage-hint').textContent = unlimited
    ? t('{n} scans so far this month', { n: aiScanCount })
    : t('{n} of {total} scans left this month', { n: Math.max(0, maxAIScans - aiScanCount), total: maxAIScans });
  $('premium-section').hidden = !PREMIUM_CONFIG.enabled || unlimited === 'premium';
}

function handleProviderChange() {
  apiKeys[selectedProvider] = $('ai-api-key').value.trim();
  selectedProvider = $('ai-provider').value;
  $('ai-api-key').value = apiKeys[selectedProvider] || '';
  if (selectedProvider === 'local') $('ai-custom-model').value ||= 'llama3.2';
  updateProviderFields(selectedProvider);
}

/** Read the provider form. */
function readAISettingsForm() {
  const provider = $('ai-provider').value;
  const customModel = $('ai-custom-model').value.trim();
  const useCustomModel = provider === 'local' || $('ai-model').value === CUSTOM_MODEL;
  if (useCustomModel && !customModel) throw new Error('Enter a model ID.');

  apiKeys[provider] = $('ai-api-key').value.trim();
  return {
    provider,
    model: useCustomModel ? customModel : $('ai-model').value,
    ...(provider === 'local' && { customModel }),
    customEndpoint: $('ai-custom-endpoint').value.trim() || 'http://localhost:11434/v1',
    apiKey: apiKeys[provider],
    apiKeys: { ...apiKeys },
  };
}

const handleSaveAISettings = () => attempt(t('Not saved.'), async () => {
  await setAISettings(readAISettingsForm());
  notify(t('AI settings saved.'));
});

async function handleTestAIKey() {
  const button = $('btn-test-ai-key');
  button.disabled = true;
  await attempt(t('No connection.'), async () => {
    const settings = readAISettingsForm();
    if (!isAIConfigured(settings)) throw new Error('Enter an API key first.');
    const res = await browserAPI.runtime.sendMessage({ type: MSG.TEST_AI_KEY, settings });
    if (!res?.success) throw new Error(res?.error || 'The provider did not answer.');
    notify(t('Connected to {name}.', { name: t(PROVIDERS[settings.provider].label) }));
  });
  button.disabled = false;
}

function handleToggleKeyVisibility() {
  const show = $('ai-api-key').type === 'password';
  $('ai-api-key').type = show ? 'text' : 'password';
  $('btn-toggle-key').textContent = t(show ? 'Hide' : 'Show');
  $('btn-toggle-key').setAttribute('aria-label', t(show ? 'Hide API key' : 'Show API key'));
}

/* ──────────────────────────────────────────
   Tabs, Events & Start
   ────────────────────────────────────────── */

const tabs = [...document.querySelectorAll('.tab')];

function selectTab(name) {
  for (const tab of tabs) {
    const selected = tab.id === `for-${name}`;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    $(tab.getAttribute('aria-controls')).hidden = !selected;
  }
  document.querySelector('main').scrollTop = 0;
}

function handleTabKeys(e) {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (!step) return;
  const next = tabs[(tabs.indexOf(document.activeElement) + step + tabs.length) % tabs.length];
  next.focus();
  next.click();
}

function handleStorageChange(changes, areaName) {
  if (areaName !== 'local') return;
  const changed = (...names) => names.some((name) => changes[STORAGE_KEYS[name]]);

  if (changed('PREFERENCES')) applyPreferences(changes[STORAGE_KEYS.PREFERENCES].newValue);
  if (changed('SOURCE_RULES')) {
    sourceRules = changes[STORAGE_KEYS.SOURCE_RULES].newValue || {};
    renderSourceRule();
    renderSegments();
  }
  if (changed('LISTS')) renderLists();
  if (changed('AI_MAPS', 'CUSTOM_MAPS', 'IMPORTED_MAPS', 'HIDDEN_SEGMENTS', 'LISTS', 'PREFERENCES')) loadSegments();
  if (changed('AI_MAPS', 'CUSTOM_MAPS', 'IMPORTED_MAPS')) renderSavedMaps();
  if (changed('USAGE', 'PREMIUM', 'AI_SETTINGS')) updateAIStatus();
  if (changed('TIME_SAVED')) renderStats();
}

function bindEvents() {
  const on = (id, event, handler) => $(id).addEventListener(event, handler);

  for (const tab of tabs) tab.addEventListener('click', () => selectTab(tab.id.replace('for-', '')));
  document.querySelector('.tabs').addEventListener('keydown', handleTabKeys);

  document.addEventListener('change', ({ target }) => {
    if (target.dataset.pref) savePrefs({ [target.dataset.pref]: target.checked });
    else if (target.dataset.action) savePrefs({ [target.dataset.action]: target.value });
  });

  on('btn-try', 'click', () => browserAPI.tabs.create({ url: SAMPLE_VIDEO_URL }));
  on('btn-reload', 'click', () => browserAPI.tabs.reload(tabId));
  on('btn-show-form', 'click', () => {
    showForm($('custom-skip-form').hidden);
    if (!$('custom-skip-form').hidden) $('custom-skip-form').scrollIntoView({ block: 'end' });
  });
  on('btn-ai-scan', 'click', handleScan);
  on('custom-skip-form', 'submit', handleCustomSkipSubmit);
  on('custom-skip-form', 'input', saveDraft);
  document.querySelectorAll('[data-target]').forEach((btn) => btn.addEventListener('click', handleUseCurrentTime));

  on('btn-import-maps', 'click', () => $('import-file').click());
  on('import-file', 'change', handleImportFile);
  on('btn-export-maps', 'click', handleExportMaps);

  on('toggle-ai-auto', 'change', (e) =>
    attempt(t('Could not save the setting.'), () => setAISettings({ enabled: e.target.checked, autoAnalyze: e.target.checked })));
  on('ai-provider', 'change', handleProviderChange);
  on('ai-model', 'change', updateCustomModelField);
  on('btn-save-ai-settings', 'click', handleSaveAISettings);
  on('btn-test-ai-key', 'click', handleTestAIKey);
  on('btn-toggle-key', 'click', handleToggleKeyVisibility);
  on('auto-limit', 'change', (e) => attempt(t('Could not save the setting.'), () => {
    const value = Math.round(Number(e.target.value));
    return setAISettings({ autoLimit: value >= 0 && e.target.value !== '' ? value : DEFAULT_AI_SETTINGS.autoLimit });
  }));
  on('language', 'change', (e) => savePrefs({ language: e.target.value }));
  on('btn-share', 'click', handleShare);
  on('list-form', 'submit', handleAddList);
  on('btn-mark', 'click', async () => {
    const res = await askTab({ type: MSG.START_MARK });
    if (res?.success) window.close();
    else notify(t('Start the video first.'));
  });
  for (const id of ['rule-off', 'rule-start', 'rule-end']) on(id, 'change', saveSourceRule);
  on('btn-start', 'click', finishWelcome);

  document.querySelectorAll('[data-plan]').forEach((btn) =>
    btn.addEventListener('click', () => browserAPI.tabs.create({ url: getCheckoutUrl(btn.dataset.plan) })));

  browserAPI.storage.onChanged.addListener(handleStorageChange);
}

/* ─── Welcome ─── */

function showWelcome(show) {
  $('welcome').hidden = !show;
  document.querySelector('.tabs').hidden = show;
  if (show) for (const panel of document.querySelectorAll('[role="tabpanel"]')) panel.hidden = true;
  else selectTab('video');
}

async function finishWelcome() {
  const chosen = (name) => document.querySelector(`#welcome input[value="${name}"]`).checked;
  const when = (name, action) => (chosen(name) ? action : 'off');
  await savePrefs({
    sponsor: when('youtube', 'skip'), filler: when('youtube', 'skip'),
    intro: when('series', 'skip'), recap: when('series', 'skip'), outro: when('next', 'skip'),
    gore: when('sensitive', 'hide'), horror: when('sensitive', 'hide'), nsfw: when('sensitive', 'hide'),
    onboarded: true,
  });
  showWelcome(false);
}

const REPOSITORY_URL = 'https://github.com/barisatay0/skiplazier';
/** SponsorBlock knows an intro in its first seconds, so a skip shows at once. */
const SAMPLE_VIDEO_URL = 'https://www.youtube.com/watch?v=zjkBMFhNj_g';

let isStarted = false;

async function init() {
  const stored = await getPreferences();
  setLanguage(stored.language);
  translatePage();
  sourceRules = await getSourceRules();
  buildFilters();
  buildThemes();
  bindEvents();
  const { version } = browserAPI.runtime.getManifest();
  $('value-version').textContent = version;
  $('link-source').href = REPOSITORY_URL;
  $('link-report').href = `${REPOSITORY_URL}/issues/new?body=${encodeURIComponent(`\n\nSkipLazier ${version}, ${navigator.userAgent}`)}`;

  applyPreferences(stored);
  isStarted = true;
  if (!prefs.onboarded) showWelcome(true);
  const [tab] = await browserAPI.tabs.query({ active: true, currentWindow: true });
  tabId = tab?.id ?? null;
  await syncStream();
  setInterval(syncStream, 1000);
  await Promise.all([renderStats(), renderSavedMaps(), renderLists(), loadAISettings()]);
}

applyTheme(localStorage.getItem('theme') || DEFAULT_PREFS.theme);
init().catch((err) => {
  console.error('[SkipLazier] Popup failed to start:', err);
  notify(`${t('Something went wrong.')} ${err.message}`, { error: true });
});
