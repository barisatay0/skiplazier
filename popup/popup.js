/**
 * StreamShield — Popup Controller
 *
 * Initialises the popup UI, wires up toggles, tabs, and custom skip forms,
 * syncs state with chrome.storage.local, and listens for live changes.
 */

import { CATEGORIES, CATEGORY_IDS, LIMITS, MSG } from '../shared/constants.js';
import {
  getPreferences,
  setPreferences,
  getUsage,
  getTimeSaved,
  isPremium,
  getCustomSkipMaps,
} from '../shared/storage-utils.js';

/* ──────────────────────────────────────────
   DOM References
   ────────────────────────────────────────── */
// DOM References
const $masterToggle      = document.getElementById('master-toggle');
const $categoriesWrap    = document.getElementById('categories-section');
const $usageCount        = document.getElementById('usage-count');
const $usageBarFill      = document.getElementById('usage-bar-fill');
const $usageHint         = document.getElementById('usage-hint');
const $premiumSection    = document.getElementById('premium-section');
const $premiumCta        = document.getElementById('premium-cta');
const $footerVersion     = document.getElementById('footer-version');
const $themeSelector     = document.getElementById('theme-selector');

// Context & Tab elements
const $contextDot        = document.getElementById('context-dot');
const $contextText       = document.getElementById('context-text');
const $navTabs           = document.querySelectorAll('.nav-tab');
const $tabPanels         = document.querySelectorAll('.tab-panel');

// Options
const $modeAuto          = document.getElementById('mode-auto');
const $modePrompt        = document.getElementById('mode-prompt');
const $toggleMute        = document.getElementById('toggle-mute');

// Insights
const $totalTimeSaved    = document.getElementById('total-time-saved');
const $categoryBreakdown = document.getElementById('category-breakdown');

// Custom Skip Form
const $customForm        = document.getElementById('custom-skip-form');
const $customStart       = document.getElementById('custom-start');
const $customEnd         = document.getElementById('custom-end');
const $customCategory    = document.getElementById('custom-category');
const $customLabel       = document.getElementById('custom-label');
const $customStatus      = document.getElementById('custom-status');
const $customSegmentsList= document.getElementById('custom-segments-list');

/** Active tab streaming state */
let activeStream = { platform: null, videoId: null, title: '' };

async function renderCustomSegments() {
  if (!$customSegmentsList) return;
  $customSegmentsList.innerHTML = '';

  if (!activeStream.platform || !activeStream.videoId) {
    $customSegmentsList.innerHTML = '<p class="empty-hint">Open a Netflix/YouTube video page to manage custom rules.</p>';
    return;
  }

  try {
    const customMaps = await getCustomSkipMaps();
    const key = `${activeStream.platform}:${activeStream.videoId}`;
    const mapEntry = customMaps[key];

    if (!mapEntry || !Array.isArray(mapEntry.segments) || mapEntry.segments.length === 0) {
      $customSegmentsList.innerHTML = '<p class="empty-hint">No custom segments added for this video yet.</p>';
      return;
    }

    mapEntry.segments.forEach((seg, index) => {
      const cat = CATEGORIES[seg.category] || { icon: '⏭️', svg: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19"/></svg>', label: seg.category, color: '#888' };
      const item = document.createElement('div');
      item.className = 'custom-segment-item';
      item.innerHTML = `
        <div class="custom-seg-info">
          <span class="custom-seg-cat">${cat.svg || cat.icon} ${cat.label}</span>
          <span class="custom-seg-time">${formatDuration(seg.startTime)} - ${formatDuration(seg.endTime)}</span>
          <span class="custom-seg-label">${seg.label ? seg.label : ''}</span>
        </div>
        <button class="btn-delete-seg" data-index="${index}" type="button" title="Delete Segment">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
        </button>
      `;

      const deleteBtn = item.querySelector('.btn-delete-seg');
      deleteBtn.addEventListener('click', async () => {
        try {
          await chrome.runtime.sendMessage({
            type: MSG.DELETE_CUSTOM_SEGMENT,
            platform: activeStream.platform,
            videoId: activeStream.videoId,
            segmentIndex: index,
          });
          await renderCustomSegments();
        } catch (err) {
          console.error('[StreamShield] Error deleting custom segment:', err);
        }
      });

      $customSegmentsList.appendChild(item);
    });
  } catch (err) {
    console.error('[StreamShield] Error rendering custom segments:', err);
  }
}

/* ──────────────────────────────────────────
   Category Card Rendering
   ────────────────────────────────────────── */

function renderCategoryCards() {
  const fragment = document.createDocumentFragment();

  for (const id of CATEGORY_IDS) {
    const cat = CATEGORIES[id];

    const card = document.createElement('div');
    card.className = 'category-card';
    card.dataset.category = id;
    card.style.setProperty('--category-color', cat.color);

    card.innerHTML = `
      <span class="category-icon" aria-hidden="true">${cat.svg || cat.icon}</span>
      <div class="category-info">
        <div class="category-label">${cat.label}</div>
        <div class="category-desc">${cat.description}</div>
      </div>
      <label class="toggle-switch" for="toggle-${id}">
        <input type="checkbox" id="toggle-${id}" data-category="${id}" />
        <span class="toggle-slider"></span>
      </label>
    `;

    fragment.appendChild(card);
  }

  $categoriesWrap.appendChild(fragment);
}

/* ──────────────────────────────────────────
   Active Context Detector
   ────────────────────────────────────────── */

async function detectActiveTabContext() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.url) {
      setContextIdle('Extension active');
      return;
    }

    const url = new URL(tab.url);
    let platform = null;
    let videoId = null;

    if (url.hostname.includes('netflix.com')) {
      platform = 'netflix';
      const match = url.pathname.match(/\/watch\/(\d+)/);
      if (match) videoId = match[1];
    } else if (url.hostname.includes('youtube.com')) {
      platform = 'youtube';
      videoId = url.searchParams.get('v');
    }

    if (platform && videoId) {
      activeStream = { platform, videoId, title: tab.title || `${platform} video` };
      $contextDot.classList.add('active');
      $contextText.textContent = `Active on ${platform.toUpperCase()} (${videoId})`;
    } else if (platform) {
      setContextIdle(`Connected to ${platform.toUpperCase()}`);
    } else {
      setContextIdle('Shield ready (open Netflix or YouTube)');
    }
  } catch (err) {
    setContextIdle('Shield active');
  }
}

