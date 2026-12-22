import test from "node:test";
import assert from "node:assert/strict";
import { recommendedCA, rcaWeights, weakerFoot } from "../../src/features/player-ratings/rca.ts";

function uniform(value) {
  return Object.fromEntries(Object.keys(rcaWeights).map((attribute) => [attribute, String(value)]));
}

test("RCA uses midpoint scaling and clamps at the limits", () => {
  for (const [attribute, ca] of [[1, 0], [10, 46], [20, 200]]) {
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
    ca: 46, assumptions: ["Hidden goalkeeper Heading assumed 10/20.", "Unknown weak foot treated as Reasonable (+2.5 CA)."],
  });
  assert.equal(recommendedCA("GK", { ...player, Reflexes: "12–16" }, ""), null);
});

test("RCA takes the per-attribute maximum across listed positions and caps versatility", () => {
  const attributes = { ...uniform(13), Crossing: "20", Vision: "19", Marking: "20", Pace: "8" };
  const combined = recommendedCA("AM (RC)", attributes, ["Very Strong", "Weak"]);
  assert.deepEqual(combined, recommendedCA(["AM (R)", "AM (C)", "AM (C)"], attributes, "Weak"));
  assert.notEqual(combined.ca, Math.max(recommendedCA("AM (R)", attributes, "Weak").ca,
    recommendedCA("AM (C)", attributes, "Weak").ca));
  const base = recommendedCA("AM (R)", uniform(13), "Weak").ca;
  assert.equal(recommendedCA(["AM (R)", "AM (L)", "AM (C)", "ST (C)"], uniform(13), "Weak").ca, base + 2);
  assert.equal(recommendedCA("AM (R)", { ...attributes, Determination: "20", Flair: "20", "Natural Fitness": "20" }, "Weak").ca,
    recommendedCA("AM (R)", attributes, "Weak").ca);
});

test("weak-foot labels add the requested fixed CA costs", () => {
  const labels = ["Very Weak", "Weak", "Reasonable", "Fairly Strong", "Strong", "Very Strong"];
  const costs = [0, 1, 2.5, 4, 5, 6];
  const attributes = uniform(12);
  const midpoint = 12 * 5 - 2.5;
  labels.forEach((label, index) => {
    assert.equal(recommendedCA("ST (C)", attributes, label).ca, Math.round(midpoint * 5.5 - 217.5 + costs[index]));
  });
});
