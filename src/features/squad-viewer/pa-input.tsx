import { paOverrideIssue, type PlayerRatings } from "./ratings";

export default function PAInput({ label, value, changed, ratings, onChange }: {
  label: string;
  value: string;
  changed: boolean;
  ratings: PlayerRatings;
  onChange: (value: string) => void;
}) {
  const error = changed ? paOverrideIssue(value, ratings.ca) : "";
  return (
    <label className="sv-picker">
      <span>{label}</span>
      <input type="text" inputMode="numeric" maxLength={3} value={value} aria-label={label}
        aria-invalid={!!error} placeholder={ratings.pa !== null ? String(ratings.pa) : "Auto"}
        onChange={(event) => onChange(event.target.value)} />
      <small className={error ? "sv-pa-error" : "sv-muted"}>
        {error || (ratings.paSource === "manual"
          ? (ratings.pa !== Number(value) ? `Effective PA is ${ratings.pa} to match CA.` : "Manual PA")
          : ratings.pa === null ? "Auto when ratings are available" : `Estimated PA ${ratings.pa}/200${ratings.paFloor !== null && ratings.paCeiling !== ratings.paFloor ? ` · scouting range ${ratings.paFloor}–${ratings.paCeiling}` : ""}`)}
      </small>
    </label>
  );
}
