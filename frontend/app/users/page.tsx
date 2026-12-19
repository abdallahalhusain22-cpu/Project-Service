// ISR page: built once, then rebuilt in the background at most every 60 seconds.
// Visitors get the cached HTML (fast); new members show up within a minute.
// The "online" column is live on top of it (WebSocket in OnlineColumn / OnlineNow).
import { api } from "@/lib/api";
import { OnlineCell, OnlineNow } from "./online-now";

export const revalidate = 60;
export const metadata = { title: "Members · Campus Shop" };

type Member = { id: string; name: string; role: string; faculty: string; bio: string; createdAt?: string; lastSeenAt: string | null };

async function getMembers(): Promise<Member[] | null> {
  try {
    return await api<Member[]>("/users", { next: { revalidate: 60 } });
  } catch {
    return null; // gateway or users-service not running (for example during `next build`)
  }
}

export default async function UsersPage() {
  const members = await getMembers();
  const builtAt = new Date().toLocaleTimeString("en-GB");

  return (
    <>
      <div className="page-head">
        <h1>Members</h1>
        <span className="muted">List built at {builtAt} (ISR, refreshed every 60 s). Online status is live.</span>
      </div>

      <OnlineNow />

      {members === null ? (
        <p className="error">Could not load members. Is users-service running?</p>
      ) : members.length === 0 ? (
        <p className="muted">No members yet. They appear here after they log in once.</p>
      ) : (
        <table>
          <thead>
            <tr><th>Name</th><th>Faculty</th><th>Role</th><th>Joined</th><th>Status</th></tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.id}>
                <td>{m.name}</td>
                <td>{m.faculty || <span className="muted">-</span>}</td>
                <td>{m.role}</td>
                <td>{m.createdAt ? new Date(m.createdAt).toLocaleDateString("en-GB") : "-"}</td>
                <td><OnlineCell userId={m.id} lastSeenAt={m.lastSeenAt} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
