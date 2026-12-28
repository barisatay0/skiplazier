/**
 * SkipLazier — Popup Controller
 *
 * Four sections: the video of this tab, the filters, statistics and settings.
 * Every switch is saved at once; storage changes flow back into the page.
 */

import { CATEGORIES, CATEGORY_IDS, DEFAULT_PREFS, MSG, STORAGE_KEYS, PREMIUM_CONFIG } from '../shared/constants.js';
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
  resetAIScanUsage,
  browserAPI
} from '../shared/storage-utils.js';
import { PROVIDERS, isAIConfigured } from '../shared/ai-providers.js';
import { formatDuration, formatTimestamp, parseTimeToSeconds } from '../shared/segments.js';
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
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

let noticeTimer = null;

/** Show a message at the bottom, optionally with a button. */
function notify(text, { error = false, action, onAction } = {}) {
  $('notice-text').textContent = text;
  $('notice').classList.toggle('error', error);
  $('notice-action').textContent = action || 'Close';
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
    notify(`${failure} ${err.message}`, { error: true });
  }
}

/* ──────────────────────────────────────────
   State
   ────────────────────────────────────────── */

let prefs = { ...DEFAULT_PREFS };

/** Tab the popup was opened on, and the video it plays (null when there is none) */
let tabId = null;
let stream = null;

/** Parts known for the video: `rows` per source, `merged` as the player uses them */
let rows = [];
let merged = [];

const streamKey = () => `${stream.platform}:${stream.videoId}`;

const SOURCES = {
  bundled: { text: 'Bundled' },
  custom: { text: 'Added by you', remove: (seg, i) => deleteCustomSegment(stream.platform, stream.videoId, i) },
  ai: { text: 'AI', remove: (seg, i) => deleteAISegment(stream.platform, stream.videoId, i) },
  imported: { text: 'Imported', remove: (seg, i) => deleteImportedSegment(streamKey(), i) },
  sponsorblock: { text: 'SponsorBlock', remove: (seg) => hideSegment(streamKey(), seg) },
};

