import { redirect } from "next/navigation";
import SiteHeader from "@/components/layout/site-header";
import SiteFooter from "@/components/layout/site-footer";
import { createSupabaseServerClient } from "@/lib/authentication/supabase-server";
import Viewer from "@/features/squad-viewer/viewer";
import "./viewer.css";

export default async function SquadViewerPage({ searchParams }: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const client = await createSupabaseServerClient();
  const { data } = await client.auth.getClaims();
  if (!data?.claims.sub) redirect("/login?next=/squad/viewer");
  const { tab } = await searchParams;
  return (
    <div className="page">
      <SiteHeader showBack activeAppTab={tab === "targets" ? "targets" : "squad"} />
      <main className="page__main sv">
        <Viewer key={`${data.claims.sub}:${tab ?? ""}`} storageKey={`fm27-viewer-v1:${data.claims.sub}`}
          initialTab={tab === "targets" || tab === "compare" ? tab : "squad"} />
      </main>
      <SiteFooter />
    </div>
  );
}