function setContextIdle(text) {
  activeStream = { platform: null, videoId: null, title: '' };
  $contextDot.classList.remove('active');
  $contextText.textContent = text;
}

/* ──────────────────────────────────────────
   State → UI Helpers
   ────────────────────────────────────────── */

function applyPreferences(prefs) {
  // Master toggle
  $masterToggle.checked = prefs.enabled;

  // Category toggles
  for (const id of CATEGORY_IDS) {
    const toggle = document.getElementById(`toggle-${id}`);
    if (toggle) toggle.checked = !!prefs[id];
  }

  // Skip Mode
  if (prefs.skipMode === 'prompt') {
    $modePrompt.checked = true;
  } else {
    $modeAuto.checked = true;
  }

  // Mute Horror Audio
  if ($toggleMute) {
    $toggleMute.checked = !!prefs.muteJumpscares;
  }

  // Theme
  const theme = prefs.theme || 'dark';
  document.body.dataset.theme = theme;
  if ($themeSelector) {
    $themeSelector.value = theme;
  }

  // Gray out category cards when master is off
  updateCategoryDisabledState(prefs.enabled);
}

function updateCategoryDisabledState(masterEnabled) {
  const cards = $categoriesWrap.querySelectorAll('.category-card');
  cards.forEach((card) => {
    card.classList.toggle('disabled', !masterEnabled);
  });
}

function updateUsageMeter(skipCount, premium) {
  const max = LIMITS.FREE_SKIPS_PER_MONTH;

  if (premium) {
    $usageCount.textContent = '';
    $usageCount.classList.remove('limit-reached');
    $usageCount.classList.add('is-premium');
    $usageCount.innerHTML = '<span class="badge-unlimited">∞ Unlimited</span>';
    $usageBarFill.style.width = '100%';
    $usageBarFill.classList.remove('limit-reached');
    $usageHint.textContent = 'Premium member — no limits!';
    $usageHint.classList.remove('limit-reached');
    return;
  }

  const clamped = Math.min(skipCount, max);
  const pct = Math.round((clamped / max) * 100);

  $usageCount.classList.remove('is-premium');
  $usageCount.innerHTML = '';
  $usageCount.textContent = `${skipCount} / ${max} used`;

  $usageBarFill.style.width = `${pct}%`;
  $usageBarFill.setAttribute('aria-valuenow', String(skipCount));

  if (skipCount >= max) {
    $usageCount.classList.add('limit-reached');
    $usageBarFill.classList.add('limit-reached');
    $usageHint.textContent = 'Limit reached! Upgrade for unlimited skips.';
    $usageHint.classList.add('limit-reached');
  } else {
    $usageCount.classList.remove('limit-reached');
    $usageBarFill.classList.remove('limit-reached');
    $usageHint.textContent = `${max - skipCount} skips remaining this month`;
    $usageHint.classList.remove('limit-reached');
  }
}

