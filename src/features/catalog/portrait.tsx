"use client";

import { useState } from "react";
import type { Source } from "./search";
import bundled from "./portraits.json";
import conflicts from "./portrait-collisions.json";

const photos: Record<string, string> = bundled;
const conflictingIds = new Set(conflicts);

export default function Portrait({ source, id, databaseId, name, compact = false }: {
  source: Source; id: number; databaseId: string; name: string; compact?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const file = photos[source + "-" + id];
  const size = compact ? 27 : 56;
  if (failed) {
    if (!compact) return null;
    const parts = name.trim().split(/\s+/);
    return <span className="initials" aria-hidden>{parts[0][0]}{parts.length > 1 && parts.at(-1)?.[0]}</span>;
  }
  // The saves reuse IDs in their higher ranges. Those IDs and known conflicts
  // still go through the FM27 profile and birthday check on the server.
  const canMatchById = /^[1-9]\d{0,9}$/.test(databaseId)
    && Number(databaseId) < 2_001_000_000 && !conflictingIds.has(databaseId);
  const src = file ? "/portraits/" + file : canMatchById
    ? "https://www.geniescout.com/scope/" + databaseId + ".png"
    : "/portrait/" + source + "/" + id;
  return <img src={src} referrerPolicy="no-referrer"
    alt="" width={size} height={size} loading={compact ? "lazy" : "eager"}
    decoding="async" onError={() => setFailed(true)}
    style={{ objectFit: "contain", flex: "none" }} />;
}