/** Delete rules, with a way back. */
async function removeWithUndo(message, remove) {
  await attempt('Could not remove it.', async () => {
    const restore = await snapshotMaps();
    await remove();
    notify(message, { action: 'Undo', onAction: () => attempt('Could not undo.', restore) });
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
  const lengthChanged = next?.duration !== stream?.duration;
  if (!next && !stream && !$('no-video').hidden) return;

  stream = next;
  $('no-video').hidden = Boolean(stream);
  $('has-video').hidden = !stream;
  if (!stream) return;

  $('video-title').textContent = stream.title;
  $('video-source').textContent = stream.platformLabel;
  if (changed) {
    $('scan-hint').textContent = '';
    await Promise.all([loadSegments(), restoreDraft()]);
  } else if (lengthChanged) {
    renderSegments();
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

  merged = response?.skipMap?.segments || [];
  rows = (response?.sources || [])
    .flatMap(({ source, segments }) => segments.map((seg, index) => ({ seg, index, source: SOURCES[source] })))
    .sort((a, b) => a.seg.startTime - b.seg.startTime);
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

function summaryText() {
  const active = merged.filter((seg) => prefs[seg.category]);
  if (!prefs.enabled) return 'SkipLazier is off, so this video plays in full.';
  if (rows.length === 0) return 'Nothing to skip is known for this video yet.';
  if (active.length === 0) return `${plural(rows.length, 'part')} found, in categories you have turned off.`;
  const time = formatDuration(coveredTime(active));
  return prefs.skipMode === 'prompt'
    ? `You will be asked about ${plural(active.length, 'part')}, ${time} in total.`
    : `${plural(active.length, 'part')} to skip, saving you ${time}.`;
}

function renderSegments() {
  if (!stream) return;
  $('summary').textContent = summaryText();

  const { duration } = stream;
  $('time-end').textContent = duration ? formatTimestamp(duration) : '';
  $('timeline').replaceChildren(
    ...(duration ? rows : []).map(({ seg }) => h('i', {
      class: prefs[seg.category] ? null : 'off',
      style: `${catColor(seg.category)};left:${(seg.startTime / duration) * 100}%;width:${((Math.min(seg.endTime, duration) - seg.startTime) / duration) * 100}%`,
      title: `${CATEGORIES[seg.category].label} ${formatTimestamp(seg.startTime)}–${formatTimestamp(seg.endTime)}`,
    })),
    h('i', { class: 'playhead', id: 'playhead' })
  );
  updatePlayhead();

  $('segment-list').replaceChildren(...rows.map(({ seg, index, source }) => {
    const { label } = CATEGORIES[seg.category];
    const on = prefs[seg.category];
    const start = formatTimestamp(seg.startTime);
    const details = [source.text, seg.confidence === 'low' && 'asks first', seg.label].filter(Boolean).join(' · ');
    return h('li', { class: `row${on ? '' : ' off'}`, style: catColor(seg.category) },
      h('span', { class: 'chip' }),
      h('span', { class: 'row-text' },
        h('span', { class: 'row-title' }, label),
        h('span', { class: 'row-sub clip', title: details }, details)),
      h('span', { class: 'row-value' }, `${start}–${formatTimestamp(seg.endTime)}`),
      !on && h('button', {
        class: 'small-btn', type: 'button', 'aria-label': `Turn on ${label}`,
        onclick: () => savePrefs({ [seg.category]: true }),
      }, 'Turn on'),
      iconButton(PLAY_ICON, `Watch from ${start}`, () => askTab({ type: MSG.JUMP_TO, videoId: stream.videoId, time: seg.startTime })),
      source.remove && iconButton(REMOVE_ICON, `Remove ${label} at ${start}`, () =>
        removeWithUndo(`${label} at ${start} removed.`, () => source.remove(seg, index))));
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

  if (isNaN(startTime)) return showFormError('Enter a start time like 1:30.', ['custom-start']);
  if (isNaN(endTime)) return showFormError('Enter an end time like 2:15.', ['custom-end']);
  if (endTime <= startTime) return showFormError('The end has to be later than the start.', ['custom-end']);
  showFormError('');

  await attempt('Could not save the skip.', async () => {
    const { platform, videoId, title } = stream;
    const response = await browserAPI.runtime.sendMessage({
      type: MSG.SAVE_CUSTOM_SEGMENT, platform, videoId, title,
      segment: { startTime, endTime, category, label: $('custom-label').value.trim() },
    });
    if (!response?.success) throw new Error(response?.error || '');

    await browserAPI.storage.session.remove(DRAFT_KEY);
    for (const id of ['custom-start', 'custom-end', 'custom-label']) $(id).value = '';
    showForm(false);
    const { label } = CATEGORIES[category];
    if (prefs[category]) notify(`${label} at ${formatTimestamp(startTime)} saved.`);
    else notify(`Saved, but ${label} is turned off.`, { action: 'Turn on', onAction: () => savePrefs({ [category]: true }) });
  });
}

/* ─── Scan with AI ─── */

async function handleScan() {
  if (!stream) return;
  if (!isAIConfigured(await getAISettings())) {
    selectTab('settings');
    $('settings-ai').open = true;
    $('ai-api-key').focus();
    notify('Add an API key first, or choose a model on your computer.');
    return;
  }

  const { platform, videoId, title } = stream;
  const button = $('btn-ai-scan');
  button.disabled = true;
  button.textContent = 'Scanning…';
  $('scan-hint').textContent = 'This can take a minute. The picture may jump while it is being read.';
  try {
    const response = await browserAPI.runtime.sendMessage({ type: MSG.ANALYZE_WITH_AI, tabId, platform, videoId, title });
    if (!response?.skipMap) throw new Error(response?.error || 'The extension did not answer.');
    const { segments, confidence } = response.skipMap;
    if (segments.length === 0) $('scan-hint').textContent = 'Scan finished: nothing to skip in this video.';
    else {
      $('scan-hint').textContent = `The scan found ${plural(segments.length, 'part')}.${
        confidence === 'low' ? ' They are guesses from the title, so you will be asked before each one.' : ''}`;
    }
  } catch (err) {
    $('scan-hint').textContent = '';
    notify(`The scan failed. ${err.message}`, { error: true });
  } finally {
    button.disabled = false;
    button.textContent = 'Scan with AI';
  }
}

/* ──────────────────────────────────────────
   Preferences
   ────────────────────────────────────────── */

const savePrefs = (changes) => attempt('Could not save the setting.', () => setPreferences(changes));

const SENSITIVE = ['gore', 'horror', 'nsfw'];

function buildFilters() {
  const row = (id) => {
    const { label, description, svg: markup } = CATEGORIES[id];
    return h('label', { class: 'row', style: catColor(id) },
      h('span', { class: 'cat-icon' }, svg(markup)),
      h('span', { class: 'row-text' },
        h('span', { class: 'row-title' }, label),
        h('span', { class: 'row-sub' }, description)),
      h('input', { class: 'switch', type: 'checkbox', id: `toggle-${id}`, 'data-pref': id }));
  };
  const pacing = ['intro', 'recap', 'sponsor', 'filler', 'outro'];
  $('filters-pacing').append(...pacing.map(row));
  $('filters-sensitive').prepend(...SENSITIVE.map(row));
  $('custom-category').append(...[...pacing, ...SENSITIVE].map((id) => new Option(CATEGORIES[id].label, id)));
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
  prefs = { ...DEFAULT_PREFS, ...next };
  for (const input of document.querySelectorAll('[data-pref]')) input.checked = Boolean(prefs[input.dataset.pref]);
  $(prefs.skipMode === 'prompt' ? 'mode-prompt' : 'mode-auto').checked = true;

  document.body.classList.toggle('paused', !prefs.enabled);
  $('master-state').textContent = prefs.enabled ? 'On' : 'Off';

  applyTheme(prefs.theme);
  const selected = document.querySelector(`input[name="theme"][value="${prefs.theme}"]`);
  if (selected) selected.checked = true;
  $('value-theme').textContent = getTheme(prefs.theme).label;
  $('value-sponsorblock').textContent = prefs.useSponsorBlock ? 'On' : 'Off';
  $('value-display').textContent =
    [prefs.showOverlayUI && 'Messages', prefs.showTimelineMarkers && 'Marks'].filter(Boolean).join(', ') || 'Nothing';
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

  const parts = CATEGORY_IDS
    .map((id) => ({ id, seconds: byCategory[id] || 0 }))
    .filter(({ seconds }) => seconds > 0)
    .sort((a, b) => b.seconds - a.seconds);
  $('stats-share').replaceChildren(...parts.map(({ id, seconds }) => h('i', { style: `${catColor(id)};flex:${seconds}` })));
  $('stats-list').replaceChildren(...parts.map(({ id, seconds }) =>
    h('li', { class: 'row', style: catColor(id) },
      h('span', { class: 'chip' }),
      h('span', { class: 'row-text row-title' }, CATEGORIES[id].label),
      h('span', { class: 'row-value' }, formatDuration(seconds)))));
}

/* ──────────────────────────────────────────
   Saved videos
   ────────────────────────────────────────── */

async function renderSavedMaps() {
  const [custom, ai, imported] = await Promise.all([getCustomSkipMaps(), getAIMaps(), getImportedMaps()]);
  const keys = [...new Set([custom, ai, imported].flatMap(Object.keys))];
  $('value-maps').textContent = keys.length || 'None';

  const list = keys.map((key) => {
    const sources = [[custom[key], SOURCES.custom], [ai[key], SOURCES.ai], [imported[key], SOURCES.imported]].filter(([map]) => map);
    const title = sources.find(([map]) => map.title)?.[0].title || key;
    const count = sources.reduce((sum, [map]) => sum + map.segments.length, 0);
    return h('li', { class: 'row' },
      h('span', { class: 'row-text' },
        h('span', { class: 'row-title clip', title }, title),
        h('span', { class: 'row-sub' }, [plural(count, 'part'), ...sources.map(([, source]) => source.text)].join(' · '))),
      iconButton(REMOVE_ICON, `Remove ${title}`, () => removeWithUndo('Saved parts removed.', async () => {
        if (custom[key]) await deleteCustomMap(key);
        if (ai[key]) await deleteAIMap(ai[key].platform, ai[key].videoId);
        if (imported[key]) await deleteImportedMap(key);
      })));
  });
  $('saved-maps-list').replaceChildren(...(list.length ? list
    : [h('li', { class: 'hint' }, 'Videos you add skips to, scan or import are listed here.')]));
}

async function handleImportFile(e) {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  await attempt('The file could not be imported.', async () => {
    const { imported, skipped, errors } = await importMaps(JSON.parse(await file.text()));
    if (errors.length) console.warn('[SkipLazier] Import errors:', errors);
    notify(`Imported ${plural(imported, 'video')}${skipped ? `, left out ${skipped}` : ''}.`, { error: errors.length > 0 });
  });
}

const handleExportMaps = () => attempt('Export failed.', async () => {
  const blob = new Blob([JSON.stringify(await exportMaps(), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  h('a', { href: url, download: `skiplazier-maps-${new Date().toISOString().split('T')[0]}.json` }).click();
  URL.revokeObjectURL(url);
  notify('Saved parts exported.');
});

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
  $('ai-api-key').placeholder = isLocal ? 'Usually not needed' : '';

  $('ai-model').replaceChildren(
    ...[...models, { value: CUSTOM_MODEL, label: 'Another model…' }].map(({ value, label }) => new Option(label, value))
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
  $('toggle-dev-unlimited').checked = Boolean(ai.devUnlimited);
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
  $('value-ai').textContent = !isAIConfigured(ai) ? 'Not set up' : `${PROVIDERS[ai.provider].label}, ${auto ? 'automatic' : 'on request'}`;

  const { unlimited, aiScanCount, maxAIScans, aiLimitReached } = await checkAILimit();
  $('usage-meter').hidden = Boolean(unlimited);
  if (unlimited) {
    $('usage-hint').textContent = {
      premium: 'Your plan has no scan limit.',
      local: 'Models on your computer have no scan limit.',
      dev: 'The scan limit is off (Developer).',
    }[unlimited];
  } else {
    $('usage-bar-fill').style.width = `${Math.min(100, (aiScanCount / maxAIScans) * 100)}%`;
    $('usage-meter').setAttribute('aria-valuemax', maxAIScans);
    $('usage-meter').setAttribute('aria-valuenow', aiScanCount);
    $('usage-hint').textContent = aiLimitReached
      ? `All ${maxAIScans} scans of this month are used. Models on your computer have no limit.`
      : `${maxAIScans - aiScanCount} of ${maxAIScans} scans left this month`;
  }
  $('premium-section').hidden = !PREMIUM_CONFIG.enabled || unlimited === 'premium';
  $('dev-controls').hidden = PREMIUM_CONFIG.enabled;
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

const handleSaveAISettings = () => attempt('Not saved.', async () => {
  await setAISettings(readAISettingsForm());
  notify('AI settings saved.');
});

async function handleTestAIKey() {
  const button = $('btn-test-ai-key');
  button.disabled = true;
  await attempt('No connection.', async () => {
    const settings = readAISettingsForm();
    if (!isAIConfigured(settings)) throw new Error('Enter an API key first.');
    const res = await browserAPI.runtime.sendMessage({ type: MSG.TEST_AI_KEY, settings });
    if (!res?.success) throw new Error(res?.error || 'The provider did not answer.');
    notify(`Connected to ${PROVIDERS[settings.provider].label}.`);
  });
  button.disabled = false;
}

function handleToggleKeyVisibility() {
  const show = $('ai-api-key').type === 'password';
  $('ai-api-key').type = show ? 'text' : 'password';
  $('btn-toggle-key').textContent = show ? 'Hide' : 'Show';
  $('btn-toggle-key').setAttribute('aria-label', `${show ? 'Hide' : 'Show'} API key`);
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
  if (changed('AI_MAPS', 'CUSTOM_MAPS', 'IMPORTED_MAPS', 'HIDDEN_SEGMENTS', 'PREFERENCES')) loadSegments();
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
    else if (target.name === 'skipMode') savePrefs({ skipMode: target.value });
  });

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
    attempt('Could not save the setting.', () => setAISettings({ enabled: e.target.checked, autoAnalyze: e.target.checked })));
  on('ai-provider', 'change', handleProviderChange);
  on('ai-model', 'change', updateCustomModelField);
  on('btn-save-ai-settings', 'click', handleSaveAISettings);
  on('btn-test-ai-key', 'click', handleTestAIKey);
  on('btn-toggle-key', 'click', handleToggleKeyVisibility);
  on('toggle-dev-unlimited', 'change', (e) => setAISettings({ devUnlimited: e.target.checked }));
  on('btn-reset-ai-counter', 'click', async () => {
    await resetAIScanUsage();
    notify('Scan counter reset.');
  });

  document.querySelectorAll('[data-plan]').forEach((btn) =>
    btn.addEventListener('click', () => browserAPI.tabs.create({ url: getCheckoutUrl(btn.dataset.plan) })));

  browserAPI.storage.onChanged.addListener(handleStorageChange);
}

async function init() {
  buildFilters();
  buildThemes();
  bindEvents();
  $('footer-version').textContent = `SkipLazier ${browserAPI.runtime.getManifest().version}`;

  applyPreferences(await getPreferences());
  const [tab] = await browserAPI.tabs.query({ active: true, currentWindow: true });
  tabId = tab?.id ?? null;
  await syncStream();
  setInterval(syncStream, 1000);
  await Promise.all([renderStats(), renderSavedMaps(), loadAISettings()]);
}

applyTheme(localStorage.getItem('theme') || DEFAULT_PREFS.theme);
init().catch((err) => {
  console.error('[SkipLazier] Popup failed to start:', err);
  notify(`Something went wrong. ${err.message}`, { error: true });
});
