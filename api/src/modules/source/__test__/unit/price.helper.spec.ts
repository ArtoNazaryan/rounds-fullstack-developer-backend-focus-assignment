import { describe, expect, it } from 'vitest';
import { PricePeriod } from '../../enums/price-period.enum.js';
import { normalizePrice, parsePrice } from '../../helpers/price.helper.js';

describe('normalizePrice', () => {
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

  it('keeps the paid terms of a free-trial offer', () => {
    expect(normalizePrice('Free trial, then  $29/mo')).toBe('Free trial, then $29/mo');
  });

  it('sees a price rise behind a free-trial offer as a change', () => {
    expect(normalizePrice('Free trial, then $29/mo')).not.toBe(normalizePrice('Free trial, then $49/mo'));
  });

  it('treats differently written free plans as the same price', () => {
    expect(normalizePrice('Free forever')).toBe(normalizePrice('$0/mo'));
  });

  it('treats differently written paid prices as the same price', () => {
    expect(normalizePrice('$39/mo')).toBe(normalizePrice('USD 39 per month'));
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
