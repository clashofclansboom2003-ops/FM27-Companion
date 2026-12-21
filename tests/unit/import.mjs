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

import {
  quality,
  roles,
  weights,
} from "../../src/features/player-ratings/quality.ts";
import {
  automatic,
  positionText,
} from "../../src/features/player-import/model.ts";
test("role coverage, specialist skills and multiple positions", () => {
  const f = {
    Position: "D (C), ST (C)",
    ...Object.fromEntries(
      Object.values(weights)
        .flat(2)
        .map((k) => [k, "10"]),
    ),
  };
  assert.deepEqual(roles(f.Position), ["CB", "ST"]);
  assert.equal(quality({ ...f, Finishing: "20" }).role, "ST");
  assert.equal(quality({ ...f, Marking: "20" }).role, "CB");
  assert.equal(
    quality({ ...f, Potential: "5", Age: "17" }).score,
    quality(f).score,
  );
  assert.equal(quality({ Position: "GK", Pace: "20" }).score, null);
  assert.equal(quality({ ...f, Position: "GK", Reflexes: "20" }).role, "GK");
  assert.equal(quality({ ...f, Position: "unknown" }).score, null);
});
test("matches require reliable identity and compatible evidence", () => {
  const player = { id: "1", fields: { Player: "R. James", Age: "27" } };
  assert.equal(automatic(recordOf({ Player: "R.James" }), [player]), "1");
  assert.equal(
    automatic(recordOf({ Player: "R. James", Age: "19" }), [player]),
    "",
  );
  assert.equal(
    automatic({ ...recordOf({ Player: "R. James" }), flags: ["Player"] }, [
      player,
    ]),
    "",
  );
  assert.equal(positionText("am ( r )"), "AM (R)");
  assert(!valid("Picked", "ZZ"));
});
test("shared flanks, compact positions and weighted thresholds", () => {
  assert.deepEqual(roles("D/WB (R)"), ["FB", "WB"]);
  assert.deepEqual(roles("AM (RC)"), ["W", "AM"]);
  assert.deepEqual(roles("DL"), ["FB"]);
  const fields = {
    Position: "GK",
    ...Object.fromEntries(weights.GK.flat().map((k) => [k, "20"])),
  };
  assert.equal(quality(fields).score, 100);
  assert.equal(quality({ ...fields, Handling: "", Reflexes: "" }).score, null);
  assert.equal(
    quality({ ...fields, Handling: "", Communication: "" }).score,
    100,
  );
  assert.equal(
    quality({ ...fields, Handling: "", Communication: "" }).coverage,
    79,
  );
});
test("uncertain identity never silently overwrites a name", () => {
  const saved = [{ id: "1", fields: { Player: "João Pedro" } }];
  for (const Player of ["Joao Pedro", "João Pédro", "Jodo Pedro", "João Pedr0"])
    assert.equal(automatic(recordOf({ Player }), saved), "");
});
test("linked formatting differences and invalid evidence", () => {
  const records = ["R.James", "J.Pedro"].map((Player) => recordOf({ Player }));
  assert.deepEqual(
    align(records, [
      recordOf({ Player: "R. James" }),
      recordOf({ Player: "J. Pedro" }),
    ]),
    [0, 1],
  );
  const invalid = structuredClone(right);
  invalid[0].values.Age = "99";
  const left = structuredClone(rows);
  left[0].values.Age = "99";
  assert(align(left, invalid).every((i) => i === -1));
});
