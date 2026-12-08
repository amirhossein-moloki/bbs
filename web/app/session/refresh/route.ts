import { NextResponse, type NextRequest } from "next/server";

const base = process.env.API_INTERNAL_URL ?? "http://127.0.0.1:8080";

function safeNext(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/dashboard";
  return value;
}

export async function GET(request: NextRequest) {
  const next = safeNext(request.nextUrl.searchParams.get("next"));
  const cookie = request.headers.get("cookie") ?? "";
  const res = await fetch(`${base}/api/v1/auth/refresh`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "X-Requested-With": "XMLHttpRequest",
      Origin: request.nextUrl.origin,
      Cookie: cookie,
    },
  }).catch(() => null);

  const ok = res?.status === 200;
  const response = NextResponse.redirect(
    new URL(ok ? next : `/auth?next=${encodeURIComponent(next)}`, request.url),
  );
  if (res) {
    for (const header of res.headers.getSetCookie()) {
      response.headers.append("set-cookie", header);
    }
  }
  return response;
}
