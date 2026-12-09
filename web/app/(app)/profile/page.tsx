import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Container } from "@/components/layout/container";
import { Stat } from "@/components/common/stat";
import { Stars } from "@/components/common/stars";
import { ProfileForm } from "@/components/domain/profile-form";
import { requireViewer } from "@/lib/server/auth";
import { getMe, getPublicProfile, listCities } from "@/lib/server/data";
import { formatJalaliDate, formatNumber, toPersianDigits } from "@/lib/format";

export const metadata: Metadata = { title: "پروفایل من" };
export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  await requireViewer();
  const me = await getMe();
  const cities = await listCities();
  const profile = await getPublicProfile(me.id);

  return (
    <Container size="reading">
      <PageHeader
        eyebrow="حساب من"
        title="پروفایل من"
        description="اطلاعات نمایشی، شهر و معرفی خود را مدیریت کنید."
        actions={
          <Link
            href={`/users/${me.id}`}
            className="type-body-sm inline-flex items-center gap-1 text-primary-hover hover:underline"
          >
            <ExternalLink aria-hidden className="size-4" />
            مشاهدهٔ پروفایل عمومی
          </Link>
        }
      />

      <div className="mb-8 grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-4">
        <Stat label="امانت‌های تکمیل‌شده" value={formatNumber(profile.stats.completed_loans)} />
        <Stat label="بازگشت به‌موقع" value={formatNumber(profile.stats.on_time_returns)} />
        <Stat label="بازگشت با تأخیر" value={formatNumber(profile.stats.late_returns)} />
        <Stat
          label="امتیاز میانگین"
          value={
            profile.stats.avg_rating
              ? `${toPersianDigits(profile.stats.avg_rating.toFixed(1))} از ۵`
              : "بدون امتیاز"
          }
          hint={
            profile.stats.rating_count
              ? `${formatNumber(profile.stats.rating_count)} امتیاز`
              : undefined
          }
        />
      </div>

      <ProfileForm me={me} cities={cities} />

      <section aria-labelledby="my-ratings" className="mt-10">
        <h2 id="my-ratings" className="type-h3 mb-3 text-ink">
          امتیازهای دریافتی
        </h2>
        {profile.ratings.length === 0 ? (
          <p className="type-body-sm border-y border-border py-4 text-ink-muted">
            هنوز امتیازی دریافت نکرده‌اید. پس از پایان امانت‌ها، طرف مقابل
            می‌تواند به شما امتیاز دهد.
          </p>
        ) : (
          <ul className="flex flex-col border-t border-border">
            {profile.ratings.map((rating) => (
              <li
                key={rating.id}
                className="border-b border-border py-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Stars value={rating.stars} />
                    <span className="type-body-sm text-ink-muted">
                      {rating.rater_name}
                    </span>
                  </div>
                  <time
                    dateTime={rating.created_at}
                    className="type-caption text-ink-subtle"
                  >
                    {formatJalaliDate(rating.created_at)}
                  </time>
                </div>
                {rating.comment ? (
                  <p className="type-body-sm mt-2 text-ink">{rating.comment}</p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="type-caption mt-8 text-ink-subtle">
        عضو از {formatJalaliDate(profile.joined_at)} — شهر {profile.city.name_fa}
      </p>
    </Container>
  );
}
