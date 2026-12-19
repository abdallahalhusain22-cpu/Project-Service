import "server-only";
import { cookies } from "next/headers";
import { api } from "./api";
import { TOKEN_COOKIE, type User } from "./auth";

// For SERVER components (SSR pages). Reading cookies makes the page render on every request.
//
//   const token = await getServerToken();
//   const orders = await api("/orders/me", { token, cache: "no-store" });

export async function getServerToken(): Promise<string | undefined> {
  return (await cookies()).get(TOKEN_COOKIE)?.value;
}

// The logged-in user, or null if there is no valid token.
export async function getServerUser(): Promise<User | null> {
  const token = await getServerToken();
  if (!token) return null;
  try {
    return await api<User>("/auth/me", { token, cache: "no-store" });
  } catch {
    return null;
  }
}
