import { Injectable, Logger } from '@nestjs/common';
import { Readable } from 'node:stream';
import type { ReadableStream as WebReadableStream } from 'node:stream/web';
import type { Request, Response } from 'express';
import { INTERNAL_HEADERS, authenticate, internalHeaders, stripTokenFromUrl } from '../auth/gateway-auth.js';
import { serviceUrl, type ServiceTarget } from '../services.config.js';

// Headers that belong to one connection only and must not be copied.
const HOP_BY_HOP = new Set([
  'connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization',
  'te', 'trailer', 'transfer-encoding', 'upgrade', 'host', 'content-length',
]);

// Time to wait for the service to START answering. Once it answers, the response
// is streamed with no time limit, so SSE streams stay open.
const TIMEOUT_MS = Number(process.env.PROXY_TIMEOUT_MS ?? 10000);

@Injectable()
export class ProxyService {
  private readonly logger = new Logger('Proxy');

  async forward(service: ServiceTarget, req: Request, res: Response): Promise<void> {
    // Check the JWT once here (see auth/gateway-auth.ts). A bad token never reaches the service.
    const auth = authenticate(req);
    if (!auth.ok) {
      res.status(auth.status).json({ statusCode: auth.status, message: auth.message });
      return;
    }

    // Keep the path after /api, so /api/payments/123?x=1 becomes /payments/123?x=1
    const pathAndQuery = stripTokenFromUrl(req.originalUrl.replace(/^\/api/, ''));
    const target = serviceUrl(service) + pathAndQuery;

    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (value === undefined || HOP_BY_HOP.has(key)) continue;
      if ((INTERNAL_HEADERS as readonly string[]).includes(key)) continue; // never trust these from the browser
      headers.set(key, Array.isArray(value) ? value.join(', ') : value);
    }
    headers.set('x-forwarded-for', req.ip ?? '');
    headers.set('x-forwarded-host', req.headers.host ?? '');
    for (const [key, value] of Object.entries(internalHeaders(auth.user))) headers.set(key, value);

    // The body is forwarded as raw bytes, so signed webhooks keep a valid signature.
    const hasBody = !['GET', 'HEAD'].includes(req.method);
    const body = hasBody ? await readBody(req) : undefined;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new DOMException('timeout', 'TimeoutError')), TIMEOUT_MS);
    // If the browser goes away (for example closes an SSE page), stop the upstream request too.
    res.on('close', () => controller.abort());

    try {
      const upstream = await fetch(target, {
        method: req.method,
        headers,
        body: body && body.length > 0 ? new Uint8Array(body) : undefined,
        redirect: 'manual',
        signal: controller.signal,
      });
      clearTimeout(timer);

      res.status(upstream.status);
      upstream.headers.forEach((value, key) => {
        if (!HOP_BY_HOP.has(key) && key !== 'content-encoding') res.setHeader(key, value);
      });
      if (!upstream.body) return void res.end();
      res.flushHeaders();
      Readable.fromWeb(upstream.body as WebReadableStream)
        .on('error', () => res.end())
        .pipe(res);
    } catch (err) {
      clearTimeout(timer);
      if (res.writableEnded || res.destroyed) return;
      const timedOut = controller.signal.reason instanceof DOMException && controller.signal.reason.name === 'TimeoutError';
      this.logger.warn(`${req.method} ${target} failed: ${String(err)}`);
      res.status(timedOut ? 504 : 502).json({
        statusCode: timedOut ? 504 : 502,
        message: timedOut
          ? `${service.name} service did not answer in time`
          : `${service.name} service is unavailable`,
      });
    }
  }
}

function readBody(req: Request): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
