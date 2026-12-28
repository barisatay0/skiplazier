import test from 'node:test';
import assert from 'node:assert/strict';
import { PROVIDERS, buildRequest, readReply, resolveModel } from '../../shared/ai-providers.js';

const prompt = { system: 'SYS', user: 'USER', frames: [{ time: 3, data: 'QUJD' }] };

test('API keys travel in headers, never in the URL', () => {
  for (const provider of Object.keys(PROVIDERS)) {
    const { url, headers } = buildRequest({ provider, apiKey: 'SECRET', customEndpoint: 'http://localhost:1/v1' }, prompt);
    assert.ok(!url.includes('SECRET'), provider);
    assert.ok(JSON.stringify(headers).includes('SECRET'), provider);
  }
});

test('frames are attached in each provider format', () => {
  for (const provider of ['gemini', 'anthropic', 'openai']) {
    const { body } = buildRequest({ provider, apiKey: 'k' }, prompt);
    assert.ok(JSON.stringify(body).includes('QUJD'), provider);
  }
});

test('retired models fall back to the provider default, unknown ones are kept', () => {
  assert.equal(resolveModel('groq', 'mixtral-8x7b-32768'), PROVIDERS.groq.models[0].value);
  assert.equal(resolveModel('gemini', ''), PROVIDERS.gemini.models[0].value);
  assert.equal(resolveModel('openai', 'my-new-model'), 'my-new-model');
});

test('local endpoint accepts a base URL or the full path', () => {
  for (const customEndpoint of ['http://h/v1', 'http://h/v1/', 'http://h/v1/chat/completions']) {
    assert.equal(buildRequest({ provider: 'local', customEndpoint, customModel: 'm' }, prompt).url, 'http://h/v1/chat/completions');
  }
});

test('replies are read past thinking blocks; refusals and empty answers are errors', () => {
  assert.equal(readReply('anthropic', { content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: 'ok' }] }), 'ok');
  assert.equal(readReply('gemini', { candidates: [{ content: { parts: [{ text: 'hm', thought: true }, { text: 'ok' }] } }] }), 'ok');
  assert.equal(readReply('openai', { choices: [{ message: { content: 'ok' } }] }), 'ok');
  assert.throws(() => readReply('anthropic', { stop_reason: 'refusal', content: [] }), /declined/);
  assert.throws(() => readReply('gemini', { promptFeedback: { blockReason: 'SAFETY' } }), /SAFETY/);
});
