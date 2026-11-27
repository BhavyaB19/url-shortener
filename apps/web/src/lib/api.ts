import { ApiErrorBody, AuthResponse } from "@/types/api";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

let accessToken: string | null = null
export const setAccessToken = (token: string | null) => {
    accessToken = token    
}

// AuthContext registers this so the client can log the user out when a refresh fails
let onSessionExpired: (() => void) | null = null
export const setSessionExpiredHandler = (fn: (() => void) | null) => {
    onSessionExpired = fn
}

export class ApiError extends Error {
    constructor(
        public status: number,
        public code: string,
        message: string,
        public details?: ApiErrorBody["details"],
        public retryAfter?: number,
    ) {
        super(message)
    }
}

// The API rotates refresh tokens: a second parallel refresh would send a token the first one already deleted, and log the user out.
let refreshPromise: Promise<AuthResponse | null> | null = null;

export const refreshSession = (): Promise<AuthResponse | null> => {
    refreshPromise ??= fetch(`${API_URL}/api/auth/refresh`, {
        method: "POST",
        credentials: "include",
    })
    .then(async (res) => {
        if (!res.ok) return null;
        const data: AuthResponse = await res.json();
        setAccessToken(data.accessToken);
        return data;
    })
    .catch(() => null)
    .finally(() => {
        refreshPromise = null;
    });

    return refreshPromise;
} 

export const api = async <T>(path: string, init: RequestInit = {}, retry = true): Promise<T> => {
    const headers = new Headers(init.headers);
    if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
    if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);

    const res = await fetch(`${API_URL}${path}`, { ...init, headers, credentials: "include" });

    // Expired access token: refresh once and replay the request.
    // Never do this for /api/auth/* itself, or a failed login would loop.
    if (res.status === 401 && retry && !path.startsWith("/api/auth/")) {
        const session = await refreshSession();
        if (session) return api<T>(path, init, false);
        onSessionExpired?.();
    }

    const body = await res.json().catch(() => null);

    if (!res.ok) {
        const err = body as ApiErrorBody | null;
        throw new ApiError(
        res.status,
        err?.code ?? "UNKNOWN_ERROR",
        err?.error ?? `Request failed (${res.status})`,
        err?.details,
        Number(res.headers.get("Retry-After")) || undefined,
        );
    }

    return body as T;
}

export const errorMessage = (err: unknown): string => {
    if (err instanceof ApiError) {
        if (err.code === "TOO_MANY_REQUESTS" && err.retryAfter) {
            return `Too many attempts, try again in ${err.retryAfter}s`
        }
        return err.message
    }
    return "Can't reach the server. Check that the API is running."
}

// For forms: { originalUrl: "Must be a valid URL", ... }
export const fieldErrors = (err: unknown): Record<string, string> => {
    if (!(err instanceof ApiError) || !err.details) return {}
    return Object.fromEntries(err.details.map((d) => [d.field, d.message]))
}