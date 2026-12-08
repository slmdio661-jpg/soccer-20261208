/**
 * Local static HTTP server for previewing and capturing screenshots of `game/`.
 *
 * Usage:
 *   node serve.ts [--port 8080]
 *
 * Binds strictly to 127.0.0.1, enforces path containment inside `game/`,
 * and disables caching (`cache-control: no-store`) for reproducible runs.
 */

import { createReadStream, lstatSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ENTRY_ROOT = dirname(fileURLToPath(import.meta.url));
const GAME_ROOT = resolve(ENTRY_ROOT, 'game');
const HOST = '127.0.0.1';

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

function parsePort(argv: string[]): number {
  let port = 8080;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--port' && i + 1 < argv.length) {
      const parsed = Number.parseInt(argv[i + 1]!, 10);
      if (Number.isInteger(parsed) && parsed >= 0 && parsed <= 65535) {
        port = parsed;
      } else {
        throw new Error(`Invalid --port value: ${argv[i + 1]}`);
      }
      i += 1;
    }
  }
  return port;
}

function sendStatus(res: ServerResponse, statusCode: number, message: string): void {
  res.writeHead(statusCode, {
    'content-type': 'text/plain; charset=utf-8',
    'cache-control': 'no-store',
  });
  res.end(message);
}

function resolveContainedFile(rawUrl: string): string | null {
  let pathname: string;
  try {
    pathname = decodeURIComponent(new URL(rawUrl, `http://${HOST}`).pathname);
  } catch {
    return null;
  }

  const cleanRel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  if (cleanRel.includes('\0')) return null;

  const target = resolve(GAME_ROOT, cleanRel);
  const rel = relative(GAME_ROOT, target);
  if (rel.startsWith('..') || rel.startsWith(sep) || target === GAME_ROOT) {
    return null;
  }
  return target;
}

function handleRequest(req: IncomingMessage, res: ServerResponse): void {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendStatus(res, 405, 'Method Not Allowed');
    return;
  }

  const filePath = resolveContainedFile(req.url ?? '/');
  if (filePath === null) {
    sendStatus(res, 403, 'Forbidden');
    return;
  }

  let targetPath = filePath;
  try {
    let stat = lstatSync(targetPath);
    if (stat.isDirectory()) {
      targetPath = join(targetPath, 'index.html');
      stat = lstatSync(targetPath);
    }
    if (!stat.isFile()) {
      sendStatus(res, 404, 'Not Found');
      return;
    }

    const ext = extname(targetPath).toLowerCase();
    const contentType = MIME_TYPES[ext] ?? 'application/octet-stream';
    res.writeHead(200, {
      'content-type': contentType,
      'content-length': String(stat.size),
      'cache-control': 'no-store',
    });

    if (req.method === 'HEAD') {
      res.end();
      return;
    }

    const stream = createReadStream(targetPath);
    stream.on('error', () => {
      if (!res.headersSent) sendStatus(res, 500, 'Read Error');
      else res.end();
    });
    stream.pipe(res);
  } catch {
    sendStatus(res, 404, 'Not Found');
  }
}

const port = parsePort(process.argv.slice(2));
const server = createServer(handleRequest);

server.listen(port, HOST, () => {
  const addr = server.address();
  const actualPort = typeof addr === 'object' && addr !== null ? addr.port : port;
  process.stdout.write(`Serving ${GAME_ROOT} at http://${HOST}:${actualPort}\n`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
  });
}
