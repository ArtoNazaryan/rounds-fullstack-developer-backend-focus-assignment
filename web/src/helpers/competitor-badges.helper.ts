import { SourceStatus } from '../enums/source-status.enum';
import type { IBadge } from '../interfaces/badge.interfaces';
import type { ICompetitor } from '../interfaces/competitor.interfaces';

/** The status labels a competitor row shows, most important first. */
export function competitorBadges(competitor: ICompetitor): IBadge[] {
  const badges: IBadge[] = [];

  if (competitor.changedInLast24h) {
    badges.push({
      label: 'Changed in last 24h',
      tone: 'success',
      title: 'A poll found a change that matters',
    });
  }
  if (competitor.sourceStatus === SourceStatus.Unverified) {
    badges.push({
      label: 'Unverified',
      tone: 'warning',
      title: 'The source did not answer when this id was added; the next poll will check it',
    });
  }
  if (competitor.sourceStatus === SourceStatus.NotListed) {
    badges.push(
      competitor.everListed
        ? {
            label: 'Delisted',
            tone: 'neutral',
            title: 'The source no longer lists this competitor; still watching',
          }
        : {
            label: 'Never found at source',
            tone: 'danger',
            title: 'The source has never listed this id. It may be a typo: consider removing it',
          },
    );
  }
  return badges;
}
