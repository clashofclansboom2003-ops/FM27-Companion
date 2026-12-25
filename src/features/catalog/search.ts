import { readFile } from "node:fs/promises";
import { gunzip } from "node:zlib";
import { promisify } from "node:util";
import path from "node:path";

export const sources = {
  fm27: { label: "FM27", date: "Europe · 25 Jun 2027", count: 174032 },
  legacy: { label: "Legacy FM23", date: "12 Sep 2023", count: 434412 },
};
export type Source = keyof typeof sources;
export type Details = Record<string, string>;
export const positions = "GK SW DL DC DR WBL WBR DM ML MC MR AML AMC AMR STC".split(" ");
export const pageSize = 30;
type Row = [string, string, string, number, number, number, string, string, string];
const unzip = promisify(gunzip);

async function read<T>(file: string): Promise<T> {
  const bytes = await readFile(path.join(process.cwd(), "catalog", file + ".gz"));
  return JSON.parse((await unzip(bytes)).toString());
}

export async function profile(source: Source, id: number) {
  if (!Number.isInteger(id) || id < 0 || id >= sources[source].count) return;
  const [keys, group] = await read<[string[], string[][]]>(source + "-" + Math.floor(id / 1000));
  return Object.fromEntries(keys.map((key, i) => [key, group[id % 1000][i]])) as Details;
}

function fold(s: string) {
  return s.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "")
    .replace(/ø/g,"o").replace(/ł/g,"l").replace(/[đð]/g,"d").replace(/ı/g,"i")
    .replace(/ß/g,"ss").replace(/['’]/g,"").replace(/[-.]/g," ");
}

async function load(source: Source) {
  const rows = await read<Row[]>(source);
  return rows.map(([name, club, pos, age, ca, pa, aliases, unique, local], id) => ({
    source, id, name, club, pos, age, ca, pa, databaseId: unique,
    terms: fold([name, aliases, club, unique, local].join(" ")),
  })).sort((a,b) => b.ca - a.ca || b.pa - a.pa);
}

const cache: Partial<Record<Source, ReturnType<typeof load>>> = {};
function index(source: Source) {
  return cache[source] ??= load(source).catch(error => {
    delete cache[source];
    throw error;
  });
}

export async function search(source: Source | "all", q: string, position: string, sort: string, requested: number) {
  const words = fold(q).trim().split(/\s+/).filter(Boolean);
  const rows = source === "all" ? (await Promise.all([index("fm27"), index("legacy")])).flat() : await index(source);
  const matches = rows.filter(row => (!position || row.pos.split(";").includes(position))
    && words.every(word => row.terms.includes(word)));
  if (sort === "pa") matches.sort((a,b) => b.pa-a.pa || b.ca-a.ca);
  else if (sort === "age") matches.sort((a,b) => (a.age || 999)-(b.age || 999) || b.ca-a.ca);
  else if (source === "all") matches.sort((a,b) => b.ca-a.ca || b.pa-a.pa);
  const pages = Math.ceil(matches.length / pageSize);
  const page = Math.max(1, Math.min(requested, pages));
  return { total: matches.length, page, pages, rows: matches.slice((page-1)*pageSize, page*pageSize) };
}