/**
 * Format seconds into a friendly string (e.g. "14 mins 32s" or "45s")
 */
function formatDuration(totalSec) {
  if (!totalSec || totalSec <= 0) return '0s';
  const mins = Math.floor(totalSec / 60);
  const secs = Math.round(totalSec % 60);

  if (mins === 0) return `${secs}s`;
  if (secs === 0) return `${mins} mins`;
  return `${mins}m ${secs}s`;
}

async function renderInsights() {
  try {
    const stats = await getTimeSaved();
    const totalSec = stats.totalSeconds || 0;
    $totalTimeSaved.textContent = formatDuration(totalSec);

    // Breakdown bars
    $categoryBreakdown.innerHTML = '';
    const maxCatSec = Math.max(1, ...Object.values(stats.byCategory || {}));

    for (const id of CATEGORY_IDS) {
      const cat = CATEGORIES[id];
      const sec = stats.byCategory[id] || 0;
      const pct = Math.round((sec / maxCatSec) * 100);

      const item = document.createElement('div');
      item.className = 'breakdown-item';
      item.innerHTML = `
        <div class="breakdown-item-header">
          <span class="breakdown-item-label">${cat.svg || cat.icon} ${cat.label}</span>
          <span class="breakdown-item-val">${formatDuration(sec)}</span>
        </div>
        <div class="breakdown-track">
          <div class="breakdown-fill" style="width: ${pct}%; background: ${cat.color};"></div>
        </div>
      `;
      $categoryBreakdown.appendChild(item);
    }
  } catch (err) {
    console.error('[StreamShield] Failed to render insights:', err);
  }
}

/* ──────────────────────────────────────────
   Custom Skip Form Helpers
   ────────────────────────────────────────── */

function parseTimeToSeconds(timeStr) {
  if (!timeStr) return NaN;
  const trimmed = timeStr.trim();

  // If already pure number
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    return parseFloat(trimmed);
  }

  // Format mm:ss or hh:mm:ss
  const parts = trimmed.split(':').map((p) => parseFloat(p));
  if (parts.some(isNaN)) return NaN;

  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }

  return NaN;
}

async function handleCustomSkipSubmit(e) {
  e.preventDefault();
  $customStatus.className = 'custom-status';
  $customStatus.textContent = '';

  if (!activeStream.platform || !activeStream.videoId) {
    $customStatus.className = 'custom-status error';
    $customStatus.textContent = '❌ Please open a Netflix or YouTube video page first.';
    return;
  }

  const startSec = parseTimeToSeconds($customStart.value);
  const endSec = parseTimeToSeconds($customEnd.value);
  const category = $customCategory.value;
  const label = $customLabel.value.trim() || 'Custom user skip segment';

  if (isNaN(startSec) || isNaN(endSec) || startSec < 0 || endSec <= startSec) {
    $customStatus.className = 'custom-status error';
    $customStatus.textContent = '❌ Invalid timestamps. Start must be less than End time (e.g. 01:20 to 01:45).';
    return;
  }

  const segment = {
    startTime: startSec,
    endTime: endSec,
    category,
    label,
  };

  try {
    const response = await chrome.runtime.sendMessage({
      type: MSG.SAVE_CUSTOM_SEGMENT,
      platform: activeStream.platform,
      videoId: activeStream.videoId,
      segment,
    });

    if (response?.success) {
      $customStatus.className = 'custom-status success';
      $customStatus.textContent = `✅ Custom skip saved! (${formatDuration(endSec - startSec)} duration)`;
      $customStart.value = '';
      $customEnd.value = '';
      $customLabel.value = '';
      await renderCustomSegments();
    } else {
      throw new Error(response?.error || 'Unknown error');
    }
  } catch (err) {
    $customStatus.className = 'custom-status error';
    $customStatus.textContent = `❌ Failed to save skip segment: ${err.message}`;
  }
}

/* ──────────────────────────────────────────
   Event Handlers
   ────────────────────────────────────────── */

