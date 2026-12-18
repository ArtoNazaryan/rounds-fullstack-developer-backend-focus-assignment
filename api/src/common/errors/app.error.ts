import { HttpStatus } from '../http/http-status.enum.js';

/** An error that is safe to show to API clients: a stable machine code plus a readable message. */
export class AppError extends Error {
  constructor(
    readonly status: HttpStatus,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = new.target.name;
  }
}
