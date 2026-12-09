import type { Metadata } from "next";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import {
  ArrowLeft,
  Bell,
  BookMarked,
  BookOpenCheck,
  Inbox,
  LibraryBig,
  Plus,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Stat } from "@/components/common/stat";
import { LinkButton } from "@/components/common/link-button";
import { RequestCard } from "@/components/domain/request-card";
import { LoanCard } from "@/components/domain/loan-card";
import { EmptyState } from "@/components/ui/empty-state";
import { Alert } from "@/components/ui/alert";
import { getMe, listLoans, listRequests, unreadCount } from "@/lib/server/data";
import { requireViewer } from "@/lib/server/auth";
import { toPersianDigits } from "@/lib/format";

export const metadata: Metadata = {
  title: "داشبورد",
};

export default async function DashboardPage() {
  await requireViewer("/dashboard");
  const me = await getMe();
  const openLoans = await listLoans({ status: "open", limit: 5 });
  const incoming = await listRequests({
    direction: "incoming",
    status: "pending",
    limit: 3,
  });
  const outgoing = await listRequests({
    direction: "outgoing",
    status: "pending",
    limit: 1,
  });
  const unread = await unreadCount();

  const awaitingPayment = openLoans.data.filter((loan) => loan.status === "awaiting_payment");
  const awaitingHandover = openLoans.data.filter((loan) => loan.status === "awaiting_handover");
  const active = openLoans.data.filter((loan) => loan.status === "active");
  const urgent = openLoans.data.filter((loan) => loan.next_action);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow="داشبورد"
        title={`سلام، ${me.display_name}`}
        description="وضعیت امانت‌ها، درخواست‌ها و کارهای امروز شما در یک نگاه."
        actions={
          <>
            <LinkButton href="/books/new" size="sm">
              <Plus aria-hidden className="size-4" />
              ثبت کتاب
            </LinkButton>
            <LinkButton href="/books" variant="secondary" size="sm">
              مرور کتاب‌ها
            </LinkButton>
          </>
        }
      />

      {me.status === "pending_profile" ? (
        <Alert tone="warning" title="پروفایل شما کامل نیست">
          برای ثبت کتاب و درخواست امانت، نام نمایشی و شهر خود را تکمیل کنید.
        </Alert>
      ) : null}

      <section
        aria-label="خلاصهٔ فعالیت"
        className="grid grid-cols-2 gap-x-6 gap-y-6 lg:grid-cols-4"
      >
        <Stat
          label="امانت‌های فعال"
          value={toPersianDigits(active.length)}
          hint="کتاب‌هایی که در دست شما یا دیگران است"
        />
        <Stat
          label="در انتظار پرداخت"
          value={toPersianDigits(awaitingPayment.length)}
          tone={awaitingPayment.length > 0 ? "warning" : "default"}
          hint="مهلت پرداخت ۲۴ ساعت است"
        />
        <Stat
          label="در انتظار تحویل"
          value={toPersianDigits(awaitingHandover.length)}
          hint="با کد تحویل ثبت می‌شود"
        />
        <Stat
          label="درخواست‌های دریافتی"
          value={toPersianDigits(incoming.meta.total)}
          tone={incoming.meta.total > 0 ? "warning" : "default"}
          hint="در انتظار پاسخ شما"
        />
      </section>

      {urgent.length > 0 ? (
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="type-h3 text-ink">اقدام لازم</h2>
            <Link href="/loans" className="type-body-sm text-primary-hover hover:underline">
              همهٔ امانت‌ها
            </Link>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {urgent.map((loan) => (
              <LoanCard key={loan.id} loan={loan} />
            ))}
          </div>
        </section>
      ) : null}

      <div className="grid gap-10 lg:grid-cols-[1.2fr_0.8fr]">
        <section className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="type-h3 text-ink">درخواست‌های دریافتی</h2>
            <Link
              href="/requests"
              className="type-body-sm text-primary-hover hover:underline"
            >
              همهٔ درخواست‌ها
            </Link>
          </div>
          {incoming.data.length > 0 ? (
            <div className="flex flex-col gap-4">
              {incoming.data.map((request) => (
                <RequestCard key={request.id} request={request} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Inbox}
              title="درخواست تازه‌ای ندارید"
              hint="وقتی کسی برای کتاب‌های شما درخواست بفرستد، اینجا می‌بینید."
              action={
                <LinkButton href="/my-books" variant="secondary" size="sm">
                  مدیریت کتاب‌های من
                </LinkButton>
              }
            />
          )}
        </section>

        <div className="flex flex-col gap-8">
          <section className="flex flex-col gap-2">
            <h2 className="type-h3 text-ink">میان‌بُرها</h2>
            <div className="flex flex-col border-y border-border">
              <Shortcut
                href="/my-books"
                icon={BookMarked}
                title="کتاب‌های من"
                hint="افزودن، ویرایش و توقف امانت‌دهی"
              />
              <Shortcut
                href="/chats"
                icon={BookOpenCheck}
                title="گفت‌وگوها"
                hint={
                  outgoing.meta.total > 0
                    ? "یک درخواست ارسالی در انتظار پاسخ دارید"
                    : "هماهنگی تحویل و بازگشت"
                }
              />
              <Shortcut
                href="/notifications"
                icon={Bell}
                title="اعلان‌ها"
                hint={
                  unread > 0
                    ? `${toPersianDigits(unread)} اعلان خوانده‌نشده`
                    : "همهٔ اعلان‌ها خوانده شده‌اند"
                }
              />
              <Shortcut
                href="/books"
                icon={LibraryBig}
                title="مرور کتاب‌ها"
                hint="کتاب تازه برای امانت پیدا کنید"
              />
            </div>
          </section>
          {openLoans.data.length === 0 ? (
            <section className="border border-border bg-surface-muted p-5">
              <p className="type-body font-medium text-ink">هنوز امانتی ندارید</p>
              <p className="type-body-sm mt-1 text-ink-muted">
                با «ثبت کتاب» اولین نسخه را برای امانت بگذارید یا از فهرست
                کتاب‌ها یک کتاب انتخاب کنید.
              </p>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function Shortcut({
  href,
  icon: Icon,
  title,
  hint,
}: {
  href: string;
  icon: LucideIcon;
  title: string;
  hint: string;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-3 border-t border-border py-3.5 first:border-t-0 hover:text-ink"
    >
      <Icon aria-hidden className="size-4 shrink-0 text-ink-subtle group-hover:text-primary" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="type-body-sm font-medium text-ink">{title}</span>
        <span className="type-caption truncate text-ink-muted">{hint}</span>
      </span>
      <ArrowLeft
        aria-hidden
        className="size-3.5 shrink-0 text-ink-subtle transition-transform group-hover:-translate-x-0.5"
      />
    </Link>
  );
}
