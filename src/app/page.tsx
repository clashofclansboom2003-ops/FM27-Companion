import Link from "next/link";
import SiteHeader from "@/components/layout/site-header";
import SiteFooter from "@/components/layout/site-footer";
import ChevronRight from "@/components/ui/chevron-right";
import SectionIcon from "@/components/ui/section-icon";
import { sectionGroups, sections } from "@/config/sections";

const plannedTools = new Set<keyof typeof sections>(["development", "watchlist", "staff", "analysis", "saves"]);

function ToolCard({ slug, index }: { slug: keyof typeof sections; index: number }) {
  const section = sections[slug];

  return (
    <li className="dashboard-tool-list__item">
      <Link className="dashboard-tool" href={section.href}>
        <span className="dashboard-tool__icon">
          <SectionIcon name={slug} />
        </span>
        <span className="dashboard-tool__content">
          <span className="dashboard-tool__title">{section.title}</span>
          <span className="dashboard-tool__summary">{section.summary}</span>
          {plannedTools.has(slug) && <span className="dashboard-badge">In planning</span>}
        </span>
        <span className="dashboard-tool__index">0{index + 1}</span>
        <ChevronRight className="dashboard-tool__chevron" />
      </Link>
    </li>
  );
}

export default function HomePage() {
  const [clubGroup, ...toolGroups] = sectionGroups;
  const saveSlug = clubGroup.slugs[0];
  const saveSection = sections[saveSlug];

  return (
    <div className="page">
      <SiteHeader />

      <main className="page__main dashboard-main">
        <section className="hero dashboard-hero" aria-labelledby="home-title">
          <div className="dashboard-hero__meta">
            <span className="eyebrow">Manager companion</span>
            <span className="dashboard-hero__code">WORKSPACE / 01</span>
          </div>
          <h1 id="home-title">Club dashboard</h1>
          <p>Import players, manage your squad and compare transfer targets.</p>
          <div className="fm-player-actions">
            <Link className="fm-player-button" href="/import">Import players</Link>
            <Link className="fm-player-button" href="/database">Open player database</Link>
          </div>
        </section>

        <nav className="dashboard-utility-strip" aria-label="Workspace shortcuts">
          <Link href="/squad/viewer"><span>Squad board</span><b>LIVE</b></Link>
          <Link href="/import"><span>Import queue</span><b>OPEN</b></Link>
          <Link href="/database"><span>Player index</span><b>DB</b></Link>
          <Link href="/squad/viewer?tab=targets"><span>Transfer board</span><b>TARGETS</b></Link>
        </nav>

        <div className="dashboard-workspace">
          <section
            className="dashboard-club"
            data-tone="club"
            aria-labelledby="group-club"
          >
            <div className="dashboard-club__intro">
              <span className="dashboard-section-kicker">Club operations</span>
              <div className="dashboard-club__heading">
                <h2 id="group-club">{clubGroup.title}</h2>
                <span className="dashboard-badge dashboard-badge--violet">
                  In planning
                </span>
              </div>
              <p>{clubGroup.blurb}</p>
            </div>
            <Link className="dashboard-club__link" href={saveSection.href}>
              <span className="dashboard-tool__icon">
                <SectionIcon name={saveSlug} />
              </span>
              <span className="dashboard-tool__content">
                <span className="dashboard-tool__title">{saveSection.title}</span>
                <span className="dashboard-tool__summary">{saveSection.summary}</span>
              </span>
              <ChevronRight className="dashboard-tool__chevron" />
            </Link>
          </section>

          <div className="dashboard-groups">
            {toolGroups.map((group, groupIndex) => (
              <section
                className="dashboard-group"
                data-tone={group.id}
                key={group.id}
                aria-labelledby={`group-${group.id}`}
              >
                <header className="dashboard-group__header">
                  <div>
                    <span className="dashboard-section-kicker">0{groupIndex + 2} / workspace</span>
                    <h2 id={`group-${group.id}`}>{group.title}</h2>
                    <p>{group.blurb}</p>
                  </div>
                  <span className="dashboard-badge">{group.slugs.length} tools</span>
                </header>
                <ul className="dashboard-tool-list">
                  {group.slugs.map((slug, toolIndex) => (
                    <ToolCard key={slug} slug={slug} index={toolIndex} />
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
