"use client";

import { useEffect, useRef, useState } from "react";
import { attributeValue, footRatings, weakerFoot } from "../player-ratings/rca";
import { attributeSections, normalizeProfile, parseAttributes, type AttributeProfile } from "./attribute-profile";
import { paOverrideIssue, playerRatings } from "./ratings";
import { empty, issue, type Values } from "./parser";
import { isFullProfile, matchProfile, parseFullProfile, profileFields, type ProfileDetails, type ProfileField } from "./full-profile";
import { profileValues } from "./profile-values";
import { readStars, withStars, type StarRatings } from "./stars";
import { PlayerStarPicker } from "./star-picker";
import { detectProfileStars } from "./star-detector";
import PAInput from "./pa-input";
import PlayerAttributesGrid from "@/components/player-attributes-grid";

export type ProfileList = "squad" | "targets";
export type ProfileTarget = StarRatings & { id: string; list: ProfileList; values: Values; profile?: AttributeProfile; details?: ProfileDetails; paOverride?: number };
export type RatingEdits = { paOverride?: number | null; stars?: StarRatings };
const listLabels = { squad: "My Squad", targets: "Transfer Targets" };

export default function AttributeEditor({ initial, players, list, allowScreenshot = false, onSave, onCancel }: {
  initial?: ProfileTarget;
  players: ProfileTarget[];
  list: ProfileList;
  allowScreenshot?: boolean;
  onSave: (profile: AttributeProfile, details: ProfileDetails | undefined, target: string, destination: ProfileList, ratings: RatingEdits) => void;
  onCancel: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);

  const [text, setText] = useState("");
  const [details, setDetails] = useState<ProfileDetails>(initial?.details ?? {});
  const [full, setFull] = useState(false);
  const [target, setTarget] = useState(initial?.id ?? "");
  const [destination, setDestination] = useState(list);
  const [paEdit, setPAEdit] = useState<string>();
  const [starEdits, setStarEdits] = useState<StarRatings>();
  const [scanStatus, setScanStatus] = useState("");
  const [scanning, setScanning] = useState(false);
  const scanId = useRef(0);
  async function scan(file: File) {
    const id = ++scanId.current;
    setScanning(true);
    setScanStatus("Reading stars…");
    try {
      const result = await detectProfileStars(file);
      if (id !== scanId.current) return;
      setStarEdits(result);
      setScanStatus("Stars read. Check the gold and white values before saving.");
    } catch {
      if (id === scanId.current) setScanStatus("Could not read the stars. Try a full iPad profile screenshot or enter them by hand.");
    } finally {
      if (id === scanId.current) setScanning(false);
    }
  }
  const [draft, setDraft] = useState<AttributeProfile>(initial?.profile ?? { attributes: {}, preferredFoot: "", weakFoot: "" });
  const [conflicts, setConflicts] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const matching = matchProfile(details, players);
  const player = players.find(({ id }) => id === target);
  const base = full ? profileValues(player?.values ?? empty(), details) : player?.values ?? empty();
  const stars = starEdits ?? readStars(base, player);
  const { values } = withStars({ values: base }, stars);
  const paText = paEdit ?? String(player?.paOverride ?? "");
  const reviewDetails = full ? { ...player?.details, ...details } : player?.details;
  const reviewProfile = full && player?.profile ? {
    attributes: { ...player.profile.attributes, ...draft.attributes },
    preferredFoot: draft.preferredFoot || player.profile.preferredFoot,
    weakFoot: draft.weakFoot || player.profile.weakFoot,
  } : draft;
  const sections = attributeSections(values.position, draft);
  const selected = sections.slice(0, 3).flat().filter((name) => values.position !== "GK" || name !== "Heading");
  const validCount = selected.filter((name) => attributeValue(draft.attributes[name] ?? "")).length;
  const invalid = Object.values(draft.attributes).some((value) => value !== "" && !attributeValue(value));
  const ratings = playerRatings(values, reviewProfile, {
    details: reviewDetails, ...stars, paOverride: paText ? Number(paText) : undefined,
  });
  const invalidPA = paEdit !== undefined && !!paOverrideIssue(paText, ratings.ca);

  function chooseTarget(id: string) {
    setTarget(id);
    setPAEdit(undefined);
  }

  function preview() {
    if (isFullProfile(text) || !initial || full) {
      const result = parseFullProfile(text);
      if (!Object.keys(result.details).length && !Object.keys(result.profile.attributes).length) {
        setMessage("No player profile found. Copy the text from the full player profile and try again.");
        return;
      }
      const candidates = matchProfile(result.details, players);
      setDetails(result.details);
      setDraft(result.profile);
      setConflicts(result.conflicts);
      chooseTarget(candidates.length === 1 ? candidates[0].id : result.details.fullName ? (candidates.length ? "" : "new") : "");
      setFull(true);
      setMessage("Review the profile and confirm where to save it.");
      return;
    }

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
      onSave(normalizeProfile({ ...draft, attributes }), full ? details : undefined, target, destination, {
        paOverride: paEdit === undefined ? undefined : paEdit ? Number(paEdit) : null,
        stars: starEdits,
      });
    } catch {
      setMessage("Check the highlighted fields before saving.");
    }
  }

  return (
    <section className="sv-panel sv:space-y-4" aria-labelledby="sv-attribute-title">
      <div>
        <h2 id="sv-attribute-title" ref={heading} tabIndex={-1}>Paste Player Attributes</h2>
        <p className="sv-muted">{values.name || "Import a full player profile"} {values.position && `· ${values.position}`}</p>
      </div>
      <div className="sv-import sv:space-y-3">
        <label htmlFor="sv-attributes">Attributes screen text</label>
        <p className="sv-muted" id="sv-attribute-guide">Paste text from a full FM27 Touch player profile or the Attributes screen, then review the fields below.</p>
        <textarea id="sv-attributes" aria-describedby="sv-attribute-guide" rows={5} spellCheck={false}
          value={text} onChange={(event) => setText(event.target.value)} />
        {allowScreenshot && <div>
          <label className="sv-button sv-file">Attach Screenshot to Auto-Read Stars
            <input type="file" accept="image/*" onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void scan(file);
            }} />
          </label>
          <p className="sv-muted" role="status">{scanStatus || "The screenshot stays in this browser."}</p>
        </div>}
        <button className="sv-button" disabled={!text.trim()} onClick={preview}>Preview attributes</button>
        {message && <p role="status">{message}</p>}
      </div>
      {full && <div className="sv-import sv:space-y-3">
        <div className="sv-attribute-foot">
          <label className="sv-picker">Save profile to
            <select aria-label="Save profile to" value={target} onChange={(event) => chooseTarget(event.target.value)}>
              <option value="">Choose a player</option>
              <option value="new">Save as a new player</option>
              {!!matching.length && <optgroup label={matching.length === 1 ? "Suggested match" : "Possible matches"}>
                {matching.map((item) => <option key={item.id} value={item.id}>{item.values.name} · {listLabels[item.list]}</option>)}
              </optgroup>}
              {(["squad", "targets"] as const).map((group) => <optgroup key={group} label={listLabels[group]}>
                {players.filter((item) => item.list === group && !matching.some(({ id }) => id === item.id))
                  .map((item) => <option key={item.id} value={item.id}>{item.values.name}</option>)}
              </optgroup>)}
            </select>
          </label>
          {target === "new" && <label className="sv-picker">New player list
            <select aria-label="New player list" value={destination} onChange={(event) => setDestination(event.target.value as ProfileList)}>
              <option value="squad">My Squad</option><option value="targets">Transfer Targets</option>
            </select>
          </label>}
          <label className="sv-picker">Full Name
            <input aria-label="Full Name" value={details.fullName ?? ""} maxLength={100}
              onChange={(event) => setDetails({ ...details, fullName: event.target.value })} />
          </label>
        </div>
      </div>}
      {!!Object.keys(details).length && <dl className="sv-profile-details">
        {(Object.entries(details) as [ProfileField, string][]).filter(([key]) => !full || key !== "fullName")
          .map(([key, value]) => <div key={key}><dt>{profileFields[key]}</dt><dd>{value}</dd></div>)}
      </dl>}
      <div className="sv-attribute-summary">
        <p>{validCount} of {selected.length} fields entered</p>
        {ratings.calculated
          ? <p>Calculated CA <strong>{ratings.ca}/200</strong> {ratings.assumptions.join(" ")}</p>
          : <p className="sv-muted">{values.position ? "CA stays estimated while any required rating is missing." : "Set the player’s primary position to calculate CA."}</p>}
      </div>
      <div className="sv-attribute-foot">
        <PlayerStarPicker stars={stars} onChange={setStarEdits} />
        <PAInput label="PA override" value={paText} changed={paEdit !== undefined} ratings={ratings} onChange={setPAEdit} />
      </div>
      {!!conflicts.length && <p className="sv-note">Multiple values found for {conflicts.join(", ")}. Check these against the source text.</p>}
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
            <option value="">Unknown (assume Reasonable)</option>
            {draft.weakFoot && weakerFoot(draft.weakFoot) === undefined && <option>{draft.weakFoot}</option>}
            <optgroup label="Game descriptions">{Object.keys(footRatings).map((label) => <option key={label}>{label}</option>)}</optgroup>
            <optgroup label="Exact rating">{Array.from({ length: 20 }, (_, i) => <option key={i}>{i + 1}</option>)}</optgroup>
          </select>
        </label>
      </div>
      <PlayerAttributesGrid position={values.position} attributes={draft.attributes}
        leftFoot={details.leftFoot} rightFoot={details.rightFoot}
        invalidAttributes={[...conflicts, ...Object.entries(draft.attributes).filter(([, value]) => value && !attributeValue(value)).map(([name]) => name)]}
        onAttributeChange={(name, value) => {
          setDraft({ ...draft, attributes: { ...draft.attributes, [name]: value } });
          setConflicts(conflicts.filter((field) => field !== name));
        }} />
      <div className="sv:flex sv:flex-wrap sv:gap-2">
        <button className="sv-button sv-primary" onClick={save}
          disabled={scanning || invalid || invalidPA || (!!draft.weakFoot && weakerFoot(draft.weakFoot) === undefined) || !!conflicts.length ||
            (!full && !validCount && !draft.preferredFoot && !draft.weakFoot && !initial?.profile && paEdit === undefined && starEdits === undefined) ||
            !target || (target === "new" && !!issue("name", details.fullName?.trim() ?? ""))}>
          Save attributes
        </button>
        <button className="sv-button" onClick={onCancel}>Cancel</button>
      </div>
    </section>
  );
}
