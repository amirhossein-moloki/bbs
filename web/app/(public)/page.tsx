import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpenCheck,
  Handshake,
  Receipt,
  Search,
  ShieldCheck,
  Plus,
} from "lucide-react";
import { Container } from "@/components/layout/container";
import { BookCard } from "@/components/domain/book-card";
import { BookCover } from "@/components/common/book-cover";
import { LinkButton } from "@/components/common/link-button";
import { buttonVariants } from "@/components/ui/button";
import { Money } from "@/components/format/money";
import { toPersianDigits } from "@/lib/format";
import { cn } from "@/lib/cn";
import { getPublicSettings, listPublicBooks } from "@/lib/server/data";

export const metadata: Metadata = {
  title: "کتابخانهٔ آرام — امانت کتاب در تهران",
  description:
    "کتاب‌هایت را به هم‌شهری‌ها امانت بده یا کتاب بخوان؛ با هزینهٔ ثابت و شفاف مشارکت و صندوق جبران خسارت.",
};
export const dynamic = "force-dynamic";

const steps = [
  {
    icon: Search,
    title: "کتاب را پیدا کن",
    body: "در فهرست کتاب‌های شهرت جست‌وجو کن؛ از دسته، شهر و وضعیت کتاب تا عنوان و نویسنده.",
  },
  {
    icon: Handshake,
    title: "درخواست بده و هماهنگ کن",
    body: "درخواست امانت می‌فرستی و در گفت‌وگو زمان و محل تحویل را با صاحب کتاب هماهنگ می‌کنید.",
  },
  {
    icon: BookOpenCheck,
    title: "تحویل بگیر و بازگردان",
    body: "تحویل با کد شش‌رقمی ثبت می‌شود و بازگشت هم با کد تأیید؛ مسئولیت هر طرف روشن است.",
  },
];

const trustItems = [
  {
    title: "صندوق، نه شرکت بیمه",
    body: "در صورت آسیب یا مفقودی، بررسی‌کنندهٔ اختلاف بر اساس شواهد تصمیم می‌گیرد؛ جبران فقط تا سقف مصوب و از صندوق انجام می‌شود.",
  },
  {
    title: "کدهای تحویل و بازگشت",
    body: "هر تحویل و بازگشت با کد شش‌رقمی ثبت می‌شود تا زمان و مسئولیت هر مرحله قابل استناد باشد.",
  },
  {
    title: "حریم خصوصی شماره",
    body: "شمارهٔ تماس در صفحه‌های عمومی نمایش داده نمی‌شود و فقط در همان امانت و با انتخاب خودتان به اشتراک گذاشته می‌شود.",
  },
];

