import { readStars, type StarRatings } from "./stars.ts";
import { profilePositions, weakerFoot } from "../player-ratings/rca.ts";
import { calculatePositionRatings, isStalled, outlook, roundRating, scaleFMAttributes, type DevelopmentInputs, type RatingSnapshot } from "../player-ratings/ca-pa.ts";
import { positionColumns } from "../player-ratings/ca-pa-config.ts";
import type { AttributeProfile } from "./attribute-profile.ts";
import type { ProfileDetails } from "./full-profile.ts";
import { issue, type Values } from "./parser.ts";
import type { AbilityOverrides } from "./ability-input.ts";

export const ratingLabels = { ca: "CA", pa: "PA", gap: "Growth Gap" };
export type RatingField = keyof typeof ratingLabels;
export const ratingFields = Object.keys(ratingLabels) as RatingField[];

type RatingOptions = StarRatings & AbilityOverrides & {
  details?: ProfileDetails;
  development?: DevelopmentInputs;
  gameDate?: string;
  ratingHistory?: RatingSnapshot[];
};

export function playerRatings(values: Values, profile?: AttributeProfile, options: RatingOptions = {}) {
  const { details, development, gameDate, ratingHistory = [] } = options;
  const positions = [...new Set([...profilePositions(values.position), ...profilePositions(details?.positions)])]
    .filter((position) => positionColumns[position]);
  const ageText = values.age || details?.age || "";
  const age = ageText && !issue("age", ageText) ? Number(ageText) : undefined;
  const stars = readStars(values, options);
  const attributes = scaleFMAttributes(profile?.attributes ?? {});
  const byPosition = positions.map((position) => {
    const result = calculatePositionRatings(position, attributes, { ...development, ...stars, age,
      personality: values.personality || details?.personality });
    return {
      ...result,
      outlook: result.ca != null && result.paLow != null ? outlook(result.ca, result.paLow) : undefined,
      stalled: isStalled(position, result.ca, age, gameDate, ratingHistory),
    };
  });
  // Compact tables use the primary listed position for sorting and filtering.
  const primary = byPosition[0];
  const ca = primary?.ca ?? null;
  const pa = primary?.paLow ?? null;
  const feet = [details?.leftFoot, details?.rightFoot].filter((foot): foot is string => !!foot)
    .map(weakerFoot).filter((foot) => foot !== undefined);
  const weakFoot = profile?.weakFoot || (feet.length === 2 ? `${Math.min(...feet)}/20` : "Unknown");
  return {
    byPosition, ca, pa, gap: ca != null && pa != null ? roundRating(pa) - roundRating(ca) : null,
    estimated: primary?.estimated ?? false,
    calculated: ca != null,
    notes: [`Weak foot: ${weakFoot}`, `Versatility: ${positions.join(", ") || "Unknown"}`],
  };
}

export function ratingRange(low: number | null, high: number | null) {
  if (low == null || high == null) return "Unknown";
  const first = roundRating(low);
  const last = roundRating(high);
  return first === last ? String(first) : `${first}–${last}`;
}

export type PlayerRatings = ReturnType<typeof playerRatings>;

export function ratingDisplay(ratings: PlayerRatings | undefined, field: RatingField) {
  if (!ratings) return "—";
  if (field === "ca") return ratings.ca == null ? "Not enough data" : String(roundRating(ratings.ca));
  if (field === "pa") return ratings.ca == null ? "—" : ratingRange(ratings.byPosition[0]?.paLow, ratings.byPosition[0]?.paHigh);
  return ratings.gap == null ? "—" : `+${ratings.gap}`;
}

export type RatingQuality = "low" | "mid" | "high";

/** Shared FM-style quality banding for compact CA/PA displays. */
export function ratingQuality(score: number | null | undefined): RatingQuality | undefined {
  if (score == null || Number.isNaN(score)) return undefined;
  if (score < 60) return "low";
  if (score < 75) return "mid";
  return "high";
}

export function qualityForRating(ratings: PlayerRatings | undefined, field: RatingField): RatingQuality | undefined {
  if (!ratings) return undefined;
  if (field === "ca") return ratingQuality(ratings.ca);
  if (field === "pa") {
    const primary = ratings.byPosition[0];
    const low = primary?.paLow;
    const high = primary?.paHigh ?? low;
    return ratingQuality(low == null ? undefined : ((low + (high ?? low)) / 2));
  }
  return undefined;
}
