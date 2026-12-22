import test from "node:test";
import assert from "node:assert/strict";
import { applyAbilityDraft } from "../../src/features/squad-viewer/ability-input.ts";
import { empty } from "../../src/features/squad-viewer/parser.ts";
import { playerRatings } from "../../src/features/squad-viewer/ratings.ts";

test("full-profile text preserves a value range separately from wages", async () => {
  const { parseFullProfile } = await import("../../src/features/squad-viewer/full-profile.ts");
  const { details } = parseFullProfile("Example Player\nGK 21 y/o\n£20M – £100M £60K p/w");
  assert.equal(details.transferValue, "£20M–£100M");
  assert.equal(details.wage, "£60K p/w");
});

test("profile import and version-1 backup preserve CA and PA ranges", async () => {
  const { parseFullProfile } = await import("../../src/features/squad-viewer/full-profile.ts");
  const { decodePlayers } = await import("../../src/features/squad-viewer/player-storage.ts");
  const { ability, details } = parseFullProfile("Example Player\nGK 21 y/o\nCA: 128\nPA range: 150–170\n£40M £27.5K p/w");
  const record = { id: "one", list: "targets", values: { ...empty(), name: "Example Player", ability: "3.5", potential: "3.5" },
    details, ...applyAbilityDraft({}, ability), potentialWhite: 1 };
  const [loaded] = decodePlayers(JSON.stringify({ version: 1, players: [record] }));
  const ratings = playerRatings(loaded.values, loaded.profile, loaded);
  assert.equal(loaded.caOverride, 128);
  assert.deepEqual(loaded.paRange, { low: 150, high: 170 });
  assert.equal(ratings.ca, null);
  assert.equal(ratings.pa, null);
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
  assert.equal(saved.caOverride, 128);
  assert.equal(applyProfileDraft(saved, { transferValue: "", wage: "" }).details.transferValue, undefined);
  assert.equal(applyProfileDraft(saved, { wage: "" }).values.wage, "");
});
