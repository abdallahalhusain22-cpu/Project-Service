"use client";
import { useSyncExternalStore } from "react";
import type { Socket } from "socket.io-client";
import { onAuthChange } from "./auth";
import { connectSocket } from "./socket";

// Who is online now (users-service, WebSocket through the gateway).
//
//   const online = useOnline();   // null until the first update, then { count, users }
//
// Every component that calls useOnline() shares ONE socket. It opens with the first
// component and closes when the last one is gone. Login/logout reconnects with the new token.
export type OnlineUser = { id: string; name: string; since: string };
export type OnlineSnapshot = { count: number; users: OnlineUser[] };

let snapshot: OnlineSnapshot | null = null;
let socket: Socket | null = null;
let stopAuthListener: (() => void) | null = null;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

function connect() {
  socket = connectSocket("users", "/online");
  socket.on("online", (data: OnlineSnapshot) => {
    snapshot = data;
    notify();
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!socket) {
    connect();
    stopAuthListener = onAuthChange(() => {
      socket?.disconnect();
      connect();
    });
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      stopAuthListener?.();
      socket?.disconnect();
      socket = null;
      snapshot = null;
    }
  };
}

export function useOnline(): OnlineSnapshot | null {
  return useSyncExternalStore(subscribe, () => snapshot, () => null);
}
