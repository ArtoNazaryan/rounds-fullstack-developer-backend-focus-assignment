import { PricePeriod } from '../enums/price-period.enum.js';
import type { IParsedPrice } from '../interfaces/listing.interfaces.js';
import { normalizeText } from './text.helper.js';

const SYMBOL_TO_CURRENCY: Readonly<Record<string, string>> = { $: 'USD', '€': 'EUR', '£': 'GBP' };
const CURRENCY_TO_SYMBOL: Readonly<Record<string, string>> = { USD: '$', EUR: '€', GBP: '£' };

/** Period spellings after "per " becomes "/" and spaces are removed. */
const PERIOD_SPELLINGS: Readonly<Record<string, PricePeriod>> = {
  '/mo': PricePeriod.Month,
  '/month': PricePeriod.Month,
  '/yr': PricePeriod.Year,
  '/year': PricePeriod.Year,
  '/seat/mo': PricePeriod.SeatMonth,
  '/seat/month': PricePeriod.SeatMonth,
};

const PERIOD_SUFFIX: Readonly<Record<PricePeriod, string>> = {
  [PricePeriod.Month]: '/mo',
  [PricePeriod.Year]: '/yr',
  [PricePeriod.SeatMonth]: '/seat/mo',
};

const FREE_PATTERN = /^free\b/i;
// "$39/mo", "€39.00 / month", "USD 39 per month", "CHF 39/mo"
const PRICE_PATTERN = /^(?:([$€£])|([A-Z]{3})\s*)(\d+(?:\.\d+)?)\s*(.*)$/;

/** Reads any of the source's price formats; null when the text matches none of them. */
export function parsePrice(raw: string): IParsedPrice | null {
  const text = normalizeText(raw);
  if (FREE_PATTERN.test(text)) return { amount: 0, currency: 'USD', period: PricePeriod.Month };

  const match = PRICE_PATTERN.exec(text);
  if (!match) return null;
  const [, symbol, code, amountText, rest] = match;

  const currency = symbol ? SYMBOL_TO_CURRENCY[symbol] : code;
  const periodKey = (rest ?? '')
    .toLowerCase()
    .replace(/per\s+/g, '/')
    .replace(/\s+/g, '');
  const period = PERIOD_SPELLINGS[periodKey];
  if (!currency || !period) return null;

  return { amount: Number(amountText), currency, period };
}

/** One display form per price, e.g. "$29/mo", "€12.50/seat/mo", "CHF 99/yr" or "Free". */
export function formatPrice(price: IParsedPrice): string {
  if (price.amount === 0) return 'Free';
  const amount = Number.isInteger(price.amount) ? String(price.amount) : price.amount.toFixed(2);
  const symbol = CURRENCY_TO_SYMBOL[price.currency];
  const money = symbol ? `${symbol}${amount}` : `${price.currency} ${amount}`;
  return `${money}${PERIOD_SUFFIX[price.period]}`;
}

/** Canonical price text; a price we can't read is kept as cleaned-up text and compared as such. */
export function normalizePrice(raw: string): string {
  const parsed = parsePrice(raw);
  return parsed ? formatPrice(parsed) : normalizeText(raw);
}
