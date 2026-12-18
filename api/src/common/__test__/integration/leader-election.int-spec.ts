import { afterEach, describe, expect, it } from 'vitest';
import { loadAppConfig } from '../../../config/app-config.js';
import { LeaderElection } from '../../jobs/leader-election.js';
import { createTestLogger } from '../../../../test/utils/test-logger.js';
import { waitFor } from '../../../../test/utils/wait-for.js';

const TEST_LOCK_KEY = 990_001;

interface IInstance {
  election: LeaderElection;
  events: string[];
}

function createInstance(): IInstance {
  const events: string[] = [];
  const election = new LeaderElection({
    databaseUrl: loadAppConfig().database.url,
    lockKey: TEST_LOCK_KEY,
    checkIntervalMs: 30,
    onElected: () => {
      events.push('elected');
    },
    onDemoted: () => {
      events.push('demoted');
    },
    logger: createTestLogger(),
  });
  return { election, events };
}

describe('LeaderElection', () => {
  const instances: IInstance[] = [];

  afterEach(async () => {
    await Promise.all(instances.map((instance) => instance.election.stop()));
    instances.length = 0;
  });

  function start(): IInstance {
    const instance = createInstance();
    instances.push(instance);
    instance.election.start();
    return instance;
  }

  it('elects exactly one leader among several instances', async () => {
    const all = [start(), start(), start()];

    await waitFor(() => all.some((instance) => instance.election.isLeader));
    await new Promise((resolve) => setTimeout(resolve, 150));

    expect(all.filter((instance) => instance.election.isLeader)).toHaveLength(1);
  });

  it('hands leadership to another instance when the leader stops', async () => {
    const first = start();
    await waitFor(() => first.election.isLeader);
    const second = start();

    await first.election.stop();
    await waitFor(() => second.election.isLeader);

    expect(first.events).toEqual(['elected', 'demoted']);
    expect(second.events).toEqual(['elected']);
  });
});
