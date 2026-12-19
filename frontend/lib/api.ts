// One place for calling the backend. Every request goes through the API Gateway.
export const GATEWAY_URL = (process.env.NEXT_PUBLIC_GATEWAY_URL ?? "http://localhost:4000").replace(/\/+$/, "");

// apiUrl("/payments/user/5") -> http://localhost:4000/api/payments/user/5
export function apiUrl(path: string): string {
  return `${GATEWAY_URL}/api${path.startsWith("/") ? path : `/${path}`}`;
}

export class ApiError extends Error {
  constructor(public status: number, message: string, public body?: unknown) {
    super(message);
  }
}

// Small fetch wrapper: sends JSON, adds the token if you pass one, and throws ApiError on 4xx/5xx.
// Works in client components and in server components. Pass Next.js fetch options too:
//   api("/products", { cache: "no-store" })          SSR
//   api("/categories", { cache: "force-cache" })     SSG
//   api("/products/1", { next: { revalidate: 60 } }) ISR
export async function api<T = unknown>(
  path: string,
  options: RequestInit & { token?: string; next?: { revalidate?: number | false; tags?: string[] } } = {},
): Promise<T> {
  const { token, headers, body, ...rest } = options;
  console.log('FETCH TARGET:', { url: apiUrl(path), hasWindow: typeof window !== 'undefined', options });
  const res = await fetch(apiUrl(path), {
    ...rest,
    body,
    headers: {
      ...(body !== undefined && !(body instanceof FormData) ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
  });
  const text = await res.text();
  const data = text ? safeJson(text) : null;
  if (!res.ok) {
    const message = (data as { message?: string } | null)?.message ?? `Request failed (${res.status})`;
    throw new ApiError(res.status, Array.isArray(message) ? message.join(", ") : String(message), data);
  }
  return data as T;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
