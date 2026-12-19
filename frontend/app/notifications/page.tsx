
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getServerToken } from "@/lib/auth-server";
import { api, ApiError } from "@/lib/api";
import NotificationsClient from "./NotificationsClient";
import type { Notification } from "./NotificationsClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Notifications | Campus Shop",
  description: "View your Campus Shop notifications.",
};

export default async function NotificationsPage() {
  const token = await getServerToken();

  if (!token) {
    redirect("/login");
  }

  let notifications: Notification[];

  try {
    notifications = await api<Notification[]>(
      "/notifications/me",
      {
        token,
        cache: "no-store",
      }
    );
  } catch (error) {
    if (
      error instanceof ApiError &&
      error.status === 401
    ) {
      redirect("/login");
    }

    return (
      <section
        style={{
          maxWidth: 1000,
          margin: "40px auto",
        }}
      >
        <h1>Notifications</h1>

        <p style={{ color: "#dc2626" }}>
          Unable to load notifications.
          Please try again later.
        </p>
      </section>
    );
  }

  return (
    <NotificationsClient
      initialNotifications={notifications}
    />
  );
}
