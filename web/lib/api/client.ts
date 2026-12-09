import type { ApiErrorPayload } from "@/lib/errors";

export class ApiClientError extends Error {
  code: string;
  status: number;
  details?: Record<string, unknown>;
  requestId: string | null;

  constructor(payload: ApiErrorPayload | null, status: number) {
    super(payload?.message ?? "خطای غیرمنتظره؛ دوباره تلاش کنید.");
    this.name = "ApiClientError";
    this.code = payload?.code ?? "INTERNAL_001";
    this.status = status;
    this.details = payload?.details;
    this.requestId = payload?.request_id ?? null;
  }
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  retry?: boolean;
  admin?: boolean;
  signal?: AbortSignal;
}

async function readError(res: Response): Promise<ApiClientError> {
  try {
    const payload = (await res.json()) as { error?: ApiErrorPayload };
    return new ApiClientError(payload.error ?? null, res.status);
  } catch {
    return new ApiClientError(null, res.status);
  }
}

async function refresh(admin: boolean): Promise<boolean> {
  try {
    const res = await fetch(admin ? "/api/v1/admin/auth/refresh" : "/api/v1/auth/refresh", {
      method: "POST",
      credentials: "same-origin",
      headers: { "X-Requested-With": "XMLHttpRequest" },
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = options.method ?? "GET";
  const url = path.startsWith("/api/v1") ? path : `/api/v1${path}`;
  const headers: Record<string, string> = {
    "X-Requested-With": "XMLHttpRequest",
    Accept: "application/json",
  };
  let body: BodyInit | undefined;
  if (options.body !== undefined) {
    if (typeof FormData !== "undefined" && options.body instanceof FormData) {
      body = options.body;
    } else {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(options.body);
    }
  }
  const res = await fetch(url, {
    method,
    headers,
    body,
    credentials: "same-origin",
    signal: options.signal,
  }).catch(() => {
    throw new ApiClientError(
      {
        code: "NETWORK_001",
        message: "ارتباط با سرور برقرار نشد. اتصال اینترنت را بررسی کنید.",
        request_id: "",
      },
      0,
    );
  });
  if (res.status === 401 && options.retry !== false) {
    const ok = await refresh(Boolean(options.admin));
    if (ok) return request<T>(path, { ...options, retry: false });
  }
  if (!res.ok) throw await readError(res);
  if (res.status === 204) {
    await res.text().catch(() => "");
    return undefined as T;
  }
  return (await res.json()) as T;
}

export function apiFetch<T>(path: string, options: Omit<RequestOptions, "admin"> = {}): Promise<T> {
  return request<T>(path, options);
}

export function adminApiFetch<T>(path: string, options: Omit<RequestOptions, "admin"> = {}): Promise<T> {
  return request<T>(path, { ...options, admin: true });
}

export function messageOf(error: unknown): string {
  if (error instanceof ApiClientError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return "خطای غیرمنتظره؛ دوباره تلاش کنید.";
}

export function codeOf(error: unknown): string | null {
  return error instanceof ApiClientError ? error.code : null;
}

export function retryAfterOf(error: unknown): number | null {
  if (!(error instanceof ApiClientError)) return null;
  const raw = error.details?.retry_after_seconds;
  return typeof raw === "number" && Number.isFinite(raw) && raw > 0
    ? Math.ceil(raw)
    : null;
}

export function messageWithRetryOf(error: unknown): string {
  const base = messageOf(error);
  const wait = retryAfterOf(error);
  if (!wait) return base;
  const text =
    wait >= 60
      ? `${Math.ceil(wait / 60).toLocaleString("fa-IR")} دقیقه`
      : `${wait.toLocaleString("fa-IR")} ثانیه`;
  return `${base} (امکان تلاش دوباره تا ${text} دیگر)`;
}
