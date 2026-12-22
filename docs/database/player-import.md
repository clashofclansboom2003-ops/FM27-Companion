# Importing players

Open **Import** in the player workspace to paste data into the browser-saved player lists.

## Squad or shortlist tables

Paste table text copied from the game or a text-recognition shortcut. For horizontally scrolled views, put `===NEXT===` on its own line between the text from each view. The parser merges the matching rows. Review the highlighted fields, correct any uncertain values, choose My Squad or Transfer Targets, then save.

## Full player profiles

Paste the full profile text, including the player name, positions, attribute labels and values. The review suggests a matching saved player or allows a new player to be created in either list. Check the extracted attributes, foot ratings, contract details, value and season figures before saving. Full numerical CA and PA values are not provided by every pasted profile: the app calculates CA from attributes when it can and can store a manually entered PA override.

## Backups and storage

Player data is stored in the signed-in account’s browser storage. Use **Export JSON** on the Import page before moving to another browser. **Import backup** adds records and skips IDs already present; it does not replace existing players.

## Rating limits

The app estimates multi-position RCA from [FM Scout’s published positional weights](https://www.fmscout.com/a-guide-to-current-ability-in-football-manager.html?pg=1). It converts visible ratings to 1–100 midpoints, uses the maximum published weight for attributes across listed positions, and applies `clamp(round(5.5 × weighted midpoint average − 217.5 + weak-foot cost + versatility), 1, 200)`. Listed positions are a proxy for positional familiarity. Unknown weak foot is Reasonable (+2.5 CA); hidden goalkeeper Heading uses 10/20. Check calculations against your save.
