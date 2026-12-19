
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { getToken, onAuthChange } from "@/lib/auth";

type Payment = {
  _id: string;
  transactionId: string;
  orderId: string;
  amount: number;
  currency: string;
  method: "card" | "cash" | "wallet";
  status: "completed" | "pending" | "failed" | "refunded";
  createdAt: string;
};

type PaymentsResponse = {
  success: boolean;
  data: Payment[];
  timestamp: string;
};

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
  refunded: {
    background: "#e0e7ff",
    color: "#4338ca",
  },
};

const methodLabels = {
  card: "Credit / Debit Card",
  cash: "Cash on Delivery",
  wallet: "Digital Wallet",
};

export default function PaymentHistoryClient() {
  const [token, setToken] = useState<string>();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const update = () => {
      setToken(getToken());
      setReady(true);
    };

    update();

    return onAuthChange(update);
  }, []);

  if (!ready) {
    return <p>Loading account...</p>;
  }

  if (!token) {
    return (
      <div
        style={{
          background: "#ffffff",
          border: "1px solid #e2e8f0",
          borderRadius: 14,
          padding: 40,
          textAlign: "center",
        }}
      >
        <h2>Sign in required</h2>

        <p style={{ color: "#64748b" }}>
          Sign in to view your payment history.
        </p>

        <Link
          href="/login"
          style={{ color: "#2563eb" }}
        >
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <PaymentRecords
      key={token}
      token={token}
    />
  );
}

function PaymentRecords({
  token,
}: {
  token: string;
}) {
  const [payments, setPayments] =
    useState<Payment[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;

    const controller = new AbortController();

    async function loadPayments() {
      setLoading(true);
      setError("");

      try {
        const result = await api<PaymentsResponse>(
          "/payments/me",
          {
            token,
            cache: "no-store",
            signal: controller.signal,
          }
        );

        if (
          !active ||
          getToken() !== token
        ) return;

        if (
          !result.success ||
          !Array.isArray(result.data)
        ) {
          throw new Error("Invalid payment response");
        }

        setPayments(result.data);
      } catch (err) {
        if (
          !active ||
          getToken() !== token
        ) return;

        setPayments([]);

        if (
          err instanceof ApiError &&
          err.status === 401
        ) {
          setError(
            "Your session has expired. Please sign in again."
          );
        } else {
          setError(
            "Unable to load payment history."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadPayments();

    return () => {
      active = false;
      controller.abort();
    };
  }, [token, refreshKey]);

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
      value: `${totalPaid.toLocaleString("en-GB")} EGP`,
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

  if (loading) {
    return <p>Loading your payment history...</p>;
  }

  if (error) {
    return (
      <div
        role="alert"
        style={{
          background: "#fef2f2",
          color: "#b91c1c",
          padding: 24,
          borderRadius: 12,
        }}
      >
        <p>{error}</p>

        <button
          type="button"
          onClick={() =>
            setRefreshKey((previous) => previous + 1)
          }
          style={{ width: "auto" }}
        >
          Try Again
        </button>

        <Link
          href="/login"
          style={{
            marginLeft: 15,
            color: "#2563eb",
          }}
        >
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <>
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
            Recent Transactions
          </h2>

          <button
            type="button"
            onClick={() =>
              setRefreshKey(
                (previous) => previous + 1
              )
            }
            style={{
              background: "#2563eb",
              color: "#ffffff",
              border: "none",
              borderRadius: 8,
              padding: "10px 16px",
              cursor: "pointer",
              width: "auto",
            }}
          >
            Refresh
          </button>
        </div>

        {payments.length === 0 ? (
          <div
            style={{
              padding: "45px 20px",
              textAlign: "center",
              color: "#64748b",
            }}
          >
            <div style={{ fontSize: 40 }}>
              {"\uD83D\uDCB3"}
            </div>

            <h3>No transactions yet</h3>

            <p>
              Your payment records will appear here.
            </p>
          </div>
        ) : (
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
                    key={payment._id}
                    style={{
                      borderBottom: "1px solid #e2e8f0",
                      fontSize: 14,
                    }}
                  >
                    <td style={{ padding: 16 }}>
                      <strong
                        title={payment.transactionId}
                      >
                        {payment.transactionId
                          ? payment.transactionId.slice(0, 8)
                          : payment._id.slice(0, 8)}
                      </strong>
                    </td>

                    <td style={{ padding: 16 }}>
                      {payment.orderId}
                    </td>

                    <td style={{ padding: 16 }}>
                      <strong>
                        {payment.amount.toFixed(2)}{" "}
                        {payment.currency}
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
        )}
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
    </>
  );
}
