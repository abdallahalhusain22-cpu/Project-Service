
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { connectSocket } from "@/lib/socket";

type Notification = {
  _id: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
};

type NotificationBellProps = {
  token?: string;
  initialUnreadCount?: number;
};

export default function NotificationBell({
  token,
  initialUnreadCount = 0,
}: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const [connected, setConnected] = useState(false);
  const [unreadCount, setUnreadCount] =
    useState(initialUnreadCount);

  const [notifications, setNotifications] =
    useState<Notification[]>([]);

  useEffect(() => {
    if (!token) return;

    const socket = connectSocket(
      "notifications",
      "/notifications",
      { token }
    );

    socket.on("connected", () => {
      setConnected(true);
    });

    socket.on("disconnect", () => {
      setConnected(false);
    });

    socket.on("connect_error", () => {
      setConnected(false);
    });

    socket.on(
      "newNotification",
      (notification: Notification) => {
        setNotifications((previous) =>
          [
            notification,
            ...previous.filter(
              (item) => item._id !== notification._id
            ),
          ].slice(0, 5)
        );
      }
    );

    socket.on(
      "unreadCount",
      (data: { count: number }) => {
        setUnreadCount(data.count);
      }
    );

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [token]);

  const visibleCount = token ? unreadCount : 0;
  const visibleNotifications = token ? notifications : [];

  return (
    <div
      style={{
        position: "relative",
        marginLeft: "auto",
      }}
    >
      <button
        type="button"
        aria-label={`Notifications: ${visibleCount} unread`}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        style={{
          position: "relative",
          background: "transparent",
          border: "none",
          color: "#ffffff",
          cursor: "pointer",
          padding: "10px 14px",
          fontSize: 23,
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

        {visibleCount > 0 && (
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
            {visibleCount > 99 ? "99+" : visibleCount}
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
                color:
                  token && connected
                    ? "#15803d"
                    : "#64748b",
              }}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background:
                    token && connected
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

          <div
            style={{
              maxHeight: 320,
              overflowY: "auto",
            }}
          >
            {visibleNotifications.length === 0 ? (
              <div
                style={{
                  padding: "30px 20px",
                  textAlign: "center",
                  color: "#64748b",
                }}
              >
                <div style={{ fontSize: 30 }}>
                  🔔
                </div>

                <p>
                  {!token
                    ? "Sign in to receive notifications."
                    : "No new notifications"}
                </p>
              </div>
            ) : (
              visibleNotifications.map((item) => (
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
            href="/notifications"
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
            View All Notifications
          </Link>
        </div>
      )}
    </div>
  );
}
