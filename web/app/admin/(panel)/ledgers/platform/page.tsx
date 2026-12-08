import type { Metadata } from "next";
import { AdminLedgerView } from "@/components/admin/ledger-view";

export const metadata: Metadata = { title: "دفتر درآمد سکو" };
export const dynamic = "force-dynamic";

export default async function AdminPlatformLedgerPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; page?: string }>;
}) {
  const params = await searchParams;
  return <AdminLedgerView ledger="platform" searchParams={params} />;
}
