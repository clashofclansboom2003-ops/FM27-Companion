import test from "node:test";
import assert from "node:assert/strict";
import { readProfileStars } from "../../src/features/squad-viewer/star-detector.ts";
import { readStars, withStars } from "../../src/features/squad-viewer/stars.ts";
import { estimatePotential } from "../../src/features/squad-viewer/ratings.ts";
import { empty } from "../../src/features/squad-viewer/parser.ts";

function screenshot(ability, potential, width = 1280, height = 960, reference = false) {
  const data = new Uint8ClampedArray(width * height * 4);
  const strips = reference
    ? [[1046 / 1280, 1134 / 1280, ability], [1156 / 1280, 1244 / 1280, potential]]
    : [[.828, .902, ability], [.906, .980, potential]];
  const [top, bottom] = reference ? [166 / 960, 185 / 960] : [.178, .202];
  for (const [left, right, halves] of strips) {
    const start = Math.round(left * width), end = Math.round(right * width);
    for (let y = Math.round(top * height); y < Math.round(bottom * height); y++) {
      for (let x = start; x < end; x++) {
        const kind = halves[Math.floor(10 * (x - start) / (end - start))];
        const rgb = kind === "g" ? [245, 183, 65] : kind === "w" ? [241, 241, 243] : [21, 27, 46];
        data.set([...rgb, 255], (y * width + x) * 4);
      }
    }
  }
  return { data, width, height };
}

test("normalized screenshot boxes separate Penders's half-star pattern at two resolutions", () => {
  for (const [width, height] of [[1280, 960], [2048, 1536]]) {
    const image = screenshot("ggggggg---", "gggggggww-", width, height);
    assert.deepEqual(readProfileStars(image), { abilityGold: 3.5, potentialGold: 3.5, potentialWhite: 1 });
  }
  assert.deepEqual(readProfileStars(screenshot("ggggggg---", "gggggggww-", 1280, 960, true)),
    { abilityGold: 3.5, potentialGold: 3.5, potentialWhite: 1 });
  assert.throws(() => readProfileStars(screenshot("gg-gggg---", "gggggggww-")));
  assert.throws(() => readProfileStars(screenshot("----------", "----------")));
});

test("legacy values, half-star constraints, and clearing survive JSON round trips", () => {
  const values = { ...empty(), ability: "3.5", potential: "4.5" };
  assert.deepEqual(readStars(values), { abilityGold: 3.5, potentialGold: 4.5, potentialWhite: 0 });
  const player = withStars({ values }, { abilityGold: 0, potentialGold: 4.5, potentialWhite: .5 });
  const restored = JSON.parse(JSON.stringify(player));
  assert.deepEqual(readStars(restored.values, restored), { abilityGold: 0, potentialGold: 4.5, potentialWhite: .5 });
  assert.equal(readStars(values, { potentialWhite: 2.5 }).potentialWhite, .5);
  assert.equal(withStars(player, { potentialGold: undefined }).values.potential, "");
});

test("PA respects the gold floor, weighted white ceiling, and supplied benchmarks", () => {
  const penders = { ...empty(), age: "21", position: "GK" };
  const stars = { abilityGold: 3.5, potentialGold: 3.5, potentialWhite: 1 };
  const details = { transferValue: "£40M", reputation: "Continental" };
  const result = estimatePotential(128, penders, details, stars);
  assert.ok(result.estimate >= 156 && result.estimate <= 162, JSON.stringify(result));
  assert.equal(result.floor, estimatePotential(128, penders, details, { ...stars, potentialWhite: 0 }).estimate);
  assert.ok(result.floor < result.estimate && result.estimate <= result.ceiling);
  assert.equal(estimatePotential(137, { ...empty(), age: "19", potential: "5" },
    { transferValue: "£99M", reputation: "Continental" }).estimate, 186);
  assert.equal(estimatePotential(174, { ...empty(), age: "27", ability: "4.5", potential: "4.5" }).estimate, 174);
});
