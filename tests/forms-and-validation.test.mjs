import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  BRAND_CATEGORIES,
  categoryOptionsFor,
  isDuplicateBrandName,
  validateBrandProfile,
} from "@/lib/brandForm";
import {
  buildOfferLabel,
  generateRedemptionCode,
  isOfferValueRequired,
  isRedundantDealCopy,
  normalizeDealCopy,
  parseDateTime,
  parseOfferLabel,
  splitDateTime,
  validateOfferValue,
  validateSchedule,
} from "@/lib/dealForm";
import {
  buildMailtoUrl,
  needsBrandName,
  parseInquiryType,
  validateInquiry,
} from "@/lib/inquiryForm";
import { validatePasswordStrength } from "@/lib/passwordPolicy";
import {
  formatVerificationRejectReason,
  VERIFICATION_REJECT_REASONS,
} from "@/lib/verificationRejectReasons";

describe("dealForm helpers", () => {
  it("validates offer types and values", () => {
    assert.equal(isOfferValueRequired("bogo"), false);
    assert.equal(isOfferValueRequired("percentage_off"), true);
    assert.equal(validateOfferValue("bogo", ""), null);
    assert.equal(validateOfferValue("percentage_off", "20"), null);
    assert.equal(validateOfferValue("percentage_off", "15%"), null);
    assert.match(validateOfferValue("percentage_off", "0") ?? "", /1 and 100/);
    assert.match(validateOfferValue("percentage_off", "105") ?? "", /1 and 100/);
    assert.equal(validateOfferValue("flat_amount_off", "Rs. 500"), null);
    assert.match(validateOfferValue("flat_amount_off", "abc") ?? "", /positive number/);
    assert.match(validateOfferValue("custom", "  ") ?? "", /required/);
  });

  it("builds and parses offer labels consistently", () => {
    assert.equal(buildOfferLabel("percentage_off", "25%"), "25% OFF");
    assert.deepEqual(parseOfferLabel("25% OFF"), {
      offerType: "percentage_off",
      offerValue: "25",
    });

    assert.equal(buildOfferLabel("bogo", "ignored"), "BUY 1 GET 1");
    assert.deepEqual(parseOfferLabel("BUY 1 GET 1"), {
      offerType: "bogo",
      offerValue: "",
    });

    assert.equal(buildOfferLabel("free_trial", "1 Month"), "FREE 1 Month");
    assert.deepEqual(parseOfferLabel("FREE 1 Month"), {
      offerType: "free_trial",
      offerValue: "1 Month",
    });
    assert.deepEqual(parseOfferLabel("FREE 1 Hour"), {
      offerType: "free_trial",
      offerValue: "1 Hour",
    });
    assert.deepEqual(parseOfferLabel("FREE 30 Mins"), {
      offerType: "free_trial",
      offerValue: "30 Mins",
    });
    assert.deepEqual(parseOfferLabel("FREE 2 Classes"), {
      offerType: "free_trial",
      offerValue: "2 Classes",
    });
    assert.deepEqual(parseOfferLabel("FREE First Session"), {
      offerType: "free_trial",
      offerValue: "First Session",
    });
    assert.deepEqual(parseOfferLabel("FREE Coffee"), {
      offerType: "free_item",
      offerValue: "Coffee",
    });
    assert.deepEqual(parseOfferLabel("FREE Mint Tea"), {
      offerType: "free_item",
      offerValue: "Mint Tea",
    });
    assert.deepEqual(parseOfferLabel("FREE Birthday Cake"), {
      offerType: "free_item",
      offerValue: "Birthday Cake",
    });

    assert.equal(buildOfferLabel("flat_amount_off", "Rs. 500"), "Rs. 500 OFF");
    assert.deepEqual(parseOfferLabel("Rs. 500 OFF"), {
      offerType: "flat_amount_off",
      offerValue: "Rs. 500",
    });
  });

  it("generates unambiguous UD- redemption codes", () => {
    for (let i = 0; i < 20; i += 1) {
      const code = generateRedemptionCode();
      assert.match(code, /^UD-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{10}$/);
      assert.equal(/[01OIL]/.test(code.slice(3)), false);
    }
  });

  it("parses and splits dates without allowing calendar rollovers", () => {
    const valid = parseDateTime("2026-02-28", "09:30");
    assert.ok(valid instanceof Date);
    assert.equal(valid.getFullYear(), 2026);
    assert.equal(valid.getMonth(), 1);
    assert.equal(valid.getDate(), 28);
    assert.equal(valid.getHours(), 9);
    assert.equal(valid.getMinutes(), 30);

    assert.equal(parseDateTime("2026-02-31", "09:30"), null);
    assert.equal(parseDateTime("2026-13-01", "09:30"), null);
    assert.equal(parseDateTime("2026-05-10", "25:00"), null);
    assert.equal(parseDateTime("not-a-date", "09:30"), null);

    const roundTrip = splitDateTime(valid.toISOString());
    assert.deepEqual(roundTrip, { date: "2026-02-28", time: "09:30" });
    assert.deepEqual(splitDateTime(null), { date: "", time: "" });
  });

  it("validates schedules and detects redundant deal copy", () => {
    const t1 = new Date(Date.now() + 60_000);
    const t2 = new Date(Date.now() + 120_000);
    const pastStart = new Date(Date.now() - 120_000);
    const past = new Date(Date.now() - 60_000);

    assert.match(
      validateSchedule(null, null, { startRequired: true }) ?? "",
      /Start date/,
    );
    assert.match(validateSchedule(t2, t1) ?? "", /on or after/);
    assert.match(validateSchedule(null, past) ?? "", /in the future/);
    assert.match(
      validateSchedule(pastStart, past, { requireFutureEnd: true }) ?? "",
      /in the future/,
    );
    assert.equal(validateSchedule(t1, t2, { requireFutureEnd: true }), null);
    assert.equal(validateSchedule(t1, t2), null);

    assert.equal(normalizeDealCopy("20% OFF student offer."), "20% off");
    assert.equal(isRedundantDealCopy("20% OFF student offer!", "20% OFF"), true);
    assert.equal(
      isRedundantDealCopy("Valid on all espresso drinks", "20% OFF"),
      false,
    );
  });
});

