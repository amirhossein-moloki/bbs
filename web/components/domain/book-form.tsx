"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RadioGroup } from "@/components/ui/radio-group";
import { Select } from "@/components/ui/select";
import { SuggestInput } from "@/components/ui/suggest-input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { ApiClientError, apiFetch, codeOf, messageOf } from "@/lib/api/client";
import { imageFileError } from "@/lib/files";
import { formatNumber, toLatinDigits } from "@/lib/format";
import { conditionLabel } from "@/lib/status";
import type {
  BookCondition,
  BookDetail,
  BookImage,
  Category,
  City,
  NameSuggestion,
  WorkSuggestion,
} from "@/lib/types";

const CONDITIONS: BookCondition[] = ["new", "good", "fair", "damaged"];
const DURATIONS = [15, 30];

async function fetchNameSuggestions(
  kind: "authors" | "translators" | "publishers",
  q: string,
): Promise<NameSuggestion[]> {
  return apiFetch<NameSuggestion[]>(`/api/v1/references/${kind}?q=${encodeURIComponent(q)}`);
}

async function fetchWorkSuggestions(q: string): Promise<WorkSuggestion[]> {
  return apiFetch<WorkSuggestion[]>(`/api/v1/references/works?q=${encodeURIComponent(q)}`);
}

interface FieldErrors {
  title?: string;
  author?: string;
  translator?: string;
  publisher?: string;
  isbn?: string;
  description?: string;
  city?: string;
  category?: string;
  condition?: string;
  duration?: string;
  value?: string;
}

