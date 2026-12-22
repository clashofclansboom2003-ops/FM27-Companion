"use client";

import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import Link from "next/link";
import PlayerAttributesGrid from "@/components/player-attributes-grid";
import { columns, empty, fields, issue, parseSquad, positions, wageAmount, type Draft, type Field, type Values } from "./parser";

import AttributeEditor, { type ProfileTarget, type RatingEdits } from "./attribute-editor";
import { normalizeDetails, type ProfileDetails } from "./full-profile";
import { profileValues } from "./profile-values";
import { normalizeProfile, type AttributeProfile } from "./attribute-profile";
import { readStars, withStars } from "./stars";
import { StarPicker, StarStrip } from "./star-picker";
import PAInput from "./pa-input";
import { paOverrideIssue, playerRatings, ratingFields, ratingLabels, type PlayerRatings, type RatingField } from "./ratings";

type List = "squad" | "targets";
type Tab = List | "compare";
type Player = ProfileTarget;
type Review = { rows: (Draft & { paEdit?: string; potentialWhite?: number })[]; list: List; id?: string };
const labels: Record<Tab, string> = { squad: "My Squad", targets: "Transfer Targets", compare: "Compare" };
const numeric = new Set<Field>(["age", "starts", "xg", "xa", "training", "ability", "potential", "wage"]);
type SortField = Field | RatingField;
const tableFields = ["name", "position", "age", ...ratingFields, "nation", "ability", "potential", "starts", "morale", "wage"] as const;
const isRating = (field: SortField): field is RatingField => Object.hasOwn(ratingLabels, field);

function RatingBadge({ field, ratings }: { field: RatingField; ratings?: PlayerRatings }) {
  if (!ratings || ratings[field] === null) return <>—</>;
  const value = ratings[field];
  const estimatedCA = field === "ca" && !ratings.calculated;
  const title = field === "ca"
    ? (estimatedCA ? "Estimated from available Ability stars, wage and training" : ["Calculated RCA", ...ratings.assumptions].join(" "))
    : field === "pa" ? (ratings.paSource === "manual" ? "Manual potential ability" : ratings.paFloor !== null && ratings.paCeiling !== ratings.paFloor ? `Estimated potential ability · scouting range ${ratings.paFloor}–${ratings.paCeiling}` : "Estimated potential ability") : "PA minus CA";
  return <span className={`sv-rating sv-rating-${field}`} title={title}>
    {field === "gap" ? "+" : ""}{value}{estimatedCA && <small>Est.</small>}{field === "pa" && ratings.paSource === "manual" && <small>Manual</small>}
  </span>;
}

function decode(value: string): Player[] {
  const data = JSON.parse(value);
  if (data?.version !== 1 || !Array.isArray(data.players)) throw new Error();
  const seen = new Set<string>();
  return data.players.map((player: Player) => {
    if (!player || typeof player.id !== "string" || !player.id || seen.has(player.id) ||
      !["squad", "targets"].includes(player.list) ||
      !columns.every((field) => typeof player.values?.[field] === "string" && player.values[field].length <= 150) ||
      issue("name", player.values.name)) throw new Error();
    if (player.paOverride !== undefined && (typeof player.paOverride !== "number" ||
      paOverrideIssue(String(player.paOverride), null))) throw new Error();
    seen.add(player.id);
    return {
      id: player.id, list: player.list, values: player.values, paOverride: player.paOverride,
      ...readStars(player.values, player),
      profile: player.profile === undefined ? undefined : normalizeProfile(player.profile),
      details: player.details === undefined ? undefined : normalizeDetails(player.details),
    };
  });
}

