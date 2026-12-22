import { redirect } from "next/navigation";
import SiteHeader from "@/components/layout/site-header";
import SiteFooter from "@/components/layout/site-footer";
import { createSupabaseServerClient } from "@/lib/authentication/supabase-server";
import Viewer from "@/features/squad-viewer/viewer";
import "../squad/viewer/viewer.css";

export default async function ImportPage() {
  const client = await createSupabaseServerClient();
  const { data } = await client.auth.getClaims();
  if (!data?.claims.sub) redirect("/login?next=/import");
  return <div className="page"><SiteHeader showBack activeAppTab="import"/><main className="page__main sv">
    <Viewer key={data.claims.sub} storageKey={`fm27-viewer-v1:${data.claims.sub}`} initialTab="squad" view="import" />
  </main><SiteFooter/></div>;
}
