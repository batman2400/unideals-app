import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildOfferLabel,
  clockToSql,
  colomboParts,
  compactOfferTagline,
  dealMetaLine,
  dealTagline,
  defaultOfferNote,
  emptyOfferDraft,
  formatDiscountLabel,
  FREEBIE_NOTE,
  fullOfferTerms,
  isOfferValueRequired,
  isOfferWindowOpen,
  nextOfferWindowLabel,
  offerColumnPayload,
  offerDraftFromRow,
  parseClockMinutes,
  parsePercent,
  parsePositiveAmount,
  REGULAR_PRICE_NOTE,
  titleIncludesDiscount,
  validateOfferDraft,
  withoutTrailingDiscount,
} from "@/lib/dealForm";
import { mapDeal } from "@/types/database";

describe("structured offer labels and dealTagline", () => {
  it("normalizes spacing around % and strips redundant discounts from titles", () => {
    assert.equal(formatDiscountLabel(" 15 %  OFF "), "15% OFF");
    assert.equal(
      dealMetaLine({ type: "Online", category: "Food & Drink" }),
      "Online • Food & Drink",
    );
    assert.equal(
      withoutTrailingDiscount("Summer Special | 20 % OFF", "20% OFF"),
      "Summer Special",
    );
    assert.equal(
      withoutTrailingDiscount("Winter Deal | 20% OFF!", "20% OFF"),
      "Winter Deal",
    );
    assert.equal(
      withoutTrailingDiscount("Lunch Combo - 15% OFF", "15% OFF"),
      "Lunch Combo",
    );
    assert.equal(titleIncludesDiscount("20% OFF", "20 % OFF"), true);
    assert.equal(titleIncludesDiscount("Weekend 20% OFF", "20% OFF"), true);
    assert.equal(titleIncludesDiscount("Weekend Meal", "20% OFF"), false);

    assert.equal(
      dealTagline({
        title: "20% OFF",
        description: "Valid on burgers",
        brand: "Burger Co",
        discount: "20% OFF",
        type: "In-Store",
        category: "Food & Drink",
      }),
      "Valid on burgers",
    );
    assert.equal(
      dealTagline({
        title: "20% OFF",
        description: "20% OFF student offer",
        brand: "Burger Co",
        discount: "20% OFF",
        type: "In-Store",
        category: "Food & Drink",
      }),
      "In-Store • Food & Drink",
    );
  });

  it("handles stackable and freebie_kind labels and validation", () => {
    assert.equal(isOfferValueRequired("free_item", "upgrade"), false);
    assert.equal(isOfferValueRequired("free_item", "combo"), true);
    assert.equal(buildOfferLabel("free_item", "", "upgrade"), "FREE SIZE UPGRADE");
    assert.equal(
      buildOfferLabel("free_item", "Rs. 950 Combo", "combo"),
      "Rs. 950 Combo",
    );
    assert.equal(buildOfferLabel("stackable", "15%"), "15% OFF");

    assert.equal(parsePositiveAmount("Rs. 1,500"), 1500);
    assert.equal(parsePositiveAmount("Rs. 1,500.50"), 1500.5);
    assert.equal(parsePositiveAmount("1,500.50 Rs."), 1500.5);
    assert.equal(parsePositiveAmount("Rs. -500"), null);
    assert.equal(parsePositiveAmount("-5"), null);
    assert.equal(parsePercent("25%"), 25);
    assert.equal(parsePercent("101"), null);
    assert.equal(parseClockMinutes("14:30"), 870);
    assert.equal(parseClockMinutes("24:00"), null);
    assert.equal(clockToSql("9:05"), "09:05:00");
  });

  it("validates offer drafts, builds column payloads, and reloads rows", () => {
    const base = emptyOfferDraft();
    assert.equal(base.offerType, "percentage_off");

    const invalidStackable = {
      ...base,
      offerType: "stackable",
      offerValue: "20",
      saleExtraPercent: "0",
    };
    assert.match(
      validateOfferDraft(invalidStackable) ?? "",
      /Extra percent off sale items/,
    );

    const invalidHours = {
      ...base,
      offerValue: "15",
      offpeakEnabled: true,
      offpeakDays: [1, 3],
      offpeakStart: "17:00",
      offpeakEnd: "14:00",
    };
    assert.match(validateOfferDraft(invalidHours) ?? "", /later than the start/);

    const validDraft = {
      ...base,
      offerType: "stackable",
      offerValue: "20",
      minSpend: "Rs. 2500",
      saleExtraPercent: "10",
      offpeakEnabled: true,
      offpeakDays: [5, 1, 3, 1],
      offpeakStart: "14:00",
      offpeakEnd: "17:00",
    };
    assert.equal(validateOfferDraft(validDraft), null);

    const payload = offerColumnPayload(validDraft);
    assert.deepEqual(payload, {
      discount: "20% OFF",
      min_spend: 2500,
      sale_extra_percent: 10,
      freebie_kind: null,
      offpeak_days: [1, 3, 5],
      offpeak_start: "14:00:00",
      offpeak_end: "17:00:00",
    });

    const reloaded = offerDraftFromRow({
      discount: payload.discount,
      min_spend: payload.min_spend,
      sale_extra_percent: payload.sale_extra_percent,
      freebie_kind: payload.freebie_kind,
      offpeak_days: payload.offpeak_days,
      offpeak_start: payload.offpeak_start,
      offpeak_end: payload.offpeak_end,
    });
    assert.equal(reloaded.offerType, "stackable");
    assert.equal(reloaded.offerValue, "20");
    assert.equal(reloaded.minSpend, "2500");
    assert.equal(reloaded.saleExtraPercent, "10");
    assert.equal(reloaded.offpeakEnabled, true);
    assert.deepEqual(reloaded.offpeakDays, [1, 3, 5]);
    assert.equal(reloaded.offpeakStart, "14:00");
    assert.equal(reloaded.offpeakEnd, "17:00");

    const upgradeReloaded = offerDraftFromRow({
      discount: "FREE SIZE UPGRADE",
      freebie_kind: "upgrade",
    });
    assert.equal(upgradeReloaded.offerType, "free_item");
    assert.equal(upgradeReloaded.freebieKind, "upgrade");
    assert.equal(upgradeReloaded.offerValue, "");
  });
});

