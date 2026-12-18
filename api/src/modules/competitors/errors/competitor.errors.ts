import { AppError } from '../../../common/errors/app.error.js';
import { HttpStatus } from '../../../common/http/http-status.enum.js';

export enum CompetitorErrorCode {
  InvalidId = 'invalid_id',
  AlreadyTracked = 'already_tracked',
  NotTracked = 'not_tracked',
  UnknownAtSource = 'unknown_at_source',
}

export function invalidIdError(message: string): AppError {
  return new AppError(HttpStatus.BadRequest, CompetitorErrorCode.InvalidId, message);
}

export function alreadyTrackedError(id: string): AppError {
  return new AppError(HttpStatus.Conflict, CompetitorErrorCode.AlreadyTracked, `"${id}" is already tracked`);
}

export function notTrackedError(id: string): AppError {
  return new AppError(HttpStatus.NotFound, CompetitorErrorCode.NotTracked, `"${id}" is not tracked`);
}

export function unknownAtSourceError(id: string): AppError {
  return new AppError(
    HttpStatus.UnprocessableEntity,
    CompetitorErrorCode.UnknownAtSource,
    `The source does not list "${id}" right now. Check the id, or try again if it was delisted.`,
  );
}
