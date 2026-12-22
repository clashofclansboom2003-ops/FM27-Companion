import { clean, groups } from "../player-import/model.ts";
import { attributeValue, weakerFoot } from "../player-ratings/rca.ts";

export type AttributeProfile = {
  attributes: Record<string, string>;
  preferredFoot: string;
  weakFoot: string;
};

const names = [...new Set(groups.flat())];
const fieldNames = new Map(names.map((name) => [clean(name), name]));
const preferred = "Preferred Foot";
const weak = "Weak Foot";
const left = "Left Foot";
const right = "Right Foot";
for (const [alias, target] of Object.entries({
  "Preferred Foot": preferred, "Preferred Feet": preferred, "Weak Foot": weak, "Weaker Foot": weak,
  "Left Foot": left, "Right Foot": right, "Free Kicks": "Free Kick Taking", Penalties: "Penalty Taking",
  "One v Ones": "One On Ones", "1 on 1s": "One On Ones", "1v1s": "One On Ones",
  "Command of the Area": "Command Of Area", Punching: "Punching (Tendency)", "Tendency to Punch": "Punching (Tendency)",
  "Rushing Out": "Rushing Out (Tendency)", "Tendency to Rush Out": "Rushing Out (Tendency)",
})) fieldNames.set(clean(alias), target);

const inlineAttributes = new RegExp(
  `(?:${[...names].sort((a, b) => b.length - a.length)
    .map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\s*[:=]?\\s*\\d{1,3}(?:\\s*[-–]\\s*\\d{1,3})?`, "gi",
);
const preferredValue = /^(?:Left(?: Only)?|Right(?: Only)?|Either|Both)$/i;

export function normalizeProfile(profile: unknown): AttributeProfile {
  if (!profile || typeof profile !== "object" || Array.isArray(profile)) throw new Error("Invalid attributes");
  const { attributes, preferredFoot, weakFoot } = profile as AttributeProfile;
  if (!attributes || typeof attributes !== "object" || Array.isArray(attributes) ||
    typeof preferredFoot !== "string" || (preferredFoot && !preferredValue.test(preferredFoot)) ||
    typeof weakFoot !== "string" || (weakFoot && weakerFoot(weakFoot) === undefined)) throw new Error("Invalid attributes");
  if (Object.values(attributes).some((value) => typeof value !== "string" || !attributeValue(value))) {
    throw new Error("Invalid attributes");
  }
  return {
    attributes: Object.fromEntries(names.filter((name) => Object.hasOwn(attributes, name)).map((name) => [name, attributes[name]])),
    preferredFoot, weakFoot,
  };
}

function canonicalFoot(value: string) {
  return value.trim().replace(/\s+Foot$/i, "").toLowerCase().replace(/\b\w/g, (char) => char.toUpperCase());
}

function tokens(line: string) {
  const direct = fieldNames.get(clean(line));
  if (direct) return { field: direct, value: "" };
  const match = line.match(/^(.*?)(?:\s+|[:=]\s*)((?:\d+(?:\s*[-–]\s*\d+)?)|(?:Very Weak|Weak|Reasonable|Fairly Strong|Strong|Very Strong|Left(?: Only)?|Right(?: Only)?|Either|Both)(?: Foot)?)$/i);
  if (match) {
    const field = fieldNames.get(clean(match[1]));
    if (field) return { field, value: match[2] };
  }
  return { field: "", value: line };
}

const detachedGroups = [
  { heading: "Technical", boundary: /^(?:(?:Actions|Club|Current Ability|Mental|Physical|Info|Season Stats|Career Stats)\b|£)/i },
  { heading: "Mental", boundary: /^(?:Physical|Goalkeeping|Info|Season Stats|Career Stats)\b/i },
  { heading: "Physical", boundary: /^(?:(?:Goalkeeper Rating\s*)?\d+\s*\/\s*10|Aerial Reach|Left Foot|Right Foot|Info|Season Stats|Career Stats)\b/i },
];

