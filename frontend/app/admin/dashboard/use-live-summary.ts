"use client";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { getToken, onAuthChange } from "@/lib/auth";
import { openStream } from "@/lib/socket";

// What analytics-service sends (GET /analytics/summary, and every message of /analytics/stream).
export type Summary = {
  revenue: number;
  ordersPaid: number;
  unitsSold: number;
  salesByDay: { date: string; revenue: number; orders: number }[];
  bestSellers: { id: string; name: string; price: number; unitsSold: number }[];
  reviews: { count: number; average: number } | null;
  products: { count: number; lowStock: { id: string; name: string; stock: number }[] } | null;
  recent: { id: string; type: string; text: string; at?: string }[];
  generatedAt: string;
};

export type Status = "connecting" | "live" | "offline" | "login" | "forbidden";

const RETRY_MS = 5000;

// The live dashboard numbers.
//   1. One normal request. An EventSource cannot tell us WHY it was refused, but this can:
//      401 = not logged in, 403 = not an admin.
//   2. Then one SSE stream. The server pushes a new summary after every order and review.
// If the connection drops, the last numbers stay on the screen while we connect again.
export function useLiveSummary(): { summary: Summary | null; status: Status } {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [status, setStatus] = useState<Status>("connecting");

  useEffect(() => {
    let attempt = 0; // a newer connect() makes the answers of an older one ignored
    let stream: EventSource | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    function close() {
      attempt++;
      stream?.close();
      clearTimeout(timer);
    }

    async function connect() {
      close();
      const mine = attempt;
      try {
        const first = await api<Summary>("/analytics/summary", { token: getToken(), cache: "no-store" });
        if (mine !== attempt) return;
        setSummary(first);
      } catch (err) {
        if (mine !== attempt) return;
        const code = err instanceof ApiError ? err.status : 0;
        if (code === 401 || code === 403) {
          setSummary(null);
          setStatus(code === 401 ? "login" : "forbidden");
        } else {
          setStatus("offline");
          timer = setTimeout(connect, RETRY_MS);
        }
        return;
      }

      const source = openStream("/analytics/stream");
      stream = source;
      source.onmessage = (event) => {
        setSummary(JSON.parse(event.data) as Summary);
        setStatus("live");
      };
      source.onerror = () => {
        setStatus("offline");
        // CONNECTING: the browser is already trying again. CLOSED: it gave up, so we start over.
        if (source.readyState === EventSource.CLOSED) timer = setTimeout(connect, RETRY_MS);
      };
    }

    void connect();
    const stopAuthListener = onAuthChange(() => void connect());
    return () => {
      stopAuthListener();
      close();
    };
  }, []);

  return { summary, status };
}
