import type { ListingField } from '../enums/listing-field.enum.js';
import type { PricePeriod } from '../enums/price-period.enum.js';

/** A listing after cleanup: only the four fields, in one canonical format each. */
export interface INormalizedListing {
  title: string;
  tagline: string;
  price: string;
  description: string;
}

export interface IParsedPrice {
  amount: number;
  /** ISO 4217 code, e.g. USD. */
  currency: string;
  period: PricePeriod;
}

export interface IFieldChange {
  field: ListingField;
  before: string;
  after: string;
}

export interface ICompleteListing {
  complete: true;
  listing: INormalizedListing;
  contentHash: string;
}

export interface IIncompleteListing {
  complete: false;
  /** Fields that came back missing, null, empty or not text. */
  missingFields: ListingField[];
}
