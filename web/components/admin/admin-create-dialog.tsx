"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { adminApiFetch, codeOf, messageOf } from "@/lib/api/client";
import { cn } from "@/lib/cn";
import { copy } from "@/lib/copy";
import { status } from "@/lib/status";
import type { AdminRole, AdminUserRow, Paginated } from "@/lib/types";
import { isValidIranMobile, normalizePhoneInput } from "@/lib/validation";

const ROLE_OPTIONS: { value: AdminRole; label: string }[] = [
  { value: "support", label: status.adminRole("support") },
  { value: "dispute_reviewer", label: status.adminRole("dispute_reviewer") },
  { value: "admin", label: status.adminRole("admin") },
];

export function AdminCreateDialog() {
  const router = useRouter();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"user" | "phone">("user");

  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedUser, setSelectedUser] = useState<AdminUserRow | null>(null);

  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<AdminRole>("support");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || tab !== "user") return;
    let active = true;
    const handle = window.setTimeout(async () => {
      setSearching(true);
      try {
        const params = new URLSearchParams({ limit: "8" });
        if (query.trim()) params.set("q", query.trim());
        const res = await adminApiFetch<Paginated<AdminUserRow>>(
          `/api/v1/admin/users?${params.toString()}`,
        );
        if (active) setUsers(res.data);
      } catch {
        if (active) setUsers([]);
      } finally {
        if (active) setSearching(false);
      }
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(handle);
    };
  }, [open, tab, query]);

  function openModal() {
    setTab("user");
    setQuery("");
    setSelectedUser(null);
    setPhone("");
    setName("");
    setRole("support");
    setReason("");
    setError(null);
    setOpen(true);
  }

  function selectUser(user: AdminUserRow) {
    setSelectedUser(user);
    if (user.display_name && user.display_name !== "بدون نام") {
      setName(user.display_name);
    }
    setError(null);
  }

  async function submit() {
    setError(null);
    if (tab === "user" && !selectedUser) {
      setError(copy.admin.selectUserRequired);
      return;
    }
    if (tab === "phone" && !isValidIranMobile(phone)) {
      setError(copy.auth.invalidPhone);
      return;
    }
    const trimmedName = name.trim();
    if (trimmedName.length < 2 || trimmedName.length > 60) {
      setError("نام مدیر باید بین ۲ تا ۶۰ کاراکتر باشد.");
      return;
    }

    setBusy(true);
    try {
      const trimmedReason = reason.trim();
      await adminApiFetch("/api/v1/admin/admins", {
        method: "POST",
        body: {
          ...(tab === "user" && selectedUser
            ? { user_id: selectedUser.id }
            : { phone: normalizePhoneInput(phone) }),
          name: trimmedName,
          role,
          ...(trimmedReason ? { reason: trimmedReason } : {}),
        },
      });
      toast({ title: "مدیر جدید اضافه شد", tone: "success" });
      setOpen(false);
      router.refresh();
    } catch (caught) {
      if (codeOf(caught) === "CONFLICT_001") {
        setError(copy.admin.duplicatePhoneError);
      } else {
        setError(messageOf(caught));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button
        variant="primary"
        onClick={openModal}
        data-testid="admin-create-trigger"
      >
        <Plus aria-hidden className="size-4" />
        {copy.admin.addAdmin}
      </Button>

      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={copy.admin.addAdmin}
        description={copy.admin.promoteConsequence}
        confirmLabel={copy.admin.addAdmin}
        loading={busy}
        onConfirm={submit}
      >
        <div className="flex flex-col gap-3">
          {error ? <Alert tone="danger" title="خطا">{error}</Alert> : null}

          <Tabs
            value={tab}
            onValueChange={(next) => {
              setTab(next as "user" | "phone");
              setError(null);
            }}
          >
            <TabsList>
              <TabsTrigger value="user">{copy.admin.tabFromUsers}</TabsTrigger>
              <TabsTrigger value="phone">{copy.admin.tabByPhone}</TabsTrigger>
            </TabsList>

            <TabsContent value="user" className="flex flex-col gap-2.5">
              <Input
                label="جست‌وجوی کاربر"
                placeholder={copy.admin.searchUserPlaceholder}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              <div className="max-h-44 overflow-y-auto rounded-sm border border-border bg-surface">
                {searching ? (
                  <p className="type-caption p-3 text-ink-muted">{copy.common.loading}</p>
                ) : users.length === 0 ? (
                  <p className="type-caption p-3 text-ink-muted">کاربری یافت نشد.</p>
                ) : (
                  <ul className="divide-y divide-border">
                    {users.map((user) => {
                      const alreadyAdmin = Boolean(user.admin_account);
                      const inactive =
                        user.status === "suspended" || user.status === "deactivated";
                      const disabled = alreadyAdmin || inactive;
                      const selected = selectedUser?.id === user.id;
                      return (
                        <li key={user.id}>
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() => selectUser(user)}
                            className={cn(
                              "flex w-full items-center justify-between gap-2 px-3 py-2 text-start transition-colors",
                              selected
                                ? "bg-primary-soft text-ink"
                                : "hover:bg-surface-muted/70",
                              disabled && "cursor-not-allowed opacity-60",
                            )}
                          >
                            <span className="min-w-0">
                              <span className="type-body-sm block truncate font-medium text-ink">
                                {user.display_name}
                              </span>
                              <span className="type-caption text-ink-muted" dir="ltr">
                                {user.phone_masked}
                              </span>
                            </span>
                            <span className="flex shrink-0 items-center gap-1.5">
                              {user.admin_account ? (
                                <Badge tone="primary">
                                  {status.adminRole(user.admin_account.role)}
                                </Badge>
                              ) : inactive ? (
                                <Badge tone="danger">{status.user(user.status).label}</Badge>
                              ) : selected ? (
                                <Badge tone="success">انتخاب‌شده</Badge>
                              ) : null}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </TabsContent>

            <TabsContent value="phone">
              <Input
                label="شمارهٔ موبایل"
                inputMode="tel"
                dir="ltr"
                placeholder="09123456789"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
              />
            </TabsContent>
          </Tabs>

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
    </>
  );
}
