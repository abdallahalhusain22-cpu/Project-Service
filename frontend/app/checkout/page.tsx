"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { getStoredUser, getToken } from "@/lib/auth";

type PaymentMethod = "card" | "cash" | "wallet";

type OrderItem = {
  productId: string;
  name: string;
  price: number;
  quantity: number;
};

type Order = {
  _id: string;
  userId: string;
  items: OrderItem[];
  totalPrice: number;
  status: string;
  isPaid: boolean;
};

type PaymentRecord = {
  _id: string;
  orderId: string;
  amount: number;
  currency: string;
  method: string;
  status: string;
  transactionId: string;
};

const methods = [
  {
    id: "card" as const,
    icon: "💳",
    title: "Credit / Debit Card",
    description: "Simulated card payment",
  },
  {
    id: "cash" as const,
    icon: "💵",
    title: "Cash on Delivery",
    description: "Pay when your order arrives",
  },
  {
    id: "wallet" as const,
    icon: "📱",
    title: "Digital Wallet",
    description: "Simulated wallet payment",
  },
];

function CheckoutContent() {
  const searchParams = useSearchParams();
  const orderIdFromQuery = searchParams.get("orderId");

  const [method, setMethod] = useState<PaymentMethod>("card");
  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState("");
  const [createdPayment, setCreatedPayment] = useState<PaymentRecord | null>(null);

  useEffect(() => {
    async function loadOrderData() {
      const token = getToken();
      const user = getStoredUser();

      if (!token || !user) {
        setNeedsLogin(true);
        setLoading(false);
        return;
      }

      setNeedsLogin(false);
      setLoading(true);
      setError("");

      try {
        if (orderIdFromQuery) {
          const order = await api<Order>(
            `/orders/${encodeURIComponent(orderIdFromQuery)}`,
            { token, cache: "no-store" },
          );
          setSelectedOrder(order);
          setOrders([order]);
        } else {
          const allOrders = await api<Order[]>("/orders", {
            token,
            cache: "no-store",
          });
          const unpaid = allOrders.filter((o) => !o.isPaid);
          setOrders(unpaid);
          setSelectedOrder(unpaid[0] ?? null);
        }
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err.message
            : "Could not load your order details.",
        );
      } finally {
        setLoading(false);
      }
    }

    void loadOrderData();
  }, [orderIdFromQuery]);

  async function handlePay() {
    const token = getToken();
    if (!token) {
      setNeedsLogin(true);
      return;
    }
    if (!selectedOrder) return;

    setPaying(true);
    setError("");

    try {
      const raw = await api<{ data?: PaymentRecord } & PaymentRecord>(
        "/payments",
        {
          method: "POST",
          token,
          body: JSON.stringify({
            orderId: selectedOrder._id,
            method,
          }),
        },
      );
      setCreatedPayment(raw.data ?? raw);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not initiate payment.",
      );
    } finally {
      setPaying(false);
    }
  }

  if (loading) {
    return (
      <section style={{ maxWidth: 1000, margin: "40px auto" }}>
        <h1>Checkout</h1>
        <p>Loading your order...</p>
      </section>
    );
  }

  if (needsLogin) {
    return (
      <section style={{ maxWidth: 1000, margin: "40px auto" }}>
        <h1>Checkout</h1>
        <p>
          Please <Link href="/login">log in</Link> to complete checkout.
        </p>
      </section>
    );
  }

  return (
    <section style={{ maxWidth: 1000, margin: "40px auto" }}>
      <p style={{ color: "#64748b", fontSize: 13 }}>
        CAMPUS SHOP / CHECKOUT
      </p>

      <h1 style={{ fontSize: 36, marginBottom: 10 }}>Checkout</h1>

      <p style={{ color: "#64748b", marginBottom: 30 }}>
        Review your order and choose your payment method.
      </p>

      {error && (
        <p className="error" style={{ marginBottom: 20 }}>
          {error}
        </p>
      )}

      {!selectedOrder ? (
        <div
          style={{
            background: "#ffffff",
            padding: 28,
            borderRadius: 16,
            border: "1px solid #e2e8f0",
          }}
        >
          <p>You have no unpaid orders to check out.</p>
          <p>
            <Link href="/cart">Go to Cart</Link> ·{" "}
            <Link href="/products">Browse Products</Link> ·{" "}
            <Link href="/orders">My Orders</Link>
          </p>
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
            gap: 24,
            alignItems: "start",
          }}
        >
          <div
            style={{
              background: "#ffffff",
              padding: 28,
              borderRadius: 16,
              border: "1px solid #e2e8f0",
            }}
          >
            <h2 style={{ marginTop: 0 }}>Payment Method</h2>

            {orders.length > 1 && (
              <div style={{ marginBottom: 20 }}>
                <label style={{ display: "block", marginBottom: 6, fontSize: 14 }}>
                  Select unpaid order:
                </label>
                <select
                  value={selectedOrder._id}
                  onChange={(e) => {
                    const next = orders.find((o) => o._id === e.target.value) ?? null;
                    setSelectedOrder(next);
                    setCreatedPayment(null);
                  }}
                >
                  {orders.map((o) => (
                    <option key={o._id} value={o._id}>
                      Order #{o._id.slice(-6)} — {o.totalPrice.toLocaleString()} EGP
                    </option>
                  ))}
                </select>
              </div>
            )}

            {methods.map((item) => (
              <label
                key={item.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 15,
                  padding: 18,
                  marginBottom: 15,
                  borderRadius: 12,
                  border:
                    method === item.id
                      ? "2px solid #2563eb"
                      : "1px solid #e2e8f0",
                  background: method === item.id ? "#eff6ff" : "#ffffff",
                  cursor: "pointer",
                }}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={method === item.id}
                  onChange={() => {
                    setMethod(item.id);
                    setCreatedPayment(null);
                  }}
                />

                <span style={{ fontSize: 28 }}>{item.icon}</span>

                <div>
                  <strong>{item.title}</strong>
                  <p
                    style={{
                      color: "#64748b",
                      fontSize: 13,
                      margin: "6px 0 0",
                    }}
                  >
                    {item.description}
                  </p>
                </div>
              </label>
            ))}

            <Link
              href="/payment-methods"
              style={{ color: "#2563eb", fontSize: 14 }}
            >
              Learn more about payment methods
            </Link>
          </div>

          <div
            style={{
              background: "#ffffff",
              padding: 28,
              borderRadius: 16,
              border: "1px solid #e2e8f0",
            }}
          >
            <h2 style={{ marginTop: 0 }}>Order Summary</h2>

            <p style={{ color: "#64748b", fontSize: 13 }}>
              Order #{selectedOrder._id.slice(-6)} ({selectedOrder.status})
            </p>

            {selectedOrder.items.map((item, index) => (
              <div
                key={`${item.productId}-${index}`}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  margin: "12px 0",
                }}
              >
                <span>
                  {item.name} × {item.quantity}
                </span>
                <strong>
                  {(item.price * item.quantity).toFixed(2)} EGP
                </strong>
              </div>
            ))}

            <hr style={{ border: "1px solid #e2e8f0", margin: "20px 0" }} />

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: 22,
                margin: "20px 0",
              }}
            >
              <strong>Total</strong>
              <strong>{selectedOrder.totalPrice.toFixed(2)} EGP</strong>
            </div>

            {selectedOrder.isPaid ? (
              <p style={{ color: "#15803d", fontWeight: 600 }}>
                This order is already paid.
              </p>
            ) : (
              <button
                type="button"
                onClick={handlePay}
                disabled={paying}
                style={{
                  width: "100%",
                  background: "#191d23",
                  color: "#ffffff",
                  border: "none",
                  borderRadius: 10,
                  padding: 16,
                  fontSize: 16,
                  fontWeight: 600,
                  cursor: paying ? "wait" : "pointer",
                }}
              >
                {paying ? "Processing..." : "Pay Now"}
              </button>
            )}

            {createdPayment && (
              <div
                role="status"
                style={{
                  marginTop: 20,
                  padding: 16,
                  background: "#eff6ff",
                  border: "1px solid #bfdbfe",
                  borderRadius: 10,
                  color: "#1e40af",
                }}
              >
                <strong>Payment created ({createdPayment.status})</strong>
                <p>Method: {createdPayment.method}</p>
                <p>
                  Amount: {createdPayment.amount.toFixed(2)}{" "}
                  {createdPayment.currency}
                </p>
                <p style={{ wordBreak: "break-all", fontSize: 13 }}>
                  Transaction ID: <code>{createdPayment.transactionId}</code>
                </p>
                <small>
                  Waiting for payment gateway webhook confirmation. Once confirmed,
                  your order will be marked paid and you will receive a live
                  notification.
                </small>
              </div>
            )}

            <p
              style={{
                color: "#94a3b8",
                fontSize: 12,
                textAlign: "center",
                marginTop: 20,
              }}
            >
              Educational project. No real money is charged.
            </p>
          </div>
        </div>
      )}

      <div style={{ marginTop: 30, display: "flex", gap: 16 }}>
        <Link href="/payments/history" style={{ color: "#2563eb" }}>
          View Payment History
        </Link>
        <Link href="/orders" style={{ color: "#2563eb" }}>
          View My Orders
        </Link>
      </div>

      <p
        style={{
          marginTop: 40,
          color: "#94a3b8",
          fontSize: 12,
        }}
      >
        Rendering Strategy: Client-Side Rendering (CSR)
      </p>
    </section>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<main><h1>Checkout</h1><p>Loading...</p></main>}>
      <CheckoutContent />
    </Suspense>
  );
}
