/**
 * Port of the web app's `src/lib/dealOffer.js` plus redemption-code helpers
 * used by Create Deal / Edit Deal.
 */
import type { DealOfferType, DealType, FreebieKind } from "@/types/database";
import { OFFICIAL_DEAL_CATEGORIES } from "@/types/database";

export type DealCategory = (typeof OFFICIAL_DEAL_CATEGORIES)[number];

export const DEAL_CATEGORY_OPTIONS: readonly {
  value: DealCategory;
  label: string;
}[] = OFFICIAL_DEAL_CATEGORIES.map((value) => ({ value, label: value }));

export const DEAL_TYPE_OPTIONS: readonly { value: DealType; label: string }[] = [
  { value: "Online", label: "Online" },
  { value: "In-Store", label: "In-Store" },
];

export const OFFER_TYPE_OPTIONS: readonly {
  value: DealOfferType;
  label: string;
}[] = [
  { value: "percentage_off", label: "Percentage Off" },
  { value: "flat_amount_off", label: "Flat Amount Off" },
  { value: "bogo", label: "Buy One Get One" },
  { value: "free_trial", label: "Free Trial / Free Period" },
  { value: "free_item", label: "Freebie / Combo" },
  { value: "stackable", label: "Stackable Percent" },
  { value: "custom", label: "Custom Offer" },
];

export const FREEBIE_KIND_OPTIONS: readonly {
  value: FreebieKind;
  label: string;
}[] = [
  { value: "item", label: "Free item" },
  { value: "upgrade", label: "Free size upgrade" },
  { value: "combo", label: "Student combo" },
];

export const OFFPEAK_DAY_OPTIONS: readonly { value: number; label: string }[] = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
  { value: 7, label: "Sun" },
];

/** Excludes characters that are easily confused when read off a screen. */
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function isOfferValueRequired(
  offerType: DealOfferType,
  freebieKind: FreebieKind = "item",
): boolean {
  if (offerType === "bogo") return false;
  if (offerType === "free_item" && freebieKind === "upgrade") return false;
  return true;
}

/** Returns an error message when the offer value is missing or out of range. */
export function validateOfferValue(
  offerType: DealOfferType,
  offerValue: string,
  freebieKind: FreebieKind = "item",
): string | null {
  if (!isOfferValueRequired(offerType, freebieKind)) return null;

  const trimmed = String(offerValue ?? "").trim();
  if (!trimmed) {
    return `${getOfferValueLabel(offerType, freebieKind)} is required.`;
  }

  if (offerType === "percentage_off" || offerType === "stackable") {
    const percent = Number(trimmed.replace(/%/g, ""));
    if (!Number.isFinite(percent) || percent <= 0 || percent > 100) {
      return "Percent value must be a number between 1 and 100.";
    }
  }

  if (offerType === "flat_amount_off") {
    if (parsePositiveAmount(trimmed) == null) {
      return "Amount value must be a positive number.";
    }
  }

  return null;
}

export function isoToDate(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const value = new Date(iso);
  return Number.isNaN(value.getTime()) ? null : value;
}

export function validateSchedule(
  start: Date | null,
  end: Date | null,
  options: { startRequired?: boolean; requireFutureEnd?: boolean } = {},
): string | null {
  if (options.startRequired && !start) {
    return "Start date and time are required.";
  }
  if (start && end && end.getTime() < start.getTime()) {
    return "End must be on or after the start date.";
  }
  if (end && end.getTime() < Date.now() && (!start || options.requireFutureEnd)) {
    return start
      ? "End date must be in the future."
      : "End must be in the future when no start date is set.";
  }
  return null;
}

export function getOfferValueLabel(
  offerType: DealOfferType,
  freebieKind: FreebieKind = "item",
): string {
  switch (offerType) {
    case "percentage_off":
      return "Percent Value";
    case "stackable":
      return "Percent off full price";
    case "flat_amount_off":
      return "Amount Value";
    case "free_trial":
      return "Free Period";
    case "free_item":
      if (freebieKind === "upgrade") return "Upgrade note (optional)";
      if (freebieKind === "combo") return "Combo name and price";
      return "Free item";
    case "custom":
      return "Custom Offer Text";
    default:
      return "Offer Value";
  }
}

