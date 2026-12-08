import { beforeEach, describe, expect, it } from "vitest";
import { AppError } from "@/lib/errors";
import { getDb, id, resetDb } from "@/server/mock/db";
import {
  acceptRequest,
  cancelLoan,
  confirmHandover,
  confirmReturn,
  createRequest,
  initPayment,
  listRequests,
  sendHandoverCode,
  sendReturnCode,
  simulatePayment,
} from "@/server/mock/lending";

function user(n: number) {
  return getDb().users.find((u) => u.id === id("u", n))!;
}

function book(n: number) {
  return getDb().books.find((b) => b.id === id("b", n))!;
}

function request(id_: string) {
  return getDb().requests.find((r) => r.id === id_);
}

function loan(id_: string) {
  return getDb().loans.find((l) => l.id === id_)!;
}

function errorCode(fn: () => unknown): string {
  try {
    fn();
  } catch (error) {
    if (error instanceof AppError) return error.code;
    throw error;
  }
  throw new Error("expected AppError");
}

async function startAwaitingHandover() {
  const borrower = user(3);
  const owner = user(2);
  const req = createRequest(borrower, book(6).id);
  const accepted = acceptRequest(owner, req.id);
  const paymentId = loan(accepted.id).payment_id!;
  simulatePayment(paymentId, true);
  return { borrower, owner, loanId: accepted.id, paymentId };
}

beforeEach(() => {
  resetDb();
});

describe("request acceptance", () => {
  it("creates a 24h payment window and rejects the other pending requests", () => {
    const accepted = acceptRequest(user(1), id("r", 3));
    expect(accepted.status).toBe("awaiting_payment");
    expect(request(id("r", 2))?.status).toBe("rejected");
    expect(request(id("r", 8))?.status).toBe("rejected");
    expect(request(id("r", 1))?.status).toBe("pending");

    const deadline = new Date(accepted.payment.deadline_at!).getTime();
    const diffHours = (deadline - Date.now()) / 3_600_000;
    expect(diffHours).toBeGreaterThan(23);
    expect(diffHours).toBeLessThanOrEqual(24);
  });

  it("blocks a borrower who already holds the maximum number of open loans", () => {
    // nima holds l3 (awaiting_payment) and l4 (awaiting_handover) = limit 2
    expect(errorCode(() => createRequest(user(4), book(6).id))).toBe("REQ_003");
  });

  it("rejects an owner requesting their own book", () => {
    expect(errorCode(() => createRequest(user(2), book(6).id))).toBe("REQ_002");
  });

  it("expires pending requests past their deadline when jobs run", () => {
    const pending = request(id("r", 1))!;
    pending.expires_at = new Date(Date.now() - 60_000).toISOString();
    listRequests(user(1), {});
    expect(request(id("r", 1))?.status).toBe("expired");
  });
});

describe("payment and ledger", () => {
  it("splits the fixed fee 75/25 and appends both ledger entries", () => {
    const req = createRequest(user(3), book(6).id);
    const accepted = acceptRequest(user(2), req.id);
    expect(accepted.payment.amount_irr).toBe(200_000);
    expect(accepted.payment.fund_share_irr).toBe(150_000);
    expect(accepted.payment.platform_share_irr).toBe(50_000);

    const paymentId = loan(accepted.id).payment_id!;
    const fundBefore = getDb().ledger.filter((entry) => entry.ledger === "fund").length;
    const platformBefore = getDb().ledger.filter((entry) => entry.ledger === "platform").length;

    const result = simulatePayment(paymentId, true);
    expect(result.status).toBe("paid");
    expect(loan(accepted.id).status).toBe("awaiting_handover");

    const track = getDb().payments.find((p) => p.id === paymentId)!.track_id;
    const fundEntries = getDb().ledger.filter((entry) => entry.ledger === "fund").slice(fundBefore);
    const platformEntries = getDb().ledger
      .filter((entry) => entry.ledger === "platform")
      .slice(platformBefore);
    expect(fundEntries).toHaveLength(1);
    expect(platformEntries).toHaveLength(1);
    expect(fundEntries[0]).toMatchObject({
      type: "contribution_in",
      amount_irr: 150_000,
      reference: track,
    });
    expect(platformEntries[0]).toMatchObject({
      type: "commission_in",
      amount_irr: 50_000,
      reference: track,
    });
  });

  it("is idempotent for repeated success callbacks", () => {
    const req = createRequest(user(3), book(6).id);
    const accepted = acceptRequest(user(2), req.id);
    const paymentId = loan(accepted.id).payment_id!;
    simulatePayment(paymentId, true);
    const count = getDb().ledger.length;
    simulatePayment(paymentId, true);
    expect(getDb().ledger.length).toBe(count);
  });

  it("rejects payment creation for someone other than the borrower", () => {
    const req = createRequest(user(3), book(6).id);
    const accepted = acceptRequest(user(2), req.id);
    expect(errorCode(() => initPayment(user(2), accepted.id))).toBe("AUTHZ_001");
  });
});

