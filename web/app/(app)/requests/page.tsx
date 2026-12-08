import type { Metadata } from "next";
import Link from "next/link";
import { Container } from "@/components/layout/container";
import { PageHeader } from "@/components/layout/page-header";
import { RequestCard } from "@/components/domain/request-card";
import { requireViewer } from "@/lib/server/auth";
import { listRequests } from "@/lib/server/data";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "درخواست‌ها" };
export const dynamic = "force-dynamic";

export default async function RequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  const outgoing = tab === "outgoing";
  await requireViewer();
  const incomingPage = await listRequests({ direction: "incoming", limit: 100 });
  const outgoingPage = await listRequests({ direction: "outgoing", limit: 100 });
  const page = outgoing ? outgoingPage : incomingPage;
  const tabs = [
    {
      key: "incoming",
      label: `دریافتی${incomingPage.meta.total ? ` (${incomingPage.meta.total.toLocaleString("fa-IR")})` : ""}`,
      href: "/requests",
    },
    {
      key: "outgoing",
      label: `ارسالی${outgoingPage.meta.total ? ` (${outgoingPage.meta.total.toLocaleString("fa-IR")})` : ""}`,
      href: "/requests?tab=outgoing",
    },
  ];

  return (
    <Container size="reading">
      <PageHeader
        title="درخواست‌ها"
        description="درخواست‌های امانتی که دریافت یا ارسال کرده‌اید."
      />

      <div
        role="tablist"
        aria-label="نوع درخواست"
        className="mb-4 flex gap-1 border-b border-border"
      >
        {tabs.map((item) => {
          const active = outgoing
            ? item.key === "outgoing"
            : item.key === "incoming";
          return (
            <Link
              key={item.key}
              role="tab"
              aria-selected={active}
              href={item.href}
              className={cn(
                "type-body-sm -mb-px border-b-2 px-4 py-2",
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

      {page.data.length === 0 ? (
        <div className="rounded-md border border-dashed border-border p-8 text-center">
          <p className="type-body text-ink">
            {outgoing
              ? "درخواست ارسالی ندارید."
              : "درخواست دریافتی ندارید."}
          </p>
          <p className="type-caption mt-1 text-ink-muted">
            {outgoing
              ? "برای امانت کتاب، از صفحهٔ کتاب‌ها درخواست ثبت کنید."
              : "وقتی کسی برای کتاب‌های شما درخواست امانت ثبت کند، اینجا نمایش داده می‌شود."}
          </p>
          {outgoing ? (
            <Link
              href="/books"
              className="type-body-sm mt-4 inline-block text-primary-hover hover:underline"
            >
              جست‌وجوی کتاب
            </Link>
          ) : null}
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {page.data.map((request) => (
            <li key={request.id}>
              <RequestCard
                request={request}
                canAccept={request.role === "owner" && request.status === "pending"}
                canReject={request.role === "owner" && request.status === "pending"}
                canCancel={request.role === "borrower" && request.status === "pending"}
              />
            </li>
          ))}
        </ul>
      )}
    </Container>
  );
}