export function getOfferValuePlaceholder(
  offerType: DealOfferType,
  freebieKind: FreebieKind = "item",
): string {
  switch (offerType) {
    case "percentage_off":
    case "stackable":
      return "Enter percent, e.g. 10";
    case "flat_amount_off":
      return "Enter amount, e.g. Rs. 500";
    case "free_trial":
      return "Enter period, e.g. 1 Month";
    case "free_item":
      if (freebieKind === "upgrade") return "Optional, e.g. any drink";
      if (freebieKind === "combo") return "e.g. Rs. 950 Student Combo";
      return "e.g. Iced Coffee";
    case "custom":
      return "Describe your offer";
    default:
      return "Enter offer value";
  }
}

export function buildOfferLabel(
  offerType: DealOfferType,
  offerValue: string,
  freebieKind: FreebieKind = "item",
): string {
  const normalized = String(offerValue ?? "").trim();

  switch (offerType) {
    case "percentage_off":
    case "stackable": {
      const numberOnly = normalized.replace(/%/g, "");
      return numberOnly ? `${numberOnly}% OFF` : "";
    }
    case "free_item":
      if (freebieKind === "upgrade") return "FREE SIZE UPGRADE";
      if (freebieKind === "combo") return normalized;
      return normalized ? `FREE ${normalized}` : "";
    case "flat_amount_off":
      return normalized ? `${normalized} OFF` : "";
    case "bogo":
      return "BUY 1 GET 1";
    case "free_trial":
      return normalized ? `FREE ${normalized}` : "";
    case "custom":
      return normalized;
    default:
      return normalized;
  }
}

export function parseOfferLabel(offerLabel: string): {
  offerType: DealOfferType;
  offerValue: string;
} {
  const normalized = String(offerLabel ?? "").trim();

  if (!normalized) {
    return { offerType: "percentage_off", offerValue: "" };
  }

  const percentageMatch = /^(\d+(?:\.\d+)?)\s*%\s*OFF$/i.exec(normalized);
  if (percentageMatch?.[1]) {
    return { offerType: "percentage_off", offerValue: percentageMatch[1] };
  }

  if (/^buy\s*1\s*get\s*1$/i.test(normalized) || /^bogo$/i.test(normalized)) {
    return { offerType: "bogo", offerValue: "" };
  }

  const freeMatch = /^FREE\s+(.+)$/i.exec(normalized);
  if (freeMatch?.[1]) {
    const freeValue = freeMatch[1].trim();
    const likelyTrial =
      /\b(months?|weeks?|days?|hours?|hrs?|mins?|minutes?|sessions?|class(?:es)?|terms?|semesters?|years?|trials?|subscriptions?|pass(?:es)?)\b/i.test(
        freeValue,
      );
    return {
      offerType: likelyTrial ? "free_trial" : "free_item",
      offerValue: freeValue,
    };
  }

  const flatMatch = /^(.+?)\s+OFF$/i.exec(normalized);
  if (flatMatch?.[1]) {
    return {
      offerType: "flat_amount_off",
      offerValue: flatMatch[1].trim(),
    };
  }

  return { offerType: "custom", offerValue: normalized };
}

export function generateRedemptionCode(): string {
  const alphabetLen = CODE_ALPHABET.length;
  const maxUnbiased = 256 - (256 % alphabetLen);
  const cryptoApi = globalThis.crypto;
  if (typeof cryptoApi?.getRandomValues === "function") {
    let body = "";
    const buf = new Uint8Array(16);
    while (body.length < 10) {
      cryptoApi.getRandomValues(buf);
      for (let i = 0; i < buf.length && body.length < 10; i += 1) {
        const byte = buf[i];
        if (byte !== undefined && byte < maxUnbiased) {
          body += CODE_ALPHABET[byte % alphabetLen];
        }
      }
    }
    return `UD-${body}`;
  }

  const body = Array.from({ length: 10 }, () => {
    const index = Math.floor(Math.random() * alphabetLen);
    return CODE_ALPHABET[index];
  }).join("");
  return `UD-${body}`;
}

