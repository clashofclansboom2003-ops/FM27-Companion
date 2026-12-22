import type { SectionSlug } from "@/config/sections";

// One simple line icon per section, drawn in the same style: 24px grid,
// 1.6px round strokes, coloured by the surrounding text colour.

const icons: Record<SectionSlug, React.ReactNode> = {
  // A searchable player card
  database: (
    <>
      <circle cx="10.5" cy="8" r="4" />
      <path d="M3.5 20c0-3.5 2.8-6 7-6 1.2 0 2.3.2 3.2.6" />
      <circle cx="17" cy="17" r="4" />
      <path d="m20 20 2 2" />
    </>
  ),
  // Six dots in a formation
  squad: (
    <>
      <circle cx="12" cy="5" r="1.8" />
      <circle cx="5" cy="12" r="1.8" />
      <circle cx="12" cy="12" r="1.8" />
      <circle cx="19" cy="12" r="1.8" />
      <circle cx="8" cy="19" r="1.8" />
      <circle cx="16" cy="19" r="1.8" />
    </>
  ),
  // A line trending up
  development: (
    <>
      <path d="M3.5 17.5 9.5 11.5l3.5 3.5 7.5-8" />
      <path d="M15 7h5.5v5.5" />
    </>
  ),
  // A target
  recruitment: (
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
    </>
  ),
  // Two arrows passing each other
  comparisons: (
    <>
      <path d="M4 8h14" />
      <path d="m14.5 4.5 3.5 3.5-3.5 3.5" />
      <path d="M20 16H6" />
      <path d="m9.5 12.5L6 16l3.5 3.5" />
    </>
  ),
  // An eye
  watchlist: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="2.8" />
    </>
  ),
  // A person
  staff: (
    <>
      <circle cx="12" cy="8" r="3.6" />
      <path d="M5 20c0-3.9 3.1-6.2 7-6.2s7 2.3 7 6.2" />
    </>
  ),
  // A radar shape
  analysis: (
    <>
      <path d="m12 3 8 4.6v8.8L12 21l-8-4.6V7.6L12 3Z" />
      <path d="m12 8.2 3.7 2.2v4.4L12 17l-3.7-2.2v-4.4L12 8.2Z" />
    </>
  ),
  // Stacked layers
  saves: (
    <>
      <path d="m12 3.5 9 4.8-9 4.8-9-4.8 9-4.8Z" />
      <path d="m3 12.6 9 4.8 9-4.8" />
      <path d="m3 16.9 9 4.8 9-4.8" />
    </>
  ),
};

type SectionIconProps = {
  name: SectionSlug;
  className?: string;
};

export default function SectionIcon({ name, className }: SectionIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {icons[name]}
    </svg>
  );
}
