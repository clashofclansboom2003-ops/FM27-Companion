import type { ProfileDetails } from "./full-profile";
import type { Values } from "./parser";
import { editableProfileFields, profileFieldIssue, type EditableProfileField, type ProfileDraft } from "./profile-edit";

const fields = Object.keys(editableProfileFields) as EditableProfileField[];
const examples: ProfileDraft = { positions: "GK or D/WB (R)", transferValue: "£40M", wage: "£15K p/w", expiry: "30/6/2030" };

export default function ProfileFields({ values, details, draft, onChange, includeName = false }: {
  values: Values;
  details?: ProfileDetails;
  draft: ProfileDraft;
  onChange: (draft: ProfileDraft) => void;
  includeName?: boolean;
}) {
  const fallback: ProfileDraft = { fullName: values.name, positions: values.position, age: values.age, wage: values.wage, personality: values.personality };
  return <div className="fm-profile-fields">
    {fields.filter((field) => includeName || field !== "fullName").map((field) => {
      const error = draft[field] === undefined ? "" : profileFieldIssue(field, draft[field]);
      return <label key={field}>
        <span>{editableProfileFields[field]}</span>
        <input value={draft[field] ?? details?.[field] ?? fallback[field] ?? ""} placeholder={examples[field]}
          inputMode={field === "age" ? "numeric" : undefined} maxLength={150} aria-invalid={!!error}
          onChange={(event) => onChange({ ...draft, [field]: event.target.value })} />
        {error && <small>{error}</small>}
      </label>;
    })}
  </div>;
}
