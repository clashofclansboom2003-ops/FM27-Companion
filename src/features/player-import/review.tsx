import { statGroups } from "./stat-groups";
import { useState } from "react";
import { automatic, candidates, clean, valid, type Row } from "./model";
import type { Entry, Player } from "./repository";

type Draft = Row & {
  skip?: boolean;
  selection?: { pool: Player[]; id: string };
};
export function Review({
  initial,
  players,
  save,
  locked,
  career,
}: {
  initial: Row[];
  players: Player[];
  save: (entries: Entry[], day: string) => void;
  locked: boolean;
  career: string;
}) {
  const [rows, set] = useState<Draft[]>(initial);
  const [day, date] = useState("");
  const [mode, show] = useState<"required" | "warnings" | "all">("required");
  const all = mode === "all";
  const [editing, focus] = useState("");
  const entries: Entry[] = [];
  const blockers = new Set<string>();
  let warnings = 0,
    errors = 0,
    optional = 0;
  const selected = rows.map((r) =>
    r.selection?.pool === players ? r.selection.id : automatic(r, players),
  );
  function change(i: number, patch: Partial<Draft>) {
    set(rows.map((r, j) => (i === j ? { ...r, ...patch } : r)));
  }
  const body = rows.map((r, i) => {
    const { values: v, flags, conflicts, skip } = r;
    const id = selected[i],
      name = v.Player?.trim() || "";
    const match = players.find((p) => p.id === id);
    const prior = match?.fields || {};
    const problems: string[] = [];
    const keys = [...new Set(["Player", ...Object.keys(v)])];
    const bad = keys.filter(
      (k) => conflicts[k] || !valid(k, v[k]?.trim() || ""),
    );
    const amber = keys.filter(
      (k) => !bad.includes(k) && v[k]?.trim() && flags.includes(k),
    );
    if (!skip) {
      if (!id) problems.push("Choose a saved record or a separate player.");
      if (
        rows.some(
          (other, j) =>
            j !== i &&
            !other.skip &&
            ((match && selected[j] === id) ||
              (name && clean(other.values.Player) === clean(name))),
        )
      )
        problems.push("Duplicate player. Rename or exclude one row.");
      if (
        players.some(
          (p) => p !== match && clean(p.fields.Player) === clean(name),
        )
      )
        problems.push(
          "Name already saved. Select that record or distinguish the name.",
        );
      if (match && day && day < match.as_of)
        problems.push("Use a date on or after " + match.as_of + ".");
      if (bad.length)
        blockers.add("Correct red fields or omit invalid optional values.");
      problems.forEach((m) => blockers.add(m));
      errors += bad.length + problems.length;
      optional += bad.filter((k) => k !== "Player" && !conflicts[k]).length;
      warnings += amber.length;
      entries.push({
        id: match?.id ?? null,
        revision: match?.revision ?? 0,
        fields: Object.fromEntries(
          Object.entries(v)
            .map(([k, value]) => [k, value.trim()])
            .filter(([, value]) => value),
        ),
      });
    }
    const visible = keys.filter(
      (k) =>
        all ||
        bad.includes(k) ||
        (mode === "warnings" && amber.includes(k)) ||
        editing === i + "-" + k ||
        (k === "Player" &&
          (problems.length ||
            (match && prior.Player !== name && r.selection?.pool === players))),
    );
    if (!all && (skip || !visible.length)) return null;
    const possible = candidates(
      name,
      players.map((p) => p.fields),
    );
    function edit(k: string, value: string) {
      const next = { ...conflicts };
      delete next[k];
      change(i, {
        values: { ...v, [k]: value },
        flags: flags.filter((f) => f !== k),
        conflicts: next,
        ...(k === "Player" ? { selection: undefined } : {}),
      });
    }
    return (
      <article className="review-row" key={i}>
        <div className="bar">
          <label>
            <input
              type="checkbox"
              checked={!skip}
              onChange={() => change(i, { skip: !skip })}
            />
            {i + 1} · {name || "Missing name"}
          </label>
          <span>
            {match
              ? "Update · " + match.fields.Player
              : id
                ? "New player"
                : "Match needed"}
          </span>
          {!!players.length && (all || !id || problems.length > 0) && (
            <select
              disabled={skip}
              aria-label={"Saved record " + (i + 1)}
              value={id}
              onChange={(e) =>
                change(i, { selection: { pool: players, id: e.target.value } })
              }
            >
              <option disabled value="">
                Choose record…
              </option>
              <option value="new">New player</option>
              {[...players]
                .sort(
                  (a, b) =>
                    Number(possible.includes(b.fields)) -
                    Number(possible.includes(a.fields)),
                )
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fields.Player} · {p.fields.Born || p.fields.Age}{" "}
                    {p.fields.Nation} · {p.as_of}
                  </option>
                ))}
            </select>
          )}
        </div>
        {problems.map((m) => (
          <small key={m}>{m}</small>
        ))}
        {statGroups(visible).map(({ name, fields }) => (
          <section key={name}>
            {all && <h4>{name}</h4>}
            <div className="fields">
              {fields.map((k) => (
                <div key={k}>
                  <label>
                    {k}
                    <span className="edit-value" data-value={v[k] || ""}>
                      <textarea
                        rows={1}
                        disabled={skip}
                        aria-label={k + " row " + (i + 1)}
                        className={
                          bad.includes(k)
                            ? "bad"
                            : amber.includes(k)
                              ? "warn"
                              : ""
                        }
                        value={v[k] || ""}
                        placeholder="Omitted"
                        onFocus={() => focus(i + "-" + k)}
                        onChange={(e) =>
                          edit(k, e.target.value.replace(/[\r\n]+/g, " "))
                        }
                      />
                    </span>
                  </label>
                  {r.raw[k] && r.raw[k] !== v[k] && (
                    <small>Read as {r.raw[k]}</small>
                  )}
                  {bad.includes(k) && (
                    <small>
                      {conflicts[k] ? "Conflicting readings" : "Check " + k}
                    </small>
                  )}
                  {conflicts[k]?.map((value) => (
                    <button key={value} onClick={() => edit(k, value)}>
                      Use {value}
                    </button>
                  ))}
                  {prior[k] && prior[k] !== v[k] && (
                    <button onClick={() => edit(k, prior[k])}>
                      Keep {prior[k]}
                    </button>
                  )}
                  {k !== "Player" && (bad.includes(k) || amber.includes(k)) && (
                    <button onClick={() => edit(k, "")}>Omit</button>
                  )}
                </div>
              ))}
            </div>
          </section>
        ))}
      </article>
    );
  });
  return (
    <fieldset className="box" disabled={locked}>
      <h2>Review import</h2>
      <p>
        {rows.length} detected · {entries.length} selected ·{" "}
        {entries.filter((e) => e.id).length} updates · {warnings} warnings ·{" "}
        {errors} errors
      </p>
      <div className="bar">
        <button
          aria-pressed={mode === "required"}
          onClick={() => {
            show("required");
            focus("");
          }}
        >
          Needs action · {errors}
        </button>
        <button
          aria-pressed={mode === "warnings"}
          onClick={() => {
            show("warnings");
            focus("");
          }}
        >
          Include warnings · {warnings}
        </button>
        <button aria-pressed={all} onClick={() => show("all")}>
          All fields
        </button>
        {!!optional && (
          <button
            onClick={() =>
              set(
                rows.map((r) =>
                  r.skip
                    ? r
                    : {
                        ...r,
                        values: Object.fromEntries(
                          Object.entries(r.values).map(([k, v]) => [
                            k,
                            k !== "Player" &&
                            !r.conflicts[k] &&
                            !valid(k, v.trim())
                              ? ""
                              : v,
                          ]),
                        ),
                      },
                ),
              )
            }
          >
            Omit {optional} invalid optional{" "}
            {optional === 1 ? "field" : "fields"}
          </button>
        )}
      </div>
      {warnings > 0 && (
        <p>
          These readings passed validation but may be inaccurate. Choose Include
          warnings to check them, or accept them when saving. Blank fields leave
          saved values unchanged.
        </p>
      )}
      {body.some(Boolean) ? (
        <div className="scroll">{body}</div>
      ) : (
        <p role="status">
          No corrections required. Use All fields to edit values or change
          selections.
        </p>
      )}
      <div className="bar">
        <label>
          In-game date{" "}
          <input
            type="date"
            value={day}
            onChange={(e) => date(e.target.value)}
          />
        </label>
      </div>
      {!career && <p>Choose or create a career above.</p>}
      {!day && <p>Enter the in-game date to save.</p>}
      {!entries.length && <p>Select players in All fields.</p>}
      {[...blockers].map((m) => (
        <p role="alert" key={m}>
          {m}
        </p>
      ))}
      <button
        className="primary"
        disabled={!!(errors || !entries.length || !career || !day)}
        onClick={() => save(entries, day)}
      >
        {warnings
          ? `Accept ${warnings} warning${warnings === 1 ? "" : "s"} and save`
          : "Confirm and save"}{" "}
        {entries.length} to {career || "squad"}
      </button>
    </fieldset>
  );
}
