"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import PlayerAttributesGrid, { attributeTier } from "@/components/player-attributes-grid";
import { groups } from "@/features/player-import/model";
import { playerRatings, qualityForRating, ratingDisplay, type RatingField } from "@/features/squad-viewer/ratings";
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
import { attributeValue, profilePositions } from "@/features/player-ratings/rca";

import { profileFields } from "@/features/squad-viewer/full-profile";
import { PlayerRemovalDialog, usePlayerRemoval } from "@/features/squad-viewer/player-removal";
import type { Values } from "@/features/squad-viewer/parser";

type Column = { key: string; label: string; group: string };
const base: Column[] = [
  { key: "name", label: "Player", group: "General" }, { key: "position", label: "Pos", group: "General" },
  { key: "age", label: "Age", group: "General" }, { key: "ca", label: "CA", group: "Ability & Value" },
  { key: "pa", label: "PA", group: "Ability & Value" }, { key: "gap", label: "Gap", group: "Ability & Value" },
  { key: "value", label: "Value", group: "Ability & Value" }, { key: "wage", label: "Wage", group: "Ability & Value" },
  { key: "expiry", label: "Contract", group: "Ability & Value" },
];
const cols: Column[] = [...base,
  ...["club", "nation", "status", "personality", "foot", "stars", "potentialStars", "starts", "xg", "xa", "average", "training"].map(key => ({ key, label: ({ club:"Club", nation:"Nation", status:"Status", personality:"Personality", foot:"Footedness", stars:"Ability ★", potentialStars:"Potential ★", starts:"Starts", xg:"xG", xa:"xA", average:"Avg Rating", training:"Training Rating", value:"Value", wage:"Wage", expiry:"Contract Expiry" } as Record<string,string>)[key], group: ["starts","xg","xa","average","training"].includes(key) ? "Performance" : ["club","nation","status","personality","foot"].includes(key) ? "General" : "Ability & Value" })),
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
const fromProfile = (p: Player, key: string) => key === "name" ? p.values.name : key === "position" ? (p.details?.positions || p.values.position) : key === "age" ? (p.values.age || p.details?.age) : key === "nation" ? p.values.nation : key === "personality" ? p.values.personality : key === "starts" ? p.values.starts : key === "xg" ? p.values.xg : key === "xa" ? p.values.xa : key === "training" ? p.values.training : key === "wage" ? p.details?.wage || p.values.wage : key === "club" ? p.details?.club || "—" : key === "status" ? p.details?.squadStatus || (p.list === "squad" ? "Squad" : "Target") : key === "expiry" ? p.details?.expiry || "—" : key === "value" ? p.details?.transferValue || "—" : key === "foot" ? p.profile?.preferredFoot || "—" : key === "average" ? p.details?.average || "—" : key.startsWith("attr:") ? p.profile?.attributes[key.slice(5)] || "—" : key === "stars" ? p.values.ability ? `${p.values.ability} ★` : "—" : key === "potentialStars" ? p.values.potential ? `${p.values.potential} ★` : "—" : "—";

const scopes = ["All Players", "Exclude My Squad", "My Squad Only", "Has Full Attributes Only"];
const ranges = [
  ["Age", "age"], ["CA", "ca"], ["PA", "pa"], ["Growth gap", "gap"],
  ["Max value (£)", "value"], ["Max wage (£ p/w)", "wage"], ["Expiry year", "expiry"],
];
const groupsByName = ["General", "Ability & Value", "Performance", "Technical", "Mental", "Physical", "Goalkeeping"];
const isRating = (key: string): key is RatingField => ["ca", "pa", "gap"].includes(key);
const isNumeric = (key: string) => ["age", "ca", "pa", "gap", "value", "wage", "expiry", "starts", "xg", "xa", "training", "average"].includes(key) || key.startsWith("attr:");
const expiryYear = (player: Player) => Number(player.details?.expiry?.match(/\d{4}$/)?.[0] ?? NaN);
const hasFullAttributes = (player: Player) => displayedAttributeSections(player.values.position).flat()
  .every((name) => attributeValue(player.profile?.attributes[name] ?? ""));

function contractDate(player: Player) {
  const match = player.details?.expiry?.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/);
  return match ? Date.UTC(Number(match[3]), Number(match[2]) - 1, Number(match[1])) : undefined;
}

