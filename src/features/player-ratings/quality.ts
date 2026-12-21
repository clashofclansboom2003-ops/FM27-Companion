import type { Values } from "../player-import/model";

// Four primary skills (double weight), six supporting skills.
const profile = (primary: string, support: string) => [
  primary.split("|"),
  support.split("|"),
];
export const weights = {
  GK: profile(
    "Reflexes|Handling|One On Ones|Aerial Reach",
    "Command Of Area|Communication|Positioning|Agility|Decisions|Kicking",
  ),
  CB: profile(
    "Marking|Tackling|Positioning|Jumping Reach",
    "Heading|Strength|Anticipation|Pace|Concentration|Decisions",
  ),
  FB: profile(
    "Tackling|Positioning|Stamina|Pace",
    "Acceleration|Crossing|Work Rate|Marking|Anticipation|Passing",
  ),
  WB: profile(
    "Crossing|Stamina|Pace|Work Rate",
    "Acceleration|Tackling|Dribbling|Positioning|Off The Ball|Passing",
  ),
  DM: profile(
    "Positioning|Tackling|Anticipation|Decisions",
    "Passing|Strength|Work Rate|Teamwork|Stamina|First Touch",
  ),
  CM: profile(
    "Passing|Decisions|First Touch|Work Rate",
    "Vision|Technique|Teamwork|Stamina|Anticipation|Tackling",
  ),
  AM: profile(
    "Vision|Passing|First Touch|Decisions",
    "Technique|Dribbling|Off The Ball|Acceleration|Composure|Agility",
  ),
  W: profile(
    "Dribbling|Acceleration|Crossing|Off The Ball",
    "Pace|Agility|First Touch|Technique|Decisions|Passing",
  ),
  ST: profile(
    "Finishing|Off The Ball|Anticipation|Composure",
    "First Touch|Acceleration|Pace|Heading|Jumping Reach|Strength",
  ),
};
type Role = keyof typeof weights;
export function roles(position = "") {
  const found = new Set<Role>();
  const text = position
    .toUpperCase()
    .replace(/\s*\/\s*/g, "/")
    .replace(/GOALKEEPER/g, "GK")
    .replace(/STRIKER/g, "ST")
    .replace(/DEFENSIVE MIDFIELDER/g, "DM")
    .replace(/ATTACKING MIDFIELDER/g, "AM")
    .replace(/MIDFIELDER/g, "M")
    .replace(/DEFENDER/g, "D")
    .replace(/WING[- ]BACK/g, "WB")
    .replace(/CENT(RE|ER)/g, "C")
    .replace(/LEFT/g, "L")
    .replace(/RIGHT/g, "R")
    .replace(/\(([RL C,]+)\)/g, (_, s) => "(" + s.replace(/[ ,]/g, "") + ")");
  const expanded = text.replace(
    /\b(D|M|AM)\/(WB|AM|M)\s*(\([RLC]+\))/g,
    "$1 $3/$2 $3",
  );
  for (const [, base, bracket, compact] of expanded.matchAll(
    /\b(GK|WB|DM|AM|ST|CF|CM|CB|FB|LW|RW|D|M)(?:\s*\(([RLC]+)\)|([RLC]+))?(?!\w)/g,
  )) {
    const side = bracket || compact || "";
    const wide = /[RL]/.test(side);
    if (["D", "M", "AM"].includes(base)) {
      if (wide) found.add(base === "D" ? "FB" : "W");
      if (!wide || side.includes("C"))
        found.add(base === "D" ? "CB" : base === "M" ? "CM" : "AM");
    } else
      found.add(
        base === "CF" ? "ST" : base.endsWith("W") ? "W" : (base as Role),
      );
  }
  return [...found];
}
export function quality(fields: Values) {
  let best: { role: string; score: number | null; coverage: number } = {
    role: "",
    score: null,
    coverage: 0,
  };
  for (const role of roles(fields.Position)) {
    let total = 0,
      known = 0,
      sum = 0,
      core = 0;
    weights[role].forEach((keys, i) => {
      const weight = i === 0 ? 2 : 1;
      for (const k of keys) {
        total += weight;
        if (!/^([1-9]|1\d|20)$/.test(fields[k])) continue;
        known += weight;
        if (!i) core++;
        sum += weight * (Number(fields[k]) - 1);
      }
    });
    const coverage = Math.round((100 * known) / total);
    const score =
      core >= 3 && known / total >= 0.7
        ? Math.round((100 * sum) / (19 * known))
        : null;
    if (
      (score ?? -1) > (best.score ?? -1) ||
      (score === best.score && coverage > best.coverage)
    )
      best = { role, score, coverage };
  }
  return best;
}
