# FM27 Space Companion

A mobile-first companion website for managing a Football Manager 2027 Touch save.

## Project status

This repository currently contains the initial project structure. Application code and framework configuration have not been added yet.

## Planned areas

- **My Squad:** player records, profiles and squad overview.
- **Player Development:** dated attribute snapshots and development history.
- **Player Recruitment:** searchable targets, shortlist and recruitment filters.
- **Player Comparison:** side-by-side player comparisons.
- **Scouting Watchlist:** players tracked across clubs and seasons.
- **Staff Recruitment:** staff records, role suitability and candidate comparisons.
- **Squad Analysis:** positional depth and squad quality.
- **Save Management:** keep multiple saves separated within one application database.

## Structure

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

## Technical decisions

The folder layout is a starting structure, not a commitment to a particular framework or database. The application stack will be selected before adding framework-specific configuration or implementation.

## Development principles

- Keep data belonging to different saves clearly separated.
- Preserve dated player snapshots rather than overwriting history.
- Make screenshot imports reviewable and editable before saving.
- Keep player quality and position/role suitability as separate assessments.
- Prefer small, well-tested changes and avoid unrelated refactoring.
