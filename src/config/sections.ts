// The eight tools in FM27 Space.
//
// This is the single source of truth for names, links and wording. The home
// screen and every section page read from here, so changing a title or a
// description in this file updates it everywhere.

export type SectionSlug =
  | "squad"
  | "development"
  | "recruitment"
  | "database"
  | "comparisons"
  | "watchlist"
  | "staff"
  | "analysis"
  | "saves";

export type Section = {
  slug: SectionSlug;
  title: string;
  href: string;
  /** One short line shown on the home screen. */
  summary: string;
  /** Intro line shown at the top of the section's own page. */
  intro: string;
  /** What the section is planned to do. Shown on the placeholder pages. */
  planned: string[];
};

export const sections: Record<SectionSlug, Section> = {
  squad: {
    slug: "squad",
    title: "My Squad",
    href: "/squad",
    summary: "View your players, positions and squad depth.",
    intro: "Your squad overview will live here.",
    planned: [
      "See every player in your squad with positions and contract details",
      "Search and filter by position, age or quality",
      "Open a player to see attributes, role suitability, wages and value",
      "Spot thin areas in your squad depth",
    ],
  },
  development: {
    slug: "development",
    title: "Player Development",
    href: "/development",
    summary: "Follow player progress and attribute changes.",
    intro: "Track player progress and development over time.",
    planned: [
      "Keep a player’s original attributes and add new snapshots over time",
      "See which attributes improved and which declined",
      "Read the changes alongside age and position",
    ],
  },
  recruitment: {
    slug: "recruitment",
    title: "Player Recruitment",
    href: "/recruitment",
    summary: "Find players who fit your squad and budget.",
    intro: "Discover and assess potential transfer targets.",
    planned: [
      "Filter targets by position, age, transfer value and wages",
      "Set a transfer budget and a wage ceiling",
      "Tell first-team targets apart from prospects",
      "Find players who fix a weakness in your squad",
    ],
  },
  database: {
    slug: "database",
    title: "Player Database",
    href: "/database",
    summary: "Search your squad, targets and imported players together.",
    intro: "Browse every player in one scouting table.",
    planned: [
      "Filter your saved players by position, age and ability",
      "Compare attributes, contracts and wages at a glance",
    ],
  },
  comparisons: {
    slug: "comparisons",
    title: "Player Comparison",
    href: "/comparisons",
    summary: "Compare players side by side.",
    intro: "Compare players to understand who best fits a role.",
    planned: [
      "Put two or more players side by side",
      "Compare your own players or outside targets",
      "Line up attributes, role suitability, age, wages and contracts",
    ],
  },
  watchlist: {
    slug: "watchlist",
    title: "Scouting Watchlist",
    href: "/watchlist",
    summary: "Keep track of players you are monitoring.",
    intro: "Keep your shortlisted and monitored players together.",
    planned: [
      "Save outside players you are keeping an eye on",
      "Review what you saved about each one",
      "Compare your shortlist",
    ],
  },
  staff: {
    slug: "staff",
    title: "Staff Recruitment",
    href: "/staff",
    summary: "Assess and compare your backroom staff candidates.",
    intro:
      "Assess staff candidates and find the right people for your backroom team.",
    planned: [
      "Import staff details from screenshots",
      "Compare candidates by how well they suit each role",
      "See each candidate’s strongest roles",
      "Track wages and contract expiry",
    ],
  },
  analysis: {
    slug: "analysis",
    title: "Squad Analysis",
    href: "/analysis",
    summary: "Spot strengths, weaknesses and gaps in your squad.",
    intro: "Understand your squad’s strengths, depth and areas to improve.",
    planned: [
      "Show your strengths and weaknesses",
      "Check depth in every position",
      "Point out the positions that need an upgrade",
    ],
  },
  saves: {
    slug: "saves",
    title: "Save Management",
    href: "/saves",
    summary: "Organise your clubs and Football Manager saves.",
    intro: "Manage your Football Manager saves and the clubs within them.",
    planned: [
      "Create a save for each club you manage",
      "Switch between your saves",
      "Keep every save’s players and staff completely separate",
      "Keep your history from season to season",
    ],
  },
};

export type SectionGroup = {
  id: string;
  title: string;
  blurb: string;
  slugs: SectionSlug[];
};

// How the home screen groups the tools. Each group is a way of using the app.
export const sectionGroups: SectionGroup[] = [
  {
    id: "club",
    title: "Your club",
    blurb: "Start here. Every save keeps its own players and staff.",
    slugs: ["saves"],
  },
  {
    id: "squad",
    title: "Your squad",
    blurb: "Know who you have and how they are growing.",
    slugs: ["squad", "development", "analysis"],
  },
  {
    id: "recruitment",
    title: "Recruitment",
    blurb: "Find, compare and track the people you could bring in.",
      slugs: ["database", "recruitment", "comparisons", "watchlist", "staff"],
  },
];

export const sectionList: Section[] = Object.values(sections);

/** The colour group a section belongs to ("club", "squad" or "recruitment"). */
export function toneFor(slug: SectionSlug): string {
  return sectionGroups.find((group) => group.slugs.includes(slug))?.id ?? "club";
}
