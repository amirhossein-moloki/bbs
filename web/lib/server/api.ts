import { cookies, headers } from "next/headers";

export type ApiMode = "api" | "mock";

/** Returns the active frontend data source mode from `BSS_API_MODE`. */
export function apiMode(): ApiMode {
  return process.env.BSS_API_MODE?.trim().toLowerCase() === "mock" ? "mock" : "api";
}

/** Convenience helper checking whether standalone Next mock mode is enabled. */
export function isMockMode(): boolean {
  return apiMode() === "mock";
}

export class ServerApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ServerApiError";
    this.status = status;
    this.code = code;
  }
}

export async function apiServer<T>(path: string): Promise<T> {
  const base = process.env.API_INTERNAL_URL ?? "http://127.0.0.1:8080";
  const [jar, incoming] = await Promise.all([cookies(), headers()]);
  const cookie = jar
    .getAll()
    .map((item) => `${item.name}=${item.value}`)
    .join("; ");
  const forwardHeaders: Record<string, string> = {
    Accept: "application/json",
    Cookie: cookie,
  };
  const forwardedFor = incoming.get("x-forwarded-for");
  const realIp = incoming.get("x-real-ip");
  if (forwardedFor) forwardHeaders["x-forwarded-for"] = forwardedFor;
  if (realIp) forwardHeaders["x-real-ip"] = realIp;
  const res = await fetch(`${base}/api/v1${path}`, {
    headers: forwardHeaders,
    cache: "no-store",
  });
  if (!res.ok) {
    let code = "INTERNAL_001";
    let message = "خطای غیرمنتظره؛ دوباره تلاش کنید.";
    try {
      const payload = (await res.json()) as { error?: { code?: string; message?: string } };
      code = payload.error?.code ?? code;
      message = payload.error?.message ?? message;
    } catch {
      // Non-JSON error body.
    }
    throw new ServerApiError(res.status, code, message);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
