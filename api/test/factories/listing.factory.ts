/** A raw listing body as the source sends it; override any field to build variants. */
export function makeRawListing(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'acme-crm',
    title: 'Acme CRM',
    tagline: 'Simple CRM for small teams',
    price: '$39/mo',
    description: 'Track leads & deals in one place.',
    requestId: 'noise-1',
    ...overrides,
  };
}
