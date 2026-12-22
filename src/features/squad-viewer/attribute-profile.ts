import { clean, groups } from "../player-import/model.ts";
import { attributeValue, weakerFoot } from "../player-ratings/rca.ts";

export type AttributeProfile = {
  attributes: Record<string, string>;
  preferredFoot: string;
  weakFoot: string;
};

const names = [...new Set(groups.flat())];
const fieldNames = new Map(names.map((name) => [clean(name), name]));
function attributeName(line: string) {
  const key = clean(line);
  const exact = fieldNames.get(key);
  if (exact) return exact;
  // Apple Live Text occasionally substitutes one character in an attribute label
  // (for example, "Grossing" for "Crossing"). Only accept an unambiguous,
  // one-character OCR error on labels long enough to avoid weak short matches.
  if (key.length < 6) return "";
  const close = names.filter((name) => {
    const candidate = clean(name);
    if (Math.abs(candidate.length - key.length) > 1) return false;
    let i = 0;
    let j = 0;
    let edits = 0;
    while (i < key.length && j < candidate.length) {
      if (key[i] === candidate[j]) { i++; j++; continue; }
      if (++edits > 1) return false;
      if (key.length >= candidate.length) i++;
      if (candidate.length >= key.length) j++;
    }
    if (i < key.length || j < candidate.length) edits++;
    return edits <= 1;
  });
  return close.length === 1 ? close[0] : "";
}
const preferred = "Preferred Foot";
const weak = "Weak Foot";
const left = "Left Foot";
const right = "Right Foot";
const aliases = {
  "Preferred Foot": preferred, "Preferred Feet": preferred, "Weak Foot": weak, "Weaker Foot": weak,
  "Left Foot": left, "Right Foot": right, "Free Kicks": "Free Kick Taking", Penalties: "Penalty Taking",
  "One v Ones": "One On Ones", "1 on 1s": "One On Ones", "1v1s": "One On Ones",
  "Command of the Area": "Command Of Area", Punching: "Punching (Tendency)", "Tendency to Punch": "Punching (Tendency)",
  "Rushing Out": "Rushing Out (Tendency)", "Tendency to Rush Out": "Rushing Out (Tendency)",
};
for (const [alias, target] of Object.entries(aliases)) fieldNames.set(clean(alias), target);

const attributeLabels = [...names, ...Object.keys(aliases).filter((key) => !/Foot|Feet/.test(key))];
const labelPattern = attributeLabels.sort((a, b) => b.length - a.length)
  .map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
const unknownValue = /^(?:[-–—]+|\?|N\/A)$/i;
const footDescription = /^(?:Very Weak|Weak|Reasonable|Fairly Strong|Strong|Very Strong)$/i;
const numberPattern = String.raw`\d+(?:\s*[-–]\s*\d+)?`;
const slotPattern = String.raw`(?:${numberPattern}|[-–—]+|\?|N/A)`;
const inlineAttributes = new RegExp(`(?:${labelPattern})(?:\\s*[:=]\\s*|\\s+)${slotPattern}`, "gi");
const preferredValue = /^(?:Left(?: Only)?|Right(?: Only)?|Either|Both)$/i;

export function normalizeProfile(profile: unknown): AttributeProfile {
  if (!profile || typeof profile !== "object" || Array.isArray(profile)) throw new Error("Invalid attributes");
  const { attributes, preferredFoot = "", weakFoot = "" } = profile as AttributeProfile;
  if (!attributes || typeof attributes !== "object" || Array.isArray(attributes)) throw new Error("Invalid attributes");
  const normalized = new Map<string, string>();
  const conflicts = new Set<string>();
  for (const [label, raw] of Object.entries(attributes)) {
    const name = fieldNames.get(clean(label));
    const value = typeof raw === "string" ? raw.trim() : "";
    if (!name || !names.includes(name) || !attributeValue(value)) continue;
    if (normalized.has(name) && normalized.get(name) !== value) conflicts.add(name);
    normalized.set(name, value);
  }
  return {
    attributes: Object.fromEntries([...normalized].filter(([name]) => !conflicts.has(name))),
    preferredFoot: typeof preferredFoot === "string" && preferredValue.test(preferredFoot.trim()) ? canonicalFoot(preferredFoot) : "",
    weakFoot: typeof weakFoot === "string" && weakerFoot(weakFoot.trim()) !== undefined ? canonicalFoot(weakFoot) : "",
  };
}

function canonicalFoot(value: string) {
  return value.trim().replace(/\s+Foot$/i, "").toLowerCase().replace(/\b\w/g, (char) => char.toUpperCase());
}

