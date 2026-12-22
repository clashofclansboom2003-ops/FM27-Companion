import { attributeValue, clampAbility, recommendedCA } from "../player-ratings/rca.ts";
import { attributeSections, type AttributeProfile } from "./attribute-profile.ts";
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

const youthCeilings = [45, 55, 65, 80, 92, 108, 125, 140, 158, 175, 198];
const development: Record<string, number> = {
  "model citizen": 7, perfectionist: 6, "model professional": 6, professional: 5,
  resolute: 5, ambitious: 4, "very ambitious": 5, driven: 4,
};

function estimatedPA(ca: number | null, values: Values) {
  if (ca === null) return null;
  const age = number("age", values.age);
  const stars = number("potential", values.potential);
  if (age === null) return null;
  const training = number("training", values.training);
  const personality = development[values.personality.trim().toLowerCase()] ?? 0;
  const trainingBonus = training === null ? 0 : Math.max(-4, Math.min(5, (training - 7) * 2));
  const ceiling = stars === null ? Math.min(198, ca + 28) : youthCeilings[stars * 2];
  const budget = Math.max(0, (stars === null ? 24 : 16 + stars * stars * 2.3) + personality + trainingBonus);
  const fraction = age <= 20 ? 1 : age <= 27 ? 1 - (age - 20) * 0.13 : Math.max(0, (30 - age) * 0.03);
  return clampAbility(ca + Math.min(Math.max(0, ceiling - ca), budget) * fraction);
}

export function playerRatings(values: Values, profile?: AttributeProfile) {
  const complete = profile && attributeSections(values.position, profile).slice(0, 3).flat().every((name) =>
    (values.position === "GK" && name === "Heading") || attributeValue(profile.attributes[name] ?? ""));
  const rca = complete ? recommendedCA(values.position, profile.attributes, profile.weakFoot) : null;
  const ca = rca?.ca ?? baseline(values);
  const pa = estimatedPA(ca, values);
  return {
    ca, pa, gap: ca !== null && pa !== null ? pa - ca : null,
    calculated: rca !== null, assumptions: rca?.assumptions ?? [],
  };
}

export type PlayerRatings = ReturnType<typeof playerRatings>;
