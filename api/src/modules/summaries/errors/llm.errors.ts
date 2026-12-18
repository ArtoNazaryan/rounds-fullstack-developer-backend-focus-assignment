export class LlmTransientError extends Error {
  override name = 'LlmTransientError';
}

export class LlmPermanentError extends Error {
  override name = 'LlmPermanentError';
}

export class LlmUnusableResponseError extends Error {
  override name = 'LlmUnusableResponseError';
}
