
import type { Metadata } from "next";
import Link from "next/link";

export const revalidate = 60;
export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Payment History | Campus Shop",
  description: "View your Campus Shop payment history.",
};

type Payment = {
  id: string;
  orderId: string;
  amount: number;
  method: "card" | "cash" | "wallet";
  status: "completed" | "pending" | "failed";
  createdAt: string;
};

const previewPayments: Payment[] = [
  {
    id: "PAY-001",
    orderId: "ORD-1001",
    amount: 1200,
    method: "card",
    status: "completed",
    createdAt: "2026-12-15T06:05:00Z",
  },
  {
    id: "PAY-002",
    orderId: "ORD-1002",
    amount: 850,
    method: "wallet",
    status: "completed",
    createdAt: "2026-12-14T10:01:00Z",
  },
  {
    id: "PAY-003",
    orderId: "ORD-1003",
    amount: 500,
    method: "cash",
    status: "pending",
    createdAt: "2026-12-14T09:30:00Z",
  },
  {
    id: "PAY-004",
    orderId: "ORD-1004",
    amount: 350,
    method: "card",
    status: "failed",
    createdAt: "2026-12-13T08:20:00Z",
  },
];

const statusStyles = {
  completed: {
    background: "#dcfce7",
    color: "#15803d",
  },
  pending: {
    background: "#fef3c7",
    color: "#92400e",
  },
  failed: {
    background: "#fee2e2",
    color: "#b91c1c",
  },
};

const methodLabels = {
  card: "Credit / Debit Card",
  cash: "Cash on Delivery",
  wallet: "Digital Wallet",
};

export default function PaymentHistoryPage() {
  const payments = previewPayments;

  const completed = payments.filter(
    (item) => item.status === "completed"
  );

  const totalPaid = completed.reduce(
    (total, item) => total + item.amount,
    0
  );

  const pendingCount = payments.filter(
    (item) => item.status === "pending"
  ).length;

  const stats = [
    {
      title: "Total Paid",
      value: `${totalPaid.toLocaleString()} EGP`,
      color: "#15803d",
    },
    {
      title: "Transactions",
      value: payments.length,
      color: "#191d23",
    },
    {
      title: "Successful",
      value: completed.length,
      color: "#2563eb",
    },
    {
      title: "Pending",
      value: pendingCount,
      color: "#d97706",
    },
  ];

  return (
    <section style={{ maxWidth: 1100, margin: "40px auto" }}>
      <p style={{ color: "#64748b", fontSize: 13 }}>
        CAMPUS SHOP / PAYMENTS
      </p>

      <h1 style={{ fontSize: 36, marginBottom: 10 }}>
        Payment History
      </h1>

      <p style={{ color: "#64748b", marginBottom: 30 }}>
        Track your transactions and payment status.
      </p>

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(190px, 1fr))",
          gap: 18,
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
                fontSize: 28,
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
          border: "1px solid #e2e8f0",
          borderRadius: 16,
          padding: 26,
        }}
      >
        <h2 style={{ marginTop: 0 }}>
          Recent Transactions
        </h2>

        <div style={{ overflowX: "auto" }}>
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              textAlign: "left",
              minWidth: 750,
            }}
          >
            <thead>
              <tr
                style={{
                  background: "#f8fafc",
                  color: "#64748b",
                  fontSize: 13,
                }}
              >
                {[
                  "Transaction",
                  "Order",
                  "Amount",
                  "Method",
                  "Status",
                  "Date",
                ].map((heading) => (
                  <th
                    key={heading}
                    style={{ padding: 16 }}
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {payments.map((payment) => (
                <tr
                  key={payment.id}
                  style={{
                    borderBottom: "1px solid #e2e8f0",
                    fontSize: 14,
                  }}
                >
                  <td style={{ padding: 16 }}>
                    <strong>{payment.id}</strong>
                  </td>

                  <td style={{ padding: 16 }}>
                    {payment.orderId}
                  </td>

                  <td style={{ padding: 16 }}>
                    <strong>
                      {payment.amount.toFixed(2)} EGP
                    </strong>
                  </td>

                  <td style={{ padding: 16 }}>
                    {methodLabels[payment.method]}
                  </td>

                  <td style={{ padding: 16 }}>
                    <span
                      style={{
                        ...statusStyles[payment.status],
                        padding: "7px 12px",
                        borderRadius: 20,
                        fontSize: 12,
                        fontWeight: 600,
                        textTransform: "capitalize",
                      }}
                    >
                      {payment.status}
                    </span>
                  </td>

                  <td
                    style={{
                      padding: 16,
                      color: "#64748b",
                    }}
                  >
                    {new Date(
                      payment.createdAt
                    ).toLocaleDateString("en-GB", {
                      timeZone: "Africa/Cairo",
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div
        style={{
          background: "#fffbeb",
          border: "1px solid #fde68a",
          borderRadius: 12,
          padding: 20,
          color: "#92400e",
          marginTop: 24,
          fontSize: 14,
        }}
      >
        Preview mode: This page contains demonstration
        transactions only. Personal payment records
        will be loaded securely after authentication
        and will not be stored in a shared cache.
      </div>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 15,
          marginTop: 30,
        }}
      >
        <Link
          href="/checkout"
          style={{
            background: "#191d23",
            color: "#ffffff",
            padding: "14px 24px",
            borderRadius: 8,
            textDecoration: "none",
          }}
        >
          Go to Checkout
        </Link>

        <Link
          href="/notifications"
          style={{
            background: "#ffffff",
            color: "#191d23",
            border: "1px solid #cbd5e1",
            padding: "14px 24px",
            borderRadius: 8,
            textDecoration: "none",
          }}
        >
          View Notifications
        </Link>
      </div>

      <p
        style={{
          marginTop: 40,
          color: "#94a3b8",
          fontSize: 12,
        }}
      >
        Rendering Strategy: Incremental Static
        Regeneration (ISR) — 60 seconds
      </p>

      <p style={{ color: "#94a3b8", fontSize: 12 }}>
        Page generated at: {new Date().toISOString()}
      </p>
    </section>
  );
}
