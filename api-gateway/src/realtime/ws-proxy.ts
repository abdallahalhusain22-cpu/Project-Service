import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import type { Duplex } from 'node:stream';
import { Logger } from '@nestjs/common';
import httpProxy from 'http-proxy';
import { INTERNAL_HEADERS, authenticate, internalHeaders, stripTokenFromUrl, type AuthResult } from '../auth/gateway-auth.js';
import { findService, serviceUrl } from '../services.config.js';

// WebSocket (Socket.IO) forwarding.
//
// The frontend connects to the gateway like this:
//   io('http://localhost:4000/notifications', { path: '/ws/notifications/socket.io' })
// and the gateway forwards it to the notifications service:
//   http://localhost:4008/socket.io  (namespace /notifications)
//
// URL shape: /ws/<service>/<rest>  ->  <service url>/<rest>

const logger = new Logger('WsProxy');
const proxy = httpProxy.createProxyServer({ ws: true, changeOrigin: true, xfwd: true });

proxy.on('error', (err, _req, resOrSocket) => {
  logger.warn(`WebSocket forward failed: ${err.message}`);
  if (resOrSocket && 'writeHead' in resOrSocket) {
    const res = resOrSocket as ServerResponse;
    if (!res.headersSent) res.writeHead(502, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ statusCode: 502, message: 'service is unavailable' }));
  } else {
    (resOrSocket as Duplex | undefined)?.destroy();
  }
});

// Finds the service and rewrites req.url. Returns the target URL, or null.
function route(req: IncomingMessage): string | null {
  const match = /^\/ws\/([^/?]+)(.*)$/.exec(req.url ?? '');
  if (!match) return null;
  const service = findService(match[1]);
  if (!service) return null;
  req.url = match[2] || '/';
  return serviceUrl(service);
}

// Same JWT check as HTTP requests (auth/gateway-auth.ts). The browser sends the token as
//   io(url, { path: '/ws/<service>/socket.io', query: { token } })
// The service then reads socket.handshake.headers['x-user-id'] and ['x-api-key'].
function applyAuth(req: IncomingMessage): AuthResult {
  const auth = authenticate(req);
  if (!auth.ok) return auth;
  for (const name of INTERNAL_HEADERS) delete req.headers[name];
  Object.assign(req.headers, internalHeaders(auth.user));
  req.url = stripTokenFromUrl(req.url ?? '/');
  return auth;
}

// Socket.IO starts with normal HTTP requests (long polling) before upgrading.
export function wsHttpMiddleware(req: IncomingMessage, res: ServerResponse, next: () => void) {
  if (!req.url?.startsWith('/ws/')) return next();
  const target = route(req);
  if (!target) {
    res.writeHead(404, { 'content-type': 'application/json' });
    return res.end(JSON.stringify({ statusCode: 404, message: 'Unknown service' }));
  }
  const auth = applyAuth(req);
  if (!auth.ok) {
    res.writeHead(auth.status, { 'content-type': 'application/json' });
    return res.end(JSON.stringify({ statusCode: auth.status, message: auth.message }));
  }
  proxy.web(req, res, { target });
}

// The WebSocket upgrade itself.
export function attachWsUpgrade(server: Server) {
  server.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    if (!req.url?.startsWith('/ws/')) return;
    const target = route(req);
    if (!target) return socket.destroy();
    const auth = applyAuth(req);
    if (!auth.ok) {
      socket.end(`HTTP/1.1 ${auth.status} Unauthorized\r\nContent-Type: application/json\r\nConnection: close\r\n\r\n` +
        JSON.stringify({ statusCode: auth.status, message: auth.message }));
      return;
    }
    proxy.ws(req, socket, head, { target });
  });
}
