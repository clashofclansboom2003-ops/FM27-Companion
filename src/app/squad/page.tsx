import Link from "next/link";
import SiteHeader from "@/components/layout/site-header";
import SiteFooter from "@/components/layout/site-footer";
import SectionIcon from "@/components/ui/section-icon";
import Importer from "@/features/player-import/importer";
import "./squad.css";

export default function SquadPage() {
  return (
    <div className="page">
      <SiteHeader showBack />
      <main className="page__main squad">
        <section className="section-head" data-tone="squad">
          <span className="section-head__icon">
            <SectionIcon name="squad" />
          </span>
          <h1 className="section-head__title">My Squad</h1>
          <p className="section-head__intro">
            Import FM27 Touch screenshots and track your players by career.
          </p>
        </section>
        <nav className="jump" aria-label="Squad tools">
          <Link className="chip" href="/squad/viewer">Open Squad Viewer &amp; Transfer Targets</Link>
        </nav>
        <Importer />
      </main>
      <SiteFooter />
    </div>
  );
}
