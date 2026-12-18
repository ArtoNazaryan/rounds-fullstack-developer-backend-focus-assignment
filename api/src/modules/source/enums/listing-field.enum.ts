export enum ListingField {
  Title = 'title',
  Tagline = 'tagline',
  Price = 'price',
  Description = 'description',
}

export const LISTING_FIELDS: readonly ListingField[] = Object.values(ListingField);
