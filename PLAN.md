# Vedic transits website: project plan

A single-page website showing where the planets are right now, in the sidereal zodiac, read for every one of the 12 lagnas. The owner is a student of Parashari Hora (BPHS) and the first user. Accuracy and checkable numbers come first; the visualisation should be first-class.

The site name is not decided yet. Use a placeholder.

The earlier, larger plan (birth charts, dashas, panchang) is kept in [docs/original-plan.md](docs/original-plan.md) for possible later use.

## Principles

- **Accuracy first.** Every sidereal longitude must be within 1′ of the truth (JPL Horizons). Build the engine and its reference tests before any visual work.
- **Show the numbers.** Every view has the exact values nearby: degrees, minutes, and seconds, nakshatra, pada, lords, speed, and the ayanamsa value used.
- **Everything stays on the device.** Calculations run in the browser. No accounts, no server, no analytics. Settings live in `localStorage`, wrapped in try/catch.
- **Settings for conventions that differ:** ayanamsa (Lahiri default), node type (true default, mean optional), chart style (North / South Indian toggle, remembered), combustion orbs.
- **No generated interpretation text.** Calculations only.
- **Names in both Sanskrit and English**, e.g. "Shani · Saturn", "Mesha · Aries", "Ashwini".

## Why no place or birth data is needed

Transit positions are geocentric: the same for everyone on Earth at a given instant. The only input is the time (the device clock, or the slider). With whole-sign houses, a planet's house for a lagna is `(planet sign − lagna sign) mod 12 + 1`, so the 12 lagna readings follow exactly from the 9 sidereal longitudes.

Times are shown in the device's local time zone with the UTC offset visible.

## Tech

