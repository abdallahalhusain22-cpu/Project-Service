"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { getToken } from "@/lib/auth";
import styles from "./reviews.module.css";

// Shown to the author of a review and to admins. reviews-service checks it again.
export function DeleteReview({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    if (!window.confirm("Delete this review?")) return;
    setBusy(true);
    setError("");
    try {
      await api(`/reviews/${id}`, { method: "DELETE", token: getToken() });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the review.");
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className={styles.delete} onClick={remove} disabled={busy}>Delete</button>
      {error && <span role="alert" className="error">{error}</span>}
    </>
  );
}
