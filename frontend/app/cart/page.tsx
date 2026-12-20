"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { getStoredUser, getToken } from "@/lib/auth";

type CartItem = {
  productId: string;
  name: string;
  price: number;
  quantity: number;
};

type Cart = {
  _id?: string;
  userId: string;
  items: CartItem[];
  totalPrice: number;
  status: string;
};

type CreatedOrder = {
  _id: string;
  totalPrice: number;
  status: string;
};

export default function CartPage() {
  const router = useRouter();
  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [error, setError] = useState("");

  const loadCart = useCallback(async () => {
    const token = getToken();
    const user = getStoredUser();

    if (!token || !user) {
      setNeedsLogin(true);
      setLoading(false);
      return;
    }

    setNeedsLogin(false);
    try {
      setLoading(true);
      const result = await api<Cart | null>(
        `/cart/${encodeURIComponent(user.id)}`,
        { token, cache: "no-store" },
      );
      setCart(result);
      setError("");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not load your cart.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  async function clearCart() {
    const token = getToken();
    const user = getStoredUser();
    if (!token || !user) {
      setNeedsLogin(true);
      return;
    }

    try {
      await api(`/cart/${encodeURIComponent(user.id)}`, {
        method: "DELETE",
        token,
      });
      setCart(null);
      setError("");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not clear your cart.",
      );
    }
  }

  async function placeOrder() {
    const token = getToken();
    const user = getStoredUser();
    if (!token || !user) {
      setNeedsLogin(true);
      return;
    }
    if (!cart || cart.items.length === 0) return;

    setSubmitting(true);
    setError("");

    try {
      const order = await api<CreatedOrder>("/orders", {
        method: "POST",
        token,
        body: JSON.stringify({
          items: cart.items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
          })),
        }),
      });

      await api(`/cart/${encodeURIComponent(user.id)}`, {
        method: "DELETE",
        token,
      });

      setCart(null);
      router.push(`/checkout?orderId=${encodeURIComponent(order._id)}`);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not create your order.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  useEffect(() => {
    void loadCart();
  }, [loadCart]);

  if (loading) {
    return (
      <main>
        <h1>Shopping Cart</h1>
        <p>Loading...</p>
      </main>
    );
  }

  if (needsLogin) {
    return (
      <main>
        <h1>Shopping Cart</h1>
        <p>
          Please <Link href="/login">log in</Link> to view your cart.
        </p>
      </main>
    );
  }

  return (
    <main>
      <h1>Shopping Cart</h1>
      {error && <p className="error">{error}</p>}

      {!cart || cart.items.length === 0 ? (
        <p>
          Your cart is empty. <Link href="/products">Browse products →</Link>
        </p>
      ) : (
        <>
          {cart.items.map((item, index) => (
            <article className="card" key={`${item.productId}-${index}`}>
              <h2>{item.name}</h2>
              <p>Price: {item.price.toLocaleString()} EGP</p>
              <p>Quantity: {item.quantity}</p>
            </article>
          ))}

          <h2>Total: {cart.totalPrice.toLocaleString()} EGP</h2>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 12 }}>
            <button type="button" onClick={placeOrder} disabled={submitting}>
              {submitting ? "Placing Order..." : "Place Order & Checkout"}
            </button>
            <button type="button" onClick={clearCart} disabled={submitting}>
              Clear Cart
            </button>
          </div>
        </>
      )}

      <div style={{ marginTop: 16 }}>
        <button type="button" onClick={loadCart}>
          Refresh Cart
        </button>
      </div>
    </main>
  );
}
