import { api } from "@/lib/api";
import Link from "next/link";
import AddToCartButton from "@/components/AddToCartButton";

type Product = {
  _id: string;
  name: string;
  price: number;
  stock: number;
  category: string;
};

export default async function ProductsPage() {
  let products: Product[] = [];

  try {
    products = await api<Product[]>("/products", {
      cache: "no-store",
    });
  } catch (error) {
    console.error("Failed to load products:", error);
  }

  return (
    <main>
      <h1>Products</h1>
      <p className="muted">Browse products available in Campus Shop.</p>

      {products.length === 0 ? (
        <p>No products available yet.</p>
      ) : (
        <div className="product-grid">
          {products.map((product) => (
            <article className="card" key={product._id}>
              <Link href={`/products/${product._id}`}>
                <h2>{product.name}</h2>
              </Link>
              <p>Category: {product.category}</p>
              <h3>{product.price.toLocaleString()} EGP</h3>
              <p>Stock: {product.stock}</p>
              <AddToCartButton productId={product._id} stock={product.stock} />
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
