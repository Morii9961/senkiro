"""Compare pinned samples with the original operator columns, without convert.py."""
import csv
from hashlib import sha256
from io import BytesIO, StringIO
import json
import os
from pathlib import Path
import sys
from zipfile import ZipFile

from sheets import xls, xlsx

root = Path(sys.argv[1])
here = Path(__file__).resolve().parent
results = {}


def load(op):
    index = json.loads((here / f'{op}.json').read_bytes())
    raw = (Path(os.environ['SENKIRO_PACKS_DIR']) / index['packId'] / index['version'] / 'service.json').read_bytes()
    assert sha256(raw).hexdigest() == index['files'][0]['sha256']
    for src in json.loads((here / 'sources.json').read_bytes())[op]['files']:
        assert sha256((root / src['name']).read_bytes()).hexdigest() == src['sha256']
    return json.loads(raw)


def compare(key, original):
    train = next(t for t in pack['trips'] if t['id'] == key)
    actual = [[pack['stations'][station], *times] for station, *times in train['stops']]
    assert actual == original and len(actual) >= 2, (key, actual, original)
    print(key, len(actual), actual[0], actual[-1])
    results[key] = actual


pack = load('toei')
with ZipFile(root / 'toei.zip') as z:
    def rows(name):
        return csv.DictReader(StringIO(z.read(name + '.txt').decode('utf-8-sig')))

    names = {s['stop_id']: s['stop_name'] for s in rows('stops')}
    selected = {key: [] for key in ['112418T0', '202371T0', '300460K0', '400501B0', '512486B0', '60005900']}
    for row in rows('stop_times'):
        if row['trip_id'] in selected:
            selected[row['trip_id']].append(row)
    for key, calls in selected.items():
        compare(key, [[names[r['stop_id']], r['arrival_time'] if r['drop_off_type'] == '0' else None,
                       r['departure_time'] if r['pickup_type'] == '0' else None]
                      for r in sorted(calls, key=lambda r: int(r['stop_sequence']))
                      if '0' in (r['pickup_type'], r['drop_off_type'])])

pack = load('kobe')
for file, column in [(0, 3), (1, 188), (3, 161), (4, 2), (7, 111)]:
    with (root / f'kobe{file}.csv').open(encoding='cp932', newline='') as f:
        table = list(csv.reader(f))
    calls = []
    for r in table[2:]:
        if r[column - 1]:
            h, m = map(int, r[column - 1].split(':'))
            calls.append([r[0], None, None, f'{h+24 if h in (0,1) else h:02}:{m:02}:00'])
    compare(f'kobe{file}-{column}', calls)

pack = load('fukuoka')
# Only share the binary/XML cell readers. Access sheet rows directly by printed block.
for file, samples in [('kukohakozaki.xls', [(1, 4, 24, 4), (2, 30, 50, 3), (5, 4, 24, 5)]),
                      ('nanakuma.xlsx', [(1, 4, 21, 3), (6, 27, 44, 4)])]:
    tables = list((xlsx if file.endswith('xlsx') else xls)(root / file))
    for sheet, start, end, col in samples:
        table = tables[sheet-1][1]
        calls = []
        for n in range(start, end+1):
            r = table[n]
            if col not in r:
                continue
            name = r[1].split('(')[0]
            if not calls or calls[-1][0] != name:
                calls.append([name, None, None])
            value = float(r[col])*24
            h = int(value+1e-9)
            within = round((value-h)*3600)
            calls[-1][1 if r[2] == '着' else 2] = f'{h:02}:{within//60:02}:{within%60:02}'
        compare(f'{Path(file).stem}-{sheet}-{start-3}-{col}', calls)

pack = load('nagoya')
for file, entry, direction in [(0, 1, '下り'), (2, 1, '上り'), (4, 2, '上り'), (6, 0, '上り'), (7, 0, '下り'), (8, 0, '上り')]:
    with ZipFile(root / f'nagoya{file}.zip') as z:
        table = dict(xlsx(BytesIO(z.read(z.namelist()[entry]))))[direction]
    key = f'nagoya{file}-{entry}-{direction}-weekday'
    board = next(b for b in pack['boards'] if b['id'] == key)
    assert table[3][2] == '平日' and board['label'] == table[1][12]
    first = next(r for n, r in table.items() if n >= 4 and 5 in r)
    event = [f"{int(first[2]):02}:{int(first[5]):02}:00", first.get(4)]
    assert board['departures'][0] == event
    results[key] = [board['label'], event]
    print(key, results[key])

(root / 'audit.json').write_text(json.dumps(results, ensure_ascii=False, indent=2), 'utf8')
