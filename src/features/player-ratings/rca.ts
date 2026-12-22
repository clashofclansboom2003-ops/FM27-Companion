import { positionText } from "../player-import/model.ts";

export const positionPattern = /\b(?:GK\b|DM\b|(?:D|WB|M|AM|ST)(?:\s*\/\s*(?:D|WB|M|AM|ST))*\s*\(\s*[RLC](?:[RLC, ]*[RLC])?\s*\)|ST\b)/gi;

export function profilePositions(text = "") {
  return [...text.matchAll(positionPattern)].flatMap(([position]) => {
    const normalized = positionText(position);
    const split = normalized.match(/^([A-Z/]+)\s*\(\s*([RLC, ]+)\)$/);
    if (!split) return [normalized === "ST" ? "ST (C)" : normalized];
    return split[1].split("/").flatMap((base) =>
      [...new Set(split[2].match(/[RLC]/g))].map((side) => `${base} (${side})`));
  });
}

export const attributeValue = (text: string) => /^([1-9]|1\d|20)$/.test(text);

export const footRatings = {
  "Very Weak": 3, Weak: 7, Reasonable: 10, "Fairly Strong": 13, Strong: 16, "Very Strong": 19,
};

export function weakerFoot(text: string): number | undefined {
  if (attributeValue(text)) return Number(text);
  const label = (Object.keys(footRatings) as (keyof typeof footRatings)[])
    .find((label) => label.toLowerCase() === text.toLowerCase());
  return label ? footRatings[label] : undefined;
}
