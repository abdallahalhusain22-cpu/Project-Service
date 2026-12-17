// SSR page: rendered on the server for EVERY request, with the user's own data.
// The token is read from the "token" cookie, so the page needs no client-side loading.
import { redirect } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { getServerToken } from "@/lib/auth-server";
import { ProfileForm, type MyProfile } from "./profile-form";

export const metadata = { title: "My profile · Campus Shop" };

export default async function ProfilePage() {
  const token = await getServerToken();
  if (!token) redirect("/login");

  let profile: MyProfile;
  try {
    profile = await api<MyProfile>("/users/me", { token, cache: "no-store" });
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) redirect("/login"); // expired token
    return <p className="error">Could not load your profile. Is users-service running?</p>;
  }

  return (
    <>
      <div className="page-head">
        <h1>My profile</h1>
        <span className="muted">Rendered on the server (SSR) at {new Date().toLocaleTimeString("en-GB")}</span>
      </div>
      <div className="grid-2">
        <section className="card">
          <h2>Account</h2>
          <dl className="kv">
            <dt>Name</dt><dd>{profile.name}</dd>
            <dt>Email</dt><dd>{profile.email}</dd>
            <dt>Role</dt><dd>{profile.role}</dd>
            <dt>Member since</dt><dd>{profile.createdAt ? new Date(profile.createdAt).toLocaleDateString("en-GB") : "-"}</dd>
          </dl>
        </section>
        <section className="card">
          <h2>Edit details</h2>
          <ProfileForm initial={profile} />
        </section>
      </div>
    </>
  );
}
