import type { Metadata } from "next";
import Link from "next/link";
import { Container } from "@/components/layout/container";
import { PageHeader } from "@/components/layout/page-header";
import { BookForm } from "@/components/domain/book-form";
import { requireViewer } from "@/lib/server/auth";
import { getMe, listCategories, listCities } from "@/lib/server/data";

export const metadata: Metadata = { title: "ثبت کتاب" };
export const dynamic = "force-dynamic";

export default async function NewBookPage() {
  await requireViewer();
  const me = await getMe();
  const cities = await listCities();
  const categories = await listCategories();

  return (
    <Container size="form">
      <PageHeader
        title="ثبت کتاب"
        description="مشخصات کتاب را وارد کنید تا برای امانت به دیگران نمایش داده شود."
        actions={
          <Link href="/my-books" className="type-body-sm text-ink-muted hover:text-ink">
            بازگشت به کتاب‌های من
          </Link>
        }
      />
      <BookForm
        mode="create"
        cities={cities}
        categories={categories}
        defaults={{ city_id: me.city.id, max_images: 3, max_value_irr: 1_000_000_000 }}
      />
    </Container>
  );
}
