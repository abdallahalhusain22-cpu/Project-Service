"use client";
import { io, type Socket } from "socket.io-client";
import { GATEWAY_URL } from "./api";

// Connect to a service's Socket.IO server THROUGH the gateway.
//   connectSocket("notifications", "/notifications", { userId: "5" })
//   -> io("http://localhost:4000/notifications", { path: "/ws/notifications/socket.io" })
// service   = the service name in the gateway (notifications, chat, users, ...)
// namespace = the namespace in your @WebSocketGateway({ namespace }) ("/" if none)
export function connectSocket(service: string, namespace = "/", auth?: Record<string, unknown>): Socket {
  const ns = namespace.startsWith("/") ? namespace : `/${namespace}`;
  return io(`${GATEWAY_URL}${ns === "/" ? "" : ns}`, {
    path: `/ws/${service}/socket.io`,
    auth,
  });
}

// Open an SSE stream through the gateway.
//   openStream("/orders/123/stream") -> EventSource(http://localhost:4000/api/orders/123/stream)
export function openStream(path: string): EventSource {
  return new EventSource(`${GATEWAY_URL}/api${path.startsWith("/") ? path : `/${path}`}`);
}
