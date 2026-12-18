import { describe, expect, it } from 'vitest';
import { SourceStatus } from '../../enums/source-status.enum';
import { competitorBadges } from '../../helpers/competitor-badges.helper';
import type { ICompetitor } from '../../interfaces/competitor.interfaces';

function makeCompetitor(overrides: Partial<ICompetitor> = {}): ICompetitor {
  return {
    id: 'acme-crm',
    sourceStatus: SourceStatus.Listed,
    everListed: true,
    lastPolledAt: null,
    lastChangedAt: null,
    changedInLast24h: false,
    ...overrides,
  };
}

function labels(competitor: ICompetitor): string[] {
  return competitorBadges(competitor).map((badge) => badge.label);
}

describe('competitorBadges', () => {
  it('shows nothing for a listed competitor without recent changes', () => {
    expect(labels(makeCompetitor())).toEqual([]);
  });

  it('flags a change in the last 24 hours', () => {
    expect(labels(makeCompetitor({ changedInLast24h: true }))).toEqual(['Changed in last 24h']);
  });

  it('flags an unverified competitor', () => {
    expect(labels(makeCompetitor({ sourceStatus: SourceStatus.Unverified, everListed: false }))).toEqual([
      'Unverified',
    ]);
  });

  it('tells a delisted competitor apart from one never found at source', () => {
    expect(labels(makeCompetitor({ sourceStatus: SourceStatus.NotListed }))).toEqual(['Delisted']);
    expect(labels(makeCompetitor({ sourceStatus: SourceStatus.NotListed, everListed: false }))).toEqual([
      'Never found at source',
    ]);
  });
});
