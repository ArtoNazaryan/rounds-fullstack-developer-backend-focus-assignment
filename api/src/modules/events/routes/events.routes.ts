import { Router } from 'express';
import type { EventListener } from '../services/event-listener.service.js';

export const EVENTS_ROUTES = {
  stream: '/api/events',
} as const;

/** Comment lines keep idle proxies from closing the stream. */
const HEARTBEAT_MS = 25_000;
/** Tells the browser how long to wait before reconnecting. */
const CLIENT_RETRY_MS = 3_000;

/** Server-Sent Events: one-way push is all the UI needs, with built-in browser reconnects. */
export function createEventsRouter(listener: EventListener): Router {
  const router = Router();

  router.get(EVENTS_ROUTES.stream, (req, res) => {
    res.writeHead(200, {
      'content-type': 'text/event-stream',
      'cache-control': 'no-cache, no-transform',
      connection: 'keep-alive',
      // nginx would otherwise buffer the stream and deliver events late.
      'x-accel-buffering': 'no',
    });
    res.write(`retry: ${CLIENT_RETRY_MS}\n\n`);

    const unsubscribe = listener.subscribe((event) => {
      res.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
    });
    const heartbeat = setInterval(() => res.write(': heartbeat\n\n'), HEARTBEAT_MS);

    req.on('close', () => {
      clearInterval(heartbeat);
      unsubscribe();
    });
  });

  return router;
}
