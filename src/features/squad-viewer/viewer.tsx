"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import { columns, empty, fields, issue, parseSquad, positions, wageAmount, type Draft, type Field, type Values } from "./parser";

type List = "squad" | "targets";
type Tab = List | "compare";
type Player = { id: string; list: List; values: Values };
type Review = { rows: Draft[]; list: List; id?: string };
const labels: Record<Tab, string> = { squad: "My Squad", targets: "Transfer Targets", compare: "Compare" };
const numeric = new Set<Field>(["age", "starts", "xg", "xa", "training", "ability", "potential", "wage"]);
const tableFields = ["name", "position", "age", "nation", "ability", "potential", "starts", "morale", "wage"] as const;

function decode(value: string): Player[] {
  const data = JSON.parse(value);
  if (data?.version !== 1 || !Array.isArray(data.players)) throw new Error();
  const seen = new Set<string>();
  return data.players.map((player: Player) => {
    if (!player || typeof player.id !== "string" || !player.id || seen.has(player.id) ||
      !["squad", "targets"].includes(player.list) ||
      !columns.every((field) => typeof player.values?.[field] === "string" && player.values[field].length <= 150) ||
      issue("name", player.values.name)) throw new Error();
    seen.add(player.id);
    return { id: player.id, list: player.list, values: player.values };
  });
}

function Stars({ value, label, onChange }: { value: string; label: string; onChange: (value: string) => void }) {
  const icons = [1, 2, 3, 4, 5].map((star) => <span key={star}>★</span>);
  const fill = issue("ability", value) ? 0 : Number(value) * 20;
  return (
    <div className="sv-stars">
      <span className="sv-starfill" aria-hidden="true">
        <span>{icons}</span><span style={{ clipPath: `inset(0 ${100 - fill}% 0 0)` }}>{icons}</span>
      </span>
      <div className="sv-starbuttons">
        {Array.from({ length: 10 }, (_, i) => (i + 1) / 2).map((star) => (
          <button type="button" key={star} title={`${star} stars`} aria-label={`${label} ${star} stars`}
            aria-pressed={value !== "" && +value === star} onClick={() => onChange(String(star))} />
        ))}
      </div>
      <button type="button" className="sv-button" onClick={() => onChange("")} aria-label={`Clear ${label}`}>
        {value ? `${value} ★` : "Unset"} ×
      </button>
    </div>
  );
}

function show(field: Field, value: string) {
  return value ? (field === "ability" || field === "potential" ? `${value} ★` : value) : "—";
}

