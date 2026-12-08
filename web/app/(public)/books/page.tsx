import type { Metadata } from "next";
import { LibraryBig } from "lucide-react";
import { Container } from "@/components/layout/container";
import { PageHeader } from "@/components/layout/page-header";
import { BookCard } from "@/components/domain/book-card";
import { BookFilters } from "@/components/domain/book-filters";
import { Pagination } from "@/components/common/pagination";
import { EmptyState } from "@/components/ui/empty-state";
import { LinkButton } from "@/components/common/link-button";
import { toPersianDigits } from "@/lib/format";
import { listCategories, listCities, listPublicBooks } from "@/lib/server/data";

export const metadata: Metadata = {
  title: "مرور کتاب‌ها",
  description: "کتاب‌های آمادهٔ امانت در تهران را جست‌وجو و فیلتر کنید.",
};

interface SearchParams {
  q?: string;
  city_id?: string;
  category_id?: string;
  condition?: string;
  availability?: string;
  sort?: string;
  page?: string;
}

export default async function BooksPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const page = Number(params.page) || 1;
  const result = await listPublicBooks({
    q: params.q,
    city_id: params.city_id ? Number(params.city_id) : undefined,
    category_id: params.category_id ? Number(params.category_id) : undefined,
    condition: params.condition,
    availability: params.availability,
    sort: params.sort,
    page,
    limit: 12,
  });
  const cities = await listCities();
  const categories = await listCategories();

  return (
    <Container className="flex flex-col gap-6 py-8 md:py-12">
      <PageHeader
        title="کتاب‌ها"
        description={`${toPersianDigits(result.meta.total)} کتاب با این مشخصات پیدا شد. همهٔ کتاب‌ها فیزیکی‌اند و حضوری تحویل می‌شوند.`}
        actions={
          <LinkButton href="/books/new" variant="secondary" size="sm">
            ثبت کتاب برای امانت
          </LinkButton>
        }
      />
      <BookFilters
        cities={cities}
        categories={categories}
        initial={{
          q: params.q,
          cityId: params.city_id,
          categoryId: params.category_id,
          condition: params.condition,
          availability: params.availability,
          sort: params.sort,
        }}
      />
      {result.data.length === 0 ? (
        <EmptyState
          icon={LibraryBig}
          title="کتابی با این مشخصات پیدا نشد"
          hint="فیلترها را تغییر دهید یا بعداً دوباره سر بزنید. می‌توانید کتاب خودتان را هم برای امانت ثبت کنید."
          action={<LinkButton href="/books">پاک‌کردن فیلترها</LinkButton>}
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {result.data.map((book) => (
              <BookCard key={book.id} book={book} />
            ))}
          </div>
          <Pagination
            page={result.meta.page}
            limit={result.meta.limit}
            total={result.meta.total}
            hasNext={result.meta.has_next}
            basePath="/books"
            params={{
              q: params.q,
              city_id: params.city_id,
              category_id: params.category_id,
              condition: params.condition,
              availability: params.availability,
              sort: params.sort,
            }}
          />
        </>
      )}
    </Container>
  );
}
