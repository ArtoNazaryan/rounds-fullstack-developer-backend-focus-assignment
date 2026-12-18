import type { ReactElement } from 'react';
import type { IBadge } from '../interfaces/badge.interfaces';

export function Badge({ badge }: { badge: IBadge }): ReactElement {
  return (
    <span className={`badge badge-${badge.tone}`} title={badge.title}>
      {badge.label}
    </span>
  );
}
