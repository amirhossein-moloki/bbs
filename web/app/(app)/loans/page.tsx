import type { Metadata } from "next";
import Link from "next/link";
import { Container } from "@/components/layout/container";
import { PageHeader } from "@/components/layout/page-header";
import { LoanCard } from "@/components/domain/loan-card";
import { Pagination } from "@/components/common/pagination";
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
        title="امانت‌ها"
        description="امانت‌های در جریان و سابقهٔ امانت‌های شما."
      />

      <form
        method="get"
        className="mb-5 flex flex-wrap items-end gap-3 rounded-md border border-border bg-surface p-3"
        aria-label="فیلتر امانت‌ها"
      >
        <label className="flex min-w-40 flex-col gap-1">
          <span className="type-caption text-ink-muted">نقش من</span>
          <select
            name="role"
            defaultValue={role}
            className="type-body-sm h-10 rounded-sm border border-border bg-surface px-2 pe-6 text-ink"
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
            className="type-body-sm h-10 rounded-sm border border-border bg-surface px-2 pe-6 text-ink"
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" variant="secondary" size="sm">
          اعمال فیلتر
        </Button>
        {role !== "all" || status !== "open" ? (
          <Link href="/loans" className="type-body-sm pb-2 text-ink-muted hover:text-ink">
            پاک‌کردن فیلترها
          </Link>
        ) : null}
      </form>

      {page.data.length === 0 ? (
        <div className="rounded-md border border-dashed border-border p-8 text-center">
          <p className="type-body text-ink">امانتی با این فیلتر وجود ندارد.</p>
          <p className="type-caption mt-1 text-ink-muted">
            امانت‌ها پس از پذیرش درخواست و پرداخت هزینهٔ مشارکت ایجاد می‌شوند.
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <Link href="/books" className="type-body-sm text-primary-hover hover:underline">
              جست‌وجوی کتاب
            </Link>
            <Link href="/requests" className="type-body-sm text-primary-hover hover:underline">
              درخواست‌ها
            </Link>
          </div>
        </div>
      ) : (
        <>
          <ul className="flex flex-col gap-3">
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
