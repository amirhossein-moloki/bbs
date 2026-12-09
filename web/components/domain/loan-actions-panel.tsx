"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BadgeCheck,
  CalendarPlus,
  HandCoins,
  KeyRound,
  PhoneCall,
  RefreshCw,
  Star,
  TriangleAlert,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CodeInput } from "@/components/ui/code-input";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { RadioGroup } from "@/components/ui/radio-group";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { Money } from "@/components/format/money";
import { ApiClientError, apiFetch, codeOf, messageOf } from "@/lib/api/client";
import { toPersianDigits } from "@/lib/format";
import { paymentNavigationTarget, type PaymentInitResponse } from "@/lib/payment";
import { validateDisputeDescription } from "@/lib/validation";
import type { DisputeDetail, LoanDetail, LoanActionKey } from "@/lib/types";

type DialogKind =
  | null
  | "pay"
  | "cancel"
  | "send-handover"
  | "confirm-handover"
  | "send-return"
  | "confirm-return"
  | "renew"
  | "approve-renewal"
  | "reject-renewal"
  | "share-phone"
  | "rate"
  | "dispute";

function remainingCooldownSeconds(until?: string | null): number {
  if (!until) return 0;
  return Math.max(0, Math.ceil((new Date(until).getTime() - Date.now()) / 1000));
}

