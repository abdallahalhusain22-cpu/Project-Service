
"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type CartItem = {
  productId: string;
  name: string;
  price: number;
  quantity: number;
};

type Cart = {
  userId: string;
  items: CartItem[];
  totalPrice: number;
  status: string;
};

const USER_ID = "user123";

export default function CartPage() {
  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadCart() {
    try {
      setLoading(true);
      const result = await api<Cart | null>(`/cart/${USER_ID}`, {
        cache: "no-store",
      });
      setCart(result);
      setError("");
    } catch {
      setError("Could not load your cart.");
    } finally {
      setLoading(false);
    }
  }

  async function clearCart() {
    try {
      await api(`/cart/${USER_ID}`, { method: "DELETE" });
      setCart(null);
    } catch {
      setError("Could not clear your cart.");
    }
  }

  useEffect(() => {
    loadCart();
  }, []);

  if (loading) return <main><h1>Shopping Cart</h1><p>Loading...</p></main>;

  return (
    <main>
      <h1>Shopping Cart</h1>
      {error && <p className="error">{error}</p>}

      {!cart || cart.items.length === 0 ? (
        <p>Your cart is empty.</p>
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
          <button onClick={clearCart}>Clear Cart</button>
        </>
      )}

      <button onClick={loadCart}>Refresh Cart</button>
    </main>
  );
}
