/**
 * SkipLazier — License & Credits Management
 * ===========================================================================
 * Handles premium license validation, caching, and credits balance.
 * Designed to work with LemonSqueezy or similar payment providers.
 *
 * NOT ACTIVE YET: the store and the backend below do not exist. Only getCheckoutUrl()
 * is used, behind PREMIUM_CONFIG.enabled in constants.js.
 * ===========================================================================
 */

import { STORAGE_KEYS } from './constants.js';

const LICENSE_CACHE_KEY = 'skiplazier_license_cache';
const CREDITS_KEY = 'skiplazier_credits';
const LICENSE_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

/** @type {string} Backend URL for license validation — update when backend is deployed */
const LICENSE_API_BASE = 'https://api.skiplazier.app';

/**
 * License status object.
 * @typedef {Object} LicenseStatus
 * @property {boolean} isPremium - Whether user has active Pro subscription
 * @property {string} plan - 'free' | 'pro' | 'credits'
 * @property {number} creditsRemaining - Credits balance (only for credits plan)
 * @property {string} [email] - User's email if authenticated
 * @property {number} [expiresAt] - Subscription expiry timestamp
 * @property {string} source - 'cache' | 'api' | 'local'
 */

/**
 * Cross-browser storage API.
 */
function getBrowserAPI() {
  if (typeof chrome !== 'undefined' && chrome.runtime?.id) return chrome;
  if (typeof browser !== 'undefined') return browser;
  return chrome;
}

/**
 * Get cached license status from local storage.
 * Returns null if cache is expired or missing.
 * @returns {Promise<LicenseStatus|null>}
 */
export async function getLicenseCache() {
  try {
    const api = getBrowserAPI();
    const result = await api.storage.local.get(LICENSE_CACHE_KEY);
    const cached = result[LICENSE_CACHE_KEY];

    if (!cached) return null;

    // Check TTL
    if (Date.now() - cached.timestamp > LICENSE_CACHE_TTL_MS) {
      return null; // Expired
    }

    return { ...cached.status, source: 'cache' };
  } catch (err) {
    console.warn('[SkipLazier] License cache read error:', err);
    return null;
  }
}

/**
 * Store license status in local cache.
 * @param {LicenseStatus} status
 */
export async function cacheLicense(status) {
  try {
    const api = getBrowserAPI();
    await api.storage.local.set({
      [LICENSE_CACHE_KEY]: {
        status,
        timestamp: Date.now(),
      },
    });
  } catch (err) {
    console.warn('[SkipLazier] License cache write error:', err);
  }
}

/**
 * Validate license with the backend API.
 * Falls back to cached status if API is unreachable.
 * @param {string} [licenseKey] - Optional license key for validation
 * @returns {Promise<LicenseStatus>}
 */
export async function validateLicense(licenseKey) {
  // First check cache
  const cached = await getLicenseCache();

  try {
    const api = getBrowserAPI();
    const result = await api.storage.local.get(STORAGE_KEYS.PREMIUM);
    const localPremium = result[STORAGE_KEYS.PREMIUM];

    // If we have a license key, validate with backend
    if (licenseKey) {
      try {
        const res = await fetch(`${LICENSE_API_BASE}/v1/license/validate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ licenseKey }),
        });

        if (res.ok) {
          const data = await res.json();
          const status = {
            isPremium: data.valid === true,
            plan: data.plan || 'free',
            creditsRemaining: data.credits || 0,
            email: data.email || '',
            expiresAt: data.expiresAt || null,
            source: 'api',
          };
          await cacheLicense(status);
          return status;
        }
      } catch (fetchErr) {
        console.warn('[SkipLazier] License API unreachable:', fetchErr.message);
      }
    }

    // Fallback to cache if available
    if (cached) return cached;

    // Final fallback: local premium flag
    return {
      isPremium: localPremium === true,
      plan: localPremium ? 'pro' : 'free',
      creditsRemaining: 0,
      source: 'local',
    };
  } catch (err) {
    console.warn('[SkipLazier] License validation error:', err);
    return cached || {
      isPremium: false,
      plan: 'free',
      creditsRemaining: 0,
      source: 'local',
    };
  }
}

/**
 * Get current credits balance.
 * @returns {Promise<number>}
 */
export async function getCredits() {
  try {
    const api = getBrowserAPI();
    const result = await api.storage.local.get(CREDITS_KEY);
    return result[CREDITS_KEY] || 0;
  } catch {
    return 0;
  }
}

/**
 * Set credits balance.
 * @param {number} amount
 */
export async function setCredits(amount) {
  try {
    const api = getBrowserAPI();
    await api.storage.local.set({ [CREDITS_KEY]: Math.max(0, amount) });
  } catch (err) {
    console.warn('[SkipLazier] Credits write error:', err);
  }
}

/**
 * Consume one credit for an AI analysis.
 * Returns true if credit was available and consumed, false otherwise.
 * @returns {Promise<boolean>}
 */
export async function consumeCredit() {
  const current = await getCredits();
  if (current <= 0) return false;
  await setCredits(current - 1);
  return true;
}

/**
 * Get the checkout URL for upgrading.
 * @param {'pro'|'proYearly'|'credits'} plan
 * @returns {string}
 */
export function getCheckoutUrl(plan = 'pro') {
  // LemonSqueezy checkout URLs — update with your actual product IDs
  const urls = {
    pro: 'https://skiplazier.lemonsqueezy.com/checkout/buy/pro-monthly',
    proYearly: 'https://skiplazier.lemonsqueezy.com/checkout/buy/pro-yearly',
    credits: 'https://skiplazier.lemonsqueezy.com/checkout/buy/credit-pack-100',
  };
  return urls[plan] || urls.pro;
}
