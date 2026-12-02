import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { asHttpUrl } from "@/lib/httpUrl";
import {
  brandHubPath,
  resolveBrandExplore,
  slugify,
} from "@/lib/brandPath";
import {
  asRouteId,
  asScheduleParam,
  dealPath,
  eventPath,
  perkPath,
  qrPayloadKind,
} from "@/lib/routeParams";
import {
  buildMapsUrl,
  formatPlace,
  LOCATION_ADDRESS_MAX,
  LOCATION_NAME_MAX,
  openInMaps,
  validateLocation,
} from "@/lib/maps";
import { resetRnMock, rnMockState } from "./mocks/react-native.mjs";

describe("asHttpUrl", () => {
  it("accepts http and https URLs and normalizes schemeless hosts", () => {
    assert.equal(asHttpUrl("https://unideals.co/deals"), "https://unideals.co/deals");
    assert.equal(asHttpUrl("http://localhost:5173/test"), "http://localhost:5173/test");
    assert.equal(asHttpUrl("unideals.co/offers"), "https://unideals.co/offers");
    assert.equal(asHttpUrl("example.com:8080/deal"), "https://example.com:8080/deal");
    assert.equal(asHttpUrl("localhost:3000"), "https://localhost:3000/");
  });

  it("rejects empty, placeholder, and unsafe non-http schemes", () => {
    assert.equal(asHttpUrl(""), null);
    assert.equal(asHttpUrl("   "), null);
    assert.equal(asHttpUrl("#"), null);
    assert.equal(asHttpUrl(null), null);
    assert.equal(asHttpUrl("javascript:alert(1)"), null);
    assert.equal(asHttpUrl("mailto:unideals.lk@gmail.com"), null);
    assert.equal(asHttpUrl("data:text/html,hi"), null);
  });
});

describe("brandPath helpers", () => {
  it("slugifies brand names and builds hub paths", () => {
    assert.equal(slugify("  Spa Ceylon! "), "spa-ceylon");
    assert.equal(slugify("Cafe & Co. 24/7"), "cafe-co-24-7");
    assert.equal(brandHubPath("Spa Ceylon"), "/brand/spa-ceylon");
  });

  it("resolves brand explore queries across empty, exact, unique prefix/substring, and fallback", () => {
    const names = ["Spa Ceylon", "Cafe Mocha", "Cafe Latte", "Pizza Hut"];
    assert.deepEqual(resolveBrandExplore("   ", names), { kind: "directory" });
    assert.deepEqual(resolveBrandExplore("spa ceylon", names), {
      kind: "hub",
      slug: "spa-ceylon",
    });
    assert.deepEqual(resolveBrandExplore("piz", names), {
      kind: "hub",
      slug: "pizza-hut",
    });
    assert.deepEqual(resolveBrandExplore("cafe", names), {
      kind: "directory",
      query: "cafe",
    });
    assert.deepEqual(resolveBrandExplore("mocha", names), {
      kind: "hub",
      slug: "cafe-mocha",
    });
    assert.deepEqual(resolveBrandExplore("unknown", names), {
      kind: "directory",
      query: "unknown",
    });
  });
});

describe("routeParams helpers", () => {
  it("builds typed detail paths and normalizes params", () => {
    assert.deepEqual(dealPath(42), { pathname: "/deal/[id]", params: { id: "42" } });
    assert.deepEqual(eventPath("ev-1"), {
      pathname: "/event/[id]",
      params: { id: "ev-1" },
    });
    assert.deepEqual(perkPath("pk-9"), {
      pathname: "/perk/[id]",
      params: { id: "pk-9" },
    });
    assert.equal(asRouteId("abc"), "abc");
    assert.equal(asRouteId(["first", "second"]), "first");
    assert.equal(asRouteId(undefined), "");
    assert.equal(asScheduleParam("live"), "live");
    assert.equal(asScheduleParam(["current"]), "live");
    assert.equal(asScheduleParam("coming_soon"), "coming_soon");
    assert.equal(asScheduleParam("expired"), null);
  });

  it("classifies QR payload URLs and paths", () => {
    assert.equal(qrPayloadKind("unideals://ticket/UD-123456"), "ticket");
    assert.equal(qrPayloadKind("/ticket/UD-123456"), "ticket");
    assert.equal(qrPayloadKind("unideals://student/user-1"), "student");
    assert.equal(qrPayloadKind("  UNIDEALS://STUDENT "), "student");
    assert.equal(qrPayloadKind("unideals://deal/10"), null);
    assert.equal(qrPayloadKind(null), null);
  });
});

describe("maps helpers", () => {
  beforeEach(() => {
    resetRnMock();
  });

  it("formats place names and omits redundant address prefix", () => {
    assert.equal(
      formatPlace({ name: "Cargills Food City", address: "12 Galle Rd, Colombo" }),
      "Cargills Food City, 12 Galle Rd, Colombo",
    );
    assert.equal(
      formatPlace({ name: "Colombo", address: "Colombo 03, Sri Lanka" }),
      "Colombo 03, Sri Lanka",
    );
    assert.equal(formatPlace({ name: null, address: "  " }), "");
  });

  it("builds platform-specific Maps URLs and handles openInMaps", async () => {
    rnMockState.os = "ios";
    assert.equal(
      buildMapsUrl({ name: "One Galle Face", address: "Colombo" }),
      "https://maps.apple.com/?q=One%20Galle%20Face%2C%20Colombo",
    );

    rnMockState.os = "android";
    assert.equal(
      buildMapsUrl({ name: "One Galle Face", address: "Colombo" }),
      "https://www.google.com/maps/search/?api=1&query=One%20Galle%20Face%2C%20Colombo",
    );

    assert.equal(await openInMaps({ name: "", address: "" }), false);
    assert.equal(
      await openInMaps({ name: "One Galle Face", address: "Colombo" }),
      true,
    );
    assert.equal(rnMockState.openedUrls.length, 1);

    rnMockState.openUrlImpl = async () => {
      throw new Error("no handler");
    };
    assert.equal(await openInMaps({ name: "Colombo" }), false);
  });

  it("validates required and optional location lengths", () => {
    assert.equal(
      validateLocation(
        { name: "Branch", address: "123 Road" },
        { required: true, subject: "Store" },
      ),
      null,
    );
    assert.match(
      validateLocation(
        { name: "", address: "123 Road" },
        { required: true, subject: "Store" },
      ) ?? "",
      /Store name is required/,
    );
    assert.match(
      validateLocation(
        { name: "Branch", address: "" },
        { required: true, subject: "Store" },
      ) ?? "",
      /Address is required/,
    );
    assert.equal(
      validateLocation(
        { name: "Hall", address: "" },
        { required: true, requireAddress: false, subject: "Venue" },
      ),
      null,
    );
    assert.match(
      validateLocation(
        { name: "x".repeat(LOCATION_NAME_MAX + 1), address: "" },
        { required: false, subject: "Venue" },
      ) ?? "",
      /120 characters/,
    );
    assert.match(
      validateLocation(
        { name: "", address: "x".repeat(LOCATION_ADDRESS_MAX + 1) },
        { required: false, subject: "Venue" },
      ) ?? "",
      /240 characters/,
    );
  });
});
