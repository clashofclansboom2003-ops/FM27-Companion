import { redirect } from "next/navigation";
import SiteHeader from "@/components/layout/site-header";
import SiteFooter from "@/components/layout/site-footer";
import PlayerDatabase from "@/features/player-database/database";
import "./database.css";

export default async function DatabasePage({ searchParams }: { searchParams: Promise<{ player?: string; edit?: string }> }) {
  const client = await (await import("@/lib/authentication/supabase-server")).createSupabaseServerClient();
  const { data } = await client.auth.getClaims();
  if (!data?.claims.sub) redirect("/login?next=/database");
  const { player, edit } = await searchParams;
  return <div className="page db-workspace"><SiteHeader showBack activeAppTab="database"/><main className="page__main"><PlayerDatabase key={`${data.claims.sub}:${player ?? ""}:${edit ?? ""}`} storageKey={`fm27-viewer-v1:${data.claims.sub}`} initiallyEditing={edit === "1"} initialPlayerId={typeof player === "string" ? player : undefined}/></main><SiteFooter/></div>;
}
