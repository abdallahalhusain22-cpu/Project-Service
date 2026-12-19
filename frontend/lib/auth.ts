import { api } from "./api";

// Login state in the browser.
// The JWT from auth-service is kept in a cookie named "token", so:
//   - client components read it with getToken()
//   - server components (SSR pages) read it with getServerToken() from lib/auth-server.ts
// Send it with every call that needs a logged-in user:
//   api("/notifications/me", { token: getToken() })
// The gateway checks it and tells your service who the user is (x-user-id header).

export const TOKEN_COOKIE = "token";
const USER_KEY = "user";
const AUTH_EVENT = "auth-change";

export type User = { id: string; name: string; email: string; role: "customer"| "agent" | "admin"; createdAt?: string };
export type AuthResult = { user: User; accessToken: string; expiresIn: string };

export async function login(email: string, password: string): Promise<User> {
  const result = await api<AuthResult>("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
  saveSession(result);
  return result.user;
}

export async function register(name: string, email: string, password: string): Promise<User> {
  const result = await api<AuthResult>("/auth/register", { method: "POST", body: JSON.stringify({ name, email, password }) });
  saveSession(result);
  return result.user;
}

export function logout() {
  document.cookie = `${TOKEN_COOKIE}=; path=/; max-age=0; samesite=lax`;
  localStorage.removeItem(USER_KEY);
  window.dispatchEvent(new Event(AUTH_EVENT));
}

export function getToken(): string | undefined {
  if (typeof document === "undefined") return undefined;
  const match = document.cookie.match(new RegExp(`(?:^|; )${TOKEN_COOKIE}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : undefined;
}

// The user saved at login (for showing the name). Ask /auth/me when you need fresh data.
export function getStoredUser(): User | null {
  if (typeof window === "undefined" || !getToken()) return null;
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) ?? "null") as User | null;
  } catch {
    return null;
  }
}

// Run a callback whenever the user logs in or out (any tab).
export function onAuthChange(callback: () => void): () => void {
  window.addEventListener(AUTH_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(AUTH_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function saveSession(result: AuthResult) {
  const maxAge = parseDurationSeconds(result.expiresIn);
  document.cookie = `${TOKEN_COOKIE}=${encodeURIComponent(result.accessToken)}; path=/; max-age=${maxAge}; samesite=lax`;
  localStorage.setItem(USER_KEY, JSON.stringify(result.user));
  window.dispatchEvent(new Event(AUTH_EVENT));
}

// "1d" -> 86400, "12h" -> 43200, "30m" -> 1800, "3600" -> 3600
function parseDurationSeconds(value: string): number {
  const match = /^(\d+)\s*([smhd]?)$/.exec(value.trim());
  if (!match) return 86400;
  const n = Number(match[1]);
  return n * ({ s: 1, m: 60, h: 3600, d: 86400, "": 1 } as Record<string, number>)[match[2]];
}
