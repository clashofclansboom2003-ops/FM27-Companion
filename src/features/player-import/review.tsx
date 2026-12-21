import { useState } from "react";
import { candidates, clean, valid, type Row } from "./model";
import type { Entry, Player } from "./repository";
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
  const [rows, set] = useState(() =>
    initial.map((r) => ({ ...r, skip: false, choice: "" })),
  );
  const [day, date] = useState("");
  const [checkedPlayers, setCheckedPlayers] = useState<Player[] | null>(null);
  const confirmed = checkedPlayers === players;
  function confirm(checked: boolean) {
    setCheckedPlayers(checked ? players : null);
  }
  const keys = [
    "Player",
    ...new Set(
      initial
        .flatMap((r) => Object.keys(r.values))
        .filter((k) => k !== "Player"),
    ),
  ];
  const entries: Entry[] = [];
  const messages = new Set<string>();
  function change(i: number, patch: Partial<(typeof rows)[number]>) {
    confirm(false);
    set(rows.map((r, j) => (i === j ? { ...r, ...patch } : r)));
  }
  const body = rows.map(
    ({ values, raw, flags, conflicts, skip, choice }, i) => {
      const name = (values.Player || "").trim();
      const possible = candidates(
        name,
        players.map((p) => p.fields),
      );
      const match = players.find((p) => p.id === choice);
      const duplicate = rows.some(
        (other, j) =>
          j !== i &&
          !other.skip &&
          ((match && other.choice === match.id) ||
            clean(other.values.Player) === clean(name)),
      );
      const prior = match?.fields || {};
      const errors = keys.filter(
        (k) => !valid(k, values[k] || "") || conflicts[k],
      );
      const changes = keys.filter(
        (k) => prior[k] && values[k] && prior[k] !== values[k],
      );
      const exact = players.some((p) => clean(p.fields.Player) === clean(name));
      if (!skip) {
        if (duplicate)
          messages.add("Exclude a duplicate or distinguish the names.");
        if (errors.length)
          messages.add("Correct red fields or clear optional values.");
        if (possible.length && !match && choice !== "new")
          messages.add("Choose a saved player or confirm a new player.");
        if (
          players.some(
            (p) => p !== match && clean(p.fields.Player) === clean(name),
          )
        )
          messages.add(
            "That name already exists. Select the saved record or distinguish the name.",
          );
        if (match && day && day < match.as_of)
          messages.add("Choose a date on or after the latest snapshot.");
        entries.push({
          id: match?.id ?? null,
          revision: match?.revision ?? 0,
          fields: Object.fromEntries(
            Object.entries(values)
              .map(([k, v]) => [k, v.trim()])
              .filter(([, v]) => v),
          ),
        });
      }
      return (
        <tr key={i} className={skip ? "excluded" : ""}>
          <td>
            <label>
              <input
                type="checkbox"
                checked={!skip}
                onChange={() => change(i, { skip: !skip })}
              />{" "}
              {i + 1}
            </label>
          </td>
          {keys.map((k) => (
            <td key={k}>
              <input
                disabled={skip}
                className={
                  errors.includes(k)
                    ? "bad"
                    : flags.includes(k) || changes.includes(k) || !values[k]
                      ? "warn"
                      : ""
                }
                aria-label={k + " row " + (i + 1)}
                title={raw[k]}
                value={values[k] ?? ""}
                placeholder="Unknown"
                onChange={(e) => {
                  const next = { ...conflicts };
                  delete next[k];
                  change(i, {
                    values: { ...values, [k]: e.target.value },
                    conflicts: next,
                    flags: flags.filter((x) => x !== k),
                    ...(k === "Player" ? { choice: "" } : {}),
                  });
                }}
              />
              {k === "Player" && (
                <>
                  <select
                    disabled={skip}
                    aria-label={"Saved record " + (i + 1)}
                    value={choice}
                    onChange={(e) => change(i, { choice: e.target.value })}
                  >
                    <option value="">
                      {possible.length ? "Possible match…" : "New player"}
                    </option>
                    {!!possible.length && !exact && (
                      <option value="new">Separate player</option>
                    )}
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
                  {duplicate && <small>Duplicate</small>}
                  {!!changes.length && (
                    <small>{changes.length} changes to saved fields</small>
                  )}
                </>
              )}
              {changes.includes(k) && (
                <button
                  onClick={() =>
                    change(i, { values: { ...values, [k]: prior[k] } })
                  }
                >
                  Keep {prior[k]}
                </button>
              )}
              {conflicts[k]?.map((v) => (
                <button
                  key={v}
                  onClick={() => {
                    const next = { ...conflicts };
                    delete next[k];
                    change(i, {
                      values: { ...values, [k]: v },
                      conflicts: next,
                      ...(k === "Player" ? { choice: "" } : {}),
                    });
                  }}
                >
                  Use {v}
                </button>
              ))}
              {errors.includes(k) && (
                <small>{conflicts[k] ? "Choose a value" : "Check " + k}</small>
              )}
              {raw[k] && values[k] !== raw[k] && (
                <small>Read as {raw[k]}</small>
              )}
            </td>
          ))}
        </tr>
      );
    },
  );
  return (
    <fieldset className="box" disabled={locked}>
      <h2>
        Review {rows.length} {rows.length === 1 ? "player" : "players"}
      </h2>
      <p>
        Scroll across to check each field. Amber marks uncertain, missing or
        changed values. Red needs correction. Clear a field to leave it out.
        Stars show gold only. Traits is a count.
      </p>
      {messages.has("Correct red fields or clear optional values.") && (
        <button
          onClick={(e) =>
            e.currentTarget.parentElement
              ?.querySelector<HTMLInputElement>("input.bad:enabled")
              ?.focus()
          }
        >
          Go to first error
        </button>
      )}
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Use</th>
              {keys.map((k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>{body}</tbody>
        </table>
      </div>
      <div className="bar">
        <label>
          In-game date{" "}
          <input
            type="date"
            value={day}
            onChange={(e) => {
              date(e.target.value);
              confirm(false);
            }}
          />
        </label>
        <span>
          {entries.length} selected · {entries.filter((e) => e.id).length}{" "}
          updates
        </span>
      </div>
      {[...messages].map((m) => (
        <p role="alert" key={m}>
          {m}
        </p>
      ))}
      {!career && <p>Choose or create a career above to save.</p>}
      <label>
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(e) => confirm(e.target.checked)}
        />{" "}
        I checked the names, matches and values, including changes to existing
        players in {career || "this career"}.
      </label>
      <button
        className="primary"
        disabled={
          !confirmed || !!messages.size || !entries.length || !career || !day
        }
        onClick={() => save(entries, day)}
      >
        Save {entries.length} to squad
      </button>
    </fieldset>
  );
}
