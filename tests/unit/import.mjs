import test from "node:test";
import assert from "node:assert/strict";
import {
  align,
  merge,
  valid,
  candidates,
  recordOf,
} from "../../src/features/player-import/model.ts";
const rows = [
  "M. Penders",
  "R. James",
  "M. Lacroix",
  "L. Colwill",
  "P. Chavarría",
  "R. Lavia",
  "M. Caicedo",
  "Estêvão",
  "C. Palmer",
  "M. Rogers",
  "W. Fofana",
  "M. Palestra",
  "João Pedro",
  "K. Potulski",
  "J. Henderson",
].map((Player, i) =>
  recordOf({
    Player,
    Age: "21 27 26 23 28 22 25 19 24 24 25 21 25 19 36".split(" ")[i],
    Starts: "2 16 1 18 4 18 15 16 18 11 12 0 17 2 1".split(" ")[i],
    "Training Rating":
      "7.59 8.80 7.80 9.19 7.90 9.00 9.39 9.10 8.50 8.89 8.89 8.50 7.19 7.80 7.40".split(
        " ",
      )[i],
    xG: "0",
  }),
);
const right = rows.map(({ values: { Player, ...rest } }) => recordOf(rest));
test("15 manually transcribed overlaps align without names", () =>
  assert.deepEqual(
    align(rows, right),
    rows.map((_, i) => i),
  ));
test("reordering, missing rows, repeated signatures and conflicts require review", () => {
  for (const other of [
    right.slice(1),
    right.toReversed(),
    [right[1], ...right.slice(1)],
  ])
    assert(align(rows, other).every((i) => i === -1));
  assert.equal(
    align(rows, [
      recordOf({ ...right[0].values, Starts: "7" }),
      ...right.slice(1),
    ])[0],
    -1,
  );
  const m = merge(rows[0], recordOf({ Age: "23", Starts: "", Ability: "2.5" }));
  assert.equal(m.values.Age, "21");
  assert.equal(m.values.Starts, "2");
  assert.deepEqual(m.conflicts.Age, ["21", "23"]);
});
test("zero is a statistic, never an attribute or unknown", () => {
  assert(valid("Starts", "0"));
  assert(!valid("Strength", "0"));
  assert(!valid("Passing", "21"));
  assert(!valid("Ability", "4.2"));
  assert(!valid("Age", "O"));
  assert(!valid("Player", ""));
  assert(valid("Strength", "20"));
});
test("initial and full name suggest same player", () =>
  assert.equal(candidates("Reece James", [rows[1].values]).length, 1));
test("incomplete visible text and ambiguous numeric formats need correction", () => {
  assert(!valid("Morale", "Extremely G"));
  assert(!valid("Height", '511"'));
  assert(!valid("Picked", "St"));
  assert(valid("Picked", "ST(C)"));
  assert(valid("Picked", "S1"));
  assert(!valid("Apps", "?"));
  assert(valid("Apps", "16 (2)"));
  assert(!valid("Born", "31/2/2000"));
  assert(valid("Born", "29/2/2000"));
});
