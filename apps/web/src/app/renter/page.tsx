"use client";

import { useState } from "react";
import {
  DEFAULT_RENTER_PROMPT,
  SAMPLE_RENTER_PROMPTS,
  inferRenterPreferences,
  matchRenterListings,
  type RenterPreferences,
  type TargetMoveIn,
} from "@/lib/un-renter-match";
import "./renter.css";

const money = (value: number) =>
  value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

const tierLabel = {
  "strong-match": "Strong match",
  "tradeoff-match": "Tradeoff match",
  "outside-preferences": "Outside preferences",
} as const;

const availabilityLabel = {
  "available-now": "Available now",
  "coming-soon": "Coming soon",
  "needs-review": "Needs review",
} as const;

export default function RenterMatchPage() {
  const [prompt, setPrompt] = useState(DEFAULT_RENTER_PROMPT);
  const [preferences, setPreferences] = useState<RenterPreferences>(() =>
    inferRenterPreferences(DEFAULT_RENTER_PROMPT),
  );
  const [showOutside, setShowOutside] = useState(false);

  const { matches, heldBackCount } = matchRenterListings(preferences);
  const primaryMatches = matches.filter((m) => m.tier !== "outside-preferences");
  const outsideMatches = matches.filter((m) => m.tier === "outside-preferences");
  const visibleMatches = showOutside ? matches : primaryMatches;

  function applyPrompt(nextPrompt = prompt) {
    setPrompt(nextPrompt);
    setPreferences(inferRenterPreferences(nextPrompt));
  }

  return (
    <div className="unr-shell">
      <header className="unr-topbar">
        <a className="unr-brand" href="/renter" aria-label="UN Renter home">
          <span className="unr-monogram">UN<span>·</span></span>
          <span>Renter match</span>
        </a>
        <nav className="unr-surface-switch" aria-label="Switch surface">
          <a href="/">Property team</a>
          <a href="/renter" className="active" aria-current="page">Renter</a>
        </nav>
      </header>

      <main className="unr-main">
        <section className="unr-hero">
          <h1>Find a home that fits your needs.</h1>
          <p>
            Describe what you’re looking for in plain language. UN turns your request into explicit,
            editable preferences and matches only manager-verified availability.
          </p>
        </section>

        <section className="unr-composer" aria-label="Renter preference input">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              applyPrompt(prompt);
            }}
          >
            <label htmlFor="unr-prompt">What are you looking for?</label>
            <textarea
              id="unr-prompt"
              rows={3}
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              placeholder="e.g. One-bedroom under $2,400, early November, later only if there is storage..."
            />
            <div className="unr-composer-bar">
              <div className="unr-samples" aria-label="Sample requests">
                {SAMPLE_RENTER_PROMPTS.map((sample, index) => (
                  <button
                    key={sample}
                    type="button"
                    className={prompt === sample ? "selected" : ""}
                    onClick={() => applyPrompt(sample)}
                  >
                    Example {index + 1}
                  </button>
                ))}
              </div>
              <button className="unr-primary" type="submit">
                Infer preferences
              </button>
            </div>
          </form>

          <div className="unr-inferred" aria-label="Inferred preferences">
            <div className="unr-inferred-head">
              <strong>Explicit preferences</strong>
              <span>Inferred from your note — edit anything directly</span>
            </div>
            <div className="unr-chips">
              <label className="unr-chip">
                <span>Layout</span>
                <select
                  aria-label="Preferred bedrooms"
                  value={preferences.bedrooms === null ? "any" : String(preferences.bedrooms)}
                  onChange={(event) =>
                    setPreferences({
                      ...preferences,
                      bedrooms: event.target.value === "any" ? null : Number(event.target.value),
                    })
                  }
                >
                  <option value="any">Any</option>
                  <option value="0">Studio</option>
                  <option value="1">1BR</option>
                  <option value="2">2BR</option>
                </select>
              </label>

              <label className="unr-chip">
                <span>Max rent</span>
                <input
                  aria-label="Maximum monthly rent"
                  type="number"
                  min={500}
                  max={15000}
                  step={50}
                  value={preferences.maxBudget ?? ""}
                  placeholder="Any"
                  onChange={(event) =>
                    setPreferences({
                      ...preferences,
                      maxBudget: event.target.value ? Number(event.target.value) : null,
                    })
                  }
                />
              </label>

              <label className="unr-chip">
                <span>Move-in</span>
                <select
                  aria-label="Target move-in"
                  value={preferences.targetMoveIn}
                  onChange={(event) =>
                    setPreferences({
                      ...preferences,
                      targetMoveIn: event.target.value as TargetMoveIn,
                    })
                  }
                >
                  <option value="now">Available now</option>
                  <option value="early-november">Early November</option>
                  <option value="flexible">Flexible</option>
                </select>
              </label>

              <button
                type="button"
                className={`unr-toggle-chip ${preferences.laterMoveInOnlyWithStorage ? "active" : ""}`}
                aria-pressed={preferences.laterMoveInOnlyWithStorage}
                onClick={() =>
                  setPreferences({
                    ...preferences,
                    laterMoveInOnlyWithStorage: !preferences.laterMoveInOnlyWithStorage,
                    requiresStorage: false,
                  })
                }
              >
                Later move-in OK w/ storage
              </button>

              <button
                type="button"
                className={`unr-toggle-chip ${preferences.requiresStorage ? "active" : ""}`}
                aria-pressed={preferences.requiresStorage}
                onClick={() =>
                  setPreferences({
                    ...preferences,
                    requiresStorage: !preferences.requiresStorage,
                    laterMoveInOnlyWithStorage: false,
                  })
                }
              >
                Storage required
              </button>
            </div>
          </div>
        </section>

        <section className="unr-results" aria-label="Matched homes">
          <div className="unr-results-head">
            <div>
              <h2>Verified homes</h2>
              <span>
                {primaryMatches.length} {primaryMatches.length === 1 ? "match" : "matches"} from
                confirmed availability
              </span>
            </div>
            {outsideMatches.length > 0 && (
              <button
                type="button"
                className="unr-link-btn"
                onClick={() => setShowOutside((prev) => !prev)}
              >
                {showOutside
                  ? "Hide non-matching homes"
                  : `Show ${outsideMatches.length} outside preferences`}
              </button>
            )}
          </div>

          {visibleMatches.length === 0 ? (
            <div className="unr-empty">
              <h3>No verified homes match these exact preferences.</h3>
              <p>
                Try widening your budget, move-in window, or storage tradeoff above to see
                available and coming-soon units.
              </p>
            </div>
          ) : (
            <div className="unr-grid">
              {visibleMatches.map(({ listing, tier, reasons, tradeoffQuestion }) => (
                <article key={listing.id} className={`unr-card ${tier}`}>
                  <div className="unr-card-badges">
                    <span className={`unr-badge ${listing.availability}`}>
                      {availabilityLabel[listing.availability]}
                    </span>
                    <span className={`unr-tier ${tier}`}>{tierLabel[tier]}</span>
                  </div>

                  <div className="unr-card-title">
                    <h3>
                      {listing.propertyName} · Unit {listing.unitNumber}
                    </h3>
                    <strong>
                      {money(listing.monthlyRent)}
                      <small>/mo</small>
                    </strong>
                  </div>

                  <p className="unr-card-meta">
                    {listing.bedrooms === 0 ? "Studio" : `${listing.bedrooms}BR`} ·{" "}
                    {listing.neighborhood} · {listing.availableLabel}
                  </p>

                  <ul className="unr-reasons">
                    {reasons.map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>

                  {tradeoffQuestion && (
                    <div className="unr-tradeoff">
                      <strong>Tradeoff to confirm</strong>
                      <p>{tradeoffQuestion}</p>
                    </div>
                  )}

                  <footer className="unr-card-footer">{listing.verificationNote}</footer>
                </article>
              ))}
            </div>
          )}

          {heldBackCount > 0 && (
            <p className="unr-held-note">
              {heldBackCount} {heldBackCount === 1 ? "unit" : "units"} with an approaching lease
              end {heldBackCount === 1 ? "is" : "are"} held back as <strong>Needs review</strong> —
              under California just-cause rules, lease expiry alone never publishes a home as vacant.
            </p>
          )}
        </section>

        <footer className="unr-footer">
          <strong>
            Match homes to the renter’s needs — not renters to an owner’s inferred preferences about
            people.
          </strong>
          <span>
            UN uses preference inference only to surface relevant homes and tradeoffs. It never
            infers creditworthiness, ranks applicants, or auto-submits applications.
          </span>
        </footer>
      </main>
    </div>
  );
}
