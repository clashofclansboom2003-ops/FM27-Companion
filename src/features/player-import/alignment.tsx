import { useState } from "react";
import { align, merge, type Row } from "./model";

function describe(row: Row, keys: string[]) {
  return keys
    .filter((k) => row.values[k])
    .map((k) => k + " " + row.values[k])
    .join(" · ");
}
export function Alignment({
  left,
  right,
  advance,
  index,
}: {
  left: Row[];
  right: Row[];
  advance: (rows: Row[]) => void;
  index: number;
}) {
  const [suggested] = useState(() => align(left, right));
  const [map, set] = useState(suggested);
  const [expanded, show] = useState(suggested.includes(-1));
  const shared = Object.keys(left[0].values).filter(
    (k) => k in right[0].values,
  );
  const used = map.filter((n) => n >= 0);
  const unmatched = right.map((_, i) => i).filter((i) => !used.includes(i));
  const duplicate = used.length !== new Set(used).size;
  return (
    <section className="box">
      <h2>Check matches · Image {index}</h2>
      <p>
        {left.length} players and {right.length} additional rows.{" "}
        {suggested.includes(-1)
          ? "Order, count or overlap is uncertain. Choose each match or skip it."
          : "Unique matches in the same order. Review the links or continue."}
      </p>
      {!suggested.includes(-1) && (
        <button onClick={() => show(!expanded)}>
          {expanded ? "Hide links" : "Review links"}
        </button>
      )}
      {expanded &&
        left.map((row, i) => (
          <div className="pair" key={i}>
            <div>
              <b>
                {i + 1}. {row.values.Player || "Unreadable"}
              </b>
              <p>{describe(row, shared)}</p>
            </div>
            <div>
              <select
                aria-label={"Match row " + (i + 1)}
                value={map[i]}
                onChange={(e) =>
                  set(map.map((v, j) => (i === j ? Number(e.target.value) : v)))
                }
              >
                <option value="-1">Choose row…</option>
                <option value="-2">Skip this match</option>
                {right.map((r, j) => (
                  <option key={j} value={j}>
                    {j + 1}.{" "}
                    {describe(
                      r,
                      shared.length ? shared : Object.keys(r.values),
                    )}
                  </option>
                ))}
              </select>
              {map[i] >= 0 && (
                <p>
                  {describe(right[map[i]], Object.keys(right[map[i]].values))}
                </p>
              )}
            </div>
          </div>
        ))}
      {duplicate && <p role="alert">Each row can only be used once.</p>}
      {!!unmatched.length && (
        <p>
          Unused rows will be excluded —{" "}
          {unmatched.map((i) => i + 1).join(", ")}
        </p>
      )}
      <button
        className="primary"
        disabled={duplicate || map.includes(-1)}
        onClick={() =>
          advance(
            left.map((row, i) =>
              map[i] >= 0 ? merge(row, right[map[i]]) : row,
            ),
          )
        }
      >
        Confirm matches
      </button>
    </section>
  );
}
