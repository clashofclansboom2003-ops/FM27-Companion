"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import PlayerAttributesGrid, { attributeTier } from "@/components/player-attributes-grid";
import { groups } from "@/features/player-import/model";
import { playerRatings, ratingDisplay, type RatingField } from "@/features/squad-viewer/ratings";
import { decodePlayers, saveRatingSnapshot, type ProfileTarget as Player } from "@/features/squad-viewer/player-storage";
import { transferValuePounds } from "@/features/squad-viewer/transfer-value";
import { wageAmount } from "@/features/squad-viewer/parser";
import { readStars, withStars, type StarRatings } from "@/features/squad-viewer/stars";
import { PlayerStarPicker, StarStrip } from "@/features/squad-viewer/star-picker";

import DevelopmentFields, { type DevelopmentDraft } from "@/features/squad-viewer/development-fields";
import PositionRatings from "@/features/squad-viewer/position-ratings";
import { isGameDate } from "@/features/player-ratings/ca-pa";

import ProfileFields from "@/features/squad-viewer/profile-fields";
import { applyProfileDraft, invalidProfileDraft, type ProfileDraft } from "@/features/squad-viewer/profile-edit";
import { displayedAttributeSections } from "@/features/squad-viewer/attribute-profile";
import { attributeValue } from "@/features/player-ratings/rca";

import type { Values } from "@/features/squad-viewer/parser";

type Column = { key: string; label: string; group: string };
const base: Column[] = [
  { key: "name", label: "Player", group: "General" }, { key: "position", label: "Pos", group: "General" },
  { key: "age", label: "Age", group: "General" }, { key: "ca", label: "CA", group: "Ability & Value" },
  { key: "pa", label: "PA", group: "Ability & Value" }, { key: "gap", label: "Gap", group: "Ability & Value" },
  { key: "value", label: "Value", group: "Ability & Value" }, { key: "wage", label: "Wage", group: "Ability & Value" },
  { key: "expiry", label: "Contract", group: "Ability & Value" },
];
const cols: Column[] = [...base.filter(c => c.key !== "value"),
  ...["club", "nation", "status", "personality", "foot", "stars", "potentialStars", "starts", "xg", "xa", "average", "training", "value", "wage", "expiry"].map(key => ({ key, label: ({ club:"Club", nation:"Nation", status:"Status", personality:"Personality", foot:"Footedness", stars:"Ability ★", potentialStars:"Potential ★", starts:"Starts", xg:"xG", xa:"xA", average:"Avg Rating", training:"Training Rating", value:"Value", wage:"Wage", expiry:"Contract Expiry" } as Record<string,string>)[key], group: ["starts","xg","xa","average","training"].includes(key) ? "Performance" : ["club","nation","status","personality","foot"].includes(key) ? "General" : "Ability & Value" })),
  ...groups.flatMap((group, i) => group.map(label => ({ key: `attr:${label}`, label, group: ["Technical", "Mental", "Physical", "Goalkeeping"][i] })))
];
const presets: Record<string,string[]> = {
  "Default Overview": base.map(c=>c.key),
  "Wonderkid Scouting": ["name","position","age","ca","pa","gap","attr:Pace","attr:Acceleration","attr:Dribbling","attr:Finishing","attr:Decisions"],
  "Contract & Wages": ["name","club","position","age","status","value","wage","expiry","ca","pa"],
  "Key Physicals": ["name","position","age","ca","pa","attr:Pace","attr:Acceleration","attr:Agility","attr:Balance","attr:Stamina","attr:Strength"],
};
const positions = ["GK","D (C)","D (R)","D (L)","WB","DM","M (C)","AM (R)","AM (L)","AM (C)","ST (C)"];
const number = (v: string) => Number(v.replace(/[^\d.]/g,"")) || 0;
const money = (v?: string) => v || "—";
const fromProfile = (p: Player, key: string) => key === "name" ? p.values.name : key === "position" ? (p.details?.positions || p.values.position) : key === "age" ? (p.values.age || p.details?.age) : key === "nation" ? p.values.nation : key === "personality" ? p.values.personality : key === "starts" ? p.values.starts : key === "xg" ? p.values.xg : key === "xa" ? p.values.xa : key === "training" ? p.values.training : key === "wage" ? p.details?.wage || p.values.wage : key === "club" ? p.details?.club || "—" : key === "status" ? p.details?.squadStatus || (p.list === "squad" ? "Squad" : "Target") : key === "expiry" ? p.details?.expiry || "—" : key === "value" ? p.details?.transferValue || "—" : key === "foot" ? p.profile?.preferredFoot || "—" : key === "average" ? p.details?.average || "—" : key.startsWith("attr:") ? p.profile?.attributes[key.slice(5)] || "—" : key === "stars" ? p.values.ability ? `${p.values.ability} ★` : "—" : key === "potentialStars" ? p.values.potential ? `${p.values.potential} ★` : "—" : "—";

