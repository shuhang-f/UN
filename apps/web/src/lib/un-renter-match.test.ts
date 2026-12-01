import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_RENTER_PROMPT,
  inferRenterPreferences,
  matchRenterListings,
} from "./un-renter-match";

test("infers explicit budget, bedroom, timing, and conditional storage tradeoff from natural language", () => {
  const prefs = inferRenterPreferences(DEFAULT_RENTER_PROMPT);
  assert.deepEqual(prefs, {
    bedrooms: 1,
    maxBudget: 2400,
    targetMoveIn: "early-november",
    laterMoveInOnlyWithStorage: true,
    requiresStorage: false,
  });
});

test("matches verified Available now and conditional Coming soon homes while excluding Needs review units", () => {
  const prefs = inferRenterPreferences(DEFAULT_RENTER_PROMPT);
  const { matches, heldBackCount } = matchRenterListings(prefs);

  assert.equal(heldBackCount, 1);
  assert.equal(matches.some((m) => m.listing.availability === "needs-review"), false);

  const unit05 = matches.find((m) => m.listing.unitNumber === "05")!;
  const unit17 = matches.find((m) => m.listing.unitNumber === "17")!;
  const unit09 = matches.find((m) => m.listing.unitNumber === "09")!;

  assert.equal(unit05.tier, "strong-match");
  assert.equal(unit17.tier, "tradeoff-match");
  assert.ok(unit17.tradeoffQuestion);
  assert.equal(unit09.tier, "outside-preferences");
});

test("turning off the conditional storage tradeoff excludes Coming soon units from early move-in matches", () => {
  const prefs = inferRenterPreferences("Looking for a 1BR under $2,400 available right now, no storage needed.");
  assert.equal(prefs.laterMoveInOnlyWithStorage, false);
  assert.equal(prefs.requiresStorage, false);

  const { matches } = matchRenterListings(prefs);
  const unit17 = matches.find((m) => m.listing.unitNumber === "17")!;
  assert.equal(unit17.tier, "outside-preferences");
});
