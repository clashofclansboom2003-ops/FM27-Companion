# FM27 Space Companion

A searchable Football Manager player database for iPad and desktop.

## Player search

The home page searches the 174,032 records from the June 2027 European career by default. Select Legacy FM23 for the other 434,412 records or Both databases to search across saves. Each result opens a profile from one snapshot. Ratings are save-specific and CA/PA are unverified. Names and IDs can overlap across sources.

Run `python3 scripts/catalog.py` from the repository root to regenerate the committed compressed search and profile files from `research/player-exports`. Keep the export row order stable for profile links. The server loads the selected search index and reads profiles in blocks of 1,000. Search returns 30 results per page.

## My imports

The Player Workspace has a Squad Viewer, Transfer Targets, Player Database and a dedicated Import page. Player records are saved in the signed-in account’s browser storage.

Open **Import** to paste table text or a full player profile. For scrolled table text, put `===NEXT===` on its own line between the views. Review and edit the parsed rows before saving them to My Squad or Transfer Targets. JSON backup controls are also on the Import page; importing a backup adds players and skips records already present.

### Current and potential ability

The site calculates CA and PA on a 1–100 scale for each listed position. It converts FM attributes using `value × 5`. A position needs at least 70 of its 100 attribute-weight points. Partial coverage gives an estimate. PA uses age, the overall Ability stars and the gold and white Potential stars.

Paste iPad Shortcut text from a full FM27 Touch profile to import attributes and player details. An attached iPad screenshot reads only the overall stars. Review the stars and calculated ratings before saving. Open a profile in **Player Database** to enter the in-game date, share of available minutes played over the last 12 months including loans, youth training and facilities. Saving with a date records CA by position for the Stalled check. Version-1 JSON backups preserve those inputs and snapshots along with legacy manual CA and PA values.

## Technology

- **Next.js 16** with the App Router
- **React 19**
- **TypeScript**
- **Vercel** for hosting and continuous deployment

The app uses the existing `src/app` structure. Feature-specific code will live in `src/features`, reusable interface elements in `src/components`, and shared server-side and utility code in their respective folders.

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
- `tests/` — unit and integration tests. End-to-end tests are planned.

## Development

Node.js 20.9 or later is required to run the app. The tests need a newer version (see Testing below).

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

## Testing

Unit tests use Node’s built-in test runner and import TypeScript files directly. They need **Node.js 22.18 or later**. Run them from the repository root:

```bash
node --test tests/unit/*.mjs
```

No extra packages or flags are needed. You may see module type warnings in the output; they don’t stop the tests from passing.

Integration tests are not yet documented. They need a database test package that isn’t listed in `package.json`, plus input files for the accuracy test. Don’t run them until that setup is documented.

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
