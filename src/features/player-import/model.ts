export type Values = Record<string, string>;
export type Row = {
  values: Values;
  raw: Values;
  flags: string[];
  conflicts: Record<string, string[]>;
};
export function recordOf(values: Values = {}): Row {
  return { values, raw: { ...values }, flags: [], conflicts: {} };
}
export const groups = [
  "Crossing|Dribbling|Finishing|First Touch|Heading|Long Shots|Marking|Passing|Tackling|Technique|Corners|Free Kick Taking|Long Throws|Penalty Taking",
  "Aggression|Anticipation|Bravery|Composure|Concentration|Decisions|Determination|Flair|Leadership|Off The Ball|Positioning|Teamwork|Vision|Work Rate",
  "Acceleration|Agility|Balance|Jumping Reach|Natural Fitness|Pace|Stamina|Strength",
  "Aerial Reach|Command Of Area|Communication|Eccentricity|Handling|Kicking|One On Ones|Punching (Tendency)|Reflexes|Rushing Out (Tendency)|Throwing",
].map((s) => s.split("|"));
export const attributes = groups.flat();
export const clean = (s = "") =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\d]/gu, "");
export function valid(k: string, s: string) {
  if (k === "Player")
    return s.length <= 150 && !/…|\.\.\./.test(s) && /\p{L}.*\p{L}/u.test(s);
  if (!s) return true;
  if (attributes.includes(k)) return /^([1-9]|1\d|20)$/.test(s);
  if (["Ability", "Potential"].includes(k))
    return /^(?:[0-4](?:\.[05])?|5(?:\.0)?)$/.test(s);
  if (["Training Rating", "Avg Rat", "Form"].includes(k))
    return /^\d{1,2}(\.\d{1,2})?$/.test(s) && +s >= 1 && +s <= 10;
  if (k === "Morale" && /\s\p{L}$/u.test(s)) return false;
  if (k === "Position" && !/\p{L}/u.test(s)) return false;
  if (k === "Picked")
    return /^(?:S\d+|(?:GK|D|WB|DM|M|AM|ST|DC|DL|DR|MC|AML|AMR|AMC)(?:\s*\([RLC]+\))?)$/.test(
      s,
    );
  if (k === "Apps") return /^\d+(?:\s*\(\d+\))?$/.test(s);
  if (k === "Height")
    return /^([3-8]'([0-9]|1[01])"|[12][0-9]{2} ?cm|[12][.][0-9]{1,2} ?m)$/.test(
      s,
    );
  if (k === "Age") return /^\d{2}$/.test(s) && +s >= 13 && +s <= 65;
  if (
    [
      "Starts",
      "Goals",
      "Assists",
      "Caps",
      "International goals",
      "Number",
      "Traits",
      "Career apps",
      "Career goals",
    ].includes(k)
  )
    return /^\d{1,4}$/.test(s);
  if (["xG", "xA"].includes(k)) return /^\d+(\.\d+)?$/.test(s);
  if (k === "Goalkeeper Rating") return /^(10|[1-9])\s*\/\s*10$/.test(s);
  if (["Wage", "Wage After Tax", "Value"].includes(k))
    return /^[£€$]\s*\d[\d.,]*[KMB]?(?:\s*p\/[wmy])?$/i.test(s);
  if (["Born", "Expires"].includes(k)) {
    const [d, m, y] = s.split("/").map(Number);
    const date = new Date(Date.UTC(y, m - 1, d));
    return (
      /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(s) &&
      date.getUTCDate() === d &&
      date.getUTCMonth() === m - 1
    );
  }
  return s.length <= 150 && !/\.\.\.|…/.test(s);
}
export function candidates<T extends Values>(name: string, players: T[]) {
  const last = (n: string) => clean(n.split(/[.\s]+/).pop());
  // A single OCR substitution, insertion or deletion is a prompt, never a match.
  function near(a: string, b: string) {
    if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1)
      return false;
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    return (
      a.slice(i + Number(a.length >= b.length)) ===
      b.slice(i + Number(b.length >= a.length))
    );
  }
  return players.filter(
    (p) =>
      clean(p.Player) === clean(name) ||
      last(p.Player) === last(name) ||
      near(clean(p.Player), clean(name)),
  );
}
function equivalent(k: string, a: string, b: string) {
  if (k === "Player")
    return (
      a.toLowerCase().replace(/[.\s]/g, "") ===
      b.toLowerCase().replace(/[.\s]/g, "")
    );
  if (k === "Position" || k === "Picked")
    return positionText(a) === positionText(b);
  return a === b;
}
export function merge(a: Row, b: Row): Row {
  const out = structuredClone(a);
  for (const [k, v] of Object.entries(b.values)) {
    const old = a.values[k];
    if (v && old && !equivalent(k, old, v))
      out.conflicts[k] = [...new Set([...(out.conflicts[k] || [old]), v])];
    else if (!old) {
      out.values[k] = v;
      out.raw[k] = b.raw[k];
    }
  }
  out.flags = [
    ...new Set([...a.flags, ...b.flags, ...Object.keys(out.conflicts)]),
  ];
  return out;
}
// A suggestion must be unique in both directions, and in the same row.
// Constant columns (often xG and xA) provide no identity evidence.
export function align(left: Row[], right: Row[]) {
  const none = left.map(() => -1);
  if (left.length !== right.length) return none;
  const varies = (rows: Row[], k: string) =>
    new Set(rows.map((r) => r.values[k]).filter(Boolean)).size > 1;
  const keys = Object.keys(left[0]?.values || {}).filter(
    (k) => varies(left, k) && varies(right, k),
  );
  function agrees(a: Row, b: Row) {
    const common = Object.keys(a.values).filter(
      (k) => a.values[k] && b.values[k],
    );
    if (common.some((k) => !equivalent(k, a.values[k], b.values[k])))
      return false;
    const signal = common.filter(
      (k) =>
        keys.includes(k) &&
        valid(k, a.values[k]) &&
        valid(k, b.values[k]) &&
        !a.conflicts[k] &&
        !b.conflicts[k] &&
        !a.flags.includes(k) &&
        !b.flags.includes(k),
    );
    return signal.includes("Player") || signal.length >= 3;
  }
  const result = left.map((l, i) =>
    agrees(l, right[i]) &&
    right.filter((r) => agrees(l, r)).length === 1 &&
    left.filter((a) => agrees(a, right[i])).length === 1
      ? i
      : -1,
  );
  return result.includes(-1) ? none : result;
}

export function positionText(text: string) {
  return text
    .toUpperCase()
    .trim()
    .replace(/\s*\(\s*([RLC]+)\s*\)/g, " ($1)")
    .replace(/\s*\/\s*/g, "/");
}
export function automatic(row: Row, players: { id: string; fields: Values }[]) {
  const v = row.values;
  const options = candidates(
    v.Player || "",
    players.map((p) => p.fields),
  );
  if (!options.length) return "new";
  const p = options[0];
  if (
    options.length !== 1 ||
    row.flags.includes("Player") ||
    row.conflicts.Player ||
    !equivalent("Player", p.Player, v.Player || "") ||
    ["Born", "Nation", "Age"].some(
      (k) => p[k] && v[k] && clean(p[k]) !== clean(v[k]),
    )
  )
    return "";
  return players.find((item) => item.fields === p)!.id;
}
