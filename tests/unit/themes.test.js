import { test } from 'node:test';
import assert from 'node:assert/strict';
import { THEMES, getTheme, themeVars } from '../../shared/themes.js';

function luminance(hex) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test('text and buttons are readable in every theme (WCAG AA)', () => {
  const problems = [];
  for (const [id, t] of Object.entries(THEMES)) {
    const pairs = [
      ['text', 'bg', 4.5], ['text', 'surface', 4.5], ['text', 'raised', 4.5],
      ['muted', 'bg', 4.5], ['muted', 'surface', 4.5],
      ['onAccent', 'accent', 4.5], ['accent', 'surface', 3],
    ];
    for (const [fg, bg, min] of pairs) {
      const ratio = contrast(t[fg], t[bg]);
      if (ratio < min) problems.push(`${id}: ${fg} on ${bg} is ${ratio.toFixed(2)}, needs ${min}`);
    }
  }
  assert.deepEqual(problems, []);
});

test('unknown themes fall back to the default', () => {
  assert.equal(getTheme('gone'), THEMES.dark);
  assert.match(themeVars('gone'), /^--bg:#12141c;.*--onAccent:#12141c$/);
});