function Icon({ name }: { name: "search" | "filters" | "columns" }) {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {name === "search" && <><circle cx="10.8" cy="10.8" r="5.8" /><path d="m15 15 4.5 4.5" /></>}
    {name === "filters" && <path d="M4 7h4m4 0h8M4 12h9m4 0h3M4 17h2m4 0h10M8 5v4m9 1v4m-7 1v4" />}
    {name === "columns" && <path d="M4 5h16v14H4zM9 5v14m6-14v14" />}
  </svg>;
}

function openDialog(node: HTMLDialogElement | null) {
  if (node && !node.open) node.showModal();
}

export default function PlayerDatabase({ storageKey, initialPlayerId, initiallyEditing = false }: { storageKey: string; initialPlayerId?: string; initiallyEditing?: boolean }) {
  const [players,setPlayers]=useState<Player[]>([]), [ready,setReady]=useState(false), [query,setQuery]=useState(""), [pool,setPool]=useState("All Players"), [pos,setPos]=useState<string[]>([]), [foot,setFoot]=useState(""), [expanded,setExpanded]=useState(false), [editor,setEditor]=useState(false), [selected,setSelected]=useState<string[]>(presets["Default Overview"]), [limits,setLimits]=useState<Record<string,[string,string]>>({}), [requirements,setRequirements]=useState<{name:string;min:string}[]>([]), [profileId,setProfile]=useState(initialPlayerId);
  const removal = usePlayerRemoval(storageKey, setPlayers);
  const [notice, setNotice] = useState("");
  useEffect(()=>{try{const raw=localStorage.getItem(storageKey);setPlayers(raw ? decodePlayers(raw) : []);}catch{setStarMessage("Could not read the saved player data.");}try{const layout=localStorage.getItem(`${storageKey}:database-columns`);if(layout){const parsed=JSON.parse(layout);if(Array.isArray(parsed)&&parsed.every(key=>typeof key==="string"&&cols.some(c=>c.key===key)))setSelected(parsed)}}catch{}setReady(true);const sync=(e:StorageEvent)=>{if (e.key !== storageKey) return; try { setPlayers(e.newValue ? decodePlayers(e.newValue) : []); } catch { setStarMessage("Could not read the latest player data."); }};window.addEventListener("storage",sync);return()=>window.removeEventListener("storage",sync)},[storageKey]);
  function saveColumns(keys:string[]){setSelected(keys);try{localStorage.setItem(`${storageKey}:database-columns`,JSON.stringify(keys))}catch{}}
  const scores=useMemo(()=>new Map(players.map(p=>[p.id,playerRatings(p.values,p.profile,p)])),[players]);
  const [sort, setSort] = useState({ key: "name", descending: false });

  function numericValue(player: Player, key: string) {
    if (isRating(key)) return scores.get(player.id)?.[key] ?? undefined;
    if (key === "value") return transferValuePounds(player.details?.transferValue);
    if (key === "wage") return wageAmount(player.details?.wage || player.values.wage);
    if (key === "expiry") return expiryYear(player);
    const raw = fromProfile(player, key);
    return raw && raw !== "—" ? Number(raw) : undefined;
  }

  const activeCount = Number(!!query) + Number(pool !== scopes[0]) + pos.length + Number(!!foot) +
    Object.values(limits).filter(([min, max]) => min || max).length + requirements.length;

  function resetFilters() {
    setQuery("");
    setPool(scopes[0]);
    setPos([]);
    setFoot("");
    setLimits({});
    setRequirements([]);
  }

  const visible = players.filter((player) => {
    const searchable = [player.values.name, player.values.nation, player.details?.club].join(" ").toLowerCase();
    if (query && !searchable.includes(query.toLowerCase())) return false;
    if (pool === "Exclude My Squad" && player.list === "squad") return false;
    if (pool === "My Squad Only" && player.list !== "squad") return false;
    if (pool === "Has Full Attributes Only" && !hasFullAttributes(player)) return false;
    const listed = [...profilePositions(player.values.position), ...profilePositions(player.details?.positions)];
    if (pos.length && !pos.some((chip) => chip === "WB"
      ? player.values.position === "WB" || listed.some((position) => position.startsWith("WB"))
      : listed.includes(chip))) return false;
    if (foot && player.profile?.preferredFoot !== foot) return false;
    for (const [key, [min, max]] of Object.entries(limits)) {
      if (!min && !max) continue;
      const value = numericValue(player, key);
      if (value == null || !Number.isFinite(value) || (min && value < Number(min)) || (max && value > Number(max))) return false;
    }
    return requirements.every((requirement) =>
      number(player.profile?.attributes[requirement.name] || "") >= Number(requirement.min || 0));
  }).sort((first, second) => {
    const nameOrder = first.values.name.localeCompare(second.values.name);
    let order: number;
    if (isNumeric(sort.key) || ["stars", "potentialStars"].includes(sort.key)) {
      const getValue = (player: Player) => {
        if (sort.key === "expiry") return contractDate(player);
        const stars = readStars(player.values, player);
        if (sort.key === "stars") return stars.abilityGold;
        if (sort.key === "potentialStars") return stars.potentialGold == null ? undefined : stars.potentialGold + stars.potentialWhite;
        return numericValue(player, sort.key);
      };
      const a = getValue(first);
      const b = getValue(second);
      if (a == null || b == null || !Number.isFinite(a) || !Number.isFinite(b)) {
        return Number(a == null || !Number.isFinite(a)) - Number(b == null || !Number.isFinite(b)) || nameOrder;
      }
      order = a - b;
    } else {
      order = (fromProfile(first, sort.key) || "").localeCompare(fromProfile(second, sort.key) || "");
    }
    return (sort.descending ? -order : order) || nameOrder;
  });
  const [developmentDraft, setDevelopmentDraft] = useState<DevelopmentDraft>({});
  const [profileDraft, setProfileDraft] = useState<ProfileDraft>({});
  const [attributeDraft, setAttributeDraft] = useState<Record<string, string>>({});
  const [editingDetails, setEditingDetails] = useState(initiallyEditing);
  const [starDraft, setStarDraft] = useState<StarRatings>();
  const [starMessage, setStarMessage] = useState("");

  function openProfile(player: Player) {
    setStarDraft(undefined);
    setDevelopmentDraft({});
    setProfileDraft({});
    setAttributeDraft({});
    setEditingDetails(false);
    setStarMessage("");
    setProfile(player.id);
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
      setStarMessage(player.list === "squad" ? "Moved to Transfer Targets." : "Moved to My Squad.");
    } catch {
      setStarMessage("Could not move this player. Reopen the profile and try again.");
    }
  }

  const activeProfile = players.find((player) => player.id === profileId);
  const hasDraft = !!starDraft || [developmentDraft, profileDraft, attributeDraft].some((draft) => Object.keys(draft).length);
  const previewProfile = activeProfile && (hasDraft ? applyDraft(activeProfile) : activeProfile);
  const profileRatings = previewProfile && (hasDraft
    ? playerRatings(previewProfile.values, previewProfile.profile, previewProfile)
    : scores.get(previewProfile.id));

  function display(p:Player,key:string, ratings = scores.get(p.id)){
    if (key === "stars" || key === "potentialStars") {
      const stars = readStars(p.values, p);
      return key === "stars" ? <StarStrip gold={stars.abilityGold} /> :
        <StarStrip gold={stars.potentialGold} white={stars.potentialWhite} />;
    }
    if (isRating(key)) {
      const field = key;
      const quality = qualityForRating(ratings, field);
      return <span className="db-rating"><b className={`db-pill db-${key}${quality ? ` db-quality-${quality}` : ""}`}>{ratingDisplay(ratings, field)}</b>
        {field !== "gap" && ratings?.estimated && ratings[field] != null && <small>Estimate</small>}
      </span>;
    }
    const raw=fromProfile(p,key) || "—";if(key.startsWith("attr:")&&raw!=="—")return <b data-score={raw} className={`db-attr tier-${attributeTier(raw)}`}>{raw}</b>;if(key==="name")return <button className="db-player" onClick={()=>openProfile(p)}><strong>{raw}</strong><small>{fromProfile(p,"club")} <i className={`db-status ${p.list}`}>{fromProfile(p,"status")}</i></small></button>;if(key==="status")return <i className={`db-status ${p.list}`}>{raw}</i>;if(key==="position"||key==="personality")return <span className="db-pill">{raw}</span>;return raw}
  return <section className="db-page">
    <div className="db-utility">
      <p className="db-breadcrumb">FM27 Space <span>/</span> <b>My imports</b></p>
      <label className="db-search">
        <Icon name="search" />
        <input type="search" aria-label="Quick search" placeholder="Player, club or nation" value={query}
          onChange={(event) => setQuery(event.target.value)} />
      </label>
    </div>
    <header className="db-head">
      <div>
        <h1>MY IMPORTS</h1>
      </div>
      <div className="db-actions">
        <Link className="db-button" href="/import">Import players</Link>
        <button type="button" className="db-button" onClick={() => setExpanded(!expanded)}
          aria-expanded={expanded} aria-controls="db-filter-drawer">
          <Icon name="filters" /> Filters {activeCount > 0 && <span className="db-count">{activeCount}</span>}
        </button>
        <button type="button" className="db-button" onClick={() => setEditor(true)} aria-haspopup="dialog">
          <Icon name="columns" /> Edit Columns
        </button>
      </div>
    </header>

    {notice && <p role="status" className="fm-action-notice">{notice}</p>}
    {removal.removed && <div className="fm-action-notice">
      <span role="status">Deleted {removal.removed.values.name}.</span>
      <button type="button" className="fm-player-button" onClick={() => {
        const name = removal.removed?.values.name;
        if (removal.undo()) setNotice(`Restored ${name}.`);
      }}>Undo delete</button>
      {removal.error && <span role="alert">{removal.error}</span>}
    </div>}
    {ready && profileId && !activeProfile && <p role="status">This player is unavailable in your saved players.</p>}
    <div className="db-toolbar">
      <nav className="db-pools" aria-label="Database scope filters">
        {scopes.map((scope) => <button type="button" key={scope} aria-pressed={pool === scope}
          onClick={() => setPool(scope)}>{scope}<small>{scope === scopes[0] ? players.length : scope === scopes[1] ? players.filter((player) => player.list !== "squad").length : scope === scopes[2] ? players.filter((player) => player.list === "squad").length : players.filter(hasFullAttributes).length}</small></button>)}
      </nav>
      <button type="button" className="db-reset" onClick={resetFilters} disabled={!activeCount}>Reset filters</button>
    </div>

    <section className="db-filters" id="db-filter-drawer" aria-label="Advanced filters" hidden={!expanded}>
      <div className="db-position-foot">
        <fieldset className="db-position">
          <legend>Position</legend>
          <div className="db-pills">
            {positions.map((position) => <button type="button" key={position} aria-pressed={pos.includes(position)}
              onClick={() => setPos((current) => current.includes(position) ? current.filter((item) => item !== position) : [...current, position])}>
              {position}
            </button>)}
          </div>
        </fieldset>
        <label className="db-field">Preferred foot
          <select value={foot} onChange={(event) => setFoot(event.target.value)}>
            <option value="">Any foot</option><option>Left</option><option>Right</option><option>Either</option>
          </select>
        </label>
      </div>
      <div className="db-ranges">
        {ranges.map(([label, key]) => <div className="db-field" key={key}>
          <span>{label}</span>
          <div className="db-range-pair">
            <input aria-label={`${label} minimum`} inputMode="numeric" placeholder="Min" value={limits[key]?.[0] || ""}
              onChange={(event) => setLimits({ ...limits, [key]: [event.target.value, limits[key]?.[1] || ""] })} />
            <input aria-label={`${label} maximum`} inputMode="numeric" placeholder="Max" value={limits[key]?.[1] || ""}
              onChange={(event) => setLimits({ ...limits, [key]: [limits[key]?.[0] || "", event.target.value] })} />
          </div>
        </div>)}
      </div>
      <div className="db-attribute-filter">
        <div className="db-attribute-title">Attribute minimums <small>Up to 4</small></div>
        <div className="db-attribute-list">
          {requirements.map((requirement, index) => <div className="db-attribute-rule" key={index}>
            <select aria-label={`Attribute ${index + 1}`} value={requirement.name}
              onChange={(event) => setRequirements(requirements.map((item, i) => i === index ? { ...item, name: event.target.value } : item))}>
              {groups.flat().map((name) => <option key={name}>{name}</option>)}
            </select>
            <input aria-label={`${requirement.name} minimum`} type="number" min="1" max="20" value={requirement.min}
              onChange={(event) => setRequirements(requirements.map((item, i) => i === index ? { ...item, min: event.target.value } : item))} />
            <button type="button" className="db-icon-button" aria-label={`Remove attribute ${index + 1}`}
              onClick={() => setRequirements(requirements.filter((_, i) => i !== index))}>×</button>
          </div>)}
          {requirements.length < 4 && <button type="button" className="db-button"
            onClick={() => setRequirements([...requirements, { name: groups[0][0], min: "12" }])}>+ Add attribute</button>}
        </div>
      </div>
    </section>

    {editor && <dialog ref={openDialog} className="db-dialog db-editor" aria-labelledby="db-columns-title"
      onClose={() => setEditor(false)} onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      <div className="db-dialog-body">
        <header className="db-dialog-head">
          <div><h2 id="db-columns-title">Edit Columns</h2><p>Choose the fields shown in your table.</p></div>
          <button type="button" className="db-icon-button" aria-label="Close column editor" onClick={() => setEditor(false)}>×</button>
        </header>
        <div className="db-presets" role="group" aria-label="Column presets">
          {Object.entries(presets).map(([name, keys]) => <button type="button" className="db-button" key={name}
            aria-pressed={keys.join("|") === selected.join("|")} onClick={() => saveColumns(keys)}>{name}</button>)}
        </div>
        <div className="db-checkgroups">
          {groupsByName.map((group) => <fieldset key={group}><legend>{group}</legend>
            {cols.filter((column) => column.group === group).map((column) => <label key={column.key}>
              <input type="checkbox" checked={selected.includes(column.key)} onChange={() =>
                saveColumns(selected.includes(column.key) ? selected.filter((key) => key !== column.key) : [...selected, column.key])} />
              {column.label}
            </label>)}
          </fieldset>)}
        </div>
        <footer className="db-dialog-footer"><span>{selected.length} columns selected</span>
          <button type="button" className="db-button" onClick={() => setEditor(false)}>Done</button>
        </footer>
      </div>
    </dialog>}

    <div className="db-tablebar">
      <span role="status">Showing <b>{visible.length}</b> of {players.length} players</span>
      <span>{selected.length} columns</span>
    </div>
    <div className="db-tablewrap" data-column-count={selected.length} role="region" aria-label="Player results" tabIndex={0}>
      {selected.length > 0 && <table className="db-table" aria-label="Player database">
        <thead><tr>{selected.map((key) => <th key={key} scope="col" className={isNumeric(key) ? "db-numeric" : undefined}
          aria-sort={sort.key === key ? (sort.descending ? "descending" : "ascending") : undefined}>
          <button type="button" className="db-sort" onClick={() => setSort({ key, descending: sort.key === key && !sort.descending })}>
            {cols.find((column) => column.key === key)?.label || key}
            <span aria-hidden="true">{sort.key === key ? (sort.descending ? "↓" : "↑") : "↕"}</span>
          </button>
        </th>)}</tr></thead>
        <tbody>{visible.map((player) => <tr key={player.id} onClick={(event) => {
          if (!(event.target as HTMLElement).closest("button")) openProfile(player);
        }}>
          {selected.map((key, index) => <td key={key} className={isNumeric(key) ? "db-numeric" : undefined}>
            {index === 0 && !selected.includes("name") ? <button type="button" className="db-cell-profile"
              aria-label={`Open profile for ${player.values.name}`} onClick={() => openProfile(player)}>{display(player, key)}</button>
              : display(player, key)}
          </td>)}
        </tr>)}</tbody>
      </table>}
      {ready && !visible.length && <div className="db-empty">
        <strong>{players.length ? "No players match these filters." : "No saved players yet."}</strong>
        {players.length ? <button type="button" className="db-reset" onClick={resetFilters}>Clear filters</button>
          : <Link href="/import">Import players</Link>}
      </div>}
      {ready && visible.length > 0 && !selected.length && <div className="db-empty">
        <strong>No columns selected.</strong>
        <button type="button" className="db-button" onClick={() => setEditor(true)}>Edit Columns</button>
      </div>}
    </div>
    {activeProfile && <dialog ref={openDialog} className="db-dialog db-profile" aria-labelledby="db-profile-title"
      onClose={() => setProfile(undefined)} onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      <section className="db-dialog-body">
        <button type="button" className="db-close db-icon-button" aria-label="Close player profile" onClick={() => setProfile(undefined)}>×</button><p className="db-kicker">PLAYER PROFILE</p><h2 id="db-profile-title">{activeProfile.values.name}</h2><p>{activeProfile.details?.club||"Club not recorded"} · {activeProfile.values.position||"Position unknown"} · Age {fromProfile(activeProfile, "age") || "—"}</p>
    <div className="fm-player-actions">
      <button type="button" className="fm-player-button" aria-expanded={editingDetails}
        onClick={() => setEditingDetails(!editingDetails)}>{editingDetails ? "Hide edit fields" : "Edit player"}</button>
      <button type="button" className="fm-player-button" disabled={hasDraft}
        onClick={() => move(activeProfile)}>{activeProfile.list === "squad" ? "Move to Transfer Targets" : "Move to My Squad"}</button>
      <button type="button" className="fm-player-button fm-danger" onClick={() => {
        setNotice("");
        removal.request(activeProfile);
      }}>Delete player</button>
    </div>
    {editingDetails && <ProfileFields values={activeProfile.values} details={activeProfile.details}
      draft={profileDraft} onChange={setProfileDraft} includeName />}
    <dl className="fm-profile-summary">
      {Object.entries({
        Height: activeProfile.details?.height,
        Nation: activeProfile.values.nation,
        ...Object.fromEntries(Object.entries(profileFields)
          .filter(([key]) => !["fullName", "height", "club", "age"].includes(key))
          .map(([key, label]) => [label, activeProfile.details?.[key as keyof typeof profileFields]])),
        Wage: activeProfile.details?.wage || activeProfile.values.wage,
        Personality: activeProfile.details?.personality || activeProfile.values.personality,
        Starts: activeProfile.values.starts,
        xG: activeProfile.values.xg,
        xA: activeProfile.values.xa,
        "Training rating": activeProfile.values.training,
        Morale: activeProfile.values.morale,
        "Preferred foot": activeProfile.profile?.preferredFoot,
        "Weak foot": activeProfile.profile?.weakFoot,
      }).filter(([label, value]) => value || label === "Height").map(([label, value]) =>
        <div key={label}><dt>{label}</dt><dd>{value || "Unknown"}</dd></div>)}
    </dl>
    <h3>Attributes</h3><PlayerAttributesGrid position={previewProfile?.values.position || activeProfile.values.position}
      attributes={editingDetails ? { ...activeProfile.profile?.attributes, ...attributeDraft } : previewProfile?.profile?.attributes}
      leftFoot={activeProfile.details?.leftFoot} rightFoot={activeProfile.details?.rightFoot}
      invalidAttributes={invalidAttributes} onAttributeChange={editingDetails ? (name, value) =>
        setAttributeDraft((draft) => ({ ...draft, [name]: value })) : undefined} />
    <div className="db-profilestats">{["ca","pa","gap"].map(k=><div key={k}><small>{k.toUpperCase()}</small>{display(activeProfile,k,profileRatings)}</div>)}</div>
    <PlayerStarPicker stars={starDraft ?? readStars(activeProfile.values, activeProfile)} onChange={(stars) => {
      setStarMessage("");
      setStarDraft(stars);
    }} />
    {profileRatings && <PositionRatings ratings={profileRatings} />}
    <DevelopmentFields saved={activeProfile.development} date={activeProfile.gameDate}
      draft={developmentDraft} onChange={setDevelopmentDraft} />
    {invalidDevelopment && <p role="status">Enter a valid in-game date and a percentage from 0 to 100.</p>}
    {(hasDraft || starMessage) && <div className="fm-profile-save">
      {hasDraft && <>
        <button type="button" className="fm-player-button" disabled={invalidDraft} onClick={() => saveRatings(activeProfile)}>Save player changes</button>
        <button type="button" className="fm-player-button" onClick={() => openProfile(activeProfile)}>Discard changes</button>
      </>}
      {starMessage && <p role="status">{starMessage}</p>}
    </div>}
    </section></dialog>}
    {removal.pending && <PlayerRemovalDialog name={removal.pending.values.name} error={removal.error}
      onCancel={removal.cancel} onDelete={() => { if (removal.remove()) setProfile(undefined); }} />}
  </section>
}
