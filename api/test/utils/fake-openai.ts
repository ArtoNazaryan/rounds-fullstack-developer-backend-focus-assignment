import type { ServerResponse } from 'node:http';
import { sendJson } from './fake-http-server.js';

/** A Chat Completions response in the full shape the OpenAI SDK validates. */
export function sendCompletion(res: ServerResponse, content: string, finishReason = 'stop'): void {
  sendJson(res, 200, {
    id: 'chatcmpl-test',
    object: 'chat.completion',
    created: 1_790_000_000,
    model: 'test-model',
    choices: [
      { index: 0, message: { role: 'assistant', content }, logprobs: null, finish_reason: finishReason },
    ],
    usage: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 },
  });
}
