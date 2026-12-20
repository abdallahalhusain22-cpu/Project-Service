import styles from "./dashboard.module.css";

type Day = { date: string; revenue: number; orders: number };

const money = (value: number) => `${value.toLocaleString("en-US")} EGP`;
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
const dayLabel = (date: string) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", timeZone: "UTC" });

// Round numbers for the axis: 1,020 -> 0, 500, 1,000, 1,500
function axisTicks(max: number): number[] {
  const rough = max / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= rough)!;
  const count = Math.ceil(max / step);
  return Array.from({ length: count + 1 }, (_, i) => i * step);
}

// Revenue per day, last 7 days. Hover or focus a column for its numbers; the table has them all.
export function SalesChart({ days }: { days: Day[] }) {
  const max = Math.max(...days.map((d) => d.revenue));
  if (max <= 0) return <p className="muted">No paid orders in the last 7 days.</p>;

  const ticks = axisTicks(max);
  const top = ticks[ticks.length - 1];
  const tickText = (n: number) =>
    top >= 10_000 ? n.toLocaleString("en-US", { notation: "compact" }) : n.toLocaleString("en-US");

  return (
    <>
      <div className={styles.chart} role="group" aria-label="Revenue per day, last 7 days">
        <div className={styles.plot}>
          {ticks.map((t) => (
            <div key={t} className={styles.gridline} style={{ bottom: `${(t / top) * 100}%` }}>
              <span>{tickText(t)}</span>
            </div>
          ))}
          <div className={styles.columns}>
            {days.map((d) => (
              <div
                key={d.date}
                className={styles.column}
                tabIndex={0}
                role="img"
                aria-label={`${dayLabel(d.date)}: ${money(d.revenue)}, ${plural(d.orders, "paid order")}`}
              >
                <div className={styles.bar} style={{ height: `${(d.revenue / top) * 100}%` }} />
                <div className={styles.tooltip} aria-hidden="true">
                  <b>{money(d.revenue)}</b>
                  <span>{dayLabel(d.date)}, {plural(d.orders, "paid order")}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className={styles.dayLabels} aria-hidden="true">
          {days.map((d) => <span key={d.date}>{dayLabel(d.date)}</span>)}
        </div>
      </div>

      <details className={styles.tableView}>
        <summary>Show as table</summary>
        <table>
          <thead><tr><th>Day</th><th>Revenue</th><th>Paid orders</th></tr></thead>
          <tbody>
            {days.map((d) => (
              <tr key={d.date}><td>{dayLabel(d.date)}</td><td>{money(d.revenue)}</td><td>{d.orders}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}
