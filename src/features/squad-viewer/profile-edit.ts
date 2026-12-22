import { profilePositions } from "../player-ratings/rca.ts";
import type { ProfileDetails } from "./full-profile.ts";
import { issue, type Values } from "./parser.ts";
import { transferValuePounds } from "./transfer-value.ts";

export const editableProfileFields = {
  fullName: "Player name",
  age: "Age", positions: "Positions", club: "Club", transferValue: "Transfer value",
  wage: "Weekly wage", expiry: "Contract expiry", height: "Height", bestRole: "Best role",
  reputation: "Reputation", personality: "Personality",
} as const;

export type EditableProfileField = keyof typeof editableProfileFields;
export type ProfileDraft = Partial<Record<EditableProfileField, string>>;

export function profileFieldIssue(field: EditableProfileField, input: string) {
  const value = input.trim();
  if (field === "fullName") return issue("name", value) ? "Enter a valid player name." : "";
  if (!value) return "";
  switch (field) {
    case "age": return issue("age", value) ? "Enter an age from 14 to 45." : "";
    case "positions": return profilePositions(value).length ? "" : "Use a position such as GK or D/WB (R).";
    case "transferValue": return transferValuePounds(value) === undefined ? "Use £40M or a range like £30M–£40M." : "";
    case "wage": return issue("wage", value) ? "Use a weekly wage such as £15K p/w." : "";
    default: return "";
  }
}

export function invalidProfileDraft(draft: ProfileDraft) {
  return (Object.keys(draft) as EditableProfileField[]).some((field) => !!profileFieldIssue(field, draft[field] ?? ""));
}

export function applyProfileDraft<T extends { values: Values; details?: ProfileDetails }>(player: T, draft: ProfileDraft): T {
  const values = { ...player.values };
  const details = { ...player.details };
  for (const field of Object.keys(draft) as EditableProfileField[]) {
    const value = draft[field]?.trim() ?? "";
    if (value) details[field] = value;
    else delete details[field];
    if (field === "age" || field === "wage" || field === "personality") values[field] = value;
    if (field === "fullName") values.name = value;
    if (field === "positions") values.position = profilePositions(value)[0] ?? "";
  }
  return { ...player, values, details };
}
