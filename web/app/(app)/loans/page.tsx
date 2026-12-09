import type { Metadata } from "next";
import Link from "next/link";
import { BookOpenCheck } from "lucide-react";
import { Container } from "@/components/layout/container";
import { PageHeader } from "@/components/layout/page-header";
import { LoanCard } from "@/components/domain/loan-card";
import { Pagination } from "@/components/common/pagination";
import { LinkButton } from "@/components/common/link-button";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { requireViewer } from "@/lib/server/auth";
import { listLoans } from "@/lib/server/data";

export const metadata: Metadata = { title: "امانت‌ها" };
export const dynamic = "force-dynamic";

const ROLE_OPTIONS = [
  { value: "all", label: "همه" },
  { value: "owner", label: "کتاب‌های من" },
  { value: "borrower", label: "کتاب‌های امانت‌گرفته" },
];

const STATUS_OPTIONS = [
  { value: "open", label: "در جریان" },
  { value: "completed", label: "تکمیل‌شده" },
  { value: "cancelled", label: "لغو/منقضی" },
  { value: "all", label: "همه" },
];

export default async function LoansPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string; status?: string; page?: string }>;
}) {
  const params = await searchParams;
  await requireViewer();
  const role =
    params.role === "owner" || params.role === "borrower" ? params.role : "all";
  const status = STATUS_OPTIONS.some((o) => o.value === params.status)
    ? params.status
    : "open";
  const pageNumber = Number(params.page) > 0 ? Number(params.page) : 1;
  const page = await listLoans({
    role: role === "all" ? undefined : role,
    status,
    page: pageNumber,
    limit: 20,
  });

  return (
    <Container size="reading">
      <PageHeader
        eyebrow="پیگیری"
        title="امانت‌ها"
        description="امانت‌های در جریان و سابقهٔ امانت‌های شما."
      />

      <form
        method="get"
        className="mt-6 mb-6 flex flex-wrap items-end gap-4 border-y border-border py-4"
        aria-label="فیلتر امانت‌ها"
      >
        <label className="flex min-w-40 flex-col gap-1">
          <span className="type-caption text-ink-muted">نقش من</span>
          <select
            name="role"
            defaultValue={role}
            className="type-body-sm h-11 rounded-sm border border-border bg-surface px-3 pe-7 text-ink focus:border-primary"
          >
            {ROLE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-40 flex-col gap-1">
          <span className="type-caption text-ink-muted">وضعیت</span>
          <select
            name="status"
            defaultValue={status}
            className="type-body-sm h-11 rounded-sm border border-border bg-surface px-3 pe-7 text-ink focus:border-primary"
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" variant="secondary" size="sm" className="h-11">
          اعمال فیلتر
        </Button>
        {role !== "all" || status !== "open" ? (
          <Link href="/loans" className="type-body-sm px-1 pb-3 text-ink-muted hover:text-ink">
            پاک‌کردن فیلترها
          </Link>
        ) : null}
      </form>

      {page.data.length === 0 ? (
        <EmptyState
          icon={BookOpenCheck}
          title="امانتی با این فیلتر وجود ندارد"
          hint="امانت‌ها پس از پذیرش درخواست و پرداخت هزینهٔ مشارکت ایجاد می‌شوند."
          action={
            <div className="flex gap-3">
              <LinkButton href="/books" size="sm">
                جست‌وجوی کتاب
              </LinkButton>
              <LinkButton href="/requests" variant="secondary" size="sm">
                درخواست‌ها
              </LinkButton>
            </div>
          }
        />
      ) : (
        <>
          <ul className="flex flex-col gap-4">
            {page.data.map((loan) => (
              <li key={loan.id}>
                <LoanCard loan={loan} />
              </li>
            ))}
          </ul>
          <Pagination
            page={page.meta.page}
            total={page.meta.total}
            limit={page.meta.limit}
            hasNext={page.meta.has_next}
            basePath="/loans"
            params={{ role, status }}
          />
        </>
      )}
    </Container>
  );
}
