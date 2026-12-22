import { columns, issue, type Values } from "./parser.ts";
import { normalizeDetails, type ProfileDetails } from "./full-profile.ts";
import { normalizeProfile, type AttributeProfile } from "./attribute-profile.ts";
import { readStars, withStars, type StarRatings } from "./stars.ts";
import { paOverrideIssue } from "./ratings.ts";

export type ProfileList = "squad" | "targets";
export type ProfileTarget = StarRatings & {
  id: string;
  list: ProfileList;
  values: Values;
  profile?: AttributeProfile;
  details?: ProfileDetails;
  paOverride?: number;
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
    if (player.paOverride !== undefined && (typeof player.paOverride !== "number" ||
      paOverrideIssue(String(player.paOverride), null))) throw new Error();
    seen.add(player.id);
    return withStars({
      id: player.id, list: player.list, values: player.values, paOverride: player.paOverride,
      profile: player.profile === undefined ? undefined : normalizeProfile(player.profile),
      details: player.details === undefined ? undefined : normalizeDetails(player.details),
    }, readStars(player.values, player));
  });
}
