# Importing players in My Squad

## One-time setup

Use the Supabase project that already handles sign-in. In **SQL Editor → New query**, paste the entire contents of [001_player_import.sql](../../database/migrations/001_player_import.sql) and choose **Run** once. This creates three tables and a save function together. If Supabase reports an existing object, stop and compare its schema before proceeding. No service key is needed in the browser.

The repository had authentication but no player or career schema. The new tables are `fm_careers`, `fm_players` and `fm_snapshots`. This script does not migrate unrelated tables that may exist outside the repository. Each account can only read its own careers, players and history. The app can add a career. Only the import function writes players and snapshots, with a career ownership check and version checks in a single transaction.

## Import

1. Sign in, open **My Squad**, then select or create a career.
2. Choose **Individual Player** for full profiles, **Player List** for one or more separate tables with names, or **Linked Screenshots** for one horizontally scrolling table. Use original English screenshots and include headings. Keep the same vertical position and sorting across linked images, with several shared columns.
3. Add images, arrange them left to right and choose **Read screenshots**. Tap any preview to compare the original. Linked imports require confirming each additional section. Check the first and last names and all intervening rows. Skip uncertain matches.
4. Check accented names, truncated text, stars and all amber cells. Correct red values or clear optional fields. Uncheck unwanted rows. If a list uses an initial, select the existing full name and choose **Keep** to preserve it. Distinguish namesakes in their display names.
5. Enter the in-game date. Confirm the changes and save. Unchanged imports on the same date add no snapshot. Changed fields or later dates add a snapshot. Import in date order. A stale review is rejected, so reload careers and review the latest values before retrying.

## Recognition and checks

Run `npm run dev` or `npm run build` so the pre-script copies the local worker, WebAssembly and English data to `public/ocr`. The browser loads them from the same site. One worker handles a batch sequentially. Temporary images use browser object URLs. Only confirmed text fields, IDs, versions and the date go to Supabase.

The reference JPEGs were tested in Chromium. The following results measure these three images only, after automated parsing and before manual edits. The comparison ignores whitespace, counts nonblank expected cells, counts overlap once, uses gold stars only and compares clipped morale with its visible prefix. The review screen flags those prefixes. Each error was a misread, with zero blank expected reads in the scored fields.

| View | Rows found | Correct fields | Errors |
| --- | ---: | ---: | --- |
| Profile | 1/1 | 66/67 | Missing apostrophe in height |
| List | 15/15 | 154/158 | Three accented names and S1 |
| Linked | 15/15 | 214/218 | Same four errors as the list |

All 36 profile attributes, the keeper rating, the season totals and all 30 table star readings matched. All 15 suggested pairs matched the source order. This is a small development sample. Check every result. Different layouts, full goalkeeper profiles and performance on a physical iPad remain unverified. Unknown headings, role charts, white potential extensions, individual competition breakdowns, hidden trait names and cut-off text are outside the score.

Use Node 22.18+ for `node --test tests/unit/import.mjs`. To rescore, capture the three JSON row arrays returned by the engine's completion callback in image order, then run `node tests/integration/accuracy.mjs profile.json left.json right.json`. The photos are excluded from the repository. For database checks run the isolated PGlite harness in a temporary folder with @electric-sql/pglite installed and the repo as the working directory. Never run the test SQL in a live project.