export default function Viewer({ storageKey, initialTab }: { storageKey: string; initialTab: Tab }) {
  const [players, setPlayers] = useState<Player[]>([]);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<Tab>(initialTab);
  const [source, setSource] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [review, setReview] = useState<Review | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [position, setPosition] = useState("");
  const [sort, setSort] = useState<{ field: Field; descending: boolean }>({ field: "name", descending: false });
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
  const visible = players.filter((player) => player.list === list &&
    (!position || player.values.position === position) &&
    [player.values.name, player.values.nation].some((value) => value.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())))
    .sort((a, b) => {
      const { field, descending } = sort;
      const first = a.values[field], second = b.values[field];
      if (!first || !second) return Number(!first) - Number(!second);
      const order = field === "wage" ? wageAmount(first) - wageAmount(second) :
        numeric.has(field) ? +first - +second : first.localeCompare(second, undefined, { numeric: true });
      return (descending ? -order : order) || a.values.name.localeCompare(b.values.name);
    });
  const comparisons = compare.map((id) => players.find((player) => player.id === id));
  const warningCount = review?.rows.reduce((count, row) =>
    count + columns.filter((field) => row.notes[field] || issue(field, row.values[field])).length, 0) ?? 0;
  const missingName = review?.rows.some((row) => !!issue("name", row.values.name));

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
      setError("No player rows found. Include the names, ages and positions from the left screenshot.");
      setStatus("");
      return;
    }
    begin(result.rows);
    setStatus(result.unmatched ? `${result.unmatched} rows from the right screenshot could not be matched.` : "");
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
    if (!review || !ready || missingName || !review.rows.length || (warningCount && !accept)) return;
    const additions = review.rows.map(({ values }) => ({
      id: review.id ?? crypto.randomUUID(), list: review.list, values,
    }));
    if (persist((current) => [...current.filter(({ id }) => id !== review.id), ...additions],
      `Saved ${additions.length} ${additions.length === 1 ? "player" : "players"} to ${labels[review.list]}.`)) {
      setTab(review.list);
      setReview(null);
      setImportOpen(false);
      setSource("");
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
          <p className="sv-kicker">FM27 Touch</p>
          <h1>Squad Viewer</h1>
          <p className="sv-muted">Review screenshot text, track players and compare transfer targets.</p>
        </div>
        <div className="sv:flex sv:flex-wrap sv:gap-2">
          <label className="sv-button sv-file">Import backup<input type="file" accept=".json,application/json" disabled={!ready} onChange={importBackup} /></label>
          <button className="sv-button" disabled={!ready} onClick={exportBackup}>Export JSON</button>
        </div>
      </header>

      <nav className="sv-tabs" aria-label="Squad Viewer">
        {(Object.keys(labels) as Tab[]).map((key) => (
          <button key={key} type="button" aria-current={tab === key ? "page" : undefined}
            onClick={() => { setTab(key); setQuery(""); setPosition(""); }}>
            {labels[key]} <span>{key === "compare" ? comparisons.filter(Boolean).length : players.filter((player) => player.list === key).length}</span>
          </button>
        ))}
      </nav>

      {(status || error) && <p className={error ? "sv-message sv-error" : "sv-message"} role={error ? "alert" : "status"}>{error || status}</p>}

      {review ? (
        <section className="sv-panel sv:space-y-4" aria-labelledby="review-title">
          <div className="sv:flex sv:flex-wrap sv:items-end sv:justify-between sv:gap-3">
            <div><h2 id="review-title">Review players</h2><p className="sv-muted">{review.rows.length} rows · {warningCount} fields to check</p></div>
            <label className="sv:flex sv:items-center sv:gap-2">Save to
              <select value={review.list} onChange={(event) => setReview({ ...review, list: event.target.value as List })}>
                <option value="squad">My Squad</option><option value="targets">Transfer Targets</option>
              </select>
            </label>
          </div>
          {!!warningCount && <p className="sv-note">Check yellow fields before saving. Set Ability and Potential using the left or right half of a star.</p>}
          <div className="sv-scroll" tabIndex={0} aria-label="Editable preview table">
            <table className="sv-table sv-review">
              <thead><tr>{columns.map((field) => <th scope="col" key={field}>{fields[field]}</th>)}{!review.id && <th scope="col">Row actions</th>}</tr></thead>
              <tbody>{review.rows.map((row, index) => (
                <tr key={index}>
                  {columns.map((field) => {
                    const warning = row.notes[field] || issue(field, row.values[field]);
                    const label = `${row.values.name || `Row ${index + 1}`} ${fields[field]}`;
                    return <td key={field} data-field={field} className={warning ? "sv-warning" : undefined}>
                      {field === "ability" || field === "potential" ?
                        <Stars value={row.values[field]} label={label} onChange={(value) => edit(index, field, value)} /> :
                        <input aria-label={label} value={row.values[field]} maxLength={150}
                          inputMode={numeric.has(field) && field !== "wage" ? "decimal" : undefined}
                          onChange={(event) => edit(index, field, event.target.value)} />}
                      {warning && <small>{warning}</small>}
                    </td>;
                  })}
                  {!review.id && <td><button className="sv-button" aria-label={`Skip ${row.values.name || `row ${index + 1}`}`}
                    onClick={() => { setAccept(false); setReview({ ...review, rows: review.rows.filter((_, i) => i !== index) }); }}>Skip</button></td>}
                </tr>
              ))}</tbody>
            </table>
          </div>
          {!!warningCount && <label className="sv-check"><input type="checkbox" checked={accept} onChange={(event) => setAccept(event.target.checked)} /> Save with remaining highlighted fields</label>}
          {missingName && <p className="sv-note">Enter a valid name for each player or skip the row.</p>}
          <div className="sv:flex sv:flex-wrap sv:gap-2">
            <button className="sv-button sv-primary" disabled={!ready || !review.rows.length || missingName || (!!warningCount && !accept)} onClick={save}>Save reviewed players</button>
            <button className="sv-button" onClick={() => { setReview(null); setError(""); setStatus(""); }}>Cancel review</button>
          </div>
        </section>
      ) : tab === "compare" ? (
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
          {comparisons.some(Boolean) ? <div className="sv-scroll"><table className="sv-table sv-comparison">
            <thead><tr><th scope="col">Field</th>{comparisons.map((player, index) => <th scope="col" key={index}>{player?.values.name || "Select a player"}</th>)}</tr></thead>
            <tbody>{columns.filter((field) => field !== "name").map((field) => <tr key={field}>
              <th scope="row">{fields[field]}</th>{comparisons.map((player, index) => <td key={index}>{show(field, player?.values[field] ?? "")}</td>)}
            </tr>)}</tbody>
          </table></div> : <p className="sv-muted">Choose two players from either list to compare their details.</p>}
        </section>
      ) : (
        <>
          <section className="sv-panel sv:space-y-4" aria-labelledby="list-title">
            <div className="sv:flex sv:flex-wrap sv:items-center sv:justify-between sv:gap-3">
              <div><h2 id="list-title">{labels[list]}</h2><p className="sv-muted">{visible.length} shown · Saved in this browser</p></div>
              <div className="sv:flex sv:flex-wrap sv:gap-2">
                <button className="sv-button" disabled={!ready} onClick={() => begin([{ values: empty(), notes: {} }])}>Add player</button>
                <button className="sv-button sv-primary" disabled={!ready} aria-expanded={importOpen} onClick={() => setImportOpen(!importOpen)}>Paste screenshot text</button>
              </div>
            </div>
            {importOpen && <div className="sv-import sv:space-y-3">
              <label htmlFor="sv-ocr">Screenshot text</label>
              <p className="sv-muted" id="sv-guide">Paste the left screenshot first. Add ===NEXT=== on its own line, then paste the right screenshot. Repeat for additional pairs.</p>
              <textarea id="sv-ocr" aria-describedby="sv-guide" value={source} onChange={(event) => setSource(event.target.value)} rows={6} spellCheck={false} />
              <button className="sv-button sv-primary" onClick={parse} disabled={!source.trim()}>Preview players</button>
            </div>}
            <div className="sv:flex sv:flex-wrap sv:items-center sv:gap-3">
              <input type="search" aria-label="Search by player or nation" placeholder="Search by player or nation" value={query} onChange={(event) => setQuery(event.target.value)} />
              <select aria-label="Filter by position" value={position} onChange={(event) => setPosition(event.target.value)}>
                <option value="">All positions</option>{positions.map((code) => <option key={code}>{code}</option>)}
              </select>
              {!!comparisons.filter(Boolean).length && <button className="sv-button" onClick={() => setTab("compare")}>Compare selected ({comparisons.filter(Boolean).length})</button>}
            </div>
            {visible.length ? <div className="sv-scroll" tabIndex={0} aria-label={labels[list] + " player table"}>
              <table className="sv-table">
                <thead><tr>{tableFields.map((field) => <th key={field} scope="col" aria-sort={sort.field === field ? sort.descending ? "descending" : "ascending" : undefined}>
                  <button onClick={() => setSort({ field, descending: sort.field === field && !sort.descending })}>
                    {field === "name" ? "Player" : fields[field]} {sort.field === field ? sort.descending ? "↓" : "↑" : "↕"}
                  </button>
                </th>)}<th scope="col">Compare</th></tr></thead>
                <tbody>{visible.map((player) => <tr key={player.id}>
                  {tableFields.map((field) => <td key={field}>{field === "name"
                    ? <button className="sv-name" onClick={() => begin([{ values: player.values, notes: {} }], player.list, player.id)}>{player.values.name}</button>
                    : show(field, player.values[field])}</td>)}
                  <td><button className="sv-button sv-compare" aria-label={`Compare ${player.values.name}`} aria-pressed={compare.includes(player.id)} onClick={() => selectPlayer(player.id)}>
                    {compare.includes(player.id) ? "✓" : "+"}
                  </button></td>
                </tr>)}</tbody>
              </table>
            </div> : <p className="sv-empty">{!ready ? "Loading players…" : query || position ? "No players match these filters." : "No players saved yet."}</p>}
          </section>
        </>
      )}
    </>
  );
}
