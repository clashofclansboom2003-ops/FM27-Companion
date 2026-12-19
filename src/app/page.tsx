import Link from "next/link";
import SiteHeader from "@/components/layout/site-header";
import SiteFooter from "@/components/layout/site-footer";
import ChevronRight from "@/components/ui/chevron-right";
import PitchHero from "@/components/ui/pitch-hero";
import SectionIcon from "@/components/ui/section-icon";
import { sectionGroups, sections } from "@/config/sections";

export default function HomePage() {
  return (
    <div className="page">
      <SiteHeader />

      <main className="page__main">
        <section className="hero" aria-labelledby="home-title">
          <PitchHero className="hero__pitch" />
          <h1 className="hero__title" id="home-title">
            <span>Your save.</span>
            <span>Your strategy.</span>
          </h1>
          <p className="hero__lead">
            Everything you need to understand your squad, plan ahead and make
            your next move.
          </p>
        </section>

        <div className="groups">
          {sectionGroups.map((group) => (
            <section
              className="group"
              data-tone={group.id}
              key={group.id}
              aria-labelledby={`group-${group.id}`}
            >
              <div className="group__intro">
                <h2 className="group__title" id={`group-${group.id}`}>
                  {group.title}
                </h2>
                <p className="group__blurb">{group.blurb}</p>
              </div>

              <ul className="tool-list" data-count={group.slugs.length}>
                {group.slugs.map((slug) => {
                  const section = sections[slug];
                  return (
                    <li className="tool-list__item" key={slug}>
                      <Link className="tool" href={section.href}>
                        <span className="tool__icon">
                          <SectionIcon name={slug} />
                        </span>
                        <span className="tool__text">
                          <span className="tool__title">{section.title}</span>
                          <span className="tool__summary">
                            {section.summary}
                          </span>
                        </span>
                        <ChevronRight className="tool__chevron" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
