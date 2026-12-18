import type { ListingField } from '../enums/listing-field.enum.js';
import type { PricePeriod } from '../enums/price-period.enum.js';

export interface INormalizedListing {
  title: string;
  tagline: string;
  price: string;
  description: string;
}

export interface IParsedPrice {
  amount: number;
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
  missingFields: ListingField[];
}
