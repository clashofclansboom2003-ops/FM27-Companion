"""Rebuild server search files from the two committed exports with Python 3."""
import csv, gzip, io, json, shutil, tempfile, zipfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
exports = root / 'research/player-exports'
out = root / 'catalog'
out.mkdir(exist_ok=True)
fields = """uid unique_id name full_name legal_name birth_date age height_cm nation_id
club_name natural_positions accomplished_positions ability_current ability_potential
left_foot right_foot contract_wage contract_start contract_end contract_squad_status
contract_kind loan_parent_club_name loan_end club_join_date morale reputation_world
reputation_home reputation_current home_grown_club_names second_nation_ids""".split()


def write(name, rows):
    with gzip.GzipFile(out / (name+'.gz'), 'wb', compresslevel=5, mtime=0) as stream:
        stream.write(json.dumps(rows, ensure_ascii=False, separators=(',', ':')).encode())


def convert(source, archive, expected):
    with zipfile.ZipFile(archive) as z, z.open('players.csv') as data:
        reader = csv.reader(io.TextIOWrapper(data, encoding='utf-8-sig', newline=''))
        headers = next(reader)
        keys = fields + [h for h in headers if h.startswith(('attributes_', 'personality_', 'positions_'))]
        columns = [headers.index(k) for k in keys]
        index, block = [], []
        for i, row in enumerate(reader):
            p = dict(zip(keys, (row[j] for j in columns)))
            name = p['name'] or p['full_name'] or 'Player ' + p['uid']
            aliases = ' '.join(dict.fromkeys(v for v in [p['full_name'], p['legal_name']] if v and v != name))
            index.append([name, p['club_name'], p['natural_positions'], int(p['age'] or 0),
                          int(p['ability_current']), int(p['ability_potential']), aliases,
                          p['unique_id'], p['uid']])
            block.append(list(p.values()))
            if len(block) == 1000:
                write(f'{source}-{i//1000}', [keys, block])
                block = []
        if block:
            write(f'{source}-{i//1000}', [keys, block])
        if len(index) != expected:
            raise ValueError(f'Unexpected {source} row count {len(index)}')
        write(source, index)
        print(source, len(index), flush=True)


convert('fm27', exports / 'FM27-Europe-2027-06-25.zip', 174032)
with tempfile.TemporaryFile() as archive:
    for part in sorted(exports.glob('Legacy-*.zip.part*')):
        with part.open('rb') as stream:
            shutil.copyfileobj(stream, archive)
    convert('legacy', archive, 434412)
