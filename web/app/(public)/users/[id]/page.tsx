import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MapPin } from "lucide-react";
import { Container } from "@/components/layout/container";
import { BookCard } from "@/components/domain/book-card";
import { Stars } from "@/components/common/stars";
import { Avatar } from "@/components/ui/avatar";
import { JalaliDate } from "@/components/format/jalali-date";
import { ServerApiError } from "@/lib/server/api";
import { formatNumber } from "@/lib/format";
import { getPublicProfile } from "@/lib/server/data";

export const metadata: Metadata = {
  title: "پروفایل عمومی",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  let profile;
  try {
    profile = await getPublicProfile(id);
  } catch (error) {
    if (error instanceof ServerApiError && error.status === 404) notFound();
    throw error;
  }
  const hasHistory = profile.stats.completed_loans > 0;

  return (
    <Container className="py-8 md:py-12">
      <div className="mx-auto flex max-w-3xl flex-col gap-9">
        <header className="flex flex-col gap-5 border-b border-border pb-8">
          <div className="flex flex-wrap items-center gap-4">
            <Avatar name={profile.display_name} src={profile.avatar_url} size="lg" />
            <div className="min-w-0 flex-1">
              <p className="eyebrow">پروفایل عمومی</p>
              <h1 className="type-h1 mt-1 text-ink">{profile.display_name}</h1>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 type-body-sm text-ink-muted">
            <span className="inline-flex items-center gap-1">
              <MapPin aria-hidden className="size-4" />
              {profile.city.name_fa}
            </span>
            <span>
              عضو از <JalaliDate value={profile.joined_at} style="short" />
            </span>
            <Stars value={profile.stats.avg_rating} count={profile.stats.rating_count} />
          </div>
        </header>

        <section aria-labelledby="trust-stats">
          <h2 id="trust-stats" className="type-label mb-3 text-ink">
            سابقهٔ امانت
          </h2>
          {hasHistory ? (
            <dl className="grid grid-cols-2 border-y border-border sm:grid-cols-4 sm:divide-x sm:divide-border">
              {[
                { label: "امانت تکمیل‌شده", value: profile.stats.completed_loans },
                { label: "بازگشت به‌موقع", value: profile.stats.on_time_returns },
                { label: "بازگشت با تأخیر", value: profile.stats.late_returns },
                { label: "امتیاز میانگین", value: profile.stats.avg_rating ?? 0, rating: true },
              ].map((stat) => (
                <div key={stat.label} className="px-4 py-5 text-center">
                  <dd className="type-h2 text-ink">
                    {stat.rating
                      ? profile.stats.rating_count
                        ? `${stat.value.toLocaleString("fa-IR", { maximumFractionDigits: 1 })} از ۵`
                        : "—"
                      : formatNumber(stat.value)}
                  </dd>
                  <dt className="type-caption mt-1 text-ink-muted">{stat.label}</dt>
                </div>
              ))}
            </dl>
          ) : (
            <p className="type-body-sm border-y border-border py-4 text-ink-muted">
              این کاربر هنوز سابقهٔ امانت تکمیل‌شده‌ای ندارد.
            </p>
          )}
          {profile.stats.damages > 0 || profile.stats.lost > 0 ? (
            <p className="type-caption mt-2 text-warning">
              {formatNumber(profile.stats.damages)} مورد آسیب و{" "}
              {formatNumber(profile.stats.lost)} مورد مفقودی در سابقه ثبت شده است.
            </p>
          ) : null}
        </section>

        <section aria-labelledby="profile-ratings" className="border-t border-border pt-6">
          <h2 id="profile-ratings" className="type-label mb-3 text-ink">
            امتیازها
          </h2>
          {profile.ratings.length === 0 ? (
            <p className="type-body-sm text-ink-muted">هنوز امتیازی ثبت نشده است.</p>
          ) : (
            <ul className="divide-y divide-border border-t border-border">
              {profile.ratings.map((rating) => (
                <li key={rating.id} className="py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Stars value={rating.stars} showValue={false} />
                    <span className="type-caption text-ink-subtle">
                      {rating.rater_name} · <JalaliDate value={rating.created_at} style="short" />
                    </span>
                  </div>
                  {rating.comment ? (
                    <p className="type-body-sm mt-2 text-ink">{rating.comment}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="profile-listings" className="border-t border-border pt-6">
          <div className="mb-4 flex items-baseline justify-between gap-3">
            <h2 id="profile-listings" className="type-label text-ink">
              کتاب‌های فعال
            </h2>
            {profile.listings.length > 0 ? (
              <span className="type-caption text-ink-subtle">
                {formatNumber(profile.listings.length)} کتاب
              </span>
            ) : null}
          </div>
          {profile.listings.length === 0 ? (
            <p className="type-body-sm text-ink-muted">
              این کاربر کتاب فعالی برای امانت ندارد.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3">
              {profile.listings.map((book) => (
                <BookCard key={book.id} book={book} />
              ))}
            </div>
          )}
        </section>

        <p className="type-caption border-t border-border pt-5 text-ink-subtle">
          شمارهٔ تماس و اطلاعات خصوصی در این صفحه نمایش داده نمی‌شود. گفت‌وگو
          فقط در چارچوب درخواست و امانت ممکن است.
        </p>
      </div>
    </Container>
  );
}
