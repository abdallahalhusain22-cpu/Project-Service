import Link from "next/link";
import { GATEWAY_URL } from "@/lib/api";

// SSR example: rendered on every request, so the status is always fresh.
type ServiceStatus = { service: string; owner: string; url: string; status: string };

async function getStatus(): Promise<ServiceStatus[] | null> {
  try {
    const res = await fetch(`${GATEWAY_URL}/health/services`, { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()).services;
  } catch {
    return null;
  }
}

export default async function Home() {
  const services = await getStatus();
  return (
    <>
      <h1>Campus Shop</h1>
      <p className="muted">
        Online shop for the university. Built with Next.js and NestJS microservices behind one API Gateway.
      </p>
      <p>
        <Link href="/products">Browse Products</Link> ·{" "}
        <Link href="/cart">Cart</Link> ·{" "}
        <Link href="/orders">My Orders</Link> ·{" "}
        <Link href="/tickets">Support Tickets</Link>
      </p>

      <h2>Services status</h2>
      {services === null ? (
        <p className="error">
          The API Gateway is not running on {GATEWAY_URL}. Start it with <code>cd api-gateway</code> then{" "}
          <code>npm run start:dev</code>.
        </p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Service</th>
              <th>Owner</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {services.map((s) => (
              <tr key={s.service}>
                <td>{s.service}</td>
                <td>{s.owner}</td>
                <td>
                  <span className={s.status === "up" ? "badge up" : "badge down"}>{s.status}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
