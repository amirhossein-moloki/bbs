export interface PaymentInitResponse {
  payment_id: string;
  redirect_url: string;
}

/**
 * Resolves gateway navigation so local mock payments open `/payment/mock`
 * instead of bypassing straight to the callback URL via Next.js router.
 */
export function paymentNavigationTarget(
  loanId: string,
  result: PaymentInitResponse,
): { mode: "internal" | "external"; url: string } {
  if (
    result.redirect_url.startsWith("/payment/mock") ||
    result.redirect_url.includes("/api/v1/payments/callback?trackId=mock-")
  ) {
    return {
      mode: "internal",
      url: result.redirect_url.startsWith("/payment/mock")
        ? result.redirect_url
        : `/payment/mock?loan=${encodeURIComponent(loanId)}&payment=${encodeURIComponent(result.payment_id)}`,
    };
  }
  return { mode: "external", url: result.redirect_url };
}
