import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolveAdapter } from '../../shared/constants.js';

const identify = (url) => {
  const adapter = resolveAdapter(new URL(url).hostname);
  return `${adapter.id}:${adapter.extractVideoId(url)}`;
};

test('platform and video ID detection', () => {
  const cases = {
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=5': 'youtube:dQw4w9WgXcQ',
    'https://m.youtube.com/watch?v=dQw4w9WgXcQ': 'youtube:dQw4w9WgXcQ',
    'https://youtu.be/dQw4w9WgXcQ': 'youtube:dQw4w9WgXcQ',
    'https://www.youtube.com/shorts/dQw4w9WgXcQ': 'youtube:dQw4w9WgXcQ',
    'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0': 'youtube:dQw4w9WgXcQ',
    'https://www.youtube.com/': 'youtube:null',
    'https://www.netflix.com/watch/81040344?trackId=1': 'netflix:81040344',
    'https://www.netflix.com/browse': 'netflix:null',
    'https://www.primevideo.com/detail/0ABC/ref=x': 'amazon:0ABC',
    'https://www.amazon.com.tr/gp/video/detail/0ABC/': 'amazon:0ABC',
    'https://www.disneyplus.com/play/abc-123': 'disney:abc-123',
    'https://www.crunchyroll.com/watch/G123/title': 'crunchyroll:G123',
    'https://www.twitch.tv/videos/123': 'twitch:123',
    'https://a.example/embed/xyz1': 'generic:a.example_xyz1',
    'https://b.example/embed/xyz1': 'generic:b.example_xyz1',
    'https://notnetflix.com/watch/555': 'generic:notnetflix.com_555',
  };
  for (const [url, expected] of Object.entries(cases)) assert.equal(identify(url), expected, url);
});

test('package.json and manifest.json carry the same version', () => {
  const read = (f) => JSON.parse(readFileSync(new URL(`../../${f}`, import.meta.url)));
  assert.equal(read('package.json').version, read('manifest.json').version);
});
