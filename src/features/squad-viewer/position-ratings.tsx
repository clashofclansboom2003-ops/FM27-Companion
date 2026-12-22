import { roundRating } from "../player-ratings/ca-pa";
import { ratingRange, type PlayerRatings } from "./ratings";

export default function PositionRatings({ ratings }: { ratings: PlayerRatings }) {
  return <div>
    <h3>CA and PA by position</h3>
    {ratings.byPosition.length ? <ul>
      {ratings.byPosition.map(({ position, ca, paLow, paHigh, estimated, outlook, stalled }) => <li key={position}>
        <strong>{position}</strong>{" · "}
        {ca == null ? "Not enough data" : <>
          CA {roundRating(ca)}{estimated && " (estimate)"} · PA {ratingRange(paLow, paHigh)}
          {estimated && paLow != null && " (estimate)"}
          {outlook && ` · Outlook ${outlook}`}
          {stalled && <p>Stalled. Consider a new contract or a move.</p>}
        </>}
      </li>)}
    </ul> : <p>Not enough data. Set the player’s position and attributes.</p>}
    {ratings.notes.map((note) => <p key={note}>{note}</p>)}
  </div>;
}
