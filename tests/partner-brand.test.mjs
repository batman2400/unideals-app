import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { matchingJoinedBrand } from "@/lib/usePartnerBrand";

describe("matchingJoinedBrand", () => {
  it("ignores an embedded brand that is not the assigned id", () => {
    assert.equal(
      matchingJoinedBrand("brand-a", {
        id: "unideals",
        name: "UniDeals",
        logo_url: null,
      }),
      null,
    );
    assert.equal(matchingJoinedBrand(null, {
      id: "brand-a",
      name: "Cargills",
      logo_url: null,
    }), null);
  });

  it("picks the assigned brand out of an embedded list", () => {
    assert.deepEqual(
      matchingJoinedBrand("brand-a", [
        { id: "unideals", name: "UniDeals", logo_url: null },
        { id: "brand-a", name: "Cargills", logo_url: "https://example.com/logo.png" },
      ]),
      {
        id: "brand-a",
        name: "Cargills",
        logo_url: "https://example.com/logo.png",
      },
    );
  });
});
