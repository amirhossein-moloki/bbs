import { getViewer } from "@/lib/server/auth";
import { unreadCount } from "@/lib/server/data";
import type { AccountViewer } from "@/components/layout/account-menu";
import type { DbUser } from "@/server/mock/db";

export async function getShellViewer(): Promise<{
  user: DbUser | null;
  viewer: AccountViewer | null;
}> {
  const user = await getViewer();
  if (!user) return { user: null, viewer: null };
  let unread = 0;
  try {
    unread = await unreadCount();
  } catch {
    unread = 0;
  }
  return {
    user,
    viewer: {
      display_name: user.display_name,
      avatar_url: user.avatar_url,
      unread_notifications: unread,
    },
  };
}
