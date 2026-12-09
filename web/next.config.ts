import type { NextConfig } from "next";

const switched = [
  "/api/v1/auth/:path*",
  "/api/v1/me",
  "/api/v1/me/avatar",
  "/api/v1/me/profile",
  "/api/v1/me/books",
  "/api/v1/me/requests",
  "/api/v1/me/incoming-requests",
  "/api/v1/me/loans",
  "/api/v1/cities",
  "/api/v1/categories",
  "/api/v1/settings/public",
  "/api/v1/references/:path*",
  "/api/v1/books",
  "/api/v1/books/:path*",
  "/api/v1/requests/:path*",
  "/api/v1/loans/:path*",
  "/api/v1/payments/:path*",
  "/api/v1/conversations",
  "/api/v1/conversations/:path*",
  "/api/v1/messages/:path*",
  "/api/v1/notifications",
  "/api/v1/notifications/:path*",
  "/api/v1/users/:path*",
  "/api/v1/admin/auth/:path*",
  "/api/v1/admin/me",
  "/api/v1/admin/admins",
  "/api/v1/admin/admins/:path*",
  "/api/v1/admin/users",
  "/api/v1/admin/users/:path*",
  "/api/v1/openapi.yaml",
  "/api/v1/openapi.yml",
  "/api/v1/docs",
  "/api/v1/docs/:path*",
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async rewrites() {
    if (process.env.BSS_API_MODE?.trim().toLowerCase() === "mock") {
      return { beforeFiles: [], afterFiles: [], fallback: [] };
    }
    const api = process.env.API_INTERNAL_URL ?? "http://127.0.0.1:8080";
    return {
      beforeFiles: switched.map((source) => ({
        source,
        destination: `${api}${source}`,
      })),
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
