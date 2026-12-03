import { describe, expect, it } from "vitest";
import { isValidReference, safeCheckoutUrl } from "@/lib/billing/redirect";

describe("safeCheckoutUrl", () => {
  it("accepts Paystack https links", () => {
    expect(safeCheckoutUrl("https://checkout.paystack.com/abc123")).toBe("https://checkout.paystack.com/abc123");
    expect(safeCheckoutUrl("https://paystack.com/pay/x")).not.toBeNull();
  });
  it("rejects other hosts, look-alikes, http, scripts and credentials", () => {
    for (const bad of [
      "https://evil.example/pay",
      "https://paystack.com.evil.example/pay",
      "https://notpaystack.com/pay",
      "http://checkout.paystack.com/abc",
      "javascript:alert(1)",
      "https://user:pw@checkout.paystack.com/abc",
      "//checkout.paystack.com/abc",
      "",
      undefined,
      42,
    ]) expect(safeCheckoutUrl(bad)).toBeNull();
  });
});

describe("isValidReference", () => {
  it("accepts normal references and rejects junk", () => {
    expect(isValidReference("T123456789012")).toBe(true);
    expect(isValidReference("ab")).toBe(false);
    expect(isValidReference("<script>alert(1)</script>")).toBe(false);
    expect(isValidReference("a".repeat(101))).toBe(false);
    expect(isValidReference(undefined)).toBe(false);
  });
});
