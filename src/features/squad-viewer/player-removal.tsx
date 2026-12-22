"use client";

import { useState } from "react";
import { decodePlayers, type ProfileTarget } from "./player-storage";

export function usePlayerRemoval(storageKey: string, setPlayers: (players: ProfileTarget[]) => void) {
  const [pending, setPending] = useState<ProfileTarget>();
  const [removed, setRemoved] = useState<ProfileTarget>();
  const [error, setError] = useState("");

  function change(restore: boolean) {
    const player = restore ? removed : pending;
    if (!player) return false;
    try {
      const raw = localStorage.getItem(storageKey);
      const latest = raw ? decodePlayers(raw) : [];
      const stored = latest.find(({ id }) => id === player.id);
      const next = restore
        ? stored ? latest : [...latest, player]
        : latest.filter(({ id }) => id !== player.id);
      localStorage.setItem(storageKey, JSON.stringify({ version: 1, players: next }));
      setPlayers(next);
      setError("");
      if (!restore) setPending(undefined);
      setRemoved(restore ? undefined : stored);
      return true;
    } catch {
      setError(restore ? "Could not restore the player. Try again." : "Could not delete the player. Try again.");
      return false;
    }
  }

  return {
    pending, removed, error,
    request: (player: ProfileTarget) => { setError(""); setPending(player); },
    cancel: () => { setError(""); setPending(undefined); },
    remove: () => change(false),
    undo: () => change(true),
  };
}

export function PlayerRemovalDialog({ name, error, onCancel, onDelete }: {
  name: string;
  error: string;
  onCancel: () => void;
  onDelete: () => void;
}) {
  return <dialog className="fm-delete-dialog" aria-labelledby="fm-delete-title" aria-describedby="fm-delete-description"
    ref={(node) => { if (node && !node.open) node.showModal(); }}
    onCancel={(event) => { event.preventDefault(); event.currentTarget.close(); onCancel(); }}>
    <h2 id="fm-delete-title">Delete {name}?</h2>
    <p id="fm-delete-description">This removes the player, their attributes and their rating history from your saved players.</p>
    {error && <p role="alert">{error}</p>}
    <div className="fm-player-actions">
      <button type="button" className="fm-player-button" autoFocus onClick={(event) => {
        event.currentTarget.closest("dialog")?.close();
        onCancel();
      }}>Cancel</button>
      <button type="button" className="fm-player-button fm-danger" onClick={onDelete}>Delete player</button>
    </div>
  </dialog>;
}
