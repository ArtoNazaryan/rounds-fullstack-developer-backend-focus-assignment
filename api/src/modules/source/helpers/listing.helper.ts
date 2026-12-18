import { createHash } from 'node:crypto';
import { LISTING_FIELDS, ListingField } from '../enums/listing-field.enum.js';
import type { IFieldChange, INormalizedListing } from '../interfaces/listing.interfaces.js';
import type { TNormalizeResult } from '../types/listing.types.js';
import { normalizePrice } from './price.helper.js';
import { normalizeText } from './text.helper.js';

function normalizeField(field: ListingField, value: string): string {
  return field === ListingField.Price ? normalizePrice(value) : normalizeText(value);
}

/**
 * Keeps only the four listing fields and puts each in canonical form. A field that is missing, null,
 * empty or not text makes the listing incomplete: comparing it would report a change that never happened.
 */
export function normalizeListing(body: Record<string, unknown>): TNormalizeResult {
  const listing: INormalizedListing = { title: '', tagline: '', price: '', description: '' };
  const missingFields: ListingField[] = [];

  for (const field of LISTING_FIELDS) {
    const value = body[field];
    const normalized = typeof value === 'string' ? normalizeField(field, value) : '';
    if (normalized === '') missingFields.push(field);
    listing[field] = normalized;
  }

  if (missingFields.length > 0) return { complete: false, missingFields };
  return { complete: true, listing, contentHash: hashListing(listing) };
}

/** Fingerprint of normalized content: equal hashes mean nothing that matters changed. */
export function hashListing(listing: INormalizedListing): string {
  const canonical = JSON.stringify(LISTING_FIELDS.map((field) => [field, listing[field]]));
  return createHash('sha256').update(canonical).digest('hex');
}

export function diffListings(before: INormalizedListing, after: INormalizedListing): IFieldChange[] {
  return LISTING_FIELDS.filter((field) => before[field] !== after[field]).map((field) => ({
    field,
    before: before[field],
    after: after[field],
  }));
}
