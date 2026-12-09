import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { OnboardingForm } from "@/components/auth/onboarding-form";
import { getMe, listCities } from "@/lib/server/data";
import { getViewer } from "@/lib/server/auth";

export const metadata: Metadata = {
  title: "تکمیل پروفایل",
};

function safeNext(value: string | string[] | undefined): string {
  const next = Array.isArray(value) ? value[0] : value;
  if (!next || !next.startsWith("/") || next.startsWith("//")) return "/dashboard";
  return next;
}

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const params = await searchParams;
  const next = safeNext(params.next);
  const user = await getViewer();
  if (!user) redirect(`/auth?next=${encodeURIComponent(`/onboarding?next=${next}`)}`);
  if (user.status === "suspended") redirect("/suspended");
  if (user.status === "active") redirect(next);

  const me = await getMe();
  const cities = await listCities();
  const cityId = me.city.id > 0 ? me.city.id : (cities[0]?.id ?? 0);

  return (
    <OnboardingForm
      cities={cities}
      initial={{
        display_name: me.display_name ?? "",
        city_id: cityId,
        bio: me.bio ?? "",
      }}
      next={next}
    />
  );
}
