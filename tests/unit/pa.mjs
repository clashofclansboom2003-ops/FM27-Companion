import test from "node:test";
import assert from "node:assert/strict";
import { abilityDraftIssue, applyAbilityDraft, potentialInput } from "../../src/features/squad-viewer/ability-input.ts";
import { empty } from "../../src/features/squad-viewer/parser.ts";
import { estimatePotential, playerRatings, ratingRange } from "../../src/features/squad-viewer/ratings.ts";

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
  const peaked = playerRatings({ ...values, age: "27" }, undefined, options);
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
  assert.ok(abilityDraftIssue({ pa: "201" }));
  assert.ok(abilityDraftIssue({ pa: "170–150" }));
  assert.equal(abilityDraftIssue({ pa: "150" }), "");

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

test("specific PA, saved range, and star estimate share the same CA floor", () => {
  const values = { ...empty(), age: "21", ability: "3.5", potential: "3.5" };
  const draft = applyAbilityDraft({}, { ca: "160", pa: "140–170" });
  assert.deepEqual(draft.paRange, { low: 140, high: 170 });
  const band = playerRatings(values, undefined, draft);
  assert.equal(band.caSource, "explicit");
  assert.equal(band.paSource, "range");
  assert.equal(band.pa, 160);
  assert.equal(ratingRange(band), "160–170");
  assert.equal(potentialInput(draft), "140–170");
  const specific = playerRatings(values, undefined, applyAbilityDraft(draft, { pa: "155" }));
  assert.equal(specific.pa, 160);
  assert.equal(specific.paSource, "manual");
  assert.equal(ratingRange(specific), "");
  const auto = playerRatings(values, undefined, { ...applyAbilityDraft(draft, { pa: "" }), potentialWhite: 1 });
  assert.equal(auto.paSource, "estimated");
  assert.ok(auto.pa >= auto.ca);
  assert.equal(playerRatings(empty(), undefined, { caOverride: 0, paOverride: 0 }).gap, 0);
});

test("editing weighted attributes or the position refreshes attribute CA while an explicit CA is retained", async () => {
  const { rcaWeights } = await import("../../src/features/player-ratings/rca.ts");
  const attributes = Object.fromEntries(Object.keys(rcaWeights).map((name) => [name, "13"]));
  attributes.Finishing = "18";
  const profile = { attributes, weakFoot: "Reasonable", preferredFoot: "" };
  const values = { ...empty(), age: "22", position: "ST (C)" };
  const striker = playerRatings(values, profile, { caOverride: 145 });
  const defender = playerRatings({ ...values, position: "D (C)" }, profile, { caOverride: 145 });
  const edited = playerRatings(values, { ...profile, attributes: { ...attributes, Finishing: "10" } });
  assert.equal(striker.ca, 145);
  assert.equal(defender.ca, 145);
  assert.notEqual(striker.calculatedCA, defender.calculatedCA);
  assert.ok(edited.ca < striker.calculatedCA);
});

test("profile import and version-1 backup preserve CA and PA ranges", async () => {
  const { parseFullProfile } = await import("../../src/features/squad-viewer/full-profile.ts");
  const { decodePlayers } = await import("../../src/features/squad-viewer/player-storage.ts");
  const { ability, details } = parseFullProfile("Example Player\nGK 21 y/o\nCA: 128\nPA range: 150–170\n£40M £27.5K p/w");
  const record = { id: "one", list: "targets", values: { ...empty(), name: "Example Player", ability: "3.5", potential: "3.5" },
    details, ...applyAbilityDraft({}, ability), potentialWhite: 1 };
  const [loaded] = decodePlayers(JSON.stringify({ version: 1, players: [record] }));
  const ratings = playerRatings(loaded.values, loaded.profile, loaded);
  assert.equal(ratings.ca, 128);
  assert.equal(ratings.pa, 160);
  assert.equal(ratingRange(ratings), "150–170");
  assert.equal(loaded.potentialWhite, 1);
  assert.equal(loaded.details.wage, "£27.5K p/w");
  assert.deepEqual(parseFullProfile("Current Ability: 4 ★\nPA: 3.5").ability, {});
});

test("backups skip existing IDs while preserving imported CA, PA, and stars on new records", async () => {
  const { decodePlayers, mergePlayerBackup } = await import("../../src/features/squad-viewer/player-storage.ts");
  const player = { id: "existing", list: "squad", values: { ...empty(), name: "Example Player", potential: "3.5" } };
  const decode = (players) => decodePlayers(JSON.stringify({ version: 1, players }));
  const current = decode([{ ...player, paOverride: 175 }]);
  const backup = decode([{ ...player, paOverride: 140 }, {
    ...player, id: "new", caOverride: 120, paRange: { low: 145, high: 170 }, potentialWhite: 1,
  }]);
  const merged = mergePlayerBackup(current, backup);
  assert.equal(merged.added, 1);
  assert.equal(merged.players[0].paOverride, 175);
  assert.equal(merged.players[1].caOverride, 120);
  assert.deepEqual(merged.players[1].paRange, { low: 145, high: 170 });
  assert.equal(merged.players[1].potentialWhite, 1);
});

