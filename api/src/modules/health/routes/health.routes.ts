import { Router } from 'express';

export const HEALTH_ROUTES = {
  live: '/healthz',
} as const;

export function createHealthRouter(): Router {
  const router = Router();
  router.get(HEALTH_ROUTES.live, (_req, res) => {
    res.json({ status: 'ok' });
  });
  return router;
}
