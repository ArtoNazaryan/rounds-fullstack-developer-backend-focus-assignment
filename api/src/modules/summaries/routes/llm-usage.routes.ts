import { Router } from 'express';
import type { LlmUsageController } from '../controllers/llm-usage.controller.js';

export const LLM_USAGE_ROUTES = {
  today: '/api/llm-usage',
} as const;

export function createLlmUsageRouter(controller: LlmUsageController): Router {
  const router = Router();
  router.get(LLM_USAGE_ROUTES.today, controller.today);
  return router;
}
