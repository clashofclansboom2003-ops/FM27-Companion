import type { Box, Reader, Token } from "./engine";
import {
  clean,
  positionText,
  groups,
  recordOf,
  valid,
  type Row,
} from "./model";
type Report = (s: string) => void;
function put(
  row: Row,
  k: string,
  words: Token[],
  value?: string,
  uncertain = false,
) {
  const raw = words
    .map((w) => w.text)
    .join(" ")
    .trim();
  row.values[k] = value ?? raw;
  row.raw[k] = raw;
  if (
    uncertain ||
    !row.values[k] ||
    words.some((w) => w.score < 78) ||
    !valid(k, row.values[k])
  )
    row.flags.push(k);
}
function lines(words: Token[], tol: number) {
  const list: Token[][] = [];
  for (const w of words.sort((a, b) => a.y - b.y)) {
    const last = list.at(-1);
    if (last && w.y - last[0].y < tol) last.push(w);
    else list.push([w]);
  }
  return list.map((line) => line.sort((a, b) => a.x - b.x));
}
const headers = [
  "Picked",
  "Inf",
  "Player",
  "Nation",
  "Age",
  "Position",
  "Starts",
  "xG",
  "xA",
  "Personality",
  "Training Rating",
  "Morale",
  "Ability",
  "Potential",
  "Wage After Tax",
  "Wage",
  "Value",
  "Goals",
  "Assists",
  "Apps",
  "Avg Rat",
  "Club",
  "Height",
  "Form",
  "Expires",
  "Fitness",
  "Name",
  "Pos",
  "Gls",
  "Asts",
  "Nat",
  "Av Rat",
  "Trn Rat",
  "Pkd",
  "Pers",
  "Apps (Subs)",
];
const aliases: Record<string, string> = {
  Name: "Player",
  Pos: "Position",
  Gls: "Goals",
  Asts: "Assists",
  Nat: "Nation",
  "Av Rat": "Avg Rat",
  "Trn Rat": "Training Rating",
  Pkd: "Picked",
  Pers: "Personality",
  "Apps (Subs)": "Apps",
};
function headings(line: Token[]) {
  const result: { key: string; x: number }[] = [];
  for (let i = 0; i < line.length; i++) {
    for (let count = Math.min(3, line.length - i); count; count--) {
      const label = clean(
        line
          .slice(i, i + count)
          .map((w) => w.text)
          .join(""),
      );
      const key =
        headers.find((h) => clean(h) === label) ||
        (count === 1 && label.startsWith("positionr") ? "Position" : "");
      if (key) {
        result.push({ key: aliases[key] || key, x: line[i].x });
        i += count - 1;
        break;
      }
    }
  }
  return result;
}
// Find text baselines independently of OCR so one missed cell cannot shift a column.
function centres(r: Reader, top: number) {
  const { width: w, height: h } = r;
  const { data } = r.pixels([0, 0, w, h]);
  const bands: number[] = [];
  let start = -1;
  for (let y = Math.ceil(top); y < h; y++) {
    let count = 0;
    for (let i = y * w * 4; i < (y + 1) * w * 4; i += 4)
      if (data[i] > 178 && data[i + 1] > 178 && data[i + 2] > 178) count++;
    if (count > w * 0.027) {
      if (start < 0) start = y;
    } else if (start >= 0) {
      if (y - start > w * 0.004) bands.push((start + y) / 2);
      start = -1;
    }
  }
  return bands;
}
// OCR can collapse two narrow glyphs to one. Require two distinct,
// equally tall, narrow strokes before accepting a repeated one.
function repeatedOne(r: Reader, box: Box, word?: Token) {
  if (word?.text !== "1") return false;
  const { data, width, height } = r.pixels(box);
  const ink = Array<number>(width).fill(0);
  for (let i = 0; i < data.length; i += 4)
    if (data[i + 1] > 170) ink[(i / 4) % width]++;
  const spans: number[] = [];
  let n = 0;
  for (const v of [...ink, 0]) {
    if (v > 0) n++;
    else if (n) {
      spans.push(n);
      n = 0;
    }
  }
  return (
    spans.length === 2 &&
    spans.every((s) => s > height * 0.075 && s < height * 0.34) &&
    Math.abs(spans[0] - spans[1]) < height * 0.07
  );
}
function rating(r: Reader, box: Box, raw: string) {
  if (!/^\d{3}$/.test(raw)) return raw;
  const { width, data, height } = r.pixels(box);
  for (const threshold of [205, 210, 215, 220, 200]) {
    const ink = Array<number>(width).fill(0);
    for (let i = 0; i < data.length; i += 4)
      if (Math.min(data[i], data[i + 1], data[i + 2]) > threshold)
        ink[(i / 4) % width]++;
    const spans: number[] = [];
    let n = 0;
    for (const v of [...ink, 0]) {
      if (v) n = Math.max(n, v);
      else if (n) {
        spans.push(n);
        n = 0;
      }
    }
    if (
      spans.length === 4 &&
      spans[1] < height * 0.13 &&
      spans.filter((n) => n > height * 0.15).length === 3
    )
      return raw[0] + "." + raw.slice(1);
  }
  return raw;
}
// Count only gold fill. Outlines and white potential extensions are not gold.
function stars(r: Reader, box: Box) {
  const { data, width, height } = r.pixels(box);
  const bins = Array<number>(width).fill(0);
  for (let i = 0; i < data.length; i += 4)
    if (
      data[i] > 210 &&
      data[i + 1] > 142 &&
      data[i + 1] < 232 &&
      data[i + 2] < 160
    )
      bins[(i / 4) % width]++;
  const pitch = width / 5.45;
  const runs: number[] = [];
  let run = 0;
  for (const n of [...bins, 0]) {
    if (n > height * 0.04) run++;
    else {
      if (run > pitch * 0.18) runs.push(run);
      run = 0;
    }
  }
  if (
    !runs.length ||
    runs.length > 5 ||
    runs.slice(0, -1).some((n) => n < pitch * 0.5)
  )
    return "";
  return String(runs.length - (runs.at(-1)! < pitch * 0.5 ? 0.5 : 0));
}
export async function readTable(r: Reader, report: Report, extension = false) {
  const { width: w, height: h } = r;
  report("Finding headings…");
  const top = await r.read([0, 0, w, h * 0.38], "11", 1.45);
  const options = lines(top, w * 0.008)
    .map((l) => ({ y: l[0].y, cols: headings(l) }))
    .sort((a, b) => b.cols.length - a.cols.length);
  const header = options[0];
  if (
    !header ||
    header.cols.length < 2 ||
    (!extension && !header.cols.some((c) => c.key === "Player"))
  )
    throw Error(
      "Include the table headings and Player column in the first view. Check the order and try again.",
    );
  const { y, cols } = header;
  if (new Set(cols.map((c) => c.key)).size !== cols.length)
    throw Error("Repeated headings. Crop to a single table and retry.");
  const bands = centres(r, y + w * 0.011);
  const gaps = bands
    .slice(1, 10)
    .map((v, i) => v - bands[i])
    .filter((g) => g > w * 0.017 && g < w * 0.05)
    .sort((a, b) => a - b);
  const gap = gaps[Math.floor(gaps.length / 2)];
  const pitch = gap > w * 0.017 && gap < w * 0.05 ? gap : w * 0.0274;
  const ys: number[] = [];
  for (const cy of bands) {
    const d = cy - (ys.at(-1) ?? y);
    if (d < pitch * 0.65) continue;
    if (d > pitch * 1.38) break;
    ys.push(cy);
  }
  if (!ys.length)
    throw Error("No clear rows. Keep the full player table visible.");
  const rows = ys.map(() => recordOf());
  for (const [j, { key, x }] of cols.entries()) {
    report("Reading " + key + "…");
    const end = cols[j + 1]?.x ?? w * 0.943;
    const offset =
      (
        { Player: 1, Nation: 0.68, Morale: 0.62, Picked: 0.9 } as Record<
          string,
          number
        >
      )[key] || 0;
    const left = x + pitch * (key === "Inf" ? 0.08 : offset - 0.07);
    const width =
      key === "Picked"
        ? pitch * 1.65
        : key === "Inf"
          ? pitch * 0.96
          : end - left - pitch * 0.08;
    const cell = (cy: number): Box => [
      left,
      cy - pitch * 0.37,
      width,
      pitch * 0.74,
    ];
    if (["Ability", "Potential"].includes(key)) {
      ys.forEach((cy, i) =>
        put(
          rows[i],
          key,
          [],
          stars(r, [
            x,
            cy - pitch * 0.35,
            Math.min(end - x, pitch * 2.76),
            pitch * 0.7,
          ]),
          true,
        ),
      );
      continue;
    }
    const numeric = [
      "Age",
      "Form",
      "Starts",
      "Goals",
      "Assists",
      "Training Rating",
      "xG",
      "xA",
      "Avg Rat",
    ].includes(key);
    const digits =
      key === "Player"
        ? "name"
        : numeric
          ? "0123456789."
          : key === "Inf"
            ? "badge"
            : key === "Picked"
              ? "light"
              : "";
    const strip: Box = [
      left,
      ys[0] - pitch * 0.42,
      width,
      ys.at(-1)! - ys[0] + pitch * 0.84,
    ];
    // Check names against the English pass without using a player dictionary.
    const english =
      key === "Player" ? await r.read(strip, "6", Math.max(1, 98 / pitch)) : [];
    const words = await r.read(
      strip,
      "6",
      Math.max(
        1,
        (key === "Player"
          ? 112
          : key === "Nation"
            ? 60
            : key === "Inf"
              ? 118
              : 82) / pitch,
      ),
      digits,
    );
    for (const [i, cy] of ys.entries()) {
      let tokens = words
        .filter((t) => Math.abs(t.y - cy) < pitch * 0.36)
        .sort((a, b) => a.x - b.x);
      const before = tokens.map((t) => t.text).join(" ");
      const alternative = english
        .filter((t) => Math.abs(t.y - cy) < pitch * 0.36)
        .sort((a, b) => a.x - b.x);
      const other = alternative.map((t) => t.text).join(" ");
      let disputed = key === "Player" && other !== before;
      if (
        key === "Player" &&
        valid(key, other) &&
        (!valid(key, before) ||
          (clean(other) !== clean(before) &&
            Math.min(...alternative.map((t) => t.score)) >
              Math.min(...tokens.map((t) => t.score)) + 10))
      )
        tokens = alternative;
      const isPosition = key === "Position" || key === "Picked";
      if (
        (numeric || isPosition || key === "Player") &&
        (!before ||
          !valid(key, before) ||
          tokens.some((t) => t.score < 80) ||
          (key === "Picked" && /^[$sS][Il1t]$/.test(before)))
      ) {
        const retry = await r.read(
          cell(cy),
          "7",
          Math.max(2.5, 132 / pitch),
          digits,
        );
        const after = retry.map((t) => t.text).join(" ");
        disputed ||= !!before && !!after && before !== after;
        if (
          after &&
          valid(key, after) &&
          (!before ||
            !valid(key, before) ||
            Math.min(...retry.map((t) => t.score)) >
              Math.min(...tokens.map((t) => t.score)))
        )
          tokens = retry;
      }
      const raw = tokens.map((t) => t.text).join(" ");
      const corrected = ["Training Rating", "Avg Rat"].includes(key)
        ? rating(r, cell(cy), raw)
        : isPosition
          ? positionText(raw.replace(/^[$s](?=\d+$)/, "S"))
          : key === "Starts" && repeatedOne(r, cell(cy), tokens[0])
            ? "11"
            : key === "Wage After Tax"
              ? raw.replace(/ p[jl]?w$/i, " p/w")
              : raw;
      put(
        rows[i],
        key,
        tokens,
        corrected,
        disputed ||
          (!isPosition && corrected !== raw) ||
          (key === "Player" &&
            (/[^\p{L}\p{M} .’'–-]/u.test(raw) ||
              tokens.some((t) => t.score < 87))) ||
          (key === "Inf" && !!raw && !/^[A-Za-z]{2,4}$/.test(raw)) ||
          (isPosition &&
            !/^(?:(?:GK|D|WB|DM|M|AM|ST)(?:\s*\([RLC]+\))?|S\d+)$/.test(
              corrected,
            )) ||
          tokens.some(
            (t) => Math.abs(t.y - cy) > pitch * 0.24 || t.h > pitch * 0.68,
          ) ||
          tokens.some((t) => t.x + t.w > left + width - 3),
      );
    }
  }
  return rows;
}

export async function readProfile(r: Reader, report: Report) {
  const { width: w, height: h } = r;
  report("Finding attribute sections…");
  const row = recordOf();
  const scan = await r.read([0, 0, w, h * 0.48], "11", 1.25);
  const anchor = (name: string) => scan.find((t) => clean(t.text) === name);
  const mental = anchor("mental"),
    physical = anchor("physical");
  if (
    !mental ||
    !physical ||
    physical.x <= mental.x ||
    Math.abs(mental.y - physical.y) > w * 0.02
  )
    throw Error(
      "Could not locate Mental and Physical. Include the complete profile and check the import mode.",
    );
  const unit = physical.x - mental.x;
  const y = mental.y;
  const first = anchor("technical") || anchor("goalkeeping");
  const columns = [first?.x ?? mental.x - unit, mental.x, physical.x];
  const keeper = first && clean(first.text) === "goalkeeping";
  for (const [j, x] of columns.entries()) {
    report(
      [
        "Reading skills…",
        "Reading mental attributes…",
        "Reading physical attributes…",
      ][j],
    );
    const labels = groups[j === 0 && keeper ? 3 : j];
    const box: Box = [
      x - unit * 0.015,
      y + unit * 0.055,
      unit * 0.95,
      Math.min(unit * 1.82, h - y - unit * 0.06),
    ];
    const words = await r.read(box, "6", Math.max(1.35, 480 / unit));
    const nums = await r.read(
      [x + unit * 0.765, box[1], unit * 0.16, box[3]],
      "6",
      Math.max(1.65, 600 / unit),
      "0123456789",
    );
    for (const k of labels) put(row, k, []);
    for (const line of lines(words, unit * 0.046)) {
      const label = line.filter((t) => t.x < x + unit * 0.75);
      const key = clean(label.map((t) => t.text).join(""));
      const k = labels.find((s) => clean(s) === key);
      if (!k) continue;
      const cy = label[0].y;
      let value = nums.filter((t) => Math.abs(t.y - cy) < unit * 0.045);
      const inline = line.find(
        (t) => t.x > x + unit * 0.75 && /^\d+$/.test(t.text),
      );
      if (!value.length && inline) value = [inline];
      const original = value.map((t) => t.text).join("");
      const mismatch = !!inline && inline.text !== original;
      if (
        value.length !== 1 ||
        !valid(k, original) ||
        value[0].score < 78 ||
        mismatch
      ) {
        const retry = await r.read(
          [x + unit * 0.767, cy - unit * 0.052, unit * 0.16, unit * 0.105],
          "8",
          2,
          "0123456789",
        );
        if (retry.length === 1 && valid(k, retry[0].text)) value = retry;
      }
      row.flags = row.flags.filter((s) => s !== k);
      const twice = repeatedOne(
        r,
        [x + unit * 0.765, cy - unit * 0.052, unit * 0.16, unit * 0.105],
        value[0],
      );
      put(
        row,
        k,
        value,
        twice ? "11" : undefined,
        twice ||
          mismatch ||
          (!!original && original !== value[0]?.text) ||
          value.length !== 1,
      );
    }
    if (j === 2) {
      const gk = await r.read(
        [x, y + unit * 1.1, unit * 0.93, unit * 0.125],
        "7",
        1.5,
      );
      const rating = gk
        .map((t) => t.text)
        .join(" ")
        .match(/Goalkeeper Rating\s*(\d+\s*\/\s*10)/i);
      if (rating) put(row, "Goalkeeper Rating", [], rating[1], true);
    }
  }
  report("Reading player details…");
  // Header and side-panel regions relative to the detected attribute grid.
  const left = columns[0] - unit * 0.83;
  const top = Math.max(0, y - unit * 0.74);
  const read = async (k: string, box: Box, mode = "7") =>
    put(row, k, await r.read(box, mode, 1.65));
  const nameBox: Box = [left, top, unit * 1.56, unit * 0.164];
  const firstName = await r.read(nameBox, "7", 1.75);
  const secondName = await r.read(nameBox, "7", 2, "name");
  const nameText = (tokens: Token[]) => tokens.map((t) => t.text).join(" ");
  put(
    row,
    "Player",
    secondName.length ? secondName : firstName,
    undefined,
    nameText(firstName) !== nameText(secondName),
  );
  const shirt = row.values.Player.match(/\s+(\d{1,2})$/);
  if (shirt) {
    row.values.Player = row.values.Player.slice(0, shirt.index);
    put(row, "Number", [], shirt[1], true);
  }
  const bio = await r.read(
    [left, top + unit * 0.17, unit * 1.6, unit * 0.32],
    "6",
    1.5,
  );
  const facts = bio.map((t) => t.text).join(" ");
  for (const [k, re] of Object.entries({
    Position: /^(.+?)\s+\d{2}\s*y/i,
    Age: /(\d{2})\s*y/i,
    Born: /(\d{1,2}\/\d{1,2}\/\d{4})/,
    Nation: /\b([A-Z]{3})\s+\d+\s*caps/i,
    Caps: /(\d+)\s*caps/i,
    "International goals": /(\d+)\s*goals/i,
  }))
    put(
      row,
      k,
      bio,
      facts.match(re)?.[1] || "",
      k === "Position" || k === "Born",
    );
  await read("Club", [
    mental.x + unit * 0.64,
    top + unit * 0.1,
    unit * 0.82,
    unit * 0.14,
  ]);
  await read("Squad status", [
    mental.x + unit * 0.54,
    top + unit * 0.232,
    unit * 0.92,
    unit * 0.135,
  ]);
  await read("Value", [
    physical.x + unit * 0.7,
    top + unit * 0.15,
    unit * 0.31,
    unit * 0.108,
  ]);
  const pay = await r.read(
    [physical.x + unit * 0.515, top + unit * 0.26, unit * 0.91, unit * 0.12],
    "7",
    1.6,
  );
  const contract = pay.map((t) => t.text).join(" ");
  put(
    row,
    "Wage",
    pay,
    contract.match(/[£€$]\s*[\d.,]+[KMB]?\s*p\/[wmy]/i)?.[0] || "",
    true,
  );
  put(
    row,
    "Expires",
    pay,
    contract.match(/\d{1,2}\/\d{1,2}\/\d{4}/)?.[0] || "",
    true,
  );
  for (const [i, k] of ["Ability", "Potential"].entries())
    put(
      row,
      k,
      [],
      stars(r, [
        physical.x + unit * (1.518 + i * 0.514),
        top + unit * 0.24,
        unit * 0.46,
        unit * 0.13,
      ]),
      true,
    );
  const side = physical.x + unit * 1.06;
  const heightBox: Box = [side, y + unit * 0.29, unit * 0.48, unit * 0.125];
  const heightRead = await r.read(heightBox, "7", 2.2);
  put(row, "Height", heightRead, undefined, true);
  if (!valid("Height", row.values.Height)) {
    const retry = await r.read(heightBox, "7", 3, "0123456789'\"");
    if (retry.length && valid("Height", retry[0].text))
      row.values.Height = retry[0].text;
  }
  await read("Reputation", [
    side + unit * 0.66,
    y + unit * 0.29,
    unit * 0.65,
    unit * 0.125,
  ]);
  await read("Role", [
    columns[0] - unit * 0.95,
    y + unit * 0.88,
    unit * 0.85,
    unit * 0.13,
  ]);
  await read("Right foot", [
    physical.x + unit * 0.48,
    y + unit * 1.42,
    unit * 0.47,
    unit * 0.103,
  ]);
  await read("Personality", [side, y + unit * 0.58, unit * 1.25, unit * 0.135]);
  const traits = await r.read(
    [side, y + unit * 0.82, unit * 0.57, unit * 0.14],
    "7",
    1.6,
  );
  put(
    row,
    "Traits",
    traits,
    traits
      .map((t) => t.text)
      .join(" ")
      .match(/(\d+)\s*Traits?/i)?.[1] || "",
    true,
  );
  if (h > y + unit * 3.1) {
    await read("Happiness", [
      columns[0] - unit * 1.16,
      y + unit * 2.65,
      unit * 0.77,
      unit * 0.16,
    ]);
    await read("Fitness", [
      columns[0] - unit * 0.2,
      y + unit * 2.65,
      unit * 0.78,
      unit * 0.16,
    ]);
    const form: Box = [
      mental.x - unit * 0.23,
      y + unit * 2.88,
      unit * 0.255,
      unit * 0.105,
    ];
    const reading = await r.read(form, "7", 1.8, "0123456789.");
    put(
      row,
      "Form",
      reading,
      rating(r, form, reading.map((t) => t.text).join("")),
      true,
    );
    const totalY = y + unit * 3;
    const total = await r.read(
      [mental.x + unit * 0.74, totalY, unit * 0.31, unit * 0.13],
      "7",
      1.5,
    );
    if (total.some((t) => clean(t.text) === "total")) {
      for (const [i, k] of ["Apps", "Goals", "Assists", "Avg Rat"].entries()) {
        const box: Box = [
          mental.x + unit * (1.14 + i * 0.3),
          totalY,
          unit * 0.28,
          unit * 0.13,
        ];
        const words = await r.read(
          box,
          "7",
          1.6,
          i === 0 ? "0123456789()" : "0123456789.",
        );
        const text = words.map((w) => w.text).join("");
        put(row, k, words, i === 3 ? rating(r, box, text) : text, true);
      }
    }
    await read("Career apps", [
      side + unit * 0.56,
      y + unit * 3,
      unit * 0.26,
      unit * 0.14,
    ]);
    await read("Career goals", [
      side + unit * 0.84,
      y + unit * 3,
      unit * 0.25,
      unit * 0.14,
    ]);
  }
  if (Object.values(row.values).filter(Boolean).length < 6)
    throw Error(
      "Too few readable profile fields. Use the original screenshot.",
    );
  return [row];
}
