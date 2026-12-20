
import Link from "next/link";
import type { Metadata } from "next";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Payment Methods | Campus Shop",
  description: "Explore available Campus Shop payment methods.",
};

const methods = [
  {
    icon: "💳",
    title: "Credit & Debit Cards",
    description: "Pay using the card payment option.",
    details: "Simulated card payment",
  },
  {
    icon: "💵",
    title: "Cash on Delivery",
    description: "Choose cash payment when placing your order.",
    details: "Pay upon delivery",
  },
  {
    icon: "📱",
    title: "Digital Wallet",
    description: "Choose the digital wallet payment option.",
    details: "Simulated wallet payment",
  },
];

export default function PaymentMethodsPage() {
  return (
    <section style={{ maxWidth: 1000, margin: "40px auto" }}>
      <p style={{ color: "#64748b", fontSize: 13 }}>
        CAMPUS SHOP / PAYMENTS
      </p>

      <h1 style={{ fontSize: 36, marginBottom: 10 }}>
        Payment Methods
      </h1>

      <p style={{ color: "#64748b", marginBottom: 32 }}>
        Choose the payment method that works best for you.
      </p>

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(230px, 1fr))",
          gap: 20,
        }}
      >
        {methods.map((method) => (
          <article
            key={method.title}
            style={{
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: 16,
              padding: 26,
              boxShadow: "0 4px 15px rgba(0,0,0,0.04)",
            }}
          >
            <div style={{ fontSize: 36 }}>
              {method.icon}
            </div>

            <h2 style={{ fontSize: 20, marginTop: 20 }}>
              {method.title}
            </h2>

            <p
              style={{
                color: "#64748b",
                lineHeight: 1.7,
              }}
            >
              {method.description}
            </p>

            <p
              style={{
                color: "#15803d",
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              {method.details}
            </p>
          </article>
        ))}
      </div>

      <div
        style={{
          background: "#eff6ff",
          border: "1px solid #bfdbfe",
          borderRadius: 12,
          padding: 24,
          marginTop: 30,
          color: "#1e40af",
        }}
      >
        <h3>Payment Information</h3>
        <p>
          All payment amounts are processed in EGP.
          Campus Shop is an educational project using
          simulated payment processing.
          No real money is charged.
        </p>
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
          Continue to Checkout
        </Link>

        <Link
          href="/payments/history"
          style={{
            background: "#ffffff",
            color: "#191d23",
            border: "1px solid #cbd5e1",
            padding: "14px 24px",
            borderRadius: 8,
            textDecoration: "none",
          }}
        >
          Payment History
        </Link>
      </div>

      <p
        style={{
          marginTop: 40,
          color: "#94a3b8",
          fontSize: 12,
        }}
      >
        Rendering Strategy: Static Site Generation (SSG)
      </p>
    </section>
  );
}
