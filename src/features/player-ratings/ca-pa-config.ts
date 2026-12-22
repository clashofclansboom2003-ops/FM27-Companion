const common = ["Pace", "Acceleration", "Jumping Reach", "Stamina", "Anticipation", "Strength", "Balance", "Concentration", "Work Rate", "Dribbling", "Finishing"];

function outfield(weights: number[], skillPoints: number, skills: string[]) {
  return [...common.map((name, i) => [name, weights[i]] as const).filter(([, weight]) => weight > 0),
    ...skills.map((name) => [name, skillPoints / skills.length] as const)];
}

export const weights = {
  CB: outfield([12,16,21,6,8,6,7,5,3,3,0], 13, ["Marking", "Tackling", "Positioning", "Heading"]),
  "FB/WB": outfield([16,17,7,10,7,4,5,6,5,9,0], 14, ["Crossing", "Tackling", "Positioning"]),
  DM: outfield([11,15,6,10,9,7,4,5,6,7,0], 20, ["Passing", "First Touch", "Tackling", "Positioning", "Decisions"]),
  CM: outfield([13,14,5,11,8,6,4,4,6,9,0], 20, ["Passing", "First Touch", "Decisions", "Vision"]),
  AM: outfield([17,16,9,10,7,5,3,3,4,9,4], 13, ["Vision", "Technique", "First Touch", "Off The Ball"]),
  Winger: outfield([18,20,8,9,5,5,3,3,4,12,3], 10, ["Crossing", "Technique", "Off The Ball"]),
  ST: outfield([17,16,15,7,8,6,6,5,2,6,7], 5, ["Composure", "Off The Ball"]),
  GK: Object.entries({ Agility: 30, Reflexes: 26, "Aerial Reach": 12, Acceleration: 8, Handling: 6,
    Concentration: 6, Positioning: 5, Decisions: 4, "One On Ones": 3 }),
};

export const positionColumns: Partial<Record<string, keyof typeof weights>> = {
  "D (C)": "CB", "D (L)": "FB/WB", "D (R)": "FB/WB", "WB (L)": "FB/WB", "WB (R)": "FB/WB",
  DM: "DM", "M (C)": "CM", "AM (C)": "AM", "M (L)": "Winger", "M (R)": "Winger",
  "AM (L)": "Winger", "AM (R)": "Winger", ST: "ST", "ST (C)": "ST", GK: "GK",
};

export const ratingRules = {
  fmScale: 5,
  minimum: 1,
  maximum: 100,
  minimumKnownWeight: 70,
  fullWeight: 100,
  penaltyCap: 8,
  penalties: [["Work Rate", 40, 3], ["Stamina", 30, 3], ["Strength", 30, 2], ["Concentration", 30, 2]],
  growthByAge: [[17, 22], [18, 20], [20, 15], [22, 9], [24, 5], [27, 2], [Infinity, 0]],
  factorsByGap: [[2, 1], [1.5, 0.8], [1, 0.6], [0.5, 0.4], [0, 0.25]],
  maximumMultiplier: 1.2,
  highMultiplier: 1.2,
  unknownMultiplier: 1,
  personalities: {
    "model citizen": 1.15, "model professional": 1.15, professional: 1.15,
    perfectionist: 1.15, resolute: 1.15, driven: 1.15, casual: 0.6, slack: 0.6,
  } as Partial<Record<string, number>>,
  playingTime: { youthAge: 18, regular: 50, occasional: 10, regularFactor: 1, occasionalFactor: 0.85, rareFactor: 0.35 },
  facilities: { strong: 1.1, average: 1, poor: 0.85 },
  outlook: { high: 10, medium: 4 },
  stalled: { maximumAge: 23, months: 6, minimumGrowth: 1 },
} as const;
