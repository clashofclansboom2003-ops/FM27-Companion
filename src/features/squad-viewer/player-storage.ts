import { isGameDate, type DevelopmentInputs, type RatingSnapshot } from "../player-ratings/ca-pa.ts";
import { positionColumns, ratingRules } from "../player-ratings/ca-pa-config.ts";
import { playerRatings } from "./ratings.ts";
import { columns, issue, type Values } from "./parser.ts";
import { normalizeDetails, type ProfileDetails } from "./full-profile.ts";
import { normalizeProfile, type AttributeProfile } from "./attribute-profile.ts";
import { readStars, withStars, type StarRatings } from "./stars.ts";
import { isAbility, isPotentialRange, type AbilityOverrides } from "./ability-input.ts";

export type ProfileList = "squad" | "targets";
export type ProfileTarget = StarRatings & AbilityOverrides & {
  id: string;
  list: ProfileList;
  values: Values;
  profile?: AttributeProfile;
  details?: ProfileDetails;
  development?: DevelopmentInputs;
  gameDate?: string;
  ratingHistory?: RatingSnapshot[];
};

export function decodePlayers(value: string): ProfileTarget[] {
  const data = JSON.parse(value);
  if (data?.version !== 1 || !Array.isArray(data.players)) throw new Error();
  const seen = new Set<string>();
  return data.players.map((player: ProfileTarget) => {
    if (!player || typeof player.id !== "string" || !player.id || seen.has(player.id) ||
      !["squad", "targets"].includes(player.list) ||
      !columns.every((field) => typeof player.values?.[field] === "string" && player.values[field].length <= 150) ||
      issue("name", player.values.name)) throw new Error();
    if ((player.caOverride !== undefined && !isAbility(player.caOverride)) ||
      (player.paOverride !== undefined && !isAbility(player.paOverride)) ||
      (player.paRange !== undefined && !isPotentialRange(player.paRange))) throw new Error();
    seen.add(player.id);
    return withStars({
      id: player.id, list: player.list, values: player.values, caOverride: player.caOverride, paOverride: player.paOverride,
      paRange: player.paRange,
      development: readDevelopment(player.development),
      gameDate: isGameDate(player.gameDate) ? player.gameDate : undefined,
      ratingHistory: readHistory(player.ratingHistory),
      profile: player.profile === undefined ? undefined : normalizeProfile(player.profile),
      details: player.details === undefined ? undefined : normalizeDetails(player.details),
    }, readStars(player.values, player));
  });
}

export function mergePlayerBackup(current: ProfileTarget[], backup: ProfileTarget[]) {
  const ids = new Set(current.map(({ id }) => id));
  const additions = backup.filter(({ id }) => !ids.has(id));
  return { players: [...current, ...additions], added: additions.length };
}

function readDevelopment(value?: DevelopmentInputs): DevelopmentInputs | undefined {
  if (!value || typeof value !== "object") return;
  const { playingTime, youthTraining, facilities } = value;
  return {
    playingTime: typeof playingTime === "number" && playingTime >= 0 && playingTime <= 100 ? playingTime : undefined,
    youthTraining: typeof youthTraining === "boolean" ? youthTraining : undefined,
    facilities: typeof facilities === "string" && Object.hasOwn(ratingRules.facilities, facilities) ? facilities : undefined,
  };
}

function readHistory(history?: RatingSnapshot[]): RatingSnapshot[] | undefined {
  if (!Array.isArray(history)) return;
  return history.flatMap((snapshot) => {
    if (!isGameDate(snapshot?.date) || !snapshot.positions || typeof snapshot.positions !== "object") return [];
    const positions = Object.fromEntries(Object.entries(snapshot.positions).filter(([position, ca]) =>
      Object.hasOwn(positionColumns, position) && typeof ca === "number" && ca >= ratingRules.minimum && ca <= ratingRules.maximum));
    return Object.keys(positions).length ? [{ date: snapshot.date, positions }] : [];
  });
}

export function saveRatingSnapshot(player: ProfileTarget): ProfileTarget {
  if (!isGameDate(player.gameDate)) return player;
  const positions = Object.fromEntries(playerRatings(player.values, player.profile, player).byPosition.flatMap(({ position, ca }) =>
    ca === null ? [] : [[position, ca]]));
  if (!Object.keys(positions).length) return player;
  const history = player.ratingHistory ?? [];
  const existing = history.find(({ date }) => date === player.gameDate);
  return { ...player, ratingHistory: [
    ...history.filter(({ date }) => date !== player.gameDate),
    { date: player.gameDate, positions: { ...existing?.positions, ...positions } },
  ] };
}
