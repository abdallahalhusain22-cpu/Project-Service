"use client";
// CSR page: everything runs in the browser, because the numbers are private (admin only) and
// change while you look at them. analytics-service pushes them with Server-Sent Events.
import Link from "next/link";
import { SalesChart } from "./sales-chart";
import { useLiveSummary, type Status, type Summary } from "./use-live-summary";
import styles from "./dashboard.module.css";

const number = (value: number) => value.toLocaleString("en-US");
const time = (value: string) => new Date(value).toLocaleTimeString("en-GB");
const dateTime = (value: string) =>
  new Date(value).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default function DashboardPage() {
  const { summary, status } = useLiveSummary();

  return (
    <>
      <div className="page-head">
        <h1>Dashboard</h1>
        {summary && <LiveStatus status={status} updatedAt={summary.generatedAt} />}
      </div>
      {summary ? <Numbers summary={summary} /> : <Waiting status={status} />}
    </>
  );
}

function LiveStatus({ status, updatedAt }: { status: Status; updatedAt: string }) {
  const text = status === "live" ? "Live" : status === "connecting" ? "Connecting" : "Connection lost, trying again";
  return (
    <span className="muted" role="status">
      <span className={`dot ${status === "live" ? "on" : ""}`} /> {text}. Last update {time(updatedAt)}
    </span>
  );
}

// Nothing to show yet: say why, and what to do.
function Waiting({ status }: { status: Status }) {
  if (status === "login") return <p>Log in with an admin account to see the dashboard. <Link href="/login">Log in</Link></p>;
  if (status === "forbidden") return <p className="error">Only admins can see the dashboard. Your account is not an admin.</p>;
  if (status === "offline") return <p className="error">Could not load the dashboard. Is analytics-service running? Trying again...</p>;
  return <p className="muted">Loading the dashboard...</p>;
}

function Numbers({ summary: s }: { summary: Summary }) {
  return (
    <>
      <dl className={styles.tiles}>
        <Tile label="Revenue" value={`${number(s.revenue)} EGP`} note="from paid orders, all time" />
        <Tile label="Paid orders" value={number(s.ordersPaid)} note="all time" />
        <Tile label="Units sold" value={number(s.unitsSold)} note="in paid orders" />
        <Tile
          label="Average rating"
          value={s.reviews ? (s.reviews.count ? `${s.reviews.average} / 5` : "-") : "Unavailable"}
          note={s.reviews ? `${number(s.reviews.count)} reviews` : "reviews-service is down"}
        />
      </dl>

      <section className="card">
        <h2 className={styles.title}>Revenue per day, last 7 days</h2>
        <SalesChart days={s.salesByDay} />
      </section>

      <div className={`grid-2 ${styles.row}`}>
        <section className="card">
          <h2 className={styles.title}>Best sellers</h2>
          {s.bestSellers.length === 0 ? (
            <p className="muted">Nothing sold yet.</p>
          ) : (
            <ol className={styles.list}>
              {s.bestSellers.map((p) => (
                <li key={p.id}><Link href={`/products/${p.id}`}>{p.name}</Link><span>{number(p.unitsSold)} sold</span></li>
              ))}
            </ol>
          )}
        </section>

        <section className="card">
          <h2 className={styles.title}>Low stock</h2>
          {s.products === null ? (
            <p className="error">Unavailable, products-service is down.</p>
          ) : s.products.lowStock.length === 0 ? (
            <p className="muted">No product has 5 or fewer left.</p>
          ) : (
            <ul className={styles.list}>
              {s.products.lowStock.map((p) => (
                <li key={p.id}>
                  <Link href={`/products/${p.id}`}>{p.name}</Link>
                  <span className={p.stock === 0 ? "error" : ""}>{p.stock === 0 ? "Sold out" : `${p.stock} left`}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card">
        <h2 className={styles.title}>Latest activity</h2>
        {s.recent.length === 0 ? (
          <p className="muted">New orders and reviews appear here by themselves.</p>
        ) : (
          <ul className={styles.list} aria-live="polite">
            {s.recent.map((a) => (
              <li key={a.id} className={styles.activity}>
                <span dir="auto">{a.text}</span>
                {a.at && <time dateTime={a.at} className="muted">{dateTime(a.at)}</time>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function Tile({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="card">
      <dt className="muted">{label}</dt>
      <dd className={styles.value}>{value}</dd>
      <dd className={`muted ${styles.note}`}>{note}</dd>
    </div>
  );
}
