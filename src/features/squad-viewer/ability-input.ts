export type PotentialRange = { low: number; high: number };

export type AbilityOverrides = {
  caOverride?: number;
  paOverride?: number;
  paRange?: PotentialRange;
};

export type AbilityDraft = { ca?: string; pa?: string };

export function isAbility(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 200;
}

export function isPotentialRange(value: unknown): value is PotentialRange {
  if (!value || typeof value !== "object") return false;
  const { low, high } = value as PotentialRange;
  return isAbility(low) && isAbility(high) && low <= high;
}

export function parseAbility(text: string) {
  const value = text.trim();
  return /^\d{1,3}$/.test(value) && isAbility(Number(value)) ? Number(value) : undefined;
}

export function parsePotential(text: string): Pick<AbilityOverrides, "paOverride" | "paRange"> | undefined {
  const paOverride = parseAbility(text);
  if (paOverride !== undefined) return { paOverride };
  const match = text.trim().match(/^(\d{1,3})\s*[-–—]\s*(\d{1,3})$/);
  if (!match) return;
  const range = { low: Number(match[1]), high: Number(match[2]) };
  return isPotentialRange(range) ? { paRange: range } : undefined;
}

export function applyAbilityDraft(saved: AbilityOverrides = {}, draft: AbilityDraft = {}): AbilityOverrides {
  return {
    caOverride: draft.ca === undefined ? saved.caOverride : parseAbility(draft.ca),
    ...(draft.pa === undefined ? { paOverride: saved.paOverride, paRange: saved.paRange }
      : { paOverride: undefined, paRange: undefined, ...parsePotential(draft.pa) }),
  };
}

export function abilityDraftIssue(draft: AbilityDraft) {
  if (draft.ca?.trim() && parseAbility(draft.ca) === undefined) return "Enter CA from 0 to 200.";
  if (draft.pa?.trim() && !parsePotential(draft.pa)) return "Enter PA from 0 to 200 or an ordered range such as 150–170.";
  return "";
}

export function potentialInput(saved: AbilityOverrides) {
  if (saved.paOverride !== undefined) return String(saved.paOverride);
  return saved.paRange ? `${saved.paRange.low}–${saved.paRange.high}` : "";
}
