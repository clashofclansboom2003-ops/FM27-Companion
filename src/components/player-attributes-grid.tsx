import { displayedAttributeSections } from "@/features/squad-viewer/attribute-profile";

export function attributeTier(value: string) {
  const score = Number.parseInt(value, 10);
  if (score >= 15) return "high";
  if (score >= 10) return "medium";
  if (score >= 5) return "enough";
  if (score >= 1) return "low";
  return "unknown";
}

type PlayerAttributesGridProps = {
  position: string;
  attributes?: Record<string, string>;
  leftFoot?: string;
  rightFoot?: string;
  invalidAttributes?: string[];
  onAttributeChange?: (name: string, value: string) => void;
};

export default function PlayerAttributesGrid({
  position,
  attributes = {},
  leftFoot = "",
  rightFoot = "",
  invalidAttributes = [],
  onAttributeChange,
}: PlayerAttributesGridProps) {
  const titles = [position === "GK" ? "Goalkeeping" : "Technical", "Mental", "Physical"];
  const columns = displayedAttributeSections(position).map((fields, index) => ({ title: titles[index], fields }));
  return (
    <div className="player-attributes-grid">
      {columns.map(({ title, fields }) => (
        <section className="player-attributes-card" key={title} aria-label={title}>
          <h3>{title}</h3>
          <dl>
            {fields.map((name) => {
              const value = attributes[name] ?? "";
              const tier = attributeTier(value);
              const invalid = invalidAttributes.includes(name);
              return <div className={`player-attribute-row${invalid ? " is-invalid" : ""}`} key={name}>
                <dt>{name}</dt>
                <dd>
                  {onAttributeChange ? <input aria-label={name} aria-invalid={invalid} inputMode="numeric" maxLength={2}
                    data-score={value} className={`player-attribute-value tier-${tier}`} value={value}
                    onChange={(event) => onAttributeChange(name, event.target.value.trim())} /> :
                    <span data-score={value} className={`player-attribute-value tier-${tier}`}>{value || "—"}</span>}
                </dd>
              </div>;
            })}
          </dl>
          {title === "Physical" && <div className="player-feet" aria-label="Foot ratings">
            <span><small>Left Foot</small><b>{leftFoot || "—"}</b></span>
            <span><small>Right Foot</small><b>{rightFoot || "—"}</b></span>
          </div>}
        </section>
      ))}
    </div>
  );
}
