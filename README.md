# Sky Today (placeholder name)

A website showing where the nine grahas are right now in the sidereal zodiac (Lahiri), read for all 12 lagnas, with a time slider to move through time. Everything is calculated in your browser.

Work in progress. See [PLAN.md](PLAN.md) for the plan and milestones.

## Getting started

Requires Node.js 22 or later.

```sh
npm install
npm test          # run the calculation tests
npm run dev       # start the dev server at http://localhost:4321
npm run build     # build the static site into dist/
npm run positions -- 2026-12-09T22:30+05:30   # print positions for an instant
```

## Credits

- Astronomical calculations: [Astronomy Engine](https://github.com/cosinekitty/astronomy) by Don Cross, MIT licence.
