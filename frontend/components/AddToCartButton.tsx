"use client";

import { useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { getStoredUser, getToken } from "@/lib/auth";

type Props = {
  productId: string;
  stock: number;
};

export default function AddToCartButton({ productId, stock }: Props) {
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);
  const [status, setStatus] = useState<"idle" | "added" | "login" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  async function handleAdd() {
    const token = getToken();
    const user = getStoredUser();

    if (!token || !user) {
      setStatus("login");
      return;
    }

    setAdding(true);
    setStatus("idle");
    setErrorMsg("");

    try {
      await api(`/cart/${encodeURIComponent(user.id)}`, {
        method: "POST",
        token,
        body: JSON.stringify({ productId, quantity }),
      });
      setStatus("added");
    } catch (err) {
      setStatus("error");
      setErrorMsg(
        err instanceof ApiError ? err.message : "Could not add item to cart.",
      );
    } finally {
      setAdding(false);
    }
  }

  return (
    <div style={{ marginTop: 12 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <input
          type="number"
          min={1}
          max={Math.max(stock, 1)}
          value={quantity}
          onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
          disabled={stock <= 0 || adding}
          aria-label="Quantity"
          style={{ width: 64 }}
        />
        <button
          type="button"
          onClick={handleAdd}
          disabled={stock <= 0 || adding}
        >
          {stock <= 0 ? "Out of stock" : adding ? "Adding..." : "Add to Cart"}
        </button>
      </div>

      {status === "added" && (
        <p style={{ marginTop: 8, fontSize: 14 }}>
          Added to cart. <Link href="/cart">View Cart →</Link>
        </p>
      )}
      {status === "login" && (
        <p className="error" style={{ marginTop: 8, fontSize: 14 }}>
          Please <Link href="/login">log in</Link> to add items to your cart.
        </p>
      )}
      {status === "error" && (
        <p className="error" style={{ marginTop: 8, fontSize: 14 }}>
          {errorMsg}
        </p>
      )}
    </div>
  );
}
