/**
 * Where a checkout may send the browser. The API returns a Paystack link and we navigate to it,
 * so a tampered or buggy response must never be able to send someone to another site.
 * Returns the link when it is HTTPS on paystack.com (or a subdomain), otherwise null.
 */
export function safeCheckoutUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  try {
    const u = new URL(raw);
    const host = u.hostname.toLowerCase();
    const onPaystack = host === "paystack.com" || host.endsWith(".paystack.com");
    if (u.protocol !== "https:" || !onPaystack || u.username || u.password) return null;
    return u.toString();
  } catch {
    return null;
  }
}

/** A Paystack payment reference: letters, digits and a few separators. Anything else is not ours. */
export function isValidReference(ref: unknown): ref is string {
  return typeof ref === "string" && /^[A-Za-z0-9._=-]{6,100}$/.test(ref);
}

export const CHECKOUT_LINK_ERROR = "We could not open the payment page safely. Please try again.";
