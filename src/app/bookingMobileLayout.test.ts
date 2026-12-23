// @ts-expect-error Node built-ins are available in the Vitest runtime.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/index.css', 'utf8');

describe('mobile booking card layout guards', () => {
  it('flows booking status without absolute overlap and preserves long Arabic wrapping', () => {
    expect(css).not.toMatch(
      /\.bookings-table td\[data-label='الحالة'\]\s*\{[^}]*position:\s*absolute/s,
    );
    expect(css).not.toContain('padding-left: 8.25rem');
    expect(css).toMatch(
      /#main-content \.bookings-table td\[data-label='الحالة'\]\s*\{[^}]*position:\s*static;[^}]*order:\s*-1;/s,
    );
    expect(css).not.toMatch(/\.day-item \.status-badge\s*\{[^}]*position:\s*absolute/s);
    expect(css).toMatch(/#main-content \.day-item strong\s*\{[^}]*overflow-wrap:\s*anywhere;/s);
  });
});
