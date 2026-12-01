/**
 * Renter-side preference inference and transparent home matching.
 *
 * Boundary: UN infers housing preferences only (budget, layout, timing, tradeoffs)
 * so renters hear about homes that fit their needs. It never infers creditworthiness,
 * scores or ranks applicants, or auto-submits applications.
 */

export type UnitAvailability = "available-now" | "coming-soon" | "needs-review";

export type TargetMoveIn = "now" | "early-november" | "flexible";

export type RenterPreferences = {
  bedrooms: number | null;
  maxBudget: number | null;
  targetMoveIn: TargetMoveIn;
  laterMoveInOnlyWithStorage: boolean;
  requiresStorage: boolean;
};

export type RenterListing = {
  id: string;
  unitNumber: string;
  propertyName: string;
  neighborhood: string;
  bedrooms: number;
  monthlyRent: number;
  availability: UnitAvailability;
  availableDate: string | null;
  availableLabel: string;
  hasStorage: boolean;
  storageNote?: string;
  verificationNote: string;
};

export type RenterMatchTier = "strong-match" | "tradeoff-match" | "outside-preferences";

export type RenterMatchResult = {
  listing: RenterListing;
  tier: RenterMatchTier;
  reasons: string[];
  tradeoffQuestion?: string;
};

export const DEFAULT_RENTER_PROMPT =
  "I need a one-bedroom under $2,400, available in early November. A later move-in works only if there’s somewhere to store my things.";

export const SAMPLE_RENTER_PROMPTS = [
  DEFAULT_RENTER_PROMPT,
  "Looking for a 1BR under $2,400 available right now, no storage needed.",
  "Need a two-bedroom under $2,800 with storage and flexible move-in.",
];

export const renterListings: RenterListing[] = [
  {
    id: "renter-unit-05",
    unitNumber: "05",
    propertyName: "Juniper Court",
    neighborhood: "Los Angeles · Silver Lake",
    bedrooms: 1,
    monthlyRent: 2325,
    availability: "available-now",
    availableDate: "2026-11-01",
    availableLabel: "Available now · Move-in ready Nov 1",
    hasStorage: false,
    verificationNote: "Possession and readiness inspection confirmed by property team.",
  },
  {
    id: "renter-unit-17",
    unitNumber: "17",
    propertyName: "Juniper Court",
    neighborhood: "Los Angeles · Silver Lake",
    bedrooms: 1,
    monthlyRent: 2280,
    availability: "coming-soon",
    availableDate: "2026-11-18",
    availableLabel: "Coming soon · Est. Nov 18 (conditional on turnover)",
    hasStorage: true,
    storageNote: "Dedicated ground-floor storage locker included",
    verificationNote: "Vacancy confirmed; move-in date remains conditional on final turnover check.",
  },
  {
    id: "renter-unit-09",
    unitNumber: "09",
    propertyName: "Cedar Terrace",
    neighborhood: "Los Angeles · Los Feliz",
    bedrooms: 2,
    monthlyRent: 2750,
    availability: "available-now",
    availableDate: "2026-11-01",
    availableLabel: "Available now · Move-in ready Nov 1",
    hasStorage: true,
    storageNote: "Private hallway storage closet",
    verificationNote: "Possession and readiness inspection confirmed by property team.",
  },
  {
    id: "renter-unit-12",
    unitNumber: "12",
    propertyName: "Juniper Court",
    neighborhood: "Los Angeles · Silver Lake",
    bedrooms: 1,
    monthlyRent: 2350,
    availability: "needs-review",
    availableDate: null,
    availableLabel: "Needs review · Not published",
    hasStorage: false,
    verificationNote: "Lease end approaching, but no possession surrender is recorded. Under California just-cause rules, lease expiry alone never marks a unit vacant.",
  },
];

