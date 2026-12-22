export type StarRatings = {
  abilityGold?: number;
  potentialGold?: number;
  potentialWhite?: number;
};

export function starValue(value: unknown, max = 5): number | undefined {
  if (typeof value !== "number" && (typeof value !== "string" || !value.trim())) return;
  const score = Number(value);
  return score >= 0 && score <= max && Number.isInteger(score * 2) ? score : undefined;
}

export function readStars(values: { ability: string; potential: string }, saved: StarRatings = {}) {
  const abilityGold = starValue(saved.abilityGold) ?? starValue(values.ability);
  const potentialGold = starValue(saved.potentialGold) ?? starValue(values.potential);
  const potentialWhite = potentialGold === undefined ? 0 :
    Math.min(5 - potentialGold, starValue(saved.potentialWhite, 2.5) ?? 0);
  return { abilityGold, potentialGold, potentialWhite };
}

export function withStars<T extends { values: { ability: string; potential: string } }>(player: T, stars: StarRatings): T & StarRatings {
  const normalized = readStars({ ability: "", potential: "" }, stars);
  return {
    ...player,
    ...normalized,
    values: {
      ...player.values,
      ability: String(normalized.abilityGold ?? ""),
      potential: String(normalized.potentialGold ?? ""),
    },
  };
}
