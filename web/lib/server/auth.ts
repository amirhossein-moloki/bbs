import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { DbAdmin, DbUser } from "@/server/mock/db";
import {
  ACCESS_COOKIE,
  ADMIN_ACCESS_COOKIE,
  resolveAdminSession,
  resolveUserSession,
} from "@/server/mock/auth";
import { can, type AdminCapability } from "@/server/mock/admin";
import { apiServer, isMockMode } from "@/lib/server/api";
import { safeNextPath } from "@/lib/validation";
import type { AdminRole, UserMe } from "@/lib/types";

function toViewer(me: UserMe): DbUser {
  return {
    id: me.id,
    phone: me.phone,
    display_name: me.display_name,
    avatar_url: me.avatar_url,
    bio: me.bio,
    city_id: me.city?.id ?? 1,
    status: me.status,
    joined_at: me.joined_at,
    stats: {
      completed_loans: me.stats.completed_loans,
      on_time_returns: me.stats.on_time_returns,
      late_returns: me.stats.late_returns,
      damages: me.stats.damages,
      lost: me.stats.lost,
    },
  };
}

export async function getViewer(): Promise<DbUser | null> {
  const jar = await cookies();
  const at = jar.get(ACCESS_COOKIE)?.value;
  if (!at) return null;
  if (isMockMode()) return resolveUserSession(at);
  try {
    return toViewer(await apiServer<UserMe>("/me"));
  } catch {
    return null;
  }
}

export async function requireViewer(next?: string): Promise<DbUser> {
  const user = await getViewer();
  if (user) return user;
  const target = safeNextPath(
    next ?? (await headers()).get("x-pathname"),
    "/dashboard",
  );
  const jar = await cookies();
  if (jar.get("bss_rt")) {
    redirect(`/session/refresh?next=${encodeURIComponent(target)}`);
  }
  redirect(`/auth?next=${encodeURIComponent(target)}`);
}

export async function getAdmin(): Promise<DbAdmin | null> {
  const jar = await cookies();
  const adminAt = jar.get(ADMIN_ACCESS_COOKIE)?.value;
  if (!adminAt) return null;
  if (isMockMode()) return resolveAdminSession(adminAt);
  try {
    const me = await apiServer<{ id: string; name: string; role: AdminRole }>("/admin/me");
    return { id: me.id, name: me.name, phone: "", role: me.role };
  } catch {
    return null;
  }
}

export async function requireAdmin(capability?: AdminCapability): Promise<DbAdmin> {
  const admin = await getAdmin();
  if (!admin) {
    const path = safeNextPath((await headers()).get("x-pathname"), "/admin");
    const target =
      path.startsWith("/admin") && path !== "/admin/login" && path !== "/admin"
        ? `/admin/login?next=${encodeURIComponent(path)}`
        : "/admin/login";
    redirect(target);
  }
  if (capability && !can(admin, capability)) redirect("/forbidden?from=admin");
  return admin;
}
