"use client";

import { useState } from "react";
import type { Source } from "./search";
import bundled from "./portraits.json";

const photos: Record<string, string> = bundled;

export default function Portrait({ source, id, name, compact = false }: {
  source: Source; id: number; name: string; compact?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const file = photos[source + "-" + id];
  const size = compact ? 27 : 56;
  if (failed) {
    if (!compact) return null;
    const parts = name.trim().split(/\s+/);
    return <span className="initials" aria-hidden>{parts[0][0]}{parts.length > 1 && parts.at(-1)?.[0]}</span>;
  }
  return <img src={file ? "/portraits/" + file : "/portrait/" + source + "/" + id}
    alt="" width={size} height={size} loading={compact ? "lazy" : "eager"}
    decoding="async" onError={() => setFailed(true)}
    style={{ objectFit: "contain", flex: "none" }} />;
}
