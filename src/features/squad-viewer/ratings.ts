import { readStars, type StarRatings } from "./stars.ts";
import { attributeValue, clampAbility, profilePositions, recommendedCA, weakerFoot } from "../player-ratings/rca.ts";
import { attributeSections, type AttributeProfile } from "./attribute-profile.ts";
import type { ProfileDetails } from "./full-profile.ts";
import { issue, wageAmount, type Field, type Values } from "./parser.ts";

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
const unitInterval = (value: number) => Math.max(0, Math.min(1, value));

const developmentBonus: Record<string, number> = {
  "model citizen": .10, "model professional": .10, professional: .08,
  "fairly professional": .04, determined: .05, resolute: .06, ambitious: .04,
  unambitious: -.06, casual: -.07, slack: -.09,
};

export function estimatePotential(ca: number | null, values: Values, details?: ProfileDetails, saved?: StarRatings) {
  const age = number("age", values.age);
  if (ca === null || age === null) return null;
  const { abilityGold, potentialGold, potentialWhite } = readStars(values, saved);
  const youth = unitInterval((27 - age) / 11);
  if (potentialGold === undefined) {
    const estimate = clampAbility(ca + 24 * youth);
    return { floor: null, ceiling: null, estimate };
  }
  const total = potentialGold + potentialWhite;
  if (age >= 25 && abilityGold !== undefined && total <= abilityGold) {
    return { floor: ca, ceiling: ca, estimate: ca };
  }

  const money = details?.transferValue?.match(/^£\s*([\d,.]+)\s*([KMB])?$/i);
  const multiplier = { K: .001, M: 1, B: 1_000 }[money?.[2]?.toUpperCase() as "K" | "M" | "B"] ?? .000001;
  const millions = money ? Number(money[1].replaceAll(",", "")) * multiplier : NaN;
  const value = Number.isFinite(millions) ? unitInterval(Math.log1p(millions) / Math.log1p(150)) : 0.4;
  const reputation = reputationWeights[details?.reputation?.toLowerCase() ?? ""] ?? 0.4;
  const personality = developmentBonus[(values.personality || details?.personality || "").trim().toLowerCase()] ?? 0;
  const confidence = unitInterval(0.35 * unitInterval((ca - 85) / 95) +
    0.25 * youth + 0.30 * value + 0.10 * reputation + personality);
  const tier = (stars: number) => {
    const [minimum, tierMax] = potentialTiers[stars * 2];
    const maximum = stars === 5 && age <= 20 && ca >= 160 ? 195 : tierMax;
    return Math.max(ca, minimum + confidence * (maximum - minimum));
  };
  const gold = tier(potentialGold);
  const weightedCeiling = gold + .75 * (tier(total) - gold);
  return {
    floor: clampAbility(gold),
    ceiling: clampAbility(weightedCeiling),
    estimate: clampAbility(gold + .9 * (weightedCeiling - gold)),
  };
}

export function paOverrideIssue(value: string, ca: number | null) {
  if (!value) return "";
  if (!/^(?:[1-9]\d?|1\d{2}|200)$/.test(value)) return "Enter a whole number from 1 to 200.";
  return ca !== null && Number(value) < ca ? `PA must be at least the current CA of ${ca}.` : "";
}

type RatingOptions = StarRatings & { details?: ProfileDetails; paOverride?: number };

export function playerRatings(values: Values, profile?: AttributeProfile, { details, paOverride, ...stars }: RatingOptions = {}) {
  const complete = profile && attributeSections(values.position, profile).slice(0, 3).flat().every((name) =>
    (values.position === "GK" && name === "Heading") || attributeValue(profile.attributes[name] ?? ""));
  const listed = profilePositions(details?.positions);
  const positions = listed.includes(values.position) ? listed : values.position;
  const footPair = [details?.leftFoot ?? "", details?.rightFoot ?? ""];
  const foot = profile?.weakFoot || (footPair.every((rating) => weakerFoot(rating) !== undefined) ? footPair : "");
  const rca = complete ? recommendedCA(positions, profile.attributes, foot) : null;
  const { abilityGold } = readStars(values, stars);
  const ca = rca?.ca ?? baseline({ ...values, ability: String(abilityGold ?? "") });
  const potential = estimatePotential(ca, values, details, stars);
  const manual = paOverride !== undefined && !paOverrideIssue(String(paOverride), null);
  const pa = manual ? Math.max(ca ?? 1, paOverride) : potential?.estimate ?? null;
  return {
    ca, pa, paFloor: potential?.floor ?? null, paCeiling: potential?.ceiling ?? null, gap: ca !== null && pa !== null ? pa - ca : null,
    paSource: manual ? "manual" as const : "estimated" as const,
    calculated: rca !== null, assumptions: rca?.assumptions ?? [],
  };
}

export type PlayerRatings = ReturnType<typeof playerRatings>;
