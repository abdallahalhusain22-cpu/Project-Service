"use client";
import { io, type Socket } from "socket.io-client";
import { GATEWAY_URL } from "./api";
import { getToken } from "./auth";

// Connect to a service's Socket.IO server THROUGH the gateway.
//   connectSocket("notifications", "/notifications")
//   -> io("http://localhost:4000/notifications", { path: "/ws/notifications/socket.io", query: { token } })
// service   = the service name in the gateway (notifications, chat, users, ...)
// namespace = the namespace in your @WebSocketGateway({ namespace }) ("/" if none)
//
// The JWT of the logged-in user is sent automatically. The gateway checks it and your
// service reads the user from socket.handshake.headers['x-user-id'] (see docs/auth.md).
// Never send INTERNAL_API_KEY from the browser.
export function connectSocket(service: string, namespace = "/"): Socket {
  const ns = namespace.startsWith("/") ? namespace : `/${namespace}`;
  const token = getToken();
  return io(`${GATEWAY_URL}${ns === "/" ? "" : ns}`, {
    path: `/ws/${service}/socket.io`,
    query: token ? { token } : {},
  });
}

// Open an SSE stream through the gateway (with the user's token, if logged in).
//   openStream("/orders/123/stream") -> EventSource(http://localhost:4000/api/orders/123/stream?token=...)
export function openStream(path: string): EventSource {
  const url = new URL(`${GATEWAY_URL}/api${path.startsWith("/") ? path : `/${path}`}`);
  const token = getToken();
  if (token) url.searchParams.set("token", token);
  return new EventSource(url);
}
