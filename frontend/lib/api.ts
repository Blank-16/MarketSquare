import { useAuthStore } from "@/hooks/useAuthStore";
import { ApiError, type ApiErrorBody } from "@/types/api-error";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8080/api/v1";

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  skipAuthRetry?: boolean;
}

/**
 * Thin fetch wrapper: attaches the in-memory access token, refreshes it once via the httpOnly
 * cookie on a 401, and normalizes every failure into ApiError so callers never branch on
 * fetch's own ok/status semantics.
 */
async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, skipAuthRetry = false } = options;
  const accessToken = useAuthStore.getState().accessToken;

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (response.status === 401 && !skipAuthRetry) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      return request<T>(path, { ...options, skipAuthRetry: true });
    }
    useAuthStore.getState().clearSession();
  }

  if (response.status === 204) {
    return undefined as T;
  }

  if (!response.ok) {
    const errorBody = (await safeJson(response)) as { error?: ApiErrorBody } | null;
    const body: ApiErrorBody = errorBody?.error ?? { code: "UNKNOWN_ERROR", message: "Request failed", details: [] };
    throw new ApiError(response.status, body);
  }

  return (await safeJson(response)) as T;
}

async function tryRefresh(): Promise<boolean> {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/refresh`, { method: "POST", credentials: "include" });
    if (!response.ok) {
      return false;
    }
    const auth = await response.json();
    useAuthStore.getState().setSession(auth);
    return true;
  } catch {
    return false;
  }
}

async function safeJson(response: Response): Promise<unknown> {
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

export const api = {
  get: <T>(path: string) => request<T>(path, { method: "GET" }),
  post: <T>(path: string, body?: unknown) => request<T>(path, { method: "POST", body }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: "PATCH", body }),
  delete: <T>(path: string) => request<T>(path, { method: "DELETE" }),
};
