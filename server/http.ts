import type { IncomingMessage } from 'node:http';

export class RequestError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function readJson(request: IncomingMessage, limit = 2048): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > limit) throw new RequestError(413, 'Request body is too large.');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new RequestError(400, 'Request body must be JSON.');
  }
}

// Caddy replaces X-Forwarded-For with the client's address, and the game port is not public.
export function clientAddress(request: IncomingMessage) {
  const forwarded = request.headers['x-forwarded-for'];
  const first = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(',')[0]?.trim();
  return first || request.socket.remoteAddress || 'unknown';
}

// A fixed-window counter per address, kept in memory.
export function rateLimit(perWindow: number, windowMs: number, now = () => Date.now()) {
  const windows = new Map<string, { start: number; count: number }>();
  return (address: string) => {
    const time = now();
    if (windows.size > 10000) for (const [key, entry] of windows) if (time - entry.start >= windowMs) windows.delete(key);
    const entry = windows.get(address);
    if (!entry || time - entry.start >= windowMs) {
      windows.set(address, { start: time, count: 1 });
      return true;
    }
    entry.count += 1;
    return entry.count <= perWindow;
  };
}