function tokens(line: string) {
  const direct = fieldNames.get(clean(line));
  if (direct) return { field: direct, value: "" };
  const match = line.match(new RegExp(`^(.*?)(?:\\s*[:=]\\s*|\\s+)(${slotPattern}|(?:Very Weak|Weak|Reasonable|Fairly Strong|Strong|Very Strong|Left(?: Only)?|Right(?: Only)?|Either|Both)(?: Foot)?)$`, "i"));
  if (match) {
    const field = fieldNames.get(clean(match[1]));
    if (field) return { field, value: match[2] };
  }
  return { field: "", value: line };
}

const detachedGroups = [
  // Apple Live Text can emit the Technical labels first, then unrelated profile
  // text, then the aligned number column. End at the next attribute section.
  { heading: "Technical", boundary: /^(?:Mental|Physical|Goalkeeping|Info|Season Stats|Career Stats)\b/i },
  { heading: "Mental", boundary: /^(?:Physical|Goalkeeping|Info|Season Stats|Career Stats)\b/i },
  { heading: "Physical", boundary: /^(?:(?:Goalkeeper Rating\s*)?\d+\s*\/\s*10|Aerial Reach|Left Foot|Right Foot|Info|Season Stats|Career Stats)\b/i },
];

export function pairAttributeBlocks(lines: string[], conflicts = new Set<string>()) {
  // Live Text sometimes joins adjacent labels on one line (for example,
  // "Positioning Teamwork"). Split only a unique sequence of known labels.
  function joinedLabels(line: string): string[] | undefined {
    const key = clean(line);
    const matches: string[][] = [];
    function visit(offset: number, found: string[]) {
      if (matches.length > 1) return;
      if (offset === key.length) {
        if (found.length > 1) matches.push(found);
        return;
      }
      for (const name of names) {
        const part = clean(name);
        if (key.startsWith(part, offset)) visit(offset + part.length, [...found, name]);
      }
    }
    visit(0, []);
    return matches.length === 1 ? matches[0] : undefined;
  }
  const paired = lines.flatMap((line) => joinedLabels(line) ?? [line]);
  for (const [group, { heading, boundary }] of detachedGroups.entries()) {
    const start = paired.findIndex((line) => [heading.toLowerCase(), heading.toLowerCase() + "attributes"].includes(clean(line)));
    if (start < 0) continue;
    const names = groups[group];
    const labels: number[] = [];
    let cursor = start + 1;
    while (cursor < paired.length && labels.length < names.length) {
      const label = clean(paired[cursor]);
      if (attributeName(paired[cursor]) === names[labels.length]) labels.push(cursor);
      else if (group !== 0 || label !== "setpieces") break;
      cursor++;
    }
    if (labels.length !== names.length) continue;

    const limit = paired.findIndex((line, index) => index >= cursor && boundary.test(line));
    const end = limit < 0 ? paired.length : limit;
    let runStart = cursor;
    let stackStart = -1;
    let stackEnd = -1;
    for (let index = cursor; index < end; index++) {
      if (group === 2 && stackEnd >= 0 && /^Goalkeeping\b/i.test(paired[index])) break;
      if (!attributeValue(paired[index]) && !unknownValue.test(paired[index])) runStart = index + 1;
      else if (index - runStart + 1 >= names.length) {
        stackStart = runStart;
        stackEnd = index + 1;
      }
    }
    if (stackEnd < 0) continue;
    const stack = paired.slice(stackStart, stackEnd);
    const extra = stack.length - names.length;
    // Live Text can read the yellow markers as a run of 7s before a
    // complete column. Keep mixed prefixes and longer runs for review.
    const singleMarker = extra === 1 && /^[1-7]$/.test(stack[0]);
    const repeatedMarkers = extra === 3 && stack.slice(0, extra).every((value) => value === "7") &&
      stack[extra] !== "7";
    const values = extra === 0 || singleMarker || repeatedMarkers ? stack.slice(extra) : [];
    if (!values.length) {
      names.forEach((name) => conflicts.add(name));
      continue;
    }
    labels.forEach((line, index) => { paired[line] = `${names[index]} ${values[index]}`; });
  }
  return paired;
}

