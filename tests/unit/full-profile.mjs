import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseAttributes } from "../../src/features/squad-viewer/attribute-profile.ts";
import { playerRatings } from "../../src/features/squad-viewer/ratings.ts";
import { profileValues } from "../../src/features/squad-viewer/profile-values.ts";
import { empty } from "../../src/features/squad-viewer/parser.ts";
import { parseFullProfile, matchProfile } from "../../src/features/squad-viewer/full-profile.ts";

const technical = "Crossing 16|Dribbling 11|Finishing 12|First Touch 14|Heading 14|Long Shots 11|Marking 13|Passing 12|Tackling 15|Technique 15|Corners 13|Free Kick Taking 14|Long Throws 9|Penalty Taking 12";
const mental = "Aggression 16|Anticipation 13|Bravery 18|Composure 16|Concentration 16|Decisions 17|Determination 17|Flair 12|Leadership 15|Off The Ball 12|Positioning 15|Teamwork 15|Vision 11|Work Rate 16";
const physical = "Acceleration 15|Agility 12|Balance 19|Jumping Reach 10|Natural Fitness 12|Pace 14|Stamina 15|Strength 20";
const expectedAttributes = Object.fromEntries([technical, mental, physical].join("|").split("|")
  .map((entry) => entry.match(/^(.+) (\d+)$/).slice(1)));

export const sample = `
SAT 12/12/2026
CRY In 4 days
Continue
Overview Personal Contract Transfer Development More
Actions
Reece James 24
D/WB (R), 27 y/o (8/12/1999)
35 caps / 2 goals
Chelsea
Star Player
£102M  文文火
£250K p/w 30/6/2032
Positions
D/WB (R)
D (R)
Inside Full-Back
IP OOP
Ability Role
**** IFB
**** WB
**** IWB
**** FB
Key / Preferable
Technical
${technical.replaceAll("|", "\n")}
Mental
${mental.replaceAll("|", "\n")}
Physical
${physical.replaceAll("|", "\n")}
Goalkeeper Rating 3 / 10
Goalkeeping
Reflexes 20
Info
Personality
Professional
Height Reputation
5’11” Worldwide
Left Foot Right Foot
Reasonab... Very Strong
Traits
Pace 20
Personality Balanced
Wage £20K p/w
Condition
Happiness Delighted
Fitness Fair
Season Stats
Apps Gls Asts Avg Rat
Bans
Carabao C... 2 0 1 6.99
Premier Le... 14 (2) 0 4 7.20
FA Cup 0 0 0 0.00
Total 16 (2) | 0 | 5 | 7.16
Last 5 Club Games
Total 99 50 50 9.99
Career Stats
TotAL 555 100 70 8.99
Club Wrong Club
Height 200 cm
Strength 20
**** 文火改
`;

test("full-screen Reece James OCR extracts exactly the whitelist", () => {
  const parsed = parseFullProfile(sample);
  assert.deepEqual(parsed.details, {
    fullName: "Reece James", positions: "D/WB (R)", age: "27", club: "Chelsea", squadStatus: "Star Player",
    transferValue: "£102M", wage: "£250K p/w", expiry: "30/6/2032",
    leftFoot: "Reasonable", rightFoot: "Very Strong", personality: "Professional", height: `5'11"`,
    reputation: "Worldwide", bestRole: "Inside Full-Back", topRoles: "IFB / WB / IWB / FB",
    happiness: "Delighted", fitness: "Fair", apps: "16 (2)", goals: "0", assists: "5", average: "7.16",
  });
  assert.deepEqual(parsed.profile, { attributes: expectedAttributes, preferredFoot: "Right", weakFoot: "Reasonable" });
  assert.deepEqual(parsed.conflicts, []);
});

test("identity matching handles initials and leaves same-name ambiguities for review", () => {
  const players = [
    { id: "one", values: { name: "R. James", age: "27" } },
    { id: "two", values: { name: "L. James", age: "27" } },
    { id: "three", values: { name: "Reece James", age: "19" } },
  ];
  assert.deepEqual(matchProfile({ fullName: "Reece James", age: "27" }, players).map(({ id }) => id), ["one"]);
  assert.equal(matchProfile({ fullName: "Reece James" }, players).length, 2);
});

test("goalkeepers use their goalkeeping section and ignore the overall rating", () => {
  const parsed = parseFullProfile("Overview\nM. Penders\nGK\n21 y/o\nGoalkeeping\nReflexes 15\nHandling 14\nGoalkeeper Rating 8 / 10\nMental\nDecisions 13\nTechnical\nCrossing 18");
  assert.deepEqual(parsed.profile.attributes, { Reflexes: "15", Handling: "14", Decisions: "13" });
});

