import { Router } from 'express';
import { HttpStatus } from '../../../common/http/http-status.enum.js';

export const HEALTH_ROUTES = {
  live: '/healthz',
  ready: '/readyz',
} as const;

export interface IHealthRouterOptions {
  /** Resolves when every dependency the API needs to serve traffic is reachable. */
  checkReadiness(): Promise<void>;
}

export function createHealthRouter(options: IHealthRouterOptions): Router {
  const router = Router();

  router.get(HEALTH_ROUTES.live, (_req, res) => {
    res.json({ status: 'ok' });
  });

  router.get(HEALTH_ROUTES.ready, async (_req, res) => {
    try {
      await options.checkReadiness();
      res.json({ status: 'ok' });
    } catch {
      res.status(HttpStatus.ServiceUnavailable).json({ status: 'unavailable' });
    }
  });

  return router;
}
