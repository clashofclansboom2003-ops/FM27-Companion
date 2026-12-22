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

test("profile keeps height and reputation when Live Text groups their headings", () => {
  const { details } = parseFullProfile("Sample Player\nDM 21 y/o\nInfo\nHeight\nReputation\n5'10\"\nContinental\nPersonality\nBalanced");
  assert.equal(details.height, "5'10\"");
  assert.equal(details.reputation, "Continental");
  assert.equal(details.personality, "Balanced");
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
  assert.deepEqual(ratings.byPosition.map(({ position }) => position), ["AM (R)", "AM (C)"]);
  assert.ok(ratings.byPosition.every(({ ca }) => ca !== null));
  assert.equal(ratings.pa, null);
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

test("Apple Live Text pairs a misspelled first attribute with its detached value column", () => {
  const text = `Technical
Grossing
Dribbling
Finishing
First Touch
Heading
Long Shots
Marking
Passing
Tackling
Technique
Set Pieces
Corners
Free Kick Taking
Long Throws
Penalty Taking
WCB
BCB
AAM
HAPPINESS
FITNESS
Actions
7
8
8
6
10
13
8
13
11
14
10
6
12
10
8
FORM
Mental`;
  assert.deepEqual(parseAttributes(text).profile.attributes, {
    Crossing: "8", Dribbling: "8", Finishing: "6", "First Touch": "10", Heading: "13",
    "Long Shots": "8", Marking: "13", Passing: "11", Tackling: "14", Technique: "10",
    Corners: "6", "Free Kick Taking": "12", "Long Throws": "10", "Penalty Taking": "8",
  });
});

test("Apple Live Text splits adjacent Mental labels before pairing their values", () => {
  const text = `Mental
Aggression
Anticipation
Bravery
Composure
Concentration
Decisions
Determination
Flair
Leadership
Off The Ball
Positioning Teamwork
Vision
Work Rate
10
14
11
11
12
12
13
9
11
15
11
12
10
13
Physical
Acceleration
Agility
Balance
Jumping Reach
Natural Fitness
Pace
Stamina
Strength
14
15
16
12
15
14
11
18`;
  assert.deepEqual(parseAttributes(text).profile.attributes, {
    Aggression: "10", Anticipation: "14", Bravery: "11", Composure: "11",
    Concentration: "12", Decisions: "12", Determination: "13", Flair: "9",
    Leadership: "11", "Off The Ball": "15", Positioning: "11", Teamwork: "12",
    Vision: "10", "Work Rate": "13", Acceleration: "14", Agility: "15", Balance: "16",
    "Jumping Reach": "12", "Natural Fitness": "15", Pace: "14", Stamina: "11", Strength: "18",
  });
});

test("Lavia's full Apple extraction reads all Mental ratings after three stray markers", () => {
  const raw = readFileSync(new URL("../fixtures/lavia-apple-vision.txt", import.meta.url), "utf8");
  const expected = {
    Aggression: "15", Anticipation: "14", Bravery: "12", Composure: "16",
    Concentration: "12", Decisions: "14", Determination: "16", Flair: "14",
    Leadership: "12", "Off The Ball": "14", Positioning: "12", Teamwork: "16",
    Vision: "15", "Work Rate": "16",
  };
  const { profile, conflicts } = parseFullProfile(raw);
  assert.deepEqual(Object.fromEntries(Object.keys(expected).map((name) => [name, profile.attributes[name]])), expected);
  assert.deepEqual(conflicts, []);
});

test("Apple Live Text leaves an overlong detached value block for manual review", () => {
  const text = `Mental
Aggression
Anticipation
Bravery
Composure
Concentration
Decisions
Determination
Flair
Leadership
Off The Ball
Positioning
Teamwork
Vision
Work Rate
8
15
8
19
12
18
10
16
7
13
8
11
7
16
13
Physical`;
  const result = parseAttributes(text);
  assert.deepEqual(result.profile.attributes, {});
  assert.deepEqual(result.conflicts, [
    "Aggression", "Anticipation", "Bravery", "Composure", "Concentration", "Decisions",
    "Determination", "Flair", "Leadership", "Off The Ball", "Positioning", "Teamwork", "Vision", "Work Rate",
  ]);
});

test("row-wise OCR flags unmatched numbers instead of silently dropping the label", () => {
  const result = parseAttributes("Mental\nAggression\n8\n15\nPhysical");
  assert.deepEqual(result.profile.attributes, {});
  assert.deepEqual(result.conflicts, ["Aggression"]);
});

test("Apple Live Text keeps interleaved columns even when Info interrupts the attributes", () => {
  const text = `M. Caicedo
Moisés Caicedo
DM, M (C) 25 y/o
Technical
Mental
Physical
Info
Crossing
8
Aggression
15
Acceleration
16
Dribbling
14
Anticipation
15
Agility
15
Finishing
11
Bravery
15
Balance
13
First Touch
14
Composure
7
15
Jumping Reach
9
Heading
9
Concentration
16
Natural Fitness
18
Long Shots
12
Decisions
16
Pace
13
Marking
13
Determination
14
Stamina
(20
Passing
15
Flair
14
Strength
14
* 1 Traits
Pace
20
Tackling
18
Leadership
12
Technique
14
Off The Ball
13
Goalkeeper Rating
3/10
Bans
Positioning
7
16
Corners
5
Teamwork
17
Left Foot
Right Foot
Free Kick Taking
8
Vision
13
Weak
Very Strong
Long Throws
4
Work Rate
20
Penalty Taking
8`;
  const { profile, conflicts } = parseFullProfile(text);
  assert.deepEqual(profile.attributes, {
    Crossing: "8", Dribbling: "14", Finishing: "11", "First Touch": "14", Heading: "9",
    "Long Shots": "12", Marking: "13", Passing: "15", Tackling: "18", Technique: "14",
    Corners: "5", "Free Kick Taking": "8", "Long Throws": "4", "Penalty Taking": "8",
    Aggression: "15", Anticipation: "15", Bravery: "15", Composure: "15", Concentration: "16",
    Decisions: "16", Determination: "14", Flair: "14", Leadership: "12", "Off The Ball": "13",
    Positioning: "16", Teamwork: "17", Vision: "13", "Work Rate": "20", Acceleration: "16",
    Agility: "15", Balance: "13", "Jumping Reach": "9", "Natural Fitness": "18", Pace: "13",
    Stamina: "20", Strength: "14",
  });
  assert.deepEqual(conflicts, []);
  assert.equal(profile.preferredFoot, "Right");
  assert.equal(profile.weakFoot, "Weak");
});

test("Reece James receives separate ratings for both listed positions", () => {
  const { profile, details } = parseFullProfile(sample);
  const values = profileValues({ ...empty(), ability: "4.5", potential: "4.5" }, details);
  const ratings = playerRatings(values, profile, { details });
  assert.equal(ratings.calculated, true);
  assert.deepEqual(ratings.byPosition.map(({ position }) => position), ["D (R)", "WB (R)"]);
  assert.ok(ratings.byPosition.every(({ ca, paLow }) => ca !== null && paLow >= ca));
});

test("profile import retains labelled attributes without headings and leaves unread values unknown", async () => {
  const { decodePlayers } = await import("../../src/features/squad-viewer/player-storage.ts");
  const { details, profile } = parseFullProfile(
    "M. Lacroix\nD (C) 26 y/o\nChelsea · Regular Starter\n£88M £96K p/w\n" +
    "Marking:15 | Tackling:14 | Pace:16\nHeading —\nStrength 17");
  const values = profileValues({ ...empty(), ability: "4", potential: "4" }, details);
  const [saved] = decodePlayers(JSON.stringify({ version: 1, players: [{ id: "one", list: "squad", values, details, profile }] }));
  assert.deepEqual(saved.profile.attributes, { Marking: "15", Tackling: "14", Pace: "16", Strength: "17" });
  assert.equal(saved.values.ability, "4");
  assert.equal(saved.values.potential, "4");
  assert.equal(playerRatings(saved.values, saved.profile, saved).calculated, false);
});

test("detached values retain their alignment when a slot is explicitly unknown", () => {
  assert.deepEqual(parseAttributes("Marking\nTackling\nHeading\n14\n—\n16").profile.attributes,
    { Marking: "14", Heading: "16" });
  assert.deepEqual(parseAttributes("Marking\nTackling\nHeading\n14\n16").profile.attributes, {});
});

test("version-1 records recover canonical attributes and keep legacy stars despite unread fields", async () => {
  const { decodePlayers } = await import("../../src/features/squad-viewer/player-storage.ts");
  const [saved] = decodePlayers(JSON.stringify({ version: 1, players: [{
    id: "keeper", list: "targets", values: { ...empty(), name: "Example Keeper", ability: "2.5", potential: "3.5" },
    profile: { attributes: { "free kicks": " 12 ", "Command of the Area": "16", Pace: "", Stamina: "—", Reflexes: "13" } },
    potentialWhite: 1,
  }] }));
  assert.deepEqual(saved.profile.attributes, { "Free Kick Taking": "12", "Command Of Area": "16", Reflexes: "13" });
  assert.equal(saved.values.ability, "2.5");
  assert.equal(saved.values.potential, "3.5");
  assert.equal(saved.potentialWhite, 1);
});

test("full profile text retains extra positions on separate lines", () => {
  const { details } = parseFullProfile("Example Player\nM (C) 21 y/o\nPositions\nM (C)\nM (L)\nST\nTechnical\nPassing 12");
  assert.deepEqual(playerRatings(empty(), undefined, { details }).byPosition.map(({ position }) => position),
    ["M (C)", "M (L)", "ST (C)"]);
});
