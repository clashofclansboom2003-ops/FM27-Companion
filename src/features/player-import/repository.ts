import { createSupabaseBrowserClient as client } from "@/lib/authentication/supabase-browser";
import type { Values } from "./model";
export type Career = { id: string; name: string };
export type Player = {
  id: string;
  fields: Values;
  revision: number;
  as_of: string;
};
export type Entry = { id: string | null; revision: number; fields: Values };
export async function careers(): Promise<Career[]> {
  const { data, error } = await client()
    .from("fm_careers")
    .select("id,name")
    .order("name");
  if (error) throw error;
  return data;
}
export async function createCareer(name: string): Promise<Career> {
  const { data, error } = await client()
    .from("fm_careers")
    .insert({ name })
    .select("id,name")
    .single();
  if (error) throw error;
  return data;
}
export async function roster(id: string): Promise<Player[]> {
  const result: Player[] = [];
  for (;;) {
    const { data, error } = await client()
      .from("fm_players")
      .select("id,fields,revision,as_of")
      .eq("career_id", id)
      .order("id")
      .range(result.length, result.length + 499);
    if (error) throw error;
    if (!data.length) break;
    result.push(...data);
  }
  return result.sort((a, b) => a.fields.Player.localeCompare(b.fields.Player));
}
export async function persist(career: string, day: string, entries: Entry[]) {
  const { error } = await client().rpc("fm_import_players", {
    career,
    day,
    entries,
  });
  if (error) throw error;
}

export async function historyFor(id: string): Promise<Player[]> {
  const result: Player[] = [];
  for (;;) {
    const { data, error } = await client()
      .from("fm_snapshots")
      .select("id:player_id,fields,revision,as_of")
      .eq("player_id", id)
      .order("revision", { ascending: false })
      .range(result.length, result.length + 499);
    if (error) throw error;
    if (!data.length) return result;
    result.push(...data);
  }
}
