import { isAbility, isPotentialRange, type AbilityOverrides } from "./ability-input.ts";
import { readStars, type StarRatings } from "./stars.ts";
import { clampAbility, profilePositions, recommendedCA, weakerFoot } from "../player-ratings/rca.ts";
import type { AttributeProfile } from "./attribute-profile.ts";
import type { ProfileDetails } from "./full-profile.ts";
import { issue, wageAmount, type Field, type Values } from "./parser.ts";

import { transferValuePounds } from "./transfer-value.ts";

export const ratingLabels = { ca: "CA", pa: "PA", gap: "Growth Gap" };
export type RatingField = keyof typeof ratingLabels;
export const ratingFields = Object.keys(ratingLabels) as RatingField[];

function number(field: Field, value: string) {
  return value && !issue(field, value) ? Number(value) : null;
}

function baseline(values: Values) {
  const stars = number("ability", values.ability);
  const training = number("training", values.training);
  const wage = issue("wage", values.wage) ? NaN : wageAmount(values.wage);
  const pay = Number.isFinite(wage) ? Math.log10(Math.max(wage, 500) / 20_000) : null;
  if (stars === null && training === null && pay === null) return null;
  const anchor = stars !== null ? 18 + 30 * stars : 100;
  const payAdjustment = pay === null ? 0 : Math.max(-30, Math.min(32, pay * (stars === null ? 22 : 10)));
  const trainingAdjustment = training === null ? 0 : Math.max(-10, Math.min(8, (training - 7) * 3));
  return clampAbility(anchor + payAdjustment + trainingAdjustment);
}

const potentialTiers = [
  [1, 45], [35, 55], [45, 65], [55, 80], [68, 92], [85, 108],
  [122, 138], [135, 150], [148, 164], [162, 176], [176, 190],
] as const;
const reputationWeights: Record<string, number> = {
  worldwide: 1, continental: 0.8, national: 0.55, regional: 0.3, local: 0.15, obscure: 0,
};
const maturityAge = 27;
const unitInterval = (value: number) => Math.max(0, Math.min(1, value));

const developmentBonus: Record<string, number> = {
  "model citizen": .10, "model professional": .10, professional: .08,
  "fairly professional": .04, determined: .05, resolute: .06, ambitious: .04,
  unambitious: -.06, casual: -.07, slack: -.09,
};

export function estimatePotential(ca: number | null, values: Values, details?: ProfileDetails, saved?: StarRatings) {
  const age = number("age", values.age) ?? number("age", details?.age ?? "");
  if (ca === null) return null;
  const { abilityGold, potentialGold, potentialWhite } = readStars(values, saved);
  const youth = age === null ? 0.5 : unitInterval((maturityAge - age) / 11);
  if (potentialGold === undefined) {
    if (age === null) return null;
    const estimate = clampAbility(ca + 24 * youth);
    return { floor: null, ceiling: null, estimate };
  }
  const total = potentialGold + potentialWhite;
  if (age !== null && age >= maturityAge && abilityGold !== undefined && total <= abilityGold) {
    return { floor: ca, ceiling: ca, estimate: ca };
  }

  const pounds = transferValuePounds(details?.transferValue);
  const value = pounds === undefined ? 0.4 : unitInterval(Math.log1p(pounds / 1e6) / Math.log1p(150));
  const reputation = reputationWeights[details?.reputation?.trim().toLowerCase() ?? ""] ?? 0.4;
  const personality = developmentBonus[(values.personality || details?.personality || "").trim().toLowerCase()] ?? 0;
  const confidence = unitInterval(0.35 * unitInterval((ca - 85) / 95) +
    0.25 * youth + 0.30 * value + 0.10 * reputation + personality);
  const tier = (stars: number) => {
    const [minimum, tierMax] = potentialTiers[stars * 2];
    const maximum = stars === 5 && age !== null && age <= 20 && ca >= 160 ? 195 : tierMax;
    return minimum + confidence * (maximum - minimum);
  };
  const gold = tier(potentialGold);
  const goldFloor = Math.max(ca, gold);
  const fullTier = tier(total);
  const scoutingCeiling = gold + .75 * (fullTier - gold);
  // A relative scouting signal can still indicate growth when its absolute gold tier
  // is already below the player's CA. Taper this allowance with age and extra stars.
  const whiteShare = 2 * potentialWhite / (1 + potentialWhite);
  const remainingTierHeadroom = Math.max(0, fullTier - ca);
  const developmentCeiling = ca + Math.min((14 + 40 * youth) * whiteShare, 3 * remainingTierHeadroom);
  const ceiling = Math.min(200, Math.max(goldFloor, scoutingCeiling, developmentCeiling));
  return {
    floor: clampAbility(goldFloor),
    ceiling: clampAbility(ceiling),
    estimate: clampAbility(goldFloor + .9 * (ceiling - goldFloor)),
  };
}

type RatingOptions = StarRatings & AbilityOverrides & { details?: ProfileDetails };

export function playerRatings(values: Values, profile?: AttributeProfile, options: RatingOptions = {}) {
  const { details, caOverride, paOverride, paRange } = options;
  const tablePositions = profilePositions(values.position);
  const listed = profilePositions(details?.positions);
  // Prefer the full position list when it agrees with the table or supplies missing context.
  const positions = !tablePositions.length || listed.some((position) => tablePositions.includes(position))
    ? listed : tablePositions;
  const footPair = [details?.leftFoot ?? "", details?.rightFoot ?? ""];
  const foot = profile?.weakFoot || (footPair.every((rating) => weakerFoot(rating) !== undefined) ? footPair : "");
  const rca = profile ? recommendedCA(positions, profile.attributes, foot) : null;
  const { abilityGold } = readStars(values, options);
  const calculatedCA = rca?.ca ?? null;
  const ca = (isAbility(caOverride) ? caOverride : calculatedCA) ?? baseline({
    ...values, ability: String(abilityGold ?? ""),
    wage: issue("wage", values.wage) ? details?.wage ?? "" : values.wage,
  });
  const estimated = estimatePotential(ca, values, details, options);
  const manual = isAbility(paOverride);
  const range = !manual && isPotentialRange(paRange) ? paRange : undefined;
  const floor = range ? Math.max(ca ?? 0, range.low) : manual ? null : estimated?.floor ?? null;
  const ceiling = range ? Math.max(ca ?? 0, range.high) : manual ? null : estimated?.ceiling ?? null;
  const pa = manual ? Math.max(ca ?? 0, paOverride)
    : range ? Math.max(ca ?? 0, Math.round((range.low + range.high) / 2))
    : estimated?.estimate ?? null;
  return {
    ca, calculatedCA, pa, paFloor: floor, paCeiling: ceiling,
    gap: ca !== null && pa !== null ? pa - ca : null,
    caSource: isAbility(caOverride) ? "explicit" : rca ? "attributes" : "estimated",
    paSource: manual ? "manual" : range ? "range" : "estimated",
    calculated: rca !== null, assumptions: rca?.assumptions ?? [],
  } as const;
}

export function ratingRange(ratings?: PlayerRatings) {
  if (ratings?.paFloor == null || ratings.paCeiling == null) return "";
  return ratings.paSource === "range" || ratings.paFloor !== ratings.paCeiling
    ? `${ratings.paFloor}–${ratings.paCeiling}` : "";
}

export type PlayerRatings = ReturnType<typeof playerRatings>;
