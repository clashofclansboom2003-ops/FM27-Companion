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

      <main className="page__main" data-tone={toneFor(slug)}>
        <section className="section-head" aria-labelledby="section-title">
          <span className="section-head__icon">
            <SectionIcon name={slug} />
          </span>
          <h1 className="section-head__title" id="section-title">
            {section.title}
          </h1>
          <p className="section-head__intro">{section.intro}</p>
          <p className="status">Not built yet</p>
        </section>

        <section className="planned" aria-labelledby="planned-title">
          <h2 className="planned__title" id="planned-title">
            Planned for this section
          </h2>
          <ul className="planned__list">
            {section.planned.map((item) => (
              <li className="planned__item" key={item}>
                {item}
              </li>
            ))}
          </ul>
        </section>

        <nav className="jump" aria-labelledby="jump-title">
          <h2 className="jump__title" id="jump-title">
            Other tools
          </h2>
          <ul className="jump__list">
            {others.map((item) => (
              <li key={item.slug}>
                <Link className="chip" href={item.href}>
                  <SectionIcon name={item.slug} className="chip__icon" />
                  {item.title}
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
