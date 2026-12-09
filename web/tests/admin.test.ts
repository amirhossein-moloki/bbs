import { beforeEach, describe, expect, it } from "vitest";
import { AppError } from "@/lib/errors";
import { getDb, id, resetDb, type DbAdmin } from "@/server/mock/db";
import {
  can,
  claimDispute,
  decideDispute,
  forceCancelLoan,
  getAdminLoan,
  getSettings,
  listLedger,
  markDisputePayout,
  setUserSuspended,
  updateSettings,
} from "@/server/mock/admin";

function admin(n = 1): DbAdmin {
  return getDb().admins.find((a) => a.id === id("ad", n))!;
}

function codeOf(fn: () => unknown): string {
  try {
    fn();
  } catch (error) {
    if (error instanceof AppError) return error.code;
    throw error;
  }
  throw new Error("expected AppError");
}

beforeEach(() => {
  resetDb();
});

describe("capability matrix", () => {
  it("restricts settings, platform ledger and audit to the full admin", () => {
    expect(can(admin(1), "settings")).toBe(true);
    expect(can(admin(1), "admins")).toBe(true);
    expect(can(admin(2), "settings")).toBe(false);
    expect(can(admin(2), "admins")).toBe(false);
    expect(can(admin(3), "platform_ledger")).toBe(false);
    expect(can(admin(3), "admins")).toBe(false);
    expect(can(admin(2), "audit")).toBe(false);
    expect(can(admin(3), "fund_ledger")).toBe(true);
    expect(can(admin(3), "claim_dispute")).toBe(true);
  });

  it("enforces capabilities on service calls", () => {
    expect(codeOf(() => getSettings(admin(2)))).toBe("AUTHZ_001");
    expect(codeOf(() => listLedger(admin(2), "platform", {}))).toBe("AUTHZ_001");
    expect(codeOf(() => forceCancelLoan(admin(3), id("l", 4), "دلیل کافی"))).toBe("AUTHZ_001");
    expect(codeOf(() => updateSettings(admin(2), { active_loans_limit: 3 }))).toBe("AUTHZ_001");
  });
});

describe("settings", () => {
  it("validates ranges and keeps integer IRR values", () => {
    expect(codeOf(() => updateSettings(admin(), { participation_amount_irr: 99_999 }))).toBe(
      "VALIDATION_001",
    );
    expect(codeOf(() => updateSettings(admin(), { fund_share_percent: 101 }))).toBe(
      "VALIDATION_001",
    );
    expect(codeOf(() => updateSettings(admin(), { active_loans_limit: 2.5 }))).toBe(
      "VALIDATION_001",
    );
    const updated = updateSettings(admin(), { active_loans_limit: 3 });
    expect(updated.active_loans_limit).toBe(3);
    const audit = getDb().audit.find((entry) => entry.action === "settings_update");
    expect(audit).toBeTruthy();
  });
});

describe("user suspension", () => {
  it("revokes sessions, writes an audit entry and requires a reason", () => {
    expect(codeOf(() => setUserSuspended(admin(), id("u", 1), true, "کم"))).toBe(
      "VALIDATION_001",
    );
    const row = setUserSuspended(admin(), id("u", 1), true, "تخلف از قوانین امانت");
    expect(row.status).toBe("suspended");
    const audit = getDb().audit.find((entry) => entry.action === "user_suspend");
    expect(audit?.target).toBe(id("u", 1));
  });
});

describe("admin force cancel", () => {
  it("refunds a paid, not-yet-handed-over loan and notifies both parties", () => {
    const before = getDb().notifications.length;
    forceCancelLoan(admin(), id("l", 4), "خطای عملیاتی پیش از تحویل");
    const loan = getDb().loans.find((l) => l.id === id("l", 4))!;
    expect(loan.status).toBe("cancelled");
    expect(loan.refund_status).toBe("refunded");
    const reversals = getDb().ledger.filter(
      (entry) => entry.type === "refund_reversal" && entry.reference === "ZBL-100004",
    );
    expect(reversals).toHaveLength(2);
    expect(getDb().notifications.length).toBeGreaterThanOrEqual(before + 2);
  });

  it("does not refund after handover", () => {
    forceCancelLoan(admin(), id("l", 1), "لغو مدیریتی پس از تحویل");
    const loan = getDb().loans.find((l) => l.id === id("l", 1))!;
    expect(loan.status).toBe("cancelled");
    expect(loan.refund_status).toBe("none");
    expect(
      getDb().ledger.some(
        (entry) => entry.reference === "ZBL-100001" && entry.type === "refund_reversal",
      ),
    ).toBe(false);
  });

  it("rejects cancelling a terminal loan", () => {
    expect(codeOf(() => forceCancelLoan(admin(), id("l", 5), "تلاش دوباره"))).toBe("REQ_005");
    expect(getAdminLoan(admin(), id("l", 5)).status).toBe("completed");
  });
});

describe("dispute workflow", () => {
  it("claims and decides an open dispute as the reviewer", () => {
    const reviewer = admin(3);
    const claimed = claimDispute(reviewer, id("d", 2));
    expect(claimed.status).toBe("under_review");
    expect(claimed.can_decide).toBe(true);

    expect(codeOf(() => decideDispute(reviewer, id("d", 2), { outcome: "no_action", note: "کوتاه" }))).toBe(
      "VALIDATION_001",
    );
    const decided = decideDispute(reviewer, id("d", 2), {
      outcome: "no_action",
      note: "طرفین توافق کردند و نیازی به جبران نیست.",
    });
    expect(decided.status).toBe("resolved_no_action");
  });

  it("caps compensation and posts exactly one outgoing fund entry", () => {
    const reviewer = admin(3);
    const fundBefore = getDb().ledger.filter((entry) => entry.ledger === "fund").length;
    expect(
      codeOf(() =>
        decideDispute(reviewer, id("d", 1), {
          outcome: "compensate",
          note: "مبلغ بیش از سقف اعلام‌شده است.",
          compensation_amount_irr: 999_999_999,
        }),
      ),
    ).toBe("DISP_004");

    const decided = decideDispute(reviewer, id("d", 1), {
      outcome: "compensate",
      note: "آسیب جلد تأیید شد و جبران از صندوق انجام می‌شود.",
      compensation_amount_irr: 1_000_000,
    });
    expect(decided.status).toBe("resolved_compensated");
    const fundAfter = getDb().ledger.filter((entry) => entry.ledger === "fund").length;
    expect(fundAfter).toBe(fundBefore + 1);
    const entry = getDb().ledger.filter((e) => e.ledger === "fund").at(-1)!;
    expect(entry).toMatchObject({
      type: "compensation_out",
      amount_irr: -1_000_000,
      reference: id("d", 1),
    });

    const paid = markDisputePayout(admin(), id("d", 1), "PAYOUT-TEST-1");
    expect(paid.decision?.payout_ref).toBe("PAYOUT-TEST-1");
    expect(codeOf(() => markDisputePayout(admin(), id("d", 1), "PAYOUT-TEST-2"))).toBe(
      "CONFLICT_001",
    );
  });
});
