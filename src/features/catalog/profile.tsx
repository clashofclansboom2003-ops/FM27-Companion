import { Suspense } from "react";
import Portrait from "./portrait";
import Link from "next/link";
import { profile, sources, positions, type Details, type Source } from "./search";

const groups = {
  Technical: "corners crossing dribbling finishing first_touch free_kick_taking heading long_shots long_throws marking passing penalty_taking tackling technique",
  Mental: "aggression anticipation bravery composure concentration decisions determination flair leadership off_the_ball positioning teamwork vision work_rate",
  Physical: "acceleration agility balance jumping_reach natural_fitness pace stamina strength",
  Goalkeeping: "aerial_reach command_of_area communication eccentricity handling kicking one_on_ones punching reflexes rushing_out throwing",
  "Hidden attributes": "consistency dirtiness important_matches injury_proneness versatility",
};

export function Initials({ name }: { name: string }) {
  const parts = name.trim().split(/\s+/);
  return <span className="initials" aria-hidden>{parts[0][0]}{parts.length > 1 && parts.at(-1)?.[0]}</span>;
}

export function Ability({ value, potential }: { value: number; potential?: boolean }) {
  return <b className={potential ? "ability potential" : "ability"}>{value >= 1 && value <= 200 ? value : "—"}</b>;
}

function Rating({ label, value }: { label: string; value: string }) {
  const n = Number(value);
  const valid = n >= 1 && n <= 20;
  return <div className="rating"><span>{label.replaceAll("_"," ")}</span>
    <b className={n >= 16 ? "high" : n >= 12 ? "mid" : ""}>{valid ? value : "—"}</b></div>;
}

const birthday = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
});

async function PlayerPhoto({ player, name }: { player: Details; name: string }) {
  const id = player.unique_id;
  if (!/^[1-9]\d*$/.test(id) || !/^\d{4}-\d{2}-\d{2}$/.test(player.birth_date)) return null;
  const date = new Date(player.birth_date);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== player.birth_date) return null;

  // A save-local ID can refer to someone else. Require the FM27 edition,
  // matching birth date and an explicit portrait for this database ID.
  const src = `https://www.geniescout.com/scope/${id}.png`;
  try {
    const response = await fetch(`https://www.fmscout.com/player/${id}/player.html`, {
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(4500),
    });
    if (!response.ok) return null;
    const html = await response.text();
    const title = html.match(/<title>([^<]+)<\/title>/i)?.[1];
    const dob = html.match(/itemprop=["']birthDate["'][^>]*>\s*([^<]+)/i)?.[1];
    const normalize = (v: string) => v.trim().replace(/[-\s]+/g, " ").replace(/^0/, "").replace("Sept", "Sep");
    if (!title?.includes(" - FM27 - Football Manager 2027") || !dob ||
        normalize(dob) !== normalize(birthday.format(date)) || !html.includes(`src="${src}"`)) return null;
    return <Portrait src={src} name={name}/>;
  } catch {
    // The photo provider is optional. Never block the rest of the profile.
    return null;
  }
}

export async function PlayerProfile({ source, id, back }: { source: Source; id: number; back: string }) {
  const p = await profile(source, id);
  const returnLink = <Link className="scout-back" href={back}>← Back to results</Link>;
  if (!p) return <>{returnLink}<p>Player unavailable.</p></>;
  const name = p.name || p.full_name || "Player " + p.uid;
  const info = {
    "Full name": p.legal_name || p.full_name, Born: p.birth_date, Height: p.height_cm && p.height_cm+" cm",
    "Nation ID": p.nation_id, "Other nation IDs": p.second_nation_ids, "Player ID": p.unique_id,
    "Save ID": p.uid, "Left foot": p.left_foot, "Right foot": p.right_foot,
    "Squad status": p.contract_squad_status, "Contract type": p.contract_kind,
    Wage: p.contract_wage && Number(p.contract_wage).toLocaleString("en-GB"),
    Joined: p.club_join_date, "Contract starts": p.contract_start, "Contract ends": p.contract_end,
    "Loan from": p.loan_parent_club_name, "Loan ends": p.loan_end, "Home grown": p.home_grown_club_names,
    Morale: p.morale, "World reputation": p.reputation_world, "Home reputation": p.reputation_home,
    "Current reputation": p.reputation_current,
  };
  return <>
    {returnLink}
    <header className="dashboard-hero dossier">
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <Suspense key={source + id} fallback={null}>
          <PlayerPhoto player={p} name={name}/>
        </Suspense>
        <div style={{ minWidth: 0 }}>
          <p className="eyebrow">{sources[source].label} / {sources[source].date}</p>
          <h1>{name}</h1>
          <p>{p.club_name || "Club unknown"} · {p.natural_positions.replaceAll(";", " / ")} · Age {p.age || "—"}</p>
        </div>
      </div>
      <div className="ability-pair"><div>Current / 200<Ability value={+p.ability_current}/></div>
        <div>Potential / 200<Ability value={+p.ability_potential} potential/></div></div>
    </header>
    <p className="scout-note">{source === "legacy" ? "Historical FM23 ratings from an older save." : "Ratings from a career in progress, including generated players."} CA and PA are unverified. A dash means unavailable.</p>
    <h2>Hidden personality <small>/ 20</small></h2>
    <div className="personality">{Object.keys(p).filter(k => k.startsWith("personality_")).map(k =>
      <Rating key={k} label={k.slice(12)} value={p[k]}/>)}</div>
    <h2>Attributes <small>/ 20</small></h2>
    <div className="scout-grid">
      {Object.entries(groups).map(([title, keys]) => <section key={title} data-group={title}>
        <h3>{title}</h3>{keys.split(" ").map(k => <Rating key={k} label={k} value={p["attributes_"+k]}/>)}
      </section>)}
      <section className="positions"><h3>Positions</h3>{positions.map(k => <Rating key={k} label={k} value={p["positions_"+k.toLowerCase()]}/>)}</section>
    </div>
    <h2>Player details</h2>
    <dl className="scout-details">{Object.entries(info).filter(([,v]) => v).map(([k,v]) =>
      <div key={k}><dt>{k}</dt><dd>{v.replaceAll("_"," ")}</dd></div>)}</dl>
  </>;
}