/** Parse `YYYY-MM-DD` + `HH:MM` into a local Date, or null if invalid. */
export function parseDateTime(
  datePart: string,
  timePart: string,
): Date | null {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart.trim());
  const timeMatch = /^(\d{1,2}):(\d{2})$/.exec(timePart.trim());
  if (!dateMatch || !timeMatch) return null;

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]) - 1;
  const day = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  if (month < 0 || month > 11 || day < 1 || day > 31 || hour > 23 || minute > 59) {
    return null;
  }
  const next = new Date(year, month, day, hour, minute, 0, 0);
  if (
    Number.isNaN(next.getTime()) ||
    next.getFullYear() !== year ||
    next.getMonth() !== month ||
    next.getDate() !== day ||
    next.getHours() !== hour ||
    next.getMinutes() !== minute
  ) {
    return null;
  }
  return next;
}

/** Split an ISO timestamp into local `YYYY-MM-DD` / `HH:MM` fields. */
export function splitDateTime(iso: string | null | undefined): {
  date: string;
  time: string;
} {
  if (!iso) return { date: "", time: "" };
  const value = new Date(iso);
  if (Number.isNaN(value.getTime())) return { date: "", time: "" };

  const yyyy = String(value.getFullYear());
  const mm = String(value.getMonth() + 1).padStart(2, "0");
  const dd = String(value.getDate()).padStart(2, "0");
  const hh = String(value.getHours()).padStart(2, "0");
  const min = String(value.getMinutes()).padStart(2, "0");
  return { date: `${yyyy}-${mm}-${dd}`, time: `${hh}:${min}` };
}

const TRAILING_STUDENT_OFFER = /(?:\s*[,.:;\-–—]?\s*)?student offer[.!?]*\s*$/i;

