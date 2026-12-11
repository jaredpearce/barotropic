# Barotropic

**Weather Intelligence Platform**

Barotropic is a weather forecasting platform designed around a simple premise: Weather forecasting should be a process of examining evidence, recognizing atmospheric patterns, forming a hypothesis, and communicating a forecast—not simply consuming a generated forecast.

## Tech Stack

- **Runtime**: [Bun](https://bun.sh/)
- **Framework**: [Next.js 14](https://nextjs.org/) with App Router
- **Language**: [TypeScript 5.6+](https://www.typescriptlang.org/)
- **UI Library**: [React 19](https://react.dev/)
- **Mapping**: [MapLibre GL JS](https://maplibre.org/) with [OpenFreeMap](https://openfreemap.org/) basemaps
- **Styling**: [Tailwind CSS](https://tailwindcss.com/)
- **Package Manager**: [Bun](https://bun.sh/)
- **Linting**: [Oxlint](https://oxc-project.github.io/docs/guide/linter.html)
- **Formatting**: [Oxcformatter](https://oxc-project.github.io/docs/guide/formatter.html)
- **Deployment**: [Vercel](https://vercel.com/)

## Project Structure

```
src/
├── app/                         # Next.js App Router
│   ├── compare/                # Model comparison screen
│   ├── dashboard/              # Dashboard pages
│   ├── forecasts/              # Forecast management
│   │   └── new/                # New forecast creation wizard
│   ├── track-record/           # Verification track record screen
│   ├── layout.tsx              # Root layout
│   └── page.tsx                # Landing page
├── components/                 # Reusable React components
│   ├── Button.tsx              # Button component
│   └── index.ts                # Component exports
├── lib/                        # Utility functions
│   ├── forecast-utils.ts       # Forecast domain utilities
│   └── hooks.ts                # Custom React hooks
├── styles/                     # Global styles
│   └── globals.css             # Tailwind directives
└── types/                      # TypeScript type definitions
    ├── api.ts                  # API response types
    ├── domain.ts               # Core domain types
    └── index.ts                # Type exports
```

## Domain Architecture

Barotropic is built around the core concept of **evidence-based weather forecasting**:

### Core Types

- **ForecastAnalysis**: The central forecast object combining evidence, patterns, hypothesis
- **Evidence**: Observations, satellite data, model output supporting the forecast
- **AtmosphericPattern**: Identified weather patterns (highs, lows, fronts, etc.)
- **ForecastScenario**: Alternative scenarios with probabilities
- **ForecastNarrative**: Structured communication of the forecast

### User Workflow

1. **Location & Time** - Define forecast scope
2. **Evidence Panel** - Document observations and data
3. **Pattern Analysis** - Recognize atmospheric patterns
4. **Hypothesis Formation** - State weather forecast hypothesis
5. **Scenario Comparison** - Compare possible outcomes
6. **Forecast Communication** - Articulate the forecast

## Prerequisites

- **Bun**: 1.0.0 or higher ([install Bun](https://bun.sh/docs/installation))

## Getting Started

### Installation

1. Clone the repository
2. Install dependencies:

```bash
bun install
```

### Development

Run the development server:

```bash
bun dev
```

Open [http://localhost:3000](http://localhost:3000) to see the application.

### Available Commands

```bash
# Development
bun dev              # Start development server
bun run build        # Build for production
bun start            # Start development server with HMR
bun run start:prod   # Start production server

# Code Quality
bun lint             # Run Oxlint
bun format           # Format code with Oxcformatter
bun format:check     # Check formatting without making changes
bun type-check       # Check TypeScript types
```

## Key Features

- ✅ **Evidence-Based Forecasting** - Document observations and data
- ✅ **Pattern Analysis** - Recognize atmospheric patterns
- ✅ **Hypothesis Formation** - State and refine forecast hypotheses
- ✅ **Scenario Comparison** - Compare alternative forecast outcomes
- ✅ **Structured Narratives** - Communicate forecasts clearly
- ✅ **React 19** - Latest React features and improvements
- ✅ **TypeScript 5.6+** - Full type safety with latest features
- ✅ **Bun** - Lightning-fast all-in-one JavaScript runtime
- ✅ **Next.js App Router** - Modern routing and server components
- ✅ **Tailwind CSS** - Utility-first styling
- ✅ **Oxlint** - Fast, zero-config linting (Rust-based)
- ✅ **Oxcformatter** - High-performance code formatting (Rust-based)
- ✅ **Path Aliases** - Clean imports with `@/` prefix

## Application Pages

### Dashboard (`/dashboard`)

Central hub showing:
- Active forecasts
- Recent analyses
- Accuracy metrics
- Quick actions

### Forecasts (`/forecasts`)

Manage all forecasts:
- List view of forecasts
- Filter and search
- Create new forecast
- Edit structured forecasts with official/model guidance and free-text reasoning
- Browser-local autosave with append-only revision history using IndexedDB

### Forecast Editor (`/forecasts/new`, `/forecasts/[forecastId]`)

Create or edit a forecast with location and valid time, structured weather
fields, official/model guidance, and free-text reasoning. Search for a location
to load NWS official guidance and Open-Meteo model guidance beside each field.
Changes are saved to the browser's IndexedDB database and preserved as
append-only revisions.

### Compare (`/compare`)

Plot NWS and the GFS, HRRR, and ECMWF models on one timeline. Switch between
temperature, wind, and precipitation-probability series; the legend shows each
source's provider run time (or `Run: unavailable`) and the real retrieval time.
A failed source is listed separately instead of blanking the others. Nothing is
persisted.

### Track Record (`/track-record`)

Verify past forecasts against NWS station observations entirely in the browser.
Opening the screen automatically verifies every forecast whose local day has
ended and passed the 2-hour observation lag. The screen shows mean absolute
error and bias per source and variable, PoP Brier scores, a date-anchored
signed-error chart, and a list of past forecasts with explicit `Pending`,
`Insufficient coverage`, and `Missing observations` states. Revisions saved
before verification targets were captured fall back to the current location's
station and time zone. The observed high/low rule is documented in
[docs/verification-rules.md](./docs/verification-rules.md).

## Code Quality

### Linting with Oxlint

Oxlint is a Rust-based linter that's significantly faster than ESLint:

```bash
bun lint
```

### Formatting with Oxcformatter

Oxcformatter provides high-performance code formatting:

```bash
# Format all files
bun format

# Check formatting without making changes
bun format:check
```

### Type Checking

Ensure full type safety:

```bash
bun type-check
```

## Environment Variables

Create a `.env.local` file based on `.env.example`:

```bash
cp .env.example .env.local
```

`NEXT_PUBLIC_MAP_STYLE_URL` is optional. Leave it unset to use OpenFreeMap's dark style; set it only when pointing the desk map at a different MapLibre style.

`NEXT_PUBLIC_SATELLITE_TILE_URL` is optional. Leave it unset to use Esri World Imagery for the map's satellite overlay; it accepts any MapLibre raster tile template.

## Weather Data Sources

- The desk map uses [MapLibre GL JS](https://maplibre.org/) with [OpenFreeMap](https://openfreemap.org/)'s dark basemap (`https://tiles.openfreemap.org/styles/dark`). No API key is required, and the compact attribution control credits OpenFreeMap and OpenStreetMap. Set `NEXT_PUBLIC_MAP_STYLE_URL` to override the style. The MapLibre worker is synced into `public/maplibre-gl-worker.mjs` by the `predev` and `prebuild` scripts; do not edit that generated file.
- The optional satellite overlay uses [Esri World Imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer). It is keyless and off by default; enable it with the map's Satellite toggle. Set `NEXT_PUBLIC_SATELLITE_TILE_URL` to override the tile template.
- NWS conditions, forecasts, alerts, and station observations use the [weather.gov API](https://www.weather.gov/documentation/services-web-api).
- Radar imagery uses NOAA/NCEP's [MRMS Base Reflectivity WMS layer](https://opengeo.ncep.noaa.gov/geoserver/conus/conus_bref_qcd/ows?service=WMS&request=GetCapabilities), layer `conus_bref_qcd`. The API response includes a WMS tile URL template and NOAA/NCEP attribution.
- Open-Meteo's forecast API accepts optional `lat`/`lon` coordinates and falls back to Cary, NC when they are omitted. Requests use `timezone=auto`; hourly records carry `isDaytime` from the provider's `is_day` flag, and each model response exposes `utcOffsetSeconds` so the UI can start its 24-hour list at the current local hour. The named GFS, HRRR, and ECMWF products use the provider IDs `ncep_gfs_seamless`, `ncep_hrrr_conus`, and `ecmwf_ifs025`, respectively. The generic endpoint does not expose a model initialization time; per-record `runTime` is therefore `null`, the Compare legend renders `Run: unavailable`, and `retrievedAt` and the valid timestamp are populated. No run time is ever fabricated.
- Review [Open-Meteo API documentation](https://open-meteo.com/en/docs/gfs-api) and [terms](https://open-meteo.com/en/terms) before deployment. The public API currently describes free access for non-commercial use; commercial use requires the applicable paid API access.

## Data Freshness

Panels derive their `LIVE`/`STALE` indicator from `retrievedAt` (transport time) using a 15-minute threshold defined by `FRESHNESS_THRESHOLD_MS` in `src/lib/freshness.ts`. Missing or invalid timestamps are treated as stale, and future timestamps are clamped to zero age so small clock skew does not produce a false stale state.

## Unit Preference

The Compare and Track Record screens share a persisted metric/imperial preference stored under `barotropic.unit-system` in `localStorage`. It defaults to imperial (°F, mph) and toggles to metric (°C, m/s), and the choice is shared across screens and tabs. Storage and verification math always use canonical units (Celsius, meters per second, millimeters); imperial formatting is display-only.

## Share Card

The forecast editor can generate a share URL (/share?d=...) that encodes the forecast payload (location, valid time, values, reasoning, issued metadata) directly in the URL. The share page is server-rendered and reconstructs the forecast from URL data only (no backend/database/IndexedDB read). It includes a meteorological/plain-language toggle, an "Unofficial" label, and visible NWS/NHC source links. For correct social/OG unfurl images on deployed environments, set NEXT_PUBLIC_SITE_URL to the public site origin so metadata image URLs are absolute.
## Verification Rules

Observed high/low, per-variable and per-accumulation quality-control eligibility, legacy target fallback, missing-data handling, DST behavior, and the verification lag are defined in [docs/verification-rules.md](./docs/verification-rules.md), which is the canonical reference for the Track Record screen.

## Deployment

This project is optimized for deployment on [Vercel](https://vercel.com/):

1. Push your code to GitHub
2. Import your repository in Vercel
3. Vercel automatically detects Bun and configures the build
4. Environment variables are automatically configured
5. Deploy with a single click

Alternatively, you can deploy anywhere that supports Bun or Node.js.

## Architecture Decisions

### Evidence-Based Forecasting

Barotropic is built on the principle that weather forecasting is a process of:
1. Examining evidence (observations, data)
2. Recognizing atmospheric patterns
3. Forming hypotheses
4. Communicating forecasts

Not simply consuming generated forecasts.

### Domain-Driven Design

The codebase uses domain-driven design principles with:
- Clear domain types in `src/types/domain.ts`
- Domain utilities in `src/lib/forecast-utils.ts`
- Structured workflows in page components

### React 19 & TypeScript 5.6+

- Full type safety across the application
- Latest React features and optimizations
- Strict mode enabled by default

### Next.js App Router

The App Router provides:
- Improved performance with Server Components
- Simplified routing with file-based structure
- Built-in API routes for backend functionality
- Better error handling with error boundaries

### Bun

Bun is a modern, all-in-one JavaScript runtime offering:
- **Speed**: 3-4x faster package installation than npm/pnpm
- **Simplicity**: Built-in package manager, test runner, and bundler
- **Compatibility**: Drop-in replacement for Node.js with better performance
- **Ecosystem**: Full npm package compatibility with native TypeScript support

### Oxlint & Oxcformatter

Rust-based tools provide:
- **Performance**: 10-100x faster than ESLint/Prettier
- **Zero-config**: Works out of the box with sensible defaults
- **Modern**: Built for performance and developer experience
- **Next.js optimized**: Built-in rules for Next.js best practices

### Tailwind CSS

Tailwind provides:
- Rapid UI development
- Consistent design system
- Weather-themed color palette
- Responsive design out of the box

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for guidelines.

## License

MIT License - see [LICENSE](./LICENSE) for details.