export function BookForm({
  mode,
  book,
  cities,
  categories,
  defaults,
}: {
  mode: "create" | "edit";
  book?: BookDetail;
  cities: City[];
  categories: Category[];
  defaults: { city_id: number; max_images: number; max_value_irr: number };
}) {
  const router = useRouter();
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState(book?.title ?? "");
  const [author, setAuthor] = useState(book?.author ?? "");
  const [translator, setTranslator] = useState(book?.translator ?? "");
  const [publisher, setPublisher] = useState(book?.publisher ?? "");
  const [isbn, setIsbn] = useState(book?.isbn ?? "");
  const [description, setDescription] = useState(book?.description ?? "");
  const [cityId, setCityId] = useState(String(book?.city_id ?? defaults.city_id));
  const [categoryId, setCategoryId] = useState(
    book?.category_id ? String(book.category_id) : "",
  );
  const [condition, setCondition] = useState<BookCondition>(book?.condition ?? "good");
  const [duration, setDuration] = useState(String(book?.duration_days ?? 30));
  const [estimatedValue, setEstimatedValue] = useState(
    book?.estimated_value_irr ? String(book.estimated_value_irr / 10) : "",
  );
  const [newImages, setNewImages] = useState<{ file: File; url: string }[]>([]);
  const [images, setImages] = useState(book?.images ?? []);
  const [imageBusy, setImageBusy] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [imageError, setImageError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const locked = Boolean(book?.active_loan_id);
  const hidden = book?.status === "hidden";

  function validate(): boolean {
    const next: FieldErrors = {};
    if (title.trim().length < 1 || title.trim().length > 120)
      next.title = "عنوان کتاب را بین ۱ تا ۱۲۰ نویسه وارد کنید.";
    if (author.trim().length < 1 || author.trim().length > 80)
      next.author = "نام نویسنده را بین ۱ تا ۸۰ نویسه وارد کنید.";
    if (translator.trim().length > 120)
      next.translator = "نام مترجم حداکثر ۱۲۰ نویسه است.";
    if (publisher.trim().length > 120)
      next.publisher = "نام ناشر حداکثر ۱۲۰ نویسه است.";
    if (isbn.trim() && !/^[0-9Xx][0-9Xx\-\s]{8,16}$/.test(isbn.trim()))
      next.isbn = "شابک را با رقم وارد کنید (۱۰ یا ۱۳ رقمی).";
    if (description.length > 1000)
      next.description = "توضیحات حداکثر ۱۰۰۰ نویسه است.";
    if (!cities.some((c) => String(c.id) === cityId)) next.city = "شهر را انتخاب کنید.";
    if (!categories.some((c) => String(c.id) === categoryId))
      next.category = "دسته‌بندی را انتخاب کنید.";
    const totalImages = mode === "create" ? newImages.length : images.length;
    setImageError(totalImages < 1 ? "حداقل یک تصویر از کتاب لازم است." : null);
    if (estimatedValue.trim()) {
      const toman = Number(toLatinDigits(estimatedValue).replace(/,/g, ""));
      if (!Number.isFinite(toman) || toman <= 0 || toman * 10 > defaults.max_value_irr) {
        next.value = "ارزش تقریبی باید مبلغی مثبت و کمتر از سقف مجاز باشد.";
      }
    }
    setErrors(next);
    return Object.keys(next).length === 0 && totalImages >= 1;
  }

  function applyServerError(error: unknown) {
    if (error instanceof ApiClientError) {
      const field = typeof error.details?.field === "string" ? error.details.field : null;
      if (field === "title") setErrors((e) => ({ ...e, title: error.message }));
      else if (field === "author") setErrors((e) => ({ ...e, author: error.message }));
      else if (field === "translator") setErrors((e) => ({ ...e, translator: error.message }));
      else if (field === "publisher") setErrors((e) => ({ ...e, publisher: error.message }));
      else if (field === "isbn") setErrors((e) => ({ ...e, isbn: error.message }));
      else if (field === "description") setErrors((e) => ({ ...e, description: error.message }));
      else if (field === "city_id") setErrors((e) => ({ ...e, city: error.message }));
      else if (field === "condition") setErrors((e) => ({ ...e, condition: error.message }));
      else if (field === "duration_days") setErrors((e) => ({ ...e, duration: error.message }));
      else if (field === "estimated_value_irr") setErrors((e) => ({ ...e, value: error.message }));
      if (codeOf(error) === "BOOK_002" || codeOf(error) === "BOOK_003") {
        setImageError(error.message);
        return;
      }
      if (field) return;
    }
    setFormError(messageOf(error));
  }

  async function addFiles(files: FileList | null) {
    if (!files?.length) return;
    setImageError(null);
    const list = Array.from(files);
    const current = mode === "create" ? newImages : images;
    if (current.length + list.length > defaults.max_images) {
      setImageError(`حداکثر ${formatNumber(defaults.max_images)} تصویر مجاز است.`);
      return;
    }
    if (mode === "create") {
      try {
        const entries = list.map((file) => {
          const fileError = imageFileError(file);
          if (fileError) throw new Error(fileError);
          return { file, url: URL.createObjectURL(file) };
        });
        setNewImages((prev) => [...prev, ...entries]);
      } catch (error) {
        setImageError(error instanceof Error ? error.message : "بارگذاری تصویر ناموفق بود.");
      } finally {
        if (fileRef.current) fileRef.current.value = "";
      }
      return;
    }
    if (!book) return;
    setImageBusy(true);
    try {
      let hasImages = images.length > 0;
      for (const file of list) {
        const fileError = imageFileError(file);
        if (fileError) {
          setImageError(fileError);
          break;
        }
        const form = new FormData();
        form.set("file", file);
        if (!hasImages) form.set("is_cover", "true");
        const uploaded = await apiFetch<BookImage>(`/api/v1/books/${book.id}/images`, {
          method: "POST",
          body: form,
        });
        hasImages = true;
        setImages((prev) => [...prev, uploaded]);
      }
      router.refresh();
    } catch (error) {
      applyServerError(error);
    } finally {
      setImageBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function removeImage(imageId: string) {
    if (!book) return;
    setImageError(null);
    setImageBusy(true);
    try {
      await apiFetch(`/api/v1/books/${book.id}/images/${imageId}`, {
        method: "DELETE",
      });
      setImages((prev) => prev.filter((image) => image.id !== imageId));
      router.refresh();
    } catch (error) {
      applyServerError(error);
    } finally {
      setImageBusy(false);
    }
  }

  async function submit() {
    setFormError(null);
    if (!validate()) return;
    setBusy(true);
    const toman = estimatedValue.trim()
      ? Number(toLatinDigits(estimatedValue).replace(/,/g, ""))
      : null;
    const body = {
      title: title.trim(),
      author: author.trim(),
      translator: translator.trim() || null,
      publisher: publisher.trim() || null,
      isbn: isbn.trim() || null,
      description: description.trim() || null,
      city_id: Number(cityId),
      category_id: Number(categoryId),
      condition,
      duration_days: Number(duration),
      estimated_value_irr: toman ? toman * 10 : null,
    };
    try {
      if (mode === "create") {
        const created = await apiFetch<BookDetail>("/api/v1/books", {
          method: "POST",
          body,
        });
        for (const [index, entry] of newImages.entries()) {
          const form = new FormData();
          form.set("file", entry.file);
          if (index === 0) form.set("is_cover", "true");
          await apiFetch(`/api/v1/books/${created.id}/images`, {
            method: "POST",
            body: form,
          });
        }
        toast({ title: "کتاب ثبت شد.", tone: "success" });
        router.push(`/books/${created.id}/detail-owner`);
        router.refresh();
      } else if (book) {
        await apiFetch<BookDetail>(`/api/v1/books/${book.id}`, {
          method: "PATCH",
          body,
        });
        toast({ title: "تغییرات ذخیره شد.", tone: "success" });
        router.push(`/books/${book.id}/detail-owner`);
        router.refresh();
      }
    } catch (error) {
      applyServerError(error);
      if (codeOf(error) === "BOOK_005" || codeOf(error) === "BOOK_004") {
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  const shownImages =
    mode === "create"
      ? newImages.map((image, index) => ({ id: `new-${index}`, url: image.url }))
      : images.map((image) => ({ id: image.id, url: image.url }));

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      {locked ? (
        <Alert tone="warning" title="ویرایش موقتاً ممکن نیست">
          این کتاب در یک امانت فعال است. پس از پایان امانت می‌توانید مشخصات را
          ویرایش کنید.
        </Alert>
      ) : null}
      {hidden ? (
        <Alert tone="danger" title="این کتاب توسط مدیر پنهان شده است">
          تا رفع مشکل، ویرایش و انتشار دوباره ممکن نیست. برای پیگیری با پشتیبانی
          در تماس باشید.
        </Alert>
      ) : null}
      {formError ? (
        <Alert tone="danger" title="ثبت نشد">
          {formError}
        </Alert>
      ) : null}

      <fieldset disabled={locked || hidden || busy} className="flex flex-col gap-6 disabled:opacity-70">
        <section aria-labelledby="book-specs" className="flex flex-col gap-4">
          <h2 id="book-specs" className="type-h3 text-ink">
            مشخصات کتاب
          </h2>
          <SuggestInput
            label="عنوان کتاب"
            value={title}
            maxLength={120}
            getSuggestions={fetchWorkSuggestions}
            itemLabel={(work) => `${work.title} — ${work.author}`}
            onPick={(work) => {
              setAuthor(work.author);
              setTranslator(work.translator ?? "");
              setPublisher(work.publisher ?? "");
              setIsbn(work.isbn ?? "");
            }}
            onValueChange={setTitle}
            error={errors.title}
            hint="در حال تایپ، کتاب‌های ثبت‌شده پیشنهاد می‌شوند؛ انتخاب اختیاری است."
            required
          />
          <SuggestInput
            label="نویسنده"
            value={author}
            maxLength={80}
            getSuggestions={(q) => fetchNameSuggestions("authors", q)}
            itemLabel={(item) => item.name}
            onValueChange={setAuthor}
            error={errors.author}
            required
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <SuggestInput
              label="مترجم (اختیاری)"
              value={translator}
              maxLength={120}
              getSuggestions={(q) => fetchNameSuggestions("translators", q)}
              itemLabel={(item) => item.name}
              onValueChange={setTranslator}
              error={errors.translator}
            />
            <SuggestInput
              label="ناشر (اختیاری)"
              value={publisher}
              maxLength={120}
              getSuggestions={(q) => fetchNameSuggestions("publishers", q)}
              itemLabel={(item) => item.name}
              onValueChange={setPublisher}
              error={errors.publisher}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="شابک (اختیاری)"
              dir="ltr"
              inputMode="numeric"
              placeholder="978-..."
              value={isbn}
              maxLength={17}
              onChange={(event) => setIsbn(event.target.value)}
              error={errors.isbn}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="شهر"
              value={cityId}
              onChange={(event) => setCityId(event.target.value)}
              options={cities.map((city) => ({
                value: String(city.id),
                label: city.name_fa,
              }))}
              error={errors.city}
            />
            <Select
              label="دسته‌بندی"
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
              options={categories.map((category) => ({
                value: String(category.id),
                label: category.name_fa,
              }))}
              error={errors.category}
            />
          </div>
        </section>

        <section aria-labelledby="book-condition" className="flex flex-col gap-4">
          <h2 id="book-condition" className="type-h3 text-ink">
            وضعیت و مدت امانت
          </h2>
          <Select
            label="وضعیت فیزیکی کتاب"
            value={condition}
            onChange={(event) => setCondition(event.target.value as BookCondition)}
            options={CONDITIONS.map((value) => ({
              value,
              label: conditionLabel(value),
            }))}
            error={errors.condition}
          />
          <RadioGroup
            legend="مدت پیش‌فرض امانت"
            name="duration_days"
            value={duration}
            onValueChange={setDuration}
            options={DURATIONS.map((days) => ({
              value: String(days),
              label: `${formatNumber(days)} روز`,
            }))}
            error={errors.duration}
            className="[&_label]:min-h-0 [&_label]:gap-2 [&_input]:size-4 sm:[&_label]:inline-flex sm:[&_label]:me-4"
          />
          <p className="type-caption text-ink-muted">
            موعد بازگشت بر اساس روز تحویل کتاب به امانت‌گیرنده محاسبه می‌شود.
          </p>
        </section>

        <section aria-labelledby="book-images" className="flex flex-col gap-3">
          <h2 id="book-images" className="type-h3 text-ink">
            تصاویر کتاب
          </h2>
          <p className="type-caption text-ink-muted">
            بین ۱ تا {formatNumber(defaults.max_images)} تصویر. اولین تصویر جلد
            کتاب است. JPEG، PNG یا WebP، حداکثر ۵ مگابایت.
          </p>
          {imageError ? <Alert tone="danger" title="تصاویر نامعتبر">{imageError}</Alert> : null}
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
            {shownImages.map((image) => (
              <div
                key={image.id}
                className="group relative aspect-[3/4] overflow-hidden rounded-sm border border-border bg-surface-muted"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- mock data URLs / user uploads */}
                <img src={image.url} alt="تصویر کتاب" className="size-full object-cover" />
                <button
                  type="button"
                  aria-label="حذف تصویر"
                  disabled={imageBusy}
                  onClick={() =>
                    mode === "create"
                      ? setNewImages((prev) =>
                          prev.filter((entry, index) => {
                            const keep = `new-${index}` !== image.id;
                            if (!keep) URL.revokeObjectURL(entry.url);
                            return keep;
                          }),
                        )
                      : void removeImage(image.id)
                  }
                  className="absolute end-1 top-1 inline-flex size-8 items-center justify-center rounded-pill bg-ink/70 text-white hover:bg-ink disabled:opacity-50"
                >
                  <X aria-hidden className="size-4" />
                </button>
                {image.id === shownImages[0]?.id ? (
                  <span className="type-caption absolute bottom-1 start-1 rounded-sm bg-surface/90 px-1.5 py-0.5 text-ink">
                    جلد
                  </span>
                ) : null}
              </div>
            ))}
            {shownImages.length < defaults.max_images ? (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={imageBusy}
                className="flex aspect-[3/4] flex-col items-center justify-center gap-1 rounded-sm border border-dashed border-border-strong bg-surface text-ink-muted hover:bg-surface-muted disabled:opacity-50"
              >
                {imageBusy ? (
                  <Loader2 aria-hidden className="size-5 animate-spin" />
                ) : (
                  <ImagePlus aria-hidden className="size-5" />
                )}
                <span className="type-caption">افزودن تصویر</span>
              </button>
            ) : null}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="sr-only"
            onChange={(event) => void addFiles(event.target.files)}
          />
        </section>

        <section aria-labelledby="book-description" className="flex flex-col gap-4">
          <h2 id="book-description" className="type-h3 text-ink">
            یادداشت و توضیحات
          </h2>
          <Textarea
            label="توضیحات (اختیاری)"
            value={description}
            maxLength={1000}
            onChange={(event) => setDescription(event.target.value)}
            hint="وضعیت کتاب، یادداشت‌ها یا نکات مهم برای امانت‌گیرنده."
            error={errors.description}
          />
        </section>

        <section aria-labelledby="book-value" className="flex flex-col gap-3">
          <h2 id="book-value" className="type-h3 text-ink">
            ارزش تقریبی (اختیاری)
          </h2>
          <div className="flex items-end gap-2">
            <div className="grow">
              <Input
                label="ارزش تقریبی کتاب"
                inputMode="numeric"
                placeholder="مثلاً ۳۰۰۰۰۰"
                value={estimatedValue}
                onChange={(event) => setEstimatedValue(event.target.value)}
                hint="به تومان؛ فقط برای مرجع شما و رسیدگی به اختلاف‌ها ثبت می‌شود."
                error={errors.value}
              />
            </div>
            <span className="type-body-sm pb-9 text-ink-muted">تومان</span>
          </div>
        </section>

        <div className="sticky bottom-16 z-sticky -mx-4 flex items-center justify-between gap-3 border-t border-border bg-background/95 px-4 py-3 backdrop-blur md:bottom-0">
          <Button
            type="button"
            variant="ghost"
            onClick={() => router.back()}
            disabled={busy}
          >
            انصراف
          </Button>
          <Button type="submit" loading={busy} disabled={locked || hidden || imageBusy}>
            {mode === "create" ? "ثبت کتاب" : "ذخیرهٔ تغییرات"}
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
