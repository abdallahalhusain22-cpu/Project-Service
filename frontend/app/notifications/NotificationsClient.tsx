
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { getToken, onAuthChange } from "@/lib/auth";
import { connectSocket } from "@/lib/socket";

export type Notification = {
  _id: string;
  title: string;
  message: string;
  type: "payment" | "order" | "system";
  isRead: boolean;
  createdAt: string;
};

const icons = {
  payment: "\uD83D\uDCB3",
  order: "\uD83D\uDCE6",
  system: "\uD83D\uDD14",
};

export default function NotificationsClient({
  initialNotifications,
}: {
  initialNotifications: Notification[];
}) {
  const router = useRouter();

  const [notifications, setNotifications] =
    useState(initialNotifications);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const token = getToken();

    if (!token) {
      setNotifications([]);
      router.replace("/login");
      return;
    }

    let active = true;
    let requestId = 0;

    const controller = new AbortController();

    async function refreshNotifications() {
      const currentRequest = ++requestId;

      try {
        const items = await api<Notification[]>(
          "/notifications/me",
          {
            token,
            cache: "no-store",
            signal: controller.signal,
          }
        );

        if (
          active &&
          getToken() === token &&
          currentRequest === requestId
        ) {
          setNotifications(items);
          setError("");
        }
      } catch {
        if (
          active &&
          currentRequest === requestId
        ) {
          setError("Unable to refresh notifications.");
        }
      }
    }

    const socket = connectSocket(
      "notifications",
      "/notifications"
    );

    socket.on("connected", refreshNotifications);

    socket.on(
      "newNotification",
      refreshNotifications
    );

    socket.on(
      "unreadCount",
      refreshNotifications
    );

    const unsubscribe = onAuthChange(() => {
      if (getToken() !== token) {
        active = false;
        controller.abort();
        socket.disconnect();
        setNotifications([]);
        router.replace("/login");
        router.refresh();
      }
    });

    return () => {
      active = false;
      controller.abort();
      unsubscribe();
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [router]);

  async function markAsRead(id: string) {
    const token = getToken();

    if (!token) {
      router.replace("/login");
      return;
    }

    setBusy(true);
    setError("");

    try {
      await api(
        `/notifications/me/${id}/read`,
        {
          method: "PATCH",
          token,
        }
      );

      if (getToken() !== token) return;

      setNotifications((previous) =>
        previous.map((item) =>
          item._id === id
            ? { ...item, isRead: true }
            : item
        )
      );
    } catch {
      if (getToken() === token) {
        setError(
          "Unable to mark notification as read."
        );
      }
    } finally {
      setBusy(false);
    }
  }

  async function markAllAsRead() {
    const token = getToken();

    if (!token) {
      router.replace("/login");
      return;
    }

    setBusy(true);
    setError("");

    try {
      await api(
        "/notifications/me/read-all",
        {
          method: "PATCH",
          token,
        }
      );

      const items = await api<Notification[]>(
        "/notifications/me",
        {
          token,
          cache: "no-store",
        }
      );

      if (getToken() === token) {
        setNotifications(items);
      }
    } catch {
      if (getToken() === token) {
        setError(
          "Unable to update notifications."
        );
      }
    } finally {
      setBusy(false);
    }
  }

  const unreadCount = notifications.filter(
    (item) => !item.isRead
  ).length;

  const readCount =
    notifications.length - unreadCount;

  const stats = [
    {
      title: "Total Notifications",
      value: notifications.length,
      color: "#191d23",
    },
    {
      title: "Unread",
      value: unreadCount,
      color: "#2563eb",
    },
    {
      title: "Read",
      value: readCount,
      color: "#15803d",
    },
  ];

  return (
    <section
      style={{
        maxWidth: 1000,
        margin: "40px auto",
      }}
    >
      <p style={{ color: "#64748b", fontSize: 13 }}>
        CAMPUS SHOP / NOTIFICATIONS
      </p>

      <h1 style={{ fontSize: 36, marginBottom: 10 }}>
        Notifications
      </h1>

      <p
        style={{
          color: "#64748b",
          marginBottom: 30,
        }}
      >
        Stay updated with your payments,
        orders and account.
      </p>

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(180px, 1fr))",
          gap: 20,
          marginBottom: 30,
        }}
      >
        {stats.map((stat) => (
          <div
            key={stat.title}
            style={{
              background: "#ffffff",
              padding: 24,
              borderRadius: 14,
              border: "1px solid #e2e8f0",
            }}
          >
            <p
              style={{
                color: "#64748b",
                fontSize: 14,
              }}
            >
              {stat.title}
            </p>

            <strong
              style={{
                fontSize: 36,
                color: stat.color,
              }}
            >
              {stat.value}
            </strong>
          </div>
        ))}
      </div>

      {error && (
        <div
          role="alert"
          style={{
            background: "#fef2f2",
            color: "#dc2626",
            padding: 16,
            borderRadius: 10,
            marginBottom: 20,
          }}
        >
          {error}
        </div>
      )}

      <div
        style={{
          background: "#ffffff",
          borderRadius: 16,
          border: "1px solid #e2e8f0",
          padding: 26,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12,
            marginBottom: 24,
          }}
        >
          <h2 style={{ margin: 0 }}>
            Recent Notifications
          </h2>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 10,
            }}
          >
            <span
              style={{
                background: "#eff6ff",
                color: "#2563eb",
                borderRadius: 20,
                padding: "8px 14px",
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              {unreadCount} unread
            </span>

            <button
              type="button"
              disabled={busy || unreadCount === 0}
              onClick={markAllAsRead}
              style={{
                background: "#2563eb",
                color: "#ffffff",
                border: "none",
                borderRadius: 8,
                padding: "10px 16px",
                width: "auto",
                cursor:
                  busy || unreadCount === 0
                    ? "not-allowed"
                    : "pointer",
                opacity:
                  busy || unreadCount === 0
                    ? 0.5
                    : 1,
              }}
            >
              Mark All as Read
            </button>
          </div>
        </div>

        {notifications.length === 0 && (
          <div
            style={{
              padding: 40,
              textAlign: "center",
              color: "#64748b",
            }}
          >
            <div style={{ fontSize: 36 }}>
              {"\uD83D\uDD14"}
            </div>

            <h3>No notifications yet</h3>

            <p>
              Your notifications will appear here.
            </p>
          </div>
        )}

        {notifications.map((item) => (
          <article
            key={item._id}
            style={{
              display: "flex",
              alignItems: "flex-start",
              flexWrap: "wrap",
              gap: 18,
              padding: 22,
              marginBottom: 14,
              borderRadius: 12,
              background: item.isRead
                ? "#ffffff"
                : "#eff6ff",
              border: item.isRead
                ? "1px solid #e2e8f0"
                : "1px solid #bfdbfe",
            }}
          >
            <div
              style={{
                fontSize: 26,
                background: "#ffffff",
                borderRadius: 12,
                padding: 12,
                flexShrink: 0,
              }}
            >
              {icons[item.type]}
            </div>

            <div style={{ flex: 1, minWidth: 180 }}>
              <h3
                style={{
                  margin: "0 0 8px",
                  fontSize: 17,
                }}
              >
                {item.title}
              </h3>

              <p
                style={{
                  color: "#475569",
                  margin: "0 0 12px",
                  lineHeight: 1.6,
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
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-end",
                gap: 12,
              }}
            >
              <span
                style={{
                  color: item.isRead
                    ? "#64748b"
                    : "#2563eb",
                  fontSize: 12,
                  fontWeight: 600,
                }}
              >
                {item.isRead ? "Read" : "New"}
              </span>

              {!item.isRead && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    markAsRead(item._id)
                  }
                  style={{
                    background: "#ffffff",
                    color: "#2563eb",
                    border: "1px solid #bfdbfe",
                    borderRadius: 8,
                    padding: "8px 12px",
                    width: "auto",
                    cursor: busy
                      ? "not-allowed"
                      : "pointer",
                    fontSize: 12,
                  }}
                >
                  Mark as Read
                </button>
              )}
            </div>
          </article>
        ))}
      </div>

      <div style={{ marginTop: 24 }}>
        <Link
          href="/payments/history"
          style={{
            color: "#2563eb",
            textDecoration: "none",
          }}
        >
          View Payment History &rarr;
        </Link>
      </div>

      <p
        style={{
          marginTop: 40,
          color: "#94a3b8",
          fontSize: 12,
        }}
      >
        Rendering Strategy:
        Server-Side Rendering (SSR)
        + Real-Time WebSocket Updates
      </p>
    </section>
  );
}
