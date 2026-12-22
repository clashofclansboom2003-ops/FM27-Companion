import { redirect } from "next/navigation";
import SiteHeader from "@/components/layout/site-header";
import SiteFooter from "@/components/layout/site-footer";
import PlayerDatabase from "@/features/player-database/database";
import "./database.css";

export default async function DatabasePage() {
  const client = await (await import("@/lib/authentication/supabase-server")).createSupabaseServerClient();
  const { data } = await client.auth.getClaims();
  if (!data?.claims.sub) redirect("/login?next=/database");
  return <div className="page db-workspace"><SiteHeader showBack activeAppTab="database"/><main className="page__main"><PlayerDatabase key={data.claims.sub} storageKey={`fm27-viewer-v1:${data.claims.sub}`}/></main><SiteFooter/></div>;
}
