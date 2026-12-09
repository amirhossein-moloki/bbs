import type { Metadata } from "next";
import Link from "next/link";
import { Container } from "@/components/layout/container";
import { PageHeader } from "@/components/layout/page-header";
import { NotificationsList } from "@/components/domain/notifications-list";
import { requireViewer } from "@/lib/server/auth";
import { listNotifications, unreadCount } from "@/lib/server/data";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "اطلاعیه‌ها" };
export const dynamic = "force-dynamic";

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  await requireViewer();
  const unreadOnly = tab === "unread";
  const page = await listNotifications({
    unread: unreadOnly ? "true" : undefined,
    limit: 50,
  });
  const unread = await unreadCount();

  return (
    <Container size="reading">
      <PageHeader
        eyebrow="رویدادها"
        title="اطلاعیه‌ها"
        description="رویدادهای درخواست‌ها، امانت‌ها، کدها و اختلاف‌های شما."
      />

      <div role="tablist" aria-label="فیلتر اطلاعیه‌ها" className="mt-6 mb-5 flex gap-1 border-b border-border">
        {[
          { key: "all", label: "همه", href: "/notifications" },
          {
            key: "unread",
            label: `خوانده‌نشده${unread ? ` (${unread.toLocaleString("fa-IR")})` : ""}`,
            href: "/notifications?tab=unread",
          },
        ].map((item) => {
          const active = unreadOnly ? item.key === "unread" : item.key === "all";
          return (
            <Link
              key={item.key}
              role="tab"
              aria-selected={active}
              href={item.href}
              className={cn(
                "type-body-sm -mb-px border-b-2 px-3 py-2",
                active
                  ? "border-primary font-medium text-primary-hover"
                  : "border-transparent text-ink-muted hover:text-ink",
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </div>

      <NotificationsList notifications={page.data} unreadOnly={unreadOnly} />
    </Container>
  );
}
