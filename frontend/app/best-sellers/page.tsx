// ISR page: built once, then rebuilt in the background at most every 60 seconds.
// The list is the same for everyone and can be a minute old, so visitors get the saved HTML
// (fast) and analytics-service is asked once a minute, not once per visitor.
import Link from "next/link";
import { api } from "@/lib/api";
import { Stars } from "@/app/reviews/stars";

export const revalidate = 60;
export const metadata = { title: "Best sellers · Campus Shop" };

type BestSeller = { id: string; name: string; price: number; unitsSold: number };
type Rating = { productId: string; count: number; average: number };

// null: the service is not running (for example during `next build`)
async function load<T>(path: string): Promise<T | null> {
  try {
    return await api<T>(path, { next: { revalidate: 60 } });
  } catch {
    return null;
  }
}

export default async function BestSellersPage() {
  const [products, ratings] = await Promise.all([
    load<BestSeller[]>("/analytics/best-sellers?limit=10"),
    load<Rating[]>("/reviews/summary"),
  ]);
  const ratingOf = new Map((ratings ?? []).map((r) => [r.productId, r]));
  const builtAt = new Date().toLocaleTimeString("en-GB", { timeZone: "Africa/Cairo" });

  return (
    <>
      <div className="page-head">
        <h1>Best sellers</h1>
        <span className="muted">List built at {builtAt} (ISR, refreshed every 60 s)</span>
      </div>

      {products === null ? (
        <p className="error">Could not load the best sellers. Is analytics-service running?</p>
      ) : products.length === 0 ? (
        <p className="muted">Nothing sold yet. The first paid orders will show up here.</p>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table>
            <thead>
              <tr><th>#</th><th>Product</th><th>Price</th><th>Sold</th><th>Rating</th></tr>
            </thead>
            <tbody>
              {products.map((p, i) => {
                const rating = ratingOf.get(p.id);
                return (
                  <tr key={p.id}>
                    <td>{i + 1}</td>
                    <td><Link href={`/products/${p.id}`}>{p.name}</Link></td>
                    <td>{p.price.toLocaleString("en-US")} EGP</td>
                    <td>{p.unitsSold.toLocaleString("en-US")}</td>
                    <td>
                      {rating ? (
                        <><Stars rating={rating.average} /> <Link href={`/reviews?product=${p.id}`}>{rating.average} ({rating.count})</Link></>
                      ) : (
                        <Link href={`/reviews?product=${p.id}`}>Write a review</Link>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