function show(field: Field, value: string, player?: Player) {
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

  useEffect(() => {
    try {
      const value = localStorage.getItem(storageKey);
      setPlayers(value ? decode(value) : []);
      setReady(true);
    } catch {
      setError("The browser could not read your saved squad. Your existing storage has been kept.");
    }
    function sync(event: StorageEvent) {
      if (event.key !== storageKey) return;
      try {
        setPlayers(event.newValue ? decode(event.newValue) : []);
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
      const first = a.values[field], second = b.values[field];
      if (!first || !second) return Number(!first) - Number(!second);
      const order = field === "wage" ? wageAmount(first) - wageAmount(second) :
        numeric.has(field) ? +first - +second : first.localeCompare(second, undefined, { numeric: true });
      return (descending ? -order : order) || a.values.name.localeCompare(b.values.name);
    });
  const comparisons = compare.map((id) => players.find((player) => player.id === id));
  const comparisonColumns = compareOrder ? [...comparisons].sort((a, b) => compareScore(a, b, compareOrder, true)) : comparisons;
  const warningCount = review?.rows.reduce((count, row) =>
    count + columns.filter((field) => row.notes[field] || issue(field, row.values[field])).length, 0) ?? 0;
  const missingName = review?.rows.some((row) => !!issue("name", row.values.name));

  const reviewPlayer = review?.id ? players.find(({ id }) => id === review.id) : undefined;
  const reviewStars = (row: Review["rows"][number]) => readStars(row.values, {
    potentialWhite: row.potentialWhite ?? reviewPlayer?.potentialWhite,
  });
  const reviewScores = review?.rows.map((row) => {
    const paOverride = row.paEdit === undefined ? reviewPlayer?.paOverride : row.paEdit ? Number(row.paEdit) : undefined;
    return playerRatings(row.values, reviewPlayer?.profile, { details: reviewPlayer?.details, paOverride, ...reviewStars(row) });
  }) ?? [];
  const invalidReviewPA = review?.rows.some((row, index) =>
    row.paEdit !== undefined && !!paOverrideIssue(row.paEdit, reviewScores[index].ca));

  function persist(update: (current: Player[]) => Player[], message: string | (() => string)) {
    try {
      const latest = localStorage.getItem(storageKey);
      const next = update(latest ? decode(latest) : []);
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
    begin(result.rows);
    setStatus(result.unmatched ? `${result.unmatched} rows from the next table view could not be matched.` : "");
  }

  function edit(index: number, field: Field, value: string) {
    setAccept(false);
    setReview((current) => current && {
      ...current,
      rows: current.rows.map((row, i) => i === index
        ? { values: { ...row.values, [field]: value }, notes: { ...row.notes, [field]: undefined } }
        : row),
    });
  }

  function save() {
    if (!review || !ready || missingName || invalidReviewPA || !review.rows.length || (warningCount && !accept)) return;
    const additions = review.rows.map((row) => ({
      ...reviewStars(row),
      id: review.id ?? crypto.randomUUID(), list: review.list, values: row.values,
      ...(row.paEdit !== undefined && { paOverride: row.paEdit ? Number(row.paEdit) : undefined }),
    }));
    if (persist((current) => review.id
      ? current.map((player) => player.id === review.id ? { ...player, ...additions[0] } : player)
      : [...current, ...additions],
      `Saved ${additions.length} ${additions.length === 1 ? "player" : "players"} to ${labels[review.list]}.`)) {
      setTab(review.list);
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
    const applyRatings = (player: Player): Player => withStars({
      ...player,
      paOverride: ratingEdits.paOverride === undefined ? player.paOverride : ratingEdits.paOverride ?? undefined,
    }, ratingEdits.stars ?? readStars(player.values, player));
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
      const backup = decode(await file.text());
      let added = 0;
      persist((current) => {
        const ids = new Set(current.map(({ id }) => id));
        const additions = backup.filter(({ id }) => !ids.has(id));
        added = additions.length;
        return [...current, ...additions];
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
      <header className="sv-heading sv:flex sv:flex-wrap sv:items-end sv:justify-between sv:gap-4">
        <div>
          <p className="sv-kicker">{view === "import" ? "Player workspace" : "FM27 Touch"}</p>
          <h1>{view === "import" ? "Import Players" : "Squad Viewer"}</h1>
          <p className="sv-muted">{view === "import" ? "Paste player tables or a full profile, review the details, then save." : "Review your squad, manage transfer targets and compare players."}</p>
        </div>
        {view === "import" && <div className="sv:flex sv:flex-wrap sv:gap-2">
          <label className="sv-button sv-file">Import backup<input type="file" accept=".json,application/json" disabled={!ready} onChange={importBackup} /></label>
          <button className="sv-button" disabled={!ready} onClick={exportBackup}>Export JSON</button>
        </div>}
      </header>

      {view === "lists" && <nav className="sv-tabs" aria-label="Squad Viewer">
        {(Object.keys(labels) as Tab[]).map((key) => (
          <button key={key} type="button" disabled={attributePlayer !== null} aria-current={tab === key ? "page" : undefined}
            onClick={() => { setTab(key); setQuery(""); setPosition(""); }}>
            {labels[key]} <span>{key === "compare" ? comparisons.filter(Boolean).length : players.filter((player) => player.list === key).length}</span>
          </button>
        ))}
      </nav>}

      {(status || error) && <p className={error ? "sv-message sv-error" : "sv-message"} role={error ? "alert" : "status"}>{error || status}</p>}

      {view === "import" && !review && attributePlayer === null ? <section className="sv-import-page sv:space-y-4" aria-label="Player import tools">
        <div className="sv-import-modes" role="tablist" aria-label="Import mode">
          <button type="button" role="tab" aria-selected={importMode === "table"} className={importMode === "table" ? "active" : ""} onClick={() => { setImportMode("table"); setError(""); setStatus(""); }}>
            <strong>Squad / Shortlist Table</strong><small>Paste paired scrolled table text using ===NEXT===</small>
          </button>
          <button type="button" role="tab" aria-selected={importMode === "profile"} className={importMode === "profile" ? "active" : ""} onClick={() => { setImportMode("profile"); setAttributePlayer(""); setError(""); setStatus(""); }}>
            <strong>Full Player Profile</strong><small>Paste full profile text, including the attribute values</small>
          </button>
        </div>
        {importMode === "table" ? <div className="sv-import sv:space-y-3">
          <label htmlFor="sv-table-paste">Player table text</label>
          <p className="sv-muted" id="sv-table-guide">Paste the first table view, then put ===NEXT=== on its own line before the scrolled view. Repeat for further pairs.</p>
          <textarea id="sv-table-paste" aria-describedby="sv-table-guide" value={source} onChange={(event) => setSource(event.target.value)} rows={7} spellCheck={false} />
          <button className="sv-button sv-primary" onClick={parse} disabled={!source.trim()}>Preview table</button>
        </div> : <div className="sv-import-help"><p>Paste a full player profile to extract attributes, footedness, contract, value and season figures. The preview will suggest an existing player match or let you save a new player to My Squad or Transfer Targets. CA is calculated from complete attributes; PA is estimated unless you enter a manual override.</p></div>}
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
          {!!warningCount && <p className="sv-note">Check yellow fields before saving. Set Ability and Potential using half-stars. Enter gold and white Potential stars separately.</p>}
          <div className="sv-scroll" tabIndex={0} aria-label="Editable preview table">
            <table className="sv-table sv-review">
              <thead><tr>{columns.map((field) => <th scope="col" key={field}>{fields[field]}</th>)}<th scope="col">PA override</th>{!review.id && <th scope="col">Row actions</th>}</tr></thead>
              <tbody>{review.rows.map((row, index) => (
                <tr key={index}>
                  {columns.map((field) => {
                    const warning = row.notes[field] || issue(field, row.values[field]);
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
                  <td><PAInput label={`${row.values.name || `Row ${index + 1}`} PA override`}
                    value={row.paEdit ?? String(reviewPlayer?.paOverride ?? "")} changed={row.paEdit !== undefined}
                    ratings={reviewScores[index]} onChange={(paEdit) => setReview((current) => current && {
                      ...current, rows: current.rows.map((item, i) => i === index ? { ...item, paEdit } : item),
                    })} /></td>
                  {!review.id && <td><button className="sv-button" aria-label={`Skip ${row.values.name || `row ${index + 1}`}`}
                    onClick={() => { setAccept(false); setReview({ ...review, rows: review.rows.filter((_, i) => i !== index) }); }}>Skip</button></td>}
                </tr>
              ))}</tbody>
            </table>
          </div>
          {!!warningCount && <label className="sv-check"><input type="checkbox" checked={accept} onChange={(event) => setAccept(event.target.checked)} /> Save with remaining highlighted fields</label>}
          {missingName && <p className="sv-note">Enter a valid name for each player or skip the row.</p>}
          <div className="sv:flex sv:flex-wrap sv:gap-2">
            <button className="sv-button sv-primary" disabled={!ready || !review.rows.length || missingName || invalidReviewPA || (!!warningCount && !accept)} onClick={save}>Save reviewed players</button>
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
                <h3>{player.values.name} · Attributes</h3>
                <PlayerAttributesGrid position={player.values.position} attributes={player.profile?.attributes}
                  leftFoot={player.details?.leftFoot} rightFoot={player.details?.rightFoot} />
              </section> : null)}
            </div>
          </> : <p className="sv-muted">Choose two players from either list to compare their details.</p>}
        </section>
      ) : (
        <>
          <section className="sv-panel sv:space-y-4" aria-labelledby="list-title">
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
            {!!visible.length && <p className="sv-muted sv-rating-key">CA and PA are out of 200. Est. marks baseline CA. PA is estimated unless marked Manual.</p>}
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
                        <button className="sv-name" onClick={() => begin([{ values: player.values, notes: {} }], player.list, player.id)}>{player.values.name}</button>
                        <button className="sv-attribute-action" aria-label={`Paste Player Attributes for ${player.values.name}`}
                          onClick={() => { setError(""); setStatus(""); setAttributePlayer(player.id); }}>Paste attributes</button>
                      </div>
                    : isRating(field) ? <RatingBadge field={field} ratings={scores.get(player.id)} /> : field === "position" && player.details?.positions ? player.details.positions : show(field, player.values[field], player)}</td>)}
                  <td><button className="sv-button sv-compare" aria-label={`Compare ${player.values.name}`} aria-pressed={compare.includes(player.id)} onClick={() => selectPlayer(player.id)}>
                    {compare.includes(player.id) ? "✓" : "+"}
                  </button></td>
                </tr>)}</tbody>
              </table>
            </div> : <p className="sv-empty">{!ready ? "Loading players…" : query || position ? "No players match these filters." : <>No players saved yet. <Link href="/import">Import Players</Link></>}</p>}
          </section>
        </>
      )}
    </>
  );
}
