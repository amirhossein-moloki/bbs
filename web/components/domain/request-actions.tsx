"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MessagesSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { LinkButton } from "@/components/common/link-button";
import { useToast } from "@/components/ui/toast";
import { apiFetch, codeOf, messageOf } from "@/lib/api/client";

export interface RequestActionsProps {
  requestId: string;
  role: "owner" | "borrower";
  status: string;
  conversationId: string;
  loanId: string | null;
  canAccept?: boolean;
  canReject?: boolean;
  canCancel?: boolean;
  hideDetailLink?: boolean;
}

export function RequestActions({
  requestId,
  role,
  status,
  conversationId,
  loanId,
  canAccept,
  canReject,
  canCancel,
  hideDetailLink = false,
}: RequestActionsProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [acceptOpen, setAcceptOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [busy, setBusy] = useState<"accept" | "reject" | "cancel" | null>(null);

  const pending = status === "pending";
  const acceptEnabled = boolDefault(canAccept, role === "owner" && pending);
  const rejectEnabled = boolDefault(canReject, role === "owner" && pending);
  const cancelEnabled = boolDefault(canCancel, role === "borrower" && pending);

  async function accept() {
    setBusy("accept");
    try {
      const result = await apiFetch<{ loan_id: string; status: string }>(
        `/api/v1/requests/${requestId}/accept`,
        { method: "POST" },
      );
      toast({ title: "درخواست پذیرفته شد", tone: "success" });
      router.push(`/loans/${result.loan_id}`);
      router.refresh();
    } catch (error) {
      toast({ title: messageOf(error), tone: "danger" });
      if (codeOf(error) === "REQ_006") router.refresh();
    } finally {
      setBusy(null);
      setAcceptOpen(false);
    }
  }

  async function reject() {
    setBusy("reject");
    try {
      await apiFetch(`/api/v1/requests/${requestId}/reject`, { method: "POST" });
      toast({ title: "درخواست رد شد", tone: "success" });
      router.refresh();
    } catch (error) {
      toast({ title: messageOf(error), tone: "danger" });
      if (codeOf(error) === "REQ_006") router.refresh();
    } finally {
      setBusy(null);
      setRejectOpen(false);
    }
  }

  async function cancel() {
    setBusy("cancel");
    try {
      await apiFetch(`/api/v1/requests/${requestId}/cancel`, { method: "POST" });
      toast({ title: "درخواست لغو شد", tone: "success" });
      router.refresh();
    } catch (error) {
      toast({ title: messageOf(error), tone: "danger" });
      if (codeOf(error) === "REQ_006") router.refresh();
    } finally {
      setBusy(null);
      setCancelOpen(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <LinkButton
        href={`/chats/${conversationId}`}
        variant="ghost"
        size="sm"
        className="px-2"
      >
        <MessagesSquare aria-hidden className="size-4" />
        گفت‌وگو
      </LinkButton>
      {loanId ? (
        <LinkButton href={`/loans/${loanId}`} variant="secondary" size="sm">
          مشاهدهٔ امانت
        </LinkButton>
      ) : null}
      {acceptEnabled ? (
        <Button size="sm" onClick={() => setAcceptOpen(true)} loading={busy === "accept"}>
          پذیرش درخواست
        </Button>
      ) : null}
      {rejectEnabled ? (
        <Button
          size="sm"
          variant="secondary"
          onClick={() => setRejectOpen(true)}
          loading={busy === "reject"}
        >
          رد درخواست
        </Button>
      ) : null}
      {cancelEnabled ? (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setCancelOpen(true)}
          loading={busy === "cancel"}
        >
          لغو درخواست
        </Button>
      ) : null}
      {!hideDetailLink ? (
        <Link
          href={`/requests/${requestId}`}
          className="type-body-sm text-primary-hover underline underline-offset-4 hover:text-ink"
        >
          جزئیات
        </Link>
      ) : null}

      <ConfirmDialog
        open={acceptOpen}
        onOpenChange={setAcceptOpen}
        title="این درخواست را می‌پذیرید؟"
        description="با پذیرش، درخواست‌های دیگر این کتاب به‌صورت خودکار رد می‌شوند و برای کتاب‌گیرنده مهلت ۲۴ ساعتهٔ پرداخت آغاز می‌شود."
        confirmLabel="بله، بپذیر"
        loading={busy === "accept"}
        onConfirm={accept}
      />
      <ConfirmDialog
        open={rejectOpen}
        onOpenChange={setRejectOpen}
        title="درخواست رد شود؟"
        description="این درخواست بسته می‌شود و کتاب‌گیرنده دیگر نمی‌تواند آن را ادامه دهد."
        confirmLabel="رد درخواست"
        tone="danger"
        loading={busy === "reject"}
        onConfirm={reject}
      />
      <ConfirmDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title="درخواست لغو شود؟"
        description="پس از لغو، برای همین کتاب باید درخواست تازه‌ای ثبت کنید."
        confirmLabel="لغو درخواست"
        tone="danger"
        loading={busy === "cancel"}
        onConfirm={cancel}
      />
    </div>
  );
}

function boolDefault(value: boolean | undefined, fallback: boolean): boolean {
  return value === undefined ? fallback : value;
}
