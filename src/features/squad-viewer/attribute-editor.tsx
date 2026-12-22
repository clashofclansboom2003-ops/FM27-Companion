"use client";

import { useEffect, useRef, useState } from "react";
import { attributeValue, footRatings, weakerFoot } from "../player-ratings/rca";
import { attributeSections, normalizeProfile, parseAttributes, type AttributeProfile } from "./attribute-profile";
import { playerRatings } from "./ratings";
import type { Values } from "./parser";

export default function AttributeEditor({ values, existing, onSave, onCancel }: {
  values: Values;
  existing?: AttributeProfile;
  onSave: (profile: AttributeProfile) => void;
  onCancel: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);

  const [text, setText] = useState("");
  const [draft, setDraft] = useState<AttributeProfile>(existing ?? { attributes: {}, preferredFoot: "", weakFoot: "" });
  const [conflicts, setConflicts] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const sections = attributeSections(values.position, draft);
  const selected = sections.slice(0, 3).flat().filter((name) => values.position !== "GK" || name !== "Heading");
  const validCount = selected.filter((name) => attributeValue(draft.attributes[name] ?? "")).length;
  const invalid = Object.values(draft.attributes).some((value) => value !== "" && !attributeValue(value));
  const ratings = playerRatings(values, draft);

  function preview() {
    const result = parseAttributes(text);
    const count = Object.keys(result.profile.attributes).length;
    if (!count && !result.profile.preferredFoot && !result.profile.weakFoot && !result.conflicts.length) {
      setMessage("No labelled attributes found. Paste the names and numbers from the Attributes screen.");
      return;
    }
    setDraft({
      preferredFoot: result.profile.preferredFoot || (result.conflicts.includes("Preferred Foot") ? "" : draft.preferredFoot),
      weakFoot: result.profile.weakFoot || (result.conflicts.some((name) => name.endsWith("Foot") && name !== "Preferred Foot") ? "" : draft.weakFoot),
      attributes: {
        ...draft.attributes,
        ...Object.fromEntries(result.conflicts.filter((name) => !name.endsWith("Foot")).map((name) => [name, ""])),
        ...result.profile.attributes,
      },
    });
    setConflicts(result.conflicts);
    setMessage(`Read ${count} ${count === 1 ? "attribute" : "attributes"}. Check the values before saving.`);
  }

  function save() {
    const attributes = Object.fromEntries(Object.entries(draft.attributes).filter(([, value]) => value !== ""));
    try {
      onSave(normalizeProfile({ ...draft, attributes }));
    } catch {
      setMessage("Check the highlighted fields before saving.");
    }
  }

  return (
    <section className="sv-panel sv:space-y-4" aria-labelledby="sv-attribute-title">
      <div>
        <h2 id="sv-attribute-title" ref={heading} tabIndex={-1}>Paste Player Attributes</h2>
        <p className="sv-muted">{values.name} {values.position && `· ${values.position}`}</p>
      </div>
      <div className="sv-import sv:space-y-3">
        <label htmlFor="sv-attributes">Attributes screen text</label>
        <p className="sv-muted" id="sv-attribute-guide">Paste the text from your iPad Shortcut, then review the numbers below. Use a single value from 1 to 20 for each attribute.</p>
        <textarea id="sv-attributes" aria-describedby="sv-attribute-guide" rows={5} spellCheck={false}
          value={text} onChange={(event) => setText(event.target.value)} />
        <button className="sv-button" disabled={!text.trim()} onClick={preview}>Preview attributes</button>
        {message && <p role="status">{message}</p>}
      </div>
      <div className="sv-attribute-summary">
        <p>{validCount} of {selected.length} fields entered</p>
        {ratings.calculated
          ? <p>Calculated CA <strong>{ratings.ca}/200</strong> {ratings.assumptions.join(" ")}</p>
          : <p className="sv-muted">{values.position ? "CA stays estimated while any required rating is missing." : "Set the player’s primary position to calculate CA."}</p>}
      </div>
      {!!conflicts.length && <p className="sv-note">Multiple values found for {conflicts.join(", ")}. Check these against your screenshot.</p>}
      <div className="sv-attribute-foot">
        <label className="sv-picker">Preferred Foot
          <select aria-label="Preferred Foot" value={draft.preferredFoot} onChange={(event) => {
            setDraft({ ...draft, preferredFoot: event.target.value });
            setConflicts(conflicts.filter((name) => name !== "Preferred Foot"));
          }}>
            <option value="">Unknown</option>
            {["Left", "Right", "Either", "Both", "Left Only", "Right Only"].map((foot) => <option key={foot}>{foot}</option>)}
            {draft.preferredFoot && !["Left", "Right", "Either", "Both", "Left Only", "Right Only"].includes(draft.preferredFoot)
              && <option>{draft.preferredFoot}</option>}
          </select>
        </label>
        <label className="sv-picker">Weak Foot
          <select aria-label="Weak Foot" value={draft.weakFoot} onChange={(event) => {
            setDraft({ ...draft, weakFoot: event.target.value });
            setConflicts(conflicts.filter((name) => !["Weak Foot", "Left Foot", "Right Foot"].includes(name)));
          }}>
            <option value="">Unknown (assume 10/20 for CA)</option>
            {draft.weakFoot && weakerFoot(draft.weakFoot) === undefined && <option>{draft.weakFoot}</option>}
            <optgroup label="Game descriptions">{Object.keys(footRatings).map((label) => <option key={label}>{label}</option>)}</optgroup>
            <optgroup label="Exact rating">{Array.from({ length: 20 }, (_, i) => <option key={i}>{i + 1}</option>)}</optgroup>
          </select>
        </label>
      </div>
      <div className="sv-attribute-grid">
        {sections.map((section, i) => (
          <fieldset key={i}>
            <legend>{[values.position === "GK" ? "Goalkeeping" : "Technical", "Mental", "Physical", "Other attributes"][i]}</legend>
            {section.map((name) => {
              const value = draft.attributes[name] ?? "";
              const optional = values.position === "GK" && name === "Heading";
              const warning = conflicts.includes(name) || ((!optional || !!value) && !attributeValue(value));
              return (
                <label className={warning ? "sv-attribute-warning" : undefined} key={name}>
                  <span>{name}{optional && <small>Optional for GK</small>}</span>
                  <input value={value} inputMode="numeric" maxLength={8}
                    aria-invalid={!!value && !attributeValue(value)}
                    onChange={(event) => {
                      setDraft({ ...draft, attributes: { ...draft.attributes, [name]: event.target.value.trim() } });
                      setConflicts(conflicts.filter((field) => field !== name));
                    }} />
                </label>
              );
            })}
          </fieldset>
        ))}
      </div>
      <div className="sv:flex sv:flex-wrap sv:gap-2">
        <button className="sv-button sv-primary" onClick={save}
          disabled={invalid || (!!draft.weakFoot && weakerFoot(draft.weakFoot) === undefined) || !!conflicts.length ||
            (!validCount && !draft.preferredFoot && !draft.weakFoot && !existing)}>
          Save attributes
        </button>
        <button className="sv-button" onClick={onCancel}>Cancel</button>
      </div>
    </section>
  );
}
