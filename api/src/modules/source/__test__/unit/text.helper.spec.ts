import { describe, expect, it } from 'vitest';
import { normalizeText } from '../../helpers/text.helper.js';

const CLEAN = 'Track leads & deals in one place.';

describe('normalizeText', () => {
  it.each([
    ['padding', '  Track leads & deals in one place. '],
    ['doubled spaces', 'Track  leads &  deals in one  place.'],
    ['an HTML-escaped ampersand', 'Track leads &amp; deals in one place.'],
    ['a non-breaking space entity', 'Track&nbsp;leads & deals in one place.'],
    ['a trailing newline', 'Track leads & deals in one place.\n'],
  ])('maps %s to the clean sentence', (_variant, input) => {
    expect(normalizeText(input)).toBe(CLEAN);
  });

  it('decodes numeric entities', () => {
    expect(normalizeText('Caf&#233; &#x26; bar')).toBe('Café & bar');
  });

  it('leaves unknown entities untouched', () => {
    expect(normalizeText('a &bogus; b')).toBe('a &bogus; b');
  });
});
