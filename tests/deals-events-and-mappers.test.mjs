import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  formatDealVisibleSchedule,
  formatEventWhen,
  getAdminEventBucket,
  isComingSoonDeal,
  isComingSoonEvent,
  isExpiredDeal,
  isFinishedEvent,
  partitionDeals,
  partitionEvents,
  splitLiveEvents,
} from "@/lib/eventTiming";
import {
  floatingTabBarScrollPadding,
  resolveFloatingTabBarLayout,
  searchFieldTargetLayout,
} from "@/lib/tabBar";
import { brandDirectory, filterDeals, filterDealBrands, uniqueDealBrands } from "@/lib/useDeals";
import { filterEvents } from "@/lib/useEvents";
import {
  computePartnerDealMetrics,
  getPartnerDealLifecycle,
} from "@/lib/usePartnerDeals";
import {
  getAdminDealLifecycle,
  isUserRole,
  mapAdminDeal,
  mapAdminRecentScan,
  mapBrand,
  mapDeal,
  mapEvent,
  mapManualVerification,
  mapPartnerDealStats,
  slugifyTitle,
} from "@/types/database";

const HOUR = 60 * 60 * 1000;

describe("database mappers and lifecycle helpers", () => {
  it("validates roles and maps deals/events/brands/stats/scans/verifications", () => {
    assert.equal(isUserRole("student"), true);
    assert.equal(isUserRole("partner"), true);
    assert.equal(isUserRole("admin"), true);
    assert.equal(isUserRole("guest"), false);

    const deal = mapDeal({
      id: 7,
      title: "20% Off Coffee",
      brand: "Cafe Mocha",
      discount: "20% OFF",
      type: "In-Store",
      category: "Food & Drink",
      image_url: null,
      description: "Valid weekdays",
      store_url: null,
      created_at: "2026-01-01T00:00:00Z",
      end_time: null,
      is_expired: true,
      location_name: "  Colombo 03  ",
      location_address: "  ",
    });
    assert.equal(deal.isExpired, true);
    assert.equal(deal.locationName, "Colombo 03");
    assert.equal(deal.locationAddress, null);

    const ev = mapEvent({
      id: "e1",
      title: "Hackathon",
      description: null,
      organizer_id: "u1",
      start_time: "2026-12-01T10:00:00Z",
      end_time: null,
      location_name: "Main Hall",
      location_address: " ",
      is_online: null,
      category: "academic",
      cover_image_url: null,
      rsvp_count: null,
      created_at: "2026-11-01T00:00:00Z",
      target_audience: "all_students",
      external_registration_url: null,
      university_name: "UoM",
      club_name: null,
      status: "approved",
      publish_at: "2026-11-01T00:00:00Z",
    });
    assert.equal(ev.isOnline, false);
    assert.equal(ev.locationAddress, null);
    assert.equal(ev.rsvpCount, 0);

    const brand = mapBrand({
      id: "b1",
      name: "Cafe Mocha",
      category: "Food & Beverage",
      description: null,
      website_url: "https://cafemocha.lk",
      instagram_handle: "@cafemocha",
      tiktok_handle: null,
      logo_url: null,
    });
    assert.equal(brand.location, null);
    assert.equal(brand.showInDirectory, true);
    assert.equal(
      mapBrand({
        id: "b2",
        name: "Hidden",
        category: null,
        description: null,
        website_url: null,
        instagram_handle: null,
        tiktok_handle: null,
        logo_url: null,
        show_in_directory: false,
      }).showInDirectory,
      false,
    );

    const stats = mapPartnerDealStats({
      deal_id: 7,
      deal_title: "20% Off Coffee",
      deal_type: "In-Store",
      deal_status: "approved",
      start_time: null,
      end_time: null,
      total_reveals: 0,
      total_copies: 0,
      total_click_throughs: 0,
      total_tickets_generated: 12,
      total_tickets_redeemed: 5,
      total_scans: 6,
      confirmed_redemptions: 5,
    });
    assert.equal(stats.confirmedRedemptions, 5);

    assert.equal(
      mapAdminRecentScan({
        id: 1,
        brand: "Cafe Mocha",
        scanned_code: "UD-123",
        scan_result: "valid",
        scan_method: "qr",
        created_at: "2026-11-01T00:00:00Z",
        deals: [{ title: "20% Off Coffee" }],
      }).dealTitle,
      "20% Off Coffee",
    );

    const mv = mapManualVerification({
      id: 99,
      user_id: "u1",
      institution_type: "university",
      institution_name: "UoM",
      course_details: null,
      student_id_number: "2026/001",
      contact_email: null,
      proof_image_url: "u1/front.jpg",
      status: "pending",
      created_at: "2026-11-01T00:00:00Z",
    });
    assert.equal(mv.id, "99");
    assert.equal(mv.method, "manual");

    assert.equal(slugifyTitle("Hello World! 2026"), "hello-world-2026");
  });

  it("matches partner and admin deal lifecycles including legacy expired status", () => {
    const now = new Date("2026-06-01T12:00:00Z");
    const past = "2026-05-01T00:00:00Z";
    const future = "2026-07-01T00:00:00Z";

    const adminLegacyExpired = mapAdminDeal({
      id: 1,
      title: "Old",
      brand: "B",
      discount: "10% OFF",
      type: "Online",
      category: null,
      image_url: null,
      status: "expired",
      redemption_code: null,
      store_url: null,
      partner_id: null,
      expires_at: null,
      max_reveals: null,
      created_at: "2026-01-01T00:00:00Z",
      total_reveals: 0,
      total_copies: 0,
      total_click_throughs: 0,
      total_tickets_generated: 0,
      total_tickets_redeemed: 0,
    });
    assert.equal(getAdminDealLifecycle(adminLegacyExpired, now), "expired");
    assert.equal(
      getAdminDealLifecycle({ dbStatus: "approved", startTime: future, endTime: null }, now),
      "scheduled",
    );
    assert.equal(
      getAdminDealLifecycle({ dbStatus: "approved", startTime: past, endTime: past }, now),
      "expired",
    );
    assert.equal(
      getAdminDealLifecycle({ dbStatus: "active", startTime: past, endTime: future }, now),
      "active",
    );

    const partnerDeals = [
      { id: 1, title: "A", brand: "B", discount: "10%", type: "Online", category: "Food", imageUrl: null, status: "approved", redemptionCode: null, createdAt: past, startTime: past, endTime: future },
      { id: 2, title: "B", brand: "B", discount: "10%", type: "Online", category: "Food", imageUrl: null, status: "approved", redemptionCode: null, createdAt: past, startTime: future, endTime: null },
      { id: 3, title: "C", brand: "B", discount: "10%", type: "Online", category: "Food", imageUrl: null, status: "expired", redemptionCode: null, createdAt: past, startTime: null, endTime: null },
      { id: 4, title: "D", brand: "B", discount: "10%", type: "Online", category: "Food", imageUrl: null, status: "pending", redemptionCode: null, createdAt: past, startTime: null, endTime: null },
    ];
    assert.equal(getPartnerDealLifecycle(partnerDeals[2], now), "expired");
    assert.deepEqual(computePartnerDealMetrics(partnerDeals, now), {
      total: 4,
      active: 1,
      scheduled: 1,
      expired: 1,
      pending: 1,
      rejected: 0,
    });
  });
});