describe("custody codes", () => {
  it("locks the handover code after five wrong attempts and refuses the correct code", async () => {
    const { owner, loanId } = await startAwaitingHandover();
    sendHandoverCode(owner, loanId);

    for (let attempt = 1; attempt <= 4; attempt += 1) {
      expect(errorCode(() => confirmHandover(owner, loanId, "000000"))).toBe("CODE_001");
    }
    expect(errorCode(() => confirmHandover(owner, loanId, "000000"))).toBe("CODE_003");
    expect(loan(loanId).codes.handover.locked).toBe(true);
    expect(errorCode(() => confirmHandover(owner, loanId, "123456"))).toBe("CODE_003");
    expect(loan(loanId).status).toBe("awaiting_handover");
  });

  it("only lets the owner enter the handover code and only the borrower the return code", async () => {
    const { borrower, owner, loanId } = await startAwaitingHandover();
    sendHandoverCode(owner, loanId);
    expect(errorCode(() => confirmHandover(borrower, loanId, "123456"))).toBe("CODE_005");

    confirmHandover(owner, loanId, "123456");
    sendReturnCode(borrower, loanId);
    expect(errorCode(() => confirmReturn(owner, loanId, "123456"))).toBe("CODE_005");
  });
});

describe("full lifecycle", () => {
  it("completes a loan and sets the due date from handover plus the book duration", async () => {
    const { borrower, owner, loanId } = await startAwaitingHandover();
    const sent = sendHandoverCode(owner, loanId);
    expect(sent.sent).toBe(true);

    const active = confirmHandover(owner, loanId, "123456");
    expect(active.status).toBe("active");
    expect(loan(loanId).handover_at).not.toBeNull();

    const due = new Date(loan(loanId).due_date!).getTime();
    const expected = Date.now() + book(6).duration_days * 86_400_000;
    expect(Math.abs(due - expected)).toBeLessThan(10_000);

    sendReturnCode(borrower, loanId);
    const completed = confirmReturn(borrower, loanId, "123456");
    expect(completed.status).toBe("completed");
    expect(loan(loanId).returned_at).not.toBeNull();
  });
});

describe("refunds", () => {
  it("reverses both ledger entries when a paid loan is cancelled before handover", () => {
    // seeded l4 is awaiting_handover with a paid payment
    const paidLoan = loan(id("l", 4));
    const detail = cancelLoan(user(4), paidLoan.id, "انصراف پیش از تحویل");
    expect(detail.status).toBe("cancelled");
    expect(paidLoan.refund_status).toBe("refunded");

    const reversals = getDb().ledger.filter(
      (entry) => entry.reference === "ZBL-100004" && entry.type === "refund_reversal",
    );
    expect(reversals).toHaveLength(2);
    const fund = reversals.find((entry) => entry.ledger === "fund")!;
    const platform = reversals.find((entry) => entry.ledger === "platform")!;
    expect(fund.amount_irr).toBe(-150_000);
    expect(platform.amount_irr).toBe(-50_000);
  });

  it("does not allow cancelling after handover", async () => {
    const { borrower, owner, loanId } = await startAwaitingHandover();
    sendHandoverCode(owner, loanId);
    confirmHandover(owner, loanId, "123456");
    expect(errorCode(() => cancelLoan(borrower, loanId, "دیر شده"))).toBe("REQ_005");
  });
});
