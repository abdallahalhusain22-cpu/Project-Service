import styles from "./reviews.module.css";

// "★★★★☆" for people, "4 out of 5" for screen readers.
export function Stars({ rating }: { rating: number }) {
  const full = Math.round(rating);
  return (
    <span role="img" aria-label={`${rating} out of 5`} className={styles.stars}>
      {"★".repeat(full)}<span className={styles.empty}>{"★".repeat(5 - full)}</span>
    </span>
  );
}
