"""Cell readers for the SHA-pinned municipal workbooks only."""
from struct import unpack_from as unpack
from xml.etree import ElementTree as ET
from zipfile import ZipFile


def column(name):
    n = 0
    for letter in name:
        if letter.isdigit():
            break
        n = n * 26 + ord(letter) - 64
    return n


def xlsx(src):
    with ZipFile(src) as z:
        def xml(name):
            return ET.fromstring(z.read('xl/' + name + '.xml'))

        def text(si):
            # Ignore East Asian phonetic annotations (rPh).
            return ''.join(e.text or '' for e in si.findall('{*}t') + si.findall('{*}r/{*}t'))

        strings = [text(t) for t in xml('sharedStrings')]
        for i, sheet in enumerate(xml('workbook').findall('.//{*}sheet'), 1):
            rows = {}
            for r in xml(f'worksheets/sheet{i}').findall('.//{*}row'):
                cells = {}
                for c in r.findall('{*}c'):
                    v = c.findtext('{*}v')
                    if v:
                        cells[column(c.get('r'))] = strings[int(v)] if c.get('t') == 's' else v
                if cells:
                    rows[int(r.get('r'))] = cells
            yield sheet.get('name'), rows


def xls(path):
    # This pinned BIFF8 workbook has a contiguous Workbook stream starting at sector 0.
    # Read only cells and sheet names. No Excel automation, macros or external links.
    data = path.read_bytes()
    offset, key = 512, None
    names, strings, tables = [], [], []
    while len(tables) < 6 or key != 0x0a:
        key, size = unpack("<HH", data, offset)
        record = data[offset + 4:offset + 4 + size]
        offset += 4 + size
        if key == 0x85:
            names.append(record[8:].decode("utf-16le"))
        elif key == 0xfc:
            pos = 8
            while pos < size:
                count, flags = unpack("<HB", record, pos)
                extra = unpack("<I", record, pos+3)[0] if flags & 4 else 0
                if extra:
                    pos += 4
                    flags -= 4
                if flags not in (0, 1):
                    raise ValueError("Unexpected rich string")
                end = pos + 3 + count * (flags + 1)
                strings.append(record[pos+3:end].decode("utf-16le" if flags else "latin1"))
                pos = end + extra
        elif key == 0x809 and unpack("<H", record, 2)[0] == 16:
            tables.append({})
        elif key in (0xfd, 0x203, 0x27e, 0xbd):
            row, col = unpack("<HH", record)
            if key == 0xfd:
                values = [strings[unpack("<I", record, 6)[0]]]
            elif key == 0x203:
                values = [unpack("<d", record, 6)[0]]
            else:
                values = []
                for i in range(6, size - 2, 6):
                    n = unpack("<i", record, i)[0]
                    value = n >> 2 if n & 2 else unpack("<d", b"\0"*4 + (n & 0xfffffffc).to_bytes(4, "little"))[0]
                    values.append(value / 100 if n & 1 else value)
            for j, value in enumerate(values):
                tables[-1].setdefault(row+1, {})[col+j+1] = value
    return zip(names, tables, strict=True)
