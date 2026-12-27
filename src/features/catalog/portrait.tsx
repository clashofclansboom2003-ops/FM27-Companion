"use client";

import { useState } from "react";
import type { Source } from "./search";
import bundled from "./portraits.json";
import conflicts from "./portrait-collisions.json";

const photos: Record<string, string> = bundled;
const conflictingIds = new Set(conflicts);

export type ProfilePhoto = {
  url: string;
  width: number;
  top: number;
  center: number;
};

export default function Portrait({ source, id, databaseId, name, compact = false, photo }: {
  source: Source; id: number; databaseId: string; name: string; compact?: boolean; photo?: ProfilePhoto;
}) {
  const [failed, setFailed] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  const file = photos[source + "-" + id];
  const canMatchById = /^[1-9]\d{0,9}$/.test(databaseId)
    && Number(databaseId) < 2_001_000_000 && !conflictingIds.has(databaseId);
  if (photo && !compact && !photoFailed) {
    return <span className="profile-photo" aria-hidden>
      <img src={photo.url} referrerPolicy="no-referrer" alt="" decoding="async"
        style={{ width: photo.width + "%", top: photo.top + "%", transform: `translateX(-${photo.center}%)` }}
        onError={() => setPhotoFailed(true)} />
    </span>;
  }
  // Use a verified PNG face image when there is no upper-body cutout.
  if (!compact && !failed && file?.toLowerCase().endsWith(".png")) return <span className="profile-photo profile-photo--face" aria-hidden>
    <img src={`/portraits/${file}`} alt="" decoding="async" onError={() => setFailed(true)} />
  </span>;
  if (!compact && !failed && !file && canMatchById) return <span className="profile-photo profile-photo--face" aria-hidden>
    <img src={`https://www.geniescout.com/scope/${databaseId}.png`} referrerPolicy="no-referrer" alt="" decoding="async" onError={() => setFailed(true)} />
  </span>;
  // Keep the hero composition consistent when neither verified image is available.
  if (!compact) return <span className="profile-photo profile-photo--placeholder" aria-hidden>
    <svg viewBox="0 0 220 300" focusable="false">
      <circle cx="112" cy="47" r="29" fill="currentColor" />
      <path fill="currentColor" d="M87 82 66 94l-25 55 18 10 25-35-5 48-15 80 28 8 20-67 17 67 29-8-16-80-4-48 23 35 18-10-25-55-22-12-20-9z" />
      <path fill="currentColor" d="m63 151-29 40 14 9 34-32zm88 0 34 40-14 9-38-32z" />
      <circle cx="34" cy="209" r="14" fill="currentColor" opacity=".8" />
    </svg>
  </span>;
  const size = compact ? 27 : 56;
  if (failed) {
    if (!compact) return null;
    const parts = name.trim().split(/\s+/);
    return <span className="initials" aria-hidden>{parts[0][0]}{parts.length > 1 && parts.at(-1)?.[0]}</span>;
  }
  // The saves reuse IDs in their higher ranges. Those IDs and known conflicts
  // still go through the FM27 profile and birthday check on the server.
  const src = file ? "/portraits/" + file : canMatchById
    ? "https://www.geniescout.com/scope/" + databaseId + ".png"
    : "/portrait/" + source + "/" + id;
  return <img src={src} referrerPolicy="no-referrer"
    alt="" width={size} height={size} loading={compact ? "lazy" : "eager"}
    decoding="async" onError={() => setFailed(true)}
    style={{ objectFit: "contain", flex: "none" }} />;
}
