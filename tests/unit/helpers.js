/** In-memory stand-in for the chrome.* APIs used by the shared modules and the background. */
export function installChromeMock({ tabReply } = {}) {
  const store = {};
  const listeners = {};
  const event = (name) => ({ addListener: (fn) => { listeners[name] = fn; } });
  const clone = (v) => (v === undefined ? undefined : structuredClone(v));

  globalThis.chrome = {
    runtime: {
      id: 'test',
      getManifest: () => ({ version: '0.0.0-test' }),
      getPlatformInfo: async () => ({}),
      onInstalled: event('installed'),
      onMessage: event('message'),
    },
    storage: {
      local: {
        async get(keys) {
          const list = Array.isArray(keys) ? keys : [keys];
          return Object.fromEntries(list.filter((k) => k in store).map((k) => [k, clone(store[k])]));
        },
        async set(items) { Object.assign(store, clone(items)); },
        async remove(keys) { for (const k of [].concat(keys)) delete store[k]; },
      },
    },
    tabs: { sendMessage: async (tabId, message) => tabReply?.(message) },
    action: { setBadgeText: async () => {}, setBadgeBackgroundColor: async () => {} },
  };

  return {
    store,
    listeners,
    /** Send a message to the background like the content script would. */
    send: (message, sender = { tab: { id: 1 }, frameId: 0 }) =>
      new Promise((resolve) => listeners.message(message, sender, resolve)),
  };
}

export function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), { status });
}
