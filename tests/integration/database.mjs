import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
const db = new PGlite();
await db.exec(`create schema auth; create role authenticated; create role anon;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$select current_setting('app.uid')::uuid$$;
grant usage on schema auth to authenticated;
insert into auth.users values('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');`);
await db.exec(
  readFileSync("database/migrations/001_player_import.sql", "utf8"),
);
await db.exec(readFileSync("tests/integration/import.sql", "utf8"));
console.log("Database tests passed");
await db.close();
