import type { StarRatings } from "./stars";

export function StarStrip({ gold, white = 0 }: { gold?: number; white?: number }) {
  if (gold === undefined) return <span aria-label="Stars not recorded">—</span>;
  return <span className="fm-star-strip" role="img" aria-label={`${gold} gold stars, ${white} white stars`}>
    {Array.from({ length: 5 }, (_, index) => {
      const fill = (count: number) => Math.max(0, Math.min(1, count - index)) * 100;
      return <span key={index} aria-hidden="true">
        ☆<i style={{ clipPath: `inset(0 ${100 - fill(gold + white)}% 0 0)` }}>★</i>
        <i style={{ clipPath: `inset(0 ${100 - fill(gold)}% 0 0)` }}>★</i>
      </span>;
    })}
  </span>;
}

export function StarPicker({ label, gold, white, onChange }: {
  label: string;
  gold?: number;
  white?: number;
  onChange: (gold: number | undefined, white: number) => void;
}) {
  const maxWhite = gold === undefined ? 0 : Math.min(2.5, 5 - gold);
  const options = (max: number) => Array.from({ length: max * 2 + 1 }, (_, i) =>
    <option key={i} value={i / 2}>{i / 2}</option>);
  return <div className="fm-star-picker">
    <StarStrip gold={gold} white={white} />
    <div>
      <label>Gold <select aria-label={`${label} gold stars`} value={gold ?? ""} onChange={(event) => {
        const next = event.target.value === "" ? undefined : Number(event.target.value);
        onChange(next, next === undefined ? 0 : Math.min(white ?? 0, 5 - next));
      }}><option value="">Unset</option>{options(5)}</select></label>
      {white !== undefined && <label>White <select aria-label={`${label} white stars`} value={white}
        disabled={gold === undefined} onChange={(event) => onChange(gold, Number(event.target.value))}>
        {options(maxWhite)}
      </select></label>}
    </div>
  </div>;
}

export function PlayerStarPicker({ stars, onChange }: { stars: StarRatings; onChange: (stars: StarRatings) => void }) {
  return <div className="fm-player-stars">
    <div><strong>Current Ability</strong><StarPicker label="Current Ability" gold={stars.abilityGold}
      onChange={(abilityGold) => onChange({ ...stars, abilityGold })} /></div>
    <div><strong>Potential Ability</strong><StarPicker label="Potential Ability" gold={stars.potentialGold} white={stars.potentialWhite ?? 0}
      onChange={(potentialGold, potentialWhite) => onChange({ ...stars, potentialGold, potentialWhite })} /></div>
  </div>;
}
