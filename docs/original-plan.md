# Vedic astrology website: project plan

A standalone website for studying Vedic astrology (Jyotish): exact birth charts, transits, and a sky calendar, all calculated in the browser. The owner is a student of astrology and the first user. Accuracy and checkable numbers come before looks and extra features.

The site name is not decided yet. Use a placeholder.

## Principles

- **Accuracy first.** Every position must match trusted reference software to within 1 arcminute (the ascendant to within a few arcminutes). Build the calculation engine and its tests before any chart drawing.
- **Show the numbers.** Every chart has a table of exact values next to it: degrees, minutes, and seconds, nakshatra, pada, and lords. Show the ayanamsa value used, so the student can check and learn from it.
- **Everything stays on the device.** Calculations run in the browser. Birth details and saved charts live in the browser's storage only. No accounts, no server, and no analytics in the first version.
- **Settings for conventions that differ.** Ayanamsa, node type, dasha year length, and chart style are settings with sensible defaults, not fixed choices.
- **No generated interpretation text.** The first version shows calculations only. Interpretations may come later, written by hand.

## Tech

- **Framework:** Astro static site, with plain JavaScript for interactive parts. Deploy as static files (for example, GitHub Pages).
- **Astronomy:** [Astronomy Engine](https://github.com/cosinekitty/astronomy) (MIT licence), bundled and served by the site.
  - Do not use Swiss Ephemeris, because of its AGPL licence.
  - Check Astronomy Engine's current API before relying on any function named below.
- **Tests:** `node --test`. Keep calculation code in plain ES modules with no DOM use, so tests can import it directly.
- **Places:** the [GeoNames](https://www.geonames.org/) `cities15000` dataset (CC BY 4.0, credit required), trimmed to name, country, region, latitude, longitude, and IANA time zone. Ship it as a static JSON file, loaded only when someone searches for a place.
- **Time zones:** convert local birth time to UTC with the browser's IANA time-zone data (`Intl.DateTimeFormat`, or `Temporal` where available).
  - Always show the UTC offset that was used.
  - Allow a manual offset override for old or uncertain records, such as wartime time in India from 1942 to 1945, or births before standard time zones.
- **Storage:** saved charts in `localStorage` or IndexedDB. Wrap every access in try/catch. Offer export and import as a JSON file so charts are never lost.

## Calculation engine (build first)

All longitudes are geocentric. Compute the tropical ecliptic longitude of date, then subtract the ayanamsa to get the sidereal longitude.

1. **Planets:** Sun, Moon, Mars, Mercury, Jupiter, Venus, and Saturn.
   - **Longitude and speed:** sidereal longitude, plus daily speed from positions a short time apart.
   - **Retrograde:** a negative speed.
2. **Rahu and Ketu.** Ketu is always Rahu + 180°.
   - Mean node: Meeus's formula.
   - True node: from the Moon's osculating orbit.
   - Setting: true (default) or mean.
3. **Ayanamsa.**
   - Choices:
     - Lahiri (Chitrapaksha): the default, about 23.85° at J2000.
     - Raman.
     - Krishnamurti (KP).
   - Implement each as its standard definition with precession, and check the values against reference software across several centuries.
4. **Ascendant (Lagna)** from local sidereal time, latitude, and the obliquity of the ecliptic, converted to sidereal.
5. **Houses:** whole-sign houses from the Lagna (default). A bhava chalit or Sripati option can come later.
6. **Derived values for each point:**
   - **Sign and degree:** sign number (Aries = 1), sign name, and degree within the sign.
   - **Nakshatra:** 27 nakshatras of 13°20′ each, each split into 4 padas of 3°20′.
   - **Lords:** the sign lord and the nakshatra lord.
7. **Combustion:** a planet within its orb of the Sun. Defaults:

   | Planet | Orb |
   |---|---|
   | Moon | 12° |
   | Mars | 17° |
   | Mercury | 14° (12° when retrograde) |
   | Jupiter | 11° |
   | Venus | 10° (8° when retrograde) |
   | Saturn | 15° |

   Make the orbs configurable.
8. **Navamsa (D9):** navamsa sign = floor(sidereal longitude ÷ 3°20′) mod 12, counted from Aries. Structure the code so other divisional charts (D2, D3, D7, D10, D12, and so on) can be added later.
9. **Vimshottari dasha:**
   - **The cycle:** 120 years. The order and lengths are:

     | Planet | Years |
     |---|---|
     | Ketu | 7 |
     | Venus | 20 |
     | Sun | 6 |
     | Moon | 10 |
     | Mars | 7 |
     | Rahu | 18 |
     | Jupiter | 16 |
     | Saturn | 19 |
     | Mercury | 17 |

   - **Starting point:** the first period belongs to the lord of the Moon's nakshatra. The part already used up matches how far the Moon has travelled through that nakshatra.
   - **Levels:** mahadasha and antardasha, with pratyantardasha as a stretch goal.
   - **Year length:** a setting, because conventions differ (365.25 days by default; also offer 365.2425 and 360).

## Accuracy tests

- **Reference charts:** at least 10, with the owner's reference software as the source of truth (to be confirmed; for example, Jagannatha Hora).
  - **What each one stores:** birth data, ayanamsa and node settings, expected longitudes for every point and the Lagna, and expected dasha start dates.
  - **Range of births:** different decades (including before 1950), both hemispheres, a high latitude, a birth near midnight, and one near a sign boundary.
  - **Where they live:** a JSON file in `test/fixtures/`, so new cases can be added without changing code.
- **Tolerances:**
  - Planets: 1′.
  - Lagna: 3′.
  - Dasha dates: 1 day.
- **Unit tests:** angle normalisation, nakshatra and pada boundaries, navamsa boundaries, time-zone conversion (including a daylight-saving gap), and the dasha sequence.

## Features (first version)

### 1. Birth chart
- **Input:** name (optional), date, time, place search, and the time zone found (editable). Notes come later.
- **Charts:**
  - The Rasi (D1) and Navamsa (D9) charts side by side.
  - A North Indian / South Indian style switch, remembered between visits.
  - Retrograde planets marked with "R" and combust planets with "C".
- **Moon chart:** the chart counted from the Moon (Chandra Lagna).
- **Table:** each point's sign, degree, nakshatra, pada, sign lord, nakshatra lord, speed, and retrograde and combust flags.
- **Dasha list:** mahadashas with their antardashas expandable, the current period highlighted, and dates in the user's local format.
- **Saved charts:** save, rename, delete, export, and import.

### 2. Transits (gochara)
- **Today's sky over a birth chart:** the current planets placed on the saved chart, counted from the Lagna and from the Moon.
- **Choose a date:** a date picker, plus a slider to move forward and back through time.
- **Saturn periods:**
  - Sade Sati: Saturn in the 12th, 1st, or 2nd from the natal Moon, with the start and end of each phase.
  - Dhaiya: Saturn in the 4th or 8th from the natal Moon.
- **Event search:** for example "When does Jupiter enter my 10th house?", "When does Saturn reach my natal Moon's nakshatra?", or "When does Rahu reach my natal Sun's degree?" Find events by stepping through time, then refine each one to the minute, allowing for retrograde re-entries.

### 3. Sky calendar
- **Monthly and yearly lists of:**
  - sign changes (sankranti for the Sun)
  - nakshatra changes for the slower planets
  - planets turning retrograde or direct
  - combustion start and end
- **Moon:** Amavasya, Purnima, and eclipses (solar and lunar; Astronomy Engine has search functions for both).
- **Daily panchang for a chosen place:**
  - **Tithi:** (Moon − Sun) ÷ 12°, 30 tithis.
  - **Nakshatra:** the Moon's nakshatra.
  - **Yoga:** (Sun + Moon, sidereal) ÷ 13°20′, 27 yogas.
  - **Karana:** half-tithis of 6°; 11 karanas, 60 per lunar month.
  - **Vara:** the weekday, counted from sunrise.
  - **Sunrise and sunset**, plus the end time of each limb.

## Milestones

1. **Project setup:** Astro project, test runner, Astronomy Engine bundled, and a README and `CLAUDE.md` holding these principles.
2. **Calculation engine and reference tests:** passing against at least 10 reference charts. Nothing visual yet.
3. **Places and time zones:** place search, UTC conversion, and the manual override, with tests.
4. **Birth chart page:** input, table, North and South Indian charts, Navamsa, and the dasha list.
5. **Saved charts:** saving, export, and import.
6. **Transits:** overlay, slider, Sade Sati, and the event search.
7. **Sky calendar and panchang.**
8. **Design pass:** a theme with light and dark mode, readable on phones.

## Open questions for the owner

- **Reference software:** which program to treat as the reference for accuracy tests (for example, Jagannatha Hora).
- **Defaults:**
  - default ayanamsa: Lahiri assumed
  - default node: true node assumed
  - default chart style: North or South Indian
- **Languages:** whether planet, sign, and nakshatra names should appear in Sanskrit, English, or both.
- **Site name:** still to be chosen.