describe("eventTiming, search filters, and tabBar layout", () => {
  it("partitions deals/events and drops finished events cleanly", () => {
    const now = Date.now();
    const baseDeal = {
      id: 1,
      title: "Offer",
      brand: "Brand",
      discount: "10% OFF",
      type: "Online",
      category: "Food & Drink",
      imageUrl: null,
      description: null,
      redemptionCode: null,
      storeUrl: null,
      createdAt: new Date(now - 5 * HOUR).toISOString(),
      startTime: null,
      endTime: null,
      showStartDate: false,
      showEndDate: false,
      isComingSoon: false,
      isExpired: false,
      locationName: null,
      locationAddress: null,
    };

    const live = { ...baseDeal, id: 1, brand: "Alpha" };
    const soonLater = {
      ...baseDeal,
      id: 2,
      brand: "Beta",
      startTime: new Date(now + 10 * HOUR).toISOString(),
    };
    const soonEarlier = {
      ...baseDeal,
      id: 3,
      brand: "Alpha",
      isComingSoon: true,
      startTime: new Date(now + 2 * HOUR).toISOString(),
    };
    const expired = { ...baseDeal, id: 4, isExpired: true };

    assert.equal(isComingSoonDeal(soonEarlier), true);
    assert.equal(isExpiredDeal(expired), true);
    const partitioned = partitionDeals([live, soonLater, soonEarlier, expired]);
    assert.deepEqual(partitioned.live.map((d) => d.id), [1]);
    assert.deepEqual(partitioned.comingSoon.map((d) => d.id), [3, 2]);

    assert.equal(
      formatDealVisibleSchedule({
        startTime: "2026-06-01T10:00:00Z",
        endTime: "2026-06-10T10:00:00Z",
        showStartDate: true,
        showEndDate: false,
      })?.startsWith("Starts "),
      true,
    );
    assert.equal(
      formatDealVisibleSchedule({
        startTime: null,
        endTime: null,
        showStartDate: false,
        showEndDate: false,
      }),
      null,
    );

    const baseEvent = {
      id: "e1",
      title: "Expo",
      description: null,
      organizerId: null,
      startTime: new Date(now + 4 * HOUR).toISOString(),
      endTime: null,
      locationName: "Hall A",
      locationAddress: null,
      isOnline: false,
      category: "social",
      coverImageUrl: null,
      rsvpCount: 0,
      createdAt: new Date(now - HOUR).toISOString(),
      targetAudience: "all_students",
      externalRegistrationUrl: null,
      universityName: "SLIIT",
      clubName: null,
      status: "approved",
      publishAt: new Date(now - HOUR).toISOString(),
      rejectionReason: null,
    };
    const ongoingNoEndRecent = {
      ...baseEvent,
      id: "e2",
      startTime: new Date(now - 2 * HOUR).toISOString(),
    };
    const finishedNoEnd = {
      ...baseEvent,
      id: "e3",
      startTime: new Date(now - 30 * HOUR).toISOString(),
    };
    const comingSoonEvent = {
      ...baseEvent,
      id: "e4",
      publishAt: new Date(now + 5 * HOUR).toISOString(),
    };

    assert.equal(isFinishedEvent(ongoingNoEndRecent, new Date(now)), false);
    assert.equal(isFinishedEvent(finishedNoEnd, new Date(now)), true);
    assert.equal(isComingSoonEvent(comingSoonEvent), true);

    const evPart = partitionEvents([baseEvent, ongoingNoEndRecent, finishedNoEnd, comingSoonEvent]);
    assert.equal(evPart.comingSoon.length, 1);
    const { active, past } = splitLiveEvents(evPart.live);
    assert.equal(active.length, 2);
    assert.deepEqual(past.map((e) => e.id), ["e3"]);
    assert.notEqual(formatEventWhen(baseEvent), "Date TBA");
    assert.equal(formatEventWhen({ ...baseEvent, startTime: "bad" }), "Date TBA");

    assert.equal(filterDeals([live, soonEarlier], "alpha").length, 2);
    const brands = uniqueDealBrands([live, soonEarlier, soonLater]);
    assert.equal(brands[0]?.name, "Alpha");
    assert.equal(brands[0]?.dealCount, 2);
    assert.equal(filterDealBrands(brands, "bet").length, 1);
    const directory = brandDirectory(
      [
        { name: "Zeta", logoUrl: null },
        { name: "Alpha", logoUrl: "https://cdn.example/alpha.png" },
      ],
      [live, soonEarlier, soonLater],
    );
    assert.deepEqual(
      directory.map((brand) => [brand.name, brand.dealCount]),
      [
        ["Alpha", 2],
        ["Beta", 1],
        ["Zeta", 0],
      ],
    );
    assert.equal(directory[0]?.imageUrl, "https://cdn.example/alpha.png");
    const withoutHidden = brandDirectory(
      [
        { name: "Alpha", logoUrl: null },
        { name: "Spa Ceylon", logoUrl: null },
      ],
      [live, soonEarlier, soonLater, { ...baseDeal, id: 99, brand: "Spa Ceylon" }],
      ["Spa Ceylon"],
    );
    assert.deepEqual(
      withoutHidden.map((brand) => [brand.name, brand.dealCount]),
      [
        ["Alpha", 2],
        ["Beta", 1],
      ],
    );
    assert.equal(filterEvents([baseEvent], "sliit").length, 1);
  });

  it("computes non-negative floating tab bar layouts across viewport widths", () => {
    for (const width of [280, 320, 375, 430, 800]) {
      const layout = resolveFloatingTabBarLayout(width, 0, 0);
      assert.ok(layout.gap >= 4);
      assert.ok(layout.searchWidth > 0);
      assert.ok(layout.pillWidth >= 0);
      assert.ok(layout.pillHeight >= 0);
    }
    assert.ok(floatingTabBarScrollPadding(34) > 34);
    assert.ok(searchFieldTargetLayout(390, 44).width > 200);
  });

  it("keeps pending and rejected admin events in other bucket instead of coming_soon or finished", () => {
    const now = new Date("2026-06-01T12:00:00Z");
    const past = "2026-05-01T10:00:00Z";
    const future = "2026-07-01T10:00:00Z";

    assert.equal(
      getAdminEventBucket(
        { status: "pending", startTime: future, endTime: null, publishAt: future },
        now,
      ),
      "other",
    );
    assert.equal(
      getAdminEventBucket(
        { status: "rejected", startTime: past, endTime: past, publishAt: past },
        now,
      ),
      "other",
    );
    assert.equal(
      getAdminEventBucket(
        { status: "approved", startTime: future, endTime: null, publishAt: future },
        now,
      ),
      "coming_soon",
    );
    assert.equal(
      getAdminEventBucket(
        { status: "approved", startTime: past, endTime: past, publishAt: past },
        now,
      ),
      "finished",
    );
    assert.equal(
      getAdminEventBucket(
        { status: "approved", startTime: future, endTime: null, publishAt: past },
        now,
      ),
      "live",
    );
  });
});
