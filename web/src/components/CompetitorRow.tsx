import type { ReactElement } from 'react';
import { Link } from 'react-router';
import { competitorBadges } from '../helpers/competitor-badges.helper';
import type { ICompetitor } from '../interfaces/competitor.interfaces';
import { Badge } from './Badge';

interface ICompetitorRowProps {
  competitor: ICompetitor;
  removing: boolean;
  onRemove(): void;
}

export function CompetitorRow({ competitor, removing, onRemove }: ICompetitorRowProps): ReactElement {
  return (
    <li className="competitor-row">
      <div className="competitor-row-main">
        <Link to={`/competitors/${encodeURIComponent(competitor.id)}`}>{competitor.id}</Link>
        {competitorBadges(competitor).map((badge) => (
          <Badge key={badge.label} badge={badge} />
        ))}
      </div>
      <button
        type="button"
        className="secondary"
        disabled={removing}
        onClick={() => {
          if (
            window.confirm(`Stop tracking "${competitor.id}"? Its history is kept if you track it again.`)
          ) {
            onRemove();
          }
        }}
      >
        {removing ? 'Removing…' : 'Remove'}
      </button>
    </li>
  );
}
