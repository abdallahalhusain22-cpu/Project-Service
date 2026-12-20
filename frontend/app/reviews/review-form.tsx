"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import { getToken } from "@/lib/auth";
import type { Review } from "./page";
import styles from "./reviews.module.css";

type Props = { products: { id: string; name: string }[]; mine: Review[]; initialProduct: string };

// Pick a product, then write a review. If you already reviewed it, the form opens your review for
// editing, because reviews-service keeps one review per user per product.
export function ReviewForm({ products, mine, initialProduct }: Props) {
  const [productId, setProductId] = useState(initialProduct);
  const [message, setMessage] = useState("");
  const existing = mine.find((r) => r.productId === productId);

  return (
    <>
      <h2 className={styles.flush}>{existing ? "Edit your review" : "Write a review"}</h2>
      <label className="field">
        Product
        <select value={productId} onChange={(e) => { setProductId(e.target.value); setMessage(""); }}>
          <option value="" disabled>Choose a product</option>
          {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>
      {/* A new key starts the fields again with the values of the chosen product */}
      {productId && (
        <Fields key={`${productId} ${existing?.updatedAt ?? ""}`} productId={productId} existing={existing} onSaved={setMessage} />
      )}
      <p role="status" className={`ok ${styles.flush}`}>{message}</p>
    </>
  );
}

function Fields({ productId, existing, onSaved }: { productId: string; existing?: Review; onSaved: (message: string) => void }) {
  const router = useRouter();
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [comment, setComment] = useState(existing?.comment ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!rating) return setError("Choose from 1 to 5 stars.");
    setError("");
    onSaved("");
    setSaving(true);
    try {
      await api(existing ? `/reviews/${existing.id}` : "/reviews", {
        method: existing ? "PATCH" : "POST",
        token: getToken(),
        body: JSON.stringify(existing ? { rating, comment } : { productId, rating, comment }),
      });
      onSaved(existing ? "Your review was updated." : "Thank you, your review was added.");
      router.refresh(); // asks the server for the page again, with the new review in it
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your review.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save}>
      <fieldset className={styles.rating}>
        <legend>Rating</legend>
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className={n <= rating ? styles.on : undefined}>
            <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} />
            <span aria-hidden="true">★</span>
            <span className={styles.hidden}>{n} out of 5</span>
          </label>
        ))}
      </fieldset>
      <label className="field">
        Comment (optional)
        <textarea dir="auto" rows={3} maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} />
      </label>
      {error && <p role="alert" className="error">{error}</p>}
      <button disabled={saving}>{saving ? "Saving..." : existing ? "Save changes" : "Add review"}</button>
    </form>
  );
}
