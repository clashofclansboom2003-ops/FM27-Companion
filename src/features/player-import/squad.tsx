import { useEffect, useState } from "react";
import { clean, type Values } from "./model";
import { historyFor, type Player } from "./repository";
import { quality, roles, weights } from "../player-ratings/quality";

import { sections, statGroups } from "./stat-groups";
function display(p: Player): Values {
  const q = quality(p.fields);
  return {
    ...p.fields,
    Quality: q.score === null ? "" : String(q.score),
    Coverage: q.role ? q.coverage + "%" : "",
    "Best role": q.score === null ? "" : q.role,
    Updated: p.as_of,
    Revision: String(p.revision),
  };
}
const collator = new Intl.Collator("en", {
  numeric: true,
  sensitivity: "base",
});
function compare(a: string, b: string, key: string) {
  if (key === "Born" || key === "Expires") {
    const stamp = (s: string) =>
      s
        .split("/")
        .reverse()
        .map((n) => n.padStart(2, "0"))
        .join("");
    return stamp(a).localeCompare(stamp(b));
  }
  const number = (v: string) => {
    const m = v
      .replace(/[£€$, %]/g, "")
      .match(/^(\d+(?:\.\d+)?)([KMB])?(?:p\/[wmy])?$/i);
    return m
      ? Number(m[1]) * ({ K: 1e3, M: 1e6, B: 1e9 }[m[2]?.toUpperCase()] || 1)
      : NaN;
  };
  return number(a) - number(b) || collator.compare(a, b);
}
export function Squad({ players }: { players: Player[] }) {
  const [search, query] = useState(""),
    [role, filter] = useState(""),
    [history, pick] = useState("");
  const [past, load] = useState<Player[] | null>(null);
  const [error, fail] = useState(false);
  const [selection, set] = useState<string[] | null>(null);
  const [sort, order] = useState({ key: "Player", dir: 1 });
  useEffect(() => {
    if (!history) return;
    load(null);
    fail(false);
    let current = true;
    historyFor(history)
      .then((data) => {
        if (current) load(data);
      })
      .catch(() => {
        if (current) fail(true);
      });
    return () => {
      current = false;
    };
  }, [history, players]);
  const source = history ? past || [] : players;
  const available = new Set(source.flatMap((p) => Object.keys(p.fields)));
  const all = [
    ...new Set([...Object.values(sections).flat(), ...available]),
  ].filter(
    (k) =>
      k !== "Player" &&
      (available.has(k) ||
        ["Quality", "Best role", "Coverage", "Updated"].includes(k)),
  );
  const columns = selection ?? all;
  const visible = [
    "Player",
    ...(history ? ["Updated", "Revision"] : []),
    ...columns.filter((k) => all.includes(k) && !(history && k === "Updated")),
  ];
  const identity = [
    "Player",
    "Position",
    "Age",
    "Nation",
    "Quality",
    "Coverage",
    "Best role",
    "Updated",
    "Revision",
  ];
  const details = visible.slice(1).filter((k) => !identity.includes(k));
  const compact = details.length <= 7;
  const blocks = compact
    ? [{ name: "", fields: details }]
    : statGroups(details);
  const key = visible.includes(sort.key) ? sort.key : "Player";
  const rows = source
    .map(display)
    .filter(
      (v) =>
        history ||
        (clean(v.Player + " " + (v.Nation || "")).includes(clean(search)) &&
          (!role || roles(v.Position).some((r) => r === role))),
    )
    .sort((a, b) => {
      if (!a[key] || !b[key]) return Number(!a[key]) - Number(!b[key]);
      return sort.dir * compare(a[key], b[key], key);
    });
  return (
    <section className="roster">
      <div className="bar">
        <h2>
          {history ? "History" : "Squad"} · {rows.length}
        </h2>
        {!history && (
          <>
            <input
              type="search"
              aria-label="Search squad"
              placeholder="Player or nation"
              value={search}
              onChange={(e) => query(e.target.value)}
            />
            <select
              aria-label="Filter by position"
              value={role}
              onChange={(e) => filter(e.target.value)}
            >
              <option value="">All positions</option>
              {Object.keys(weights).map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </>
        )}
        <select
          aria-label="Player history"
          value={history}
          onChange={(e) => {
            pick(e.target.value);
            load(null);
            fail(false);
            order(
              e.target.value
                ? { key: "Revision", dir: -1 }
                : { key: "Player", dir: 1 },
            );
          }}
        >
          <option value="">Latest squad</option>
          {players.map((p) => (
            <option value={p.id} key={p.id}>
              History · {p.fields.Player}
            </option>
          ))}
        </select>
      </div>
      <div className="bar views">
        {Object.entries({ All: all, ...sections }).map(
          ([name, list]) =>
            list.some((k) => all.includes(k)) && (
              <button
                key={name}
                aria-pressed={
                  name === "All" ? selection === null : selection === list
                }
                onClick={() => set(name === "All" ? null : list)}
              >
                {name === "All" ? "All stats" : name}
              </button>
            ),
        )}
      </div>
      <div className="bar sort-tools">
        <label>
          Sort by{" "}
          <select
            aria-label="Sort by"
            value={key}
            onChange={(e) =>
              order({
                key: e.target.value,
                dir: e.target.value === "Player" ? 1 : -1,
              })
            }
          >
            {visible.map((field) => (
              <option key={field}>{field}</option>
            ))}
          </select>
        </label>
        <button onClick={() => order({ key, dir: -sort.dir })}>
          {sort.dir === 1 ? "↑ Ascending" : "↓ Descending"}
        </button>
      </div>
      <details>
        <summary>Choose stats · {visible.length - 1} shown</summary>
        <div className="fields">
          {all.map((k) => (
            <label key={k}>
              <input
                type="checkbox"
                checked={visible.includes(k)}
                disabled={!!history && k === "Updated"}
                onChange={() =>
                  set(
                    columns.includes(k)
                      ? columns.filter((x) => x !== k)
                      : [...columns, k],
                  )
                }
              />
              {k}
            </label>
          ))}
        </div>
      </details>
      {history && error ? (
        <p role="alert">
          Could not load history. Return to Latest squad and retry.
        </p>
      ) : history && !past ? (
        <p>Loading history…</p>
      ) : !rows.length ? (
        <p>No matching records.</p>
      ) : (
        <div
          className="scroll players"
          tabIndex={0}
          aria-label="Squad records"
          role="region"
        >
          {rows.map((v, i) => (
            <article className="player-sheet" key={i}>
              <header className="player-band">
                {visible.includes("Quality") && (
                  <div className="quality">
                    <small>Quality</small>
                    <strong>{v.Quality || "—"}</strong>
                  </div>
                )}
                <div className="identity">
                  <h3>{v.Player}</h3>
                  <div>
                    {["Position", "Age", "Nation"]
                      .filter((k) => visible.includes(k))
                      .map((k) => (
                        <span key={k}>
                          {k === "Age" ? "Age " : ""}
                          {v[k] || "—"}
                        </span>
                      ))}
                  </div>
                </div>
                {["Best role", "Coverage", "Updated", "Revision"]
                  .filter((k) => visible.includes(k))
                  .map((k) => (
                    <div className="meta" key={k}>
                      <small>{k}</small>
                      {v[k] || "—"}
                    </div>
                  ))}
              </header>
              {!!details.length && (
                <div className={compact ? "quick" : "stat-blocks"}>
                  {blocks.map(({ name, fields }) => (
                    <section key={name}>
                      {name && <h4>{name}</h4>}
                      <dl>
                        {fields.map((k) => (
                          <div key={k}>
                            <dt>{k}</dt>
                            <dd
                              className={
                                v[k]
                                  ? ["Ability", "Potential"].includes(k)
                                    ? "stars"
                                    : ""
                                  : "missing"
                              }
                            >
                              {v[k] || "—"}
                              {v[k] && ["Ability", "Potential"].includes(k)
                                ? " ★"
                                : ""}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </section>
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
      <details>
        <summary>How quality and coverage work</summary>
        <p>
          Quality is our estimate of current skill. It does not reveal FM’s
          hidden ability. Each listed position uses four core attributes at
          double weight and six supporting attributes at single weight. We scale
          the weighted average from 1–20 to 0–100 and show the best qualifying
          role. Coverage is the percentage of weight imported. We need 70% and
          three core skills. Missing values are omitted. A dash means
          unavailable. Stars, potential, age and personality do not affect
          quality.
        </p>
        {Object.entries(weights).map(([r, [core, other]]) => (
          <p key={r}>
            <strong>{r} ×2</strong> {core.join(", ")} · <strong>×1</strong>{" "}
            {other.join(", ")}
          </p>
        ))}
      </details>
    </section>
  );
}
