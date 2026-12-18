import { describe, expect, it } from 'vitest';
import { PricePeriod } from '../../enums/price-period.enum.js';
import { normalizePrice, parsePrice } from '../../helpers/price.helper.js';

describe('normalizePrice', () => {
  // Every format listing-source-server.mjs can produce for the same price.
  it.each([
    ['$39/mo', '$39/mo'],
    ['$39 / month', '$39/mo'],
    ['USD 39 per month', '$39/mo'],
    ['$39.00/mo', '$39/mo'],
    ['$12/seat/mo', '$12/seat/mo'],
    ['$12 / seat / month', '$12/seat/mo'],
    ['USD 12 per seat per month', '$12/seat/mo'],
    ['€299/yr', '€299/yr'],
    ['EUR 299 per year', '€299/yr'],
    ['£9.50 / month', '£9.50/mo'],
    ['CHF 39 per month', 'CHF 39/mo'],
    ['CHF 39.00/mo', 'CHF 39/mo'],
  ])('reads %s as %s', (input, expected) => {
    expect(normalizePrice(input)).toBe(expected);
  });

  it.each(['Free', 'Free forever', '$0/mo', 'USD 0 per month'])('treats %s as Free', (input) => {
    expect(normalizePrice(input)).toBe('Free');
  });

  it('keeps an unreadable price as cleaned-up text', () => {
    expect(normalizePrice('  Contact   sales ')).toBe('Contact sales');
  });
});

describe('parsePrice', () => {
  it('returns amount, currency and period', () => {
    expect(parsePrice('USD 12.5 per seat per month')).toEqual({
      amount: 12.5,
      currency: 'USD',
      period: PricePeriod.SeatMonth,
    });
  });

  it('returns null without a known period', () => {
    expect(parsePrice('$39 one-time')).toBeNull();
  });
});