test("standalone totals in career stats are ignored", () => {
  const parsed = parseFullProfile("Player Name: Reece James\nClub: Chelsea\nCareer Stats\nComp Apps Gls Asts Avg Rat\nTotal 54 0 9 7.28\nWage £34K p/w");
  assert.deepEqual(parsed.details, { fullName: "Reece James", club: "Chelsea" });
});

test("row-wise OCR handles multiple attribute values on one line and split season totals", () => {
  const parsed = parseFullProfile([
    "Reece James 24 D/WB (R) 27 y/o (8/12/1999)", "Chelsea · Star Player",
    "Technical Mental Physical Info", "Crossing 16 Aggression 16 Acceleration 15",
    "First Touch 14 Decisions 17 Natural Fitness 12",
    "Left Foot Reasonab… Right Foot Very Strong",
    "Season Stats", "Total", "16 (2)", "0", "5", "7.16", "Career Stats", "Total 253 15 37 8.57",
  ].join("\n"));
  assert.equal(parsed.details.fullName, "Reece James");
  assert.equal(parsed.details.club, "Chelsea");
  assert.equal(parsed.details.positions, "D/WB (R)");
  assert.equal(parsed.details.apps, "16 (2)");
  assert.equal(parsed.details.average, "7.16");
  assert.deepEqual(parsed.profile.attributes, { Crossing: "16", Aggression: "16", Acceleration: "15",
    "First Touch": "14", Decisions: "17", "Natural Fitness": "12" });
  assert.equal(parsed.profile.weakFoot, "Reasonable");
});

test("exact Estêvão Apple Vision OCR maps all three number stacks and profile details", () => {
  const raw = readFileSync(new URL("../fixtures/estevao-apple-vision.txt", import.meta.url), "utf8");
  const { details, profile, conflicts } = parseFullProfile(raw);
  assert.deepEqual(profile.attributes, {
    Crossing: "16", Dribbling: "18", Finishing: "14", "First Touch": "14", Heading: "8",
    "Long Shots": "10", Marking: "5", Passing: "14", Tackling: "6", Technique: "17",
    Corners: "12", "Free Kick Taking": "11", "Long Throws": "4", "Penalty Taking": "11",
    Aggression: "8", Anticipation: "15", Bravery: "8", Composure: "12", Concentration: "11",
    Decisions: "12", Determination: "6", Flair: "16", Leadership: "4", "Off The Ball": "14",
    Positioning: "6", Teamwork: "9", Vision: "15", "Work Rate": "13", Acceleration: "16",
    Agility: "17", Balance: "16", "Jumping Reach": "7", "Natural Fitness": "15", Pace: "15",
    Stamina: "11", Strength: "7",
  });
  assert.deepEqual(details, {
    fullName: "Estêvão", positions: "AM (RC)", age: "19", club: "Chelsea", squadStatus: "Squad Player",
    transferValue: "£99M", wage: "£70K p/w", expiry: "30/6/2030", leftFoot: "Very Strong", rightFoot: "Weak",
    height: `5'10"`, reputation: "Continental", personality: "Balanced", happiness: "Delighted",
    fitness: "Fair", bestRole: "Wide Forward", topRoles: "WFD / W / IF / IW",
    apps: "16 (1)", goals: "3", assists: "3", average: "7.12",
  });
  assert.equal(profile.preferredFoot, "Left");
  assert.equal(profile.weakFoot, "Weak");
  assert.deepEqual(conflicts, []);
  const ratings = playerRatings(profileValues({ ...empty(), potential: "5" }, details), profile, { details });
  assert.equal(ratings.calculated, true);
  assert.ok(ratings.ca >= 136 && ratings.ca <= 138);
  assert.ok(ratings.pa >= 184 && ratings.pa <= 188);
  assert.equal(ratings.gap, ratings.pa - ratings.ca);
});

test("cropped OCR can mix ordered attribute blocks and inline pairs", () => {
  const text = `Physical
Acceleration
Agility
Balance
Jumping Reach
Natural Fitness
Pace
Stamina
Strength
4
16
17
16
7
15
15
11
7
Goalkeeping
Goalkeeper Rating 2/10
Technical
Crossing 16
First Touch 14`;
  assert.deepEqual(parseAttributes(text).profile.attributes, {
    Acceleration: "16", Agility: "17", Balance: "16", "Jumping Reach": "7",
    "Natural Fitness": "15", Pace: "15", Stamina: "11", Strength: "7", Crossing: "16", "First Touch": "14",
  });
});

test("Reece James uses both listed positions in the RCA benchmark", () => {
  const { profile, details } = parseFullProfile(sample);
  const values = profileValues({ ...empty(), ability: "4.5", potential: "4.5" }, details);
  const ratings = playerRatings(values, profile, { details });
  assert.equal(ratings.calculated, true);
  assert.ok(ratings.ca >= 172 && ratings.ca <= 173);
  assert.equal(ratings.pa, ratings.ca);
  assert.equal(ratings.gap, 0);
});
