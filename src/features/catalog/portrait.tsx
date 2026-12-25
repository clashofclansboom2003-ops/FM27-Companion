"use client";

import { useState } from "react";

export default function Portrait({ src, name }: { src: string; name: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;

  return <img src={src} alt={name} width={56} height={56}
    referrerPolicy="no-referrer" decoding="async" onError={() => setFailed(true)}
    style={{ objectFit: "contain", flex: "none" }} />;
}
