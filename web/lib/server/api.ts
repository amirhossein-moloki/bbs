import { cookies } from "next/headers";

const base = process.env.API_INTERNAL_URL ?? "http://127.0.0.1:8080";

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
  const jar = await cookies();
  const cookie = jar
    .getAll()
    .map((item) => `${item.name}=${item.value}`)
    .join("; ");
  const res = await fetch(`${base}/api/v1${path}`, {
    headers: { Accept: "application/json", Cookie: cookie },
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
