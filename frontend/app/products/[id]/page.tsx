import Link from "next/link";
import { api } from "@/lib/api";
import AddToCartButton from "@/components/AddToCartButton";
import LiveStockBadge from "@/components/LiveStockBadge";

type Product = {
  _id: string;
  name: string;
  price: number;
  stock: number;
  category: string;
};

type Props = {
  params: Promise<{ id: string }>;
};

export const revalidate = 60;

export default async function ProductDetailsPage({ params }: Props) {
  const { id } = await params;

  let product: Product | null = null;

  try {
    product = await api<Product>(`/products/${id}`, {
      next: { revalidate: 60 },
    });
  } catch (error) {
    console.error("Failed to load product:", error);
  }

  if (!product) {
    return <main><h1>Product not found</h1></main>;
  }

  return (
    <main>
      <p>
        <Link href="/products">← Back to Products</Link>
      </p>
      <h1>{product.name}</h1>
      <p>Category: {product.category}</p>
      <h2>{product.price.toLocaleString()} EGP</h2>
      <LiveStockBadge productId={product._id} initialStock={product.stock} />
      <AddToCartButton productId={product._id} stock={product.stock} />
    </main>
  );
}
