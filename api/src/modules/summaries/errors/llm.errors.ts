/** Worth retrying: timeouts, 5xx, 429, connection drops. */
export class LlmTransientError extends Error {
  override name = 'LlmTransientError';
}

/** Retrying the same request won't help: bad key, bad model name, invalid request. */
export class LlmPermanentError extends Error {
  override name = 'LlmPermanentError';
}

/** The LLM answered, but not with a summary we can show. */
export class LlmUnusableResponseError extends Error {
  override name = 'LlmUnusableResponseError';
}
