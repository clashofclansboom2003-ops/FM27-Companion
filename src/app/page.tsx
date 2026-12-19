import Link from "next/link";

const sections = [
  {
    title: "My Squad",
    description: "View your players, positions and squad depth.",
    href: "/squad",
    icon: "SQ",
  },
  {
    title: "Player Development",
    description: "Follow player progress and attribute changes.",
    href: "/development",
    icon: "PD",
  },
  {
    title: "Player Recruitment",
    description: "Find players who fit your squad and budget.",
    href: "/recruitment",
    icon: "PR",
  },
  {
    title: "Player Comparison",
    description: "Compare players side by side.",
    href: "/comparisons",
    icon: "PC",
  },
  {
    title: "Scouting Watchlist",
    description: "Keep track of players you are monitoring.",
    href: "/watchlist",
    icon: "SW",
  },
  {
    title: "Staff Recruitment",
    description: "Assess and compare your backroom staff candidates.",
    href: "/staff",
    icon: "SR",
  },
  {
    title: "Squad Analysis",
    description: "Spot strengths, weaknesses and gaps in your squad.",
    href: "/analysis",
    icon: "SA",
  },
  {
    title: "Save Management",
    description: "Organise your clubs and Football Manager saves.",
    href: "/saves",
    icon: "SM",
  },
];

export default function HomePage() {
  return (
    <main className="home-page">
      <header className="site-header">
        <Link className="site-brand" href="/" aria-label="FM27 Space home">
          <span className="brand-mark brand-mark--small" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span>FM27 <strong>Space</strong></span>
        </Link>
        <span className="header-label">YOUR FOOTBALL MANAGER COMPANION</span>
      </header>

      <section className="home-content" aria-labelledby="home-title">
        <div className="home-intro">
          <p className="eyebrow">WELCOME TO YOUR SPACE</p>
          <h1 id="home-title">Your save. <span>Your strategy.</span></h1>
          <p className="home-description">
            Everything you need to understand your squad, plan ahead and make
            your next move.
          </p>
        </div>

        <div className="section-heading">
          <div>
            <h2>Your tools</h2>
            <p>Choose where you want to start.</p>
          </div>
          <span className="tool-count">08 TOOLS</span>
        </div>

        <nav className="tool-grid" aria-label="Companion tools">
          {sections.map((section, index) => (
            <Link className="tool-card" href={section.href} key={section.href}>
              <span className="tool-card__top">
                <span className="tool-card__icon" aria-hidden="true">
                  {section.icon}
                </span>
                <span className="tool-card__number">
                  {String(index + 1).padStart(2, "0")}
                </span>
              </span>
              <span className="tool-card__title">{section.title}</span>
              <span className="tool-card__description">
                {section.description}
              </span>
              <span className="tool-card__action">
                Open section <span aria-hidden="true">↗</span>
              </span>
            </Link>
          ))}
        </nav>
      </section>

      <footer className="site-footer">
        <span>FM27 SPACE</span>
        <span>BUILT FOR THE LONG GAME</span>
      </footer>
    </main>
  );
}
