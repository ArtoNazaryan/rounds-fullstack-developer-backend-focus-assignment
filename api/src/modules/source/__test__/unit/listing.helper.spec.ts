import { describe, expect, it } from 'vitest';
import { ListingField } from '../../enums/listing-field.enum.js';
import { diffListings, normalizeListing } from '../../helpers/listing.helper.js';
import type { INormalizedListing } from '../../interfaces/listing.interfaces.js';

const RAW_LISTING = {
  id: 'acme-crm',
  title: 'Acme CRM',
  tagline: 'Simple CRM for small teams',
  price: '$39/mo',
  description: 'Track leads & deals in one place.',
};

const NOISE = {
  renderedAt: '2026-09-10T12:00:00Z',
  requestId: 'f3b1',
  promoBanner: 'Spring sale',
  viewerCount: 17,
  cache: { hit: true, ageSeconds: 30 },
};

function makeListing(overrides: Partial<INormalizedListing> = {}): INormalizedListing {
  return {
    title: 'Acme CRM',
    tagline: 'Simple CRM for small teams',
    price: '$39/mo',
    description: 'Track leads & deals in one place.',
    ...overrides,
  };
}

describe('normalizeListing', () => {
  it('drops noise fields and keeps the four listing fields', () => {
    const result = normalizeListing({ ...RAW_LISTING, ...NOISE });

    expect(result).toMatchObject({ complete: true, listing: makeListing() });
  });

  it('gives format variants of the same listing the same hash', () => {
    const plain = normalizeListing(RAW_LISTING);
    const variant = normalizeListing({
      ...NOISE,
      title: '  Acme CRM ',
      tagline: 'Simple&nbsp;CRM for small teams',
      price: 'USD 39 per month',
      description: 'Track leads &amp; deals in one place.\n',
    });

    expect(plain.complete && variant.complete && plain.contentHash === variant.contentHash).toBe(true);
  });

  it('gives different content a different hash', () => {
    const before = normalizeListing(RAW_LISTING);
    const after = normalizeListing({ ...RAW_LISTING, price: '$29/mo' });

    expect(before.complete && after.complete && before.contentHash !== after.contentHash).toBe(true);
  });

  it.each([
    ['missing', (): Record<string, unknown> => ({ ...RAW_LISTING, price: undefined })],
    ['null', (): Record<string, unknown> => ({ ...RAW_LISTING, price: null })],
    ['empty', (): Record<string, unknown> => ({ ...RAW_LISTING, price: '' })],
    ['whitespace only', (): Record<string, unknown> => ({ ...RAW_LISTING, price: '  \n' })],
    ['not text', (): Record<string, unknown> => ({ ...RAW_LISTING, price: 39 })],
  ])('marks the listing incomplete when a field is %s', (_case, build) => {
    expect(normalizeListing(build())).toEqual({ complete: false, missingFields: [ListingField.Price] });
  });
});

describe('diffListings', () => {
  it('lists only the fields that differ, with before and after values', () => {
    const changes = diffListings(makeListing(), makeListing({ price: '$29/mo' }));

    expect(changes).toEqual([{ field: ListingField.Price, before: '$39/mo', after: '$29/mo' }]);
  });

  it('returns no changes for equal listings', () => {
    expect(diffListings(makeListing(), makeListing())).toEqual([]);
  });
});
