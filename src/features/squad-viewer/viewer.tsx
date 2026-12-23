"use client";

import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import Link from "next/link";
import PlayerAttributesGrid from "@/components/player-attributes-grid";
import { columns, empty, fields, issue, parseSquad, positions, shortlistFields, shortlistIssue, wageAmount, type Draft, type Field, type ShortlistField, type Values } from "./parser";

import AttributeEditor, { type RatingEdits } from "./attribute-editor";
import type { ProfileDetails } from "./full-profile";
import { profileValues } from "./profile-values";
import type { AttributeProfile } from "./attribute-profile";
import { readStars, withStars } from "./stars";
import { StarPicker, StarStrip } from "./star-picker";
import { applyProfileDraft } from "./profile-edit";
import PositionRatings from "./position-ratings";
import { playerRatings, qualityForRating, ratingDisplay, ratingFields, ratingLabels, type PlayerRatings, type RatingField } from "./ratings";

import { clean } from "@/features/player-import/model";
import { PlayerRemovalDialog, usePlayerRemoval } from "./player-removal";
import { decodePlayers, mergePlayerBackup, type ProfileTarget } from "./player-storage";

type List = "squad" | "targets";
type Tab = List | "compare";
type Player = ProfileTarget;
type Review = { rows: (Draft & { potentialWhite?: number })[]; list: List; id?: string };
const labels: Record<Tab, string> = { squad: "My Squad", targets: "Transfer Targets", compare: "Compare" };
const numeric = new Set<Field>(["age", "starts", "xg", "xa", "training", "ability", "potential", "wage"]);
const shortlistColumns: Field[] = ["name", "position", "age", "wage"];
const shortlistDetailKeys = Object.keys(shortlistFields) as ShortlistField[];
type SortField = Field | RatingField;
const tableFields = ["name", "position", "age", ...ratingFields, "nation", "ability", "potential", "starts", "morale", "wage"] as const;
const isRating = (field: SortField): field is RatingField => Object.hasOwn(ratingLabels, field);

function playerProfileHref(id: string, edit = false) {
  return `/database?player=${encodeURIComponent(id)}${edit ? "&edit=1" : ""}`;
}

function duplicateRows(rows: Draft[], saved: Player[]) {
  const duplicates = new Set<number>();
  const seen = new Map<string, string[]>();
  for (const { values } of saved) {
    const name = clean(values.name);
    seen.set(name, [...(seen.get(name) ?? []), values.age]);
  }
  rows.forEach(({ values }, index) => {
    const name = clean(values.name);
    if (!name) return;
    const ages = seen.get(name) ?? [];
    if (ages.some((age) => !age || !values.age || age === values.age)) duplicates.add(index);
    seen.set(name, [...ages, values.age]);
  });
  return duplicates;
}

function RatingBadge({ field, ratings }: { field: RatingField; ratings?: PlayerRatings }) {
  return <span className={`sv-rating sv-rating-${field}`}>
    <b className={qualityForRating(ratings, field) ? `sv-quality-${qualityForRating(ratings, field)}` : undefined}>{ratingDisplay(ratings, field)}</b>
    {field !== "gap" && ratings?.estimated && ratings[field] != null && <small>Estimate</small>}
  </span>;
}

function show(field: Field, value: string, player?: Player) {
  if (field === "wage" && player) return <span className="sv-wage">
    {value || player.details?.wage || "—"}
    {player.details?.transferValue && <small>Value {player.details.transferValue}</small>}
  </span>;
  if (player && (field === "ability" || field === "potential")) {
    const stars = readStars(player.values, player);
    return field === "ability" ? <StarStrip gold={stars.abilityGold} /> :
      <StarStrip gold={stars.potentialGold} white={stars.potentialWhite} />;
  }
  return value ? (field === "ability" || field === "potential" ? `${value} ★` : value) : "—";
}

