import { abilityDraftIssue, potentialInput, type AbilityDraft, type AbilityOverrides } from "./ability-input";
import { ratingRange, type PlayerRatings } from "./ratings";

export default function AbilityInput({ label, saved, draft, ratings, onChange }: {
  label: string;
  saved?: AbilityOverrides;
  draft: AbilityDraft;
  ratings: PlayerRatings;
  onChange: (draft: AbilityDraft) => void;
}) {
  const caError = abilityDraftIssue({ ca: draft.ca });
  const paError = abilityDraftIssue({ pa: draft.pa });
  const band = ratingRange(ratings);
  return <div className="fm-ability-inputs">
    <label>
      <span>CA override</span>
      <input inputMode="numeric" maxLength={3} value={draft.ca ?? saved?.caOverride ?? ""}
        aria-label={`${label} CA override`} aria-invalid={!!caError}
        placeholder={String(ratings.calculatedCA ?? ratings.ca ?? "Auto")}
        onChange={(event) => onChange({ ...draft, ca: event.target.value })} />
      <small>{caError || (ratings.calculatedCA !== null ? `Attribute CA ${ratings.calculatedCA}`
        : ratings.ca !== null ? `Current CA ${ratings.ca}` : "Auto from profile")}</small>
    </label>
    <label>
      <span>PA value or range</span>
      <input maxLength={12} value={draft.pa ?? potentialInput(saved ?? {})}
        aria-label={`${label} PA value or range`} aria-invalid={!!paError} placeholder="Auto or 150–170"
        onChange={(event) => onChange({ ...draft, pa: event.target.value })} />
      <small>{paError || (ratings.pa === null ? "Auto from profile" :
        `${ratings.paSource === "manual" ? "Specific PA" : "Estimated PA"} ${ratings.pa}${band ? ` · range ${band}` : ""}`)}</small>
    </label>
  </div>;
}
