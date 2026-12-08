import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Container } from "@/components/layout/container";
import { PageHeader } from "@/components/layout/page-header";
import { BookForm } from "@/components/domain/book-form";
import { requireViewer } from "@/lib/server/auth";
import { getBookDetail, listCategories, listCities } from "@/lib/server/data";

export const metadata: Metadata = { title: "ویرایش کتاب" };
export const dynamic = "force-dynamic";

export default async function EditBookPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireViewer();
  const book = await getBookDetail(id);
  if (!book.is_owner) redirect("/forbidden");
  const cities = await listCities();
  const categories = await listCategories();

  return (
    <Container size="form">
      <PageHeader
        title="ویرایش کتاب"
        description={book.title}
        actions={
          <Link
            href={`/books/${book.id}/detail-owner`}
            className="type-body-sm text-ink-muted hover:text-ink"
          >
            بازگشت به صفحهٔ کتاب
          </Link>
        }
      />
      <BookForm
        mode="edit"
        book={book}
        cities={cities}
        categories={categories}
        defaults={{ city_id: book.city_id, max_images: 3, max_value_irr: 1_000_000_000 }}
      />
    </Container>
  );
}
