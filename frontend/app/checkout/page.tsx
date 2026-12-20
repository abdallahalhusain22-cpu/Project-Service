
"use client";

import { useState } from "react";
import Link from "next/link";

type PaymentMethod = "card" | "cash" | "wallet";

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

export default function CheckoutPage() {
  const [method, setMethod] =
    useState<PaymentMethod>("card");

  const [confirmed, setConfirmed] = useState(false);

  const subtotal = 1200;
  const shipping = 50;
  const total = subtotal + shipping;

  return (
    <section style={{ maxWidth: 1000, margin: "40px auto" }}>
      <p style={{ color: "#64748b", fontSize: 13 }}>
        CAMPUS SHOP / CHECKOUT
      </p>

      <h1 style={{ fontSize: 36, marginBottom: 10 }}>
        Checkout
      </h1>

      <p style={{ color: "#64748b", marginBottom: 30 }}>
        Review your order and choose your payment method.
      </p>

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(280px, 1fr))",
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
          <h2 style={{ marginTop: 0 }}>
            Payment Method
          </h2>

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
                background:
                  method === item.id
                    ? "#eff6ff"
                    : "#ffffff",
                cursor: "pointer",
              }}
            >
              <input
                type="radio"
                name="paymentMethod"
                checked={method === item.id}
                onChange={() => {
                  setMethod(item.id);
                  setConfirmed(false);
                }}
              />

              <span style={{ fontSize: 28 }}>
                {item.icon}
              </span>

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
          <h2 style={{ marginTop: 0 }}>
            Order Summary
          </h2>

          <p style={{ color: "#64748b", fontSize: 13 }}>
            Preview order — demonstration data
          </p>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              margin: "24px 0",
            }}
          >
            <span>Subtotal</span>
            <strong>{subtotal.toFixed(2)} EGP</strong>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              margin: "24px 0",
            }}
          >
            <span>Shipping</span>
            <strong>{shipping.toFixed(2)} EGP</strong>
          </div>

          <hr style={{ border: "1px solid #e2e8f0" }} />

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: 22,
              margin: "24px 0",
            }}
          >
            <strong>Total</strong>
            <strong>{total.toFixed(2)} EGP</strong>
          </div>

          <button
            type="button"
            onClick={() => setConfirmed(true)}
            style={{
              width: "100%",
              background: "#191d23",
              color: "#ffffff",
              border: "none",
              borderRadius: 10,
              padding: 16,
              fontSize: 16,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Preview Payment
          </button>

          {confirmed && (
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
              <strong>Payment method selected</strong>

              <p>
                {
                  methods.find(
                    (item) => item.id === method
                  )?.title
                }
              </p>

              <p>Amount: {total.toFixed(2)} EGP</p>

              <small>
                Preview only. No payment has been
                created or charged.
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

      <div style={{ marginTop: 30 }}>
        <Link
          href="/payments/history"
          style={{ color: "#2563eb" }}
        >
          View Payment History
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
