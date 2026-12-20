"use client";

import { useState } from "react";
import { api } from "@/lib/api";

export default function AddProductPage() {
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");
  const [category, setCategory] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function addProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      await api("/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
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
      console.error(error);
      setMessage("Failed to add product. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main>
      <h1>Add New Product</h1>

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

      {message && <p>{message}</p>}
    </main>
  );
}
