"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ImagePlus, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { apiFetch, messageOf } from "@/lib/api/client";
import { imageFileError, readFileAsDataUrl } from "@/lib/files";
import { formatNumber } from "@/lib/format";

export function EvidenceUploader({
  disputeId,
  remaining,
}: {
  disputeId: string;
  remaining: number;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    const list = Array.from(files);
    if (list.length > remaining) {
      setError(`حداکثر ${formatNumber(remaining)} مدرک دیگر می‌توانید اضافه کنید.`);
      return;
    }
    setBusy(true);
    try {
      const images: string[] = [];
      for (const file of list) {
        const fileError = imageFileError(file);
        if (fileError) throw new Error(fileError);
        images.push(await readFileAsDataUrl(file));
      }
      await apiFetch(`/api/v1/disputes/${disputeId}/evidence`, {
        method: "POST",
        body: { images },
      });
      toast({ title: "مدرک پیوست شد.", tone: "success" });
      router.refresh();
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {error ? <p className="type-caption text-danger">{error}</p> : null}
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="sr-only"
        onChange={(event) => void upload(event.target.files)}
      />
      <Button
        variant="secondary"
        size="sm"
        onClick={() => inputRef.current?.click()}
        loading={busy}
        disabled={remaining <= 0}
      >
        {busy ? (
          <Loader2 aria-hidden className="size-4 animate-spin" />
        ) : (
          <ImagePlus aria-hidden className="size-4" />
        )}
        افزودن مدرک ({formatNumber(remaining)} جای خالی)
      </Button>
      <p className="type-caption text-ink-muted">
        حداکثر ۵ مدرک برای هر پرونده. تصاویر JPEG، PNG یا WebP تا ۵ مگابایت.
      </p>
    </div>
  );
}
