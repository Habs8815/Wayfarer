# Wayfarer — Personal World Travel Tracker

A clean, fast React app for tracking countries you've visited and logging travel distances. All data is stored locally in the browser (no account, no server needed).

## Features

- **Interactive world map** — click any of 177 countries to mark it visited, with a signature ink-stamp animation
- **Canada province drill-in** — click Canada to zoom into all 13 provinces/territories and stamp them individually; visiting any province automatically marks Canada visited too. Zoom back out (button or scroll out) to return to the world view.
- **Passport list** — all visited countries grouped by region with date stamps, searchable; visited Canadian provinces nest under Canada with their own stamps
- **Trip log** — manually log any trip (from → to + distance), with a running odometer total
- **km / miles toggle** — switch units any time; distances convert automatically
- **Progress tracker** — see what % of the world you've visited
- **Zoom & pan** — pinch/scroll to zoom the map for small countries
- **Persistent** — your data is saved to `localStorage` and survives page refreshes

## Running locally

```bash
npm install
npm run dev
```

Open http://localhost:5173

## Building for production

```bash
npm run build
npm run preview   # preview the production build locally
```

The `dist/` folder can be deployed to any static host (Netlify, Vercel, GitHub Pages, etc).

## Tech stack

| What | Package |
|---|---|
| Framework | React 18 + Vite |
| World map | react-simple-maps |
| Country map data | world-atlas (Natural Earth 110m) |
| Province map data | Canada boundaries from codeforgermany/click_that_hood, simplified via topojson-simplify |
| Fonts | Fraunces, Inter, JetBrains Mono (Google Fonts) |
| Distance math | Custom haversine (src/lib/distance.js) |
| Persistence | localStorage (no backend) |

## Project structure

```
src/
  components/
    WorldMap.jsx        # Clickable SVG map with stamp animation + Canada drill-in
    WorldMap.css        # Map & animation styles
    StatsBar.jsx        # Header stats (countries, provinces, distance, % of world)
    Odometer.jsx         # Animated digit counter
    PassportList.jsx    # Visited countries (+ nested provinces) grouped by region
    TripLog.jsx          # Trip entry form + log list
  data/
    countries-110m.json            # TopoJSON world map (Natural Earth)
    country-centroids.json         # Computed lat/lon centroids per country
    canada-provinces-10m.json      # TopoJSON Canada provinces/territories
    canada-province-centroids.json # Computed lat/lon centroids per province
    regions.js                     # Country → continent/region lookup
    subregions.js                  # Country id → province dataset registry
  hooks/
    useTravelData.js   # State management + localStorage persistence
  lib/
    distance.js        # Haversine formula, km↔mi conversions
  App.jsx              # Root layout and wiring
  App.css              # All component styles
  index.css            # Design tokens, global styles, Google Fonts
  main.jsx             # Entry point
scripts/
  generate-subregion-data.js  # Regenerate/add province-level datasets for any country
```

## Extending

**Add another country's provinces/states** — run the generator script against a GeoJSON FeatureCollection for that country (each feature needs a `name` property):

```bash
node scripts/generate-subregion-data.js path/to/usa-states.geojson usa
```

This writes `src/data/usa-provinces-10m.json` and `src/data/usa-province-centroids.json`, and prints the country's geographic bounds. Then register it in `src/data/subregions.js`:

```js
import usaTopology from './usa-provinces-10m.json';
import usaCentroids from './usa-province-centroids.json';

// find the country's numeric id in countries-110m.json (USA is 840)
export const SUBREGIONS_BY_COUNTRY_ID = {
  124: { /* Canada, already here */ },
  840: {
    countryName: 'United States of America',
    label: 'state',
    labelPlural: 'states',
    topology: usaTopology,
    objectKey: 'provinces',
    centroids: usaCentroids,
    bounds: [[west, south], [east, north]], // from the script's printed output
  },
};
```

No other code changes needed — the map, passport list, and stats bar all read from this registry.

**Higher map resolution** — the country layer uses Natural Earth 110m resolution (177 territories). For finer borders, swap `countries-110m.json` for the `countries-50m.json` shipped in the `world-atlas` package (a dev dependency) and regenerate `country-centroids.json` the same way it was originally built (see git history / the inline computation in this project's setup).

**Cloud sync** — replace the `localStorage` calls in `useTravelData.js` with API calls to your own backend. The hook interface stays the same.

**Sharing / export** — add an export button that serialises `{ visited, visitedProvinces, trips }` as JSON or generates a shareable URL with the state base64-encoded in the hash.
