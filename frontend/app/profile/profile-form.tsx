"use client";
// The edit form runs in the browser (CSR part of the SSR page) and sends PATCH /api/users/me.
import { useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import { getToken } from "@/lib/auth";

export type MyProfile = {
  id: string;
  name: string;
  email: string;
  role: string;
  phone: string;
  faculty: string;
  bio: string;
  createdAt?: string;
  lastSeenAt: string | null;
};

export function ProfileForm({ initial }: { initial: MyProfile }) {
  const [phone, setPhone] = useState(initial.phone);
  const [faculty, setFaculty] = useState(initial.faculty);
  const [bio, setBio] = useState(initial.bio);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setStatus(null);
    try {
      const saved = await api<MyProfile>("/users/me", {
        method: "PATCH",
        token: getToken(),
        body: JSON.stringify({ phone, faculty, bio }),
      });
      setPhone(saved.phone);
      setFaculty(saved.faculty);
      setBio(saved.bio);
      setStatus({ ok: true, text: "Saved" });
    } catch (err) {
      setStatus({ ok: false, text: err instanceof Error ? err.message : "Could not save" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save}>
      <label className="field">
        Phone
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+20 100 000 0000" />
      </label>
      <label className="field">
        Faculty
        <input value={faculty} onChange={(e) => setFaculty(e.target.value)} maxLength={60} placeholder="Computer Science" />
      </label>
      <label className="field">
        About me
        <textarea value={bio} onChange={(e) => setBio(e.target.value)} maxLength={300} rows={3} />
      </label>
      <button type="submit" disabled={busy}>{busy ? "Saving..." : "Save"}</button>{" "}
      {status && <span className={status.ok ? "ok" : "error"}>{status.text}</span>}
    </form>
  );
}
