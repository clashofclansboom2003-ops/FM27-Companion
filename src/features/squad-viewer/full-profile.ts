import { parseAbility, parsePotential, type AbilityDraft } from "./ability-input.ts";
import { clean, groups, positionText, valid } from "../player-import/model.ts";
import { positionPattern, profilePositions, weakerFoot } from "../player-ratings/rca.ts";
import { pairAttributeBlocks, parseAttributes } from "./attribute-profile.ts";
import { personalities } from "./parser.ts";

import { findTransferValue } from "./transfer-value.ts";

export const profileFields = {
  fullName: "Full Name", positions: "Positions", age: "Age", club: "Club", squadStatus: "Squad Status",
  transferValue: "Transfer Value", wage: "Wage", expiry: "Contract Expiry", leftFoot: "Left Foot",
  rightFoot: "Right Foot", personality: "Personality", height: "Height", reputation: "Reputation",
  bestRole: "Best Role", topRoles: "Top Roles", happiness: "Happiness", fitness: "Fitness",
  apps: "Apps", goals: "Gls", assists: "Asts", average: "Avg Rat",
};
export type ProfileField = keyof typeof profileFields;
export type ProfileDetails = Partial<Record<ProfileField, string>>;

const statuses = ["Star Player", "Important Player", "Regular Starter", "Squad Player", "Fringe Player",
  "Breakthrough Prospect", "Youngster", "Surplus to Requirements", "Emergency Backup", "Backup",
  "First Choice Goalkeeper", "Cup Goalkeeper", "Backup Goalkeeper", "Future Prospect", "Impact Sub"];
const reputations = ["Worldwide", "Continental", "National", "Regional", "Local", "Obscure"];
const moods = ["Delighted", "Very Happy", "Happy", "Content", "Satisfied", "Okay", "Slightly Unhappy", "Unhappy", "Very Unhappy", "Devastated"];
const conditions = ["Peak", "Match Sharp", "Very Good", "Good", "Fair", "Tired", "Very Tired", "Jaded",
  "Fresh", "Lacking Match Sharpness", "Fully Fit", "Match Fit", "Slightly Tired", "Exhausted", "Poor"];
