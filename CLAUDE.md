# CLAUDE.md

A static website showing the current sidereal transits of the nine grahas, read for all 12 lagnas (whole-sign houses), with a time slider. Calculated in the browser. The owner studies Parashari Hora (BPHS). The plan, milestones and open questions are in [PLAN.md](PLAN.md); read it before starting a milestone. The earlier, larger plan is in [docs/original-plan.md](docs/original-plan.md) and is not current.

## Principles (do not break these)

- **Accuracy first.** Every sidereal longitude must be within 1′ of NASA JPL Horizons (tested to 30″ up to 2050). `npm test` must pass before any change is merged.
- **Show the numbers.** Every view has the exact values nearby (degrees, minutes and seconds, nakshatra, pada, lords, speed) and shows the ayanamsa value used.
- **Everything stays on the device.** No server, no accounts, no analytics.
- **Settings for conventions that differ:** ayanamsa (Lahiri), node type (true / mean), chart style (North / South Indian toggle) and combustion orbs.
- **Names in both Sanskrit and English** (e.g. "Shani · Saturn"), from `GRAHAS`, `SIGNS` and `NAKSHATRAS` in `src/lib/astro/zodiac.js`.
- **No generated interpretation text.** Show calculations only.
- **No Swiss Ephemeris** or any other AGPL code. Astronomy Engine (MIT) is the only ephemeris.

## Layout

- `src/lib/astro/`: the calculation engine. Plain ES modules with **no DOM use**, so tests import them directly. Everything else (pages, UI scripts) depends on this, never the reverse.
- `src/pages/`: Astro pages. `src/ui/`: the browser side (wheel, house charts, tables, time controls, the ingress worker). `src/site/`: build-time only: the sky when the site is built (`snapshot.js`), written into the page's tables as HTML (`html.js`) by the same row builders the browser uses (`src/ui/table-rows.js`). The site is a single page. `src/styles/`: `tokens.css` holds every colour and font; Hallmark design stamp at the top of `app.css`.
- `test/`: `node --test` tests (`*.test.js`).
- `test/fixtures/horizons.json`: JPL Horizons values, 1900–2100, made by `npm run fetch-horizons` (needs internet; rows are checked against requested dates). Checked in `test/horizons.test.js`.
- `test/fixtures/reference-positions.json`: optional sidereal values typed in from Jagannatha Hora or Drik Panchang. Add cases without changing code; `test/support/parse-longitude.js` reads the formats.
- `scripts/positions.js`: prints our positions for an instant, for comparing with reference software.

## Commands

- `npm test`: run all tests.
- `npm run dev`: start the dev server.
- `npm run build`: build static files into `dist/`.
- `npm run positions -- 2026-12-09T22:30+05:30 [--mean]`: print positions for an instant.
- `npm run fetch-horizons`: re-download the JPL fixture (only when changing the instants).

## Astronomy Engine notes (checked against v2.1.19)

- `EclipticLongitude(body, t)` is **heliocentric**. Do not use it for chart positions.
- Geocentric apparent longitude, true ecliptic of date: `Ecliptic(GeoVector(body, t, true)).elon`.
- Sun: `SunPosition(t).elon`. Moon: `EclipticGeoMoon(t).lon`. Both are geocentric, of date.
- `SiderealTime(t)` returns Greenwich *apparent* sidereal time in **hours** (multiply by 15 for degrees).
- There is no function for the node's longitude. `SearchMoonNode` / `NextMoonNode` only find the times the Moon crosses a node. Compute the mean node (Meeus) and true node (osculating orbit, e.g. from `GeoMoonState`) ourselves.
- `e_tilt(MakeTime(t))` is exported but undocumented; `.dpsi` is nutation in longitude in **arcseconds**, `.tt` is days since J2000 (TT).
- Sidereal = apparent tropical − **true** ayanamsa (mean ayanamsa + Δψ). Don't subtract the mean ayanamsa from apparent longitudes: that is off by up to ~17″.

## Conventions

- Angles are in decimal degrees inside the engine. Normalise with `norm360` from `src/lib/astro/angles.js`. Convert to degrees, minutes and seconds only for display.
- Times are JavaScript `Date` objects inside the engine. Show times in the device's time zone with the UTC offset visible.
- Rahu and Ketu are never marked R: they are always treated as retrograde, whatever the sign of the true node's speed.
- Wrap every `localStorage` / IndexedDB access in try/catch.
