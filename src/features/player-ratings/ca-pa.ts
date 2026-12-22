import { positionColumns, ratingRules as rules, weights } from "./ca-pa-config.ts";

export type DevelopmentInputs = {
  playingTime?: number;
  youthTraining?: boolean;
  facilities?: keyof typeof rules.facilities;
};

type PotentialInputs = DevelopmentInputs & {
  age?: number;
  personality?: string;
  abilityGold?: number;
  potentialGold?: number;
  potentialWhite?: number;
};

export type RatingSnapshot = { date: string; positions: Record<string, number> };

export function scaleFMAttributes(attributes: Record<string, string | number>) {
  const scaled: Record<string, number> = {};
  for (const [name, value] of Object.entries(attributes)) {
    if (/^([1-9]|1\d|20)$/.test(String(value))) scaled[name] = Number(value) * rules.fmScale;
  }
  return scaled;
}

function potential(ca: number, inputs: PotentialInputs) {
  const { age, abilityGold, potentialGold, potentialWhite, personality, playingTime, youthTraining, facilities } = inputs;
  if (age == null || abilityGold == null || potentialGold == null || potentialWhite == null) return null;
  const growth = rules.growthByAge.find(([max]) => age <= max)?.[1] ?? 0;
  const factor = (gap: number) => rules.factorsByGap.find(([minimum]) => Math.max(0, gap) >= minimum)![1];
  const time = rules.playingTime;
  const timeFactor = (age < time.youthAge && youthTraining) || (playingTime != null && playingTime >= time.regular)
    ? time.regularFactor
    : playingTime == null ? rules.unknownMultiplier
    : playingTime >= time.occasional ? time.occasionalFactor : time.rareFactor;
  const multiplier = Math.min(rules.maximumMultiplier,
    (rules.personalities[personality?.trim().toLowerCase() ?? ""] ?? rules.unknownMultiplier) * timeFactor *
    (facilities ? rules.facilities[facilities] : rules.unknownMultiplier));
  return {
    low: Math.min(rules.maximum, ca + growth * factor(potentialGold - abilityGold) * multiplier),
    high: Math.min(rules.maximum, ca + growth * factor(potentialGold + potentialWhite - abilityGold) * rules.highMultiplier),
  };
}

export function calculatePositionRatings(position: string, attributes: Record<string, number>, inputs: PotentialInputs = {}) {
  const column = Object.hasOwn(positionColumns, position) ? positionColumns[position] : undefined;
  let knownWeight = 0;
  let missingWeight = false;
  let weightedSum = 0;
  for (const [name, weight] of column ? weights[column] : []) {
    const value = attributes[name];
    if (!Number.isFinite(value) || value < rules.minimum || value > rules.maximum) {
      missingWeight = true;
      continue;
    }
    knownWeight += weight;
    weightedSum += value * weight;
  }
  // Equal shares can introduce floating-point error around the coverage cutoff.
  const covered = !missingWeight && column ? rules.fullWeight : Number(knownWeight.toPrecision(14));
  if (covered < rules.minimumKnownWeight) return { position, knownWeight: covered, estimated: false, ca: null, paLow: null, paHigh: null };
  const penalty = column === "GK" ? 0 : rules.penalties.reduce((total, [name, threshold, points]) => {
    const value = attributes[name];
    return total + (value >= rules.minimum && value < threshold ? points : 0);
  }, 0);
  const ca = Math.min(rules.maximum, Math.max(rules.minimum, weightedSum / knownWeight - Math.min(rules.penaltyCap, penalty)));
  const pa = potential(ca, inputs);
  return { position, knownWeight: covered, estimated: covered < rules.fullWeight, ca, paLow: pa?.low ?? null, paHigh: pa?.high ?? null };
}

export function roundRating(value: number) {
  // Normalize numerical noise from fractional weights before applying halves-up rounding.
  return Math.round(Number(value.toPrecision(14)));
}

export function outlook(ca: number, paLow: number) {
  const gap = roundRating(paLow) - roundRating(ca);
  return gap >= rules.outlook.high ? "High" : gap >= rules.outlook.medium ? "Medium" : "Low";
}

export function isGameDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function isStalled(position: string, ca: number | null, age: number | undefined, date: string | undefined, history: RatingSnapshot[]) {
  if (ca == null || age == null || age > rules.stalled.maximumAge || !isGameDate(date)) return false;
  const cutoff = new Date(date);
  const day = cutoff.getUTCDate();
  cutoff.setUTCDate(1);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - rules.stalled.months);
  const endOfMonth = new Date(cutoff);
  endOfMonth.setUTCMonth(endOfMonth.getUTCMonth() + 1, 0);
  cutoff.setUTCDate(Math.min(day, endOfMonth.getUTCDate()));
  const latest = history.filter((item) => item.date <= cutoff.toISOString().slice(0, 10) && item.positions[position] != null)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  return !!latest && ca - latest.positions[position] < rules.stalled.minimumGrowth;
}
