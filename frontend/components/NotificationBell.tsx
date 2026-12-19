
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { connectSocket } from "@/lib/socket";
import { getToken, onAuthChange } from "@/lib/auth";
import { api } from "@/lib/api";

type Notification = {
  _id: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
};

export default function NotificationBell() {
  const [token, setToken] = useState<string>();

  useEffect(() => {
    const update = () => setToken(getToken());

    update();

    return onAuthChange(update);
  }, []);

  return (
    <BellContent
      key={token ?? "guest"}
      token={token}
    />
  );
}

function BellContent({
  token,
}: {
  token?: string;
}) {
  const [open, setOpen] = useState(false);
  const [connected, setConnected] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] =
    useState<Notification[]>([]);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!token) return;

    let active = true;
    let revision = 0;
    let requestId = 0;

    const controller = new AbortController();

    async function loadNotifications() {
      const currentRevision = revision;
      const currentRequest = ++requestId;

      try {
        const [items, unread] = await Promise.all([
          api<Notification[]>("/notifications/me", {
            token,
            cache: "no-store",
            signal: controller.signal,
          }),

          api<{ count: number }>(
            "/notifications/me/unread-count",
            {
              token,
              cache: "no-store",
              signal: controller.signal,
            }
          ),
        ]);

        if (
          !active ||
          currentRequest !== requestId ||
          currentRevision !== revision
        ) return;

        setNotifications(items.slice(0, 5));
        setUnreadCount(unread.count);
        setError(false);
      } catch {
        if (active && currentRequest === requestId) {
          setError(true);
        }
      }
    }

    const socket = connectSocket(
      "notifications",
      "/notifications"
    );

    socket.on("connected", () => {
      if (!active) return;

      setConnected(true);
      void loadNotifications();
    });

    socket.on("disconnect", () => {
      if (active) setConnected(false);
    });

    socket.on("connect_error", () => {
      if (active) setConnected(false);
    });

    socket.on(
      "newNotification",
      (notification: Notification) => {
        if (!active) return;

        revision++;

        setNotifications((previous) =>
          [
            notification,
            ...previous.filter(
              (item) => item._id !== notification._id
            ),
          ].slice(0, 5)
        );

        void loadNotifications();
      }
    );

    socket.on(
      "unreadCount",
      (data: { count: number }) => {
        if (!active) return;

        revision++;
        setUnreadCount(data.count);

        void loadNotifications();
      }
    );

    void loadNotifications();

    return () => {
      active = false;
      controller.abort();
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [token]);

  return (
    <div style={{ position: "relative" }}>
      <button
        type="button"
        aria-label={`Notifications: ${unreadCount} unread`}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        style={{
          position: "relative",
          background: "transparent",
          border: "none",
          color: "#ffffff",
          cursor: "pointer",
          padding: "10px 14px",
        }}
      >
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
          <path d="M10 21h4" />
        </svg>

        {token && unreadCount > 0 && (
          <span
            style={{
              position: "absolute",
              top: 0,
              right: 2,
              background: "#dc2626",
              color: "#ffffff",
              borderRadius: 20,
              minWidth: 19,
              height: 19,
              padding: "0 4px",
              fontSize: 11,
              fontWeight: 700,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          style={{
            position: "absolute",
            top: "calc(100% + 10px)",
            right: 0,
            width: "min(350px, 85vw)",
            background: "#ffffff",
            color: "#191d23",
            borderRadius: 14,
            border: "1px solid #e2e8f0",
            boxShadow: "0 12px 35px rgba(0,0,0,0.15)",
            zIndex: 1000,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              padding: 18,
              borderBottom: "1px solid #e2e8f0",
            }}
          >
            <h3 style={{ margin: "0 0 10px" }}>
              Notifications
            </h3>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 7,
                fontSize: 12,
                color: connected ? "#15803d" : "#64748b",
              }}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background: connected
                    ? "#16a34a"
                    : "#94a3b8",
                }}
              />

              {!token
                ? "Authentication required"
                : connected
                  ? "Live connection active"
                  : "Disconnected"}
            </div>
          </div>

          {error && (
            <p
              style={{
                padding: 12,
                color: "#dc2626",
                fontSize: 13,
              }}
            >
              Unable to refresh notifications.
            </p>
          )}

          <div
            style={{
              maxHeight: 320,
              overflowY: "auto",
            }}
          >
            {notifications.length === 0 ? (
              <div
                style={{
                  padding: "30px 20px",
                  textAlign: "center",
                  color: "#64748b",
                }}
              >
                <div style={{ fontSize: 30 }}>
                  {"\uD83D\uDD14"}
                </div>

                <p>
                  {!token
                    ? "Sign in to receive notifications."
                    : error
                      ? "Notifications unavailable"
                      : "No notifications"}
                </p>
              </div>
            ) : (
              notifications.map((item) => (
                <article
                  key={item._id}
                  style={{
                    padding: 16,
                    borderBottom: "1px solid #e2e8f0",
                    background: item.isRead
                      ? "#ffffff"
                      : "#eff6ff",
                  }}
                >
                  <strong style={{ fontSize: 14 }}>
                    {item.title}
                  </strong>

                  <p
                    style={{
                      fontSize: 13,
                      color: "#475569",
                      lineHeight: 1.5,
                    }}
                  >
                    {item.message}
                  </p>

                  <small style={{ color: "#94a3b8" }}>
                    {new Date(
                      item.createdAt
                    ).toLocaleString("en-GB", {
                      timeZone: "Africa/Cairo",
                    })}
                  </small>
                </article>
              ))
            )}
          </div>

          <Link
            href={token ? "/notifications" : "/login"}
            onClick={() => setOpen(false)}
            style={{
              display: "block",
              padding: 16,
              textAlign: "center",
              color: "#2563eb",
              fontSize: 14,
              fontWeight: 600,
              textDecoration: "none",
              borderTop: "1px solid #e2e8f0",
            }}
          >
            {token
              ? "View All Notifications"
              : "Sign In"}
          </Link>
        </div>
      )}
    </div>
  );
}
