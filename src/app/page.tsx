import Link from "next/link";
import SiteHeader from "@/components/layout/site-header";
import SiteFooter from "@/components/layout/site-footer";
import { search, positions, sources } from "@/features/catalog/search";
import Portrait from "@/features/catalog/portrait";
import { PlayerProfile, Ability } from "@/features/catalog/profile";
import "./catalog.css";

type Params = Record<string, string | string[] | undefined>;

async function Catalog({ params }: { params: Params }) {
  const value = (key: string) => typeof params[key] === "string" ? params[key] : "";
  const q = value("q").trim().slice(0,100);
  const source = params.source === "legacy" || params.source === "all" ? params.source : "fm27";
  const sort = params.sort === "pa" || params.sort === "age" ? params.sort : "ca";
  const position = positions.includes(value("position")) ? value("position") : "";
  const requested = Math.floor(Number(value("page"))) || 1;
  const link = (page: number, player = "") => {
    const query = new URLSearchParams({ q, source, sort, position, page: String(page) });
    if (player) query.set("player", player);
    return "/?" + query;
  };
  const match = /^(fm27|legacy)-(\d+)$/.exec(value("player"));
  if (match) return <PlayerProfile source={match[1] === "legacy" ? "legacy" : "fm27"}
    id={Number(match[2])} back={link(requested)}/>;

  const { rows, total, page, pages } = await search(source, q, position, sort, requested);
  return <>
    <form action="/" key={link(page)}>
      <div className="scout-banner">
        <span>Player search <i>/</i> <strong>Player database</strong></span>
        <div className="scout-box">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
          <input name="q" type="search" aria-label="Player name, club or ID" placeholder="Player name, club or ID" defaultValue={q} maxLength={100}/>
          <button>Search</button>
        </div>
      </div>
      <div className="index-heading">
        <h1>Player database</h1>
        <div className="scout-summary"><strong>{total.toLocaleString("en-GB")} {total === 1 ? "record" : "records"}</strong>
          <span>{source === "all" ? "Players can appear in both saves" : sources[source].date} · CA and PA unverified</span>
        </div>
      </div>
      <div className="scout-tools">
        <label>Database<select name="source" defaultValue={source}>
          <option value="fm27">FM27 · Europe</option><option value="legacy">Legacy · FM23</option><option value="all">Both databases</option>
        </select></label>
        <label>Natural position<select name="position" defaultValue={position}>
          <option value="">All positions</option>{positions.map(p => <option key={p}>{p}</option>)}
        </select></label>
        <label>Sort by<select name="sort" defaultValue={sort}>
          <option value="ca">Highest CA</option><option value="pa">Highest PA</option><option value="age">Youngest</option>
        </select></label>
        <button>Apply</button><Link href="/">Reset</Link>
      </div>
    </form>
    {rows.length ? <section className="scout-table" aria-label="Player results">
      <div className="scout-row scout-label"><span>Player</span><span className="club">Club</span><span>Pos</span><span className="age">Age</span><span>CA</span><span>PA</span><span/></div>
      {rows.map(r => <Link prefetch={false} className="scout-row" key={r.source+r.id} href={link(page, r.source+"-"+r.id)}>
        <div className="identity"><Portrait source={r.source} id={r.id} databaseId={r.databaseId} name={r.name} compact/><div><strong>{r.name}</strong>
          {source === "all" && <small>{sources[r.source].label}</small>}
          <small className="compact">{r.club || "Club unknown"} · {r.age || "—"}</small></div></div>
        <span className="club">{r.club || "—"}</span><span>{r.pos.replaceAll(";", " / ") || "—"}</span>
        <span className="age">{r.age || "—"}</span><Ability value={r.ca}/><Ability value={r.pa} potential/><span aria-hidden>›</span>
      </Link>)}
    </section> : <div className="scout-empty">No players found. Try a shorter name or choose both databases.</div>}
    {pages > 1 && <nav className="scout-pages" aria-label="Results pages">
      {page > 1 && <Link href={link(page-1)}>← Previous</Link>}
      <span>Page {page} of {pages}</span>
      {page < pages && <Link href={link(page+1)}>Next →</Link>}
    </nav>}
  </>;
}

export default async function Home({ searchParams }: { searchParams: Promise<Params> }) {
  return <div className="page catalog-page"><SiteHeader activeAppTab="search"/>
    <main className="page__main scout"><Catalog params={await searchParams}/></main><SiteFooter/></div>;
}
