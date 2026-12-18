import { describe, expect, it } from 'vitest';
import { ListingField } from '../../../source/enums/listing-field.enum.js';
import { buildUserPrompt } from '../../helpers/prompt.helper.js';

describe('buildUserPrompt', () => {
  const prompt = buildUserPrompt({
    competitorId: 'acme-crm',
    title: 'Acme CRM',
    changes: [{ field: ListingField.Price, before: '$39/mo', after: '$29/mo' }],
  });

  it('starts with the product title and the changed fields', () => {
    expect(prompt.split('\n')).toEqual([
      'Changes to "Acme CRM" (competitor id acme-crm):',
      '- price: "$39/mo" -> "$29/mo"',
    ]);
  });
});
