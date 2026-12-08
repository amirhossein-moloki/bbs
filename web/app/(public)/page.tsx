import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpenCheck,
  Handshake,
  Search,
  ShieldCheck,
} from "lucide-react";
import { Container } from "@/components/layout/container";
import { BookCard } from "@/components/domain/book-card";
import { LinkButton } from "@/components/common/link-button";
import { buttonVariants } from "@/components/ui/button";
import { Money } from "@/components/format/money";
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
    body: "در فهرست کتاب‌های شهرت جست‌وجو کن و کتابی را که دوست داری انتخاب کن.",
  },
  {
    icon: Handshake,
    title: "درخواست بده و هماهنگ کن",
    body: "درخواست امانت می‌فرستی و در گفت‌وگو زمان و محل تحویل را هماهنگ می‌کنید.",
  },
  {
    icon: BookOpenCheck,
    title: "تحویل بگیر و بازگردان",
    body: "تحویل با کد امن ثبت می‌شود؛ در پایان، بازگشت کتاب هم با کد تأیید می‌شود.",
  },
];

export default async function HomePage() {
  const latest = await listPublicBooks({ limit: 5, sort: "newest" });
  const settings = await getPublicSettings();

  return (
    <>
      <section className="border-b border-border bg-surface">
        <Container className="grid items-center gap-10 py-12 md:grid-cols-[1.1fr_0.9fr] md:py-20">
          <div className="flex flex-col items-start gap-5">
            <span className="rounded-pill bg-primary-soft px-3 py-1 type-caption font-medium text-primary-hover">
              امانت کتاب میان هم‌شهری‌ها
            </span>
            <h1 className="type-h1 text-ink">
              کتاب‌ها را از همسایه‌ات امانت بگیر،
              <br />
              قفسه‌ات را با دیگران قسمت کن.
            </h1>
            <p className="type-lead max-w-xl text-ink-muted">
              آرام یک بازارچهٔ امانت کتاب است، نه فروشگاه. امانت گرفتن فقط یک
              هزینهٔ ثابت مشارکت دارد و همهٔ قواعد تحویل، بازگشت و اختلاف از
              پیش روشن است.
            </p>
            <form
              action="/books"
              role="search"
              className="flex w-full max-w-xl flex-col gap-2 rounded-md border border-border bg-surface p-2 shadow-card sm:flex-row"
            >
              <label htmlFor="home-search" className="sr-only">
                جست‌وجوی کتاب
              </label>
              <div className="relative flex-1">
                <Search
                  aria-hidden
                  className="pointer-events-none absolute inset-y-0 start-3 my-auto size-5 text-ink-subtle"
                />
                <input
                  id="home-search"
                  name="q"
                  type="search"
                  placeholder="عنوان کتاب یا نام نویسنده…"
                  className="type-body h-11 w-full rounded-sm border border-transparent bg-surface-muted ps-10 pe-3 text-ink placeholder:text-ink-subtle focus:border-border-strong focus:outline-none"
                />
              </div>
              <button type="submit" className={cn(buttonVariants({ size: "md" }), "sm:w-auto")}>
                جست‌وجو
              </button>
            </form>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 type-caption text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck aria-hidden className="size-4 text-success" />
                صندوق جبران خسارت
              </span>
              <span>
                هزینهٔ ثابت امانت: <Money irr={settings.participation_amount_irr} />
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {latest.data.slice(0, 4).map((book) => (
              <BookCard key={book.id} book={book} />
            ))}
          </div>
        </Container>
      </section>

      <section className="py-12 md:py-16">
        <Container className="flex flex-col gap-8">
          <div className="flex flex-col gap-2">
            <h2 className="type-h2 text-ink">چطور کار می‌کند؟</h2>
            <p className="type-body text-ink-muted">
              سه گام ساده تا اولین امانت؛ بدون پرداخت اجاره و بدون واسطهٔ فروش.
            </p>
          </div>
          <ol className="grid gap-4 md:grid-cols-3">
            {steps.map((step, index) => (
              <li
                key={step.title}
                className="flex flex-col gap-3 rounded-md border border-border bg-surface p-5"
              >
                <span className="flex size-10 items-center justify-center rounded-pill bg-primary-soft text-primary-hover">
                  <step.icon aria-hidden className="size-5" />
                </span>
                <p className="type-caption text-ink-muted">
                  گام {(index + 1).toLocaleString("fa-IR")}
                </p>
                <h3 className="type-h3 text-ink">{step.title}</h3>
                <p className="type-body-sm text-ink-muted">{step.body}</p>
              </li>
            ))}
          </ol>
          <Link
            href="/how-it-works"
            className="type-body-sm inline-flex items-center gap-1 self-start text-primary-hover underline underline-offset-4 hover:text-ink"
          >
            جزئیات کامل فرایند و قواعد
            <ArrowLeft aria-hidden className="size-4" />
          </Link>
        </Container>
      </section>

      <section className="border-y border-border bg-surface-muted py-12 md:py-16">
        <Container className="grid gap-8 md:grid-cols-[0.9fr_1.1fr] md:items-center">
          <div className="flex flex-col gap-3">
            <h2 className="type-h2 text-ink">هزینهٔ شفاف، بدون اجاره</h2>
            <p className="type-body text-ink-muted">
              تنها مبلغی که برای امانت پرداخت می‌کنید، هزینهٔ ثابت مشارکت در
              صندوق جبران خسارت است. بخشی از این مبلغ به صندوق و بخشی سهم
              پلتفرم است؛ مبلغ روی هر امانت ثبت و در تاریخچه قابل مشاهده است.
            </p>
            <div className="rounded-md border border-border bg-surface p-4">
              <p className="type-caption text-ink-muted">هزینهٔ مشارکت هر امانت</p>
              <p className="type-h2 mt-1 text-ink">
                <Money irr={settings.participation_amount_irr} />
              </p>
              <p className="type-caption mt-2 text-ink-muted">
                پیش از تحویل کتاب قابل بازگشت است؛ پس از تحویل، غیرقابل بازگشت.
              </p>
            </div>
            <Link
              href="/fund-rules"
              className="type-body-sm inline-flex items-center gap-1 text-primary-hover underline underline-offset-4 hover:text-ink"
            >
              قوانین صندوق جبران خسارت
              <ArrowLeft aria-hidden className="size-4" />
            </Link>
          </div>
          <div className="flex flex-col gap-3">
            {[
              {
                title: "صندوق، نه شرکت بیمه",
                body: "در صورت آسیب یا مفقودی، بررسی‌کنندهٔ اختلاف بر اساس شواهد تصمیم می‌گیرد؛ جبران فقط تا سقف مصوب و از صندوق انجام می‌شود.",
              },
              {
                title: "کدهای تحویل و بازگشت",
                body: "تحویل و بازگشت کتاب با کد شش‌رقمی ثبت می‌شود تا مسئولیت هر طرف روشن باشد.",
              },
              {
                title: "حریم خصوصی شماره",
                body: "شمارهٔ تماس در صفحه‌های عمومی نمایش داده نمی‌شود و فقط در همان امانت و با انتخاب خودتان به اشتراک گذاشته می‌شود.",
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-md border border-border bg-surface p-4"
              >
                <p className="type-label text-ink">{item.title}</p>
                <p className="type-body-sm mt-1 text-ink-muted">{item.body}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section className="py-12 md:py-16">
        <Container className="flex flex-col gap-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-col gap-1">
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
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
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

      <section className="border-t border-border bg-primary-soft/60 py-12 md:py-16">
        <Container className="flex flex-col items-center gap-4 text-center">
          <h2 className="type-h2 text-ink">قفسه‌ات را با دیگران قسمت کن</h2>
          <p className="type-body max-w-3xl text-ink-muted">
            کتاب‌هایت را ثبت کن، درخواست‌ها را بپذیر و با کدهای امن تحویل و
            بازگشت، خیالت از مسئولیت کتاب راحت باشد. ساختن فهرست رایگان است؛
            تنها هزینهٔ امانت‌گرفتن، همان هزینهٔ ثابت مشارکت است.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <LinkButton href="/auth" size="lg">
              شروع کن
            </LinkButton>
            <LinkButton href="/books" variant="secondary" size="lg">
              اول کتاب‌ها را ببین
            </LinkButton>
          </div>
        </Container>
      </section>
    </>
  );
}