export function pairAttributeBlocks(lines: string[]) {
  const paired = [...lines];
  for (const [group, { heading, boundary }] of detachedGroups.entries()) {
    const start = lines.findIndex((line) => [heading.toLowerCase(), heading.toLowerCase() + "attributes"].includes(clean(line)));
    if (start < 0) continue;
    const names = groups[group];
    const labels: number[] = [];
    let cursor = start + 1;
    while (cursor < lines.length && labels.length < names.length) {
      const label = clean(lines[cursor]);
      if (fieldNames.get(label) === names[labels.length]) labels.push(cursor);
      else if (group !== 0 || label !== "setpieces") break;
      cursor++;
    }
    if (labels.length !== names.length) continue;

    const limit = lines.findIndex((line, index) => index >= cursor && boundary.test(line));
    const end = limit < 0 ? lines.length : limit;
    let runStart = cursor;
    let stackEnd = -1;
    for (let index = cursor; index < end; index++) {
      if (group === 2 && stackEnd >= 0 && /^Goalkeeping\b/i.test(lines[index])) break;
      if (!attributeValue(lines[index])) runStart = index + 1;
      else if (index - runStart + 1 >= names.length) stackEnd = index + 1;
    }
    if (stackEnd < 0) continue;
    // Use the last complete stack, keeping a leading icon number out of the mapping.
    const values = lines.slice(stackEnd - names.length, stackEnd);
    labels.forEach((line, index) => { paired[line] = `${names[index]} ${values[index]}`; });
  }
  return paired;
}

export function parseAttributes(text: string) {
  const profile: AttributeProfile = { attributes: {}, preferredFoot: "", weakFoot: "" };
  const values = new Map<string, string>();
  const conflicts = new Set<string>();
  const lines = text.normalize("NFKC").split(/\r?\n|\t+/).map((line) =>
    line.replace(/[■#↑↓▲▼★☆*\p{Script=Han}く]/gu, " ").trim().replace(/\s+/g, " "),
  ).filter((line) => line && line !== "V");
  const parts = pairAttributeBlocks(lines).flatMap((line) => {
    const entries = line.match(inlineAttributes);
    if (entries && entries.length > 1 && clean(entries.join("")) === clean(line)) return entries;
    return [line];
  }).map(tokens);

  function record(field: string, value: string) {
    const previous = values.get(field);
    if (previous !== undefined && clean(previous) !== clean(value)) conflicts.add(field);
    values.set(field, value);
  }

  for (let i = 0; i < parts.length;) {
    const { field, value } = parts[i];
    if (!field || value) {
      if (field) record(field, value);
      i++;
      continue;
    }
    // Apple OCR sometimes reads a whole column of names before the number column.
    let end = i;
    while (parts[end]?.field && !parts[end].value) end++;
    let next = end;
    while (parts[next] && !parts[next].field &&
      (/^\d+(?:\s*[-–]\s*\d+)?$/.test(parts[next].value) || weakerFoot(parts[next].value) !== undefined || preferredValue.test(canonicalFoot(parts[next].value)))) next++;
    if (end - i === next - end) {
      for (let j = i; j < end; j++) record(parts[j].field, parts[end + j - i].value);
    }
    i = next;
  }

  for (const name of names) {
    const value = values.get(name);
    if (value && !conflicts.has(name)) profile.attributes[name] = value;
  }
  const foot = (name: string) => conflicts.has(name) ? "" : canonicalFoot(values.get(name) ?? "");
  profile.preferredFoot = foot(preferred);
  profile.weakFoot = foot(weak);
  const leftRating = weakerFoot(foot(left));
  const rightRating = weakerFoot(foot(right));
  if (!profile.weakFoot && !conflicts.has(weak)) {
    if (/^Left/i.test(profile.preferredFoot)) profile.weakFoot = foot(right);
    else if (/^Right/i.test(profile.preferredFoot)) profile.weakFoot = foot(left);
    else if (leftRating !== undefined && rightRating !== undefined) {
      profile.weakFoot = foot(leftRating <= rightRating ? left : right);
    }
  }
  return { profile, conflicts: [...conflicts] };
}

export function attributeSections(position: string, profile: AttributeProfile) {
  const sections = position === "GK"
    ? [["Aerial Reach", "Command Of Area", "Communication", "Eccentricity", "First Touch", "Handling", "Kicking",
        "One On Ones", "Passing", "Punching (Tendency)", "Reflexes", "Rushing Out (Tendency)", "Throwing", "Technique", "Heading"],
      groups[1], groups[2]]
    : groups.slice(0, 3);
  const shown = new Set(sections.flat());
  const other = names.filter((name) => !shown.has(name) && Object.hasOwn(profile.attributes, name));
  if (other.length) sections.push(other);
  return sections;
}
