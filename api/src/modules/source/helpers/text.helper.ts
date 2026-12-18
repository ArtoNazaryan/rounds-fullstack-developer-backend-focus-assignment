const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

const ENTITY_PATTERN = /&(#x[0-9a-f]+|#\d+|[a-z]+);/gi;

function decodeEntity(match: string, entity: string): string {
  const lower = entity.toLowerCase();
  if (lower.startsWith('#x')) return String.fromCodePoint(Number.parseInt(lower.slice(2), 16));
  if (lower.startsWith('#')) return String.fromCodePoint(Number.parseInt(lower.slice(1), 10));
  return NAMED_ENTITIES[lower] ?? match;
}

/**
 * The same sentence arrives with HTML entities, padding, doubled spaces or a trailing newline.
 * None of that is a change, so every text field goes through this before it is compared or stored.
 */
export function normalizeText(value: string): string {
  return value.replace(ENTITY_PATTERN, decodeEntity).normalize('NFC').replace(/\s+/g, ' ').trim();
}
