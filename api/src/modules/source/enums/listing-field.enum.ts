/** The only listing fields that matter to a product manager; everything else in the response is noise. */
export enum ListingField {
  Title = 'title',
  Tagline = 'tagline',
  Price = 'price',
  Description = 'description',
}

/** Fixed order, so equal content always hashes and diffs the same way. */
export const LISTING_FIELDS: readonly ListingField[] = Object.values(ListingField);