const footPattern = /Very\s+Strong|Fairly\s+Strong|Very\s+Weak|Reasonab(?:le|\.{0,3}|…)|Strong|Weak|\b(?:20|1\d|[1-9])\b/gi;
const roleCodes = /^(?:AF|AM|AP|B2B|BBM|BPD|BW[BD]|BWM|CAR|CB|CF|CHM|CM|CWB|DM|DLP|DLF|DP|DW|EG|FB|F9|GK|HB|IF|IFB|IWB|IW|LIB|MEZ|NFB|NCB|NCD|P|PF|PM|R[A-Z]{1,2}|SEG|SK|SS|SV|T|TF|TM|TRQ|VOL|W|WB|WCB|WF|WFD|WM|WP)$/i;
const roleName = /^(?=.{4,60}$)(?:[\p{L}][\p{L}'’ -]*\s)?(?:Full[- ]Back|Wing[- ]Back|Defender|Centre[- ]Back|Center[- ]Back|Midfielder|Forward|Striker|Winger|Playmaker|Goalkeeper|Half[- ]Back|Libero|Mezzala|Regista|Poacher|Segundo Volante|Enganche|Trequartista|Ramdeuter|Raumdeuter|Roaming Playmaker|False Nine|False 9)$/iu;
const wage = /£\s*\d[\d,]*(?:\.\d+)?\s*[MK]?\s*p\s*\/\s*w\b/i;
const date = /\b\d{1,2}[/.]\d{1,2}[/.]\d{4}\b/;
const height = /\b(?:[3-8]'\s*(?:1[01]|[0-9])"?|[12][0-9]{2}\s*cm)\b"?/i;
const totals = /^(\d+(?:\s*\(\s*\d+\s*\))?)\s+(\d+)\s+(\d+)\s+(10(?:\.00)?|[0-9](?:\.\d{1,2})?|[-–—])$/;
const nav = /^(?:Overview|Personal|Contract|Transfer|Development|More|Actions|Continue)(?:\s|$)|^(?:MON|TUE|WED|THU|FRI|SAT|SUN)\s+\d|\bcaps\b.*\bgoals\b|\bIn \d+ days\b/i;

const canonical = (values: string[], input: string) => values.find((value) => clean(value) === clean(input));
const cleanFoot = (input = "") => /^reasonab/i.test(input) ? "Reasonable" :
  canonical(["Very Strong", "Fairly Strong", "Strong", "Weak", "Very Weak"], input) ??
  (weakerFoot(input) === undefined ? "" : input);
export const isFullProfile = (text: string) =>
  /\b(?:y\s*\/\s*o|years? old)\b|^(?:Player Name|Full Name)\s*[:=]|^Season (?:Stats|Summary)\s*$/im.test(text);

const rawName = (input: string) => input.replace(/\s+\d{1,3}$/, "").trim();
const nameText = (input: string) => {
  const name = rawName(input);
  return /^[\p{L}\p{M}][\p{L}\p{M} .'’-]{1,99}$/u.test(name) && !nav.test(name) &&
    !canonical([...statuses, ...moods, ...conditions], name) &&
    !/^(?:Positions?|Info|Contract|Club|Technical|Mental|Physical|Goalkeeping|Player Profile|Season Stats|Profile)$/i.test(name) ? name : "";
};

export function normalizeDetails(input: unknown): ProfileDetails {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Invalid profile details");
  const output: ProfileDetails = {};
  for (const key of Object.keys(profileFields) as ProfileField[]) {
    if (!Object.hasOwn(input, key)) continue;
    const value = (input as ProfileDetails)[key];
    if (typeof value !== "string" || value.length > 150) throw new Error("Invalid profile details");
    if (value) output[key] = value;
  }
  return output;
}

export function matchProfile<T extends { values: { name: string; age: string } }>(details: ProfileDetails, players: T[]) {
  const parts = (name: string) => name.trim().split(/\s+/).map(clean).filter(Boolean);
  const incoming = parts(details.fullName ?? "");
  if (!incoming.length) return [];
  return players.filter(({ values }) => {
    if (details.age && values.age && details.age !== values.age) return false;
    const saved = parts(values.name);
    if (incoming.join(" ") === saved.join(" ")) return true;
    if (incoming.length < 2 || saved.length < 2 || incoming.slice(1).join(" ") !== saved.slice(1).join(" ")) return false;
    return Math.min(incoming[0].length, saved[0].length) === 1 && incoming[0][0] === saved[0][0];
  });
}

type Section = "header" | "positions" | "roles" | "attributes" | "keeper" | "info" | "happiness" | "fitness" | "season" | "ignored";

export function parseFullProfile(text: string) {
  const ability: AbilityDraft = {};
  for (const line of text.normalize("NFKC").split(/\r?\n|\t+/)) {
    const match = line.trim().match(/^(CA|Current Ability|PA(?: Range)?|Potential Ability(?: Range)?)(?:\s*[:=]\s*|\s+)(\d[^★☆*]*)$/i);
    if (!match) continue;
    const [, label, value] = match;
    if (/^(?:CA|Current Ability)$/i.test(label)) {
      if (parseAbility(value) !== undefined) ability.ca = value.trim();
    } else if (parsePotential(value)) ability.pa = value.trim();
  }
  const lines = pairAttributeBlocks(text.normalize("NFKC").replace(/[’′]/g, "'").replace(/[“”″]/g, '"').split(/\r?\n|\t+/)
    .map((line) => line.replace(/[\p{Script=Han}★☆*■◆◀▶↑↓く]/gu, " ").trim().replace(/\s+/g, " "))
    .filter((line) => line && line !== "V"));
  const details: ProfileDetails = {};
  const topRoles: string[] = [];
  let section: Section = "header";
  let season = false;
  let seasonHeading = false;
  let career = false;

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    const next = lines[index + 1] ?? "";
    const previous = lines[index - 1] ?? "";
    if (/^Career Stats\b/i.test(line)) { section = "ignored"; season = false; career = true; continue; }
    if (/^Season (?:Stats|Summary)\b/i.test(line)) {
      section = "season";
      season = seasonHeading = true;
      career = false;
      continue;
    }
    // A column-wise read can place the season table after the career card.
    if (/^(?:Comp(?:etition)?|Apps)\b/i.test(line) &&
      (!career || (seasonHeading && /^Comp(?:etition)?\b/i.test(line))) &&
      /^(?:Comp(?:etition)?\s+)?Apps\s+G[li]s\s+Asts\s+Avg\s+Rat\b/i.test(lines.slice(index, index + 5).join(" "))) {
      section = "season";
      season = true;
      career = false;
      continue;
    }
    if (/^(?:Last 5 Club Games|Form)\b/i.test(line)) { section = "ignored"; season = false; continue; }
    if (/^(?:Bans?|(?:\d+\s*)?Traits?)\b/i.test(line)) { section = "ignored"; continue; }
    if (season && /^Total\b/i.test(line)) {
      const row = [line.replace(/^Total\b:?\s*/i, "")];
      for (let i = index + 1; i < Math.min(index + 5, lines.length) && /^[\d. ()|–—-]+$/.test(lines[i]); i++) row.push(lines[i]);
      const total = row.join(" ").replace(/\|/g, " ").trim().match(totals);
      if (total) {
        [, details.apps, details.goals, details.assists, details.average] = total;
        details.apps = details.apps.replace(/\s*\(\s*(\d+)\s*\)/, " ($1)");
        if (!/^\d/.test(details.average)) delete details.average;
      }
      continue;
    }
    if (/^Positions?$/i.test(line)) { section = "positions"; continue; }
    if (/^(?:Ability\s+Role|Roles?)$/i.test(line) || (/^Ability$/i.test(line) && /^Role$/i.test(next))) { section = "roles"; continue; }
    if (/^Info$/i.test(line)) { section = "info"; continue; }
    if (/^Goalkeeping(?: Attributes)?$/i.test(line)) {
      section = "keeper";
      continue;
    }
    if (/^(?:(?:Technical|Mental|Physical|Set Pieces|Info)(?: Attributes)?\s*)+$/i.test(line)) {
      section = "attributes";
      continue;
    }
    if (/^Condition$/i.test(line)) { section = "info"; continue; }
    if (/^(?:Happiness|Fitness)(?:\s|$)/i.test(line)) {
      if (section !== "ignored" || /^(?:Happiness|Fitness)$/i.test(line)) {
        section = /^Happiness/i.test(line) ? "happiness" : "fitness";
      }
    }
    if (/^Actions\b/i.test(line) && section !== "ignored" && section !== "season") {
      section = "header";
      continue;
    }
    if (/^(?:Current|Potential) Ability$/i.test(line)) { section = "ignored"; continue; }
    if (nav.test(line) || /^(?:IP\s*\/?\s*OOP|IP|OOP|Key\s*\/?\s*Preferable|Key|Preferable|Goalkeeper Rating)\b/i.test(line)) continue;
    if (section === "ignored" || section === "season") continue;

    if (section === "header") {
      const labelled = line.match(/^(?:Full Name|Player Name|Name)\s*[:=]\s*(.+)$/i);
      if (labelled) details.fullName = nameText(labelled[1]) || details.fullName;
      const age = line.match(/\b(1[4-9]|[2-3]\d|4[0-5])\s*(?:y\s*\/\s*o|years? old)\b/i);
      if (age) {
        details.age = age[1];
        const preceding = line.slice(0, age.index).replace(/[·,|]+\s*$/, "").trim();
        const pos = preceding.match(positionPattern)?.join(" / ") ?? previous.match(positionPattern)?.join(" / ");
        if (pos) details.positions ??= positionText(pos);
        const inlineName = preceding.split(positionPattern)[0].trim();
        const firstName = /^(?:Overview|Personal)\b/i.test(lines[1] ?? "") ? nameText(lines[0]) : "";
        const name = nameText(inlineName) || firstName || (pos && previous.match(positionPattern) ? nameText(lines[index - 2] ?? "") : nameText(previous));
        if (name) details.fullName ??= name;
      }
      let club = line.match(/^Club\s*[:=]\s*(.+)$/i)?.[1];
      const status = statuses.find((value) => new RegExp(`(?:^|[·|:]\\s*)${value}$`, "i").test(line));
      if (status) {
        details.squadStatus = status;
        const before = line.slice(0, -status.length).replace(/[·|:]\s*$/, "").trim();
        club ??= before && !/^Squad Status$/i.test(before) ? before : nameText(previous);
      }
      if (club && /^[\p{L}\p{M}\d .’'&()/\-]+$/u.test(club)) details.club ??= club;
      const pay = line.match(wage);
      if (pay) details.wage = pay[0].replace(/\s/g, "").replace(/p\/w$/i, " p/w");
      const value = findTransferValue(pay ? line.replace(pay[0], "") : line);
      if (value) details.transferValue = value;
      if (pay || /^(?:Contract Expir(?:y|es)|Expires)\b/i.test(line) || wage.test(previous)) {
        const end = (pay ? line.slice(pay.index! + pay[0].length) : line).match(date)?.[0] ??
          (/^Contract Expir(?:y|es)$/i.test(line) ? next.match(date)?.[0] : undefined);
        if (end && valid("Expires", end.replace(/\./g, "/"))) details.expiry = end.replace(/\./g, "/");
      }
    }

    if (section === "positions" || section === "roles") {
      const pos = line.match(positionPattern)?.join(" / ");
      if (pos && !details.positions) details.positions = positionText(pos);
      else if (pos && section === "positions") {
        const known = profilePositions(details.positions);
        const additional = profilePositions(pos).filter((position) => !known.includes(position));
        if (additional.length) details.positions = [details.positions, ...new Set(additional)].join(", ");
      }
      const best = line.match(/^Best Role(?:\s*[:=]\s*|\s+)(.+)$/i)?.[1] ??
        (/^Best Role$/i.test(line) ? next : line);
      if (roleName.test(best)) details.bestRole ??= best;
      const roleLine = line.replace(/^Top Roles\s*:?\s*/i, "");
      const codes = roleLine.split(/[ /,|]+/).filter(Boolean).map((code) => /^IV$/i.test(code) ? "IW" : code);
      if (codes.length && codes.every((code) => roleCodes.test(code)) &&
        (section === "roles" || /^(?:Top Roles)\b/i.test(line))) {
        for (const code of codes.map((code) => code.toUpperCase())) if (!topRoles.includes(code)) topRoles.push(code);
      }
    }

    const feet = line.match(/\b(?:Left|Right) Foot\b/gi);
    if (/^(?:Left|Right) Foot$/i.test(line) && /^(?:Left|Right) Foot$/i.test(next) && clean(line) !== clean(next)) {
      const ratings = lines.slice(index + 2, index + 4).join(" ").match(footPattern) ?? [];
      if (ratings.length === 2) {
        const [first, second] = ratings.map(cleanFoot);
        if (/^Left/i.test(line)) [details.leftFoot, details.rightFoot] = [first, second];
        else [details.rightFoot, details.leftFoot] = [first, second];
        index++;
        continue;
      }
    }
    if (feet) {
      const adjacent = line.replace(/\b(?:Left|Right) Foot\b/gi, "").trim();
      const ratings = (adjacent || next).match(footPattern) ?? [];
      if (ratings.length === feet.length) feet.forEach((foot, i) => {
        const side = /^Left/i.test(foot) ? "leftFoot" : "rightFoot";
        const label = cleanFoot(ratings[i]);
        if (label) details[side] = label;
      });
    }

    if (section === "info" || section === "attributes" || section === "keeper" || section === "happiness" || section === "fitness") {
      const field = line.match(/^(Personality|Height|Reputation|Happiness|Fitness)\b\s*[:=]?\s*(.*)$/i);
      if (field) {
        const value = !field[2] || /^Reputation$/i.test(field[2]) ? next : field[2];
        switch (field[1].toLowerCase()) {
          case "personality": details.personality ??= canonical(personalities, value); break;
          case "height": {
            // Live Text can emit the two headings before either value.
            const separateReputation = !field[2] && /^Reputation$/i.test(next);
            const heightLine = separateReputation ? lines[index + 2] ?? "" : value;
            const inches = heightLine.match(height)?.[0];
            details.height ??= inches?.replace(/'\s*/, "'");
            const reputation = reputations.find((label) => value.toLowerCase().endsWith(label.toLowerCase()));
            if (/^Reputation$/i.test(field[2]) && reputation) details.reputation ??= reputation;
            if (separateReputation && inches) {
              details.reputation ??= canonical(reputations, lines[index + 3] ?? "");
            }
            break;
          }
          case "reputation": details.reputation ??= canonical(reputations, value); break;
          case "happiness": details.happiness ??= canonical(moods, value); break;
          case "fitness": details.fitness ??= canonical(conditions, value); break;
        }
      } else if (section === "happiness") details.happiness ??= canonical(moods, line);
      else if (section === "fitness") details.fitness ??= canonical(conditions, line);
    }
  }

  if (topRoles.length) details.topRoles = topRoles.join(" / ");
  const positions = profilePositions(details.positions);
  const position = positions[0];
  // Attribute labels and values can be interleaved with Info and other columns
  // in Apple Live Text output. Parse the whole pasted text and keep only the
  // attribute fields allowed for this player's position below.
  const parsed = parseAttributes(text);
  const wanted = positions.length === 1 && position === "GK" ? [...groups[1], ...groups[2], ...groups[3], "Passing", "First Touch", "Heading", "Technique"]
    : position && !positions.includes("GK") ? groups.slice(0, 3).flat() : groups.flat();
  parsed.profile.attributes = Object.fromEntries(Object.entries(parsed.profile.attributes).filter(([name]) => wanted.includes(name)));
  const left = weakerFoot(details.leftFoot ?? "");
  const right = weakerFoot(details.rightFoot ?? "");
  if (left !== undefined && right !== undefined) {
    parsed.profile.preferredFoot = left === right ? "Either" : left > right ? "Left" : "Right";
    parsed.profile.weakFoot = (left <= right ? details.leftFoot : details.rightFoot) ?? "";
  }
  return { ability, details: normalizeDetails(Object.fromEntries(Object.entries(details).filter(([, value]) => value))), profile: parsed.profile,
    conflicts: parsed.conflicts.filter((name) => wanted.includes(name)) };
}