describe("brandForm, inquiryForm, passwordPolicy, and rejectReasons", () => {
  it("handles brand category options, validation, and duplicate detection", () => {
    assert.equal(categoryOptionsFor("Travel").length, BRAND_CATEGORIES.length + 1);
    assert.equal(
      categoryOptionsFor("Custom Niche").at(-1)?.value,
      "Custom Niche",
    );
    assert.match(validateBrandProfile({ name: "  " }) ?? "", /required/);
    assert.match(
      validateBrandProfile({ name: "UniCafe", websiteUrl: "javascript:alert(1)" }) ?? "",
      /valid http\(s\)/i,
    );
    assert.equal(
      validateBrandProfile({ name: "UniCafe", websiteUrl: "https://unicafe.lk" }),
      null,
    );
    assert.equal(validateBrandProfile({ name: "UniCafe" }), null);

    assert.equal(isDuplicateBrandName({ code: "23505" }), true);
    assert.equal(
      isDuplicateBrandName(new Error("duplicate key value violates unique constraint")),
      true,
    );
    assert.equal(isDuplicateBrandName({ message: "permission denied" }), false);
  });

  it("validates inquiry types and required fields", () => {
    assert.equal(parseInquiryType(["partner", "support"]), "partner");
    assert.equal(parseInquiryType("unknown"), "general");
    assert.equal(needsBrandName("partner"), true);
    assert.equal(needsBrandName("event"), true);
    assert.equal(needsBrandName("support"), false);

    assert.match(
      validateInquiry({
        name: "Asha",
        email: "bad-email",
        inquiryType: "general",
        brandName: "",
        message: "Hello",
      }) ?? "",
      /valid email/,
    );
    assert.match(
      validateInquiry({
        name: "Asha",
        email: "asha@example.com",
        inquiryType: "partner",
        brandName: " ",
        message: "Hello",
      }) ?? "",
      /Brand/,
    );
    assert.equal(
      validateInquiry({
        name: "Asha",
        email: "asha@example.com",
        inquiryType: "support",
        brandName: "",
        message: "Need help",
      }),
      null,
    );

    assert.equal(
      buildMailtoUrl("asha@example.com", "Re: Help\r\nBcc: evil@attacker.com"),
      "mailto:asha%40example.com?subject=Re%3A%20Help%20Bcc%3A%20evil%40attacker.com",
    );
    assert.equal(
      buildMailtoUrl("asha@example.com?bcc=evil@attacker.com", "Hi"),
      null,
    );
  });

  it("enforces password strength rules", () => {
    assert.match(validatePasswordStrength("Ab1") ?? "", /at least 8/);
    assert.match(validatePasswordStrength(`Ab1${"a".repeat(70)}`) ?? "", /72/);
    assert.match(validatePasswordStrength("alllowercase1") ?? "", /uppercase/);
    assert.match(validatePasswordStrength("ALLUPPERCASE1") ?? "", /lowercase/);
    assert.match(validatePasswordStrength("NoDigitsHere") ?? "", /number/);
    assert.equal(validatePasswordStrength("UniDeals2026"), null);
  });

  it("formats verification rejection reasons", () => {
    assert.equal(VERIFICATION_REJECT_REASONS.length, 5);
    assert.equal(formatVerificationRejectReason("unreadable", ""), "Unreadable ID");
    assert.equal(
      formatVerificationRejectReason("mismatch", "Name differs"),
      "Details do not match the ID: Name differs",
    );
    assert.equal(formatVerificationRejectReason("other", "  Expired card  "), "Expired card");
    assert.equal(formatVerificationRejectReason("other", "  "), "Other");
  });
});
