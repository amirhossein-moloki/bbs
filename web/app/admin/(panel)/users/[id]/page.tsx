import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Phone, PhoneOff } from "lucide-react";
import { AdminPromoteUserAction } from "@/components/admin/admin-promote-user-action";
import { AdminUserSuspendAction } from "@/components/admin/admin-user-suspend-action";
import { StatusBadge } from "@/components/domain/status-badge";
import { JalaliDate } from "@/components/format/jalali-date";
import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Stat } from "@/components/common/stat";
import { ServerApiError } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/auth";
import { getAdminUserDetail } from "@/lib/server/data";
import { status } from "@/lib/status";

export const metadata: Metadata = { title: "جزئیات کاربر" };
export const dynamic = "force-dynamic";

export default async function AdminUserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const admin = await requireAdmin("users");
  const { id } = await params;
  let user;
  try {
    user = await getAdminUserDetail(id);
  } catch (error) {
    if (error instanceof ServerApiError && error.status === 404) notFound();
    throw error;
  }
  const suspended = user.status === "suspended";
  const isFullAdmin = admin.role === "admin";

  return (
    <div className="flex flex-col gap-6">
      <Link href="/admin/users" className="type-body-sm inline-flex items-center gap-1 text-ink-muted hover:text-ink">
        <ArrowRight aria-hidden className="size-4" />
        بازگشت به فهرست کاربران
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <Avatar name={user.display_name} size="lg" />
          <div className="flex flex-col gap-1">
            <p className="eyebrow">حساب کاربری</p>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="type-h1 text-ink">{user.display_name}</h1>
              <StatusBadge meta={status.user(user.status)} />
            </div>
            <p className="type-body-sm text-ink-muted">
              {user.city.name_fa} · عضو از <JalaliDate value={user.joined_at} style="long" />
            </p>
            <p className="type-caption text-ink-subtle" dir="ltr">
              {user.id}
            </p>
          </div>
        </div>
        {isFullAdmin ? (
          <div className="flex flex-wrap items-start gap-3">
            <AdminPromoteUserAction
              userId={user.id}
              displayName={user.display_name}
              userStatus={user.status}
              adminAccount={user.admin_account ?? null}
              isSelf={user.admin_account?.id === admin.id}
            />
            {user.status !== "deactivated" ? (
              <AdminUserSuspendAction userId={user.id} suspended={suspended} />
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="امانت‌های تکمیل‌شده" value={user.stats.completed_loans.toLocaleString("fa-IR")} />
        <Stat label="بازگشت به‌موقع" value={user.stats.on_time_returns.toLocaleString("fa-IR")} tone="success" />
        <Stat label="بازگشت دیرهنگام" value={user.stats.late_returns.toLocaleString("fa-IR")} tone="warning" />
        <Stat
          label="میانگین امتیاز"
          value={user.stats.avg_rating ? user.stats.avg_rating.toLocaleString("fa-IR") : "بدون امتیاز"}
          hint={`${user.stats.rating_count.toLocaleString("fa-IR")} امتیاز`}
        />
      </div>

      <section className="flex flex-col gap-2 border-y border-border py-4">
        <div className="flex flex-wrap items-center gap-2">
          {isFullAdmin ? (
            <Phone aria-hidden className="size-4 text-ink-muted" />
          ) : (
            <PhoneOff aria-hidden className="size-4 text-ink-muted" />
          )}
          <h2 className="type-label text-ink">شمارهٔ تماس</h2>
        </div>
        <p className="type-body-sm text-ink" dir="ltr">
          {isFullAdmin ? user.phone : user.phone_masked}
        </p>
        <p className="type-caption text-ink-muted">
          {isFullAdmin
            ? "شمارهٔ کامل برای نقش مدیر کل قابل مشاهده است؛ در فهرست‌ها و گزارش ممیزی همیشه به‌صورت ماسک‌شده ثبت می‌شود."
            : "بر اساس ماتریس دسترسی، شمارهٔ تماس برای نقش شما به‌صورت ماسک‌شده نمایش داده می‌شود."}
        </p>
        {user.bio ? <p className="type-body-sm text-ink-muted">{user.bio}</p> : null}
      </section>

      {suspended ? (
        <Alert tone="warning" title="این کاربر در حال حاضر مسدود است">
          تا زمان برداشتن مسدودی، امکان ورود این کاربر به سامانه مسدود است.
          {user.suspended_reason ? ` دلیل: ${user.suspended_reason}` : ""}
        </Alert>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="type-label text-ink">آخرین امانت‌ها</h2>
        {user.loans.length === 0 ? (
          <p className="type-body-sm text-ink-muted">هنوز امانتی ثبت نشده است.</p>
        ) : (
          <ul className="divide-y divide-border border-y border-border">
            {user.loans.map((loan) => (
              <li key={loan.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <div className="flex flex-col gap-0.5">
                  <Link href={`/admin/loans/${loan.id}`} className="type-body-sm font-medium text-ink hover:underline">
                    {loan.book_title}
                  </Link>
                  <span className="type-caption text-ink-muted">
                    <JalaliDate value={loan.created_at} style="short" />
                  </span>
                </div>
                <StatusBadge meta={status.loan(loan.status)} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="type-label text-ink">اختلاف‌ها</h2>
        {user.disputes.length === 0 ? (
          <p className="type-body-sm text-ink-muted">اختلافی برای امانت‌های این کاربر ثبت نشده است.</p>
        ) : (
          <ul className="divide-y divide-border border-y border-border">
            {user.disputes.map((dispute) => (
              <li key={dispute.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/admin/disputes/${dispute.id}`}
                    className="type-body-sm font-medium text-ink hover:underline"
                  >
                    اختلاف {dispute.id}
                  </Link>
                  <StatusBadge meta={status.disputeType(dispute.type)} />
                </div>
                <StatusBadge meta={status.dispute(dispute.status)} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
