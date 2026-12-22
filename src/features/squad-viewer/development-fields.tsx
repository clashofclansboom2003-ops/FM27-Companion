import type { DevelopmentInputs } from "../player-ratings/ca-pa";

export type DevelopmentDraft = Omit<DevelopmentInputs, "facilities"> & { facilities?: DevelopmentInputs["facilities"] | "unknown"; gameDate?: string; minutesText?: string };

export default function DevelopmentFields({ saved, date, draft, onChange }: {
  saved?: DevelopmentInputs;
  date?: string;
  draft: DevelopmentDraft;
  onChange: (draft: DevelopmentDraft) => void;
}) {
  return <fieldset className="db-development">
    <legend>Development inputs</legend>
    <label>In-game date
      <input type="date" value={draft.gameDate ?? date ?? ""} onChange={(event) => onChange({ ...draft, gameDate: event.target.value })} />
    </label>
    <label>Available minutes played in the last 12 months (%)
      <input type="number" min="0" max="100" step="any" placeholder="Unknown"
        value={draft.minutesText ?? saved?.playingTime ?? ""}
        onChange={(event) => onChange({ ...draft, minutesText: event.target.value })} />
    </label>
    <small>Include loans and previous clubs.</small>
    <label><input type="checkbox" checked={draft.youthTraining ?? saved?.youthTraining ?? false}
      onChange={(event) => onChange({ ...draft, youthTraining: event.target.checked })} /> Training with youth sides</label>
    <label>Facilities
      <select value={draft.facilities ?? saved?.facilities ?? "unknown"}
        onChange={(event) => onChange({ ...draft, facilities: event.target.value as DevelopmentDraft["facilities"] })}>
        <option value="unknown">Unknown</option>
        <option value="strong">Strong</option>
        <option value="average">Average</option>
        <option value="poor">Poor</option>
      </select>
    </label>
  </fieldset>;
}
