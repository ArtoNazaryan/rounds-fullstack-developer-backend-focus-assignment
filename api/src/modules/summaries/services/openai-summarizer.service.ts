import OpenAI from 'openai';
import { LlmPermanentError, LlmTransientError, LlmUnusableResponseError } from '../errors/llm.errors.js';
import { buildUserPrompt, SYSTEM_PROMPT } from '../helpers/prompt.helper.js';
import type { ISummarizer, ISummaryRequest } from '../interfaces/summary-request.interfaces.js';

export interface IOpenAiSummarizerOptions {
  baseUrl: string;
  apiKey: string;
  model: string;
  timeoutMs: number;
}

const MAX_OUTPUT_TOKENS = 200;
const MAX_SUMMARY_CHARS = 600;
/** Client errors that are about load or timing, not about the request itself. */
const RETRYABLE_CLIENT_STATUSES: ReadonlySet<number> = new Set([408, 409, 429]);

/** Any OpenAI-compatible Chat Completions API: OpenAI, Ollama, or the provided mock server. */
export class OpenAiSummarizer implements ISummarizer {
  readonly model: string;
  private readonly client: OpenAI;

  constructor(private readonly options: IOpenAiSummarizerOptions) {
    this.model = options.model;
    // SDK retries are off: each one is a billed call that the daily cap must count, so the job retries instead.
    this.client = new OpenAI({
      baseURL: options.baseUrl,
      apiKey: options.apiKey,
      timeout: options.timeoutMs,
      maxRetries: 0,
    });
  }

  async summarize(request: ISummaryRequest): Promise<string> {
    const completion = await this.complete(request);
    const choice = completion.choices[0];
    const text = choice?.message.content?.trim() ?? '';

    if (!text) throw new LlmUnusableResponseError('LLM returned an empty answer');
    if (choice?.finish_reason === 'length') throw new LlmUnusableResponseError('LLM answer was cut off');
    if (text.length > MAX_SUMMARY_CHARS) {
      throw new LlmUnusableResponseError(
        `LLM answer was ${text.length} characters, over ${MAX_SUMMARY_CHARS}`,
      );
    }
    return text;
  }

  private async complete(request: ISummaryRequest): Promise<OpenAI.Chat.Completions.ChatCompletion> {
    try {
      return await this.client.chat.completions.create({
        model: this.model,
        temperature: 0.2,
        max_tokens: MAX_OUTPUT_TOKENS,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: buildUserPrompt(request) },
        ],
      });
    } catch (error) {
      throw this.classify(error);
    }
  }

  private classify(error: unknown): Error {
    if (error instanceof OpenAI.APIConnectionTimeoutError) {
      return new LlmTransientError(`LLM did not answer within ${this.options.timeoutMs}ms`);
    }
    if (error instanceof OpenAI.APIError && error.status !== undefined) {
      const retryable = error.status >= 500 || RETRYABLE_CLIENT_STATUSES.has(error.status);
      const message = `LLM answered HTTP ${error.status}: ${error.message}`;
      return retryable ? new LlmTransientError(message) : new LlmPermanentError(message);
    }
    if (error instanceof OpenAI.APIConnectionError) {
      return new LlmTransientError(`could not reach the LLM: ${error.message}`);
    }
    return error instanceof Error ? error : new Error(String(error));
  }
}
