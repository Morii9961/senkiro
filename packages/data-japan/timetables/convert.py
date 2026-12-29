"""Offline conversion of the 2026-12-26 snapshot. No inferred station-to-station joins."""
import csv
from datetime import date
from hashlib import sha256
from io import BytesIO, StringIO
import json
from pathlib import Path
import sys
from zipfile import ZipFile

from sheets import xls, xlsx

HERE = Path(__file__).resolve().parent


def clock(value):
    if ':' in str(value):
        h, m = map(int, value.split(':'))
        sec = 0
    else:
        h, rem = divmod(round(float(value) * 86400), 3600)
        m, sec = divmod(rem, 60)
    # These municipal tables start in the morning and end after midnight.
    if h < 4:
        h += 24
    if not (4 <= h < 28 and 0 <= m < 60):
        raise ValueError(value)
    return f'{h:02}:{m:02}:{sec:02}'


def toei(files):
    with ZipFile(files[0]) as z:
        def table(name):
            return csv.DictReader(StringIO(z.read(name + '.txt').decode('utf-8-sig')))

        def iso(d):
            return date.fromisoformat(d).isoformat()

        calendars = {}
        for row in table('calendar'):
            key = 'toei-' + row['service_id']
            days = 'monday tuesday wednesday thursday friday saturday sunday'.split()
            calendars[key] = dict(calendarId=key, weekdays=[row[d] == '1' for d in days],
                                  startDate=iso(row['start_date']), endDate=iso(row['end_date']),
                                  addedDates=[], removedDates=[])
        for row in table('calendar_dates'):
            cal = calendars['toei-' + row['service_id']]
            cal[{'1': 'addedDates', '2': 'removedDates'}[row['exception_type']]].append(iso(row['date']))
        stations = {r['stop_id']: r['stop_name'] for r in table('stops')}
        routes = {r['route_id']: r['route_long_name'] for r in table('routes')}
        trips = {r['trip_id']: dict(id=r['trip_id'], line=routes[r['route_id']],
                                   calendarId='toei-' + r['service_id'], stops=[]) for r in table('trips')}
        for r in table('stop_times'):
            if r['pickup_type'] == r['drop_off_type'] == '1':
                continue
            if r['timepoint'] != '1':
                raise ValueError(r)
            trips[r['trip_id']]['stops'].append([
                stations[r['stop_id']], r['arrival_time'] if r['drop_off_type'] == '0' else None,
                r['departure_time'] if r['pickup_type'] == '0' else None])
        return list(calendars.values()), list(trips.values())


def municipal(op, trips):
    calendars = []
    for key in sorted({t['calendarId'] for t in trips}):
        calendars.append(dict(calendarId=key, dayType=key.split('-')[-1], weekdays=[False]*7,
                              startDate=None, endDate=None, addedDates=[], removedDates=[]))
    return calendars, trips


def kobe(files):
    trips = []
    for i, path in enumerate(files):
        rows = list(csv.reader(StringIO(path.read_text('cp932'))))
        day = 'weekday' if i % 4 < 2 else 'saturday_holiday'
        for col in range(1, len(rows[0])):
            # One published event per stop. Do not invent an arrival/departure pair.
            stops = [[r[0], None, None, clock(r[col])] for r in rows[2:] if r[col]]
            if not stops:
                continue
            line = '海岸線' if i >= 4 else '西神・山手線、北神線'
            trips.append(dict(id=f'{path.stem}-{col+1}', line=line, stops=stops, calendarId='kobe-'+day))
    return municipal('kobe', trips)


def fukuoka(files):
    trips = []
    for path in files:
        airport = path.suffix == '.xls'
        for i, (name, rows) in enumerate(xls(path) if airport else xlsx(path)):
            day = {'平日': 'weekday', '土曜': 'saturday', '休日': 'holiday'}[name[1:3]]
            for start, first in rows.items():
                if first.get(1) != '始発':
                    continue
                for col in first:
                    if col <= 2:
                        continue
                    stops = []
                    for n in range(start+3, start+(24 if airport else 21)):
                        row = rows[n]
                        if col not in row:
                            continue
                        station = row[1].removesuffix('(福岡県)')
                        if not stops or station != stops[-1][0]:
                            stops.append([station, None, None])
                        stops[-1][{'発': 2, '着': 1}[row[2]]] = clock(row[col])
                    line = '空港線・箱崎線' if airport else '七隈線'
                    trips.append(dict(id=f'{path.stem}-{i+1}-{start}-{col}', line=line, stops=stops,
                                      calendarId='fukuoka-'+day))
    return municipal('fukuoka', trips)


def nagoya(files):
    # Each sheet is independent. Preserve the direction and legend, never zip rows across stations.
    boards = []
    for path in files:
        with ZipFile(path) as z:
            for i, file in enumerate(z.namelist()):
                if not file.endswith('.xlsx'):
                    continue
                for sheet, rows in xlsx(BytesIO(z.read(file))):
                    label = rows[1][12]
                    for base, day in [(2, 'weekday'), (50, 'saturday_holiday')]:
                        departures = []
                        for n, row in rows.items():
                            if n < 4:
                                continue
                            if row.get(2) == '備考':
                                break
                            if base in row:
                                hour = int(row[base])
                            for col in range(base+3, base+48, 3):
                                if col in row:
                                    departures.append([clock(f'{hour}:{row[col]}'), row.get(col-1)])
                        if departures:
                            boards.append(dict(id=f'{path.stem}-{i}-{sheet}-{day}', line=rows[1][2],
                                               station=label.split('駅')[0].strip(), label=label,
                                               calendarId='nagoya-'+day, departures=departures,
                                               legend=row.get(3)))
    return municipal('nagoya', boards)


def convert(root, op, parser):
    source = json.loads((HERE/'sources.json').read_text('utf8'))[op]
    files = []
    for item in source['files']:
        path = root/item['name']
        if sha256(path.read_bytes()).hexdigest() != item['sha256']:
            raise ValueError(f'Changed input: {path}')
        files.append(path)
    calendars, rows = parser(files)
    if len({r['id'] for r in rows}) != len(rows):
        raise ValueError('duplicate ID')
    for row in rows:
        if 'stops' in row:
            times = [t for stop in row['stops'] for t in stop[1:] if t]
            if len(row['stops']) < 2:
                raise ValueError(row)
        else:
            times = [t for t, _ in row['departures']]
        if times != sorted(times):
            raise ValueError((row['id'], [(a,b) for a,b in zip(times,times[1:]) if a>b]))
    obj = dict(operator=op, calendars=calendars, trips=[] if op == 'nagoya' else rows,
               boards=rows if op == 'nagoya' else [])
    data = json.dumps(obj, ensure_ascii=False, separators=(',', ':')).encode()
    (root/f'{op}.timetable.json').write_bytes(data)
    print(op, len(rows), sum(len(r.get('stops', r.get('departures'))) for r in rows), sha256(data).hexdigest())


if __name__ == '__main__':
    for parser in [toei, kobe, fukuoka, nagoya]:
        if len(sys.argv) == 2 or parser.__name__ in sys.argv[2:]:
            convert(Path(sys.argv[1]), parser.__name__, parser)