function handleTabClick(e) {
  const btn = e.target.closest('.nav-tab');
  if (!btn) return;

  const targetTab = btn.dataset.tab;

  $navTabs.forEach((tab) => {
    const isActive = tab === btn;
    tab.classList.toggle('active', isActive);
    tab.setAttribute('aria-selected', String(isActive));
  });

  $tabPanels.forEach((panel) => {
    const isActive = panel.id === targetTab;
    panel.classList.toggle('active', isActive);
  });

  if (targetTab === 'tab-insights') {
    renderInsights();
  } else if (targetTab === 'tab-custom') {
    renderCustomSegments();
  }
}

async function handleMasterToggle() {
  try {
    const enabled = $masterToggle.checked;
    await setPreferences({ enabled });
    updateCategoryDisabledState(enabled);
  } catch (err) {
    console.error('[StreamShield] Failed to save master toggle:', err);
  }
}

async function handleCategoryToggle(e) {
  const toggle = e.target;
  if (!toggle.dataset.category) return;

  try {
    await setPreferences({ [toggle.dataset.category]: toggle.checked });
  } catch (err) {
    console.error('[StreamShield] Failed to save category toggle:', err);
  }
}

async function handleSkipModeChange(e) {
  const skipMode = e.target.value;
  try {
    await setPreferences({ skipMode });
  } catch (err) {
    console.error('[StreamShield] Failed to save skip mode:', err);
  }
}

async function handleMuteToggle() {
  try {
    const muteJumpscares = $toggleMute.checked;
    await setPreferences({ muteJumpscares });
  } catch (err) {
    console.error('[StreamShield] Failed to save mute preference:', err);
  }
}

function handlePremiumClick() {
  chrome.tabs.create({
    url: 'https://streamshield.app/upgrade?ref=popup',
  });
}

function handleStorageChange(changes, areaName) {
  if (areaName !== 'local') return;

  if (changes.streamshield_preferences) {
    const newPrefs = changes.streamshield_preferences.newValue;
    if (newPrefs) applyPreferences(newPrefs);
  }

  if (changes.streamshield_usage) {
    const newUsage = changes.streamshield_usage.newValue;
    if (newUsage) {
      isPremium().then((premium) => {
        updateUsageMeter(newUsage.skipCount, premium);
      });
    }
  }

  if (changes.streamshield_time_saved) {
    renderInsights();
  }

  if (changes.streamshield_premium) {
    refreshAll();
  }
}

/* ──────────────────────────────────────────
   Initialisation
   ────────────────────────────────────────── */

async function refreshAll() {
  try {
    const [prefs, usage, premium] = await Promise.all([
      getPreferences(),
      getUsage(),
      isPremium(),
    ]);

    applyPreferences(prefs);
    updateUsageMeter(usage.skipCount, premium);
    await renderInsights();

    $premiumSection.classList.toggle('hidden', premium);
  } catch (err) {
    console.error('[StreamShield] Failed to load popup data:', err);
  }
}

function setVersion() {
  try {
    const manifest = chrome.runtime.getManifest();
    $footerVersion.textContent = `v${manifest.version}`;
  } catch {
    $footerVersion.textContent = 'v1.0.0';
  }
}

async function handleThemeChange() {
  if (!$themeSelector) return;
  const theme = $themeSelector.value;
  document.body.dataset.theme = theme;
  try {
    await setPreferences({ theme });
  } catch (err) {
    console.error('[StreamShield] Failed to save theme:', err);
  }
}

function bindEvents() {
  // Tabs
  document.querySelector('.nav-tabs').addEventListener('click', handleTabClick);

  // Master toggle
  $masterToggle.addEventListener('change', handleMasterToggle);

  // Category toggles
  $categoriesWrap.addEventListener('change', handleCategoryToggle);

  // Theme selector
  if ($themeSelector) {
    $themeSelector.addEventListener('change', handleThemeChange);
  }

  // Skip Mode options
  document.querySelectorAll('input[name="skipMode"]').forEach((radio) => {
    radio.addEventListener('change', handleSkipModeChange);
  });

  // Mute toggle
  if ($toggleMute) {
    $toggleMute.addEventListener('change', handleMuteToggle);
  }

  // Custom Skip Form
  if ($customForm) {
    $customForm.addEventListener('submit', handleCustomSkipSubmit);
  }

  // Premium CTA
  $premiumCta.addEventListener('click', handlePremiumClick);

  // Storage listener
  chrome.storage.onChanged.addListener(handleStorageChange);
}

async function init() {
  renderCategoryCards();
  setVersion();
  bindEvents();
  await detectActiveTabContext();
  await refreshAll();
  await renderCustomSegments();
}

document.addEventListener('DOMContentLoaded', init);