describe("Colombo off-peak windows, offer terms, and mapDeal structured columns", () => {
  it("computes UTC+05:30 Colombo parts and checks open/closed boundaries", () => {
    // 2026-11-30 is Monday. 18:45 UTC = 00:15 Tuesday Colombo (+05:30).
    const rollover = new Date("2026-11-30T18:45:00Z");
    assert.deepEqual(colomboParts(rollover), { isoDay: 2, minutes: 15 });

    const windowDeal = {
      offpeakDays: [1, 3],
      offpeakStart: "14:00:00",
      offpeakEnd: "17:00:00",
    };

    // Monday 14:00 Colombo = 08:30 UTC (inclusive start)
    assert.equal(
      isOfferWindowOpen(windowDeal, new Date("2026-11-30T08:30:00Z")),
      true,
    );
    // Monday 17:00 Colombo = 11:30 UTC (exclusive end)
    assert.equal(
      isOfferWindowOpen(windowDeal, new Date("2026-11-30T11:30:00Z")),
      false,
    );
    // Tuesday 15:00 Colombo = 09:30 UTC (wrong day)
    assert.equal(
      isOfferWindowOpen(windowDeal, new Date("2026-12-01T09:30:00Z")),
      false,
    );
    // No off-peak schedule is always open
    assert.equal(isOfferWindowOpen({}, new Date("2026-12-01T09:30:00Z")), true);
  });

  it("formats nextOfferWindowLabel accurately including same-day-next-week wrap-around", () => {
    const monOnly = {
      offpeakDays: [1],
      offpeakStart: "14:00:00",
      offpeakEnd: "17:00:00",
    };

    // Monday 10:00 Colombo (04:30 UTC) -> opens later today
    assert.equal(
      nextOfferWindowLabel(monOnly, new Date("2026-11-30T04:30:00Z")),
      "Next: today, 2:00 PM",
    );
    // Monday 15:00 Colombo (09:30 UTC) -> currently open -> null
    assert.equal(
      nextOfferWindowLabel(monOnly, new Date("2026-11-30T09:30:00Z")),
      null,
    );
    // Monday 18:00 Colombo (12:30 UTC) -> already closed today -> next Monday, NOT "today"
    assert.equal(
      nextOfferWindowLabel(monOnly, new Date("2026-11-30T12:30:00Z")),
      "Next: Monday, 2:00 PM",
    );

    const monWed = {
      offpeakDays: [1, 3],
      offpeakStart: "14:00:00",
      offpeakEnd: "17:00:00",
    };
    assert.equal(
      nextOfferWindowLabel(monWed, new Date("2026-11-30T12:30:00Z")),
      "Next: Wednesday, 2:00 PM",
    );
  });

  it("formats compact taglines, full offer terms, default notes, and mapDeal structured fields", () => {
    const deal = mapDeal({
      id: 99,
      title: "20% OFF",
      brand: "Cafe",
      discount: "20% OFF",
      type: "In-Store",
      category: "Food & Drink",
      image_url: null,
      description: null,
      store_url: null,
      created_at: "2026-11-30T00:00:00Z",
      min_spend: "1500",
      sale_extra_percent: "10",
      freebie_kind: null,
      offpeak_days: [1, 2, 3],
      offpeak_start: "14:00:00",
      offpeak_end: "17:00:00",
    });

    assert.equal(deal.minSpend, 1500);
    assert.equal(deal.saleExtraPercent, 10);
    assert.equal(deal.freebieKind, null);
    assert.deepEqual(deal.offpeakDays, [1, 2, 3]);
    assert.equal(deal.offpeakStart, "14:00:00");
    assert.equal(deal.offpeakEnd, "17:00:00");

    assert.equal(
      compactOfferTagline(deal),
      "or +10% on sale items · Min Rs. 1,500 · Mon–Wed 2–5 PM",
    );
    assert.deepEqual(fullOfferTerms(deal), [
      "20% off full price, or an extra 10% off sale items",
      "On bills over Rs. 1,500",
      "Mon–Wed, 2:00 PM – 5:00 PM",
    ]);
    assert.equal(defaultOfferNote(deal), null);
    assert.equal(defaultOfferNote({ freebieKind: "combo" }), FREEBIE_NOTE);
    assert.equal(defaultOfferNote({}), REGULAR_PRICE_NOTE);
  });
});
