# FM27 Space Companion

A mobile-first companion website for managing a Football Manager 2027 Touch save.

## Current status

The Player Workspace has a Squad Viewer, Transfer Targets, Player Database and a dedicated Import page. Player records are saved in the signed-in account’s browser storage.

Open **Import** to paste table text or a full player profile. For scrolled table text, put `===NEXT===` on its own line between the views. Review and edit the parsed rows before saving them to My Squad or Transfer Targets. JSON backup controls are also on the Import page; importing a backup adds players and skips records already present.

### Ability estimates

Paste iPad Shortcut text from a full FM27 Touch player profile to extract attributes, foot ratings, contract details, role information and season totals. The Import page suggests a matching saved player or lets you add a new one. Attribute-only paste remains available from a player’s profile. The app estimates multi-position RCA from [FM Scout’s published positional weights](https://www.fmscout.com/a-guide-to-current-ability-in-football-manager.html?pg=1). It converts visible ratings to their 1–100 midpoints, uses the maximum published weight per attribute across the listed positions, and applies the formula `clamp(round(5.5 × weighted midpoint average − 217.5 + weak-foot cost + versatility), 1, 200)`. The linear constants were fitted to the Estêvão and Reece James benchmarks. Listed positions are a proxy for positional familiarity. Covering more than one positional line contributes toward the two-point versatility cap. Tactical role labels describe usage and do not change the positional editor weights. Unknown weak foot is Reasonable (+2.5 CA), and hidden goalkeeper Heading uses 10/20.

With incomplete attributes, baseline CA uses the available Ability stars, weekly wage and Training Rating. Estimated PA uses gold and white Potential stars, current CA, age, transfer value, personality and reputation. Gold stars set the estimated floor. White stars extend the scouting ceiling. For developing players, the estimate also allows CA-relative growth when the absolute gold tier sits below current CA. The Full Player Profile importer can read stars from an attached full iPad screenshot locally. Check the suggested stars before saving. Enter a known CA or a specific PA on the player profile or in import review. PA also accepts a range such as `150–170`, shown alongside its midpoint estimate. Blank fields restore automatic calculation. The displayed PA and range bounds are floored at CA, and the original entries are retained in version-1 JSON backups. Use **Edit details and attributes** on a saved player, or **Enter player manually** in the full profile importer, to fill in missing information. Full profile text accepts labelled lines such as `CA: 128` and `PA range: 150–170`.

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
- Make pasted player imports reviewable and editable before saving.
- Keep player quality and position/role suitability as separate assessments.
- Prefer small, well-tested changes and avoid unrelated refactoring.