export default function Viewer({ storageKey, initialTab, view = "lists" }: { storageKey: string; initialTab: Tab; view?: "lists" | "import" }) {
  const [players, setPlayers] = useState<Player[]>([]);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<Tab>(initialTab);
  const [source, setSource] = useState("");
  const [importMode, setImportMode] = useState<"table" | "profile">("table");
  const [review, setReview] = useState<Review | null>(null);
  const [attributePlayer, setAttributePlayer] = useState<string | null>(null);
  const [compareOrder, setCompareOrder] = useState<RatingField | "">("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [position, setPosition] = useState("");
  const [sort, setSort] = useState<{ field: SortField; descending: boolean }>({ field: "name", descending: false });
  const [compare, setCompare] = useState(["", ""]);
  const [accept, setAccept] = useState(false);
  const [allowDuplicates, setAllowDuplicates] = useState(false);
  const [savedListLink, setSavedListLink] = useState<List>();
  const removal = usePlayerRemoval(storageKey, setPlayers);

  useEffect(() => {
    try {
      const value = localStorage.getItem(storageKey);
      setPlayers(value ? decodePlayers(value) : []);
      setReady(true);
    } catch {
      setError("The browser could not read your saved squad. Your existing storage has been kept.");
    }
    function sync(event: StorageEvent) {
      if (event.key !== storageKey) return;
      try {
        setPlayers(event.newValue ? decodePlayers(event.newValue) : []);
      } catch {
        setError("The browser could not read an update from another tab.");
      }
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [storageKey]);

  const list: List = tab === "targets" ? "targets" : "squad";
  const scores = useMemo(() => new Map(players.map((player) =>
    [player.id, playerRatings(player.values, player.profile, player)])), [players]);
  const editing = players.find((player) => player.id === attributePlayer);

  function compareScore(a: Player | undefined, b: Player | undefined, field: RatingField, descending: boolean) {
    const first = a ? scores.get(a.id)?.[field] : null;
    const second = b ? scores.get(b.id)?.[field] : null;
    if (first == null || second == null) return Number(first == null) - Number(second == null);
    return descending ? second - first : first - second;
  }

  const visible = players.filter((player) => player.list === list &&
    (!position || player.values.position === position) &&
    [player.values.name, player.values.nation].some((value) => value.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())))
    .sort((a, b) => {
      const { field, descending } = sort;
      if (isRating(field)) {
        return compareScore(a, b, field, descending) || a.values.name.localeCompare(b.values.name);
      }
      const sortValue = (player: Player) => {
        if (field === "ability" || field === "potential") {
          const stars = readStars(player.values, player);
          if (field === "ability") return String(stars.abilityGold ?? "");
          return stars.potentialGold === undefined ? "" : String(stars.potentialGold + stars.potentialWhite);
        }
        return player.values[field];
      };
      const first = sortValue(a), second = sortValue(b);
      if (!first || !second) return Number(!first) - Number(!second);
      const order = field === "wage" ? wageAmount(first) - wageAmount(second) :
        numeric.has(field) ? +first - +second : first.localeCompare(second, undefined, { numeric: true });
      return (descending ? -order : order) || a.values.name.localeCompare(b.values.name);
    });
  const comparisons = compare.map((id) => players.find((player) => player.id === id));
  const comparisonColumns = compareOrder ? [...comparisons].sort((a, b) => compareScore(a, b, compareOrder, true)) : comparisons;
  const hasShortlist = review?.rows.some((row) => row.shortlist);
  const onlyShortlist = hasShortlist && review?.rows.every((row) => row.shortlist);
  const reviewColumns = onlyShortlist ? shortlistColumns : columns;
  const warningCount = review?.rows.reduce((count, row) =>
    count + (row.shortlist ? shortlistColumns : columns).filter((field) => row.notes[field] || issue(field, row.values[field])).length
    + (row.shortlist ? shortlistDetailKeys.filter((field) => shortlistIssue(field, row.shortlist![field])).length : 0), 0) ?? 0;
  const duplicates = review && !review.id ? duplicateRows(review.rows, players) : new Set<number>();
  const missingName = review?.rows.some((row) => !!issue("name", row.values.name));

  const reviewPlayer = review?.id ? players.find(({ id }) => id === review.id) : undefined;
  const reviewStars = (row: Review["rows"][number]) => readStars(row.values, {
    potentialWhite: row.potentialWhite ?? reviewPlayer?.potentialWhite,
  });
  const reviewScores = review?.rows.map((row) => {
    return playerRatings(row.values, reviewPlayer?.profile, {
      ...reviewPlayer, ...reviewStars(row),
    });
  }) ?? [];

  function persist(update: (current: Player[]) => Player[], message: string | (() => string)) {
    try {
      const latest = localStorage.getItem(storageKey);
      const next = update(latest ? decodePlayers(latest) : []);
      localStorage.setItem(storageKey, JSON.stringify({ version: 1, players: next }));
      setPlayers(next);
      setError("");
      setStatus(typeof message === "string" ? message : message());
      return true;
    } catch {
      setError("The browser could not save these changes. Your previous save is still available.");
      return false;
    }
  }

  function begin(rows: Draft[], destination = list, id?: string) {
    setReview({ rows, list: destination, id });
    setAllowDuplicates(false);
    setSavedListLink(undefined);
    setAccept(false);
    setError("");
  }

  function parse() {
    const result = parseSquad(source);
    if (!result.rows.length) {
      setError("No player rows found. Include the player names, ages and positions from the first table view.");
      setStatus("");
      return;
    }
    begin(result.rows, result.rows.every((row) => row.shortlist) ? "targets" : list);
    setStatus(result.unmatched ? `${result.unmatched} rows from the next table view could not be matched.` : "");
  }

  function edit(index: number, field: Field, value: string) {
    setAccept(false);
    setAllowDuplicates(false);
    setReview((current) => current && {
      ...current,
      rows: current.rows.map((row, i) => i === index
        ? { ...row, values: { ...row.values, [field]: value }, notes: { ...row.notes, [field]: undefined } }
        : row),
    });
  }

  function save() {
    if (!review || !ready || missingName || !review.rows.length || (warningCount && !accept) || (duplicates.size && !allowDuplicates)) return;
    const additions = review.rows.map((row) => ({
      ...reviewStars(row),
      id: review.id ?? crypto.randomUUID(), list: review.list, values: row.values,
      ...(row.shortlist && { details: row.shortlist }),
    }));
    if (persist((current) => {
      if (review.id) {
        const updated = additions[0];
        if (!current.some((player) => player.id === review.id)) throw new Error("Player missing");
        return current.map((player) => {
          if (player.id !== review.id) return player;
          const details = { ...player.details };
          const fields = { name: "fullName", age: "age", position: "positions", wage: "wage", personality: "personality" } as const;
          for (const field of Object.keys(fields) as (keyof typeof fields)[]) {
            if (updated.values[field] !== player.values[field]) {
              if (updated.values[field]) details[fields[field]] = updated.values[field];
              else delete details[fields[field]];
            }
          }
          return { ...player, ...updated, details };
        });
      }
      if (!allowDuplicates && duplicateRows(review.rows, current).size) {
        setPlayers(current);
        throw new Error("Duplicate added in another tab");
      }
      return [...current, ...additions];
    },
      `Saved ${additions.length} ${additions.length === 1 ? "player" : "players"} to ${labels[review.list]}.`)) {
      setTab(review.list);
      setSavedListLink(review.list);
      setReview(null);
      setSource("");
    }
  }

  function saveAttributes(profile: AttributeProfile, details: ProfileDetails | undefined, target: string, destination: List, ratingEdits: RatingEdits) {
    const newPlayer = target === "new";
    const currentTarget = players.find((player) => player.id === target);
    if (!newPlayer && !currentTarget) return;
    const id = newPlayer ? crypto.randomUUID() : target;
    const savedList = currentTarget?.list ?? destination;
    const name = profileValues(currentTarget?.values ?? empty(), details ?? {}).name;
    const applyRatings = (player: Player): Player => applyProfileDraft(withStars({
      ...player,
    }, ratingEdits.stars ?? readStars(player.values, player)), ratingEdits.details ?? {});
    if (persist((current) => {
      if (newPlayer) return [...current, applyRatings({ id, list: savedList, values: profileValues(empty(), details ?? {}), profile, details })];
      if (!current.some((player) => player.id === id)) throw new Error("Player missing");
      return current.map((player) => player.id !== id ? player : applyRatings(!details ? { ...player, profile } : {
        ...player,
        values: profileValues(player.values, details),
        details: { ...player.details, ...details },
        profile: { ...profile, attributes: { ...player.profile?.attributes, ...profile.attributes },
          weakFoot: profile.weakFoot || player.profile?.weakFoot || "",
          preferredFoot: profile.preferredFoot || player.profile?.preferredFoot || "" },
      }));
    }, `Saved attributes for ${name}.`)) {
      setAttributePlayer(null);
      setTab(savedList);
      setSavedListLink(savedList);
      setQuery("");
      setPosition("");
    }
  }

  function exportBackup() {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ version: 1, players }, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "fm27-squad-backup.json";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function importBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const backup = decodePlayers(await file.text());
      let added = 0;
      persist((current) => {
        const merged = mergePlayerBackup(current, backup);
        added = merged.added;
        return merged.players;
      }, () => `Restored ${added} players. Skipped ${backup.length - added} already in this browser.`);
    } catch {
      setError("This file is not a valid Squad Viewer backup.");
    }
  }

  function selectPlayer(id: string) {
    if (compare.includes(id)) {
      setCompare(compare.map((current) => current === id ? "" : current));
    } else {
      const free = compare.indexOf("");
      setCompare(free < 0 ? [compare[0], id] : compare.map((current, index) => index === free ? id : current));
    }
  }

  return (
    <>
      <header className={`sv-heading ${view === "lists" ? "sv-hero" : ""} sv:flex sv:flex-wrap sv:items-end sv:justify-between sv:gap-4 ${view === "import" ? "sv-import-heading" : ""}`}>
        <div>
          <p className="sv-kicker"><span aria-hidden="true" />{view === "import" ? "Player workspace" : "FM27 Touch"}</p>
          <h1>{view === "import" ? "Import Players" : "Squad Viewer"}</h1>
          <p className="sv-muted">{view === "import" ? "Paste player tables or a full profile, review the details, then save." : "Review your squad, manage transfer targets and compare players."}</p>
        </div>
        {view === "import" && <div className="sv:flex sv:flex-wrap sv:gap-2">
          <label className="sv-button sv-file">Import backup<input type="file" accept=".json,application/json" disabled={!ready} onChange={importBackup} /></label>
          <button className="sv-button" disabled={!ready} onClick={exportBackup}>Export JSON</button>
        </div>}
      </header>

      {view === "lists" && <Link className="sv-button" href="/import">Import players</Link>}
      {view === "lists" && <nav className="sv-tabs" aria-label="Squad Viewer">
        {(Object.keys(labels) as Tab[]).map((key) => (
          <button key={key} type="button" disabled={attributePlayer !== null} aria-current={tab === key ? "page" : undefined}
            onClick={() => { setTab(key); setQuery(""); setPosition(""); }}>
            {labels[key]} <span>{key === "compare" ? comparisons.filter(Boolean).length : players.filter((player) => player.list === key).length}</span>
          </button>
        ))}
      </nav>}

      {(status || error) && <p className={error ? "sv-message sv-error" : "sv-message"} role={error ? "alert" : "status"}>{error || status}</p>}

      {view === "import" && status && !error && savedListLink && <Link className="sv-button"
        href={savedListLink === "targets" ? "/squad/viewer?tab=targets" : "/squad/viewer"}>Open {labels[savedListLink]}</Link>}
      {removal.removed && <div className="fm-action-notice">
        <span role="status">Deleted {removal.removed.values.name}.</span>
        <button type="button" className="fm-player-button" onClick={() => {
          const name = removal.removed?.values.name;
          if (removal.undo()) setStatus(`Restored ${name}.`);
        }}>Undo delete</button>
        {removal.error && <span role="alert">{removal.error}</span>}
      </div>}
      {removal.pending && <PlayerRemovalDialog name={removal.pending.values.name} error={removal.error}
        onCancel={removal.cancel} onDelete={removal.remove} />}

      {view === "import" && !review && attributePlayer === null ? <section className="sv-import-page" aria-label="Player import tools">
        <div className="sv-import-modes" role="radiogroup" aria-label="Import mode">
          <button type="button" role="radio" aria-checked={importMode === "table"} className={importMode === "table" ? "active" : ""} onClick={() => { setImportMode("table"); setError(""); setStatus(""); }}>
            <span className="sv-mode-title"><i aria-hidden="true"/> <strong>Squad / Shortlist Table</strong></span><small>Paste a shortlist or paired squad tables</small><em>{importMode === "table" ? "ACTIVE" : "MULTI-ROW"}</em>
          </button>
          <button type="button" role="radio" aria-checked={importMode === "profile"} className={importMode === "profile" ? "active" : ""} onClick={() => { setImportMode("profile"); setAttributePlayer(""); setError(""); setStatus(""); }}>
            <span className="sv-mode-title"><i aria-hidden="true"/> <strong>Full Player Profile</strong></span><small>Paste full profile text, including the attribute values</small><em>{importMode === "profile" ? "ACTIVE" : "SINGLE PLAYER"}</em>
          </button>
        </div>
        {importMode === "table" ? <div className="sv-import sv-import-console">
          <div className="sv-editor-top"><div><label htmlFor="sv-table-paste">Player table text</label><p className="sv-muted" id="sv-table-guide">Paste a shortlist screenshot’s text, including its headings. For paired squad views, put <code>===NEXT===</code> on its own line before the scrolled view.</p></div><div className="sv-editor-tools"><span>{source ? source.split(/\r?\n/).length : 0} LINES · {source.length} CHARS</span><button type="button" onClick={() => setSource("Inf\nPlayer\nRec\nBest Pos\nBest Role\nAge\nClub\nNat\nHeight\nWorld Reputation\nTransfer Value\nWage\nMathys Tel\nAM (L) W\n21\n6'O\"\n£7OM\n£90K p/w\n===NEXT===")}>Load sample</button><button type="button" onClick={() => setSource("")}>Clear</button></div></div>
          <textarea id="sv-table-paste" aria-describedby="sv-table-guide" value={source} onChange={(event) => setSource(event.target.value)} rows={11} spellCheck={false} placeholder={"Name\tPos\tAge\tClub\nEstêvão\tAM (RC)\t19\tChelsea\n===NEXT===\nValue\tWage\tContract\n£99M\t£70K p/w\t30/6/2030"} />
          <div className="sv-editor-footer"><span>ⓘ Parsed players are staged locally before saving to your club database.</span><button className="sv-button sv-primary" onClick={parse} disabled={!source.trim()}>▦　Preview table</button></div>
        </div> : <div className="sv-import-help"><p>Paste a full player profile to extract attributes, footedness, contract, value and season figures. The preview will suggest an existing player match or let you save a new player to My Squad or Transfer Targets. Review the calculated CA and PA by position before saving.</p></div>}
      </section> : null}

      {attributePlayer !== null ? <AttributeEditor key={attributePlayer} initial={editing} players={players} list={list}
        allowScreenshot={view === "import"} onSave={saveAttributes} onCancel={() => setAttributePlayer(null)} /> : review ? (
        <section className="sv-panel sv:space-y-4" aria-labelledby="review-title">
          <div className="sv:flex sv:flex-wrap sv:items-end sv:justify-between sv:gap-3">
            <div><h2 id="review-title">Review players</h2><p className="sv-muted">{review.rows.length} rows · {warningCount} fields to check</p></div>
            <label className="sv:flex sv:items-center sv:gap-2">Save to
              <select value={review.list} onChange={(event) => setReview({ ...review, list: event.target.value as List })}>
                <option value="squad">My Squad</option><option value="targets">Transfer Targets</option>
              </select>
            </label>
          </div>
          {hasShortlist && <p className="sv-muted">Club badges, flags and reputation stars need a player profile or manual entry.</p>}
          {!!warningCount && <p className="sv-note">Check yellow fields before saving.{!onlyShortlist && " Set Ability and Potential using half-stars. Enter gold and white Potential stars separately."}</p>}
          <div className="sv-scroll" tabIndex={0} aria-label="Editable preview table">
            <table className="sv-table sv-review">
              <thead><tr>{reviewColumns.map((field) => <th scope="col" key={field}>{fields[field]}</th>)}
                {hasShortlist && shortlistDetailKeys.map((field) => <th scope="col" key={field}>{shortlistFields[field]}</th>)}
                {!onlyShortlist && <th scope="col">CA and PA</th>}{!review.id && <th scope="col">Row actions</th>}</tr></thead>
              <tbody>{review.rows.map((row, index) => (
                <tr key={index}>
                  {reviewColumns.map((field) => {
                    if (row.shortlist && !shortlistColumns.includes(field)) return <td key={field}>—</td>;
                    const warning = row.notes[field] || (field === "name" && duplicates.has(index) ? "Possible duplicate" : issue(field, row.values[field]));
                    const label = `${row.values.name || `Row ${index + 1}`} ${fields[field]}`;
                    return <td key={field} data-field={field} className={warning ? "sv-warning" : undefined}>
                      {field === "ability" || field === "potential" ?
                        <StarPicker label={label}
                          gold={field === "ability" ? reviewStars(row).abilityGold : reviewStars(row).potentialGold}
                          white={field === "potential" ? reviewStars(row).potentialWhite : undefined}
                          onChange={(gold, white) => {
                            edit(index, field, String(gold ?? ""));
                            if (field === "potential") setReview((current) => current && ({
                              ...current, rows: current.rows.map((item, i) => i === index ? { ...item, potentialWhite: white } : item),
                            }));
                          }} /> :
                        <input aria-label={label} value={row.values[field]} maxLength={150}
                          inputMode={numeric.has(field) && field !== "wage" ? "decimal" : undefined}
                          onChange={(event) => edit(index, field, event.target.value)} />}
                      {warning && <small>{warning}</small>}
                    </td>;
                  })}
                  {hasShortlist && shortlistDetailKeys.map((field) => {
                    const details = row.shortlist;
                    if (!details) return <td key={field}>—</td>;
                    const warning = shortlistIssue(field, details[field]);
                    return <td key={field} className={warning ? "sv-warning" : undefined}>
                      <input aria-label={`${row.values.name} ${shortlistFields[field]}`} value={details[field]} maxLength={150}
                        onChange={(event) => {
                          const value = event.target.value;
                          setAccept(false);
                          setReview((current) => current && {
                            ...current,
                            rows: current.rows.map((item, i) => i === index
                              ? { ...item, shortlist: { ...details, [field]: value } } : item),
                          });
                        }} />
                      {warning && <small>{warning}</small>}
                    </td>;
                  })}
                  {!onlyShortlist && <td><RatingBadge field="ca" ratings={reviewScores[index]} />{" "}
                    <RatingBadge field="pa" ratings={reviewScores[index]} /></td>}
                  {!review.id && <td><button className="sv-button" aria-label={`Skip ${row.values.name || `row ${index + 1}`}`}
                    onClick={() => { setAccept(false); setAllowDuplicates(false); setReview({ ...review, rows: review.rows.filter((_, i) => i !== index) }); }}>Skip</button></td>}
                </tr>
              ))}</tbody>
            </table>
          </div>
          {!!warningCount && <label className="sv-check"><input type="checkbox" checked={accept} onChange={(event) => setAccept(event.target.checked)} /> Save with remaining highlighted fields</label>}
          {!!duplicates.size && <label className="sv-check"><input type="checkbox" checked={allowDuplicates}
            onChange={(event) => setAllowDuplicates(event.target.checked)} /> Save players marked as possible duplicates</label>}
          {missingName && <p className="sv-note">Enter a valid name for each player or skip the row.</p>}
          <div className="sv:flex sv:flex-wrap sv:gap-2">
            <button className="sv-button sv-primary" disabled={!ready || !review.rows.length || missingName || (!!warningCount && !accept) || (!!duplicates.size && !allowDuplicates)} onClick={save}>Save reviewed players</button>
            <button className="sv-button" onClick={() => { setReview(null); setError(""); setStatus(""); }}>Cancel review</button>
          </div>
        </section>
      ) : view === "import" ? null : tab === "compare" ? (
        <section className="sv-panel sv:space-y-4" aria-labelledby="compare-title">
          <h2 id="compare-title">Side-by-side comparison</h2>
          <div className="sv:grid sv:grid-cols-2 sv:gap-3">
            {compare.map((id, index) => <label className="sv-picker" key={index}>Player {index + 1}
              <select value={id} onChange={(event) => setCompare(compare.map((current, i) => i === index ? event.target.value : current))}>
                <option value="">Select a player</option>
                {(["squad", "targets"] as const).map((group) => <optgroup label={labels[group]} key={group}>
                  {players.filter((player) => player.list === group).map((player) =>
                    <option key={player.id} value={player.id} disabled={compare[1 - index] === player.id}>{player.values.name}</option>)}
                </optgroup>)}
              </select>
            </label>)}
          </div>
          {comparisons.some(Boolean) ? <>
            <label className="sv-order">Order comparison by
              <select aria-label="Order comparison by" value={compareOrder} onChange={(event) => setCompareOrder(event.target.value as RatingField | "")}>
                <option value="">Selection order</option>
                {ratingFields.map((field) => <option key={field} value={field}>{ratingLabels[field]} (highest first)</option>)}
              </select>
            </label>
            <div className="sv-scroll"><table className="sv-table sv-comparison">
              <thead><tr><th scope="col">Field</th>{comparisonColumns.map((player, index) => <th scope="col" key={index}>{player?.values.name || "Select a player"}</th>)}</tr></thead>
              <tbody>
                {ratingFields.map((field) => <tr key={field}><th scope="row">{field === "pa" ? "Potential Ability" : ratingLabels[field]}</th>
                  {comparisonColumns.map((player, index) => <td key={index}><RatingBadge field={field} ratings={player && scores.get(player.id)} /></td>)}
                </tr>)}
                {columns.filter((field) => field !== "name").map((field) => <tr key={field}>
                  <th scope="row">{fields[field]}</th>{comparisonColumns.map((player, index) => <td key={index}>{show(field, player?.values[field] ?? "", player)}</td>)}
                </tr>)}
              </tbody>
            </table></div>
            <div className="sv-comparison-attributes">
              {comparisonColumns.map((player) => player ? <section key={player.id}>
                <h3><Link href={playerProfileHref(player.id)}>{player.values.name}</Link></h3>
                <PositionRatings ratings={scores.get(player.id)!} />
                <PlayerAttributesGrid position={player.values.position} attributes={player.profile?.attributes}
                  leftFoot={player.details?.leftFoot} rightFoot={player.details?.rightFoot} />
              </section> : null)}
            </div>
          </> : <p className="sv-muted">Choose two players from either list to compare their details.</p>}
        </section>
      ) : (
        <>
          <section className="sv-panel sv-list-panel sv:space-y-4" aria-labelledby="list-title">
            <div className="sv:flex sv:flex-wrap sv:items-center sv:justify-between sv:gap-3">
              <div><h2 id="list-title">{labels[list]}</h2><p className="sv-muted">{visible.length} shown · Saved in this browser</p></div>
              <div className="sv:flex sv:flex-wrap sv:gap-2"><button className="sv-button" disabled={!ready} onClick={() => begin([{ values: empty(), notes: {} }])}>Add player</button></div>
            </div>
            <div className="sv:flex sv:flex-wrap sv:items-center sv:gap-3">
              <input type="search" aria-label="Search by player or nation" placeholder="Search by player or nation" value={query} onChange={(event) => setQuery(event.target.value)} />
              <select aria-label="Filter by position" value={position} onChange={(event) => setPosition(event.target.value)}>
                <option value="">All positions</option>{positions.map((code) => <option key={code}>{code}</option>)}
              </select>
              <select aria-label="Sort by rating" value={isRating(sort.field) ? `${sort.field}:${sort.descending ? "desc" : "asc"}` : ""}
                onChange={(event) => {
                  if (!event.target.value) { setSort({ field: "name", descending: false }); return; }
                  const [field, direction] = event.target.value.split(":");
                  setSort({ field: field as RatingField, descending: direction === "desc" });
                }}>
                <option value="">Sort by rating</option>
                {ratingFields.flatMap((field) => [
                  <option key={field + ":desc"} value={field + ":desc"}>{ratingLabels[field]} (highest first)</option>,
                  <option key={field + ":asc"} value={field + ":asc"}>{ratingLabels[field]} (lowest first)</option>,
                ])}
              </select>
              {!!comparisons.filter(Boolean).length && <button className="sv-button" onClick={() => setTab("compare")}>Compare selected ({comparisons.filter(Boolean).length})</button>}
            </div>
            {!!visible.length && <p className="sv-muted sv-rating-key">CA and PA use a 1–100 scale. The table shows the primary position.</p>}
            {visible.length ? <div className="sv-scroll" tabIndex={0} aria-label={labels[list] + " player table"}>
              <table className="sv-table">
                <thead><tr>{tableFields.map((field) => <th key={field} scope="col" aria-sort={sort.field === field ? sort.descending ? "descending" : "ascending" : undefined}>
                  <button onClick={() => setSort({ field, descending: sort.field === field ? !sort.descending : isRating(field) })}>
                    {field === "name" ? "Player" : isRating(field) ? ratingLabels[field] : fields[field]} {sort.field === field ? sort.descending ? "↓" : "↑" : "↕"}
                  </button>
                </th>)}<th scope="col">Compare</th></tr></thead>
                <tbody>{visible.map((player) => <tr key={player.id}>
                  {tableFields.map((field) => <td key={field}>{field === "name"
                    ? <div className="sv-player-actions">
                        <Link className="sv-name" href={playerProfileHref(player.id)}>{player.values.name}</Link>
                        <div className="fm-player-actions">
                          <Link className="sv-attribute-action" href={playerProfileHref(player.id, true)} aria-label={`Edit ${player.values.name}`}>Edit</Link>
                          <button type="button" className="sv-attribute-action fm-danger" aria-label={`Delete ${player.values.name}`}
                            onClick={() => { setError(""); setStatus(""); removal.request(player); }}>Delete</button>
                        </div>
                        <button type="button" className="sv-attribute-action" aria-label={`Edit table fields for ${player.values.name}`}
                          onClick={() => begin([{ values: player.values, notes: {} }], player.list, player.id)}>Edit table fields</button>
                        <button className="sv-attribute-action" aria-label={`Paste Player Attributes for ${player.values.name}`}
                          onClick={() => { setError(""); setStatus(""); setAttributePlayer(player.id); }}>Paste attributes</button>
                      </div>
                    : isRating(field) ? <RatingBadge field={field} ratings={scores.get(player.id)} /> : field === "position" && player.details?.positions ? player.details.positions : show(field, field === "wage" ? player.values.wage || player.details?.wage || "" : player.values[field], player)}</td>)}
                  <td><button className="sv-button sv-compare" aria-label={`Compare ${player.values.name}`} aria-pressed={compare.includes(player.id)} onClick={() => selectPlayer(player.id)}>
                    {compare.includes(player.id) ? "✓" : "+"}
                  </button></td>
                </tr>)}</tbody>
              </table>
            </div> : <p className="sv-empty">{!ready ? "Loading players…" : query || position ? <>No players match these filters. <button type="button" className="sv-button" onClick={() => { setQuery(""); setPosition(""); }}>Clear filters</button></> : <>No players saved yet. <Link href="/import">Import Players</Link></>}</p>}
          </section>
        </>
      )}
    </>
  );
}
