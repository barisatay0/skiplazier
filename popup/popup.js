/**
 * SkipLazier — Popup Controller
 *
 * Initialises the popup UI, wires up toggles, tabs, and custom skip forms,
 * syncs state with storage, and listens for live changes.
 */

import { CATEGORIES, CATEGORY_IDS, MSG, STORAGE_KEYS, PLATFORM_ADAPTERS } from '../shared/constants.js';
import {
  getPreferences,
  setPreferences,
  getUsage,
  getTimeSaved,
  getCustomSkipMaps,
  getAISettings,
  setAISettings,
  getAIMaps,
  getImportedMaps,
  importMaps,
  exportMaps,
  deleteImportedMap,
  checkAILimit,
  resetAIScanUsage,
  browserAPI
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
const $footerVersion     = document.getElementById('footer-version');
const $themeSelector     = document.getElementById('theme-selector');
const $toggleTimelineMarkers = document.getElementById('toggle-timeline-markers');
const $toggleOverlayUI        = document.getElementById('toggle-overlay-ui');

// Custom & Maps DOM References
const $customSegmentsList= document.getElementById('custom-segments-list');
const $globalMapsList    = document.getElementById('global-maps-list');
const $importedMapsList  = document.getElementById('imported-maps-list');

// Collection DOM References
const $importFile        = document.getElementById('import-file');
const $btnExportMaps     = document.getElementById('btn-export-maps');
const $collectionStatus  = document.getElementById('collection-status');

// AI Settings DOM References
const $toggleAiEnabled   = document.getElementById('toggle-ai-enabled');
const $toggleAiAuto      = document.getElementById('toggle-ai-auto');
const $toggleDevUnlimited= document.getElementById('toggle-dev-unlimited');
const $btnResetAiCounter = document.getElementById('btn-reset-ai-counter');
const $aiProvider        = document.getElementById('ai-provider');
const $aiModel           = document.getElementById('ai-model');
const $wrapAiModel       = document.getElementById('wrap-ai-model');
const $aiCustomEndpoint  = document.getElementById('ai-custom-endpoint');
const $wrapCustomEndpoint= document.getElementById('wrap-custom-endpoint');
const $aiCustomModel     = document.getElementById('ai-custom-model');
const $wrapCustomModel   = document.getElementById('wrap-custom-model');
const $aiApiKey          = document.getElementById('ai-api-key');
const $btnToggleKey      = document.getElementById('btn-toggle-key');
const $btnTestAiKey      = document.getElementById('btn-test-ai-key');
const $btnSaveAiSettings = document.getElementById('btn-save-ai-settings');
const $aiSettingsStatus  = document.getElementById('ai-settings-status');
const $btnManualAiScan   = document.getElementById('btn-manual-ai-scan');

const PROVIDER_MODELS = {
  gemini: [
    { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (Recommended)' },
    { value: 'gemini-1.5-flash', label: 'Gemini 1.5 Flash' },
    { value: 'gemini-1.5-pro', label: 'Gemini 1.5 Pro' },
    { value: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro (Vision)' },
  ],
  groq: [
    { value: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B (Ultra Fast)' },
    { value: 'llama-3.1-8b-instant', label: 'Llama 3.1 8B Instant' },
    { value: 'mixtral-8x7b-32768', label: 'Mixtral 8x7b' },
  ],
  anthropic: [
    { value: 'claude-3-5-haiku-20241022', label: 'Claude 3.5 Haiku (Fast)' },
    { value: 'claude-3-5-sonnet-20241022', label: 'Claude 3.5 Sonnet' },
  ],
  openai: [
    { value: 'gpt-4o-mini', label: 'GPT-4o Mini (Fast)' },
    { value: 'gpt-4o', label: 'GPT-4o' },
  ],
};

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

/** Active tab streaming state */
let activeStream = { platform: null, videoId: null, title: '' };

function escapeHTML(str) {
  if (!str) return '';
  return String(str).replace(/[&<>'"]/g, 
    tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag)
  );
}

async function renderCustomSegments() {
  if (!$customSegmentsList) return;
  $customSegmentsList.innerHTML = '';

  if (!activeStream.platform || !activeStream.videoId) {
    $customSegmentsList.innerHTML = '<p class="empty-hint">Open a supported video page to view active rules.</p>';
    await renderGlobalMaps();
    return;
  }

  try {
    const [customMaps, aiMaps, importedMaps, skipMapRes, userPrefs] = await Promise.all([
      getCustomSkipMaps(),
      getAIMaps(),
      getImportedMaps(),
      browserAPI?.runtime.sendMessage({
        type: MSG.GET_SKIP_MAP,
        platform: activeStream.platform,
        videoId: activeStream.videoId,
      }).catch(() => null),
      getPreferences(),
    ]);

    const key = `${activeStream.platform}:${activeStream.videoId}`;
    const customEntry = customMaps[key];
    const aiEntry = aiMaps[key];
    const importedEntry = importedMaps[key];
    const combinedMap = skipMapRes?.skipMap;

    const segments = combinedMap?.segments || [];

    if (segments.length === 0) {
      $customSegmentsList.innerHTML = '<p class="empty-hint">No active skip rules found for this video.</p>';
      await renderGlobalMaps();
      return;
    }

    segments.forEach((seg) => {
      const cat = CATEGORIES[seg.category] || { icon: '⏭️', svg: '', label: seg.category, color: '#888' };
      const isCustom = customEntry?.segments?.some(cs => cs.startTime === seg.startTime && cs.endTime === seg.endTime);
      const isAI = !isCustom && aiEntry?.segments?.some(as => as.startTime === seg.startTime && as.endTime === seg.endTime);
      const isImported = !isCustom && !isAI && importedEntry?.segments?.some(is => is.startTime === seg.startTime && is.endTime === seg.endTime);
      const isBundled = !isCustom && !isAI && !isImported;

      const isCategoryActive = userPrefs.enabled && userPrefs[seg.category] !== false;

      let badgeText = 'Bundled';
      let badgeClass = 'badge-bundled';
      if (isCustom) { badgeText = 'Custom'; badgeClass = 'badge-custom'; }
      else if (isAI) { badgeText = '✨ AI'; badgeClass = 'badge-ai'; }
      else if (isImported) { badgeText = 'Imported'; badgeClass = 'badge-imported'; }

      const filterBadge = isCategoryActive
        ? '<span class="badge-source badge-active" title="Category active in Filters">Active</span>'
        : '<span class="badge-source badge-off" title="Category disabled in Filters tab">Filter Off</span>';

      const item = document.createElement('div');
      item.className = `custom-segment-item${isCategoryActive ? '' : ' seg-disabled'}`;
      item.innerHTML = `
        <div class="custom-seg-info">
          <span class="custom-seg-cat">${cat.svg || cat.icon} ${escapeHTML(cat.label)}</span>
          <span class="custom-seg-time">${formatDuration(seg.startTime)} - ${formatDuration(seg.endTime)}</span>
          <div style="display:flex; gap:4px; align-items:center; margin-top:2px;">
            <span class="badge-source ${badgeClass}">${escapeHTML(badgeText)}</span>
            ${filterBadge}
          </div>
          <span class="custom-seg-label">${seg.label ? escapeHTML(seg.label) : ''}</span>
        </div>
        ${!isBundled ? `
          <button class="btn-delete-seg" type="button" title="Delete Segment">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
          </button>
        ` : ''}
      `;

      if (!isBundled) {
        const deleteBtn = item.querySelector('.btn-delete-seg');
        deleteBtn.addEventListener('click', async () => {
          try {
            if (isCustom) {
              const customIndex = customEntry.segments.findIndex(cs => cs.startTime === seg.startTime && cs.endTime === seg.endTime);
              if (customIndex !== -1) {
                await browserAPI?.runtime.sendMessage({
                  type: MSG.DELETE_CUSTOM_SEGMENT,
                  platform: activeStream.platform,
                  videoId: activeStream.videoId,
                  segmentIndex: customIndex,
                });
              }
            } else if (isAI) {
              const aiIndex = aiEntry.segments.findIndex(as => as.startTime === seg.startTime && as.endTime === seg.endTime);
              if (aiIndex !== -1) {
                await browserAPI?.runtime.sendMessage({
                  type: MSG.DELETE_AI_SEGMENT,
                  platform: activeStream.platform,
                  videoId: activeStream.videoId,
                  segmentIndex: aiIndex,
                });
              }
            } else if (isImported) {
                // Delete from imported entry (this is tricky as it mutates the storage manually here rather than through a helper for individual segments)
                // For simplicity, we could just delete the whole imported map, or let them delete it from the imported maps list.
                // Assuming they can delete it here:
                importedEntry.segments = importedEntry.segments.filter(is => !(is.startTime === seg.startTime && is.endTime === seg.endTime));
                if (importedEntry.segments.length === 0) {
                    await deleteImportedMap(key);
                } else {
                    const allImported = await getImportedMaps();
                    allImported[key] = importedEntry;
                    await browserAPI.storage.local.set({ [STORAGE_KEYS.IMPORTED_MAPS]: allImported });
                }
            }
            await renderCustomSegments();
          } catch (err) {
            console.error('[SkipLazier] Error deleting segment:', err);
          }
        });
      }

      $customSegmentsList.appendChild(item);
    });

    await renderGlobalMaps();
  } catch (err) {
    console.error('[SkipLazier] Error rendering active segments:', err);
  }
}

async function renderGlobalMaps() {
  if (!$globalMapsList) return;
  $globalMapsList.innerHTML = '';

  try {
    const [customMaps, aiMaps] = await Promise.all([
      getCustomSkipMaps(),
      getAIMaps(),
    ]);

    const allKeys = Array.from(new Set([...Object.keys(customMaps), ...Object.keys(aiMaps)]));

    if (allKeys.length === 0) {
      $globalMapsList.innerHTML = '<p class="empty-hint">No saved AI or custom maps stored.</p>';
      return;
    }

    allKeys.forEach((key) => {
      const [platform, videoId] = key.split(':');
      const customEntry = customMaps[key];
      const aiEntry = aiMaps[key];

      const segCount = (customEntry?.segments?.length || 0) + (aiEntry?.segments?.length || 0);
      const title = customEntry?.title || aiEntry?.title || `${platform.toUpperCase()}:${videoId}`;

      const item = document.createElement('div');
      item.className = 'custom-segment-item';
      item.innerHTML = `
        <div class="custom-seg-info">
          <span class="custom-seg-cat" style="font-weight:600; color:var(--text-primary);">${escapeHTML(title)}</span>
          <span class="custom-seg-time">${segCount} segment(s)</span>
          ${aiEntry ? '<span class="badge-source badge-ai">✨ AI</span>' : ''}
          ${customEntry ? '<span class="badge-source badge-custom">Custom</span>' : ''}
        </div>
        <button class="btn-delete-seg" type="button" title="Delete Map">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
        </button>
      `;

      const deleteBtn = item.querySelector('.btn-delete-seg');
      deleteBtn.addEventListener('click', async () => {
        try {
          if (customEntry) {
            const storage = await getCustomSkipMaps();
            delete storage[key];
            await browserAPI?.storage.local.set({ [STORAGE_KEYS.CUSTOM_MAPS]: storage });
          }
          if (aiEntry) {
            await browserAPI?.runtime.sendMessage({
              type: MSG.DELETE_AI_MAP,
              platform,
              videoId,
            });
          }
          await renderCustomSegments();
        } catch (err) {
          console.error('[SkipLazier] Error deleting saved map:', err);
        }
      });

      $globalMapsList.appendChild(item);
    });
  } catch (err) {
    console.error('[SkipLazier] Error rendering global maps:', err);
  }
}

async function renderImportedMaps() {
  if (!$importedMapsList) return;
  $importedMapsList.innerHTML = '';
  
  try {
      const importedMaps = await getImportedMaps();
      const keys = Object.keys(importedMaps);
      
      if (keys.length === 0) {
          $importedMapsList.innerHTML = '<p class="empty-hint">No maps imported yet.</p>';
          return;
      }
      
      keys.forEach((key) => {
          const entry = importedMaps[key];
          const segCount = entry?.segments?.length || 0;
          const title = entry?.title || key;
          
          const item = document.createElement('div');
          item.className = 'custom-segment-item';
          item.innerHTML = `
            <div class="custom-seg-info">
              <span class="custom-seg-cat" style="font-weight:600; color:var(--text-primary);">${escapeHTML(title)}</span>
              <span class="custom-seg-time">${segCount} segment(s)</span>
              <span class="badge-source badge-imported">Imported</span>
            </div>
            <button class="btn-delete-seg" type="button" title="Delete Imported Map">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            </button>
          `;
          
          const deleteBtn = item.querySelector('.btn-delete-seg');
          deleteBtn.addEventListener('click', async () => {
              try {
                  await deleteImportedMap(key);
                  await renderImportedMaps();
                  await renderCustomSegments();
              } catch (err) {
                  console.error('[SkipLazier] Error deleting imported map:', err);
              }
          });
          
          $importedMapsList.appendChild(item);
      });
  } catch (err) {
      console.error('[SkipLazier] Error rendering imported maps:', err);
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
        <div class="category-label">${escapeHTML(cat.label)}</div>
        <div class="category-desc">${escapeHTML(cat.description)}</div>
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
    const [tab] = await browserAPI?.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.url) {
      setContextIdle('Extension active');
      return;
    }

    const url = new URL(tab.url);
    let platform = null;
    let videoId = null;

    for (const adapter of PLATFORM_ADAPTERS) {
      if (adapter.hostPatterns.some(pattern => url.hostname.includes(pattern))) {
        platform = adapter.id;
        videoId = adapter.extractVideoId(tab.url);
        break;
      }
    }

    if (!platform) {
      platform = 'generic';
      // Attempt generic id extraction
      const u = new URL(tab.url);
      const patterns = [
        /\/watch\/([^/?#]+)/,
        /\/video\/([^/?#]+)/,
        /\/embed\/([^/?#]+)/,
        /\/play\/([^/?#]+)/,
        /\/v\/([^/?#]+)/,
        /[?&]v=([^&#]+)/,
        /[?&]id=([^&#]+)/,
      ];
      for (const pattern of patterns) {
        const match = u.href.match(pattern);
        if (match) {
            videoId = match[1];
            break;
        }
      }
      if (!videoId) {
        videoId = u.pathname.replace(/\//g, '_').replace(/^_|_$/g, '') || u.hostname;
      }
    }

    if (platform && videoId && platform !== 'generic') {
      activeStream = { platform, videoId, title: tab.title || `${platform} video` };
      $contextDot.classList.add('active');
      $contextText.textContent = `Active on ${platform.toUpperCase()} (${videoId})`;
    } else if (platform !== 'generic') {
      setContextIdle(`Connected to ${platform.toUpperCase()}`);
    } else {
      setContextIdle('Shield ready');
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

  // Display Options
  if ($toggleTimelineMarkers) {
    $toggleTimelineMarkers.checked = prefs.showTimelineMarkers !== false;
  }
  if ($toggleOverlayUI) {
    $toggleOverlayUI.checked = prefs.showOverlayUI !== false;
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

async function updateUsageMeterUI() {
  const usageStatus = await checkAILimit();
  
  if (usageStatus.premium) {
    $usageCount.textContent = '';
    $usageCount.classList.remove('limit-reached');
    $usageCount.classList.add('is-premium');
    $usageCount.innerHTML = '<span class="badge-unlimited">∞ Unlimited</span>';
    $usageBarFill.style.width = '100%';
    $usageBarFill.classList.remove('limit-reached');
    $usageHint.textContent = 'Premium member — unlimited AI scans!';
    $usageHint.classList.remove('limit-reached');
    
    $premiumSection.classList.add('hidden');
    return;
  }

  const { aiScanCount, maxAIScans, aiLimitReached } = usageStatus;
  const clamped = Math.min(aiScanCount, maxAIScans);
  const pct = Math.round((clamped / maxAIScans) * 100);

  $usageCount.classList.remove('is-premium');
  $usageCount.innerHTML = '';
  $usageCount.textContent = `${aiScanCount} / ${maxAIScans} used`;

  $usageBarFill.style.width = `${pct}%`;
  $usageBarFill.setAttribute('aria-valuenow', String(aiScanCount));

  if (aiLimitReached) {
    $usageCount.classList.add('limit-reached');
    $usageBarFill.classList.add('limit-reached');
    $usageHint.textContent = 'Limit reached! Upgrade for unlimited AI scans.';
    $usageHint.classList.add('limit-reached');
  } else {
    $usageCount.classList.remove('limit-reached');
    $usageBarFill.classList.remove('limit-reached');
    $usageHint.textContent = `${maxAIScans - aiScanCount} AI scans remaining this month`;
    $usageHint.classList.remove('limit-reached');
  }
  
  $premiumSection.classList.remove('hidden');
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
          <span class="breakdown-item-label">${cat.svg || cat.icon} ${escapeHTML(cat.label)}</span>
          <span class="breakdown-item-val">${formatDuration(sec)}</span>
        </div>
        <div class="breakdown-track">
          <div class="breakdown-fill" style="width: ${pct}%; background: ${cat.color};"></div>
        </div>
      `;
      $categoryBreakdown.appendChild(item);
    }
  } catch (err) {
    console.error('[SkipLazier] Failed to render insights:', err);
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
    $customStatus.textContent = '❌ Please open a supported video page first.';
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
    const response = await browserAPI?.runtime.sendMessage({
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
   Collection Helpers
   ────────────────────────────────────────── */

async function handleImportFile(e) {
  $collectionStatus.className = 'custom-status';
  $collectionStatus.textContent = '';
  
  const file = e.target.files?.[0];
  if (!file) return;
  
  try {
      const text = await file.text();
      const bundle = JSON.parse(text);
      const result = await importMaps(bundle);
      
      if (result.errors.length > 0) {
          $collectionStatus.className = 'custom-status error';
          $collectionStatus.textContent = `Import finished with errors: Imported ${result.imported}, Skipped ${result.skipped}`;
          console.warn('[SkipLazier] Import errors:', result.errors);
      } else {
          $collectionStatus.className = 'custom-status success';
          $collectionStatus.textContent = `✅ Successfully imported ${result.imported} maps!`;
      }
      
      await renderImportedMaps();
      await renderCustomSegments();
  } catch (err) {
      $collectionStatus.className = 'custom-status error';
      $collectionStatus.textContent = `❌ Import failed: ${err.message}`;
  }
  
  e.target.value = '';
}

async function handleExportMaps() {
  $collectionStatus.className = 'custom-status';
  $collectionStatus.textContent = '';
  
  try {
      const bundle = await exportMaps();
      const json = JSON.stringify(bundle, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      
      const date = new Date().toISOString().split('T')[0];
      const filename = `skiplazier-maps-${date}.json`;
      
      // trigger download
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      
      $collectionStatus.className = 'custom-status success';
      $collectionStatus.textContent = `✅ Maps exported successfully!`;
  } catch (err) {
      $collectionStatus.className = 'custom-status error';
      $collectionStatus.textContent = `❌ Export failed: ${err.message}`;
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
    renderGlobalMaps();
    renderImportedMaps();
  }
}

async function handleMasterToggle() {
  try {
    const enabled = $masterToggle.checked;
    await setPreferences({ enabled });
    updateCategoryDisabledState(enabled);
  } catch (err) {
    console.error('[SkipLazier] Failed to save master toggle:', err);
  }
}

async function handleCategoryToggle(e) {
  const toggle = e.target;
  if (!toggle.dataset.category) return;

  try {
    await setPreferences({ [toggle.dataset.category]: toggle.checked });
  } catch (err) {
    console.error('[SkipLazier] Failed to save category toggle:', err);
  }
}

async function handleSkipModeChange(e) {
  const skipMode = e.target.value;
  try {
    await setPreferences({ skipMode });
  } catch (err) {
    console.error('[SkipLazier] Failed to save skip mode:', err);
  }
}

async function handleMuteToggle() {
  try {
    const muteJumpscares = $toggleMute.checked;
    await setPreferences({ muteJumpscares });
  } catch (err) {
    console.error('[SkipLazier] Failed to save mute preference:', err);
  }
}

async function handleTimelineMarkersToggle() {
  try {
    const showTimelineMarkers = $toggleTimelineMarkers.checked;
    await setPreferences({ showTimelineMarkers });
  } catch (err) {
    console.error('[SkipLazier] Failed to save timeline markers preference:', err);
  }
}

async function handleOverlayUIToggle() {
  try {
    const showOverlayUI = $toggleOverlayUI.checked;
    await setPreferences({ showOverlayUI });
  } catch (err) {
    console.error('[SkipLazier] Failed to save overlay UI preference:', err);
  }
}

function handleStorageChange(changes, areaName) {
  if (areaName !== 'local') return;

  if (changes[STORAGE_KEYS.PREFERENCES]) {
    const newPrefs = changes[STORAGE_KEYS.PREFERENCES].newValue;
    if (newPrefs) applyPreferences(newPrefs);
  }

  if (changes[STORAGE_KEYS.USAGE] || changes[STORAGE_KEYS.PREMIUM]) {
    updateUsageMeterUI();
  }

  if (changes[STORAGE_KEYS.TIME_SAVED]) {
    renderInsights();
  }
}

/* ──────────────────────────────────────────
   Initialisation
   ────────────────────────────────────────── */

async function refreshAll() {
  try {
    const prefs = await getPreferences();

    applyPreferences(prefs);
    await updateUsageMeterUI();
    await renderInsights();

  } catch (err) {
    console.error('[SkipLazier] Failed to load popup data:', err);
  }
}

function setVersion() {
  try {
    const manifest = browserAPI?.runtime.getManifest();
    $footerVersion.textContent = `v${manifest?.version || '1.0.0'}`;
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
    console.error('[SkipLazier] Failed to save theme:', err);
  }
}

/* ──────────────────────────────────────────
   AI Settings Helpers & Handlers
   ────────────────────────────────────────── */

function updateModelOptions(provider, selectedModel) {
  if (!$aiModel) return;

  const isLocal = provider === 'local';
  if ($wrapAiModel) $wrapAiModel.style.display = isLocal ? 'none' : '';
  if ($wrapCustomEndpoint) $wrapCustomEndpoint.style.display = isLocal ? '' : 'none';
  if ($wrapCustomModel) $wrapCustomModel.style.display = isLocal ? '' : 'none';

  if (!isLocal && PROVIDER_MODELS[provider]) {
    $aiModel.innerHTML = '';
    for (const item of PROVIDER_MODELS[provider]) {
      const opt = document.createElement('option');
      opt.value = item.value;
      opt.textContent = item.label;
      $aiModel.appendChild(opt);
    }
    if (selectedModel) {
      $aiModel.value = selectedModel;
    }
  }
}

async function loadAISettingsUI() {
  if (!$toggleAiEnabled) return;
  try {
    const ai = await getAISettings();
    $toggleAiEnabled.checked = !!ai.enabled;
    $toggleAiAuto.checked = !!ai.autoAnalyze;
    if ($toggleDevUnlimited) $toggleDevUnlimited.checked = !!ai.devUnlimited;
    $aiProvider.value = ai.provider || 'gemini';
    $aiApiKey.value = ai.apiKey || '';
    if ($aiCustomEndpoint) $aiCustomEndpoint.value = ai.customEndpoint || 'http://localhost:11434/v1';
    if ($aiCustomModel) $aiCustomModel.value = ai.customModel || 'llama3.2';

    updateModelOptions(ai.provider || 'gemini', ai.model || 'gemini-2.5-flash');
  } catch (err) {
    console.error('[SkipLazier] Failed to load AI settings into UI:', err);
  }
}

function handleProviderChange() {
  const provider = $aiProvider.value;
  updateModelOptions(provider);
}

async function handleSaveAISettings() {
  $aiSettingsStatus.className = 'custom-status';
  $aiSettingsStatus.textContent = '';

  try {
    const provider = $aiProvider.value;
    const settings = {
      enabled: $toggleAiEnabled.checked,
      autoAnalyze: $toggleAiAuto.checked,
      devUnlimited: $toggleDevUnlimited?.checked || false,
      provider,
      model: provider === 'local' ? ($aiCustomModel?.value?.trim() || 'llama3.2') : $aiModel.value,
      customEndpoint: $aiCustomEndpoint?.value?.trim() || 'http://localhost:11434/v1',
      customModel: $aiCustomModel?.value?.trim() || 'llama3.2',
      apiKey: $aiApiKey.value.trim(),
    };

    await setAISettings(settings);
    $aiSettingsStatus.className = 'custom-status success';
    $aiSettingsStatus.textContent = '✅ AI Settings saved successfully!';
  } catch (err) {
    $aiSettingsStatus.className = 'custom-status error';
    $aiSettingsStatus.textContent = `❌ Failed to save AI settings: ${err.message}`;
  }
}

async function handleTestAIKey() {
  $aiSettingsStatus.className = 'custom-status';
  $aiSettingsStatus.textContent = 'Testing connection...';

  const key = $aiApiKey.value.trim();
  const provider = $aiProvider.value;
  const model = provider === 'local' ? ($aiCustomModel?.value?.trim() || 'llama3.2') : $aiModel.value;
  const customEndpoint = $aiCustomEndpoint?.value?.trim() || 'http://localhost:11434/v1';

  if (!key && provider !== 'local') {
    $aiSettingsStatus.className = 'custom-status error';
    $aiSettingsStatus.textContent = '❌ Please enter an API key first.';
    return;
  }

  try {
    const res = await browserAPI?.runtime.sendMessage({
      type: MSG.TEST_AI_KEY,
      apiKey: key,
      provider,
      model,
      customEndpoint,
    });

    if (res?.success) {
      $aiSettingsStatus.className = 'custom-status success';
      $aiSettingsStatus.textContent = `✅ Connected to ${provider.toUpperCase()} (${model})!`;
    } else {
      throw new Error(res?.error || 'Validation failed');
    }
  } catch (err) {
    $aiSettingsStatus.className = 'custom-status error';
    $aiSettingsStatus.textContent = `❌ Connection test failed: ${err.message}`;
  }
}

function handleToggleKeyVisibility() {
  if (!$aiApiKey) return;
  const isPassword = $aiApiKey.type === 'password';
  $aiApiKey.type = isPassword ? 'text' : 'password';
  $btnToggleKey.textContent = isPassword ? '🙈' : '👁';
}

async function handleManualAIScan() {
  $aiSettingsStatus.className = 'custom-status';
  $aiSettingsStatus.textContent = '';

  if (!activeStream.platform || !activeStream.videoId) {
    $aiSettingsStatus.className = 'custom-status error';
    $aiSettingsStatus.textContent = '❌ Please open a supported video first.';
    return;
  }

  $aiSettingsStatus.className = 'custom-status';
  $aiSettingsStatus.textContent = '✨ AI analyzing video timestamps...';

  try {
    // Clear old AI map first to force fresh re-analysis
    await browserAPI?.runtime.sendMessage({
      type: MSG.DELETE_AI_MAP,
      platform: activeStream.platform,
      videoId: activeStream.videoId,
    }).catch(() => null);

    const response = await browserAPI?.runtime.sendMessage({
      type: MSG.ANALYZE_WITH_AI,
      platform: activeStream.platform,
      videoId: activeStream.videoId,
      title: activeStream.title,
    });

    if (response?.skipMap?.segments) {
      $aiSettingsStatus.className = 'custom-status success';
      $aiSettingsStatus.textContent = `✅ AI analysis generated ${response.skipMap.segments.length} segment(s)!`;
      await renderCustomSegments();
    } else if (response?.error) {
      throw new Error(response.error);
    } else {
      $aiSettingsStatus.className = 'custom-status error';
      $aiSettingsStatus.textContent = '❌ AI completed but returned no skip segments.';
    }
  } catch (err) {
    $aiSettingsStatus.className = 'custom-status error';
    $aiSettingsStatus.textContent = `❌ AI Analysis failed: ${err.message}`;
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

  // Display option toggles
  if ($toggleTimelineMarkers) {
    $toggleTimelineMarkers.addEventListener('change', handleTimelineMarkersToggle);
  }
  if ($toggleOverlayUI) {
    $toggleOverlayUI.addEventListener('change', handleOverlayUIToggle);
  }

  // Custom Skip Form
  if ($customForm) {
    $customForm.addEventListener('submit', handleCustomSkipSubmit);
  }
  
  // Collection Actions
  if ($importFile) {
    $importFile.addEventListener('change', handleImportFile);
  }
  if ($btnExportMaps) {
    $btnExportMaps.addEventListener('click', handleExportMaps);
  }

  // AI Settings
  if ($aiProvider) {
    $aiProvider.addEventListener('change', handleProviderChange);
  }
  if ($btnSaveAiSettings) {
    $btnSaveAiSettings.addEventListener('click', handleSaveAISettings);
  }
  if ($btnTestAiKey) {
    $btnTestAiKey.addEventListener('click', handleTestAIKey);
  }
  if ($btnToggleKey) {
    $btnToggleKey.addEventListener('click', handleToggleKeyVisibility);
  }
  if ($btnManualAiScan) {
    $btnManualAiScan.addEventListener('click', handleManualAIScan);
  }

  // ─── PREMIUM UPGRADE HANDLERS ───
  const $btnUpgradePro = document.getElementById('btn-upgrade-pro');
  const $btnUpgradeYearly = document.getElementById('btn-upgrade-yearly');
  const $btnBuyCredits = document.getElementById('btn-buy-credits');

  if ($btnUpgradePro) {
    $btnUpgradePro.addEventListener('click', () => {
      chrome.tabs.create({ url: 'https://skiplazier.lemonsqueezy.com/checkout/buy/pro-monthly' });
    });
  }
  if ($btnUpgradeYearly) {
    $btnUpgradeYearly.addEventListener('click', () => {
      chrome.tabs.create({ url: 'https://skiplazier.lemonsqueezy.com/checkout/buy/pro-yearly' });
    });
  }
  if ($btnBuyCredits) {
    $btnBuyCredits.addEventListener('click', () => {
      chrome.tabs.create({ url: 'https://skiplazier.lemonsqueezy.com/checkout/buy/credit-pack-100' });
    });
  }

  // Developer & Test Controls
  if ($toggleDevUnlimited) {
    $toggleDevUnlimited.addEventListener('change', async () => {
      await setAISettings({ devUnlimited: $toggleDevUnlimited.checked });
      await updateUsageMeterUI();
    });
  }
  if ($btnResetAiCounter) {
    $btnResetAiCounter.addEventListener('click', async () => {
      await resetAIScanUsage();
      await updateUsageMeterUI();
      if ($aiSettingsStatus) {
        $aiSettingsStatus.className = 'custom-status success';
        $aiSettingsStatus.textContent = '✅ AI scan counter reset to 0!';
      }
    });
  }

  // Storage listener
  browserAPI?.storage.onChanged.addListener(handleStorageChange);
}

async function init() {
  renderCategoryCards();
  setVersion();
  bindEvents();
  await detectActiveTabContext();
  await refreshAll();
  await loadAISettingsUI();
  await renderCustomSegments();
  await renderGlobalMaps();
  await renderImportedMaps();
}

document.addEventListener('DOMContentLoaded', init);