test("young goalkeeper keeps white-star upside with CA 128, £15K wage and unknown value", async () => {
  const { rcaWeights } = await import("../../src/features/player-ratings/rca.ts");
  const attributes = Object.fromEntries(Object.keys(rcaWeights).filter((key) => key !== "Heading").map((key) => [key, "13"]));
  const profile = { attributes, weakFoot: "Reasonable", preferredFoot: "" };
  const values = { ...empty(), age: "21", position: "GK", wage: "£15K p/w", ability: "2.5", potential: "2.5" };
  const options = { details: { transferValue: "—" }, potentialWhite: 1 };
  const lower = playerRatings(values, profile, options);
  const higher = playerRatings(values, profile, { ...options, potentialGold: 3.5 });
  assert.equal(lower.calculatedCA, 128);
  assert.equal(lower.paSource, "estimated");
  assert.equal(lower.paFloor, 128);
  assert.equal(lower.pa, 160);
  assert.equal(ratingRange(lower), "128–164");
  assert.equal(higher.pa, 162);
  assert.ok(higher.paCeiling >= higher.pa && lower.paCeiling >= lower.pa);
  assert.equal(playerRatings(values, profile, { ...options, potentialWhite: 0 }).pa, 128);
  assert.equal(playerRatings(values, profile, { ...options, paOverride: 150 }).pa, 150);
  assert.equal(playerRatings(values, profile, { ...options, paRange: { low: 140, high: 160 } }).pa, 150);
});

test("manual player fields survive version-1 storage and update the inputs used in ratings", async () => {
  const { applyProfileDraft, invalidProfileDraft } = await import("../../src/features/squad-viewer/profile-edit.ts");
  const { decodePlayers } = await import("../../src/features/squad-viewer/player-storage.ts");
  const player = {
    id: "keeper", list: "squad",
    values: { ...empty(), name: "Example Keeper", position: "ST (C)", potential: "3.5", wage: "£15K p/w" },
    details: { club: "Example FC" }, caOverride: 128, potentialWhite: 1,
  };
  const draft = { transferValue: "£40M", age: "21", positions: "GK", wage: "£27.5K p/w", reputation: "Continental" };
  assert.equal(invalidProfileDraft(draft), false);
  assert.equal(invalidProfileDraft({ transferValue: "value unknown" }), true);
  const [saved] = decodePlayers(JSON.stringify({ version: 1, players: [applyProfileDraft(player, draft)] }));
  assert.equal(saved.values.position, "GK");
  assert.equal(saved.values.wage, "£27.5K p/w");
  assert.equal(saved.details.transferValue, "£40M");
  assert.equal(saved.details.club, "Example FC");
  assert.equal(playerRatings(saved.values, saved.profile, saved).pa, 162);
  assert.equal(applyProfileDraft(saved, { transferValue: "", wage: "" }).details.transferValue, undefined);
  assert.equal(applyProfileDraft(saved, { wage: "" }).values.wage, "");
});

test("a 26-year-old with matching gold stars can have upside before the age-27 maturity cutoff", async () => {
  const { rcaWeights } = await import("../../src/features/player-ratings/rca.ts");
  const values = { ...empty(), age: "26", position: "D (C)", wage: "£96K p/w", ability: "4", potential: "4" };
  const options = { details: { transferValue: "£88M" } };
  const at146 = estimatePotential(146, values, options.details);
  assert.ok(at146.estimate > 146);
  assert.deepEqual(estimatePotential(146, { ...values, age: "27" }, options.details),
    { floor: 146, ceiling: 146, estimate: 146 });
  const attributes = Object.fromEntries(Object.keys(rcaWeights).map((name) => [name, "13"]));
  for (const profile of [undefined, { attributes: { Pace: "13" }, weakFoot: "", preferredFoot: "" },
    { attributes, weakFoot: "", preferredFoot: "" }]) {
    const rate = (age, extra = {}) => playerRatings({ ...values, age }, profile, { ...options, ...extra });
    const adult = rate("26");
    const mature = rate("27");
    assert.ok(adult.pa > adult.ca);
    assert.equal(adult.paFloor, adult.paCeiling);
    assert.equal(mature.pa, mature.ca);
    assert.ok(rate("26", { potentialWhite: .5 }).paCeiling > adult.paCeiling);
    assert.ok(rate("21", { potentialWhite: .5 }).paCeiling > rate("26", { potentialWhite: .5 }).paCeiling);
    assert.ok(rate("19", { potentialWhite: .5 }).paCeiling >= rate("21", { potentialWhite: .5 }).paCeiling);
    assert.ok(rate("26", { details: { transferValue: "£8M" } }).pa < adult.pa);
  }
});
