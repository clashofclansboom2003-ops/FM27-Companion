// Compare JSON arrays returned by extract() for the three original JPEGs.
import { readFileSync } from "node:fs";
import {
  groups,
  align,
  merge,
} from "../../src/features/player-import/model.ts";
const [profile, left, right] = process.argv
  .slice(2)
  .map((p) => JSON.parse(readFileSync(p)));
const split = (s) => s.split("|");
const names = split(
  "M. Penders|R. James|M. Lacroix|L. Colwill|P. Chavarría|R. Lavia|M. Caicedo|Estêvão|C. Palmer|M. Rogers|W. Fofana|M. Palestra|João Pedro|K. Potulski|J. Henderson",
);
const fields = {
  Player: names,
  Nation:
    "Belgium England France England Spain Belgium Ecuador Brazil England England France Italy Brazil Poland England".split(
      " ",
    ),
  Age: "21 27 26 23 28 22 25 19 24 24 25 21 25 19 36".split(" "),
  Position: split(
    "GK|D (R)|D (C)|D (C)|D (L)|DM|DM|AM (R)|AM (C)|AM (C)|D (C)|D (R)|ST (C)|D (C)|DM",
  ),
  Starts: "2 16 1 18 4 18 15 16 18 11 12 0 17 2 1".split(" "),
  xG: Array(15).fill("0"),
  xA: Array(15).fill("0"),
  Personality: split(
    "Balanced|Professional|Fairly Determined|Balanced|Spirited|Ambitious|Balanced|Balanced|Balanced|Fairly Determined|Ambitious|Balanced|Perfectionist|Resolute|Model Citizen",
  ),
  "Training Rating":
    "7.59 8.80 7.80 9.19 7.90 9.00 9.39 9.10 8.50 8.89 8.89 8.50 7.19 7.80 7.40".split(
      " ",
    ),
  Picked: split(
    "GK|D (R)|D (C)|D (C)|D (L)|DM|DM|AM (R)|AM (C)|AM (L)|ST (C)|S1|S2|S3|S4",
  ),
  Inf: split("Res||Prm|||Set|Wnt||||Sus||Wnt|Slt|Slt"),
};
const extra = {
  Morale: split(
    "Extremely G|Perfect|Quite Good|Excellent|Perfect|Superb|Excellent|Very Good|Extremely G|Very Good|Extremely G|Really Good|Perfect|Okay|Really Good",
  ),
  Ability: "2.5 4.5 3 3.5 2.5 2.5 4 2.5 4 3 4 2.5 3.5 2 2.5".split(" "),
  Potential: "2.5 4.5 3 4 2.5 4 4.5 4 4 4 4.5 4 4 2.5 2.5".split(" "),
  "Wage After Tax":
    "15 135 96 40 32 37.5 135 37.5 105 115 135 37.5 64 10.75 45.5"
      .split(" ")
      .map((n) => "£" + n + "K p/w"),
};
const details = Object.fromEntries(
  [
    ...groups.slice(0, 3).flat(),
    ...split(
      "Player|Number|Position|Age|Born|Nation|Caps|International goals|Club|Squad status|Value|Wage|Expires|Ability|Potential|Height|Reputation|Personality|Traits|Happiness|Fitness|Form|Career apps|Career goals|Goalkeeper Rating|Role|Right foot|Apps|Goals|Assists|Avg Rat",
    ),
  ].map((k, i) => [
    k,
    [
      split(
        "16|11|12|14|14|11|13|12|15|15|13|14|9|12|16|13|18|16|16|17|17|12|15|12|15|15|11|16|15|12|19|10|12|14|15|20|Reece James|24|D/WB (R)|27|8/12/1999|ENG|35|2|Chelsea|Star Player|£102M|£250K p/w|30/6/2032|4.5|4.5|5'11\"|Worldwide|Professional|3|Delighted|Fair|7.18|216|13|3 / 10|Inside Full-Back|Very Strong|16 (2)|0|5|7.16",
      )[i],
    ],
  ]),
);
function compare(rows, expected) {
  let correct = 0,
    wrong = 0,
    missing = 0;
  const norm = (s) => s.replace(/\s/g, "");
  for (const [key, values] of Object.entries(expected)) {
    let misses = [];
    values.forEach((v, i) => {
      if (!v) return;
      const actual = rows[i]?.values[key];
      if (actual && norm(v) === norm(actual)) correct++;
      else {
        if (actual) wrong++;
        else missing++;
        misses.push([i + 1, v, actual]);
      }
    });
    if (misses.length) console.log(key, JSON.stringify(misses));
  }
  console.log({ rows: rows.length, correct, wrong, missing });
}
compare(profile, details);
compare(left, fields);
const mapping = align(left, right);
console.log("Suggested in order", mapping.filter((j, i) => i === j).length);
if (mapping.length === 15 && mapping.every((j, i) => i === j))
  compare(
    left.map((r, i) => merge(r, right[mapping[i]])),
    { ...fields, ...extra },
  );
else throw Error("Review alignment before scoring linked cells");
