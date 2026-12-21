"use client";
import { useState, useRef, useEffect } from "react";
import { extract } from "./engine";
import { Alignment } from "./alignment";
import { Review } from "./review";
import {
  careers,
  createCareer,
  persist,
  roster,
  type Player,
  type Career,
  type Entry,
} from "./repository";
import type { Row } from "./model";

const modes = [
  [
    "Individual Player",
    "One full profile per image. Include the header and attribute labels.",
  ],
  [
    "Player List",
    "Include Player and the headings. Add more lists to review them together.",
  ],
  [
    "Linked Screenshots",
    "Start with names on the left. Scroll right with several columns overlapping. Keep the same players, order and vertical scroll.",
  ],
];
export default function Importer() {
  const [mode, select] = useState(0);
  const [urls, show] = useState<string[]>([]);
  const [progress, report] = useState("");
  const [error, warn] = useState("");
  const [refresh, setRefresh] = useState(false);
  const [notice, notify] = useState("");
  const [results, review] = useState<Row[]>([]);
  const [step, advance] = useState(0);
  const controller = useRef<AbortController | null>(null);
  const cache = useRef(new Map<string, Row[]>());
  const images = useRef(new Set<string>());
  const [list, setList] = useState<Career[]>([]);
  const [career, setCareer] = useState("");
  const [players, setPlayers] = useState<Player[]>([]);
  const [name, rename] = useState("");
  const [busy, lock] = useState(true);
  const [dbError, alert] = useState("");
  const [preview, view] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const active = list.find((c) => c.id === career);
  const linked = mode === 2;
  const matching = linked && step > 0 && step < urls.length;
  const pending = !!progress;
  async function load(id = "") {
    lock(true);
    alert("");
    try {
      const data = await careers();
      setList(data);
      const current = id || data[0]?.id || "";
      const people = current ? await roster(current) : [];
      setPlayers(people);
      setCareer(current);
    } catch {
      alert(
        "Cannot load careers. Check your connection and the Supabase import migration. You can still read screenshots.",
      );
    } finally {
      lock(false);
    }
  }
  useEffect(() => {
    void load();
    const owned = images.current;
    return () => {
      controller.current?.abort();
      owned.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);
  async function create() {
    lock(true);
    try {
      const created = await createCareer(name.trim());
      rename("");
      await load(created.id);
    } catch {
      alert("Could not create this career. Check the name and connection.");
      lock(false);
    }
  }
  function edit(next: string[], nextMode = mode) {
    if (
      results.length &&
      !window.confirm(
        "Discard the current review and return to image selection?",
      )
    )
      return;
    for (const url of urls)
      if (!next.includes(url)) {
        URL.revokeObjectURL(url);
        images.current.delete(url);
        cache.current.delete(url);
      }
    if (mode !== nextMode) cache.current.clear();
    review([]);
    advance(0);
    select(nextMode);
    show(next);
    warn("");
    notify("");
  }
  async function run() {
    if (
      results.length &&
      !window.confirm("Discard edits and read the screenshots again?")
    )
      return;
    if (results.length) cache.current.clear();
    review([]);
    advance(0);
    warn("");
    notify("");
    setRefresh(false);
    const job = new AbortController();
    controller.current = job;
    try {
      const start = urls.findIndex((u) => !cache.current.has(u));
      if (start !== -1)
        await extract(
          urls,
          mode === 0,
          linked,
          job.signal,
          report,
          (i, rows) => cache.current.set(urls[i], rows),
          start,
        );
      if (job.signal.aborted) return;
      const all = urls.map((u) => cache.current.get(u)!);
      if (mode !== 0 && !all[0].some((r) => r.values.Player))
        throw Error(
          "No player names in the first image. Move the leftmost view first.",
        );
      review(linked ? all[0] : all.flat());
      advance(1);
    } catch (e) {
      warn(
        job.signal.aborted
          ? "Cancelled. Completed images are ready for retry."
          : e instanceof Error
            ? e.message
            : "Could not read the image. Try a clear PNG or JPEG.",
      );
    } finally {
      report("");
      controller.current = null;
    }
  }
  async function save(entries: Entry[], day: string) {
    lock(true);
    warn("");
    try {
      await persist(career, day, entries);
      setRefresh(false);
    } catch {
      setRefresh(true);
      warn(
        "Save not confirmed. Check your connection, duplicate names and saved records. Reload careers before retrying if another device made changes.",
      );
      lock(false);
      return;
    }
    images.current.forEach((u) => URL.revokeObjectURL(u));
    images.current.clear();
    cache.current.clear();
    show([]);
    review([]);
    advance(0);
    notify("Saved " + entries.length + " to " + active?.name + " · " + day);
    await load(career);
  }
  return (
    <>
      <section className="box">
        <div className="bar">
          <h2>Career save</h2>
          <select
            aria-label="Career save"
            disabled={busy || !list.length}
            value={career}
            onChange={(e) => {
              if (
                !results.length ||
                window.confirm("Switch career? This resets review edits.")
              )
                void load(e.target.value);
            }}
          >
            {!list.length && <option value="">No careers yet</option>}
            {list.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            aria-label="New career name"
            placeholder="New career name"
            value={name}
            maxLength={80}
            onChange={(e) => rename(e.target.value)}
          />
          <button
            disabled={busy || !name.trim() || (!!results.length && !!career)}
            onClick={create}
          >
            Create career
          </button>
        </div>
        {dbError && (
          <p role="alert">
            {dbError}{" "}
            <button disabled={busy} onClick={() => load(career)}>
              Retry
            </button>
          </p>
        )}
        {notice && <p role="status">{notice}</p>}
        {!!players.length && (
          <details>
            <summary>{players.length} saved players</summary>
            {players.map((p) => (
              <details key={p.id}>
                <summary>
                  {p.fields.Player} · {p.fields.Position} · {p.as_of}
                </summary>
                <p>
                  {Object.entries(p.fields)
                    .map(([k, v]) => k + " " + v)
                    .join(" · ")}
                </p>
              </details>
            ))}
          </details>
        )}
      </section>
      <section className="box">
        <h2>Import screenshots</h2>
        <div className="modes">
          {modes.map(([label], i) => (
            <button
              key={label}
              aria-pressed={mode === i}
              disabled={pending || busy}
              onClick={() => {
                if (mode !== i) edit(urls, i);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <p>{modes[mode][1]}</p>
        <div className="bar">
          <label className="upload">
            ＋ Add screenshots
            <input
              disabled={pending || busy}
              type="file"
              multiple
              accept="image/*"
              onChange={(e) => {
                const files = Array.from(e.target.files || []);
                e.target.value = "";
                if (!files.length) return;
                if (
                  results.length &&
                  !window.confirm(
                    "Adding images will reset review edits. Continue?",
                  )
                )
                  return;
                const added = files.map((f) => {
                  const url = URL.createObjectURL(f);
                  images.current.add(url);
                  return url;
                });
                review([]);
                advance(0);
                show([...urls, ...added]);
                notify("");
                warn("");
              }}
            />
          </label>
          <span>Images stay on this device.</span>
        </div>
        <div className="strip">
          {urls.map((url, i) => (
            <div key={url}>
              <button
                className="thumb"
                onClick={() => {
                  view(url);
                  dialog.current?.showModal();
                }}
              >
                <img
                  loading="lazy"
                  src={url}
                  alt={"View screenshot " + (i + 1)}
                />
              </button>
              <div className="bar">
                <b>{i + 1}</b>
                {[-1, 1].map((d) => (
                  <button
                    key={d}
                    aria-label={
                      "Move " + (i + 1) + (d < 0 ? " earlier" : " later")
                    }
                    disabled={pending || busy || !urls[i + d]}
                    onClick={() => {
                      const next = urls.slice();
                      next.splice(i, 1);
                      next.splice(i + d, 0, url);
                      edit(next);
                    }}
                  >
                    {d < 0 ? "←" : "→"}
                  </button>
                ))}
                <button
                  disabled={pending || busy}
                  aria-label={"Remove " + (i + 1)}
                  onClick={() => edit(urls.filter((u) => u !== url))}
                >
                  ×
                </button>
              </div>
            </div>
          ))}
        </div>
        <dialog ref={dialog} onClose={() => view("")}>
          <button onClick={() => dialog.current?.close()}>Close</button>
          {preview && <img src={preview} alt="Original screenshot" />}
        </dialog>
        {pending ? (
          <div className="bar">
            <progress />
            <span role="status">{progress}</span>
            <button onClick={() => controller.current?.abort()}>Cancel</button>
          </div>
        ) : (
          !!urls.length && (
            <button
              className="primary"
              disabled={busy || (linked && urls.length < 2)}
              onClick={run}
            >
              {results.length
                ? "Read again"
                : error
                  ? "Retry extraction"
                  : "Read screenshots"}
            </button>
          )
        )}
        {error && <p role="alert">{error}</p>}
        {refresh && !!results.length && (
          <button
            disabled={busy}
            onClick={async () => {
              await load(career);
              warn("");
              setRefresh(false);
            }}
          >
            Reload careers
          </button>
        )}
      </section>
      {matching ? (
        <Alignment
          key={step}
          left={results}
          right={cache.current.get(urls[step])!}
          index={step + 1}
          advance={(rows) => {
            review(rows);
            advance(step + 1);
          }}
        />
      ) : (
        !!results.length && (
          <Review
            key={career}
            initial={results}
            players={players}
            career={dbError ? "" : active?.name || ""}
            locked={busy || refresh}
            save={save}
          />
        )
      )}
    </>
  );
}