export function LoanActionsPanel({ loan }: { loan: LoanDetail }) {
  const router = useRouter();
  const { toast } = useToast();
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [attemptsLeft, setAttemptsLeft] = useState<number | null>(null);
  const [cancelReason, setCancelReason] = useState<"mutual" | "no_show" | "other">("mutual");
  const [cancelNote, setCancelNote] = useState("");
  const [stars, setStars] = useState("5");
  const [comment, setComment] = useState("");
  const [disputeType, setDisputeType] = useState("damage");
  const [disputeDescription, setDisputeDescription] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [cooldownLeft, setCooldownLeft] = useState(() =>
    remainingCooldownSeconds(loan.code?.cooldown_ends_at),
  );

  useEffect(() => {
    const target = loan.code?.cooldown_ends_at;
    const sync = () => setCooldownLeft(remainingCooldownSeconds(target));
    sync();
    if (!target || remainingCooldownSeconds(target) <= 0) return;
    const timer = window.setInterval(sync, 1000);
    return () => window.clearInterval(timer);
  }, [loan.code?.cooldown_ends_at]);

  const actions = loan.actions;

  if (actions.length === 0) {
    return (
      <p className="type-body-sm text-ink-muted">
        در حال حاضر اقدامی برای شما لازم نیست.
      </p>
    );
  }

  function close() {
    if (busy) return;
    setDialog(null);
    setCode("");
    setCodeError(null);
    setAttemptsLeft(null);
    setFormError(null);
  }

  async function run<T>(
    fn: () => Promise<T>,
    options?: { success?: string; after?: (result: T) => void; codeError?: boolean },
  ) {
    setBusy(true);
    setFormError(null);
    try {
      const result = await fn();
      if (options?.success) toast({ title: options.success, tone: "success" });
      if (options?.after) options.after(result);
      router.refresh();
    } catch (error) {
      if (options?.codeError) {
        setCodeError(messageOf(error));
        let left: number | null = null;
        if (error instanceof ApiClientError) {
          const raw = error.details?.attempts_left;
          if (typeof raw === "number") left = raw;
        }
        setAttemptsLeft(left);
      } else {
        toast({ title: messageOf(error), tone: "danger" });
      }
      if (codeOf(error) === "REQ_005" || codeOf(error) === "REQ_006") {
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function pay() {
    await run(
      () =>
        apiFetch<PaymentInitResponse>(`/api/v1/loans/${loan.id}/payment`, {
          method: "POST",
        }),
      {
        after: (result) => {
          const nav = paymentNavigationTarget(loan.id, result);
          if (nav.mode === "internal") router.push(nav.url);
          else window.location.assign(nav.url);
        },
      },
    );
  }

  async function cancel() {
    const trimmedNote = cancelNote.trim().slice(0, 500);
    await run(
      () =>
        apiFetch(`/api/v1/loans/${loan.id}/cancel`, {
          method: "POST",
          body: { reason: cancelReason, note: trimmedNote || null },
        }),
      { success: "امانت لغو شد", after: () => setDialog(null) },
    );
  }

  async function sendCode(kind: "handover" | "return") {
    await run(
      () =>
        apiFetch(`/api/v1/loans/${loan.id}/${kind}/start`, { method: "POST" }),
      {
        success:
          kind === "handover"
            ? "کد تحویل به موبایل کتاب‌گیرنده پیامک شد."
            : "کد بازگشت به موبایل صاحب کتاب پیامک شد.",
        after: () => setDialog(null),
      },
    );
  }

  async function confirmCode(kind: "handover" | "return") {
    if (code.length !== 6) {
      setCodeError("کد شش‌رقمی را کامل وارد کنید.");
      return;
    }
    await run(
      () =>
        apiFetch(`/api/v1/loans/${loan.id}/${kind}/confirm`, {
          method: "POST",
          body: { code },
        }),
      {
        success: kind === "handover" ? "تحویل ثبت شد؛ امانت آغاز شد." : "بازگشت ثبت شد؛ امانت تکمیل شد.",
        codeError: true,
        after: () => {
          setDialog(null);
          setCode("");
        },
      },
    );
  }

  async function renew() {
    await run(() => apiFetch(`/api/v1/loans/${loan.id}/renew`, { method: "POST" }), {
      success: "درخواست تمدید برای صاحب کتاب ارسال شد.",
      after: () => setDialog(null),
    });
  }

  async function decideRenewal(approve: boolean) {
    await run(
      () =>
        apiFetch(`/api/v1/loans/${loan.id}/renew/${approve ? "approve" : "reject"}`, {
          method: "POST",
        }),
      {
        success: approve ? "تمدید تأیید شد." : "درخواست تمدید رد شد.",
        after: () => setDialog(null),
      },
    );
  }

  async function togglePhoneShare() {
    setBusy(true);
    try {
      const result = await apiFetch<{ shared: boolean }>(
        `/api/v1/loans/${loan.id}/share-phone`,
        { method: loan.my_phone_shared ? "DELETE" : "POST" },
      );
      toast({
        title: result.shared
          ? "شمارهٔ شما با طرف مقابل به اشتراک گذاشته شد."
          : "اشتراک شمارهٔ شما لغو شد.",
        tone: "success",
      });
      setDialog(null);
      router.refresh();
    } catch (error) {
      toast({ title: messageOf(error), tone: "danger" });
    } finally {
      setBusy(false);
    }
  }

  async function submitRating() {
    if (comment.trim() && (comment.trim().length < 3 || comment.trim().length > 500)) {
      setFormError("متن نظر باید بین ۳ تا ۵۰۰ کاراکتر باشد.");
      return;
    }
    await run(
      () =>
        apiFetch(`/api/v1/loans/${loan.id}/ratings`, {
          method: "POST",
          body: { stars: Number(stars), comment: comment.trim() || null },
        }),
      { success: "امتیاز شما ثبت شد.", after: () => setDialog(null) },
    );
  }

  async function submitDispute() {
    const error = validateDisputeDescription(disputeDescription);
    if (error) {
      setFormError(error);
      return;
    }
    await run(
      () =>
        apiFetch<DisputeDetail>(`/api/v1/loans/${loan.id}/disputes`, {
          method: "POST",
          body: { type: disputeType, description: disputeDescription.trim() },
        }),
      {
        success: "اختلاف برای بررسی ثبت شد.",
        after: (result) => {
          setDialog(null);
          router.push(`/disputes/${result.id}`);
        },
      },
    );
  }

  const primary = primaryAction(actions);
  const canResendCode =
    (primary === "confirm_handover" || primary === "confirm_return") &&
    Boolean(loan.code?.sent && !loan.code.locked);
  const resendKind = primary === "confirm_handover" ? "send-handover" : "send-return";
  const resendsExhausted = (loan.code?.resends_used ?? 0) >= 3;

  return (
    <div className="flex flex-col gap-2">
      {primary ? (
        <Button
          size="lg"
          onClick={() => setDialog(dialogFor(primary))}
          className="w-full sm:w-auto"
        >
          {labelFor(primary, loan)}
        </Button>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {canResendCode ? (
          <Button
            variant="secondary"
            disabled={cooldownLeft > 0 || resendsExhausted}
            onClick={() => setDialog(resendKind)}
          >
            <RefreshCw aria-hidden className="size-4" />
            {primary === "confirm_handover" ? "ارسال مجدد کد تحویل" : "ارسال مجدد کد بازگشت"}
            {resendsExhausted
              ? " (سقف ساعتی تکمیل شد)"
              : cooldownLeft > 0
                ? ` (${toPersianDigits(cooldownLeft)} ثانیه)`
                : ""}
          </Button>
        ) : null}
        {actions
          .filter((action) => action !== primary)
          .map((action) => (
            <Button
              key={action}
              variant={variantFor(action)}
              className={
                action === "cancel" || action === "renew_reject" ? "text-danger" : undefined
              }
              onClick={() => setDialog(dialogFor(action))}
            >
              {iconFor(action)}
              {labelFor(action, loan)}
            </Button>
          ))}
      </div>

      <Dialog open={dialog === "pay"} onOpenChange={(open) => !open && close()}>
        <DialogContent
          title="پرداخت هزینهٔ مشارکت"
          description="این مبلغ هزینهٔ ثابت مشارکت در صندوق جبران خسارت است، نه اجارهٔ کتاب."
        >
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2 border-y border-border py-4">
            <p className="type-caption text-ink-muted">مبلغ قابل پرداخت</p>
            <p className="type-h2 text-ink">
              <Money irr={loan.payment.amount_irr} />
            </p>
            <p className="type-caption text-ink-muted">
              پس از پرداخت، کد تحویل برای کتاب‌گیرنده پیامک می‌شود. اگر پیش از تحویل
              امانت لغو شود، مبلغ بازگردانده می‌شود؛ پس از تحویل، بازگشت وجه ممکن
              نیست.
            </p>
          </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={close} disabled={busy}>
                انصراف
              </Button>
              <Button onClick={pay} loading={busy}>
                رفتن به درگاه پرداخت
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog === "cancel"} onOpenChange={(open) => !open && close()}>
        <DialogContent
          title="انصراف از امانت"
          description="اگر پرداخت انجام شده و کتاب هنوز تحویل نشده باشد، هزینهٔ مشارکت بازگردانده می‌شود."
        >
          <div className="flex flex-col gap-4">
            <Select
              label="دلیل لغو"
              value={cancelReason}
              onChange={(event) =>
                setCancelReason(event.target.value as "mutual" | "no_show" | "other")
              }
              options={[
                { value: "mutual", label: "توافق دوطرفه / تغییر برنامه" },
                { value: "no_show", label: "عدم حضور یا پاسخ‌گویی طرف مقابل" },
                { value: "other", label: "سایر موارد" },
              ]}
            />
            <Textarea
              label="توضیح تکمیلی (اختیاری)"
              value={cancelNote}
              onChange={(event) => setCancelNote(event.target.value)}
              maxLength={500}
              hint="این توضیح برای طرف مقابل نمایش داده نمی‌شود."
            />
            {formError ? <p className="type-caption text-danger">{formError}</p> : null}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={close} disabled={busy}>
                بازگشت
              </Button>
              <Button variant="danger" onClick={cancel} loading={busy}>
                لغو امانت
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={dialog === "send-handover"}
        onOpenChange={(open) => !open && close()}
      >
        <DialogContent
          title="ارسال کد تحویل"
          description="کد شش‌رقمی به موبایل کتاب‌گیرنده پیامک می‌شود. او کد را به شما می‌گوید و شما آن را ثبت می‌کنید."
        >
          <div className="flex flex-col gap-4">
            <p className="type-body-sm text-ink-muted">
              کد تا ۱۰ دقیقه اعتبار دارد و حداکثر ۳ بار در ساعت قابل ارسال است.
            </p>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={close} disabled={busy}>
                انصراف
              </Button>
              <Button onClick={() => sendCode("handover")} loading={busy}>
                ارسال کد تحویل
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={dialog === "send-return"}
        onOpenChange={(open) => !open && close()}
      >
        <DialogContent
          title="ارسال کد بازگشت"
          description="کد شش‌رقمی به موبایل صاحب کتاب پیامک می‌شود. او کد را به شما می‌گوید و شما آن را ثبت می‌کنید."
        >
          <div className="flex flex-col gap-4">
            <p className="type-body-sm text-ink-muted">
              پیش از ارسال، مطمئن شوید کتاب را به صاحبش تحویل داده‌اید.
            </p>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={close} disabled={busy}>
                انصراف
              </Button>
              <Button onClick={() => sendCode("return")} loading={busy}>
                ارسال کد بازگشت
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <CodeDialog
        open={dialog === "confirm-handover"}
        onClose={close}
        title="ثبت کد تحویل"
        hint="کدی که کتاب‌گیرنده از پیامک دریافت کرده است را وارد کنید."
        code={code}
        setCode={(value) => {
          setCode(value);
          setCodeError(null);
        }}
        error={codeError}
        attemptsLeft={attemptsLeft}
        busy={busy}
        onSubmit={() => confirmCode("handover")}
      />

      <CodeDialog
        open={dialog === "confirm-return"}
        onClose={close}
        title="ثبت کد بازگشت"
        hint="کدی که صاحب کتاب از پیامک دریافت کرده است را وارد کنید."
        code={code}
        setCode={(value) => {
          setCode(value);
          setCodeError(null);
        }}
        error={codeError}
        attemptsLeft={attemptsLeft}
        busy={busy}
        onSubmit={() => confirmCode("return")}
      />

      <Dialog open={dialog === "renew"} onOpenChange={(open) => !open && close()}>
        <DialogContent
          title="درخواست تمدید امانت"
          description="تمدید یک‌بار و به مدت ۱۵ روز امکان‌پذیر است و باید صاحب کتاب آن را تأیید کند."
        >
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={close} disabled={busy}>
              انصراف
            </Button>
            <Button onClick={renew} loading={busy}>
              ارسال درخواست تمدید
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={dialog === "approve-renewal" || dialog === "reject-renewal"}
        onOpenChange={(open) => !open && close()}
      >
        <DialogContent
          title={dialog === "approve-renewal" ? "تأیید تمدید" : "رد درخواست تمدید"}
          description={
            dialog === "approve-renewal"
              ? "با تأیید، ۱۵ روز به موعد بازگشت اضافه می‌شود."
              : "با رد درخواست، موعد بازگشت بدون تغییر می‌ماند."
          }
        >
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={close} disabled={busy}>
              انصراف
            </Button>
            <Button
              variant={dialog === "reject-renewal" ? "danger" : "primary"}
              onClick={() => decideRenewal(dialog === "approve-renewal")}
              loading={busy}
            >
              {dialog === "approve-renewal" ? "تأیید تمدید" : "رد تمدید"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog === "share-phone"} onOpenChange={(open) => !open && close()}>
        <DialogContent
          title={loan.my_phone_shared ? "لغو اشتراک شمارهٔ تماس" : "به اشتراک گذاشتن شمارهٔ تماس"}
          description="شمارهٔ موبایل فقط میان دو طرف همین امانت و پس از پذیرش درخواست قابل اشتراک است؛ در صفحات عمومی نمایش داده نمی‌شود."
        >
          <div className="flex flex-col gap-4">
            {loan.counterparty_phone ? (
              <p className="type-body-sm text-ink">
                شمارهٔ طرف مقابل:{" "}
                <span dir="ltr" className="tabular-nums">
                  {loan.counterparty_phone}
                </span>
              </p>
            ) : null}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={close} disabled={busy}>
                انصراف
              </Button>
              <Button onClick={togglePhoneShare} loading={busy}>
                {loan.my_phone_shared ? "لغو اشتراک شماره" : "اشتراک شماره"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog === "rate"} onOpenChange={(open) => !open && close()}>
        <DialogContent
          title="ثبت امتیاز و نظر"
          description="تجربهٔ شما به اعتماد میان کتاب‌خوان‌ها کمک می‌کند. امتیاز تا ۳۰ روز پس از بازگشت قابل ثبت است."
        >
          <div className="flex flex-col gap-4">
            <RadioGroup
              legend="امتیاز شما"
              name="stars"
              value={stars}
              onValueChange={setStars}
              options={[
                { value: "5", label: "۵ — عالی" },
                { value: "4", label: "۴ — خوب" },
                { value: "3", label: "۳ — متوسط" },
                { value: "2", label: "۲ — ضعیف" },
                { value: "1", label: "۱ — نامناسب" },
              ]}
            />
            <Textarea
              label="نظر (اختیاری)"
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              maxLength={500}
              hint="۳ تا ۵۰۰ کاراکتر."
            />
            {formError ? <p className="type-caption text-danger">{formError}</p> : null}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={close} disabled={busy}>
                انصراف
              </Button>
              <Button onClick={submitRating} loading={busy}>
                ثبت امتیاز
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog === "dispute"} onOpenChange={(open) => !open && close()}>
        <DialogContent
          title="ثبت اختلاف"
          description="اختلاف برای بررسی تیم پشتیبانی ثبت می‌شود و پرداخت جبران، در صورت تأیید، فقط از صندوق و با تصمیم بررسی‌کننده انجام می‌شود."
        >
          <div className="flex flex-col gap-4">
            <Select
              label="نوع اختلاف"
              value={disputeType}
              onChange={(event) => setDisputeType(event.target.value)}
              options={[
                { value: "damage", label: "آسیب به کتاب" },
                { value: "loss", label: "مفقودی کتاب" },
                { value: "other", label: "سایر" },
              ]}
            />
            <Textarea
              label="توضیح ماجرا"
              value={disputeDescription}
              onChange={(event) => setDisputeDescription(event.target.value)}
              maxLength={1500}
              hint="حداقل ۲۰ کاراکتر؛ تاریخ، وضعیت کتاب و توافق‌های قبلی را دقیق بنویسید."
            />
            {formError ? <p className="type-caption text-danger">{formError}</p> : null}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={close} disabled={busy}>
                انصراف
              </Button>
              <Button onClick={submitDispute} loading={busy}>
                ثبت اختلاف
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CodeDialog({
  open,
  onClose,
  title,
  hint,
  code,
  setCode,
  error,
  attemptsLeft,
  busy,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  hint: string;
  code: string;
  setCode: (value: string) => void;
  error: string | null;
  attemptsLeft: number | null;
  busy: boolean;
  onSubmit: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent title={title} description={hint}>
        <div className="flex flex-col gap-4">
          <CodeInput
            label="کد تأیید شش‌رقمی"
            value={code}
            onChange={setCode}
            error={error ?? undefined}
            hint="کد فقط یک‌بار قابل استفاده است. کد را برای هیچ‌کس افشا نکنید."
            disabled={busy}
            autoFocus
          />
          {attemptsLeft !== null ? (
            <p className="type-caption text-warning">
              تلاش‌های باقی‌مانده: {toPersianDigits(attemptsLeft)}
            </p>
          ) : null}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={onClose} disabled={busy}>
              انصراف
            </Button>
            <Button onClick={onSubmit} loading={busy} disabled={code.length !== 6}>
              تأیید کد
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function primaryAction(actions: LoanActionKey[]): LoanActionKey | null {
  const order: LoanActionKey[] = [
    "pay",
    "start_handover",
    "confirm_handover",
    "start_return",
    "confirm_return",
    "renew_approve",
    "renew",
    "rate",
    "dispute",
  ];
  return order.find((action) => actions.includes(action)) ?? null;
}

function dialogFor(action: LoanActionKey): Exclude<DialogKind, null> {
  switch (action) {
    case "pay":
      return "pay";
    case "cancel":
      return "cancel";
    case "start_handover":
      return "send-handover";
    case "confirm_handover":
      return "confirm-handover";
    case "start_return":
      return "send-return";
    case "confirm_return":
      return "confirm-return";
    case "renew":
      return "renew";
    case "renew_approve":
      return "approve-renewal";
    case "renew_reject":
      return "reject-renewal";
    case "share_phone":
      return "share-phone";
    case "rate":
      return "rate";
    case "dispute":
      return "dispute";
  }
}

function labelFor(action: LoanActionKey, loan: LoanDetail): string {
  switch (action) {
    case "pay":
      return "پرداخت هزینهٔ مشارکت";
    case "cancel":
      return "انصراف از امانت";
    case "start_handover":
      return "ارسال کد تحویل";
    case "confirm_handover":
      return "ثبت کد تحویل";
    case "start_return":
      return "درخواست بازگشت";
    case "confirm_return":
      return "ثبت کد بازگشت";
    case "renew":
      return "درخواست تمدید";
    case "renew_approve":
      return "تأیید تمدید";
    case "renew_reject":
      return "رد تمدید";
    case "share_phone":
      return loan.my_phone_shared ? "بستن اشتراک شماره" : "اشتراک شمارهٔ تماس";
    case "rate":
      return "ثبت امتیاز";
    case "dispute":
      return "ثبت اختلاف";
  }
}

function variantFor(action: LoanActionKey): "secondary" | "ghost" {
  if (action === "share_phone" || action === "dispute") return "ghost";
  return "secondary";
}

function iconFor(action: LoanActionKey) {
  switch (action) {
    case "cancel":
      return <XCircle aria-hidden className="size-4" />;
    case "start_handover":
    case "confirm_handover":
      return <BadgeCheck aria-hidden className="size-4" />;
    case "start_return":
    case "confirm_return":
      return <KeyRound aria-hidden className="size-4" />;
    case "renew":
      return <CalendarPlus aria-hidden className="size-4" />;
    case "share_phone":
      return <PhoneCall aria-hidden className="size-4" />;
    case "rate":
      return <Star aria-hidden className="size-4" />;
    case "dispute":
      return <TriangleAlert aria-hidden className="size-4" />;
    default:
      return <HandCoins aria-hidden className="size-4" />;
  }
}
