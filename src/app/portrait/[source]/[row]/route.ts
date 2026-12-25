import { profile, type Details } from "@/features/catalog/search";

const birthday = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
});

async function lookup(player: Details) {
  const id = player.unique_id;
  if (!/^[1-9]\d*$/.test(id) || !/^\d{4}-\d{2}-\d{2}$/.test(player.birth_date)) return null;
  const date = new Date(player.birth_date);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== player.birth_date) return null;

  // A save-local ID can refer to someone else. Require the FM27 edition,
  // matching birth date and an explicit portrait for this database ID.
  const src = `https://www.geniescout.com/scope/${id}.png`;
  try {
    const response = await fetch(`https://www.fmscout.com/player/${id}/player.html`, {
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(9000),
    });
    if (!response.ok) return null;
    const html = await response.text();
    const title = html.match(/<title>([^<]+)<\/title>/i)?.[1];
    const dob = html.match(/itemprop=["']birthDate["'][^>]*>\s*([^<]+)/i)?.[1];
    const normalize = (v: string) => v.trim().replace(/[-\s]+/g, " ").replace(/^0/, "").replace("Sept", "Sep");
    if (!title?.includes(" - FM27 - Football Manager 2027") || !dob ||
        normalize(dob) !== normalize(birthday.format(date)) || !html.includes(`src="${src}"`)) return null;
    const photo = await fetch(src, { next: { revalidate: 86400 }, signal: AbortSignal.timeout(9000) });
    if (!photo.ok || !photo.headers.get("content-type")?.startsWith("image/png")) return null;
    return photo.body;
  } catch {
    // The photo provider is optional. Never block the rest of the profile.
    return null;
  }
}

export async function GET(_request: Request, { params }: {
  params: Promise<{ source: string; row: string }>;
}) {
  const { source, row } = await params;
  if ((source !== "fm27" && source !== "legacy") || !/^\d{1,6}$/.test(row)) {
    return new Response(null, { status: 404 });
  }
  const player = await profile(source, Number(row));
  const body = player && await lookup(player);
  if (!body) return new Response(null, { status: 404, headers: { "Cache-Control": "private, max-age=300" } });
  return new Response(body, { headers: {
    "Content-Type": "image/png",
    "Cache-Control": "private, max-age=86400",
    "X-Content-Type-Options": "nosniff",
  } });
}
