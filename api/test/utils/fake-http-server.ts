import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

export type TFakeHandler = (req: IncomingMessage, res: ServerResponse) => void;

export interface IFakeHttpServer {
  baseUrl: string;
  /** Requests received so far, by path. */
  requests: string[];
  /** Replaces how the server answers; each request calls the current handler. */
  respondWith(handler: TFakeHandler): void;
  close(): Promise<void>;
}

/** A real HTTP server on a random port, so clients are tested through their actual network code. */
export async function startFakeHttpServer(): Promise<IFakeHttpServer> {
  let handler: TFakeHandler = answerServerError;
  const requests: string[] = [];

  const server: Server = createServer((req, res) => {
    requests.push(req.url ?? '');
    handler(req, res);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;

  return {
    baseUrl: `http://127.0.0.1:${port}`,
    requests,
    respondWith: (next) => {
      handler = next;
    },
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}

function answerServerError(_req: IncomingMessage, res: ServerResponse): void {
  res.writeHead(500).end();
}

export function sendJson(res: ServerResponse, status: number, body: unknown, headers = {}): void {
  res.writeHead(status, { 'content-type': 'application/json', ...headers }).end(JSON.stringify(body));
}
