import type { Request, Response } from 'express';
import type { SummaryService } from '../services/summary.service.js';

export class LlmUsageController {
  constructor(private readonly summaryService: SummaryService) {}

  today = async (_req: Request, res: Response): Promise<void> => {
    res.json(await this.summaryService.usageToday());
  };
}
