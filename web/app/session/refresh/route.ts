import { NextResponse, type NextRequest } from "next/server";
import { isMockMode } from "@/lib/server/api";
import {
  ACCESS_COOKIE,
  ACCESS_TTL_SECONDS,
  REFRESH_COOKIE,
  REFRESH_TTL_SECONDS,
  refreshUserSession,
} from "@/server/mock/auth";

function safeNext(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/dashboard";
  return value;
}

export async function GET(request: NextRequest) {
  const next = safeNext(request.nextUrl.searchParams.get("next"));
  if (isMockMode()) {
    const rt = request.cookies.get(REFRESH_COOKIE)?.value;
    try {
      const { tokens } = refreshUserSession(rt);
      const response = NextResponse.redirect(new URL(next, request.url));
      const secure = process.env.NODE_ENV === "production";
      response.cookies.set(ACCESS_COOKIE, tokens.access, {
        httpOnly: true,
        secure,
        sameSite: "lax",
        path: "/",
        maxAge: ACCESS_TTL_SECONDS,
      });
      response.cookies.set(REFRESH_COOKIE, tokens.refresh, {
        httpOnly: true,
        secure,
        sameSite: "lax",
        path: "/api/v1/auth",
        maxAge: REFRESH_TTL_SECONDS,
      });
      return response;
    } catch {
      return NextResponse.redirect(
        new URL(`/auth?next=${encodeURIComponent(next)}`, request.url),
      );
    }
  }

  const base = process.env.API_INTERNAL_URL ?? "http://127.0.0.1:8080";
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
