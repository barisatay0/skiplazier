(() => {
  // shared/constants.js
  var CATEGORIES = {
    filler: {
      id: "filler",
      label: "Filler & Fluff",
      description: "Boring dialogues, slow pacing, scenes that don't advance the plot",
      icon: "\u{1F4A4}",
      svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 19 22 12 13 5 13 19"/><polygon points="2 19 11 12 2 5 2 19"/></svg>`,
      color: "#8B8FE8",
      defaultEnabled: true
    },
    gore: {
      id: "gore",
      label: "Gore & Graphic Violence",
      description: "Bloody scenes, body horror, graphic injuries",
      icon: "\u{1FA78}",
      svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>`,
      color: "#E85D5D",
      defaultEnabled: false
    },
    horror: {
      id: "horror",
      label: "Horror & Jumpscares",
      description: "Sudden scary audio/visual triggers, screaming, tension peaks",
      icon: "\u{1F47B}",
      svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 10h.01M15 10h.01M12 2a8 8 0 0 0-8 8v11l3-3 3 3 2-2 2 2 3-3 3 3V10a8 8 0 0 0-8-8z"/></svg>`,
      color: "#E8A84C",
      defaultEnabled: false
    },
    nsfw: {
      id: "nsfw",
      label: "NSFW / Explicit Content",
      description: "Highly intimate or explicit scenes",
      icon: "\u{1F51E}",
      svg: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`,
      color: "#D94FB3",
      defaultEnabled: false
    }
  };
  var CATEGORY_IDS = Object.keys(CATEGORIES);
  var MSG = {
    GET_SKIP_MAP: "GET_SKIP_MAP",
    CHECK_USAGE: "CHECK_USAGE",
    INCREMENT_USAGE: "INCREMENT_USAGE",
    LIMIT_REACHED: "LIMIT_REACHED",
    CONTENT_READY: "CONTENT_READY",
    PREFS_UPDATED: "PREFS_UPDATED",
    OPEN_PREMIUM: "OPEN_PREMIUM",
    SAVE_CUSTOM_SEGMENT: "SAVE_CUSTOM_SEGMENT",
    DELETE_CUSTOM_SEGMENT: "DELETE_CUSTOM_SEGMENT",
    GET_TIME_SAVED: "GET_TIME_SAVED",
    ANALYZE_WITH_AI: "ANALYZE_WITH_AI",
    TEST_AI_KEY: "TEST_AI_KEY",
    DELETE_AI_MAP: "DELETE_AI_MAP",
    DELETE_AI_SEGMENT: "DELETE_AI_SEGMENT"
  };
  var DEFAULT_PREFS = {
    enabled: true,
    filler: true,
    gore: false,
    horror: false,
    nsfw: false,
    skipMode: "auto",
    // 'auto' | 'prompt'
    muteJumpscares: false,
    theme: "dark"
  };
  var DEFAULT_AI_SETTINGS = {
    enabled: false,
    apiKey: "",
    provider: "gemini",
    // 'gemini' | 'groq' | 'anthropic' | 'openai' | 'local'
    model: "gemini-2.5-flash",
    customEndpoint: "http://localhost:11434/v1",
    customModel: "llama3.2",
    autoAnalyze: true
  };
  var STORAGE_KEYS = {
    PREFERENCES: "streamshield_preferences",
    USAGE: "streamshield_usage",
    PREMIUM: "streamshield_premium",
    EPISODES_WATCHED: "streamshield_episodes",
    TIME_SAVED: "streamshield_time_saved",
    CUSTOM_MAPS: "streamshield_custom_maps",
    AI_SETTINGS: "streamshield_ai_settings",
    AI_MAPS: "streamshield_ai_maps"
  };
  var LIMITS = {
    FREE_SKIPS_PER_MONTH: 15,
    FREE_EPISODES_PER_SERIES: 2
  };

  // shared/storage-utils.js
  var browserAPI = (() => {
    if (typeof chrome !== "undefined" && chrome.runtime) return chrome;
    if (typeof globalThis.browser !== "undefined") return globalThis.browser;
    return null;
  })();
  function getCurrentMonthKey() {
    const now = /* @__PURE__ */ new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  }
  async function getPreferences() {
    try {
      if (!browserAPI?.storage?.local) return { ...DEFAULT_PREFS };
      const result = await browserAPI.storage.local.get(STORAGE_KEYS.PREFERENCES);
      return { ...DEFAULT_PREFS, ...result[STORAGE_KEYS.PREFERENCES] || {} };
    } catch (error) {
      console.error("[StreamShield] Error reading preferences from storage:", error);
      return { ...DEFAULT_PREFS };
    }
  }
  async function setPreferences(prefs) {
    try {
      const current = await getPreferences();
      const merged = { ...current, ...prefs };
      if (browserAPI?.storage?.local) {
        await browserAPI.storage.local.set({ [STORAGE_KEYS.PREFERENCES]: merged });
      }
      return merged;
    } catch (error) {
      console.error("[StreamShield] Error writing preferences to storage:", error);
      return { ...DEFAULT_PREFS, ...prefs };
    }
  }
  async function getUsage() {
    const defaultUsage = { skipCount: 0, monthKey: getCurrentMonthKey() };
    try {
      if (!browserAPI?.storage?.local) return defaultUsage;
      const result = await browserAPI.storage.local.get(STORAGE_KEYS.USAGE);
      const usage = result[STORAGE_KEYS.USAGE] || defaultUsage;
      if (usage.monthKey !== getCurrentMonthKey()) {
        const reset = { skipCount: 0, monthKey: getCurrentMonthKey() };
        await browserAPI.storage.local.set({ [STORAGE_KEYS.USAGE]: reset });
        return reset;
      }
      return usage;
    } catch (error) {
      console.error("[StreamShield] Error fetching usage from storage:", error);
      return defaultUsage;
    }
  }
  async function getTimeSaved() {
    try {
      if (!browserAPI?.storage?.local) return { totalSeconds: 0, byCategory: {} };
      const result = await browserAPI.storage.local.get(STORAGE_KEYS.TIME_SAVED);
      return result[STORAGE_KEYS.TIME_SAVED] || { totalSeconds: 0, byCategory: {} };
    } catch (error) {
      console.error("[StreamShield] Error getting time saved analytics:", error);
      return { totalSeconds: 0, byCategory: {} };
    }
  }
  async function getCustomSkipMaps() {
    try {
      if (!browserAPI?.storage?.local) return {};
      const result = await browserAPI.storage.local.get(STORAGE_KEYS.CUSTOM_MAPS);
      return result[STORAGE_KEYS.CUSTOM_MAPS] || {};
    } catch (error) {
      console.error("[StreamShield] Error fetching custom skip maps:", error);
      return {};
    }
  }
  async function isPremium() {
    try {
      if (!browserAPI?.storage?.local) return false;
      const result = await browserAPI.storage.local.get(STORAGE_KEYS.PREMIUM);
      return result[STORAGE_KEYS.PREMIUM] === true;
    } catch (error) {
      console.error("[StreamShield] Error checking premium status:", error);
      return false;
    }
  }
  async function getAISettings() {
    try {
      if (!browserAPI?.storage?.local) return { ...DEFAULT_AI_SETTINGS };
      const result = await browserAPI.storage.local.get(STORAGE_KEYS.AI_SETTINGS);
      return { ...DEFAULT_AI_SETTINGS, ...result[STORAGE_KEYS.AI_SETTINGS] || {} };
    } catch (error) {
      console.error("[StreamShield] Error reading AI settings from storage:", error);
      return { ...DEFAULT_AI_SETTINGS };
    }
  }
  async function setAISettings(aiSettings) {
    try {
      const current = await getAISettings();
      const merged = { ...current, ...aiSettings };
      if (browserAPI?.storage?.local) {
        await browserAPI.storage.local.set({ [STORAGE_KEYS.AI_SETTINGS]: merged });
      }
      return merged;
    } catch (error) {
      console.error("[StreamShield] Error writing AI settings to storage:", error);
      return { ...DEFAULT_AI_SETTINGS, ...aiSettings };
    }
  }
  async function getAIMaps() {
    try {
      if (!browserAPI?.storage?.local) return {};
      const result = await browserAPI.storage.local.get(STORAGE_KEYS.AI_MAPS);
      return result[STORAGE_KEYS.AI_MAPS] || {};
    } catch (error) {
      console.error("[StreamShield] Error fetching AI maps:", error);
      return {};
    }
  }

  // popup/popup.js
  var $masterToggle = document.getElementById("master-toggle");
  var $categoriesWrap = document.getElementById("categories-section");
  var $usageCount = document.getElementById("usage-count");
  var $usageBarFill = document.getElementById("usage-bar-fill");
  var $usageHint = document.getElementById("usage-hint");
  var $premiumSection = document.getElementById("premium-section");
  var $premiumCta = document.getElementById("premium-cta");
  var $footerVersion = document.getElementById("footer-version");
  var $themeSelector = document.getElementById("theme-selector");
  var $customSegmentsList = document.getElementById("custom-segments-list");
  var $globalMapsList = document.getElementById("global-maps-list");
  var $toggleAiEnabled = document.getElementById("toggle-ai-enabled");
  var $toggleAiAuto = document.getElementById("toggle-ai-auto");
  var $aiProvider = document.getElementById("ai-provider");
  var $aiModel = document.getElementById("ai-model");
  var $wrapAiModel = document.getElementById("wrap-ai-model");
  var $aiCustomEndpoint = document.getElementById("ai-custom-endpoint");
  var $wrapCustomEndpoint = document.getElementById("wrap-custom-endpoint");
  var $aiCustomModel = document.getElementById("ai-custom-model");
  var $wrapCustomModel = document.getElementById("wrap-custom-model");
  var $aiApiKey = document.getElementById("ai-api-key");
  var $btnToggleKey = document.getElementById("btn-toggle-key");
  var $btnTestAiKey = document.getElementById("btn-test-ai-key");
  var $btnSaveAiSettings = document.getElementById("btn-save-ai-settings");
  var $aiSettingsStatus = document.getElementById("ai-settings-status");
  var $btnManualAiScan = document.getElementById("btn-manual-ai-scan");
  var PROVIDER_MODELS = {
    gemini: [
      { value: "gemini-2.5-flash", label: "Gemini 2.5 Flash (Recommended)" },
      { value: "gemini-1.5-flash", label: "Gemini 1.5 Flash" },
      { value: "gemini-1.5-pro", label: "Gemini 1.5 Pro" }
    ],
    groq: [
      { value: "llama-3.3-70b-versatile", label: "Llama 3.3 70B (Ultra Fast)" },
      { value: "llama-3.1-8b-instant", label: "Llama 3.1 8B Instant" },
      { value: "mixtral-8x7b-32768", label: "Mixtral 8x7b" }
    ],
    anthropic: [
      { value: "claude-3-5-haiku-20241022", label: "Claude 3.5 Haiku (Fast)" },
      { value: "claude-3-5-sonnet-20241022", label: "Claude 3.5 Sonnet" }
    ],
    openai: [
      { value: "gpt-4o-mini", label: "GPT-4o Mini (Fast)" },
      { value: "gpt-4o", label: "GPT-4o" }
    ]
  };
  var $contextDot = document.getElementById("context-dot");
  var $contextText = document.getElementById("context-text");
  var $navTabs = document.querySelectorAll(".nav-tab");
  var $tabPanels = document.querySelectorAll(".tab-panel");
  var $modeAuto = document.getElementById("mode-auto");
  var $modePrompt = document.getElementById("mode-prompt");
  var $toggleMute = document.getElementById("toggle-mute");
  var $totalTimeSaved = document.getElementById("total-time-saved");
  var $categoryBreakdown = document.getElementById("category-breakdown");
  var $customForm = document.getElementById("custom-skip-form");
  var $customStart = document.getElementById("custom-start");
  var $customEnd = document.getElementById("custom-end");
  var $customCategory = document.getElementById("custom-category");
  var $customLabel = document.getElementById("custom-label");
  var $customStatus = document.getElementById("custom-status");
  var activeStream = { platform: null, videoId: null, title: "" };
  async function renderCustomSegments() {
    if (!$customSegmentsList) return;
    $customSegmentsList.innerHTML = "";
    if (!activeStream.platform || !activeStream.videoId) {
      $customSegmentsList.innerHTML = '<p class="empty-hint">Open a Netflix/YouTube video page to view active rules.</p>';
      await renderGlobalMaps();
      return;
    }
    try {
      const [customMaps, aiMaps, skipMapRes, userPrefs] = await Promise.all([
        getCustomSkipMaps(),
        getAIMaps(),
        chrome.runtime.sendMessage({
          type: MSG.GET_SKIP_MAP,
          platform: activeStream.platform,
          videoId: activeStream.videoId
        }).catch(() => null),
        getPreferences()
      ]);
      const key = `${activeStream.platform}:${activeStream.videoId}`;
      const customEntry = customMaps[key];
      const aiEntry = aiMaps[key];
      const combinedMap = skipMapRes?.skipMap;
      const segments = combinedMap?.segments || [];
      if (segments.length === 0) {
        $customSegmentsList.innerHTML = '<p class="empty-hint">No active skip rules found for this video.</p>';
        await renderGlobalMaps();
        return;
      }
      segments.forEach((seg, index) => {
        const cat = CATEGORIES[seg.category] || { icon: "\u23ED\uFE0F", svg: "", label: seg.category, color: "#888" };
        const isCustom = customEntry?.segments?.some((cs) => cs.startTime === seg.startTime && cs.endTime === seg.endTime);
        const isAI = !isCustom && aiEntry?.segments?.some((as) => as.startTime === seg.startTime && as.endTime === seg.endTime);
        const isBundled = !isCustom && !isAI;
        const isCategoryActive = userPrefs.enabled && userPrefs[seg.category] !== false;
        const badgeText = isCustom ? "Custom" : isAI ? "\u2728 AI" : "Bundled";
        const badgeClass = isCustom ? "badge-custom" : isAI ? "badge-ai" : "badge-bundled";
        const filterBadge = isCategoryActive ? '<span class="badge-source badge-active" title="Category active in Filters">Active</span>' : '<span class="badge-source badge-off" title="Category disabled in Filters tab">Filter Off</span>';
        const item = document.createElement("div");
        item.className = `custom-segment-item${isCategoryActive ? "" : " seg-disabled"}`;
        item.innerHTML = `
        <div class="custom-seg-info">
          <span class="custom-seg-cat">${cat.svg || cat.icon} ${cat.label}</span>
          <span class="custom-seg-time">${formatDuration(seg.startTime)} - ${formatDuration(seg.endTime)}</span>
          <div style="display:flex; gap:4px; align-items:center; margin-top:2px;">
            <span class="badge-source ${badgeClass}">${badgeText}</span>
            ${filterBadge}
          </div>
          <span class="custom-seg-label">${seg.label ? seg.label : ""}</span>
        </div>
        ${!isBundled ? `
          <button class="btn-delete-seg" type="button" title="Delete Segment">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
          </button>
        ` : ""}
      `;
        if (!isBundled) {
          const deleteBtn = item.querySelector(".btn-delete-seg");
          deleteBtn.addEventListener("click", async () => {
            try {
              if (isCustom) {
                const customIndex = customEntry.segments.findIndex((cs) => cs.startTime === seg.startTime && cs.endTime === seg.endTime);
                if (customIndex !== -1) {
                  await chrome.runtime.sendMessage({
                    type: MSG.DELETE_CUSTOM_SEGMENT,
                    platform: activeStream.platform,
                    videoId: activeStream.videoId,
                    segmentIndex: customIndex
                  });
                }
              } else if (isAI) {
                const aiIndex = aiEntry.segments.findIndex((as) => as.startTime === seg.startTime && as.endTime === seg.endTime);
                if (aiIndex !== -1) {
                  await chrome.runtime.sendMessage({
                    type: MSG.DELETE_AI_SEGMENT,
                    platform: activeStream.platform,
                    videoId: activeStream.videoId,
                    segmentIndex: aiIndex
                  });
                }
              }
              await renderCustomSegments();
            } catch (err) {
              console.error("[StreamShield] Error deleting segment:", err);
            }
          });
        }
        $customSegmentsList.appendChild(item);
      });
      await renderGlobalMaps();
    } catch (err) {
      console.error("[StreamShield] Error rendering active segments:", err);
    }
  }
  async function renderGlobalMaps() {
    if (!$globalMapsList) return;
    $globalMapsList.innerHTML = "";
    try {
      const [customMaps, aiMaps] = await Promise.all([
        getCustomSkipMaps(),
        getAIMaps()
      ]);
      const allKeys = Array.from(/* @__PURE__ */ new Set([...Object.keys(customMaps), ...Object.keys(aiMaps)]));
      if (allKeys.length === 0) {
        $globalMapsList.innerHTML = '<p class="empty-hint">No saved AI or custom maps stored.</p>';
        return;
      }
      allKeys.forEach((key) => {
        const [platform, videoId] = key.split(":");
        const customEntry = customMaps[key];
        const aiEntry = aiMaps[key];
        const segCount = (customEntry?.segments?.length || 0) + (aiEntry?.segments?.length || 0);
        const title = customEntry?.title || aiEntry?.title || `${platform.toUpperCase()}:${videoId}`;
        const item = document.createElement("div");
        item.className = "custom-segment-item";
        item.innerHTML = `
        <div class="custom-seg-info">
          <span class="custom-seg-cat" style="font-weight:600; color:var(--text-primary);">${title}</span>
          <span class="custom-seg-time">${segCount} segment(s)</span>
          ${aiEntry ? '<span class="badge-source badge-ai">\u2728 AI</span>' : ""}
          ${customEntry ? '<span class="badge-source badge-custom">Custom</span>' : ""}
        </div>
        <button class="btn-delete-seg" type="button" title="Delete Map">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
        </button>
      `;
        const deleteBtn = item.querySelector(".btn-delete-seg");
        deleteBtn.addEventListener("click", async () => {
          try {
            if (customEntry) {
              const storage = await getCustomSkipMaps();
              delete storage[key];
              await chrome.storage.local.set({ streamshield_custom_maps: storage });
            }
            if (aiEntry) {
              await chrome.runtime.sendMessage({
                type: MSG.DELETE_AI_MAP,
                platform,
                videoId
              });
            }
            await renderCustomSegments();
          } catch (err) {
            console.error("[StreamShield] Error deleting saved map:", err);
          }
        });
        $globalMapsList.appendChild(item);
      });
    } catch (err) {
      console.error("[StreamShield] Error rendering global maps:", err);
    }
  }
  function renderCategoryCards() {
    const fragment = document.createDocumentFragment();
    for (const id of CATEGORY_IDS) {
      const cat = CATEGORIES[id];
      const card = document.createElement("div");
      card.className = "category-card";
      card.dataset.category = id;
      card.style.setProperty("--category-color", cat.color);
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
  async function detectActiveTabContext() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab || !tab.url) {
        setContextIdle("Extension active");
        return;
      }
      const url = new URL(tab.url);
      let platform = null;
      let videoId = null;
      if (url.hostname.includes("netflix.com")) {
        platform = "netflix";
        const match = url.pathname.match(/\/watch\/(\d+)/);
        if (match) videoId = match[1];
      } else if (url.hostname.includes("youtube.com")) {
        platform = "youtube";
        videoId = url.searchParams.get("v");
      }
      if (platform && videoId) {
        activeStream = { platform, videoId, title: tab.title || `${platform} video` };
        $contextDot.classList.add("active");
        $contextText.textContent = `Active on ${platform.toUpperCase()} (${videoId})`;
      } else if (platform) {
        setContextIdle(`Connected to ${platform.toUpperCase()}`);
      } else {
        setContextIdle("Shield ready (open Netflix or YouTube)");
      }
    } catch (err) {
      setContextIdle("Shield active");
    }
  }
  function setContextIdle(text) {
    activeStream = { platform: null, videoId: null, title: "" };
    $contextDot.classList.remove("active");
    $contextText.textContent = text;
  }
  function applyPreferences(prefs) {
    $masterToggle.checked = prefs.enabled;
    for (const id of CATEGORY_IDS) {
      const toggle = document.getElementById(`toggle-${id}`);
      if (toggle) toggle.checked = !!prefs[id];
    }
    if (prefs.skipMode === "prompt") {
      $modePrompt.checked = true;
    } else {
      $modeAuto.checked = true;
    }
    if ($toggleMute) {
      $toggleMute.checked = !!prefs.muteJumpscares;
    }
    const theme = prefs.theme || "dark";
    document.body.dataset.theme = theme;
    if ($themeSelector) {
      $themeSelector.value = theme;
    }
    updateCategoryDisabledState(prefs.enabled);
  }
  function updateCategoryDisabledState(masterEnabled) {
    const cards = $categoriesWrap.querySelectorAll(".category-card");
    cards.forEach((card) => {
      card.classList.toggle("disabled", !masterEnabled);
    });
  }
  function updateUsageMeter(skipCount, premium) {
    const max = LIMITS.FREE_SKIPS_PER_MONTH;
    if (premium) {
      $usageCount.textContent = "";
      $usageCount.classList.remove("limit-reached");
      $usageCount.classList.add("is-premium");
      $usageCount.innerHTML = '<span class="badge-unlimited">\u221E Unlimited</span>';
      $usageBarFill.style.width = "100%";
      $usageBarFill.classList.remove("limit-reached");
      $usageHint.textContent = "Premium member \u2014 no limits!";
      $usageHint.classList.remove("limit-reached");
      return;
    }
    const clamped = Math.min(skipCount, max);
    const pct = Math.round(clamped / max * 100);
    $usageCount.classList.remove("is-premium");
    $usageCount.innerHTML = "";
    $usageCount.textContent = `${skipCount} / ${max} used`;
    $usageBarFill.style.width = `${pct}%`;
    $usageBarFill.setAttribute("aria-valuenow", String(skipCount));
    if (skipCount >= max) {
      $usageCount.classList.add("limit-reached");
      $usageBarFill.classList.add("limit-reached");
      $usageHint.textContent = "Limit reached! Upgrade for unlimited skips.";
      $usageHint.classList.add("limit-reached");
    } else {
      $usageCount.classList.remove("limit-reached");
      $usageBarFill.classList.remove("limit-reached");
      $usageHint.textContent = `${max - skipCount} skips remaining this month`;
      $usageHint.classList.remove("limit-reached");
    }
  }
  function formatDuration(totalSec) {
    if (!totalSec || totalSec <= 0) return "0s";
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
      $categoryBreakdown.innerHTML = "";
      const maxCatSec = Math.max(1, ...Object.values(stats.byCategory || {}));
      for (const id of CATEGORY_IDS) {
        const cat = CATEGORIES[id];
        const sec = stats.byCategory[id] || 0;
        const pct = Math.round(sec / maxCatSec * 100);
        const item = document.createElement("div");
        item.className = "breakdown-item";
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
      console.error("[StreamShield] Failed to render insights:", err);
    }
  }
  function parseTimeToSeconds(timeStr) {
    if (!timeStr) return NaN;
    const trimmed = timeStr.trim();
    if (/^\d+(\.\d+)?$/.test(trimmed)) {
      return parseFloat(trimmed);
    }
    const parts = trimmed.split(":").map((p) => parseFloat(p));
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
    $customStatus.className = "custom-status";
    $customStatus.textContent = "";
    if (!activeStream.platform || !activeStream.videoId) {
      $customStatus.className = "custom-status error";
      $customStatus.textContent = "\u274C Please open a Netflix or YouTube video page first.";
      return;
    }
    const startSec = parseTimeToSeconds($customStart.value);
    const endSec = parseTimeToSeconds($customEnd.value);
    const category = $customCategory.value;
    const label = $customLabel.value.trim() || "Custom user skip segment";
    if (isNaN(startSec) || isNaN(endSec) || startSec < 0 || endSec <= startSec) {
      $customStatus.className = "custom-status error";
      $customStatus.textContent = "\u274C Invalid timestamps. Start must be less than End time (e.g. 01:20 to 01:45).";
      return;
    }
    const segment = {
      startTime: startSec,
      endTime: endSec,
      category,
      label
    };
    try {
      const response = await chrome.runtime.sendMessage({
        type: MSG.SAVE_CUSTOM_SEGMENT,
        platform: activeStream.platform,
        videoId: activeStream.videoId,
        segment
      });
      if (response?.success) {
        $customStatus.className = "custom-status success";
        $customStatus.textContent = `\u2705 Custom skip saved! (${formatDuration(endSec - startSec)} duration)`;
        $customStart.value = "";
        $customEnd.value = "";
        $customLabel.value = "";
        await renderCustomSegments();
      } else {
        throw new Error(response?.error || "Unknown error");
      }
    } catch (err) {
      $customStatus.className = "custom-status error";
      $customStatus.textContent = `\u274C Failed to save skip segment: ${err.message}`;
    }
  }
  function handleTabClick(e) {
    const btn = e.target.closest(".nav-tab");
    if (!btn) return;
    const targetTab = btn.dataset.tab;
    $navTabs.forEach((tab) => {
      const isActive = tab === btn;
      tab.classList.toggle("active", isActive);
      tab.setAttribute("aria-selected", String(isActive));
    });
    $tabPanels.forEach((panel) => {
      const isActive = panel.id === targetTab;
      panel.classList.toggle("active", isActive);
    });
    if (targetTab === "tab-insights") {
      renderInsights();
    } else if (targetTab === "tab-custom") {
      renderCustomSegments();
    }
  }
  async function handleMasterToggle() {
    try {
      const enabled = $masterToggle.checked;
      await setPreferences({ enabled });
      updateCategoryDisabledState(enabled);
    } catch (err) {
      console.error("[StreamShield] Failed to save master toggle:", err);
    }
  }
  async function handleCategoryToggle(e) {
    const toggle = e.target;
    if (!toggle.dataset.category) return;
    try {
      await setPreferences({ [toggle.dataset.category]: toggle.checked });
    } catch (err) {
      console.error("[StreamShield] Failed to save category toggle:", err);
    }
  }
  async function handleSkipModeChange(e) {
    const skipMode = e.target.value;
    try {
      await setPreferences({ skipMode });
    } catch (err) {
      console.error("[StreamShield] Failed to save skip mode:", err);
    }
  }
  async function handleMuteToggle() {
    try {
      const muteJumpscares = $toggleMute.checked;
      await setPreferences({ muteJumpscares });
    } catch (err) {
      console.error("[StreamShield] Failed to save mute preference:", err);
    }
  }
  function handlePremiumClick() {
    chrome.tabs.create({
      url: "https://streamshield.app/upgrade?ref=popup"
    });
  }
  function handleStorageChange(changes, areaName) {
    if (areaName !== "local") return;
    if (changes[STORAGE_KEYS.PREFERENCES]) {
      const newPrefs = changes[STORAGE_KEYS.PREFERENCES].newValue;
      if (newPrefs) applyPreferences(newPrefs);
    }
    if (changes[STORAGE_KEYS.USAGE]) {
      const newUsage = changes[STORAGE_KEYS.USAGE].newValue;
      if (newUsage) {
        isPremium().then((premium) => {
          updateUsageMeter(newUsage.skipCount, premium);
        });
      }
    }
    if (changes[STORAGE_KEYS.TIME_SAVED]) {
      renderInsights();
    }
    if (changes[STORAGE_KEYS.PREMIUM]) {
      refreshAll();
    }
  }
  async function refreshAll() {
    try {
      const [prefs, usage, premium] = await Promise.all([
        getPreferences(),
        getUsage(),
        isPremium()
      ]);
      applyPreferences(prefs);
      updateUsageMeter(usage.skipCount, premium);
      await renderInsights();
      $premiumSection.classList.toggle("hidden", premium);
    } catch (err) {
      console.error("[StreamShield] Failed to load popup data:", err);
    }
  }
  function setVersion() {
    try {
      const manifest = chrome.runtime.getManifest();
      $footerVersion.textContent = `v${manifest.version}`;
    } catch {
      $footerVersion.textContent = "v1.0.0";
    }
  }
  async function handleThemeChange() {
    if (!$themeSelector) return;
    const theme = $themeSelector.value;
    document.body.dataset.theme = theme;
    try {
      await setPreferences({ theme });
    } catch (err) {
      console.error("[StreamShield] Failed to save theme:", err);
    }
  }
  function updateModelOptions(provider, selectedModel) {
    if (!$aiModel) return;
    const isLocal = provider === "local";
    if ($wrapAiModel) $wrapAiModel.style.display = isLocal ? "none" : "";
    if ($wrapCustomEndpoint) $wrapCustomEndpoint.style.display = isLocal ? "" : "none";
    if ($wrapCustomModel) $wrapCustomModel.style.display = isLocal ? "" : "none";
    if (!isLocal && PROVIDER_MODELS[provider]) {
      $aiModel.innerHTML = "";
      for (const item of PROVIDER_MODELS[provider]) {
        const opt = document.createElement("option");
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
      $aiProvider.value = ai.provider || "gemini";
      $aiApiKey.value = ai.apiKey || "";
      if ($aiCustomEndpoint) $aiCustomEndpoint.value = ai.customEndpoint || "http://localhost:11434/v1";
      if ($aiCustomModel) $aiCustomModel.value = ai.customModel || "llama3.2";
      updateModelOptions(ai.provider || "gemini", ai.model || "gemini-2.5-flash");
    } catch (err) {
      console.error("[StreamShield] Failed to load AI settings into UI:", err);
    }
  }
  function handleProviderChange() {
    const provider = $aiProvider.value;
    updateModelOptions(provider);
  }
  async function handleSaveAISettings() {
    $aiSettingsStatus.className = "custom-status";
    $aiSettingsStatus.textContent = "";
    try {
      const provider = $aiProvider.value;
      const settings = {
        enabled: $toggleAiEnabled.checked,
        autoAnalyze: $toggleAiAuto.checked,
        provider,
        model: provider === "local" ? $aiCustomModel?.value?.trim() || "llama3.2" : $aiModel.value,
        customEndpoint: $aiCustomEndpoint?.value?.trim() || "http://localhost:11434/v1",
        customModel: $aiCustomModel?.value?.trim() || "llama3.2",
        apiKey: $aiApiKey.value.trim()
      };
      await setAISettings(settings);
      $aiSettingsStatus.className = "custom-status success";
      $aiSettingsStatus.textContent = "\u2705 AI Settings saved successfully!";
    } catch (err) {
      $aiSettingsStatus.className = "custom-status error";
      $aiSettingsStatus.textContent = `\u274C Failed to save AI settings: ${err.message}`;
    }
  }
  async function handleTestAIKey() {
    $aiSettingsStatus.className = "custom-status";
    $aiSettingsStatus.textContent = "Testing connection...";
    const key = $aiApiKey.value.trim();
    const provider = $aiProvider.value;
    const model = provider === "local" ? $aiCustomModel?.value?.trim() || "llama3.2" : $aiModel.value;
    const customEndpoint = $aiCustomEndpoint?.value?.trim() || "http://localhost:11434/v1";
    if (!key && provider !== "local") {
      $aiSettingsStatus.className = "custom-status error";
      $aiSettingsStatus.textContent = "\u274C Please enter an API key first.";
      return;
    }
    try {
      const res = await chrome.runtime.sendMessage({
        type: MSG.TEST_AI_KEY,
        apiKey: key,
        provider,
        model,
        customEndpoint
      });
      if (res?.success) {
        $aiSettingsStatus.className = "custom-status success";
        $aiSettingsStatus.textContent = `\u2705 Connected to ${provider.toUpperCase()} (${model})!`;
      } else {
        throw new Error(res?.error || "Validation failed");
      }
    } catch (err) {
      $aiSettingsStatus.className = "custom-status error";
      $aiSettingsStatus.textContent = `\u274C Connection test failed: ${err.message}`;
    }
  }
  function handleToggleKeyVisibility() {
    if (!$aiApiKey) return;
    const isPassword = $aiApiKey.type === "password";
    $aiApiKey.type = isPassword ? "text" : "password";
    $btnToggleKey.textContent = isPassword ? "\u{1F648}" : "\u{1F441}";
  }
  async function handleManualAIScan() {
    $aiSettingsStatus.className = "custom-status";
    $aiSettingsStatus.textContent = "";
    if (!activeStream.platform || !activeStream.videoId) {
      $aiSettingsStatus.className = "custom-status error";
      $aiSettingsStatus.textContent = "\u274C Please open a Netflix or YouTube video first.";
      return;
    }
    $aiSettingsStatus.className = "custom-status";
    $aiSettingsStatus.textContent = "\u2728 AI analyzing video timestamps...";
    try {
      await chrome.runtime.sendMessage({
        type: MSG.DELETE_AI_MAP,
        platform: activeStream.platform,
        videoId: activeStream.videoId
      }).catch(() => null);
      const response = await chrome.runtime.sendMessage({
        type: MSG.ANALYZE_WITH_AI,
        platform: activeStream.platform,
        videoId: activeStream.videoId,
        title: activeStream.title
      });
      if (response?.skipMap?.segments) {
        $aiSettingsStatus.className = "custom-status success";
        $aiSettingsStatus.textContent = `\u2705 AI analysis generated ${response.skipMap.segments.length} segment(s)!`;
        await renderCustomSegments();
      } else if (response?.error) {
        throw new Error(response.error);
      } else {
        $aiSettingsStatus.className = "custom-status error";
        $aiSettingsStatus.textContent = "\u274C AI completed but returned no skip segments.";
      }
    } catch (err) {
      $aiSettingsStatus.className = "custom-status error";
      $aiSettingsStatus.textContent = `\u274C AI Analysis failed: ${err.message}`;
    }
  }
  function bindEvents() {
    document.querySelector(".nav-tabs").addEventListener("click", handleTabClick);
    $masterToggle.addEventListener("change", handleMasterToggle);
    $categoriesWrap.addEventListener("change", handleCategoryToggle);
    if ($themeSelector) {
      $themeSelector.addEventListener("change", handleThemeChange);
    }
    document.querySelectorAll('input[name="skipMode"]').forEach((radio) => {
      radio.addEventListener("change", handleSkipModeChange);
    });
    if ($toggleMute) {
      $toggleMute.addEventListener("change", handleMuteToggle);
    }
    if ($customForm) {
      $customForm.addEventListener("submit", handleCustomSkipSubmit);
    }
    $premiumCta.addEventListener("click", handlePremiumClick);
    if ($aiProvider) {
      $aiProvider.addEventListener("change", handleProviderChange);
    }
    if ($btnSaveAiSettings) {
      $btnSaveAiSettings.addEventListener("click", handleSaveAISettings);
    }
    if ($btnTestAiKey) {
      $btnTestAiKey.addEventListener("click", handleTestAIKey);
    }
    if ($btnToggleKey) {
      $btnToggleKey.addEventListener("click", handleToggleKeyVisibility);
    }
    if ($btnManualAiScan) {
      $btnManualAiScan.addEventListener("click", handleManualAIScan);
    }
    chrome.storage.onChanged.addListener(handleStorageChange);
  }
  async function init() {
    renderCategoryCards();
    setVersion();
    bindEvents();
    await detectActiveTabContext();
    await refreshAll();
    await loadAISettingsUI();
    await renderCustomSegments();
  }
  document.addEventListener("DOMContentLoaded", init);
})();
