# FM27 Space Companion

A mobile-first companion website for managing a Football Manager 2027 Touch save.

## Current status

My Squad supports local screenshot recognition, editable review and dated Supabase imports. See the [setup and accuracy notes](docs/database/player-import.md) before saving players.

Open **Squad Viewer & Transfer Targets** from My Squad to paste Apple OCR text. Put `===NEXT===` on its own line between each left and right screenshot. Review the highlighted cells and enter star ratings before saving. This viewer saves to the signed-in account’s browser storage. Export a JSON backup to move the lists to another browser. Importing a backup adds players and skips records already present.

### Ability estimates

Use **Paste player profile** to paste iPad Shortcut text from the whole FM27 Touch profile. Review the extracted details and confirm the suggested player or save a new one in either list. **Paste attributes** on a saved player also accepts the full profile and still supports Attributes-only text. Full-profile imports retain contract details, foot ratings, role information and the season total. The original OCR text is discarded. The viewer estimates multi-position RCA from [FM Scout’s published positional weights](https://www.fmscout.com/a-guide-to-current-ability-in-football-manager.html?pg=1). It converts visible ratings to their 1–100 midpoints, uses the maximum published weight per attribute across the listed positions, and applies the formula `clamp(round(5.5 × weighted midpoint average − 217.5 + weak-foot cost + versatility), 1, 200)`. The linear constants were fitted to the Estêvão and Reece James benchmarks. Listed positions are a proxy for positional familiarity. Unknown weak foot is Reasonable (+2.5 CA), and hidden goalkeeper Heading uses 10/20.

With incomplete attributes, baseline CA uses the available Ability stars, weekly wage and Training Rating. Estimated PA uses Potential stars, current CA, age, transfer value and reputation. Include any white half-star when selecting the total Potential stars. Set **PA override** in the player profile or review table to use a scouted or manually chosen ceiling. Clearing it restores automatic estimation. If CA rises above a saved manual ceiling, the displayed PA rises to CA while the entered ceiling is retained. JSON backups include the manual ceiling.

## Technology

- **Next.js 16** with the App Router
- **React 19**
- **TypeScript**
- **Vercel** for hosting and continuous deployment

The app uses the existing `src/app` structure. Feature-specific code will live in `src/features`, reusable interface elements in `src/components`, and shared server-side and utility code in their respective folders.

## Planned areas

- **My Squad:** player records, profiles and squad overview.
- **Player Development:** dated attribute snapshots and development history.
- **Player Recruitment:** searchable targets, shortlist and recruitment filters.
- **Player Comparison:** side-by-side player comparisons.
- **Scouting Watchlist:** players tracked across clubs and seasons.
- **Staff Recruitment:** staff records, role suitability and candidate comparisons.
- **Squad Analysis:** positional depth and squad quality.
- **Save Management:** keep multiple saves separated within one application database.

## Project structure

- `docs/` — product requirements, architecture, database and design documentation.
- `public/` — static images, icons and fonts.
- `src/app/` — application routes and page entry points.
- `src/components/` — reusable interface components.
- `src/features/` — feature-specific application logic.
- `src/lib/` — shared libraries, validation, calculations and utilities.
- `src/server/` — server-side services, repositories and jobs.
- `src/types/`, `src/config/`, `src/hooks/` — shared types, configuration and hooks.
- `database/` — schema, migrations and seed data.
- `tests/` — unit, integration and end-to-end tests.

## Development

Node.js 20.9 or later is required.

```bash
npm install
npm run dev
```

Open http://localhost:3000 to view the local development site.

For a production build:

```bash
npm run build
npm run start
```

## Login

Every page needs a login except `/login` itself. Accounts and sign-in (email and
password, or Continue with Google) are handled by [Supabase](https://supabase.com).

- `src/proxy.ts` sits in front of every request and sends signed-out visitors to `/login`.
- `src/lib/authentication/` holds the Supabase connections and the sign-in checks.
- `src/app/login/` is the sign-in page; `src/app/auth/` handles the Google return trip and sign out.

The site needs two settings (see `.env.example`): `NEXT_PUBLIC_SUPABASE_URL` and
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Add them in Vercel under
Settings → Environment Variables. Until they are set, every page shows a short
"Login isn't set up yet" message instead of any content.

## Data principles

- Keep data belonging to different saves clearly separated.
- Preserve dated player snapshots rather than overwriting history.
- Make screenshot imports reviewable and editable before saving.
- Keep player quality and position/role suitability as separate assessments.
- Prefer small, well-tested changes and avoid unrelated refactoring.
