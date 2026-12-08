"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Alert } from "@/components/ui/alert";
import { apiFetch, messageOf } from "@/lib/api/client";
import { copy } from "@/lib/copy";
import { validateBio, validateDisplayName } from "@/lib/validation";
import type { UserMe } from "@/lib/types";

export function OnboardingForm({
  cities,
  initial,
  next,
}: {
  cities: { id: number; name_fa: string }[];
  initial: { display_name: string; city_id: number; bio: string };
  next: string;
}) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(initial.display_name);
  const [cityId, setCityId] = useState(String(initial.city_id));
  const [bio, setBio] = useState(initial.bio);
  const [errors, setErrors] = useState<{ name?: string; bio?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    const nameError = validateDisplayName(displayName);
    const bioError = validateBio(bio);
    if (nameError || bioError) {
      setErrors({ name: nameError ?? undefined, bio: bioError ?? undefined });
      return;
    }
    setErrors({});
    setError(null);
    setBusy(true);
    try {
      await apiFetch<UserMe>("/api/v1/me", {
        method: "PATCH",
        body: {
          display_name: displayName.trim(),
          city_id: Number(cityId),
          bio: bio.trim() || null,
        },
      });
      router.push(next);
      router.refresh();
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-5 rounded-md border border-border bg-surface p-6 shadow-card md:p-8">
      <div className="flex flex-col gap-1">
        <h1 className="type-h2 text-ink">{copy.auth.onboardingTitle}</h1>
        <p className="type-body-sm text-ink-muted">{copy.auth.onboardingHint}</p>
      </div>
      {error ? <Alert tone="danger" title="ذخیره نشد">{error}</Alert> : null}
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <Input
          label={copy.auth.displayName}
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          maxLength={40}
          hint={copy.auth.displayNameHint}
          error={errors.name}
          autoComplete="nickname"
        />
        <Select
          label={copy.auth.city}
          value={cityId}
          onChange={(event) => setCityId(event.target.value)}
          options={cities.map((city) => ({
            value: String(city.id),
            label: city.name_fa,
          }))}
        />
        <Textarea
          label={copy.auth.bio}
          value={bio}
          onChange={(event) => setBio(event.target.value)}
          maxLength={300}
          hint={copy.auth.bioHint}
          error={errors.bio}
        />
        <Button type="submit" size="lg" loading={busy}>
          {copy.auth.completeProfile}
        </Button>
      </form>
    </div>
  );
}
