"use client";
// Live parts of the /users page: who is online now (WebSocket through the gateway).
// They all share one socket (see lib/use-online.ts).
import { useOnline } from "@/lib/use-online";

export function OnlineNow() {
  const online = useOnline();
  return (
    <section className="card" style={{ marginBottom: 16 }}>
      <h2 style={{ marginTop: 0 }}>
        <span className={`dot ${online && online.count > 0 ? "on" : ""}`} /> Online now: {online ? online.count : "..."}
      </h2>
      {online && online.count > 0 ? (
        <ul className="chips">
          {online.users.map((u) => <li key={u.id}>{u.name}</li>)}
        </ul>
      ) : (
        <p className="muted" style={{ margin: 0 }}>{online ? "Nobody is logged in right now." : "Connecting..."}</p>
      )}
    </section>
  );
}

// The "Status" cell of one member row.
export function OnlineCell({ userId, lastSeenAt }: { userId: string; lastSeenAt: string | null }) {
  const online = useOnline();
  if (online?.users.some((u) => u.id === userId)) return <span className="badge up">online</span>;
  return <span className="muted">{lastSeenAt ? `seen ${new Date(lastSeenAt).toLocaleString("en-GB")}` : "offline"}</span>;
}
