import { useAuthStore } from "@/hooks/useAuthStore";
import { ApiError, type ApiErrorBody } from "@/types/api-error";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL?.trim() || "/api/v1";

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  skipAuthRetry?: boolean;
}

const REQUEST_TIMEOUT_MS = 15_000;
let refreshPromise: Promise<boolean> | null = null;

/**
 * Thin fetch wrapper: attaches the in-memory access token, refreshes it once via the httpOnly
 * cookie on a 401, and normalizes every failure into ApiError so callers never branch on
 * fetch's own ok/status semantics.
 */
async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, skipAuthRetry = false } = options;
  const accessToken = useAuthStore.getState().accessToken;
  const controller = new AbortController();
  const timeout = globalThis.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      credentials: "include",
      headers: {
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (error) {
    const message =
      error instanceof DOMException && error.name === "AbortError"
        ? "Request timed out"
        : "Network request failed";
    throw new ApiError(0, { code: "NETWORK_ERROR", message, details: [] });
  } finally {
    globalThis.clearTimeout(timeout);
  }

  if (response.status === 401 && !skipAuthRetry && !path.startsWith("/auth/")) {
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
    const body: ApiErrorBody = errorBody?.error ?? {
      code: "UNKNOWN_ERROR",
      message: "Request failed",
      details: [],
    };
    if (response.status === 403 && isMfaProtectedPath(path)) {
      useAuthStore.getState().requireMfaVerification();
    }
    throw new ApiError(response.status, body);
  }

  return (await safeJson(response)) as T;
}

function isMfaProtectedPath(path: string): boolean {
  return path.startsWith("/admin/") || path.startsWith("/platform/");
}

async function tryRefresh(): Promise<boolean> {
  if (refreshPromise) {
    return refreshPromise;
  }
  refreshPromise = performRefresh().finally(() => {
    refreshPromise = null;
  });
  return refreshPromise;
}

async function performRefresh(): Promise<boolean> {
  const controller = new AbortController();
  const timeout = globalThis.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: "POST",
      credentials: "include",
      signal: controller.signal,
    });
    if (!response.ok) {
      return false;
    }
    const auth = await response.json();
    useAuthStore.getState().setSession(auth);
    return true;
  } catch {
    return false;
  } finally {
    globalThis.clearTimeout(timeout);
  }
}

async function safeJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export const api = {
  get: <T>(path: string) => request<T>(path, { method: "GET" }),
  post: <T>(path: string, body?: unknown) => request<T>(path, { method: "POST", body }),
  put: <T>(path: string, body?: unknown) => request<T>(path, { method: "PUT", body }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: "PATCH", body }),
  delete: <T>(path: string) => request<T>(path, { method: "DELETE" }),
  restoreSession: tryRefresh,
};
