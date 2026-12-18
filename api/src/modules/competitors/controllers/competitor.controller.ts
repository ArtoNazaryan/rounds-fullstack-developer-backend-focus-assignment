import type { Request, Response } from 'express';
import type { z } from 'zod';
import { HttpStatus } from '../../../common/http/http-status.enum.js';
import { invalidIdError } from '../errors/competitor.errors.js';
import { addCompetitorBodySchema, competitorIdSchema } from '../schemas/competitor.schemas.js';
import type { CompetitorService } from '../services/competitor.service.js';

function parseOrThrow<TOutput>(schema: z.ZodType<TOutput>, input: unknown): TOutput {
  const result = schema.safeParse(input);
  if (!result.success) throw invalidIdError(result.error.issues.map((issue) => issue.message).join('; '));
  return result.data;
}

export class CompetitorController {
  constructor(private readonly competitorService: CompetitorService) {}

  list = async (_req: Request, res: Response): Promise<void> => {
    res.json(await this.competitorService.list());
  };

  add = async (req: Request, res: Response): Promise<void> => {
    const { id } = parseOrThrow(addCompetitorBodySchema, req.body);
    res.status(HttpStatus.Created).json(await this.competitorService.add(id));
  };

  remove = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
    await this.competitorService.remove(parseOrThrow(competitorIdSchema, req.params.id));
    res.status(HttpStatus.NoContent).end();
  };
}
