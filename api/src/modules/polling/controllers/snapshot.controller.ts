import type { Request, Response } from 'express';
import { AppError } from '../../../common/errors/app.error.js';
import { HttpStatus } from '../../../common/http/http-status.enum.js';
import { timelineQuerySchema } from '../schemas/timeline-query.schemas.js';
import type { TimelineService } from '../services/timeline.service.js';

export class SnapshotController {
  constructor(private readonly timelineService: TimelineService) {}

  list = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
    const query = timelineQuerySchema.safeParse(req.query);
    if (!query.success) {
      throw new AppError(
        HttpStatus.BadRequest,
        'invalid_query',
        query.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; '),
      );
    }
    const page = { limit: query.data.limit, beforeId: query.data.before };
    res.json(await this.timelineService.getSnapshots(req.params.id, page));
  };
}
