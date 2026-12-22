import test from "node:test";
import assert from "node:assert/strict";
import { empty } from "../../src/features/squad-viewer/parser.ts";
import { playerRatings, paOverrideIssue } from "../../src/features/squad-viewer/ratings.ts";

test("potential tiers reflect current ability, age, transfer value and reputation", () => {
  const values = { ...empty(), age: "19", ability: "3.5" };
  for (const [stars, low, high] of [["3", 122, 138], ["3.5", 135, 150], ["4", 148, 164], ["4.5", 162, 176], ["5", 176, 190]]) {
    const plain = playerRatings({ ...values, potential: stars });
    const scouted = playerRatings({ ...values, potential: stars }, undefined,
      { details: { transferValue: "£99M", reputation: "Continental" } });
    assert.ok(scouted.pa >= low && scouted.pa <= high, stars);
    assert.ok(scouted.pa > plain.pa, stars);
    assert.equal(scouted.ca, plain.ca);
  }
});

test("only elite young prospects can exceed the normal five-star tier", () => {
  const values = { ...empty(), ability: "5", potential: "5", wage: "£1M p/w" };
  const options = { details: { transferValue: "£200M", reputation: "Worldwide" } };
  const young = playerRatings({ ...values, age: "20" }, undefined, options);
  const adult = playerRatings({ ...values, age: "21" }, undefined, options);
  const peaked = playerRatings({ ...values, age: "25" }, undefined, options);
  assert.ok(young.ca >= 160 && young.pa >= 191 && young.pa <= 195);
  assert.ok(adult.pa <= 190);
  assert.equal(peaked.pa, peaked.ca);
  assert.equal(peaked.gap, 0);
});

test("a manual ceiling survives scoring and floors effective PA at CA", () => {
  const values = { ...empty(), age: "30", ability: "4", potential: "4" };
  assert.equal(playerRatings(values, undefined, { paOverride: 182 }).pa, 182);
  assert.equal(playerRatings(values, undefined, { paOverride: 182 }).paSource, "manual");
  const raised = playerRatings(values, undefined, { paOverride: 1 });
  assert.equal(raised.pa, raised.ca);
  assert.equal(raised.gap, 0);
  assert.equal(playerRatings(empty(), undefined, { paOverride: 175 }).pa, 175);
  assert.ok(paOverrideIssue("201", null));
  assert.ok(paOverrideIssue("150", 170));
  assert.equal(paOverrideIssue("", 170), "");
  assert.equal(paOverrideIssue("170", 170), "");
});

test("only CA-weighted attributes are required and profile context fills missing squad fields", async () => {
  const { rcaWeights, recommendedCA } = await import("../../src/features/player-ratings/rca.ts");
  const attributes = Object.fromEntries(Object.entries(rcaWeights)
    .filter(([, weights]) => weights[0] > 0).map(([name]) => [name, "13"]));
  delete attributes.Heading;
  const profile = { attributes, weakFoot: "", preferredFoot: "" };
  const details = { positions: "GK", age: "21", transferValue: "£40M", leftFoot: "Strong", rightFoot: "Weak" };
  const scores = playerRatings({ ...empty(), potential: "3.5" }, profile, { details, potentialWhite: 1 });
  assert.equal(scores.calculated, true);
  assert.equal(scores.ca, recommendedCA("GK", attributes, "Weak").ca);
  assert.ok(scores.pa > scores.ca);
});

test("transfer value ranges retain market context rather than falling back to unknown value", () => {
  const values = { ...empty(), age: "19", ability: "3.5", potential: "4.5" };
  const range = playerRatings(values, undefined, { details: { transferValue: "£20M – £100M" } });
  const midpoint = playerRatings(values, undefined, { details: { transferValue: "£60M" } });
  assert.equal(range.pa, midpoint.pa);
});

test("scouting ranges respect the CA floor without creating growth above the weighted estimate", () => {
  const values = { ...empty(), age: "21", ability: "5", potential: "3.5", wage: "£40K p/w" };
  const result = playerRatings(values, undefined, { potentialWhite: 1 });
  assert.equal(result.paFloor, result.ca);
  assert.equal(result.pa, result.ca);
  assert.ok(result.paCeiling >= result.pa);
});

test("full-profile text preserves a value range separately from wages", async () => {
  const { parseFullProfile } = await import("../../src/features/squad-viewer/full-profile.ts");
  const { details } = parseFullProfile("Example Player\nGK 21 y/o\n£20M – £100M £60K p/w");
  assert.equal(details.transferValue, "£20M–£100M");
  assert.equal(details.wage, "£60K p/w");
});
