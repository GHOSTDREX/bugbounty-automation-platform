/**
 * Thin fetch wrapper for the FastAPI backend.
 *
 * Attaches the JWT access token to every request, disables browser HTTP
 * caching so stale error responses can never be served from cache, and
 * redirects to /login on 401 — but only when the current page actually
 * requires auth. Public pages (landing, login, register) silently ignore
 * a 401 instead of yanking the user away from a page they're allowed to
 * be on with no session at all.
 */
const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

const PUBLIC_PATHS = ["/", "/login", "/register"];

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("access_token");
}

function isPublicPath(): boolean {
  if (typeof window === "undefined") return false;
  return PUBLIC_PATHS.includes(window.location.pathname);
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_URL}${path}`, { ...options, headers, cache: "no-store" });

  if (res.status === 401) {
    if (typeof window !== "undefined") {
      localStorage.removeItem("access_token");
      localStorage.removeItem("refresh_token");
      if (!isPublicPath()) {
        window.location.href = "/login?expired=1";
      }
    }
    throw new ApiError(401, "Session expired. Please log in again.");
  }

  if (res.status === 204) return undefined as T;

  const contentType = res.headers.get("content-type") || "";
  const body = contentType.includes("application/json") ? await res.json() : undefined;

  if (!res.ok) {
    const message = body?.detail || `Request failed with status ${res.status}`;
    throw new ApiError(res.status, typeof message === "string" ? message : JSON.stringify(message));
  }

  return body as T;
}

export const api = {
  get: <T,>(path: string) => request<T>(path, { method: "GET" }),
  post: <T,>(path: string, data?: unknown) =>
    request<T>(path, { method: "POST", body: data !== undefined ? JSON.stringify(data) : undefined }),
  patch: <T,>(path: string, data?: unknown) =>
    request<T>(path, { method: "PATCH", body: data !== undefined ? JSON.stringify(data) : undefined }),
  delete: <T,>(path: string) => request<T>(path, { method: "DELETE" }),
};
