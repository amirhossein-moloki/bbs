"use client";

import { useState } from "react";
import { BookCover } from "@/components/common/book-cover";
import { cn } from "@/lib/cn";
import type { BookImage } from "@/lib/types";

export function BookGallery({
  title,
  images,
}: {
  title: string;
  images: BookImage[];
}) {
  const sorted = [...images].sort((a, b) => a.sort_order - b.sort_order);
  const [active, setActive] = useState(0);
  const current = sorted[active] ?? sorted[0];

  return (
    <div className="flex flex-col gap-3">
      <div className="mx-auto w-full max-w-[320px]">
        <BookCover title={title} src={current?.url ?? null} className="shadow-card" />
      </div>
      {sorted.length > 1 ? (
        <ul className="flex justify-center gap-2" aria-label="تصاویر کتاب">
          {sorted.map((image, index) => (
            <li key={image.id}>
              <button
                type="button"
                onClick={() => setActive(index)}
                aria-label={`نمایش تصویر ${index + 1}`}
                aria-current={index === active ? "true" : undefined}
                className={cn(
                  "w-16 overflow-hidden rounded-sm border-2",
                  index === active ? "border-primary" : "border-transparent",
                )}
              >
                <BookCover title={title} src={image.url} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
