"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { adminApiFetch, codeOf, messageOf } from "@/lib/api/client";
import { copy } from "@/lib/copy";
import { status } from "@/lib/status";
import type { AdminAccountSummary, AdminRole, UserStatus } from "@/lib/types";

const ROLE_OPTIONS: { value: AdminRole; label: string }[] = [
  { value: "support", label: status.adminRole("support") },
  { value: "dispute_reviewer", label: status.adminRole("dispute_reviewer") },
  { value: "admin", label: status.adminRole("admin") },
];

const STATUS_OPTIONS = [
  { value: "true", label: "فعال" },
  { value: "false", label: "غیرفعال" },
];

export function AdminPromoteUserAction({
  userId,
  displayName,
  userStatus,
  adminAccount,
  isSelf = false,
}: {
  userId: string;
  displayName: string;
  userStatus: UserStatus;
  adminAccount: AdminAccountSummary | null;
  isSelf?: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const initialName =
    adminAccount?.name ?? (displayName !== "بدون نام" ? displayName : "");

  const [open, setOpen] = useState(false);
  const [name, setName] = useState(initialName);
  const [role, setRole] = useState<AdminRole>(adminAccount?.role ?? "support");
  const [isActive, setIsActive] = useState<boolean>(adminAccount?.is_active ?? true);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const userInactive = userStatus === "suspended" || userStatus === "deactivated";

  function openDialog() {
    setName(adminAccount?.name ?? (displayName !== "بدون نام" ? displayName : ""));
    setRole(adminAccount?.role ?? "support");
    setIsActive(adminAccount?.is_active ?? true);
    setReason("");
    setError(null);
    setOpen(true);
  }

  async function submit() {
    const trimmedName = name.trim();
    if (trimmedName.length < 2 || trimmedName.length > 60) {
      setError("نام مدیر باید بین ۲ تا ۶۰ کاراکتر باشد.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const trimmedReason = reason.trim();
      if (adminAccount) {
        await adminApiFetch(`/api/v1/admin/admins/${adminAccount.id}`, {
          method: "PATCH",
          body: {
            name: trimmedName,
            role,
            is_active: isActive,
            ...(trimmedReason ? { reason: trimmedReason } : {}),
          },
        });
        toast({ title: "دسترسی مدیریت به‌روزرسانی شد", tone: "success" });
      } else {
        await adminApiFetch("/api/v1/admin/admins", {
          method: "POST",
          body: {
            user_id: userId,
            name: trimmedName,
            role,
            ...(trimmedReason ? { reason: trimmedReason } : {}),
          },
        });
        toast({ title: "کاربر به مدیر ارتقا یافت", tone: "success" });
      }
      setOpen(false);
      router.refresh();
    } catch (caught) {
      if (codeOf(caught) === "CONFLICT_001") {
        setError(
          adminAccount
            ? "تغییر وضعیت یا نقش این مدیر مجاز نیست (محدودیت تغییر دسترسی خود یا آخرین مدیر کل فعال)."
            : copy.admin.duplicatePhoneError,
        );
      } else {
        setError(messageOf(caught));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        {adminAccount ? (
          <Badge tone={adminAccount.is_active ? "primary" : "neutral"}>
            {status.adminRole(adminAccount.role)}
            {adminAccount.is_active ? "" : " (غیرفعال)"}
          </Badge>
        ) : null}
        {adminAccount && isSelf ? (
          <span className="type-caption text-ink-muted">{copy.admin.selfAccount}</span>
        ) : (
          <Button
            variant="secondary"
            disabled={!adminAccount && userInactive}
            onClick={openDialog}
            data-testid={adminAccount ? "admin-edit-member-access" : "admin-promote-user"}
          >
            {adminAccount ? copy.admin.editAdmin : copy.admin.promoteUser}
          </Button>
        )}
      </div>
      {!adminAccount && userInactive ? (
        <p className="type-caption text-ink-muted">
          کاربر مسدود یا غیرفعال امکان ارتقا به مدیر را ندارد.
        </p>
      ) : null}

      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={adminAccount ? copy.admin.editAdmin : copy.admin.promoteUser}
        description={
          adminAccount
            ? copy.admin.roleChangeConsequence
            : copy.admin.promoteConsequence
        }
        confirmLabel={adminAccount ? copy.common.save : copy.admin.promoteUser}
        loading={busy}
        onConfirm={submit}
      >
        <div className="flex flex-col gap-3">
          {error ? <Alert tone="danger" title="خطا">{error}</Alert> : null}
          <Input
            label={copy.admin.adminNameLabel}
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={60}
          />
          <Select
            label={copy.admin.adminRoleLabel}
            value={role}
            onChange={(event) => setRole(event.target.value as AdminRole)}
            options={ROLE_OPTIONS}
          />
          {adminAccount ? (
            <Select
              label="وضعیت حساب مدیریت"
              value={isActive ? "true" : "false"}
              onChange={(event) => setIsActive(event.target.value === "true")}
              options={STATUS_OPTIONS}
            />
          ) : null}
          <Textarea
            label={copy.admin.reasonOptionalLabel}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={300}
            hint="حداکثر ۳۰۰ نویسه."
          />
        </div>
      </ConfirmDialog>
    </div>
  );
}
