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