/** `4 % OFF` and `4% OFF` display and compare as the same offer. */
export function formatDiscountLabel(value: string | null | undefined): string {
  return (value ?? "")
    .replace(/\s+%/g, "%")
    .replace(/%\s+/g, "% ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/** Compare deal lines after trimming a trailing "student offer." suffix. */
export function normalizeDealCopy(value: string | null | undefined): string {
  return formatDiscountLabel(value)
    .replace(TRAILING_STUDENT_OFFER, "")
    .replace(/[\s.,;:!?…\-–—]+$/g, "")
    .trim()
    .toLowerCase();
}

/** `Online • Fashion` style metadata used when a deal has no tagline. */
export function dealMetaLine(deal: {
  type?: string | null;
  category?: string | null;
}): string {
  return [deal.type, deal.category]
    .map((part) => (part ?? "").trim())
    .filter(Boolean)
    .join(" • ");
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Match `4% OFF` or `4 % OFF` at the end of a title. */
function discountTailPattern(offer: string): string {
  return offer
    .split("%")
    .map((part) => escapeRegExp(part.trim()))
    .join("\\s*%\\s*");
}

/** Drop a trailing " | 4% OFF" so the offer line is not repeated. */
const TRAILING_DISCOUNT_REGEX_CACHE = new Map<string, RegExp>();
const MAX_TRAILING_DISCOUNT_CACHE = 200;

export function withoutTrailingDiscount(
  value: string,
  discount: string | null | undefined,
): string {
  const offer = formatDiscountLabel(discount);
  const text = value.trim();
  if (!offer || !text) return text;
  let pattern = TRAILING_DISCOUNT_REGEX_CACHE.get(offer);
  if (!pattern) {
    pattern = new RegExp(
      `\\s*(?:[|•·:\\-–—]\\s*)?${discountTailPattern(offer)}[.!?]*\\s*$`,
      "i",
    );
    if (TRAILING_DISCOUNT_REGEX_CACHE.size >= MAX_TRAILING_DISCOUNT_CACHE) {
      const oldestKey = TRAILING_DISCOUNT_REGEX_CACHE.keys().next().value;
      if (oldestKey !== undefined) {
        TRAILING_DISCOUNT_REGEX_CACHE.delete(oldestKey);
      }
    }
    TRAILING_DISCOUNT_REGEX_CACHE.set(offer, pattern);
  }
  return text.replace(pattern, "").trim();
}

/** True when the title already states the discount, so a second line would repeat it. */
export function titleIncludesDiscount(
  title: string | null | undefined,
  discount: string | null | undefined,
): boolean {
  const offer = normalizeDealCopy(discount);
  if (!offer) return false;
  const text = normalizeDealCopy(title);
  return text.length > 0 && (text === offer || text.endsWith(offer));
}

/**
 * Third line of a deal card. Uses the partner's title or description when it
 * adds something beyond the brand and offer, otherwise `type • category`, so
 * every card always fills its three lines.
 */
export function dealTagline(deal: {
  title?: string | null;
  description?: string | null;
  brand?: string | null;
  discount?: string | null;
  type?: string | null;
  category?: string | null;
}): string {
  for (const candidate of [deal.title, deal.description]) {
    const text = withoutTrailingDiscount(candidate ?? "", deal.discount);
    if (text && !isRedundantDealCopy(text, deal.brand, deal.discount)) {
      return text;
    }
  }
  return dealMetaLine(deal) || "Student offer";
}

/** True when a subtitle or description repeats the title or discount. */
export function isRedundantDealCopy(
  value: string | null | undefined,
  ...against: Array<string | null | undefined>
): boolean {
  const normalized = normalizeDealCopy(value);
  if (!normalized) return true;
  return against.some((item) => normalizeDealCopy(item) === normalized);
}

/** Colombo is permanently UTC+05:30. Avoid Intl time zones on Hermes. */
const COLOMBO_OFFSET_MS = 330 * 60 * 1000;

const DAY_SHORT = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DAY_LONG = [
  "",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

export const REGULAR_PRICE_NOTE =
  "Valid on regular-priced items; not combinable with bank card promos";
export const FREEBIE_NOTE =
  "Not combinable with other offers or bank card promos";
export const CLOSED_HOURS_MESSAGE = "Offer is currently outside valid hours";

export interface OfferDraft {
  offerType: DealOfferType;
  offerValue: string;
  freebieKind: FreebieKind;
  minSpend: string;
  saleExtraPercent: string;
  offpeakEnabled: boolean;
  offpeakDays: number[];
  offpeakStart: string;
  offpeakEnd: string;
}

export interface OfferColumnPayload {
  discount: string;
  min_spend: number | null;
  sale_extra_percent: number | null;
  freebie_kind: FreebieKind | null;
  offpeak_days: number[] | null;
  offpeak_start: string | null;
  offpeak_end: string | null;
}

export interface OfferTermsDeal {
  discount?: string | null;
  minSpend?: number | null;
  saleExtraPercent?: number | null;
  freebieKind?: FreebieKind | string | null;
  offpeakDays?: number[] | null;
  offpeakStart?: string | null;
  offpeakEnd?: string | null;
}

export function emptyOfferDraft(): OfferDraft {
  return {
    offerType: "percentage_off",
    offerValue: "",
    freebieKind: "item",
    minSpend: "",
    saleExtraPercent: "",
    offpeakEnabled: false,
    offpeakDays: [],
    offpeakStart: "",
    offpeakEnd: "",
  };
}

function formatStoredNumber(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "";
  return String(value);
}

function timeInputValue(value: string | null | undefined): string {
  const match = /^(\d{1,2}):(\d{2})/.exec(String(value ?? "").trim());
  if (!match?.[1] || !match[2]) return "";
  return `${match[1].padStart(2, "0")}:${match[2]}`;
}

/** Reload structured columns. Legacy rows fall back to the discount string. */
export function offerDraftFromRow(row: {
  discount?: string | null;
  min_spend?: number | string | null;
  sale_extra_percent?: number | string | null;
  freebie_kind?: string | null;
  offpeak_days?: number[] | null;
  offpeak_start?: string | null;
  offpeak_end?: string | null;
}): OfferDraft {
  const parsed = parseOfferLabel(String(row.discount ?? ""));
  const freebieKind = asDraftFreebieKind(row.freebie_kind);
  const saleExtra = toDraftNumber(row.sale_extra_percent);
  const minSpend = toDraftNumber(row.min_spend);
  const days = Array.isArray(row.offpeak_days)
    ? row.offpeak_days.map(Number).filter((day) => day >= 1 && day <= 7)
    : [];
  const start = timeInputValue(row.offpeak_start);
  const end = timeInputValue(row.offpeak_end);
  const offpeakEnabled = days.length > 0 && Boolean(start) && Boolean(end);

  let offerType = parsed.offerType;
  let offerValue = parsed.offerValue;
  let kind: FreebieKind = "item";

  if (freebieKind) {
    offerType = "free_item";
    kind = freebieKind;
    if (freebieKind === "combo") offerValue = String(row.discount ?? "").trim();
    if (freebieKind === "upgrade") offerValue = "";
    if (freebieKind === "item") {
      offerValue = parsed.offerType === "free_item" ? parsed.offerValue : offerValue;
    }
  } else if (saleExtra != null) {
    offerType = "stackable";
    offerValue =
      parsed.offerType === "percentage_off" || parsed.offerType === "stackable"
        ? parsed.offerValue
        : parsed.offerValue;
  }

  return {
    offerType,
    offerValue,
    freebieKind: kind,
    minSpend: minSpend == null ? "" : formatStoredNumber(minSpend),
    saleExtraPercent: saleExtra == null ? "" : formatStoredNumber(saleExtra),
    offpeakEnabled,
    offpeakDays: days,
    offpeakStart: start,
    offpeakEnd: end,
  };
}

function asDraftFreebieKind(value: string | null | undefined): FreebieKind | null {
  if (value === "item" || value === "upgrade" || value === "combo") return value;
  return null;
}

function toDraftNumber(value: number | string | null | undefined): number | null {
  if (value == null || value === "") return null;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function parsePositiveAmount(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const cleaned = trimmed
    .replace(/,/g, "")
    .replace(/^[^0-9-]+/, "")
    .replace(/[^0-9]+$/, "");
  if (!cleaned) return null;
  const amount = Number(cleaned);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return amount;
}

export function parsePercent(value: string): number | null {
  const trimmed = value.trim().replace(/%/g, "");
  if (!trimmed) return null;
  const percent = Number(trimmed);
  if (!Number.isFinite(percent) || percent < 1 || percent > 100) return null;
  return percent;
}

/** `HH:MM` to minutes from midnight, or null. */
export function parseClockMinutes(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return hour * 60 + minute;
}

export function clockToSql(value: string): string | null {
  const minutes = parseClockMinutes(value);
  if (minutes == null) return null;
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00`;
}

export function validateOfferDraft(draft: OfferDraft): string | null {
  const valueError = validateOfferValue(
    draft.offerType,
    draft.offerValue,
    draft.freebieKind,
  );
  if (valueError) return valueError;

  if (!buildOfferLabel(draft.offerType, draft.offerValue, draft.freebieKind).trim()) {
    return "Please choose the offer details.";
  }

  if (draft.offerType === "stackable") {
    if (parsePercent(draft.saleExtraPercent) == null) {
      return "Extra percent off sale items must be a number between 1 and 100.";
    }
  }

  if (draft.minSpend.trim() && parsePositiveAmount(draft.minSpend) == null) {
    return "Minimum bill must be a positive amount in Rs.";
  }

  if (draft.offpeakEnabled) {
    if (draft.offpeakDays.length === 0) {
      return "Choose at least one off-peak day.";
    }
    const start = parseClockMinutes(draft.offpeakStart);
    const end = parseClockMinutes(draft.offpeakEnd);
    if (start == null || end == null) {
      return "Off-peak hours must use 24-hour time, such as 14:00 and 17:00.";
    }
    if (start >= end) {
      return "Off-peak end time must be later than the start time on the same day.";
    }
  }

  return null;
}

/** Columns for insert/update. Unused structured fields are explicit nulls. */
export function offerColumnPayload(draft: OfferDraft): OfferColumnPayload {
  const discount = buildOfferLabel(
    draft.offerType,
    draft.offerValue,
    draft.freebieKind,
  );
  const minSpend = draft.minSpend.trim() ? parsePositiveAmount(draft.minSpend) : null;
  const offpeakReady =
    draft.offpeakEnabled &&
    draft.offpeakDays.length > 0 &&
    clockToSql(draft.offpeakStart) != null &&
    clockToSql(draft.offpeakEnd) != null &&
    (parseClockMinutes(draft.offpeakStart) ?? 0) <
      (parseClockMinutes(draft.offpeakEnd) ?? 0);

  return {
    discount,
    min_spend: minSpend,
    sale_extra_percent:
      draft.offerType === "stackable" ? parsePercent(draft.saleExtraPercent) : null,
    freebie_kind: draft.offerType === "free_item" ? draft.freebieKind : null,
    offpeak_days: offpeakReady
      ? [...new Set(draft.offpeakDays)].filter((day) => day >= 1 && day <= 7).sort((a, b) => a - b)
      : null,
    offpeak_start: offpeakReady ? clockToSql(draft.offpeakStart) : null,
    offpeak_end: offpeakReady ? clockToSql(draft.offpeakEnd) : null,
  };
}

export function colomboParts(date: Date): { isoDay: number; minutes: number } {
  const shifted = new Date(date.getTime() + COLOMBO_OFFSET_MS);
  const utcDay = shifted.getUTCDay();
  return {
    isoDay: utcDay === 0 ? 7 : utcDay,
    minutes: shifted.getUTCHours() * 60 + shifted.getUTCMinutes(),
  };
}

export function isOfferWindowOpen(
  deal: OfferTermsDeal,
  now: Date = new Date(),
): boolean {
  const days = deal.offpeakDays ?? [];
  const start = parseClockMinutes(timeInputValue(deal.offpeakStart));
  const end = parseClockMinutes(timeInputValue(deal.offpeakEnd));
  if (days.length === 0 || start == null || end == null) return true;
  const { isoDay, minutes } = colomboParts(now);
  return days.includes(isoDay) && minutes >= start && minutes < end;
}

function clockParts(value: string): { hour12: number; minute: number; period: string } | null {
  const minutes = parseClockMinutes(timeInputValue(value));
  if (minutes == null) return null;
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  return {
    hour12: hour % 12 || 12,
    minute,
    period: hour >= 12 ? "PM" : "AM",
  };
}

function formatClock(value: string, alwaysMinutes: boolean): string {
  const parts = clockParts(value);
  if (!parts) return "";
  const minuteText =
    alwaysMinutes || parts.minute !== 0
      ? `:${String(parts.minute).padStart(2, "0")}`
      : "";
  return `${parts.hour12}${minuteText} ${parts.period}`;
}

function formatDaySpan(days: number[]): string {
  const sorted = [...new Set(days)].filter((day) => day >= 1 && day <= 7).sort((a, b) => a - b);
  if (sorted.length === 0) return "";
  const runs: number[][] = [];
  for (const day of sorted) {
    const last = runs[runs.length - 1];
    const tail = last?.[last.length - 1];
    if (last && tail != null && day === tail + 1) last.push(day);
    else runs.push([day]);
  }
  return runs
    .map((run) => {
      const first = run[0];
      const lastDay = run[run.length - 1];
      if (first == null || lastDay == null) return "";
      if (run.length >= 3) return `${DAY_SHORT[first]}–${DAY_SHORT[lastDay]}`;
      return run.map((day) => DAY_SHORT[day]).join(", ");
    })
    .join(", ");
}

function formatCompactHours(start: string, end: string): string {
  const startParts = clockParts(start);
  const endParts = clockParts(end);
  if (!startParts || !endParts) return "";
  if (startParts.minute === 0 && endParts.minute === 0) {
    if (startParts.period === endParts.period) {
      return `${startParts.hour12}–${endParts.hour12} ${endParts.period}`;
    }
    return `${startParts.hour12} ${startParts.period}–${endParts.hour12} ${endParts.period}`;
  }
  return `${formatClock(start, true)}–${formatClock(end, true)}`;
}

function formatRs(amount: number): string {
  const negative = amount < 0;
  const absolute = Math.abs(amount);
  const pieces = (Number.isInteger(absolute) ? String(absolute) : absolute.toFixed(2)).split(".");
  const whole = pieces[0] ?? "0";
  const fraction = pieces[1];
  const withCommas = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const body = fraction ? `${withCommas}.${fraction}` : withCommas;
  return `Rs. ${negative ? "-" : ""}${body}`;
}

function headlinePercent(discount: string | null | undefined): string {
  const match = /^(\d+(?:\.\d+)?)\s*%/i.exec(String(discount ?? "").trim());
  return match?.[1] ?? "";
}

/** One line for the card. Empty when the deal has no structured condition. */
export function compactOfferTagline(deal: OfferTermsDeal): string {
  const parts: string[] = [];
  if (deal.saleExtraPercent != null) {
    parts.push(`or +${formatStoredNumber(deal.saleExtraPercent)}% on sale items`);
  }
  if (deal.minSpend != null) parts.push(`Min ${formatRs(deal.minSpend)}`);
  if (
    deal.offpeakDays?.length &&
    deal.offpeakStart &&
    deal.offpeakEnd
  ) {
    const days = formatDaySpan(deal.offpeakDays);
    const hours = formatCompactHours(deal.offpeakStart, deal.offpeakEnd);
    if (days && hours) parts.push(`${days} ${hours}`);
  }
  return parts.join(" · ");
}

/** Full sentences for the deal page, in display order. */
export function fullOfferTerms(deal: OfferTermsDeal): string[] {
  const lines: string[] = [];
  if (deal.saleExtraPercent != null) {
    const regular = headlinePercent(deal.discount);
    const extra = formatStoredNumber(deal.saleExtraPercent);
    lines.push(
      regular
        ? `${regular}% off full price, or an extra ${extra}% off sale items`
        : `An extra ${extra}% off sale items`,
    );
  }
  if (deal.minSpend != null) lines.push(`On bills over ${formatRs(deal.minSpend)}`);
  if (deal.offpeakDays?.length && deal.offpeakStart && deal.offpeakEnd) {
    const days = formatDaySpan(deal.offpeakDays);
    const start = formatClock(deal.offpeakStart, true);
    const end = formatClock(deal.offpeakEnd, true);
    if (days && start && end) lines.push(`${days}, ${start} – ${end}`);
  }
  return lines;
}

export function defaultOfferNote(deal: OfferTermsDeal): string | null {
  if (deal.saleExtraPercent != null) return null;
  if (deal.freebieKind === "item" || deal.freebieKind === "upgrade" || deal.freebieKind === "combo") {
    return FREEBIE_NOTE;
  }
  return REGULAR_PRICE_NOTE;
}

export function nextOfferWindowLabel(
  deal: OfferTermsDeal,
  now: Date = new Date(),
): string | null {
  const days = [...new Set(deal.offpeakDays ?? [])]
    .filter((day) => day >= 1 && day <= 7)
    .sort((a, b) => a - b);
  const start = timeInputValue(deal.offpeakStart);
  if (days.length === 0 || !start || parseClockMinutes(start) == null) return null;
  if (isOfferWindowOpen(deal, now)) return null;

  const { isoDay, minutes } = colomboParts(now);
  const startMinutes = parseClockMinutes(start) ?? 0;
  const fallbackDay = days[0];
  if (fallbackDay == null) return null;
  const opensLaterToday = days.includes(isoDay) && minutes < startMinutes;
  const nextDay = opensLaterToday
    ? isoDay
    : (days.find((day) => day > isoDay) ?? fallbackDay);

  const when = opensLaterToday ? "today" : (DAY_LONG[nextDay] ?? "soon");
  return `Next: ${when}, ${formatClock(start, true)}`;
}
