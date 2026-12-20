"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import AddToCartButton from "@/components/AddToCartButton";

type Product = {
  _id: string;
  name: string;
  price: number;
  stock: number;
  category: string;
};

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  async function searchProducts() {
    if (!query.trim()) return;

    setLoading(true);
    setSearched(true);

    try {
      const allProducts = await api<Product[]>("/products", {
        cache: "no-store",
      });

      const results = allProducts.filter((product) =>
        `${product.name} ${product.category}`
          .toLowerCase()
          .includes(query.toLowerCase())
      );

      setProducts(results);
    } catch (error) {
      console.error("Search failed:", error);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main>
      <h1>Search Products</h1>

      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") searchProducts();
        }}
        placeholder="Search by product name or category..."
      />

      <button onClick={searchProducts}>Search</button>

      {loading && <p>Searching...</p>}

      {searched && !loading && products.length === 0 && (
        <p>No products found.</p>
      )}

      <div className="product-grid">
        {products.map((product) => (
          <article className="card" key={product._id}>
            <h2>
              <a href={`/products/${product._id}`}>{product.name}</a>
            </h2>
            <p>Category: {product.category}</p>
            <p>Price: {product.price.toLocaleString()} EGP</p>
            <p>Stock: {product.stock}</p>
            <AddToCartButton productId={product._id} stock={product.stock} />
          </article>
        ))}
      </div>
    </main>
  );
}
