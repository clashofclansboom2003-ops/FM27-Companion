import Link from "next/link";
import SiteHeader from "@/components/layout/site-header";
import SiteFooter from "@/components/layout/site-footer";
import SectionIcon from "@/components/ui/section-icon";
import {
  sectionList,
  sections,
  toneFor,
  type SectionSlug,
} from "@/config/sections";

type ToolPlaceholderProps = {
  slug: SectionSlug;
};

export default function ToolPlaceholder({ slug }: ToolPlaceholderProps) {
  const section = sections[slug];
  const others = sectionList.filter((item) => item.slug !== slug);

  return (
    <div className="page">
      <SiteHeader showBack />

      <main className="page__main workspace-page" data-tone={toneFor(slug)}>
        <section className="workspace-head" aria-labelledby="section-title">
          <div className="workspace-head__copy">
            <span className="workspace-kicker"><i /> WORKSPACE // {slug.toUpperCase()}</span>
            <h1 id="section-title">{section.title}</h1>
            <p>{section.intro}</p>
          </div>
          <div className="workspace-head__status">
            <span className="workspace-status"><i /> PLANNED WORKSPACE</span>
            <span className="workspace-code">MODULE / {String(section.planned.length).padStart(2, "0")}</span>
          </div>
        </section>

        <section className="workspace-panel" aria-labelledby="planned-title">
          <header className="workspace-panel__head">
            <div>
              <span className="workspace-panel__kicker">Module brief</span>
              <h2 id="planned-title">Planned workspace</h2>
            </div>
            <span className="workspace-panel__count">{String(section.planned.length).padStart(2, "0")} ITEMS</span>
          </header>
          <ul className="workspace-plan-list">
            {section.planned.map((item, index) => (
              <li key={item}>
                <span className="workspace-plan-list__index">0{index + 1}</span>
                <span>{item}</span>
                <span className="workspace-plan-list__state">QUEUED</span>
              </li>
            ))}
          </ul>
        </section>

        <nav className="workspace-panel workspace-links" aria-labelledby="jump-title">
          <header className="workspace-panel__head">
            <div>
              <span className="workspace-panel__kicker">Navigation</span>
              <h2 id="jump-title">Other tools</h2>
            </div>
            <span className="workspace-panel__count">{String(others.length).padStart(2, "0")} ROUTES</span>
          </header>
          <ul>
            {others.map((item) => (
              <li key={item.slug}>
                <Link href={item.href}>
                  <SectionIcon name={item.slug} className="chip__icon" />
                  <span>{item.title}</span>
                  <span className="workspace-links__arrow">→</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </main>

      <SiteFooter />
    </div>
  );
}
