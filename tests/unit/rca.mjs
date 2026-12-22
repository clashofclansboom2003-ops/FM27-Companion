import test from "node:test";
import assert from "node:assert/strict";
import { recommendedCA, rcaWeights, weakerFoot } from "../../src/features/player-ratings/rca.ts";

function uniform(value) {
  return Object.fromEntries(Object.keys(rcaWeights).map((attribute) => [attribute, String(value)]));
}

test("RCA reproduces the published linear calibration and clamps at the limits", () => {
  for (const [attribute, ca] of [[1, 1], [8, 39], [10, 79], [12, 119], [14, 159], [16, 199], [20, 200]]) {
    for (const position of ["GK", "D (C)", "D (L)", "D (R)", "WB (R)", "WB (L)", "DM", "M (C)", "AM (R)", "AM (L)", "AM (C)", "ST (C)"]) {
      assert.equal(recommendedCA(position, uniform(attribute), String(attribute)).ca, ca);
    }
  }
});

test("position weights and weak foot change the result; free attributes do not", () => {
  const player = { ...uniform(10), Pace: "18", Flair: "20" };
  assert.ok(recommendedCA("AM (R)", player, "10").ca > recommendedCA("D (C)", player, "10").ca);
  assert.equal(recommendedCA("AM (L)", player, "10").ca, recommendedCA("AM (R)", player, "10").ca);
  assert.equal(recommendedCA("ST (C)", { ...player, Flair: "1" }, "10").ca, recommendedCA("ST (C)", player, "10").ca);
  assert.ok(recommendedCA("ST (C)", player, "Strong").ca > recommendedCA("ST (C)", player, "Weak").ca);
  assert.equal(weakerFoot("Very Strong"), 19);
});

test("missing weighted inputs prevent calculation except for documented foot and keeper Heading assumptions", () => {
  const player = uniform(10);
  delete player.Heading;
  assert.equal(recommendedCA("ST (C)", player, ""), null);
  assert.deepEqual(recommendedCA("GK", player, ""), {
    ca: 79, assumptions: ["Hidden goalkeeper Heading assumed 10/20.", "Weak foot assumed 10/20."],
  });
  assert.equal(recommendedCA("GK", { ...player, Reflexes: "12–16" }, ""), null);
});
