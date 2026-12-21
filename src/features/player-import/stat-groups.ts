import { groups } from "./model";
const overview = [
  "Quality",
  "Coverage",
  "Best role",
  "Position",
  "Age",
  "Nation",
  "Ability",
  "Potential",
  "Personality",
  "Pace",
  "Passing",
  "Reflexes",
  "Updated",
];
export const sections: Record<string, string[]> = {
  Overview: overview,
  Performance: [
    "Apps",
    "Starts",
    "Goals",
    "Assists",
    "xG",
    "xA",
    "Avg Rat",
    "Training Rating",
    "Form",
    "Career apps",
    "Career goals",
  ],
  Technical: groups[0],
  Mental: groups[1],
  Physical: groups[2],
  Goalkeeping: groups[3],
  Contract: [
    "Club",
    "Value",
    "Wage",
    "Wage After Tax",
    "Expires",
    "Squad status",
  ],
};

export function statGroups(keys: string[]) {
  const remaining = new Set(keys);
  const result: { name: string; fields: string[] }[] = [];
  for (const [name, list] of Object.entries(sections)) {
    if (name === "Overview") continue;
    const fields = list.filter((k) => remaining.delete(k));
    if (fields.length) result.push({ name, fields });
  }
  if (remaining.size)
    result.unshift({ name: "Profile", fields: [...remaining] });
  return result;
}
