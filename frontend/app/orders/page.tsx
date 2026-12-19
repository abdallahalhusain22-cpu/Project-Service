
import { api } from "@/lib/api";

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

const USER_ID = "user123";

export default async function OrdersPage() {
  let orders: Order[] = [];
  let error = "";

  try {
    orders = await api<Order[]>("/orders", {
      cache: "no-store",
    });

    orders = orders.filter((order) => order.userId === USER_ID);
  } catch {
    error = "Could not load your orders.";
  }

  return (
    <main>
      <h1>My Orders</h1>
      <p className="muted">Your order history.</p>

      {error ? (
        <p className="error">{error}</p>
      ) : orders.length === 0 ? (
        <p>You have no orders yet.</p>
      ) : (
        orders.map((order) => (
          <article className="card" key={order._id}>
            <h2>Order #{order._id.slice(-6)}</h2>
            <p>Status: {order.status}</p>
            <p>Payment: {order.isPaid ? "Paid" : "Not paid"}</p>
            {order.items.map((item, index) => (
              <p key={`${item.productId}-${index}`}>
                {item.name} × {item.quantity}
              </p>
            ))}
            <h3>Total: {order.totalPrice.toLocaleString()} EGP</h3>
          </article>
        ))
      )}
    </main>
  );
}
