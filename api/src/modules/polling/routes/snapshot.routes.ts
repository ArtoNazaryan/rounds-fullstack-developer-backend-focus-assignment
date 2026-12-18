import { Router } from 'express';
import type { SnapshotController } from '../controllers/snapshot.controller.js';

export const SNAPSHOT_ROUTES = {
  collection: '/api/competitors/:id/snapshots',
} as const;

export function createSnapshotRouter(controller: SnapshotController): Router {
  const router = Router();
  router.get(SNAPSHOT_ROUTES.collection, controller.list);
  return router;
}