export function parseAttributes(text: string) {
  const profile: AttributeProfile = { attributes: {}, preferredFoot: "", weakFoot: "" };
  const values = new Map<string, string>();
  const conflicts = new Set<string>();
  const lines = text.normalize("NFKC").split(/\r?\n|[\t|]+/).map((line) =>
    line.replace(/[■#↑↓▲▼★☆*\p{Script=Han}く]/gu, " ").replace(/^[([{]+|[)\]}]+$/g, "").trim().replace(/\s+/g, " "),
  ).filter((line) => line && line !== "V");
  const parts = pairAttributeBlocks(lines, conflicts).flatMap((line) => {
    const entries = line.match(inlineAttributes);
    if (entries && entries.length > 1 && clean(entries.join("")) === clean(line)) return entries;
    return [line];
  }).map(tokens);

  let afterTraits = false;
  function record(field: string, value: string) {
    const previous = values.get(field);
    if (unknownValue.test(value)) return;
    // A few profiles repeat attribute-like words as trait names near the footer
    // (for example, a displayed "Pace 20"). Preserve the earlier screen value.
    if (previous !== undefined && afterTraits && names.includes(field)) return;
    if (previous !== undefined && clean(previous) !== clean(value)) conflicts.add(field);
    values.set(field, value);
  }

  for (let i = 0; i < parts.length;) {
    const { field, value } = parts[i];
    if (!field || value) {
      if (!field && /\btraits?\b/i.test(value)) afterTraits = true;
      if (field) record(field, value);
      i++;
      continue;
    }
    // Foot labels can sit between attribute labels in a row-wise read. Handle
    // them separately so they don't make the adjacent numeric pairs ambiguous.
    if ([preferred, weak, left, right].includes(field)) {
      i++;
      continue;
    }
    // Apple OCR sometimes reads a whole column of names before the number column.
    let end = i;
    while (parts[end]?.field && !parts[end].value) end++;
    let next = end;
    while (parts[next] && !parts[next].field &&
      (unknownValue.test(parts[next].value) || /^\d+(?:\s*[-–]\s*\d+)?$/.test(parts[next].value))) next++;
    if (end - i === next - end) {
      for (let j = i; j < end; j++) record(parts[j].field, parts[end + j - i].value);
    } else if (end - i === 1 && next - end === 2 && parts[end].value === "7" &&
      /^\d+(?:\s*[-–]\s*\d+)?$/.test(parts[end + 1].value)) {
      // A stray 7 can appear immediately before a field's real value in a
      // row-wise three-column read. Keep the following value with the label.
      record(parts[i].field, parts[end + 1].value);
    } else if (next > end) {
      // Keep ambiguous OCR number runs visible for manual correction instead
      // of silently omitting the affected label or shifting its value.
      for (let j = i; j < end; j++) conflicts.add(parts[j].field);
    }
    i = next;
  }

  // When Apple emits both foot labels before their descriptions, collect the
  // first two foot ratings that follow the labels, even if other columns sit
  // between the labels and those descriptions.
  const leftLabel = lines.findIndex((line) => clean(line) === clean(left));
  const rightLabel = lines.findIndex((line) => clean(line) === clean(right));
  if (leftLabel >= 0 && rightLabel >= 0) {
    const afterLabels = Math.max(leftLabel, rightLabel) + 1;
    const ratings = lines.slice(afterLabels).filter((line) => footDescription.test(line));
    if (ratings[0] && !values.has(left)) values.set(left, ratings[0]);
    if (ratings[1] && !values.has(right)) values.set(right, ratings[1]);
  }

  for (const name of names) {
    const value = values.get(name);
    if (value && attributeValue(value) && !conflicts.has(name)) profile.attributes[name] = value;
  }
  const foot = (name: string) => conflicts.has(name) ? "" : canonicalFoot(values.get(name) ?? "");
  profile.preferredFoot = foot(preferred);
  profile.weakFoot = foot(weak);
  const leftRating = weakerFoot(foot(left));
  const rightRating = weakerFoot(foot(right));
  if (!profile.preferredFoot && leftRating !== undefined && rightRating !== undefined) {
    profile.preferredFoot = leftRating === rightRating ? "Either" : leftRating > rightRating ? "Left" : "Right";
  }
  if (!profile.weakFoot && !conflicts.has(weak)) {
    if (/^Left/i.test(profile.preferredFoot)) profile.weakFoot = foot(right);
    else if (/^Right/i.test(profile.preferredFoot)) profile.weakFoot = foot(left);
    else if (leftRating !== undefined && rightRating !== undefined) {
      profile.weakFoot = foot(leftRating <= rightRating ? left : right);
    }
  }
  return { profile, conflicts: [...conflicts] };
}

export const goalkeeperAttributes = [
  "Aerial Reach", "Command Of Area", "Communication", "Eccentricity", "First Touch", "Handling", "Kicking",
  "One On Ones", "Passing", "Punching (Tendency)", "Reflexes", "Rushing Out (Tendency)", "Technique", "Throwing",
];

export function displayedAttributeSections(position: string) {
  return position === "GK" ? [goalkeeperAttributes, groups[1], groups[2]] : groups.slice(0, 3);
}
