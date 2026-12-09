"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { adminApiFetch, codeOf, messageOf } from "@/lib/api/client";
import { copy } from "@/lib/copy";
import { status } from "@/lib/status";
import type { AdminAccount, AdminRole } from "@/lib/types";

const ROLE_OPTIONS: { value: AdminRole; label: string }[] = [
  { value: "support", label: status.adminRole("support") },
  { value: "dispute_reviewer", label: status.adminRole("dispute_reviewer") },
  { value: "admin", label: status.adminRole("admin") },
];

export function AdminAccountActions({ account }: { account: AdminAccount }) {
  const router = useRouter();
  const { toast } = useToast();

  const [editOpen, setEditOpen] = useState(false);
  const [toggleOpen, setToggleOpen] = useState(false);
  const [name, setName] = useState(account.name);
  const [role, setRole] = useState<AdminRole>(account.role);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (account.is_self) {
    return (
      <span className="type-caption text-ink-muted">{copy.admin.selfAccount}</span>
    );
  }

  function openEdit() {
    setName(account.name);
    setRole(account.role);
    setReason("");
    setError(null);
    setEditOpen(true);
  }

  function openToggle() {
    setReason("");
    setError(null);
    setToggleOpen(true);
  }

  async function submitEdit() {
    const trimmedName = name.trim();
    if (trimmedName.length < 2 || trimmedName.length > 60) {
      setError("نام مدیر باید بین ۲ تا ۶۰ کاراکتر باشد.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const trimmedReason = reason.trim();
      await adminApiFetch(`/api/v1/admin/admins/${account.id}`, {
        method: "PATCH",
        body: {
          name: trimmedName,
          role,
          ...(trimmedReason ? { reason: trimmedReason } : {}),
        },
      });
      toast({ title: "مشخصات مدیر به‌روزرسانی شد", tone: "success" });
      setEditOpen(false);
      router.refresh();
    } catch (caught) {
      if (codeOf(caught) === "CONFLICT_001") {
        setError("امکان تغییر نقش آخرین مدیر کل فعال وجود ندارد.");
      } else {
        setError(messageOf(caught));
      }
    } finally {
      setBusy(false);
    }
  }

  async function submitToggle() {
    setBusy(true);
    setError(null);
    try {
      const trimmedReason = reason.trim();
      const nextActive = !account.is_active;
      await adminApiFetch(`/api/v1/admin/admins/${account.id}`, {
        method: "PATCH",
        body: {
          is_active: nextActive,
          ...(trimmedReason ? { reason: trimmedReason } : {}),
        },
      });
      toast({
        title: nextActive ? "حساب مدیر فعال شد" : "حساب مدیر غیرفعال شد",
        tone: "success",
      });
      setToggleOpen(false);
      router.refresh();
    } catch (caught) {
      if (codeOf(caught) === "CONFLICT_001") {
        setError("امکان غیرفعال‌سازی آخرین مدیر کل فعال وجود ندارد.");
      } else {
        setError(messageOf(caught));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="secondary"
        size="sm"
        onClick={openEdit}
        data-testid={`admin-edit-${account.id}`}
      >
        {copy.admin.editRow}
      </Button>
      <Button
        variant="ghost"
        size="sm"
        className={
          account.is_active
            ? "text-danger hover:text-danger"
            : "text-primary-hover hover:text-primary-hover"
        }
        onClick={openToggle}
        data-testid={`admin-toggle-${account.id}`}
      >
        {account.is_active ? copy.admin.deactivate : copy.admin.activate}
      </Button>

      <ConfirmDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        title="ویرایش حساب مدیریت"
        description={copy.admin.roleChangeConsequence}
        confirmLabel={copy.common.save}
        loading={busy}
        onConfirm={submitEdit}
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
          <Textarea
            label={copy.admin.reasonOptionalLabel}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={300}
            hint="حداکثر ۳۰۰ نویسه."
          />
        </div>
      </ConfirmDialog>

      <ConfirmDialog
        open={toggleOpen}
        onOpenChange={setToggleOpen}
        title={
          account.is_active
            ? `حساب مدیریت «${account.name}» غیرفعال شود؟`
            : `حساب مدیریت «${account.name}» فعال شود؟`
        }
        description={
          account.is_active
            ? "با غیرفعال‌سازی، تمام نشست‌های فعال این مدیر بلافاصله باطل می‌شوند و امکان ورود به پنل نخواهد داشت."
            : "پس از فعال‌سازی، این مدیر می‌تواند دوباره با شمارهٔ موبایل خود وارد پنل شود."
        }
        confirmLabel={account.is_active ? copy.admin.deactivate : copy.admin.activate}
        tone={account.is_active ? "danger" : "primary"}
        loading={busy}
        onConfirm={submitToggle}
      >
        <div className="flex flex-col gap-3">
          {error ? <Alert tone="danger" title="خطا">{error}</Alert> : null}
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
