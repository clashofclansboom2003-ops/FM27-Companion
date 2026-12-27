# FM27 Companion: Agent Instructions

## Project Context
- Before changing features or architecture, read `README.md` for requirements and development principles.
- Respect the existing architecture and framework conventions.
- Preserve authentication, data isolation and historical player snapshots.
- Never overwrite existing user data without explicit approval.

## Repository Map
- `src/app/`: Routes and pages (Next.js App Router).
- `src/features/`: Feature logic, one folder per feature.
- `src/lib/`: Shared code for authentication, calculations, database, image processing, utilities and validation.
- `src/server/`: Server-side jobs, repositories and services.
- `database/`: Migrations, schema and seed data. Changes here need approval first.
- `docs/`: Requirements, architecture, database, design and development notes. FM27 game facts are in `docs/fm27-touch-reference.md`.
- `tests/`: Unit tests, integration tests and fixtures.
- `public/`: Static images, icons and fonts.
- `output/`: Generated PDF guides. Don't edit by hand.
- `.agents/skills/`: Skills Codex can load.
- `.codex/`: Codex configuration. Don't edit unless asked.

## Working With the User

- Prefer compact, professional layouts with restrained corners, small controls and fine dividers. Avoid oversized headings, excessive padding and unnecessary boxes.
- The user is a beginner developer working exclusively from an iPad.
- Communicate in clear, concise, non-technical English.
- Explain unavoidable technical terminology briefly.
- Ask questions only when answers materially affect implementation.
- Group essential questions into one round.
- Inspect the repository before asking questions that its contents can answer.
- Make reasonable decisions independently for low-risk details.
- Request approval before destructive, irreversible or significant architectural changes.

## Keep every session current

- Before starting each task, check the working tree, fetch origin/main and compare it with HEAD. Start from the latest main when safe, using a fast-forward for a clean, behind checkout. Preserve local changes and divergent commits. Report any sync blocker and never claim a stale checkout is current.
- Re-read the current AGENTS.md and docs/development-notes/latest.md after syncing. Check the actual code and Git history against the handoff.
- For each task that changes the project, update docs/development-notes/latest.md with a concise handoff covering changes, verification and outstanding work. Keep secrets and personal data out. Before pushing, fetch again and reconcile any intervening changes safely. Verify the remote commit after pushing and report deployment status separately.

## Development Workflow
- Preserve working functionality and established design conventions.
- Avoid unrelated refactoring, unnecessary dependencies and duplicated code.
- Complete the requested task rather than stopping at a proposed solution.
- Before committing, review your own diff for bugs, leftover debug code and unrelated changes.

## Skill Selection
Load skills from `.agents/skills/` only when the task needs them, and scale their depth to the task's complexity.

- frontend-design: Interface design and visual improvements.
- playwright: Browser testing and interaction verification. If Chrome can't launch in the cloud environment, try to install Playwright's Chromium once; if that fails, skip browser testing and report it as not run.
- systematic-debugging: Investigating bugs and their root causes.
- test-driven-development: Behavioural changes requiring regression tests, only when the project already has a test framework.
- verification-before-completion: Verifying implementation results.
- writing-plans: Complex or multi-stage features.
- requesting-code-review: Significant or high-risk changes.

## Usage Efficiency
- Simple changes: inspect, implement and perform proportionate verification.
- Moderate changes: use a brief implementation plan and targeted testing.
- Complex changes: use structured planning, relevant skills and appropriate verification.
- Avoid unnecessary subagents, worktrees, full-repository audits and repeated reviews.
- Do not sacrifice correctness, security or essential verification to save usage.

## Verification Commands
- Install dependencies with `npm install` only when `package.json` changes.
- Run `npm run build` before finishing any code change. It also checks TypeScript types.
- Use `npm run dev` only for manual checks in the browser.

## Definition of Done
A task is complete only when:
- The requested change is implemented.
- `npm run build` passes, or the failure is reported.
- Relevant tests were run, or it is stated that they were not.
- No user data, authentication or database behaviour was changed without approval.
- The commit uses the verified git identity.

## Learning Loop
- If the same mistake happens twice, stop and state the root cause.
- Propose one concise rule to prevent it in `AGENTS.md`.
- Add the rule only after the user approves.

## Testing and Quality
- Tests live in `tests/` (unit, integration and fixtures). There are no end-to-end tests yet.
- The test setup is incomplete: `package.json` has no test script, and some test dependencies are missing. Do not run or edit tests unless the user asks.
- Unit tests use Node's built-in runner: `node --test tests/unit/*.mjs`. Use this only when asked, and report any failure honestly.
- Integration tests need extra files and setup that are not documented. Do not run them without approval.
- Do not install testing packages or frameworks without explicit approval.
- Never claim tests passed unless actually run. Report verification limits honestly.

## GitHub and Deployment
- In each checkout, set repo-local `user.name` and `user.email` to `clashofclansboom2003-ops` and `341032004+clashofclansboom2003-ops@users.noreply.github.com`. Verify author and committer before committing and before pushing. Stop on a mismatch.
- Commit and push directly to main unless instructed otherwise.
- Pushing to main may trigger a live Vercel deployment. Get approval before pushing destructive or high-risk changes.
- Do not create unnecessary branches or pull requests.
- Never expose secrets, credentials or private environment variables.

## Completion Report
Keep the final response concise and include:
- What was completed.
- Relevant verification results.
- After visible changes, what to tap on the iPad to check them.
- Skills used, if any.
- Remaining issues or limitations.
- Commit ID, when applicable.

Avoid lengthy technical explanations unless requested.

## Google Stitch Design Trigger
- Whenever the user mentions "Google Stitch" OR asks for any UI design, redesign, layout, styling, or visual change, immediately load and follow the `$stitch` skill before writing any frontend code.

## Football Manager 27 Touch (Apple Arcade) Domain Rules
For detailed FM27 Touch reference (limits, set-piece mechanics, tactical systems, match and recruitment features), read `docs/fm27-touch-reference.md`.

- **Target platform:** FM27 Touch (Apple Arcade: iPhone, iPad, Mac, Apple TV, Apple Vision).
- **Never assume** the PC, console or mobile versions, or external tools.
- **Respect Touch limits:** 5 playable nations, 45,000 players, 30 seasons; no editors, mods, or CSV/HTML exports.
- **Set pieces:** There is no Set Piece Coach; the Assistant Manager fills that role. Never tell the user to download or load external `.fmf` routine files.
- Players are assigned to 4 role categories (Aerial Threats, Box Threats, Creators, Recovery Defenders), not positions like RCB or ST. Frame set-piece advice around Touch's Set Piece Preferences, the role categories and Set Pieces match-preparation sessions, never `.fmf` files or PC routine editors.
- Never reference features missing from Touch, such as daily training schedules, set-piece coaches, press conferences, manual scouting regions, or CSV exports.
- Frame tactics using In-Possession and Out-of-Possession roles, never Attack, Support or Defend duties.
- Always account for the 45,000-player and 5-nation limits in scouting and transfer logic.
- Frame fixture preparation around the 3 Match Preparation sessions (In Possession, Out of Possession, Set Pieces).
- Frame recruitment around Touch's recruitment tools, such as Recruitment Focuses, "Find Similar Players…", Squad Planner and live negotiation feedback.
