import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  emailDomain,
  hostMatchesSuffix,
  isAllowedStudentEmail,
  UNIVERSAL_STUDENT_EMAIL_SUFFIXES,
} from "@/lib/studentEmailDomain";
import {
  filterPerks,
  mapStudentPerk,
  officialHttpsUrl,
  perksSchemaMissing,
} from "@/lib/studentPerks";
import {
  formatVerificationExpiry,
  isStudentVerificationCurrent,
  isStudentVerificationExpired,
  isStudentVerificationExpiringSoon,
  studentVerificationExpiresAt,
} from "@/lib/studentVerification";
import { activeVerificationRequestFromRow } from "@/lib/useVerificationRequest";
import {
  emailHost,
  emailMatchesUniversity,
  findUniversityByEmail,
  hostMatchesDomain,
  mergeUniversityOptions,
  searchUniversities,
} from "@/lib/universities";

describe("studentVerification 12-month window", () => {
  it("computes expiry and clamps leap-day approvals to Feb 28", () => {
    const regular = studentVerificationExpiresAt("2026-05-10T12:00:00Z");
    assert.equal(regular?.toISOString(), "2027-05-10T12:00:00.000Z");

    const leapDay = studentVerificationExpiresAt("2028-02-29T08:00:00Z");
    assert.equal(leapDay?.toISOString(), "2029-02-28T08:00:00.000Z");

    assert.equal(studentVerificationExpiresAt(null), null);
    assert.equal(studentVerificationExpiresAt("not-a-date"), null);
  });

  it("evaluates current, expired, and 30-day renewal lead boundaries", () => {
    const verifiedAt = "2025-01-15T00:00:00Z";
    const expiresMs = Date.parse("2026-01-15T00:00:00Z");
    const dayMs = 24 * 60 * 60 * 1000;

    assert.equal(isStudentVerificationCurrent(false, verifiedAt, expiresMs - dayMs), false);
    assert.equal(isStudentVerificationCurrent(true, null, expiresMs), true);
    assert.equal(isStudentVerificationCurrent(true, verifiedAt, expiresMs - 1000), true);
    assert.equal(isStudentVerificationCurrent(true, verifiedAt, expiresMs), false);

    assert.equal(isStudentVerificationExpired(verifiedAt, expiresMs - 1000), false);
    assert.equal(isStudentVerificationExpired(verifiedAt, expiresMs), true);

    assert.equal(
      isStudentVerificationExpiringSoon(true, verifiedAt, expiresMs - 31 * dayMs),
      false,
    );
    assert.equal(
      isStudentVerificationExpiringSoon(true, verifiedAt, expiresMs - 29 * dayMs),
      true,
    );
    assert.equal(
      isStudentVerificationExpiringSoon(true, verifiedAt, expiresMs + 1000),
      false,
    );
    assert.ok(formatVerificationExpiry(verifiedAt));
    assert.equal(formatVerificationExpiry(null), null);
  });

  it("ignores approved latest verification rows so renewals do not show stale rejections", () => {
    assert.equal(activeVerificationRequestFromRow(null), null);
    assert.equal(
      activeVerificationRequestFromRow({
        id: "12",
        status: "approved",
        method: "manual",
        reject_reason: null,
      }),
      null,
    );
    assert.deepEqual(
      activeVerificationRequestFromRow({
        id: 15,
        status: "rejected",
        method: "manual",
        reject_reason: "Blurry photo",
      }),
      {
        id: "15",
        status: "rejected",
        method: "manual",
        rejectReason: "Blurry photo",
      },
    );
    assert.deepEqual(
      activeVerificationRequestFromRow({
        id: "16",
        status: "awaiting_confirmation",
        method: "email_otp",
        reject_reason: null,
      }),
      {
        id: "16",
        status: "awaiting_confirmation",
        method: "email_otp",
        rejectReason: null,
      },
    );
  });
});

describe("studentEmailDomain and universities", () => {
  it("matches suffixes and domains strictly without partial hostname spoofing", () => {
    assert.equal(UNIVERSAL_STUDENT_EMAIL_SUFFIXES.includes(".ac.lk"), true);
    assert.equal(emailHost("Student@MAIL.SLIIT.LK"), "mail.sliit.lk");
    assert.equal(emailDomain("bad-email"), "");

    assert.equal(hostMatchesDomain("mail.sliit.lk", "sliit.lk"), true);
    assert.equal(hostMatchesDomain("fakesliit.lk", "sliit.lk"), false);
    assert.equal(hostMatchesSuffix("eng.pdn.ac.lk", ".ac.lk"), true);

    assert.equal(isAllowedStudentEmail("a@uom.lk", ["uom.lk"]), true);
    assert.equal(isAllowedStudentEmail("a@my.sliit.lk", []), true);
    assert.equal(isAllowedStudentEmail("a@fakesliit.lk", []), false);
    assert.equal(isAllowedStudentEmail("a@gmail.com", []), false);
  });

  it("merges DB domains, resolves universities, and ranks search aliases", () => {
    const merged = mergeUniversityOptions([
      { institution_name: "University of Colombo", domain: "stu.cmb.ac.lk" },
      { institution_name: "Custom Tech Institute", domain: "cti.lk" },
    ]);

    const colombo = findUniversityByEmail("alice@stu.cmb.ac.lk", merged);
    assert.equal(colombo?.name, "University of Colombo");
    assert.equal(emailMatchesUniversity("alice@stu.cmb.ac.lk", colombo), true);
    assert.equal(emailMatchesUniversity("alice@gmail.com", colombo), false);

    assert.equal(searchUniversities(merged, "mora")[0]?.name, "University of Moratuwa");
    assert.equal(
      searchUniversities(merged, "japura")[0]?.name,
      "University of Sri Jayewardenepura",
    );
    assert.equal(searchUniversities(merged, "uoc")[0]?.name, "University of Colombo");
  });
});

describe("studentPerks helpers", () => {
  const row = {
    id: "perk-1",
    provider_name: "GitHub Education",
    logo_url: null,
    category: "Software",
    summary: "Free GitHub Pro and developer tools",
    eligibility: "Verified university students",
    claim_steps: "1. Sign in\n  \n2. Verify academic email",
    official_url: "https://education.github.com/pack",
    availability: "Global",
    last_verified_on: "2026-10-12",
    is_active: true,
    sort_order: 10,
  };

  it("maps rows, filters perks, detects missing schema, and enforces HTTPS URLs", () => {
    const mapped = mapStudentPerk(row);
    assert.deepEqual(mapped.claimSteps, [
      "1. Sign in",
      "2. Verify academic email",
    ]);

    assert.equal(filterPerks([mapped], "github").length, 1);
    assert.equal(filterPerks([mapped], "figma").length, 0);

    assert.equal(perksSchemaMissing({ code: "42P01", message: "" }), true);
    assert.equal(perksSchemaMissing({ code: "PGRST205", message: "" }), true);
    assert.equal(
      perksSchemaMissing(new Error('relation "public.student_perks" does not exist')),
      true,
    );
    assert.equal(perksSchemaMissing(new Error("timeout")), false);

    assert.equal(
      officialHttpsUrl("https://education.github.com/pack"),
      "https://education.github.com/pack",
    );
    assert.equal(officialHttpsUrl("http://education.github.com/pack"), null);
    assert.equal(officialHttpsUrl("javascript:alert(1)"), null);
  });
});
