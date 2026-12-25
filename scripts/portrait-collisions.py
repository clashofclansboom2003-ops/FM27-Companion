"""Find FM database IDs with conflicting identities across the saved catalogs."""
import gzip
import json
import unicodedata
from pathlib import Path

root = Path(__file__).resolve().parents[1]
catalog = root / "catalog"


def normalize(name):
    return "".join(
        c for c in unicodedata.normalize("NFKD", name.casefold()) if c.isalnum()
    )


identities = {}
conflicts = set()
for source in ("fm27", "legacy"):
    for path in catalog.glob(f"{source}-*.gz"):
        with gzip.open(path, "rt", encoding="utf-8") as stream:
            keys, rows = json.load(stream)
        columns = [keys.index(k) for k in ("unique_id", "birth_date", "name", "full_name", "legal_name")]
        for row in rows:
            uid, dob, *names = (row[c] for c in columns)
            if not uid.isdecimal() or not 0 < int(uid) < 2_001_000_000:
                continue
            aliases = {normalize(name) for name in names if name}
            known_dob, known_aliases = identities.setdefault(uid, (dob, aliases))
            if not dob or not aliases or dob != known_dob or not aliases.intersection(known_aliases):
                conflicts.add(uid)

target = root / "src/features/catalog/portrait-collisions.json"
target.write_text(json.dumps(sorted(conflicts), separators=(",", ":")) + "\n")
print(f"Excluded {len(conflicts):,} IDs with missing or conflicting identity details.")
