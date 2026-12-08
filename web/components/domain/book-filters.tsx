"use client";

import { useState } from "react";
import Link from "next/link";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/cn";
import { toPersianDigits } from "@/lib/format";

export interface BookFiltersProps {
  cities: { id: number; name_fa: string }[];
  categories: { id: number; name_fa: string }[];
  initial: {
    q?: string;
    cityId?: string;
    categoryId?: string;
    condition?: string;
    availability?: string;
    sort?: string;
  };
}

const conditions = [
  { value: "new", label: "نو" },
  { value: "good", label: "در وضعیت خوب" },
  { value: "fair", label: "قابل قبول" },
  { value: "damaged", label: "آسیب‌دیده" },
];

export function BookFilters({ cities, categories, initial }: BookFiltersProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2 md:hidden">
        <Button
          variant="secondary"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls="book-filters"
        >
          <SlidersHorizontal aria-hidden className="size-4" />
          فیلترها
        </Button>
        <span className="type-caption text-ink-muted">
          {open ? "فیلترها باز است" : "فیلترها بسته است"}
        </span>
      </div>
      <form
        id="book-filters"
        method="get"
        action="/books"
        className={cn(
          "grid gap-3 rounded-md border border-border bg-surface p-4 md:grid-cols-3 lg:grid-cols-6",
          !open && "hidden md:grid",
        )}
      >
        <div className="md:col-span-2">
          <Input
            label="جست‌وجو"
            name="q"
            type="search"
            defaultValue={initial.q}
            placeholder="عنوان یا نویسنده"
          />
        </div>
        <Select
          label="شهر"
          name="city_id"
          defaultValue={initial.cityId ?? ""}
          options={[
            { value: "", label: "همهٔ شهرها" },
            ...cities.map((city) => ({
              value: String(city.id),
              label: city.name_fa,
            })),
          ]}
        />
        <Select
          label="موضوع"
          name="category_id"
          defaultValue={initial.categoryId ?? ""}
          options={[
            { value: "", label: "همهٔ موضوع‌ها" },
            ...categories.map((category) => ({
              value: String(category.id),
              label: category.name_fa,
            })),
          ]}
        />
        <Select
          label="وضعیت کتاب"
          name="condition"
          defaultValue={initial.condition ?? ""}
          options={[
            { value: "", label: "همهٔ وضعیت‌ها" },
            ...conditions,
          ]}
        />
        <Select
          label="وضعیت امانت"
          name="availability"
          defaultValue={initial.availability ?? "available"}
          options={[
            { value: "available", label: "آمادهٔ امانت" },
            { value: "on_loan", label: "در امانت" },
            { value: "all", label: "همه" },
          ]}
        />
        <Select
          label="ترتیب"
          name="sort"
          defaultValue={initial.sort ?? "newest"}
          options={[
            { value: "newest", label: "تازه‌ترین" },
            { value: "oldest", label: "قدیمی‌ترین" },
            { value: "duration", label: "کوتاه‌ترین مدت امانت" },
            { value: "title", label: "الفبایی" },
          ]}
        />
        <div className="flex items-end gap-2 md:col-span-3 lg:col-span-6">
          <Button type="submit">اعمال فیلتر</Button>
          <Link
            href="/books"
            className="type-body-sm inline-flex h-11 items-center px-2 text-ink-muted underline underline-offset-4 hover:text-ink"
          >
            حذف فیلترها
          </Link>
          <span className="ms-auto hidden type-caption text-ink-muted md:block">
            {toPersianDigits(cities.length)} شهر ·{" "}
            {toPersianDigits(categories.length)} موضوع
          </span>
        </div>
      </form>
    </div>
  );
}
