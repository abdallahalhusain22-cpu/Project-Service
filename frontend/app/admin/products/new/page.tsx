"use client";

import { useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { getToken } from "@/lib/auth";

export default function AddProductPage() {
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");
  const [category, setCategory] = useState("");
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [loading, setLoading] = useState(false);

  async function addProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = getToken();
    if (!token) {
      setIsError(true);
      setMessage("Please log in as an admin first.");
      return;
    }

    setLoading(true);
    setMessage("");
    setIsError(false);

    try {
      await api("/products", {
        method: "POST",
        token,
        body: JSON.stringify({
          name,
          price: Number(price),
          stock: Number(stock),
          category,
        }),
      });

      setMessage("Product added successfully!");
      setName("");
      setPrice("");
      setStock("");
      setCategory("");
    } catch (error) {
      setIsError(true);
      if (error instanceof ApiError) {
        setMessage(error.message);
      } else {
        setMessage("Failed to add product. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <main>
      <h1>Add New Product</h1>
      <p className="muted">Admin only. Make sure you are logged in with an admin account.</p>

      <form onSubmit={addProduct}>
        <p>
          <input
            placeholder="Product name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </p>

        <p>
          <input
            type="number"
            placeholder="Price"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            min="0"
            required
          />
        </p>

        <p>
          <input
            type="number"
            placeholder="Stock"
            value={stock}
            onChange={(e) => setStock(e.target.value)}
            min="0"
            required
          />
        </p>

        <p>
          <input
            placeholder="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            required
          />
        </p>

        <button type="submit" disabled={loading}>
          {loading ? "Adding..." : "Add Product"}
        </button>
      </form>

      {message && (
        <p className={isError ? "error" : undefined} style={{ marginTop: 12 }}>
          {message} {isError && <Link href="/login">Login</Link>}
        </p>
      )}
    </main>
  );
}
