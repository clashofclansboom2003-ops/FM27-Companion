// Decorative pitch markings: the penalty area, six-yard box, penalty spot and
// penalty arc, seen from above, plus the halfway line and centre circle. The
// proportions follow a real pitch. It is a background drawing, so screen
// readers skip it.

type PitchLinesProps = {
  className?: string;
};

export default function PitchLines({ className }: PitchLinesProps) {
  return (
    <svg
      className={className}
      viewBox="0 -12 360 272"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
      focusable="false"
    >
      {/* Goal line */}
      <path d="M0 1h360" />
      {/* Goal */}
      <path d="M156.5 1V-9h47V1" />
      {/* Penalty area */}
      <path d="M50 1v106h260V1" />
      {/* Six-yard box */}
      <path d="M121 1v35.5h118V1" />
      {/* Penalty spot */}
      <circle cx="180" cy="72" r="2.6" fill="currentColor" stroke="none" />
      {/* Penalty arc (only the part outside the box) */}
      <path d="M132.5 107a59 59 0 0 0 95 0" />
      {/* Halfway line and centre circle */}
      <path d="M0 250h360" />
      <path d="M121 250a59 59 0 0 1 118 0" />
    </svg>
  );
}
