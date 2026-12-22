import test from "node:test";
import assert from "node:assert/strict";
import { profilePositions, weakerFoot } from "../../src/features/player-ratings/rca.ts";

test("combined positions expand into individual positions and bare ST is recognized", () => {
  assert.deepEqual(profilePositions("DM, D/WB (RL), AM (C), ST"),
    ["DM", "D (R)", "D (L)", "WB (R)", "WB (L)", "AM (C)", "ST (C)"]);
  assert.deepEqual(profilePositions("ST (C)"), ["ST (C)"]);
});

test("weak-foot descriptions still load for player notes", () => {
  assert.deepEqual(["Very Weak", "Weak", "Reasonable", "Fairly Strong", "Strong", "Very Strong"].map(weakerFoot),
    [3, 7, 10, 13, 16, 19]);
});

test("the development history round-trips and uses the newest eligible value for the same position", async () => {
  const { decodePlayers, saveRatingSnapshot } = await import("../../src/features/squad-viewer/player-storage.ts");
  const { playerRatings } = await import("../../src/features/squad-viewer/ratings.ts");
  const { weights } = await import("../../src/features/player-ratings/ca-pa-config.ts");
  const { empty } = await import("../../src/features/squad-viewer/parser.ts");
  const player = {
    id: "one", list: "squad", values: { ...empty(), name: "Example Player", position: "GK", age: "23" },
    profile: { attributes: Object.fromEntries(weights.GK.map(([name]) => [name, "10"])) },
    development: { playingTime: 0, youthTraining: false, facilities: "poor" }, gameDate: "2030-02-28",
    ratingHistory: [
      { date: "2029-06-01", positions: { GK: 45 } },
      { date: "2029-08-28", positions: { GK: 49.25 } },
      { date: "2029-08-29", positions: { GK: 70 } },
      { date: "2029-08-28", positions: { "D (C)": 95 } },
    ],
  };
  const saved = saveRatingSnapshot(player);
  const [loaded] = decodePlayers(JSON.stringify({ version: 1, players: [saved] }));
  assert.deepEqual(loaded.development, player.development);
  assert.deepEqual(loaded.ratingHistory.at(-1), { date: "2030-02-28", positions: { GK: 50 } });
  const checked = playerRatings(loaded.values, loaded.profile, loaded).byPosition[0];
  assert.equal(checked.stalled, true);
  assert.equal(checked.ca, 50);
  assert.equal(checked.paLow, null);
  assert.equal(playerRatings({ ...loaded.values, age: "24" }, loaded.profile, loaded).byPosition[0].stalled, false);
  assert.equal(playerRatings(loaded.values, loaded.profile, { ...loaded, ratingHistory: [] }).byPosition[0].stalled, false);
});