export default async function HomePage() {
  const latest = await listPublicBooks({ limit: 5, sort: "newest" });
  const settings = await getPublicSettings();
  const shelf = latest.data.slice(0, 3);

  return (
    <>
      <section className="border-b border-border bg-surface">
        <Container className="grid items-center gap-12 py-12 md:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:pt-24">
          <div className="flex flex-col items-start gap-6">
            <p className="eyebrow">امانت کتاب میان هم‌شهری‌ها</p>
            <h1 className="type-display max-w-[14ch] text-ink">
              قفسهٔ شهر، برای همه.
            </h1>
            <p className="type-lead max-w-xl text-ink-muted">
              آرام یک بازارچهٔ امانت کتاب است، نه فروشگاه. امانت گرفتن فقط یک
              هزینهٔ ثابت مشارکت دارد و همهٔ قواعد تحویل، بازگشت و اختلاف از
              پیش روشن است.
            </p>
            <form
              action="/books"
              role="search"
              className="flex w-full max-w-xl flex-col gap-2 border border-border bg-surface p-2 focus-within:border-border-strong sm:flex-row sm:items-center"
            >
              <label htmlFor="home-search" className="sr-only">
                جست‌وجوی کتاب
              </label>
              <div className="relative flex-1">
                <Search
                  aria-hidden
                  className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-ink-subtle"
                />
                <input
                  id="home-search"
                  name="q"
                  type="search"
                  placeholder="عنوان کتاب یا نام نویسنده…"
                  className="type-body h-11 w-full bg-transparent ps-9 pe-2 text-ink placeholder:text-ink-subtle"
                />
              </div>
              <button
                type="submit"
                className={cn(buttonVariants({ size: "md" }), "sm:w-auto")}
              >
                جست‌وجو
              </button>
            </form>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 type-caption text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck aria-hidden className="size-4 text-success" />
                صندوق جبران خسارت
              </span>
              <span className="hidden h-3 w-px bg-border-strong sm:block" aria-hidden />
              <span>
                هزینهٔ ثابت امانت:{" "}
                <Money irr={settings.participation_amount_irr} />
              </span>
            </div>
          </div>

          {shelf.length > 0 ? (
            <div className="flex flex-col gap-5">
              <div className="grid grid-cols-2 items-stretch gap-3 sm:grid-cols-3 sm:gap-4">
                {shelf.map((book) => (
                  <Link
                    key={book.id}
                    href={`/books/${book.id}`}
                    className="group flex min-w-0 flex-col gap-2.5"
                  >
                    <BookCover
                      title={book.title}
                      src={book.cover_url}
                      className="shadow-card"
                    />
                    <span className="min-w-0">
                      <span className="block truncate type-label text-ink group-hover:text-primary-hover">
                        {book.title}
                      </span>
                      <span className="block truncate type-caption text-ink-subtle">
                        {book.author}
                      </span>
                    </span>
                  </Link>
                ))}
                {shelf.length < 3 ? (
                  <Link
                    href="/books/new"
                    className={cn(
                      "flex flex-col justify-between border border-border bg-surface-muted p-4 hover:border-primary/50",
                      shelf.length === 1 ? "sm:col-span-2" : "col-span-1",
                    )}
                  >
                    <span className="flex size-8 items-center justify-center rounded-full border border-border bg-surface text-primary">
                      <Plus aria-hidden className="size-4" />
                    </span>
                    <span className="flex flex-col gap-1">
                      <span className="type-label text-ink">
                        کتابخانه از قفسهٔ تو شروع می‌شود
                      </span>
                      <span className="type-caption inline-flex items-center gap-1 text-ink-muted">
                        کتابت را برای امانت ثبت کن
                        <ArrowLeft aria-hidden className="size-3.5" />
                      </span>
                    </span>
                  </Link>
                ) : null}
              </div>
              <div className="flex items-center justify-between gap-4 border-t border-border pt-3">
                <p className="min-w-0 truncate type-caption text-ink-subtle">
                  تازه‌ترین‌ها از قفسهٔ همسایه‌ها
                </p>
                <Link
                  href="/books"
                  className="shrink-0 type-caption inline-flex items-center gap-1 font-medium text-primary-hover hover:text-ink"
                >
                  همهٔ کتاب‌ها
                  <ArrowLeft aria-hidden className="size-3.5" />
                </Link>
              </div>
            </div>
          ) : (
            <BookCover
              title="اولین کتاب شهر، کتاب تو باشد"
              className="mx-auto max-w-[220px] shadow-card"
            />
          )}
        </Container>
      </section>

      <section className="py-14 md:py-20">
        <Container className="flex flex-col gap-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-3">
              <p className="eyebrow">فرایند امانت</p>
              <h2 className="type-h2 text-ink">سه گام تا اولین امانت</h2>
            </div>
            <Link
              href="/how-it-works"
              className="type-body-sm inline-flex items-center gap-1 text-primary-hover underline underline-offset-4 hover:text-ink"
            >
              جزئیات کامل فرایند و قواعد
              <ArrowLeft aria-hidden className="size-4" />
            </Link>
          </div>
          <ol className="grid gap-10 border-t border-border pt-8 md:grid-cols-3 md:gap-12">
            {steps.map((step, index) => (
              <li key={step.title} className="flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <span
                    aria-hidden
                    className="text-4xl font-extrabold leading-none tabular-nums text-border-strong"
                  >
                    {toPersianDigits(String(index + 1).padStart(2, "0"))}
                  </span>
                  <step.icon aria-hidden className="size-5 text-primary" />
                </div>
                <h3 className="type-h3 text-ink">{step.title}</h3>
                <p className="type-body text-ink-muted">{step.body}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <section className="bg-surface-ink py-16 text-on-ink md:py-24">
        <Container className="grid gap-10 md:grid-cols-[0.9fr_1.1fr] md:gap-16">
          <div className="flex flex-col items-start gap-5">
            <p className="eyebrow eyebrow-on-ink">قواعد روشن</p>
            <h2 className="type-h2 text-on-ink">
              اعتماد از قواعد روشن می‌آید، نه از وعده.
            </h2>
            <p className="type-body text-on-ink-muted">
              هر مرحله از امانت — از پذیرش درخواست تا تحویل، بازگشت و رسیدگی به
              اختلاف — قاعده و مدرک خودش را دارد. همین قواعد است که کتاب‌دادن به
              همسایه را برای هر دو طرف بی‌دغدغه می‌کند.
            </p>
            <LinkButton href="/how-it-works" variant="onDark" className="mt-1">
              فرایند و ضمانت‌ها
            </LinkButton>
          </div>
          <ul className="flex flex-col">
            {trustItems.map((item, index) => (
              <li
                key={item.title}
                className="grid gap-2 border-t border-on-ink-border py-6 first:border-t-0 first:pt-0 md:grid-cols-[3rem_1fr] md:gap-4"
              >
                <span
                  aria-hidden
                  className="type-caption tabular-nums text-on-ink-muted"
                >
                  {toPersianDigits(String(index + 1).padStart(2, "0"))}
                </span>
                <div className="flex flex-col gap-1.5">
                  <p className="type-h3 text-on-ink">{item.title}</p>
                  <p className="type-body-sm text-on-ink-muted">{item.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <section className="border-b border-border py-14 md:py-20">
        <Container className="grid items-center gap-10 md:grid-cols-[1fr_0.8fr] md:gap-16">
          <div className="flex flex-col items-start gap-4">
            <p className="eyebrow">هزینه</p>
            <h2 className="type-h2 text-ink">یک هزینهٔ ثابت، بدون اجاره</h2>
            <p className="type-body max-w-xl text-ink-muted">
              تنها مبلغی که برای امانت پرداخت می‌کنید، هزینهٔ ثابت مشارکت در
              صندوق جبران خسارت است. قیمت کتاب، مدت امانت یا پروفایل صاحب کتاب
              هیچ تأثیری بر این مبلغ ندارد.
            </p>
            <p className="type-body-sm max-w-xl text-ink-muted">
              ساختن فهرست کتاب رایگان است. مبلغ مشارکت روی هر امانت ثبت می‌شود و
              در تاریخچهٔ همان امانت قابل مشاهده است.
            </p>
            <Link
              href="/fund-rules"
              className="type-body-sm inline-flex items-center gap-1 text-primary-hover underline underline-offset-4 hover:text-ink"
            >
              قوانین صندوق جبران خسارت
              <ArrowLeft aria-hidden className="size-4" />
            </Link>
          </div>

          <div className="mx-auto w-full max-w-sm border border-border bg-surface">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <p className="type-label inline-flex items-center gap-2 text-ink">
                <Receipt aria-hidden className="size-4 text-primary" />
                رسید هزینهٔ امانت
              </p>
              <span className="type-caption text-ink-subtle">هر امانت</span>
            </div>
            <div className="flex flex-col items-center gap-1 px-5 py-7 text-center">
              <p className="type-caption text-ink-muted">هزینهٔ مشارکت</p>
              <p className="type-h1 mt-1 tabular-nums text-ink">
                <Money irr={settings.participation_amount_irr} />
              </p>
              <p className="type-caption text-ink-subtle">
                شامل صندوق جبران خسارت و سهم پلتفرم
              </p>
            </div>
            <dl className="flex flex-col gap-3 border-t border-dashed border-border-strong/60 px-5 py-5 type-body-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-ink-muted">اجارهٔ کتاب</dt>
                <dd className="font-medium text-ink">رایگان</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-ink-muted">هزینهٔ دریافت کتاب</dt>
                <dd className="font-medium text-ink">رایگان</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-ink-muted">بازگشت پیش از تحویل</dt>
                <dd className="font-medium text-ink">کامل</dd>
              </div>
            </dl>
            <p className="border-t border-border px-5 py-4 type-caption text-ink-muted">
              پس از تحویل کتاب، هزینهٔ مشارکت قابل بازگشت نیست.
            </p>
          </div>
        </Container>
      </section>

      <section className="py-14 md:py-20">
        <Container className="flex flex-col gap-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-3">
              <p className="eyebrow">قفسهٔ شهر</p>
              <h2 className="type-h2 text-ink">تازه‌ترین کتاب‌ها</h2>
              <p className="type-body-sm text-ink-muted">
                کتاب‌هایی که همین تازگی برای امانت ثبت شده‌اند.
              </p>
            </div>
            <LinkButton href="/books" variant="secondary" size="sm">
              همهٔ کتاب‌ها
            </LinkButton>
          </div>
          {latest.data.length > 0 ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-5">
              {latest.data.map((book) => (
                <BookCard key={book.id} book={book} />
              ))}
            </div>
          ) : (
            <p className="type-body text-ink-muted">
              هنوز کتابی برای امانت ثبت نشده است.
            </p>
          )}
        </Container>
      </section>

      <section className="bg-surface-ink py-16 text-on-ink md:py-20">
        <Container className="flex flex-col items-center gap-5 text-center">
          <p className="eyebrow eyebrow-on-ink">قفسهٔ تو، بخشی از کتابخانهٔ شهر</p>
          <h2 className="type-display max-w-2xl text-on-ink">
            قفسه‌ات را با دیگران قسمت کن
          </h2>
          <p className="type-body max-w-2xl text-on-ink-muted">
            کتاب‌هایت را ثبت کن، درخواست‌ها را بپذیر و با کدهای امن تحویل و
            بازگشت، خیالت از مسئولیت کتاب راحت باشد. تنها هزینهٔ امانت‌گرفتن،
            همان هزینهٔ ثابت مشارکت است.
          </p>
          <div className="mt-2 flex flex-wrap justify-center gap-3">
            <LinkButton href="/auth" size="lg" variant="inverse">
              شروع کن
            </LinkButton>
            <LinkButton href="/books" size="lg" variant="onDark">
              اول کتاب‌ها را ببین
            </LinkButton>
          </div>
        </Container>
      </section>
    </>
  );
}
