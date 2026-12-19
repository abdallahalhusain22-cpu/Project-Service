
import type { Metadata } from "next";
import Link from "next/link";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Notifications | Campus Shop",
  description: "View your Campus Shop notifications.",
};

type Notification = {
  id: string;
  title: string;
  message: string;
  type: "payment" | "order" | "system";
  isRead: boolean;
  createdAt: string;
};

const previewNotifications: Notification[] = [
  {
    id: "1",
    title: "Payment Successful",
    message: "Your payment of 1200 EGP has been completed.",
    type: "payment",
    isRead: false,
    createdAt: "2026-12-15T06:05:06Z",
  },
  {
    id: "2",
    title: "Order Confirmed",
    message: "Your order has been successfully placed.",
    type: "order",
    isRead: false,
    createdAt: "2026-12-15T05:30:00Z",
  },
  {
    id: "3",
    title: "Welcome to Campus Shop",
    message: "Thank you for joining Campus Shop.",
    type: "system",
    isRead: true,
    createdAt: "2026-12-14T09:00:00Z",
  },
];

const icons = {
  payment: "💳",
  order: "📦",
  system: "🔔",
};

export default function NotificationsPage() {
  const notifications = previewNotifications;

  const unreadCount = notifications.filter(
    (item) => !item.isRead
  ).length;

  const readCount = notifications.length - unreadCount;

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
    <section style={{ maxWidth: 1000, margin: "40px auto" }}>
      <p style={{ color: "#64748b", fontSize: 13 }}>
        CAMPUS SHOP / NOTIFICATIONS
      </p>

      <h1 style={{ fontSize: 36, marginBottom: 10 }}>
        Notifications
      </h1>

      <p style={{ color: "#64748b", marginBottom: 30 }}>
        Stay updated with your payments, orders and account.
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
            <p style={{ color: "#64748b", fontSize: 14 }}>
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
        </div>

        {notifications.map((item) => (
          <article
            key={item.id}
            style={{
              display: "flex",
              alignItems: "flex-start",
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

            <div style={{ flex: 1, minWidth: 0 }}>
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
                {new Date(item.createdAt).toLocaleString(
                  "en-GB",
                  { timeZone: "Africa/Cairo" }
                )}
              </small>
            </div>

            <span
              style={{
                color: item.isRead
                  ? "#64748b"
                  : "#2563eb",
                fontSize: 12,
                fontWeight: 600,
                flexShrink: 0,
              }}
            >
              {item.isRead ? "Read" : "New"}
            </span>
          </article>
        ))}
      </div>

      <div
        style={{
          background: "#fffbeb",
          border: "1px solid #fde68a",
          color: "#92400e",
          borderRadius: 10,
          padding: 18,
          marginTop: 24,
          fontSize: 14,
        }}
      >
        Preview mode: These are demonstration
        notifications. Live account notifications and
        read actions will be available after secure
        authentication integration.
      </div>

      <div style={{ marginTop: 24 }}>
        <Link
          href="/payments/history"
          style={{
            color: "#2563eb",
            textDecoration: "none",
          }}
        >
          View Payment History →
        </Link>
      </div>

      <p
        style={{
          marginTop: 40,
          color: "#94a3b8",
          fontSize: 12,
        }}
      >
        Rendering Strategy: Server-Side Rendering (SSR)
      </p>
    </section>
  );
}
