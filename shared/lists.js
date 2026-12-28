/**
 * SkipLazier — Shared skips: lists behind an address, and codes for a single video.
 * Both use the format of an export, so anyone can publish a list by putting an exported
 * file on GitHub. No server of our own is involved.
 */
import { sanitizeSegments } from './segments.js';

const MAX_BYTES = 2 * 1024 * 1024;
export const LIST_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const CODE_PREFIX = 'skiplazier:';

/** Clean the `maps` of a bundle from somewhere else: valid keys and segments only. */
export function sanitizeMaps(bundle) {
  const maps = {};
  const source = bundle?.maps || bundle;
  if (!source || typeof source !== 'object' || Array.isArray(source)) return maps;
  for (const [key, entry] of Object.entries(source)) {
    if (!/^[a-z]+:.+$/.test(key)) continue;
    const segments = sanitizeSegments(entry?.segments);
    if (segments.length) maps[key] = { title: String(entry.title || '').slice(0, 200), segments };
  }
  return maps;
}

/** Check a list address. GitHub pages of a file are turned into the file itself. */
export function normalizeListUrl(text) {
  let url;
  try {
    url = new URL(text.trim());
  } catch {
    throw new Error('Enter the full address of a list, starting with https://');
  }
  const local = ['localhost', '127.0.0.1'].includes(url.hostname);
  if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) throw new Error('The address has to start with https://');
  if (url.hostname === 'github.com') {
    const [, owner, repo, kind, ...rest] = url.pathname.split('/');
    if (kind === 'blob') return `https://raw.githubusercontent.com/${owner}/${repo}/${rest.join('/')}`;
  }
  url.hash = '';
  return url.href;
}

/** Download and clean a list. */
export async function fetchList(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(15000), credentials: 'omit', cache: 'no-cache' });
  if (!res.ok) throw new Error(`The list could not be loaded (HTTP ${res.status}).`);
  const text = await res.text();
  if (text.length > MAX_BYTES) throw new Error('The list is larger than 2 MB.');
  let bundle;
  try {
    bundle = JSON.parse(text);
  } catch {
    throw new Error('There is no skip list at this address.');
  }
  const maps = sanitizeMaps(bundle);
  if (Object.keys(maps).length === 0) throw new Error('There are no skips in this list.');
  const name = String(bundle.name || '').trim().slice(0, 60) || new URL(url).pathname.split('/').filter(Boolean).slice(0, 2).join('/') || new URL(url).hostname;
  return { name, updatedAt: Date.now(), maps };
}

/** Pack the skips of one video into a line of text. */
export function encodeShareCode(key, title, segments) {
  const compact = segments.map(({ startTime, endTime, category, label, confidence }) => ({ startTime, endTime, category, label, confidence }));
  const bytes = new TextEncoder().encode(JSON.stringify({ [key]: { title, segments: compact } }));
  return CODE_PREFIX + btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Read a share code; null when the text is not one. */
export function decodeShareCode(text) {
  const code = text.trim();
  if (!code.startsWith(CODE_PREFIX)) return null;
  try {
    const binary = atob(code.slice(CODE_PREFIX.length).replace(/-/g, '+').replace(/_/g, '/'));
    const bundle = JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0))));
    const maps = sanitizeMaps(bundle);
    if (Object.keys(maps).length === 0) throw new Error();
    return { maps };
  } catch {
    throw new Error('This code is incomplete or damaged.');
  }
}
