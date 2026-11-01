import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

describe('SWAPSHELF design tokens', () => {
  it('defines the approved core palette', () => {
    const css = readFileSync('src/app/globals.css', 'utf8');
    for (const color of ['#F7F5EF', '#FFFFFF', '#315C49', '#9DAD8C', '#D9A66F', '#242923', '#777B72']) {
      expect(css).toContain(color);
    }
  });
});
