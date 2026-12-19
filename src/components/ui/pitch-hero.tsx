// A top-down football pitch with mown stripes, full markings and two teams of
// players frozen in shape. It is the backdrop of the home screen, so screen
// readers skip it. It is drawn to real pitch proportions (105m x 68m, ten
// units to the metre) and fills whatever box it sits in, cropping to the middle
// of the pitch on narrow screens.

type PitchHeroProps = {
  className?: string;
};

const STRIPES = Array.from({ length: 15 }, (_, index) => index);

const BLUE_TEAM: Array<[number, number]> = [
  [95, 340], // goalkeeper
  [250, 175],
  [235, 285],
  [235, 395],
  [250, 505],
  [410, 225],
  [390, 340],
  [410, 455],
  [600, 205],
  [640, 340],
  [600, 475],
];

const RED_TEAM: Array<[number, number]> = [
  [955, 340], // goalkeeper
  [810, 200],
  [800, 295],
  [800, 385],
  [810, 480],
  [690, 250],
  [700, 340],
  [690, 430],
  [520, 210],
  [480, 345],
  [520, 470],
];

export default function PitchHero({ className }: PitchHeroProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 1050 680"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      {/* Mown stripes */}
      {STRIPES.map((index) => (
        <rect
          key={index}
          x={index * 70}
          y="0"
          width="70"
          height="680"
          fill={index % 2 === 0 ? "#3a7337" : "#326733"}
        />
      ))}

      {/* Markings */}
      <g
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.7"
        strokeWidth="3"
        strokeLinejoin="round"
      >
        {/* Touchlines and goal lines */}
        <rect x="40" y="40" width="970" height="600" />
        {/* Halfway line and centre circle */}
        <path d="M525 40v600" />
        <circle cx="525" cy="340" r="91.5" />
        {/* Left penalty area, six-yard box, arc and goal */}
        <path d="M40 138.4h165v403.2H40" />
        <path d="M40 248.4h55v183.2H40" />
        <path d="M205 266.9A91.5 91.5 0 0 1 205 413.1" />
        <path d="M40 303.4H22v73.2h18" />
        {/* Right penalty area, six-yard box, arc and goal */}
        <path d="M1010 138.4H845v403.2h165" />
        <path d="M1010 248.4h-55v183.2h55" />
        <path d="M845 266.9A91.5 91.5 0 0 0 845 413.1" />
        <path d="M1010 303.4h18v73.2h-18" />
      </g>

      {/* Centre spot and penalty spots */}
      <g fill="#ffffff" fillOpacity="0.8">
        <circle cx="525" cy="340" r="5" />
        <circle cx="150" cy="340" r="5" />
        <circle cx="900" cy="340" r="5" />
      </g>

      {/* The two teams */}
      <g stroke="#ffffff" strokeOpacity="0.9" strokeWidth="3">
        {BLUE_TEAM.map(([x, y]) => (
          <circle key={`b-${x}-${y}`} cx={x} cy={y} r="12" fill="#4c7dff" />
        ))}
        {RED_TEAM.map(([x, y]) => (
          <circle key={`r-${x}-${y}`} cx={x} cy={y} r="12" fill="#e5484d" />
        ))}
      </g>

      {/* The ball */}
      <circle cx="555" cy="325" r="7" fill="#ffffff" />
    </svg>
  );
}
