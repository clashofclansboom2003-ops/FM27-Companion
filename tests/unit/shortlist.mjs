import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import { parseSquad, shortlistIssue } from "../../src/features/squad-viewer/parser.ts";
import { decodePlayers } from "../../src/features/squad-viewer/player-storage.ts";

const raw = readFileSync(new URL("../fixtures/shortlist-apple-vision.txt", import.meta.url), "utf8");

test("reads all 12 Apple shortlist rows in screenshot order", () => {
  const { rows, unmatched } = parseSquad(raw);
  assert.equal(unmatched, 0);
  assert.deepEqual(rows.map(({ values, shortlist }) => [
    values.name, values.position, values.age, shortlist.bestRole, shortlist.height, shortlist.transferValue, values.wage,
  ]), [
    ["Mathys Tel", "AM (L)", "21", "W", "6'0\"", "£70M", "£90K p/w"],
    ["Mika Godts", "AM (L)", "21", "IW", "5'9\"", "£57M", "£120K p/w"],
    ["Enzo dos Santos", "M (C)", "17", "AM", "6'1\"", "£11M", "£10K p/w"],
    ["Brian Madjo", "ST (C)", "17", "TF", "6'4\"", "£53M", "£5K p/w"],
    ["Jakov Dedić", "ST (C)", "17", "CHF", "5'10\"", "", "£6.25K p/w"],
    ["Vitão", "D (C)", "18", "BCB", "6'4\"", "£10M", "£2.8K p/w"],
    ["João Pedro", "GK", "18", "GK", "6'7\"", "£8.8M", "£1.4K p/w"],
    ["Kerim Alajbegović", "AM (L)", "19", "IF", "6'1\"", "£81M", "£89K p/w"],
    ["Jon Martín", "D (C)", "20", "BCB", "6'2\"", "£43M", "£46.5K p/w"],
    ["Conrad Harder", "ST (C)", "21", "TF", "6'1\"", "£61M", "£58K p/w"],
    ["Babis Kostoulas", "ST (C)", "19", "CHF", "5'11\"", "£63M", "£40K p/w"],
    ["Kennet Eichhorn", "DM", "17", "DLP", "6'2\"", "£34M", "£49.5K p/w"],
  ]);
  assert.ok(rows.every(({ values }) => !values.nation && !values.ability && !values.potential));
  assert.equal(shortlistIssue("transferValue", rows[4].shortlist.transferValue), "Missing value");
  const saved = decodePlayers(JSON.stringify({ version: 1, players: [{
    id: "tel", list: "targets", values: rows[0].values, details: rows[0].shortlist,
  }] }));
  assert.deepEqual(saved[0].details, rows[0].shortlist);
});

test("reads two independent shortlist screenshots and keeps missing wages within their row", () => {
  const withoutWage = raw.replace("£90K p/w", "");
  const { rows } = parseSquad(withoutWage + "\n" + raw);
  assert.equal(rows.length, 24);
  assert.equal(rows[0].values.wage, "");
  assert.equal(rows[1].values.wage, "£120K p/w");
  assert.equal(rows[12].values.wage, "£90K p/w");
});
