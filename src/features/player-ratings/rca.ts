// FM Scout's published FM21 pre-game editor table, section 2 of its CA guide.
// Column order: GK, D(R/L), D(C), WB(R/L), DM, M(R/L), M(C), AM(R/L), AM(C), ST(C).
// The chart lists GK First Touch and Passing in its goalkeeping section.
export const rcaWeights: Record<string, readonly number[]> = {
  Corners:             [0, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  Crossing:            [0, 2, 1, 3, 1, 5, 1, 5, 1, 2],
  Dribbling:           [0, 1, 1, 2, 2, 3, 2, 5, 3, 5],
  Finishing:           [0, 1, 1, 1, 2, 2, 2, 2, 3, 8],
  "First Touch":       [1, 3, 2, 3, 4, 4, 6, 5, 5, 6],
  "Free Kick Taking":  [0, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  Heading:             [1, 2, 5, 1, 1, 1, 1, 1, 1, 6],
  "Long Shots":        [0, 1, 1, 1, 3, 2, 3, 2, 3, 2],
  "Long Throws":       [0, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  Marking:             [0, 3, 8, 2, 3, 1, 3, 1, 1, 1],
  Passing:             [3, 2, 2, 3, 4, 3, 6, 2, 4, 2],
  "Penalty Taking":    [0, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  Tackling:            [0, 4, 5, 3, 7, 2, 3, 2, 2, 1],
  Technique:           [1, 2, 1, 3, 3, 4, 4, 4, 5, 4],
  Aggression:          [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  Anticipation:        [3, 3, 5, 3, 5, 3, 3, 3, 3, 5],
  Bravery:             [6, 2, 2, 1, 1, 1, 1, 1, 1, 1],
  Composure:           [2, 2, 2, 2, 2, 3, 3, 3, 3, 6],
  Concentration:       [6, 4, 4, 3, 3, 2, 2, 2, 2, 2],
  Decisions:           [10, 7, 10, 5, 8, 5, 7, 5, 6, 5],
  Determination:       [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  Flair:               [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  Leadership:          [2, 1, 2, 1, 1, 1, 1, 1, 1, 1],
  "Off The Ball":      [0, 1, 1, 2, 1, 2, 3, 2, 3, 6],
  Positioning:         [5, 4, 8, 3, 5, 1, 3, 1, 2, 2],
  Teamwork:            [2, 2, 1, 2, 2, 2, 2, 2, 2, 1],
  Vision:              [1, 2, 1, 2, 4, 3, 6, 3, 6, 2],
  "Work Rate":         [1, 2, 2, 2, 4, 3, 3, 3, 3, 2],
  Acceleration:        [6, 7, 6, 8, 6, 8, 6, 10, 9, 10],
  Agility:             [8, 6, 6, 5, 6, 6, 6, 6, 6, 6],
  Balance:             [2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
  "Jumping Reach":     [1, 2, 6, 1, 1, 1, 1, 1, 1, 5],
  "Natural Fitness":   [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  Pace:                [3, 5, 5, 6, 4, 6, 5, 10, 7, 7],
  Stamina:             [1, 6, 3, 7, 4, 5, 6, 7, 6, 6],
  Strength:            [4, 4, 6, 4, 5, 3, 4, 3, 3, 6],
  "Weaker Foot":       [3, 4, 4.5, 4, 5, 5, 6, 5.5, 7, 7.5],
  "Aerial Reach":      [6],
  "Command Of Area":   [6],
  Communication:       [5],
  Eccentricity:        [0],
  Handling:            [8],
  Kicking:             [5],
  "One On Ones":       [4],
  "Punching (Tendency)": [0],
  Reflexes:            [8],
  "Rushing Out (Tendency)": [0],
  Throwing:            [3],
};

const positionColumn: Record<string, number> = {
  GK: 0, "D (R)": 1, "D (L)": 1, "D (C)": 2, "WB (R)": 3, "WB (L)": 3,
  DM: 4, "M (R)": 5, "M (L)": 5, "M (C)": 6, "AM (R)": 7, "AM (L)": 7,
  "AM (C)": 8, "ST (C)": 9,
};

export const attributeValue = (text: string) => /^([1-9]|1\d|20)$/.test(text);

export const footRatings = {
  "Very Weak": 3, Weak: 7, Reasonable: 10, "Fairly Strong": 13, Strong: 16, "Very Strong": 19,
};

export function weakerFoot(text: string): number | undefined {
  if (attributeValue(text)) return Number(text);
  const label = (Object.keys(footRatings) as (keyof typeof footRatings)[])
    .find((label) => label.toLowerCase() === text.toLowerCase());
  return label ? footRatings[label] : undefined;
}

export function clampAbility(value: number) {
  return Math.min(200, Math.max(1, Math.round(value)));
}

export function recommendedCA(position: string, attributes: Record<string, string>, foot: string) {
  const column = positionColumn[position];
  if (typeof column !== "number") return null;
  const weaker = weakerFoot(foot);
  const assumptions: string[] = [];
  let weightedSum = 0;
  let totalWeight = 0;
  for (const [name, weights] of Object.entries(rcaWeights)) {
    const weight = weights[column] || 0;
    if (!weight) continue;
    const raw = attributes[name] ?? "";
    let value = attributeValue(raw) ? Number(raw) : undefined;
    if (name === "Weaker Foot") {
      value = weaker ?? 10;
      if (weaker === undefined) assumptions.push("Weak foot assumed 10/20.");
      else if (!attributeValue(foot)) assumptions.push(`Weak foot label mapped to ${weaker}/20.`);
    } else if (column === 0 && name === "Heading" && !raw) {
      value = 10;
      assumptions.push("Hidden goalkeeper Heading assumed 10/20.");
    }
    if (value === undefined) return null;
    weightedSum += value * weight;
    totalWeight += weight;
  }

  // FM Scout's measured line: 8 → 39, 10 → 79, 12 → 119, 14 → 159, 16 → 199.
  return { ca: clampAbility(weightedSum * (20 / totalWeight) - 121), assumptions };
}
