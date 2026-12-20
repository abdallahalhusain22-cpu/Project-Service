import Link from "next/link";
import { api } from "@/lib/api";
import { getServerToken, getServerUser } from "@/lib/auth-server";

type OrderItem = {
  productId: string;
  name: string;
  price: number;
  quantity: number;
};

type Order = {
  _id: string;
  userId: string;
  items: OrderItem[];
  totalPrice: number;
  status: string;
  isPaid: boolean;
};

export default async function OrdersPage() {
  const [token, user] = await Promise.all([getServerToken(), getServerUser()]);

  if (!token || !user) {
    return (
      <main>
        <h1>My Orders</h1>
        <p>
          Please <Link href="/login">log in</Link> to view your orders.
        </p>
      </main>
    );
  }

  let orders: Order[] = [];
  let error = "";

  try {
    orders = await api<Order[]>("/orders", {
      token,
      cache: "no-store",
    });
  } catch {
    error = "Could not load your orders.";
  }

  return (
    <main>
      <h1>My Orders</h1>
      <p className="muted">Order history for {user.name || user.email}.</p>

      {error ? (
        <p className="error">{error}</p>
      ) : orders.length === 0 ? (
        <p>
          You have no orders yet. <Link href="/products">Browse products →</Link>
        </p>
      ) : (
        orders.map((order) => (
          <article className="card" key={order._id}>
            <h2>Order #{order._id.slice(-6)}</h2>
            <p>Status: {order.status}</p>
            <p>Payment: {order.isPaid ? "Paid" : "Not paid"}</p>
            {order.items.map((item, index) => (
              <p key={`${item.productId}-${index}`}>
                {item.name} × {item.quantity} ({item.price.toLocaleString()} EGP)
              </p>
            ))}
            <h3>Total: {order.totalPrice.toLocaleString()} EGP</h3>
            {!order.isPaid && (
              <p style={{ marginTop: 10 }}>
                <Link href={`/checkout?orderId=${encodeURIComponent(order._id)}`}>
                  Pay Now →
                </Link>
              </p>
            )}
          </article>
        ))
      )}
    </main>
  );
}
