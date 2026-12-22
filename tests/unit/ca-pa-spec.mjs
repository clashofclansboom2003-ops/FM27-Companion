import assert from "node:assert/strict";
import { test } from "node:test";

const common = ["Pace", "Acceleration", "Jumping Reach", "Stamina", "Anticipation", "Strength", "Balance", "Concentration", "Work Rate", "Dribbling", "Finishing"];
const cb = ["Marking", "Tackling", "Positioning", "Heading"];
const keeper = ["Agility", "Reflexes", "Aerial Reach", "Acceleration", "Handling", "Concentration", "Positioning", "Decisions", "One On Ones"];
const attrs = (keys, values) => Object.fromEntries(keys.map((key, i) => [key, values[i]]));
const filled = (keys, value) => attrs(keys, keys.map(() => value));

const fixtures = [
  ["Henderson DM", "DM", [12,11,11,13,15,13,13,15,17,11,7], { Passing: 16, "First Touch": 11, Tackling: 14, Positioning: 15, Decisions: 16, Vision: 15 }, [36, "Model Citizen", 2.5, 2.5, 0], [65.65, 65.65, 65.65]],
  ["Henderson CM", "M (C)", [12,11,11,13,15,13,13,15,17,11,7], { Passing: 16, "First Touch": 11, Tackling: 14, Positioning: 15, Decisions: 16, Vision: 15 }, [36, "Model Citizen", 2.5, 2.5, 0], [65.45, 65.45, 65.45]],
  ["Potulski CB", "D (C)", [13,11,16,13,13,14,14,13,13,8,6], attrs(cb, [13,14,13,13]), [19, "Resolute", 2, 2.5, 1], [66.61, 73.51, 81.01]],
  ["Fofana CB", "D (C)", [15,15,15,16,15,15,13,14,13,13,7], attrs(cb, [15,14,15,16]), [25, "Ambitious", 4, 4.5, 0], [73.75, 74.55, 74.71]],
  ["Palestra FB/WB", "WB (R)", [16,14,13,14,14,12,12,12,13,14,8], { Crossing: 13, Tackling: 12, Positioning: 11 }, [21, "Balanced", 2.5, 4, 1], [68.10, 75.30, 78.90]],
];

const calculator = () => import("../../src/features/player-ratings/ca-pa.ts");
const toHundredth = (value) => Math.round(value * 100) / 100;

for (const [name, position, values, skills, [age, personality, abilityGold, potentialGold, potentialWhite], expected] of fixtures) {
  test(name, async () => {
    const { calculatePositionRatings, scaleFMAttributes } = await calculator();
    const result = calculatePositionRatings(position, scaleFMAttributes({ ...attrs(common, values), ...skills }), {
      age, personality, abilityGold, potentialGold, potentialWhite,
    });
    assert.deepEqual([result.ca, result.paLow, result.paHigh].map(toHundredth), expected);
  });
}

test("CB penalty yields CA 87.55", async () => {
  const { calculatePositionRatings } = await calculator();
  const attributes = { ...filled([...common, ...cb], 100), "Work Rate": 35, Stamina: 25 };
  assert.equal(toHundredth(calculatePositionRatings("D (C)", attributes).ca), 87.55);
});

test("70 known weight is an estimate; under 70 has no CA or PA", async () => {
  const { calculatePositionRatings } = await calculator();
  const input = { age: 18, abilityGold: 2, potentialGold: 4, potentialWhite: 0 };
  const { Agility, ...at70 } = filled(keeper, 50);
  const { Decisions, ...below70 } = at70;
  const enough = calculatePositionRatings("GK", at70, input);
  const insufficient = calculatePositionRatings("GK", below70, input);
  assert.equal(enough.knownWeight, 70);
  assert.equal(enough.estimated, true);
  assert.equal(enough.ca, 50);
  assert.equal(enough.paLow, 70);
  assert.equal(insufficient.knownWeight, 66);
  assert.deepEqual([insufficient.ca, insufficient.paLow, insufficient.paHigh], [null, null, null]);
});

test("goalkeeper with all attributes 50 has CA 50", async () => {
  const { calculatePositionRatings } = await calculator();
  const result = calculatePositionRatings("GK", filled(keeper, 50));
  assert.equal(result.ca, 50);
  assert.equal(result.estimated, false);
});

test("CA lower and upper bounds and both PA ceilings", async () => {
  const { calculatePositionRatings } = await calculator();
  const low = calculatePositionRatings("D (C)", filled([...common, ...cb], 1));
  assert.equal(low.ca, 1);
  assert.equal(calculatePositionRatings("GK", filled(keeper, 100)).ca, 100);
  const high = calculatePositionRatings("GK", filled(keeper, 95), { age: 17, abilityGold: 1, potentialGold: 5, potentialWhite: 0 });
  assert.deepEqual([high.paLow, high.paHigh], [100, 100]);
});

test("outfield penalty and development multiplier are capped", async () => {
  const { calculatePositionRatings } = await calculator();
  const attributes = { ...filled([...common, ...cb], 100), "Work Rate": 39, Stamina: 29, Strength: 29, Concentration: 29 };
  assert.equal(toHundredth(calculatePositionRatings("D (C)", attributes).ca), 78.10);
  const result = calculatePositionRatings("GK", filled(keeper, 50), { age: 18, personality: "Professional", facilities: "strong", playingTime: 50, abilityGold: 2, potentialGold: 4, potentialWhite: 0 });
  assert.deepEqual([result.paLow, result.paHigh], [74, 74]);
});

test("playing time affects the low bound and the under-18 youth exception starts at zero minutes", async () => {
  const { calculatePositionRatings } = await calculator();
  const attributes = filled(keeper, 50);
  const inputs = { age: 17, abilityGold: 2, potentialGold: 4, potentialWhite: 0 };
  const rate = (playingTime, youthTraining = false, age = 17) =>
    calculatePositionRatings("GK", attributes, { ...inputs, playingTime, youthTraining, age });
  assert.equal(rate(0).paLow, 57.7);
  assert.equal(rate(10).paLow, 68.7);
  assert.equal(rate(50).paLow, 72);
  assert.equal(rate(0, true).paLow, 72);
  assert.equal(rate(0, true, 18).paLow, 57);
  assert.equal(rate(0).paHigh, rate(50).paHigh);
});

test("outlook and PA formatting use halves-up display numbers", async () => {
  const { outlook } = await calculator();
  const { ratingRange } = await import("../../src/features/squad-viewer/ratings.ts");
  assert.equal(outlook(64.49, 73.5), "High");
  assert.equal(outlook(64.5, 68.5), "Medium");
  assert.equal(outlook(64.5, 68.49), "Low");
  assert.equal(ratingRange(73.5, 74.49), "74");
  assert.equal(ratingRange(73.5, 80.5), "74–81");
  assert.equal(ratingRange(null, null), "Unknown");
});
