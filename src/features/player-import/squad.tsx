import { useEffect, useState } from "react";
import { groups, clean, type Values } from "./model";
import { historyFor, type Player } from "./repository";
import { quality, roles, weights } from "../player-ratings/quality";

const overview = [
  "Quality",
  "Coverage",
  "Best role",
  "Position",
  "Age",
  "Nation",
  "Ability",
  "Potential",
  "Personality",
  "Pace",
  "Passing",
  "Reflexes",
  "Updated",
];
const sections: Record<string, string[]> = {
  Overview: overview,
  Performance: [
    "Apps",
    "Starts",
    "Goals",
    "Assists",
    "xG",
    "xA",
    "Avg Rat",
    "Training Rating",
    "Form",
    "Career apps",
    "Career goals",
  ],
  Technical: groups[0],
  Mental: groups[1],
  Physical: groups[2],
  Goalkeeping: groups[3],
  Contract: [
    "Club",
    "Value",
    "Wage",
    "Wage After Tax",
    "Expires",
    "Squad status",
  ],
};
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
  const [columns, set] = useState(overview);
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
  const visible = [
    "Player",
    ...(history ? ["Updated", "Revision"] : []),
    ...columns.filter((k) => all.includes(k) && !(history && k === "Updated")),
  ];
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
        {Object.entries({ ...sections, All: all }).map(
          ([name, list]) =>
            list.some((k) => all.includes(k)) && (
              <button
                key={name}
                aria-pressed={columns.join() === list.join()}
                onClick={() => set(list)}
              >
                {name}
              </button>
            ),
        )}
      </div>
      <details>
        <summary>Choose columns · {visible.length} shown</summary>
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
        <div className="scroll" tabIndex={0}>
          <table>
            <thead>
              <tr>
                {visible.map((k) => (
                  <th
                    key={k}
                    aria-sort={
                      key !== k
                        ? "none"
                        : sort.dir === 1
                          ? "ascending"
                          : "descending"
                    }
                  >
                    <button
                      onClick={() =>
                        order({
                          key: k,
                          dir: key === k ? -sort.dir : k === "Quality" ? -1 : 1,
                        })
                      }
                    >
                      {k}
                      {key === k ? (sort.dir === 1 ? " ↑" : " ↓") : ""}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((v, i) => (
                <tr key={i}>
                  {visible.map((k) => (
                    <td key={k}>{v[k] || "—"}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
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
