import { clean, positionText, valid } from "../player-import/model.ts";
import { transferValuePounds } from "./transfer-value.ts";

export const positions = ["GK", "D (C)", "D (R)", "D (L)", "WB (R)", "WB (L)", "DM", "M (C)", "M (L)", "M (R)", "AM (R)", "AM (C)", "AM (L)", "ST (C)"];
const picked = [...positions.filter((p) => !p.startsWith("WB") && p !== "M (C)"), ...Array.from({ length: 9 }, (_, i) => "S" + (i + 1))];
const badges = ["Res", "Prm", "Set", "Wnt", "Sus", "Slt", "Inj", "Loa", "Trn"];
export const personalities = ["Balanced", "Professional", "Fairly Professional", "Model Professional", "Fairly Determined", "Determined", "Spirited", "Ambitious", "Fairly Ambitious", "Very Ambitious", "Perfectionist", "Resolute", "Model Citizen", "Driven", "Iron Willed", "Fickle", "Mercenary", "Jovial", "Light-Hearted", "Resilient", "Realist", "Leader", "Charismatic Leader", "Born Leader", "Fairly Loyal", "Loyal", "Very Loyal", "Devoted", "Unambitious", "Casual", "Slack", "Temperamental", "Honest", "Sporting", "Fairly Sporting", "Unsporting", "Very Unsporting", "Easily Discouraged", "Low Determination", "Low Self-Belief", "Spineless"];
export const morale = ["Perfect", "Superb", "Excellent", "Extremely Good", "Very Good", "Really Good", "Good", "Quite Good", "Okay", "Fairly Poor", "Poor", "Very Poor", "Abysmal"];
export const fields = {
  name: "Player Name", picked: "Picked", info: "Info", nation: "Nation", age: "Age",
  position: "Position", starts: "Starts", xg: "xG", xa: "xA", personality: "Personality",
  training: "Training Rating", morale: "Morale", ability: "Ability", potential: "Potential", wage: "Wage",
};
export type Field = keyof typeof fields;
export const columns = Object.keys(fields) as Field[];
export type Values = Record<Field, string>;
export const shortlistFields = { bestRole: "Best Role", height: "Height", transferValue: "Transfer Value" } as const;
export type ShortlistField = keyof typeof shortlistFields;
export type Draft = {
  values: Values;
  notes: Partial<Record<Field, string>>;
  shortlist?: Record<ShortlistField, string>;
};
export const empty = (): Values => ({
  name: "", picked: "", info: "", nation: "", age: "", position: "", starts: "0",
  xg: "0", xa: "0", personality: "", training: "", morale: "", ability: "", potential: "", wage: "",
});
const integer = /^\d+$/;
const decimal = /^\d+(?:\.\d{2})?$/;
const rating = /^\d{1,2}\.\d{2}$/;
const wage = /£\s*\d[\d,]*(?:\.\d+)?\s*[KMB]?\s*p\/w\b/i;
const label = (value: string, options: string[]) => options.find((option) => clean(option) === clean(value));
const nations = new Set(["England", "Scotland", "Wales", "Northern Ireland", "Kosovo", "Gibraltar",
  "Cape Verde", "Czech Republic", "Ivory Coast", "DR Congo", "Congo DR", "Republic of Ireland",
  "Holland", "South Korea", "North Korea", "USA", "United States of America", "UAE", "Turkey",
  "Macau", "Chinese Taipei", "Tahiti", "East Timor", "Swaziland", "Zaire", "Burma",
  "St. Kitts & Nevis", "St. Vincent & the Grenadines", "São Tomé and Príncipe",
].map(clean));
const regions = new Intl.DisplayNames("en", { type: "region", fallback: "none" });
for (const first of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") {
  for (const second of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") {
    const name = regions.of(first + second);
    if (name) nations.add(clean(name));
  }
}
const flagless = (value: string) => value.replace(/^E\s+(?=\p{L})/u, "");
const strip = (value: string) => value
  .replace(/[\p{Script=Han}く■★☆*#↑↓]/gu, " ")
  .replace(/(?:^|\s)V(?=\s|$)/g, " ")
  .replace(/\s+/g, " ").trim();
const position = (value: string) => {
  const canonical = positionText(value);
  return canonical === "ST" ? "ST (C)" : positions.includes(canonical) ? canonical : "";
};

function numbers(text: string[], draft: Draft) {
  const { values, notes } = draft;
  const tokens = text.flatMap((line) => line.split(" ").filter(Boolean));
  if (tokens.length && integer.test(tokens[0])) values.starts = tokens.shift()!;
  if (tokens.length) values.xg = tokens[0];
  if (tokens.length > 1) values.xa = tokens[1];
  if (tokens.length === 1 && Number(values.xg) !== 0) {
    notes.xg = notes.xa = "One expected-stat value was visible. Check whether it belongs to xG or xA.";
  }
  if (tokens.length > 2) notes.xa = "Extra statistics were read. Check Starts, xG and xA.";
}

function tableLines(block: string) {
  const lines = block.split(/\r?\n/).map(strip).filter(Boolean);
  const header = lines.findIndex((line) => /^training rating(?:\s|$)/i.test(line));
  if (header < 0) return lines;
  return lines.slice(header + 1).filter((line) => !/^(?:Morale|Ability|Potential|Wage(?: After Tax)?)$/i.test(line));
}

type Anchor = { index: number; afterPosition: number; age: string; position: string; starts: string[] };

function readPosition(line: string) {
  const parts = line.match(/^([A-Z]+(?:\s*\([RCL]\))?)(?:\s+([\d. ]+))?$/i);
  return { code: parts ? position(parts[1]) : "", starts: parts?.[2] ? [parts[2]] : [] };
}

function anchors(lines: string[], right: boolean) {
  const result: Anchor[] = [];
  for (let index = 0; index < lines.length; index++) {
    const match = lines[index].match(/^(\d{1,3})\s*(.*)$/);
    if (!match) continue;
    const { code, starts } = readPosition(match[2] || lines[index + 1] || "");
    if (code) result.push({ index, afterPosition: index + (match[2] ? 1 : 2), age: match[1], position: code, starts });
  }
  if (right) return result;

  // A personality/rating pair can delimit a left row even when its age or position is missing.
  let start = 0;
  for (let end = 1; end < lines.length; end++) {
    if (!trainingLine(lines, end)) continue;
    const segment = lines.slice(start, end - 1);
    if (segment.length >= 2 && !result.some(({ index }) => index >= start && index < end)) {
      const lastText = segment.map((line) => !/^[\d. ]+$/.test(line)).lastIndexOf(true);
      const fallback = readPosition(segment[lastText] ?? "");
      const ageIndex = segment.findIndex((line, i) => i >= 1 && /^\d{1,3}$/.test(line));
      if (fallback.code && lastText >= 2) {
        result.push({ index: start + lastText, afterPosition: start + lastText + 1, age: "", position: fallback.code, starts: fallback.starts });
      } else if (ageIndex >= 1) {
        const next = segment[ageIndex + 1] ?? "";
        const unusual = /^\p{L}/u.test(next) ? next : "";
        result.push({ index: start + ageIndex, afterPosition: start + ageIndex + (unusual ? 2 : 1), age: segment[ageIndex], position: unusual, starts: [] });
      } else if (lastText >= 1) {
        result.push({ index: start + lastText + 1, afterPosition: start + lastText + 1, age: "", position: "", starts: [] });
      }
    }
    start = end + 1;
  }
  return result.sort((a, b) => a.index - b.index);
}

function trainingLine(lines: string[], index: number) {
  const preceding = lines[index - 1] ?? "";
  return (rating.test(lines[index]) && /\p{L}/u.test(preceding)) ||
    (!!label(preceding, personalities) && /^\d+(?:\.\d+)?$/.test(lines[index]));
}

function read(block: string, right: boolean) {
  const lines = tableLines(block);
  let boundary = 0;
  const found = anchors(lines, right);
  return found.map((anchor, i): Draft => {
    const values = { ...empty(), age: anchor.age, position: anchor.position };
    const notes: Draft["notes"] = {};
    const limit = found[i + 1]?.index ?? lines.length;
    const first = anchor.afterPosition;
    const body = lines.slice(first, limit);
    const training = body.findIndex((_, index) => trainingLine(body, index));
    const known = body.findIndex((line) => label(line, personalities));
    const personality = training >= 0 ? training - 1 : known;
    if (personality >= 0) values.personality = label(body[personality], personalities) ?? body[personality];
    if (training >= 0) values.training = body[training];
    const firstWord = body.findIndex((line) => !/^[\d. ]+$/.test(line));
    const stats = body.slice(0, personality >= 0 ? personality : firstWord >= 0 ? firstWord : body.length);
    numbers([...anchor.starts, ...stats.filter((line) => /^[\d. ]+$/.test(line))], { values, notes });

    if (right) {
      const tail = body.slice(Math.max(training, personality) + 1).join(" ");
      const pay = tail.match(wage);
      if (pay) values.wage = pay[0].replace(/^£\s*/, "£").replace(/\s*p\/w$/i, " p/w");
      const words = tail.split("£")[0].trim();
      values.morale = /^Extremely G\b/i.test(words) ? "Extremely Good" :
        [...morale].sort((a, b) => b.length - a.length).find((option) => new RegExp("^" + option + "(?: |$)", "i").test(words)) ?? "";
    } else {
      const identity = lines.slice(boundary, anchor.index);
      boundary = first + Math.max(training, personality, stats.length - 1) + 1;
      const slot = positionText(identity[0] || "");
      if (picked.includes(slot)) {
        values.picked = slot;
        identity.shift();
      }
      const badge = label(identity[0] || "", badges) ?? (/^sit$/i.test(identity[0] || "") ? "Slt" : "");
      if (badge) {
        values.info = badge;
        identity.shift();
      }
      if (identity.length === 1 && nations.has(clean(flagless(identity[0])))) {
        values.nation = flagless(identity[0]);
      } else {
        values.name = identity[0] ?? "";
        values.nation = flagless(identity[1] ?? "");
      }
      if (identity.length > 2) notes.name = "Extra text was read before the age. Check the player and nation.";
    }
    return { values, notes };
  });
}

const overlap = ["age", "position", "starts", "personality", "training"] as const;

function mergePair(left: Draft[], right: Draft[]) {
  const consumed = new Set<number>();
  const matches = left.map(({ values }) => {
    const scored = right.map((row, index) => ({
      index,
      score: overlap.filter((field) => values[field] && clean(values[field]) === clean(row.values[field])).length,
    })).filter(({ score }) => score >= 4).sort((a, b) => b.score - a.score);
    return scored.filter(({ score }) => score === scored[0]?.score);
  });
  let previous = -1;
  left.forEach((row, index) => {
    const candidates = matches[index];
    const single = candidates[0];
    const unique = candidates.length === 1 && matches.filter((items) => items.some((item) => item.index === single.index)).length === 1;
    const sameRow = left.length === right.length ? candidates.find((item) => item.index === index && item.score === 5) : undefined;
    const match = unique ? single : sameRow;
    if (!match || match.index <= previous || consumed.has(match.index)) {
      row.notes.morale = "No reliable match in the right screenshot. Check morale and wage.";
      return;
    }
    previous = match.index;
    consumed.add(match.index);
    const other = right[match.index];
    for (const field of ["morale", "wage", "xg", "xa"] as const) {
      if (!row.values[field] || (["xg", "xa"].includes(field) && row.values[field] === "0")) row.values[field] = other.values[field];
      else if (other.values[field] && other.values[field] !== "0" && row.values[field] !== other.values[field]) row.notes[field] = "The screenshots show different values.";
      row.notes[field] ??= other.notes[field];
    }
    for (const field of overlap) {
      if (row.values[field] !== other.values[field]) row.notes[field] = "The screenshots show different values. Check both copies.";
    }
  });
  return right.length - consumed.size;
}

const shortlistHeader = /^\s*(?:Inf\s+)?Player\s+Rec\s+Best Pos\s+Best Role\s+Age\s+Club\s+Nat\s+Height\s+World Reputation\s+Transfer Value\s+Wage\b/i;
const shortlistRow = /^([\p{L}\p{M}][\p{L}\p{M} .’'\-]+)\n(?:\(?[A-F][+-]?\)?\n)?((?:GK|DM|D|WB|M|AM|ST)(?: *\( *[RCL]+ *\))?)[ \n]+([A-Z][A-Z0-9]{0,5})[ \n]+(\d{2})(?=\n| |$)/gmu;

export function shortlistIssue(field: ShortlistField, value: string) {
  if (!value) return "Missing value";
  const validValue = field === "transferValue" ? transferValuePounds(value) !== undefined
    : field === "height" ? valid("Height", value) : /^[A-Z][A-Z0-9]{0,5}$/.test(value);
  return validValue ? "" : "Unusual value";
}

function readShortlist(body: string): Draft[] {
  const text = body.normalize("NFKC").split(/\r?\n/).map((line) => line.trim().replace(/\s+/g, " "))
    .filter(Boolean).join("\n");
  const matches = [...text.matchAll(shortlistRow)];
  return matches.map((match, index) => {
    const [, name, pos, bestRole, age] = match;
    const tail = text.slice(match.index + match[0].length, matches[index + 1]?.index);
    const lines = tail.split("\n").map((line) => line.trim());
    const pay = lines.map((line) => line.match(wage)?.[0]).find(Boolean) ?? "";
    const height = lines.map((line) => line.replace(/[’′]/g, "'").replace(/[”″]/g, '"')
      .replace(/^([3-8])([0-9]|1[01])"$/, "$1'$2\"").replace(/'O"$/i, "'0\""))
      .find((line) => line && valid("Height", line)) ?? "";
    const transferValue = lines.map((line) => line.replace(/(?<=[£\d])O(?=[\dKMB])/gi, "0").replace(/\s/g, ""))
      .find((line) => transferValuePounds(line) !== undefined) ?? "";
    return {
      values: {
        ...empty(), name, age, position: position(pos) || positionText(pos),
        starts: "", xg: "", xa: "",
        wage: pay.replace(/^£\s*/, "£").replace(/\s*p\/w$/i, " p/w"),
      },
      notes: {},
      shortlist: { bestRole, height, transferValue },
    };
  });
}

export function parseSquad(input: string) {
  const blocks = input.split(/^\s*===NEXT===\s*$/m).filter((part) => part.trim());
  const rows: Draft[] = [];
  let unmatched = 0;
  for (let i = 0; i < blocks.length;) {
    const header = blocks[i].match(shortlistHeader);
    if (header) {
      rows.push(...readShortlist(blocks[i].slice(header[0].length)));
      i++;
      continue;
    }
    const left = read(blocks[i], false);
    const next = blocks[i + 1];
    const hasRight = next && !shortlistHeader.test(next);
    const right = hasRight ? read(next, true) : [];
    unmatched += mergePair(left, right);
    rows.push(...left);
    i += hasRight ? 2 : 1;
  }
  return { rows, unmatched };
}

export function issue(field: Field, value: string) {
  const optional = ["picked", "info"].includes(field);
  if (!value) return optional ? "" : "Missing value";
  const rules: Partial<Record<Field, boolean>> = {
    name: valid("Player", value) && /^[\p{L}\p{M} .’'\-]+$/u.test(value),
    picked: picked.includes(value), info: badges.includes(value),
    nation: nations.has(clean(value)),
    age: integer.test(value) && +value >= 14 && +value <= 45,
    position: positions.includes(value), starts: integer.test(value) && +value <= 60,
    xg: decimal.test(value), xa: decimal.test(value),
    personality: !!label(value, personalities), morale: !!label(value, morale),
    training: rating.test(value) && +value <= 10,
    wage: wage.exec(value)?.[0] === value,
    ability: valid("Ability", value), potential: valid("Potential", value),
  };
  return rules[field] ? "" : "Unusual value";
}

export const wageAmount = (value: string) => {
  const number = Number(value.match(/[\d,.]+/)?.[0].replace(/,/g, ""));
  const unit = value.match(/[KMB](?=\s*p\/w)/i)?.[0].toUpperCase();
  return number * ({ K: 1e3, M: 1e6, B: 1e9 }[unit ?? ""] ?? 1);
};
