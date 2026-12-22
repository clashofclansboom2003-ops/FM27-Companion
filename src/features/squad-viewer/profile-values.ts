import { profilePositions } from "../player-ratings/rca.ts";
import type { ProfileDetails } from "./full-profile.ts";
import { issue, type Values } from "./parser.ts";

export function profileValues(values: Values, details: ProfileDetails): Values {
  const { fullName, age, wage, personality } = details;
  const positions = profilePositions(details.positions);
  return {
    ...values,
    name: fullName && !issue("name", fullName) ? fullName : values.name,
    age: age && !issue("age", age) ? age : values.age,
    position: positions.includes(values.position) ? values.position : positions[0] ?? values.position,
    wage: wage && !issue("wage", wage) ? wage : values.wage,
    personality: personality && !issue("personality", personality) ? personality : values.personality,
  };
}
