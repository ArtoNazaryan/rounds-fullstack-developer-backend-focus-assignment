import { Router } from 'express';
import type { CompetitorController } from '../controllers/competitor.controller.js';

export const COMPETITOR_ROUTES = {
  collection: '/api/competitors',
  item: '/api/competitors/:id',
} as const;

export function createCompetitorRouter(controller: CompetitorController): Router {
  const router = Router();
  router.get(COMPETITOR_ROUTES.collection, controller.list);
  router.post(COMPETITOR_ROUTES.collection, controller.add);
  router.delete(COMPETITOR_ROUTES.item, controller.remove);
  return router;
}
