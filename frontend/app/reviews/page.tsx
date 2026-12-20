// SSR page: rendered on the server for EVERY request. A new review is visible right away, and the
// page is different for each visitor (your own reviews get Edit and Delete).
import Link from "next/link";
import { redirect } from "next/navigation";
import { api } from "@/lib/api";
import { getServerToken, getServerUser } from "@/lib/auth-server";
import { DeleteReview } from "./delete-review";
import { ReviewForm } from "./review-form";
import { Stars } from "./stars";
import styles from "./reviews.module.css";

export const metadata = { title: "Reviews · Campus Shop" };

export type Review = {
  id: string;
  productId: string;
  productName: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  createdAt: string;
  updatedAt: string;
};
type ReviewPage = { items: Review[]; total: number; page: number; pages: number };
type Product = { _id: string; name: string };

// A service that is down gives null, so one problem does not break the whole page.
async function orNull<T>(request: Promise<T>): Promise<T | null> {
  try {
    return await request;
  } catch {
    return null;
  }
}

// /reviews?product=<id>&page=2
export default async function ReviewsPage({ searchParams }: PageProps<"/reviews">) {
  const query = await searchParams;
  const product = typeof query.product === "string" && /^[0-9a-f]{24}$/i.test(query.product) ? query.product : "";
  const page = typeof query.page === "string" && /^[1-9]\d{0,5}$/.test(query.page) ? Number(query.page) : 1;

  const token = await getServerToken();
  const [user, products, reviews, mine] = await Promise.all([
    getServerUser(),
    orNull(api<Product[]>("/products", { cache: "no-store" })),
    orNull(api<ReviewPage>(`/reviews?page=${page}${product ? `&productId=${product}` : ""}`, { cache: "no-store" })),
    token ? orNull(api<Review[]>("/reviews/me", { token, cache: "no-store" })) : null,
  ]);

  const pageLink = (n: number) => `/reviews?${new URLSearchParams({ ...(product ? { product } : {}), page: String(n) })}`;
  // For example after deleting the only review on the last page
  if (reviews && page > reviews.pages) redirect(pageLink(reviews.pages));

  return (
    <>
      <div className="page-head">
        <h1>Reviews</h1>
        <span className="muted">Rendered on the server (SSR) at {new Date().toLocaleTimeString("en-GB", { timeZone: "Africa/Cairo" })}</span>
      </div>

      <section className={`card ${styles.write}`}>
        {!user ? (
          <p className={styles.flush}><Link href="/login">Log in</Link> to write a review.</p>
        ) : !products ? (
          <p className={`error ${styles.flush}`}>You cannot write a review right now. Is products-service running?</p>
        ) : products.length === 0 ? (
          <p className={`muted ${styles.flush}`}>There are no products to review yet.</p>
        ) : (
          <ReviewForm key={product} products={products.map((p) => ({ id: p._id, name: p.name }))} mine={mine ?? []} initialProduct={product} />
        )}
      </section>

      {products && products.length > 0 && (
        <form className={styles.filter}>
          <label htmlFor="filter">Show reviews of</label>
          <select id="filter" name="product" defaultValue={product} key={product}>
            <option value="">All products</option>
            {products.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
          </select>
          <button>Show</button>
        </form>
      )}

      {!reviews ? (
        <p className="error">Could not load the reviews. Is reviews-service running?</p>
      ) : reviews.items.length === 0 ? (
        <p className="muted">{product ? "No reviews of this product yet." : "No reviews yet. Be the first."}</p>
      ) : (
        <ul className={styles.list}>
          {reviews.items.map((r) => (
            <li key={r.id} className="card">
              <div className={styles.reviewHead}>
                <Link href={`/products/${r.productId}`}><b>{r.productName}</b></Link>
                <Stars rating={r.rating} />
              </div>
              {r.comment && <p dir="auto" className={styles.comment}>{r.comment}</p>}
              <div className={styles.reviewFoot}>
                <span className="muted">
                  <bdi>{r.userName}</bdi>, {new Date(r.createdAt).toLocaleDateString("en-GB", { timeZone: "Africa/Cairo" })}
                </span>
                {user?.id === r.userId && <Link href={`/reviews?product=${r.productId}`}>Edit</Link>}
                {user && (user.id === r.userId || user.role === "admin") && <DeleteReview id={r.id} />}
              </div>
            </li>
          ))}
        </ul>
      )}

      {reviews && reviews.pages > 1 && (
        <nav className={styles.pages} aria-label="Pages">
          {page > 1 && <Link href={pageLink(page - 1)}>Previous</Link>}
          <span className="muted">Page {reviews.page} of {reviews.pages}</span>
          {page < reviews.pages && <Link href={pageLink(page + 1)}>Next</Link>}
        </nav>
      )}
    </>
  );
}