- **Framework:** Astro static site, plain JavaScript for interactivity, SVG for all charts (no chart library). Deploy as static files.
- **Astronomy:** [Astronomy Engine](https://github.com/cosinekitty/astronomy) (MIT), bundled. No Swiss Ephemeris (AGPL).
- **Tests:** `node --test`. Engine code is plain ES modules with no DOM use.

## Calculation engine

1. **Tropical apparent longitudes**, geocentric, true ecliptic and equinox of date: Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn.
2. **Rahu and Ketu:** true node (osculating lunar orbit, default) or mean node (Meeus). Ketu = Rahu + 180°.
3. **Lahiri ayanamsa:** 23°14′43.89″ (mean) at 1956-03-21 0h, precessed with the IAU 2006 general precession in longitude; nutation in longitude is added to give the true ayanamsa, which is subtracted from the apparent tropical longitudes. Structure allows other ayanamsas later.
4. **Speed** (degrees per day) by central difference; **retrograde** when negative. Rahu and Ketu are treated as always retrograde for display.
5. **Derived values:** sign, degree in sign, nakshatra, pada, sign lord, nakshatra lord.
6. **Combustion** with configurable orbs (Moon 12°, Mars 17°, Mercury 14°/12° retro, Jupiter 11°, Venus 10°/8° retro, Saturn 15°).
7. **House for each lagna** (whole sign), and the full 12 × 9 matrix.
8. **Ingress search:** the previous and next sign change (and nakshatra change) for each planet, found by stepping through time and refining to the minute, allowing for retrograde re-entries.

## Accuracy tests

- **Primary reference: NASA JPL Horizons (DE441).** `npm run fetch-horizons` downloads apparent geocentric ecliptic-of-date longitudes for the seven planets, plus the Moon's state vector (for the true node), at 119 instants from 1900 to 2100, into `test/fixtures/horizons.json`. The fixture is committed, so tests run offline.
  - **Result:** every graha within 18″ of JPL for 1900–2050. The Moon then drifts (to 78″ by 2100) because future ΔT is unknown and Astronomy Engine and JPL extrapolate it differently.
  - **Tolerances:** 30″ up to 2050; Moon 60″ to 2080 and 90″ to 2100.
- **Ayanamsa:** Lahiri is a defined formula, tested against its 1956 definition (23°15′00.658″) and the J2000 value (23°51′11″).
- **Optional cross-check against astrology software:** `test/fixtures/reference-positions.json` takes sidereal values typed in from Jagannatha Hora or Drik Panchang (1′ tolerance), whenever they are available.
- **Unit tests:** angle helpers, sign / nakshatra / pada boundaries, lords, house counting, combustion, ingress search.
- **Time slider range:** 1900–2100. Show a note on the Moon's lower precision after 2080.

## Features

1. **Sidereal wheel (hero view):** sign and nakshatra rings with degree ticks; each planet at its exact longitude; R and C as superscripts; hover or tap a planet for its exact numbers. Updates live.
2. **Lagna switcher:** a dropdown (Mesha to Meena) with previous / next buttons; the matrix rows select a lagna too. Choosing one rotates the wheel smoothly to put that sign in the 1st house and redraws the house chart.
3. **House chart:** North Indian or South Indian, with a remembered toggle. Same type as the wheel, no bold or italic, no colour coding; rashi numbers only (North), house numbers only (South); R and C as superscripts. A key beside the charts defines R and C and lists the combustion orbs. The wheel and the house chart are equal squares that fit one screen.
4. **All-lagna matrix:** 12 rows (lagnas) × 9 columns (planets), each cell the house number, shaded by house type (kendra and trikona filled, dusthana hatched, others plain).
5. **Positions table:** the exact values for every point, with the ayanamsa shown.
6. **Time control:** a "now" mode that updates live, a date-and-time picker, and a time tape: a ruler of dates dragged under a fixed needle (hours / days / months / years scales), which stays where it is left, coasts after a flick, and steps with the arrow keys and the buttons at its ends.
7. **Ingresses:** for each planet, "entered X on …" and "enters Y in … days".
8. **Design:** the Manuscript (Loom) theme, light only; readable on phones, accessible (keyboard, screen-reader labels for the charts).

## Milestones

1. ~~Project setup~~ (done).
2. ~~**Engine and reference tests:**~~ (done: positions, ayanamsa, nodes, derived values, combustion, lagna matrix; passing against JPL Horizons).
3. ~~**Ingress search,** with tests.~~ (done: sign and nakshatra, previous / next, retrograde re-entries; checked against a brute-force scan and published 2025 transit dates).
   - Display note: an arcsecond of a slow graha is a long time (Saturn near a station: ~1″ ≈ 15 min or more), so different software can disagree by minutes or hours on slow-planet ingress times. Show those to the hour or day, the Moon and fast planets to the minute.
   - Performance: the full summary (9 grahas × sign and nakshatra × previous and next) takes ~250 ms. Compute it off the slider's hot path (debounced or in a worker).
4. ~~**Visuals:** wheel, lagna switcher, North / South Indian chart, matrix, table.~~ (done.)
5. ~~**Time control:** live mode, picker, time tape.~~ (done with milestone 4.)
6. **Search: one page Google can read.** For Jyotish students looking up current sidereal positions, not daily-horoscope searches. The site stays a single page; no separate lagna or year pages (decided 9 Dec 2026).
   - Title, description and headings in the words people search: gochar, graha positions today, sidereal, Lahiri, North / South Indian chart, all 12 lagnas.
   - The day's positions, the lagna matrix and the next sign changes written into the HTML at build time (refreshed by a daily rebuild), so the tables have real numbers before JavaScript runs; the live calculation replaces them on load. The layout does not change.
   - The accuracy claim (checked against NASA JPL Horizons) stated plainly on the page.
7. **Deploy:** GitHub Pages, public repository `jeiminnavaj9/skytoday`, site at https://jeiminnavaj9.github.io/skytoday/. A GitHub Actions workflow tests, builds and publishes on every push to main and daily at 18:35 UTC (just after midnight in India), so the positions written into the page are that day's. Done in the page: canonical URL, share preview (`public/og.png`, the wheel and North Indian chart), structured data (a free web app), `sitemap.xml`.
   - Google Search Console: add the site as a URL-prefix property and verify with its HTML meta tag (a github.io address cannot be verified by DNS); then submit the sitemap. A `robots.txt` is only read at a domain's root, so it is left out until there is a custom domain.

## Open questions

- **Site name:** still to be chosen.
- **Other ayanamsas** (Raman, KP): add only if wanted.
