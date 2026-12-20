
import type { Metadata } from "next";
import PaymentHistoryClient from "./PaymentHistoryClient";

export const revalidate = 60;
export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Payment History | Campus Shop",
  description: "View your Campus Shop payment history.",
};

export default function PaymentHistoryPage() {
  return (
    <section
      style={{
        maxWidth: 1100,
        margin: "40px auto",
      }}
    >
      <p style={{ color: "#64748b", fontSize: 13 }}>
        CAMPUS SHOP / PAYMENTS
      </p>

      <h1 style={{ fontSize: 36, marginBottom: 10 }}>
        Payment History
      </h1>

      <p style={{ color: "#64748b", marginBottom: 30 }}>
        Track your transactions and payment status.
      </p>

      <PaymentHistoryClient />

      <p
        style={{
          marginTop: 40,
          color: "#94a3b8",
          fontSize: 12,
        }}
      >
        Rendering Strategy: ISR (60 seconds)
        + Secure Client-Side Data Fetching
      </p>

      <p style={{ color: "#94a3b8", fontSize: 12 }}>
        Page generated at: {new Date().toISOString()}
      </p>
    </section>
  );
}