export default function PlayerDatabase({ storageKey }: { storageKey: string }) {
  const [players,setPlayers]=useState<Player[]>([]), [ready,setReady]=useState(false), [query,setQuery]=useState(""), [pool,setPool]=useState("All Players"), [pos,setPos]=useState<string[]>([]), [foot,setFoot]=useState(""), [expanded,setExpanded]=useState(true), [editor,setEditor]=useState(false), [selected,setSelected]=useState<string[]>(presets["Default Overview"]), [limits,setLimits]=useState<Record<string,[string,string]>>({}), [requirements,setRequirements]=useState<{name:string;min:string}[]>([]), [profile,setProfile]=useState<Player|null>(null);
  useEffect(()=>{try{const raw=localStorage.getItem(storageKey);setPlayers(raw ? decodePlayers(raw) : []);}catch{setStarMessage("Could not read the saved player data.");}try{const layout=localStorage.getItem(`${storageKey}:database-columns`);if(layout){const parsed=JSON.parse(layout);if(Array.isArray(parsed)&&parsed.every(key=>typeof key==="string"&&cols.some(c=>c.key===key)))setSelected(parsed)}}catch{}setReady(true);const sync=(e:StorageEvent)=>{if (e.key !== storageKey) return; try { setPlayers(e.newValue ? decodePlayers(e.newValue) : []); } catch { setStarMessage("Could not read the latest player data."); }};window.addEventListener("storage",sync);return()=>window.removeEventListener("storage",sync)},[storageKey]);
  function saveColumns(keys:string[]){setSelected(keys);try{localStorage.setItem(`${storageKey}:database-columns`,JSON.stringify(keys))}catch{}}
  const scores=useMemo(()=>new Map(players.map(p=>[p.id,playerRatings(p.values,p.profile,p)])),[players]);
  const visible=players.filter(p=>{const score=scores.get(p.id);const searchable=[p.values.name,p.values.nation,p.details?.club].join(" ").toLowerCase();if(query&&!searchable.includes(query.toLowerCase()))return false;if(pool==="Exclude My Squad"&&p.list==="squad")return false;if(pool==="My Squad Only"&&p.list!=="squad")return false;if(pool==="Has Full Attributes Only"&&!displayedAttributeSections(p.values.position).flat().every(name=>attributeValue(p.profile?.attributes[name] ?? "")))return false;if(pos.length&&!pos.some(x=>p.values.position.includes(x)))return false;if(foot&&p.profile?.preferredFoot!==foot)return false;for(const [key,[min,max]] of Object.entries(limits)){const v=key==="ca"?score?.ca:key==="pa"?score?.pa:key==="gap"?score?.gap:key==="value"?transferValuePounds(p.details?.transferValue):key==="wage"?wageAmount(p.details?.wage || p.values.wage):key==="expiry"?number(p.details?.expiry||""):number(p.values[key as keyof Values]||"");if ((min || max) && (v == null || !Number.isFinite(v) || (min && v < Number(min)) || (max && v > Number(max))))return false}return requirements.every(r=>number(p.profile?.attributes[r.name]||"")>=Number(r.min||0))}).sort((a,b)=>a.values.name.localeCompare(b.values.name));
  const [developmentDraft, setDevelopmentDraft] = useState<DevelopmentDraft>({});
  const [profileDraft, setProfileDraft] = useState<ProfileDraft>({});
  const [attributeDraft, setAttributeDraft] = useState<Record<string, string>>({});
  const [editingDetails, setEditingDetails] = useState(false);
  const [starDraft, setStarDraft] = useState<StarRatings>();
  const [starMessage, setStarMessage] = useState("");

  function openProfile(player: Player) {
    setStarDraft(undefined);
    setDevelopmentDraft({});
    setProfileDraft({});
    setAttributeDraft({});
    setEditingDetails(false);
    setStarMessage("");
    setProfile(player);
  }

  function updatePlayer(id: string, update: (player: Player) => Player) {
    const raw = localStorage.getItem(storageKey);
    const latest = raw ? decodePlayers(raw) : [];
    const player = latest.find((item) => item.id === id);
    if (!player) throw new Error("Player missing");
    const updated = update(player);
    const next = latest.map((item) => item.id === id ? updated : item);
    localStorage.setItem(storageKey, JSON.stringify({ version: 1, players: next }));
    setPlayers(next);
  }

  const invalidAttributes = Object.keys(attributeDraft).filter((key) =>
    attributeDraft[key] !== "" && !attributeValue(attributeDraft[key]));
  const minutes = developmentDraft.minutesText;
  const invalidDevelopment = (!!developmentDraft.gameDate && !isGameDate(developmentDraft.gameDate)) ||
    (!!minutes && (!Number.isFinite(Number(minutes)) || Number(minutes) < 0 || Number(minutes) > 100));
  const invalidDraft = invalidDevelopment || invalidProfileDraft(profileDraft) || invalidAttributes.length > 0;

  function applyDraft(player: Player): Player {
    const profile = Object.keys(attributeDraft).length ? {
      preferredFoot: player.profile?.preferredFoot ?? "",
      weakFoot: player.profile?.weakFoot ?? "",
      attributes: Object.fromEntries(Object.entries({ ...player.profile?.attributes, ...attributeDraft })
        .filter(([, value]) => value !== "")),
    } : player.profile;
    return {
      ...applyProfileDraft(starDraft ? withStars(player, starDraft) : player, profileDraft),
      development: {
        playingTime: minutes === undefined ? player.development?.playingTime : minutes === "" ? undefined : Number(minutes),
        youthTraining: developmentDraft.youthTraining ?? player.development?.youthTraining,
        facilities: developmentDraft.facilities === "unknown" ? undefined : developmentDraft.facilities ?? player.development?.facilities,
      },
      gameDate: (developmentDraft.gameDate ?? player.gameDate) || undefined,
      profile,
    };
  }

  function saveRatings(player: Player) {
    if (invalidDraft) return;
    try {
      updatePlayer(player.id, (stored) => saveRatingSnapshot(applyDraft(stored)));
      setStarDraft(undefined);
      setDevelopmentDraft({});
      setProfileDraft({});
      setAttributeDraft({});
      setEditingDetails(false);
      setStarMessage("Player profile saved.");
    } catch {
      setStarMessage("Could not save the player profile. Reopen it and try again.");
    }
  }

  function move(player: Player) {
    try {
      updatePlayer(player.id, (stored) => ({ ...stored, list: stored.list === "squad" ? "targets" : "squad" }));
      setProfile(null);
    } catch {
      setStarMessage("Could not move this player. Reopen the profile and try again.");
    }
  }

  const activeProfile = players.find((player) => player.id === profile?.id);
  const hasDraft = !!starDraft || [developmentDraft, profileDraft, attributeDraft].some((draft) => Object.keys(draft).length);
  const previewProfile = activeProfile && (hasDraft ? applyDraft(activeProfile) : activeProfile);
  const profileRatings = previewProfile && (hasDraft
    ? playerRatings(previewProfile.values, previewProfile.profile, previewProfile)
    : scores.get(previewProfile.id));

  const groupsByName=["General","Ability & Value","Performance","Technical","Mental","Physical","Goalkeeping"];
  function display(p:Player,key:string, ratings = scores.get(p.id)){
    if (key === "stars" || key === "potentialStars") {
      const stars = readStars(p.values, p);
      return key === "stars" ? <StarStrip gold={stars.abilityGold} /> :
        <StarStrip gold={stars.potentialGold} white={stars.potentialWhite} />;
    }
    if (["ca", "pa", "gap"].includes(key)) {
      const field = key as RatingField;
      return <span className="db-rating"><b className={`db-pill db-${key}`}>{ratingDisplay(ratings, field)}</b>
        {field !== "gap" && ratings?.estimated && ratings[field] != null && <small>Estimate</small>}
      </span>;
    }
    const raw=fromProfile(p,key) || "—";if(key.startsWith("attr:")&&raw!=="—")return <b className={`db-attr tier-${attributeTier(raw)}`}>{raw}</b>;if(key==="name")return <button className="db-player" onClick={()=>openProfile(p)}><strong>{raw}</strong><small>{fromProfile(p,"club")} <i className={`db-status ${p.list}`}>{fromProfile(p,"status")}</i></small></button>;if(key==="status")return <i className={`db-status ${p.list}`}>{raw}</i>;return raw}
  return <section className="db-page"><header className="db-head"><div><p className="db-kicker">Recruitment workspace</p><h1>Player Database</h1><p>One view of your squad, targets and imported players.</p></div><div className="db-actions"><button onClick={()=>setExpanded(!expanded)} aria-expanded={expanded}>⌕ Filters</button><button onClick={()=>setEditor(!editor)} aria-expanded={editor}>☷ Edit Columns</button></div></header>
    {expanded&&<section className="db-filters"><div className="db-search"><label>QUICK SEARCH<input placeholder="Player, club or nation" value={query} onChange={e=>setQuery(e.target.value)}/></label><div className="db-pools">{["All Players","Exclude My Squad","My Squad Only","Has Full Attributes Only"].map(x=><button key={x} className={pool===x?"active":""} onClick={()=>setPool(x)}>{x}</button>)}</div></div><div className="db-filter-grid"><label>POSITION<div className="db-pills">{positions.map(x=><button key={x} className={pos.includes(x)?"active":""} onClick={()=>setPos(pos.includes(x)?pos.filter(y=>y!==x):[...pos,x])}>{x}</button>)}</div></label><label>PREFERRED FOOT<select value={foot} onChange={e=>setFoot(e.target.value)}><option value="">Any foot</option><option>Left</option><option>Right</option><option>Either</option></select></label><div className="db-ranges">{[["Age","age"],["CA","ca"],["PA","pa"],["Growth gap","gap"],["Max value (£)","value"],["Max wage (£ p/w)","wage"],["Expiry year","expiry"]].map(([label,key])=><label key={key}>{label}<span><input aria-label={`${label} minimum`} placeholder="Min" value={limits[key]?.[0]||""} onChange={e=>setLimits({...limits,[key]:[e.target.value,limits[key]?.[1]||""]})}/><input aria-label={`${label} maximum`} placeholder="Max" value={limits[key]?.[1]||""} onChange={e=>setLimits({...limits,[key]:[limits[key]?.[0]||"",e.target.value]})}/></span></label>)}</div></div><div className="db-attribute-filter"><b>ATTRIBUTE MINIMUMS <small>Up to 4</small></b>{requirements.map((r,i)=><span key={i}><select value={r.name} onChange={e=>setRequirements(requirements.map((x,j)=>j===i?{...x,name:e.target.value}:x))}>{groups.flat().map(x=><option key={x}>{x}</option>)}</select><input aria-label={`${r.name} minimum`} type="number" min="1" max="20" value={r.min} onChange={e=>setRequirements(requirements.map((x,j)=>j===i?{...x,min:e.target.value}:x))}/><button onClick={()=>setRequirements(requirements.filter((_,j)=>j!==i))}>×</button></span>)}{requirements.length<4&&<button onClick={()=>setRequirements([...requirements,{name:groups[0][0],min:"12"}])}>＋ Add attribute</button>}</div><button className="db-reset" onClick={()=>{setQuery("");setPool("All Players");setPos([]);setFoot("");setLimits({});setRequirements([])}}>Reset filters</button></section>}
    {editor&&<section className="db-editor"><div className="db-presets">{Object.entries(presets).map(([name,keys])=><button key={name} onClick={()=>saveColumns(keys)}>{name}</button>)}</div><div className="db-checkgroups">{groupsByName.map(group=><fieldset key={group}><legend>{group}</legend>{cols.filter(c=>c.group===group).map(c=><label key={c.key}><input type="checkbox" checked={selected.includes(c.key)} onChange={()=>saveColumns(selected.includes(c.key)?selected.filter(x=>x!==c.key):[...selected,c.key])}/>{c.label}</label>)}</fieldset>)}</div><p>{selected.length>=12?"Extra columns enabled · table scrolls horizontally":"Fits tablet width without horizontal scrolling"}</p></section>}
    <div className="db-tablebar"><span>Showing <b>{visible.length}</b> of {players.length} players</span><span>{selected.length} columns</span></div><div className={`db-tablewrap ${selected.length>=12?"wide":""}`}><table className="db-table"><thead><tr>{selected.map(key=><th key={key}>{cols.find(c=>c.key===key)?.label||key}</th>)}</tr></thead><tbody>{visible.map(p=><tr key={p.id} onClick={e=>{if((e.target as HTMLElement).closest("button"))return;openProfile(p)}}>{selected.map(key=><td key={key}>{display(p,key)}</td>)}</tr>)}</tbody></table>{ready&&!visible.length&&<p className="db-empty">{players.length?"No players match these filters.":<>No saved players yet. <Link href="/import">Import Players</Link></>}</p>}</div>
    {activeProfile&&<div className="db-overlay" onClick={()=>setProfile(null)}><section className="db-profile" onClick={e=>e.stopPropagation()}><button className="db-close" onClick={()=>setProfile(null)}>×</button><p className="db-kicker">PLAYER PROFILE</p><h2>{activeProfile.values.name}</h2><p>{activeProfile.details?.club||"Club not recorded"} · {activeProfile.values.position||"Position unknown"} · Age {fromProfile(activeProfile, "age") || "—"}</p>
    {(activeProfile.details?.transferValue || activeProfile.details?.wage || activeProfile.values.wage) &&
      <p>Value {fromProfile(activeProfile, "value")} · Wage {fromProfile(activeProfile, "wage") || "—"}</p>}<div className="db-profilestats">{["ca","pa","gap"].map(k=><div key={k}><small>{k.toUpperCase()}</small>{display(activeProfile,k,profileRatings)}</div>)}</div><PlayerStarPicker stars={starDraft ?? readStars(activeProfile.values, activeProfile)} onChange={(stars) => {
      setStarMessage("");
      setStarDraft(stars);
    }} />
    {profileRatings && <PositionRatings ratings={profileRatings} />}
    <DevelopmentFields saved={activeProfile.development} date={activeProfile.gameDate}
      draft={developmentDraft} onChange={setDevelopmentDraft} />
    {invalidDevelopment && <p role="status">Enter a valid in-game date and a percentage from 0 to 100.</p>}
    <button className="db-reset" aria-expanded={editingDetails} onClick={() => setEditingDetails(!editingDetails)}>
      {editingDetails ? "Hide profile fields" : "Edit details and attributes"}
    </button>
    {editingDetails && <ProfileFields values={activeProfile.values} details={activeProfile.details}
      draft={profileDraft} onChange={setProfileDraft} />}
    {hasDraft && <button className="db-reset" disabled={invalidDraft}
      onClick={() => saveRatings(activeProfile)}>Save player changes</button>}
    {starMessage && <p role="status">{starMessage}</p>}
    <h3>Attributes</h3><PlayerAttributesGrid position={previewProfile?.values.position || activeProfile.values.position}
      attributes={editingDetails ? { ...activeProfile.profile?.attributes, ...attributeDraft } : previewProfile?.profile?.attributes}
      leftFoot={activeProfile.details?.leftFoot} rightFoot={activeProfile.details?.rightFoot}
      invalidAttributes={invalidAttributes} onAttributeChange={editingDetails ? (name, value) =>
        setAttributeDraft((draft) => ({ ...draft, [name]: value })) : undefined} /><button className="db-move" onClick={()=>move(activeProfile)}>{activeProfile.list==="squad"?"Add to Transfer Targets":"Move to My Squad"}</button></section></div>}
  </section>
}
