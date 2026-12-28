/**
 * SkipLazier — AI provider registry and REST client
 * One entry point (`callAI`) for Gemini, Groq, Anthropic, OpenAI and local
 * OpenAI-compatible servers (Ollama, LM Studio).
 */

export const PROVIDERS = {
  gemini: {
    label: 'Gemini',
    keyUrl: 'https://aistudio.google.com/apikey',
    vision: true,
    transcriptChars: 200000,
    models: [
      { value: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (Recommended)' },
      { value: 'gemini-3.6-flash', label: 'Gemini 3.6 Flash' },
      { value: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (Fast)' },
    ],
  },
  groq: {
    label: 'Groq',
    keyUrl: 'https://console.groq.com/keys',
    vision: false,
    transcriptChars: 20000, // free-tier tokens-per-minute limits are low
    models: [
      { value: 'openai/gpt-oss-120b', label: 'GPT-OSS 120B (Recommended)' },
      { value: 'openai/gpt-oss-20b', label: 'GPT-OSS 20B (Ultra Fast)' },
    ],
  },
  anthropic: {
    label: 'Anthropic',
    keyUrl: 'https://platform.claude.com/settings/keys',
    vision: true,
    transcriptChars: 200000,
    models: [
      { value: 'claude-haiku-5-5', label: 'Claude Haiku 5.5 (Fast)' },
      { value: 'claude-sonnet-5-6', label: 'Claude Sonnet 5.6' },
      { value: 'claude-opus-5-6', label: 'Claude Opus 5.6' },
    ],
  },
  openai: {
    label: 'OpenAI',
    keyUrl: 'https://platform.openai.com/api-keys',
    vision: true,
    transcriptChars: 200000,
    models: [
      { value: 'gpt-6-luna', label: 'GPT-6 Luna (Fast)' },
      { value: 'gpt-6.2-sol', label: 'GPT-6.2 Sol' },
    ],
  },
  local: { label: 'Local AI', vision: false, transcriptChars: 12000, models: [] },
};

/** Models offered by earlier versions that their providers have shut down (or are about to). */
const RETIRED_MODELS = new Set([
  'gemini-1.5-flash', 'gemini-1.5-pro', 'gemini-2.5-flash', 'gemini-2.5-pro',
  'llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'mixtral-8x7b-32768',
  'claude-3-5-haiku-20241022', 'claude-3-5-sonnet-20241022',
  'gpt-4o-mini', 'gpt-4o',
]);

/** Resolve the model to call: the saved one, or the provider default when missing/retired. */
export function resolveModel(provider, model) {
  if (model && !RETIRED_MODELS.has(model)) return model;
  return PROVIDERS[provider]?.models[0]?.value || model || '';
}

/** True when the settings contain what is needed to send a request. */
export function isAIConfigured(settings) {
  return settings.provider === 'local' ? Boolean(settings.customEndpoint) : Boolean(settings.apiKey);
}

function chatCompletionsUrl(endpoint) {
  const base = (endpoint || '').trim().replace(/\/+$/, '');
  return base.endsWith('/chat/completions') ? base : `${base}/chat/completions`;
}

/** Build the HTTP request for a provider. Exported for tests. */
export function buildRequest(settings, { system = '', user, frames = [] }) {
  const { provider, apiKey } = settings;
  const headers = { 'Content-Type': 'application/json' };
  const caption = (f) => `[Frame at ${Math.round(f.time)}s]`;

  if (provider === 'gemini') {
    headers['x-goog-api-key'] = apiKey;
    const parts = [{ text: user }];
    for (const f of frames) {
      parts.push({ text: caption(f) }, { inline_data: { mime_type: 'image/jpeg', data: f.data } });
    }
    return {
      url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(resolveModel(provider, settings.model))}:generateContent`,
      headers,
      body: {
        ...(system && { systemInstruction: { parts: [{ text: system }] } }),
        contents: [{ role: 'user', parts }],
        generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 16384 },
      },
    };
  }

  if (provider === 'anthropic') {
    headers['x-api-key'] = apiKey;
    headers['anthropic-version'] = '2023-06-01';
    headers['anthropic-dangerous-direct-browser-access'] = 'true';
    const content = frames.flatMap((f) => [
      { type: 'text', text: caption(f) },
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: f.data } },
    ]);
    content.push({ type: 'text', text: user });
    return {
      url: 'https://api.anthropic.com/v1/messages',
      headers,
      body: {
        model: resolveModel(provider, settings.model),
        max_tokens: 16000,
        ...(system && { system }),
        messages: [{ role: 'user', content }],
      },
    };
  }

  if (provider === 'groq' || provider === 'openai' || provider === 'local') {
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
    const content = frames.length
      ? [
          { type: 'text', text: user },
          ...frames.flatMap((f) => [
            { type: 'text', text: caption(f) },
            { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${f.data}` } },
          ]),
        ]
      : user;
    const url = {
      groq: 'https://api.groq.com/openai/v1/chat/completions',
      openai: 'https://api.openai.com/v1/chat/completions',
      local: chatCompletionsUrl(settings.customEndpoint),
    }[provider];
    return {
      url,
      headers,
      body: {
        model: provider === 'local' ? settings.customModel || settings.model : resolveModel(provider, settings.model),
        messages: [...(system ? [{ role: 'system', content: system }] : []), { role: 'user', content }],
        ...(provider === 'groq' && { response_format: { type: 'json_object' }, max_tokens: 8192 }),
      },
    };
  }

  throw new Error(`Unsupported provider: ${provider}`);
}

/** Pull the reply text out of a provider response. Exported for tests. */
export function readReply(provider, data) {
  if (provider === 'gemini') {
    const parts = data.candidates?.[0]?.content?.parts || [];
    const text = parts.filter((p) => p.text && !p.thought).map((p) => p.text).join('');
    if (!text) throw new Error(`Gemini returned no answer (${data.promptFeedback?.blockReason || data.candidates?.[0]?.finishReason || 'empty'}).`);
    return text;
  }
  if (provider === 'anthropic') {
    if (data.stop_reason === 'refusal') throw new Error('Claude declined to analyze this video.');
    // Thinking blocks may come first, so select text blocks by type.
    const text = (data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
    if (!text) throw new Error(`Claude returned no answer (${data.stop_reason || 'empty'}).`);
    return text;
  }
  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new Error('AI returned an empty answer.');
  return text;
}

/**
 * Send a prompt to the configured provider and return its reply text.
 * @param {Object} settings - Saved AI settings
 * @param {{system?: string, user: string, frames?: Array<{time: number, data: string}>}} prompt
 */
export async function callAI(settings, prompt) {
  const { url, headers, body } = buildRequest(settings, prompt);
  const label = PROVIDERS[settings.provider].label;
  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(settings.provider === 'local' ? 280000 : 120000),
    });
  } catch (err) {
    if (err.name === 'TimeoutError') throw new Error(`${label} did not answer in time.`);
    throw new Error(
      settings.provider === 'local'
        ? `Cannot reach ${url}. Is the local AI server running?`
        : `Cannot reach ${label}: ${err.message}`
    );
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const hint = settings.provider === 'local' && res.status === 403
      ? ' (Ollama blocks extensions by default: start it with OLLAMA_ORIGINS=chrome-extension://*,moz-extension://*)'
      : '';
    throw new Error((err?.error?.message || `${label} HTTP ${res.status}`) + hint);
  }
  return readReply(settings.provider, await res.json());
}