export function inferRenterPreferences(query: string): RenterPreferences {
  const text = query.toLowerCase();

  let bedrooms: number | null = null;
  if (/\bstudio\b|\b0\s*br\b/.test(text)) bedrooms = 0;
  else if (/\b(one[\s-]*bed(?:room)?|1\s*br|1[\s-]*bed(?:room)?)\b/.test(text)) bedrooms = 1;
  else if (/\b(two[\s-]*bed(?:room)?|2\s*br|2[\s-]*bed(?:room)?)\b/.test(text)) bedrooms = 2;
  else if (/\b(three[\s-]*bed(?:room)?|3\s*br|3[\s-]*bed(?:room)?)\b/.test(text)) bedrooms = 3;

  let maxBudget: number | null = null;
  const budgetMatch =
    text.match(/(?:under|below|max(?:imum)?|up to|<=?)\s*\$?\s*([1-9][0-9,]{2,5})/) ||
    text.match(/\$\s*([1-9][0-9,]{2,5})/);
  if (budgetMatch) {
    const parsed = Number(budgetMatch[1].replace(/,/g, ""));
    if (Number.isFinite(parsed) && parsed >= 500 && parsed <= 25000) maxBudget = parsed;
  }

  let targetMoveIn: TargetMoveIn = "flexible";
  if (/\bearly\s+nov(?:ember)?\b/.test(text)) targetMoveIn = "early-november";
  else if (/\b(right now|immediately|asap|available now)\b/.test(text)) targetMoveIn = "now";

  const mentionsStorage = /\b(storage|store my|locker)\b/.test(text);
  const mentionsNoStorage = /\b(no storage|without storage|don't need storage)\b/.test(text);
  const mentionsLaterCondition =
    mentionsStorage &&
    !mentionsNoStorage &&
    /\b(later|delayed|mid|after|only if)\b/.test(text);

  return {
    bedrooms,
    maxBudget,
    targetMoveIn,
    laterMoveInOnlyWithStorage: mentionsLaterCondition,
    requiresStorage: mentionsStorage && !mentionsNoStorage && !mentionsLaterCondition,
  };
}

export function matchRenterListings(
  preferences: RenterPreferences,
  listings: RenterListing[] = renterListings,
): { matches: RenterMatchResult[]; heldBackCount: number } {
  const publishable = listings.filter((item) => item.availability !== "needs-review");
  const heldBackCount = listings.length - publishable.length;

  const matches: RenterMatchResult[] = publishable.map((listing) => {
    const reasons: string[] = [];
    let hardMismatch = false;
    let isTradeoff = false;
    let tradeoffQuestion: string | undefined;

    if (preferences.bedrooms !== null) {
      if (listing.bedrooms === preferences.bedrooms) {
        reasons.push(`Matches your ${preferences.bedrooms === 0 ? "studio" : `${preferences.bedrooms}BR`} layout.`);
      } else {
        hardMismatch = true;
        reasons.push(`${listing.bedrooms}BR layout differs from your ${preferences.bedrooms}BR preference.`);
      }
    }

    if (preferences.maxBudget !== null) {
      if (listing.monthlyRent <= preferences.maxBudget) {
        reasons.push(`$${listing.monthlyRent.toLocaleString("en-US")}/mo is within your $${preferences.maxBudget.toLocaleString("en-US")} budget.`);
      } else {
        hardMismatch = true;
        reasons.push(`$${listing.monthlyRent.toLocaleString("en-US")}/mo is above your $${preferences.maxBudget.toLocaleString("en-US")} cap.`);
      }
    }

    if (preferences.requiresStorage) {
      if (listing.hasStorage) {
        reasons.push(listing.storageNote || "Includes dedicated storage.");
      } else {
        hardMismatch = true;
        reasons.push("No dedicated storage space recorded.");
      }
    }

    if (listing.availability === "available-now") {
      reasons.push("Manager confirmed possession and readiness — available for early move-in.");
    } else if (listing.availability === "coming-soon") {
      if (preferences.targetMoveIn === "flexible") {
        isTradeoff = true;
        reasons.push("Confirmed future availability; move-in date remains conditional on turnover.");
        tradeoffQuestion = "This home is coming soon with a conditional date. Want to be notified once turnover passes final check?";
      } else if (preferences.laterMoveInOnlyWithStorage) {
        if (listing.hasStorage) {
          isTradeoff = true;
          reasons.push(`Later move-in (${listing.availableDate || "conditional"}), offset by ${listing.storageNote?.toLowerCase() || "included storage"}.`);
          tradeoffQuestion = "The estimated mid-November date is later than early November, but storage is included. Does that tradeoff work for you?";
        } else {
          hardMismatch = true;
          reasons.push("Later conditional move-in without storage.");
        }
      } else {
        hardMismatch = true;
        reasons.push("Coming soon — later than your target move-in window.");
      }
    }

    const tier: RenterMatchTier = hardMismatch
      ? "outside-preferences"
      : isTradeoff
        ? "tradeoff-match"
        : "strong-match";

    return { listing, tier, reasons, tradeoffQuestion };
  });

  const order: Record<RenterMatchTier, number> = {
    "strong-match": 0,
    "tradeoff-match": 1,
    "outside-preferences": 2,
  };
  matches.sort((a, b) => order[a.tier] - order[b.tier] || a.listing.monthlyRent - b.listing.monthlyRent);

  return { matches, heldBackCount };
}
