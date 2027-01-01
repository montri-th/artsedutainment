#!/usr/bin/env python3
"""CityMETER · Arts and Edutainment — the page's data, built from the research master and the family's shared files.

    python3 -I scripts/build-data.py --master <xlsx export of the research master> --master-sha256 <sha256 of the receipt> \
        --read-on YYYY-MM-DD --built-on YYYY-MM-DD --shoppingcenter <checkout of montri-th/shoppingcenter> \
        --transit <checkout of montri-th/transit> [--shoppingcenter-commit <sha>] [--transit-commit <sha>] [--frames data] [--out data]

The master (“CityMETER Arts and Edutainment Thailand — Research Master”, registry research.TH.arts_edutainment) stays
outside the repository. What is read from it, and how, is declared in scripts/dataset.json — explicit values, never
patterns — and this script stops when the master holds a value the config does not place.

EVERY PUBLISHABLE LISTING IS IN THE FILE, WITH ITS STATUS IN THE REGISTER (shown in full at the owner's request, 2026-12-24)
  listed   the row passes the master's own count rule (its count view: one independently visitable place that its own
           primary source lists, in the scope the master has accepted). These rows are the register's count.
  review   the row waits for a check, with the master's own reasons (a possible duplicate, a directory listing without
           a primary source, a part of another place, a project, a historical record …).
  A listing is a source observation: never a field-verified place, never a statement that a place is open today.

ROWS THE MASTER LINKS TO ANOTHER ROW (config `relations`) stay visible under that label and are not added into an area
total — adding them would count one place twice:
  duplicate  the master's merge review pairs two rows as a possible duplicate or an address conflict; of the published
             rows of one group of pairs one stands for the place and every other is a possible duplicate of it.
  part       the row's parent site is another published row.
  network    the row is the entry of a network whose sites are rows that pass the count rule.
  A row whose pair or parent is not published stands for its place itself and is added.

NOT PUBLISHED AT ALL (config `restricted`)
  A row that carries material of a source with rights conditions (research and education use only) is left out of the
  file entirely: not counted, not listed, not named. A row is such a row when the master marks it (its source type, a
  source or an observation of that kind, its hold reason) or when any link the master keeps for it — on the row, its
  sources, its observations or its venue links — stands on that source's web host. Only the number of rows left out is
  published.

WHAT A ROW CARRIES (minimal facts only): its id, its name as the source writes it, its group and category, the province
the source names, its status in the master and the reasons it waits for, one https link to its source, and the point
the master records for it. A link whose own address carries a contact detail (a telephone number, an e-mail address, a
LINE account page, a personal account handle) is not published: the row names the site instead (`siteOnly`). No description, picture, opening hours, telephone number, street address, e-mail address,
operator, contact person, institution profile or research note is read into the file.

PROVINCE  the master's own label, matched to the CityMETER production province by its exact Thai name. Never a guess.
POINT     (config `point`) in this order, and only inside the row's province (`point.borderToleranceM` at a border):
          `own`   — the reference point of the OpenStreetMap element the master matched to the listing: selected.
          `raw`   — a position the source directory publishes and the master keeps as evidence without having selected
                    or checked it: published as “position not verified”. A point the master marks as wrong is never read.
          `venue` — the reference point of the CityMETER retail venue the listing stands in, when the master confirmed
                    the link by id (demo family rule of 2026-11-29): a reference, never the listing's own position.
          No point is an entrance.
DISTRICT  (decided here) `point`: the district of the row's own province whose outline holds the point · `near`: the
          point lies outside every outline and a district of its province is within `district.nearM` · `province`: no
          point — in its province, in no district. The master itself has not checked districts; this is the page's
          reading of the point, verified or not.
RAIL      straight-line distance from the point to the nearest operating station of CityMETER · Transit, and to the
          nearest station under construction, up to `rail.maxM`; never a route, a travel time or a catchment.
"""
import argparse, hashlib, json, math, re, sys, unicodedata
from collections import Counter, OrderedDict, defaultdict
from datetime import date, datetime
from pathlib import Path
from urllib.parse import unquote, urlparse

import openpyxl

ROOT = Path(__file__).resolve().parent.parent
CONFIG = json.loads((Path(__file__).resolve().parent / 'dataset.json').read_text(encoding='utf-8'))

TH_BOX = (97.0, 5.3, 106.0, 20.8)
PRIVATE_HOSTS = re.compile(r'(^|\.)(docs|drive|sheets)\.google\.com$|(^|\.)googleusercontent\.com$')
# A word of the research team's own tooling that some of the master's vocabulary carries: it is left out of what is published.
TOOL_WORD = re.compile('_?' + 'yo' + 'lk' + '_?', re.I)
URL = re.compile(r'https?://[^\s|;,"<>]+')
PHONE = re.compile(r'(?<!\d)(?:\+66|0)\d{1,2}[\s\-.]?\d{3}[\s\-.]?\d{3,4}(?!\d)')
EMAIL = re.compile(r'[\w.+-]+@[\w-]+\.[\w.-]+')
POSTCODE_END = re.compile(r'(?<!\d)[1-9]\d{4}\s*$')
# A link is published only when its own text carries no contact detail. The text is read the way the address bar shows
# it: percent-decoded (up to three rounds), Thai digits as ASCII digits, zero-width characters removed. A link that
# carries one is withheld: the listing names the site (the link's host) without a link, and the build report lists the
# rows by reason (LINK_WITHHELD). The patterns are the demo family's (CityMETER · Market and Food Court).
THAI_DIGITS = str.maketrans('๐๑๒๓๔๕๖๗๘๙', '0123456789')
ZERO_WIDTH = re.compile('[\u200b\u200c\u200d\u2060\ufeff]')
_SEP, _EDGE = r'[-\s.\u2010-\u2015]', r'(?<![0-9A-Za-z])'
# Thai telephone numbers written with separators, and the +66 and tel: forms, anywhere in the text.
LINK_PHONE = re.compile('|'.join([
    rf'{_EDGE}\(?02\)?{_SEP}\d{{3}}{_SEP}\d{{4}}(?!\d)',
    rf'{_EDGE}\(?0[3-9]\d\)?{_SEP}\d{{3}}{_SEP}\d{{3,4}}(?!\d)',
    rf'{_EDGE}0{_SEP}\d{{4}}{_SEP}\d{{4}}(?!\d)',
    rf'{_EDGE}0[689]{_SEP}\d{{4}}{_SEP}\d{{4}}(?!\d)',
    rf'{_EDGE}(?:02{_SEP}\d{{7}}|0[3-9]\d{_SEP}\d{{6,7}})(?!\d)',
    rf'\+66{_SEP}?\d{{1,2}}(?:{_SEP}?\d{{3,4}}){{2}}(?!\d)',
    r'\+66\d{8,9}(?!\d)',
    r'(?<![A-Za-z])[Tt][Ee][Ll]:\+?[\d\-]{6,}',
]))
# …and written without separators where it is clearly a number: at the end of the path, of a query value or of the fragment.
LINK_PHONE_END = re.compile(rf'{_EDGE}(?:0[2-9]\d{{7,8}}|66[2-9]\d{{7,8}})(?=/?$|\.[A-Za-z]{{2,5}}$)')
LINK_LINE_HOST = re.compile(r'(^|\.)(line\.me|lin\.ee)$')   # a LINE account page: its address is the LINE id
LINK_HANDLE = re.compile(r'/@(?!-?\d+\.\d+,)[^/?#]+')       # a personal account handle (a map's “@lat,lon” is not one)
LINK_WITHHELD = ['telephone', 'email', 'line_id', 'account_handle']
STREET = re.compile(r'ถนน|ถ\.|ซอย|ซ\.|หมู่|ตำบล|ต\.|อำเภอ|อ\.|แขวง|จังหวัด|จ\.|\bRoad\b|Road,|\bRd\b|\bSoi\b|Soi[A-Z]|\bMoo\b|Moo\d|Subdistrict|District', re.I)
HOUSE = re.compile(r'(?:^|[\s(])(?:เลขที่\s*|No\.?\s*)?\d{1,4}(?:/\d{1,4})?(?:\s*[-–,]\s*\d{1,4}(?:/\d{1,4})?)*\s*(?=หมู่|ม\.\s?\d|ถนน|ถ\.|ซอย|ซ\.|Moo|Soi|Village)')
# A listing under a person's own name (a title, a given name and a family name, nothing else) is shown without the name.
PERSON = re.compile(r'^\s*(?:นาย|นางสาว|นาง|น\.ส\.|นพ\.|พญ\.|ทพ\.|ทพญ\.|ภก\.|ภญ\.|น\.สพ\.|สพ\.ญ\.)\s?[ก-๙]{2,20}\s+[ก-๙]{2,25}\s*$'
                    r'|^\s*(?:Mr|Mrs|Ms|Miss)\.?\s+[A-Z][a-z]+\s+[A-Z][a-z]+\s*$')
PLACE_MAX = 120
ADMIN = ['point', 'near', 'province']
POINT = ['', 'own', 'venue', 'raw', 'cited']


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def text(v):
    if v is None:
        return ''
    if isinstance(v, float) and v.is_integer():
        v = int(v)
    return str(v).strip()


def clean(v):
    """NFC, no zero-width marks, single spaces; the source's spelling otherwise kept."""
    s = unicodedata.normalize('NFC', text(v)).replace('​', '').replace('﻿', '').replace('\xa0', ' ')
    return re.sub(r'\s+', ' ', s).strip()


def day(v):
    if isinstance(v, (datetime, date)):
        return v.strftime('%Y-%m-%d')
    m = re.match(r'^(\d{4})-(\d{2})-(\d{2})', text(v))
    return f'{m[1]}-{m[2]}-{m[3]}' if m else ''


def num(v):
    try:
        x = float(v)
    except (TypeError, ValueError):
        return None
    return x if math.isfinite(x) else None


def values_of(v):
    """The values of a cell the master separates with `;`."""
    return [x.strip() for x in text(v).split(';') if x.strip()]


def hosts_in(v):
    out = set()
    for u in URL.findall(text(v)):
        try:
            out.add(urlparse(u).netloc.lower())
        except ValueError:
            pass
    return out


def public_word(v):
    """One of the master's own vocabulary words, without the name of an internal tool."""
    return TOOL_WORD.sub(lambda m: '_' if m[0].startswith('_') and m[0].endswith('_') else '', text(v))


def public_url(v):
    """A public link: https, and never a link into the research workspace."""
    s = text(v).split()[0] if text(v) else ''
    m = re.match(r'^https://([^/?#]+)(/[^?#]*)?', s)
    if not m or PRIVATE_HOSTS.search(m[1].lower()) or '@' in m[1]:
        return ''
    return s


def link_text(v):
    """A link's text as the address bar shows it: percent-decoded, Thai digits as ASCII digits, zero-width characters removed."""
    s = text(v)
    for _ in range(3):
        d = unquote(s)
        if d == s:
            break
        s = d
    return ZERO_WIDTH.sub('', s.translate(THAI_DIGITS))


def link_contact(url):
    """The contact detail a public link's own text carries ('' when it carries none). Such a link is not published."""
    m = re.match(r'^https://([^/?#]+)(.*)$', url, re.S)
    host, rest = m[1].lower(), link_text(m[2])
    if LINK_PHONE.search(rest) or any(LINK_PHONE_END.search(piece) for piece in re.split(r'[?#&]', rest)):
        return 'telephone'
    if EMAIL.search(rest):
        return 'email'
    if LINK_LINE_HOST.search(host):
        return 'line_id'
    if LINK_HANDLE.search(re.split(r'[?#]', rest)[0]):
        return 'account_handle'
    return ''


def shown_link(*candidates):
    """(link, site, why) of the first public link among the candidates: the link itself, or — when its own text carries
    a contact detail — the name of its site and the reason. ('', '', '') when there is no public link."""
    url = next((u for u in map(public_url, candidates) if u), '')
    if not url:
        return '', '', ''
    why = link_contact(url)
    if not why:
        return url, '', ''
    host = re.match(r'^https://([^/?#]+)', url)[1].lower().removeprefix('www.')
    return '', '' if LINK_PHONE.search(link_text(host)) else host, why


def no_phone(v):
    return re.sub(r'\s{2,}', ' ', PHONE.sub('', clean(v))).strip(' -·,/|')


def clean_name(v):
    """A name without a telephone number or a street address a source wrote into it ('' when it was only an address)."""
    s = no_phone(v)
    head, sep, tail = s.partition(' — ')
    if sep and STREET.search(tail) and re.search(r'\d', tail) and POSTCODE_END.search(tail):   # "Name — street address"
        s = head
    m = HOUSE.search(s)
    if m and m.start() > 0 and STREET.search(s[m.start():]):                                     # "Name 200 หมู่ 4 ต.… จ.… 50220"
        s = s[:m.start()]
    if POSTCODE_END.search(s) and (s.count(',') >= 2 or STREET.search(s)):                       # an address standing in for a name
        first = s.split(',')[0]
        s = '' if re.match(r'\s*\d', first) or first == s else first
    return s.strip(' —–-|,(')


def host_label(v):
    """The place a source says a row stands in (a campus, a centre, a building): its name without the address after it."""
    s = no_phone(v)
    if not s or URL.search(s) or EMAIL.search(s):
        return ''
    m = HOUSE.search(s)
    if m and m.start() > 0:
        s = s[:m.start()]
    m = re.search(r'\s(?:หมู่ที่|หมู่|ตำบล|ต\.|อำเภอ|อ\.|จังหวัด|จ\.|ถนน|ถ\.)\s?\S', s)      # the address a source wrote after the name
    if m and m.start() > 8:
        s = s[:m.start()]
    s = POSTCODE_END.sub('', s).strip(' —–-|,(')
    return s if 2 <= len(s) <= PLACE_MAX else ''


def table(wb, tab):
    rows = list(wb[tab].iter_rows(values_only=True))
    while rows and all(v in (None, '') for v in rows[-1]):
        rows.pop()
    head = [text(h) for h in rows[0]]
    return head, [dict(zip(head, r)) for r in rows[1:] if any(v not in (None, '') for v in r)]


def holds(row, rule):
    """One rule {column: [values]} — every column must hold one of its values."""
    return all(text(row.get(col)) in allowed for col, allowed in rule.items())


def haversine(lat1, lon1, lat2, lon2):
    r = 6371008.8
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(min(1.0, math.sqrt(h)))


def ring_contains(ring, x, y):
    inside = False
    j = len(ring) - 1
    for i in range(len(ring)):
        xi, yi = ring[i]
        xj, yj = ring[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            inside = not inside
        j = i
    return inside


def segment_m(lon, lat, a, b):
    """Metres from (lon, lat) to the segment a–b, in a local equirectangular frame (short distances only)."""
    kx, ky = 111320 * math.cos(math.radians(lat)), 110574
    ax, ay, bx, by = (a[0] - lon) * kx, (a[1] - lat) * ky, (b[0] - lon) * kx, (b[1] - lat) * ky
    dx, dy = bx - ax, by - ay
    t = 0.0 if dx == dy == 0 else max(0.0, min(1.0, -(ax * dx + ay * dy) / (dx * dx + dy * dy)))
    return math.hypot(ax + t * dx, ay + t * dy)


class Shapes:
    """Outlines by id (display geometry): which one holds a point, and how far a point is from one."""
    def __init__(self):
        self.items = OrderedDict()

    def add(self, key, geometry, group=''):
        polys = [geometry['coordinates']] if geometry['type'] == 'Polygon' else geometry['coordinates']
        polys = [[[(p[0], p[1]) for p in ring] for ring in poly] for poly in polys]
        xs = [p[0] for poly in polys for p in poly[0]]
        ys = [p[1] for poly in polys for p in poly[0]]
        self.items[key] = (polys, min(xs), min(ys), max(xs), max(ys), group)

    def holds(self, key, lon, lat):
        polys, w, s, e, n, _ = self.items[key]
        if lon < w or lon > e or lat < s or lat > n:
            return False
        return any(ring_contains(poly[0], lon, lat) and not any(ring_contains(h, lon, lat) for h in poly[1:]) for poly in polys)

    def find(self, lon, lat, group=None):
        for key, item in self.items.items():
            if group is not None and item[5] != group:
                continue
            if self.holds(key, lon, lat):
                return key
        return ''

    def metres(self, key, lon, lat, limit):
        """Metres from the point to the outline of `key` (0 inside), or None beyond `limit`."""
        if self.holds(key, lon, lat):
            return 0.0
        polys, w, s, e, n, _ = self.items[key]
        pad = limit / 90000
        if lon < w - pad or lon > e + pad or lat < s - pad or lat > n + pad:
            return None
        best = None
        for poly in polys:
            for ring in poly:
                for a, b in zip(ring, ring[1:]):
                    m = segment_m(lon, lat, a, b)
                    if best is None or m < best:
                        best = m
        return best if best is not None and best <= limit else None

    def nearest(self, lon, lat, group, limit):
        best, best_m = '', None
        for key, item in self.items.items():
            if item[5] != group:
                continue
            m = self.metres(key, lon, lat, limit)
            if m is not None and (best_m is None or m < best_m):
                best, best_m = key, m
        return best, best_m


class Grid:
    """Points bucketed in ~0.02° cells for nearest-within-radius queries."""
    def __init__(self, items, cell=0.02):
        self.cell, self.cells = cell, defaultdict(list)
        for it in items:
            self.cells[(int(it['lat'] // cell), int(it['lon'] // cell))].append(it)

    def nearest(self, lat, lon, max_m):
        reach = int(math.ceil((max_m / 111320) / self.cell)) + 1
        ci, cj = int(lat // self.cell), int(lon // self.cell)
        best, best_d = None, max_m + 1e-9
        for i in range(ci - reach, ci + reach + 1):
            for j in range(cj - reach, cj + reach + 1):
                for it in self.cells.get((i, j), ()):
                    d = haversine(lat, lon, it['lat'], it['lon'])
                    if d < best_d:
                        best, best_d = it, d
        return (best, best_d) if best else (None, None)


def git_head(path):
    head = Path(path) / '.git' / 'HEAD'
    try:
        ref = head.read_text().strip()
        if ref.startswith('ref: '):
            p = Path(path) / '.git' / ref[5:]
            if p.exists():
                return p.read_text().strip()
            packed = (Path(path) / '.git' / 'packed-refs').read_text()
            m = re.search(r'^([0-9a-f]{40}) ' + re.escape(ref[5:]) + '$', packed, re.M)
            return m[1] if m else ''
        return ref
    except OSError:
        return ''


def dump(path, obj, indent=None):
    with open(path, 'w', encoding='utf-8') as f:
        if indent:
            json.dump(obj, f, ensure_ascii=False, indent=indent)
        else:
            json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))
        f.write('\n')


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--master', required=True)
    ap.add_argument('--master-sha256', default='', help='stop unless the export has this SHA-256 (the receipt)')
    ap.add_argument('--read-on', required=True, help='the day the master was exported (YYYY-MM-DD)')
    ap.add_argument('--built-on', required=True, help='the day this file is built (YYYY-MM-DD, read from the clock)')
    ap.add_argument('--shoppingcenter', required=True, help='a checkout of montri-th/shoppingcenter (data/venues.json: the retail venue registry)')
    ap.add_argument('--shoppingcenter-commit', default='', help='the commit of that checkout, when it is an archive without .git')
    ap.add_argument('--transit', required=True, help='a checkout of montri-th/transit (data/transit.json: rail stations)')
    ap.add_argument('--transit-commit', default='', help='the commit of that checkout, when it is an archive without .git')
    ap.add_argument('--frames', default=str(ROOT / 'data'), help='the folder scripts/build-frames.py wrote (area-index.json, frames/, provinces.geojson)')
    ap.add_argument('--out', default=str(ROOT / 'data'))
    a = ap.parse_args()
    out, frames_dir = Path(a.out), Path(a.frames)
    for d in (a.read_on, a.built_on):
        if not re.fullmatch(r'\d{4}-\d{2}-\d{2}', d):
            sys.exit(f'Not a day: {d!r}')
    master_sha = sha256_file(a.master)
    if a.master_sha256 and a.master_sha256 != master_sha:
        sys.exit(f'The export is not the one of the receipt: {master_sha}')
    C, tabs, ids = CONFIG, CONFIG['tabs'], CONFIG['id']

    wb = openpyxl.load_workbook(a.master, read_only=True, data_only=True)
    _, stores = table(wb, tabs['stores'])
    _, counted_tab = table(wb, tabs['counted'])
    _, held_tab = table(wb, tabs['held'])
    _, sources = table(wb, tabs['sources'])
    _, observations = table(wb, tabs['observations'])
    _, venue_links = table(wb, tabs['venueLinks'])
    _, closed_tab = table(wb, tabs['closed'])
    _, merge_tab = table(wb, tabs['merge'])
    policy = {text(r.get('key')): text(r.get('value')) for r in table(wb, tabs['policy'])[1]}

    by_id = OrderedDict()
    for r in stores:
        oid = text(r.get(ids['store']))
        if not oid or oid in by_id:
            sys.exit(f'{tabs["stores"]}: a row without an id, or an id twice: {oid!r}')
        by_id[oid] = r
    order = {oid: i for i, oid in enumerate(by_id)}

    # ---- the master's own count rule: its count view and its decisions partition the rows ---------------------------
    counted = OrderedDict()
    for r in counted_tab:
        if not holds(r, C['counted']):
            sys.exit(f'{tabs["counted"]}: {text(r.get(ids["counted"]))} is not in a countable state the config names')
        counted[text(r[ids['counted']])] = r
    held = OrderedDict()
    for r in held_tab:
        if not holds(r, C['held']):
            sys.exit(f'{tabs["held"]}: {text(r.get(ids["held"]))} carries a disposition the config does not name')
        held[text(r[ids['held']])] = r
    if set(counted) & set(held) or set(counted) | set(held) != set(by_id):
        sys.exit('The count view and the decisions do not partition the rows of the master')
    closed_ids = {text(r[ids['closed']]) for r in closed_tab}
    if closed_ids - set(by_id):
        sys.exit(f'{tabs["closed"]}: ids the master does not hold: {sorted(closed_ids - set(by_id))}')

    # ---- rows that carry material of a source with rights conditions: left out entirely ----------------------------
    rs = C['restricted']
    restricted_hosts = tuple(rs['hosts'])
    on_host = lambda h: any(h == x or h.endswith('.' + x) for x in restricted_hosts)
    source_by_id = {text(s.get('source_id')): s for s in sources}
    why = defaultdict(set)
    for oid, r in by_id.items():
        if set(values_of(r.get('source_type'))) & set(rs['sourceTypes']):
            why[oid].add('source_type')
        for col, v in r.items():
            if any(on_host(h) for h in hosts_in(v)) or (col == 'official_website' and any(on_host(h) for h in hosts_in('https://' + text(v).split('://')[-1]))):
                why[oid].add('link_on_host')
        for sid in values_of(r.get('source_ids')):
            s = source_by_id.get(sid)
            if s is None:
                sys.exit(f'{oid}: source {sid} is not in {tabs["sources"]}')
            if text(s.get('source_kind')) in rs['sourceKinds']:
                why[oid].add('source_kind')
            if any(on_host(h) for col in ('source_url', 'final_url') for h in hosts_in(s.get(col))):
                why[oid].add('link_on_host')
    for o in observations:
        oid = text(o.get('outlet_id'))
        if text(o.get('source_kind')) in rs['sourceKinds']:
            why[oid].add('observation_kind')
        if any(on_host(h) for v in o.values() for h in hosts_in(v)):
            why[oid].add('link_on_host')
    for link in venue_links:
        if any(on_host(h) for v in link.values() for h in hosts_in(v)):
            why[text(link.get('outlet_id'))].add('link_on_host')
    for oid, r in held.items():
        if set(values_of(r.get(C['reasonColumn']))) & set(rs['reasonCodes']):
            why[oid].add('hold_reason')
    restricted = set(why) & set(by_id)
    if restricted & set(counted):
        sys.exit(f'A countable row carries restricted material: {sorted(restricted & set(counted))[:5]}')
    marked = {oid for oid, w in why.items() if w - {'link_on_host'}}
    by_link_only = sorted(restricted - marked)
    published = [oid for oid in by_id if oid not in restricted]
    pub = set(published)

    # ---- rows the master links to another row by id (config `relations`): visible under that label, out of area totals --
    REL = ['', 'duplicate', 'part', 'network', 'same']
    # rel: what a row is to another row (such a row is not added) · parent_of: the row a possible duplicate or a part
    # is listed under · site_of_network: a site that passes the count rule → the entry of its network (listed under it,
    # and added itself)
    rel, parent_of, children, site_of_network = {}, {}, defaultdict(list), {}
    D = C['relations']['duplicate']
    pairs = {'held': [], 'same': []}
    for m in merge_tab:
        status = text(m.get(D['column']))
        if status not in D['status'] + D['same'] + D['apart']:
            sys.exit(f'{tabs["merge"]}: a pair in a state the config does not name: {status!r}')
        left, right = text(m.get(D['left'])), text(m.get(D['right']))
        if left not in by_id or right not in by_id or left == right:
            sys.exit(f'{tabs["merge"]}: a pair names a row the master does not hold: {left} · {right}')
        if status in D['same']:
            pairs['same'].append((left, right))
        elif status in D['status']:
            pairs['held'].append((left, right))
    dup_report = Counter()
    # a pair the master has settled: the left row is the same place as the right one, which stands for it
    for left, right in pairs['same']:
        if left in counted:
            sys.exit(f'{tabs["merge"]}: a countable row is settled as another row: {left}')
        if left in pub and right in pub:
            rel[left], parent_of[left] = 'same', right
        dup_report[f'settled: {(left in pub) + (right in pub)} published'] += 1
    # the pairs that are still held: the rows are grouped by id; a row that passes the count rule stands for the place,
    # else the row the pairs are matched against
    link_up = {}
    def find(x):
        link_up.setdefault(x, x)
        while link_up[x] != x:
            link_up[x] = link_up[link_up[x]]
            x = link_up[x]
        return x
    rights_of, beside = defaultdict(set), defaultdict(list)
    for left, right in pairs['held']:
        a_, b_ = find(left), find(right)
        if a_ != b_:
            link_up[a_] = b_
        beside[left].append(right)
        beside[right].append(left)
    for _, right in pairs['held']:
        rights_of[find(right)].add(right)
    groups_of = defaultdict(list)
    for oid in link_up:
        groups_of[find(oid)].append(oid)
    for root, members in groups_of.items():
        shown = sorted((m for m in members if m in pub and m not in rel), key=order.get)
        dup_report[f'{sum(1 for m in members if m in pub)} published · {sum(1 for m in members if m not in pub)} withheld'] += 1
        if len(shown) < 2:
            continue
        standing = [m for m in shown if m in counted]
        anchors = sorted((m for m in rights_of[root] if m in shown), key=order.get)
        anchor = (standing or anchors or shown)[0]
        for m in shown:
            if m == anchor or m in counted:
                continue
            under = next((x for x in sorted(beside[m], key=order.get) if x in counted), anchor)
            rel[m], parent_of[m] = 'duplicate', under
    for m, under in parent_of.items():
        children[under].append(m)
    Pn = C['relations']['parent']
    site_row = {text(r.get(Pn['site'])): oid for oid, r in by_id.items() if text(r.get(Pn['site']))}
    part_report = Counter()
    # A published row never names a withheld row: the rows whose parent site is withheld, and the names only a
    # withheld row carries (a name a published row carries itself, from its own source, is that row's own).
    parent_withheld = set()
    fold = lambda v: re.sub(r'\s+', ' ', clean_name(v)).strip().casefold()
    own_names = {fold(by_id[oid].get('store_name')) for oid in pub}
    withheld_names = {fold(by_id[oid].get('store_name')) for oid in restricted} - own_names - {''}
    for oid in published:
        target = site_row.get(text(by_id[oid].get(Pn['column'])))
        if not target or target == oid:
            continue
        if target not in pub:
            part_report['parent not published'] += 1
            parent_withheld.add(oid)
            continue
        if oid in counted and target in counted:
            sys.exit(f'{oid}: a countable row is a part of another countable row ({target})')
        if oid in counted:
            # The part passes the count rule and its parent does not: the parent is the entry of a network whose sites
            # are listed themselves, and it is the parent that is left out of the totals.
            if rel.get(target) not in (None, 'network'):
                part_report[f'parent is itself a {rel[target]}'] += 1
                continue
            rel[target] = 'network'
            children[target].append(oid)
            site_of_network[oid] = target
            part_report['network entry of a counted row'] += 1
        else:
            if oid in rel:
                part_report[f'also a {rel[oid]} (kept as that)'] += 1
                continue
            rel[oid], parent_of[oid] = 'part', target
            children[target].append(oid)
            part_report['part of a published row'] += 1
    # A row is listed under a row that is itself added into the totals, or under none.
    for oid, target in list(parent_of.items()):
        seen = {oid}
        while target in parent_of and target not in seen:
            seen.add(target)
            target = parent_of[target]
        parent_of[oid] = target
    not_added = {oid for oid in rel}
    if not_added & set(counted):
        sys.exit(f'A countable row would be left out of the totals: {sorted(not_added & set(counted))[:3]}')

    # ---- vocabularies --------------------------------------------------------------------------------------------
    group_of, group_ids = {}, [g['id'] for g in C['groups']]
    for gi, g in enumerate(C['groups']):
        for seg in g['segments']:
            if seg in group_of:
                sys.exit(f'config groups: {seg} is in two groups')
            group_of[seg] = gi
    type_ids = [t['id'] for t in C['types']]
    if set(type_ids) != set(group_of):
        sys.exit('config: the types and the groups name different categories')
    reason_ids = [x['id'] for x in C['reviewReasons']]
    reason_of = {}
    for i, x in enumerate(C['reviewReasons']):
        for code in list(x['codes']) + [C['rolePrefix'] + role for role in x['roles']]:
            if code in reason_of:
                sys.exit(f'config reviewReasons: {code} is named twice')
            reason_of[code] = i
    closed_bit = reason_ids.index('closed')
    province_bit = reason_ids.index('province')

    # ---- frames: provinces and districts of CityMETER production, as the demo family publishes them ----------------
    index = json.load(open(frames_dir / 'area-index.json', encoding='utf-8'))
    prov_by_th = {p['name']: p for p in index['provinces']}
    prov_geo = json.load(open(frames_dir / 'provinces.geojson', encoding='utf-8'))
    prov_shapes = Shapes()
    for f in prov_geo['features']:
        prov_shapes.add(f['properties']['id'], f['geometry'])
    district_shapes = Shapes()
    district_ids = set(index['areas']['id'])
    for p in index['provinces']:
        frame = json.load(open(frames_dir / 'frames' / f'{p["id"]}.json', encoding='utf-8'))
        for f in frame['areas']['features']:
            district_shapes.add(str(f['id']), f['geometry'], p['id'])

    # ---- the retail venue registry (CityMETER · Shopping Center) and the rail stations (CityMETER · Transit) --------
    sc = Path(a.shoppingcenter)
    venues_json = json.load(open(sc / 'data/venues.json', encoding='utf-8'))
    venue_rows = {r['id']: r for r in venues_json['rows']}
    tr = Path(a.transit)
    transit = json.load(open(tr / 'data/transit.json', encoding='utf-8'))
    sc_commit, tr_commit = a.shoppingcenter_commit or git_head(sc), a.transit_commit or git_head(tr)
    for name, commit in (('shoppingcenter', sc_commit), ('transit', tr_commit)):
        if not re.fullmatch(r'[0-9a-f]{40}', commit):
            sys.exit(f'No commit to name for the {name} checkout')
    lines = {l['id']: l for l in transit['lines']}
    stations = []
    for s in transit['stations']:
        if not (isinstance(s.get('lat'), (int, float)) and isinstance(s.get('lng'), (int, float))):
            continue
        if s.get('status') not in ('operating', 'construction'):
            continue
        stations.append({'id': s['id'], 'name': s['name'], 'nameEn': s.get('nameEn') or '', 'lat': s['lat'], 'lon': s['lng'], 'status': s['status'],
                         'lines': [lines[l]['short'] or lines[l]['name'] for l in s.get('lineIds', []) if l in lines], 'lineIds': s.get('lineIds', [])})
    stations.sort(key=lambda s: s['id'])
    for i, s in enumerate(stations):
        s['i'] = i
    grid_op = Grid([s for s in stations if s['status'] == 'operating'])
    grid_cx = Grid([s for s in stations if s['status'] == 'construction'])

    # ---- rows ----------------------------------------------------------------------------------------------------
    P = C['point']
    tolerance = float(P['borderToleranceM'])
    near_m, rail_max = float(C['district']['nearM']), float(C['rail']['maxM'])
    cols = OrderedDict((k, []) for k in ('key', 'kind', 'name', 'group', 'type', 'ctype', 'province', 'district', 'admin', 'lat', 'lon', 'point',
                                         'venue', 'place', 'src', 'ref', 'rail', 'railM', 'rail2', 'rail2M', 'add', 'rel', 'parent', 'checked'))
    lists = {k: ([], {}) for k in ('province', 'district', 'text', 'link', 'ref', 'venue')}
    # The day the master last checked a row's evidence: it checks in rounds, and a later round writes its day in
    # `status_checked_on` (every row keeps its own day; the page shows it).
    day_of = {k: max(day(r.get('checked_on')), day(r.get('status_checked_on'))) for k, r in by_id.items()}
    checked_days = sorted({day_of[k] for k in by_id if k not in restricted} - {''})

    def intern(kind, value):
        lst, idx = lists[kind]
        if value not in idx:
            idx[value] = len(lst)
            lst.append(value)
        return idx[value]

    def in_box(lat, lon):
        return lat is not None and lon is not None and TH_BOX[0] <= lon <= TH_BOX[2] and TH_BOX[1] <= lat <= TH_BOX[3]

    report = defaultdict(Counter)
    unknown_labels, no_link, names_withheld, hosts_withheld = Counter(), [], 0, []
    # rows whose source link or point link is not published, by the contact detail its address carries; the site they name
    links_withheld = {of: {why: [] for why in LINK_WITHHELD} for of in ('source', 'point')}
    site_only = {}
    point_out, point_dropped, point_rejected, near_rows = [], [], [], []
    venues_used = OrderedDict()
    main_reason = Counter()
    row_at = {oid: i for i, oid in enumerate(published)}
    for oid in published:
        r = by_id[oid]
        is_counted = oid in counted
        kind = 0 if is_counted else 1
        kind_id = 'listed' if is_counted else 'review'
        # identity
        name = clean_name(r.get('store_name'))
        if PERSON.match(name):
            name, names_withheld = '', names_withheld + 1
        if not name or PHONE.search(name) or EMAIL.search(name) or URL.search(name):
            sys.exit(f'{oid}: no publishable name')
        seg = text(r.get('segment'))
        if seg not in group_of:
            sys.exit(f'{oid}: category {seg!r} has no group in the config')
        # province: the master's own label, by its exact Thai name
        label = clean(r.get('province'))
        prov = prov_by_th.get(label)
        if label and not prov:
            unknown_labels[label] += 1
        if is_counted and not prov:
            sys.exit(f'{oid}: a countable row without a province the frames know: {label!r}')
        if is_counted and clean(counted[oid].get('province_label')) != label:
            sys.exit(f'{oid}: the count view and the row name different provinces')
        # why the master holds the row (a row that waits for a check)
        bits = 0
        if not is_counted:
            codes = values_of(held[oid].get(C['reasonColumn']))
            for code in codes:
                if code not in reason_of:
                    sys.exit(f'{oid}: hold reason {code!r} has no place in the config')
                bits |= 1 << reason_of[code]
                report['reasonCodes'][public_word(code)] += 1
            if oid in closed_ids:
                bits |= 1 << closed_bit
            if not prov:
                bits |= 1 << province_bit
            if not bits:
                sys.exit(f'{oid}: held without a reason')
            for i, rid in enumerate(reason_ids):
                if bits >> i & 1:
                    report['reasons'][rid] += 1
            main_reason[reason_ids[next(i for i in range(len(reason_ids)) if bits >> i & 1)]] += 1
        elif oid in closed_ids:
            sys.exit(f'{oid}: countable and listed as closed')
        # the point: the one the master selected, else the one it records without having selected it, else the
        # reference point of the retail venue the row stands in — always inside the row's province
        lat = lon = None
        placed, venue_id, ref, ref_site, ref_why = '', '', '', '', ''
        gs, role = text(r.get('geometry_status')), text(r.get('geometry_role'))
        if any(holds(r, rule) for rule in P['own'] + P['cited']['rules']):
            lat, lon = num(r.get('latitude')), num(r.get('longitude'))
            if not in_box(lat, lon):
                sys.exit(f'{oid}: a selected point without usable coordinates')
            placed, (ref, ref_site, ref_why) = 'own' if any(holds(r, rule) for rule in P['own']) else 'cited', shown_link(r.get('point_source_ref'))
        elif any(holds(r, rule) for rule in P['raw']['rules']):
            lat, lon = num(r.get(P['raw']['lat'])), num(r.get(P['raw']['lon']))
            if not in_box(lat, lon):
                point_rejected.append({'id': oid, 'why': 'recorded coordinates outside the country'})
                lat = lon = None
            elif P['raw']['draw']:
                placed, (ref, ref_site, ref_why) = 'raw', shown_link(r.get(P['raw']['ref']))
            else:
                lat = lon = None
        elif any(holds(r, rule) for rule in P['rejected']['rules']):
            point_rejected.append({'id': oid, 'why': f'the master marks the point: {public_word(gs)}'})
        elif not any(holds(r, rule) for rule in P['none']['rules']):
            sys.exit(f'{oid}: point status {gs!r} / {role!r} is not named in the config')
        if placed and not prov:
            point_dropped.append({'id': oid, 'why': 'a point and no province to check it against'})
            lat = lon = None
            placed, ref, ref_site, ref_why = '', '', '', ''
        V = P['venue']
        vid, vstatus, vmethod = text(r.get(V['id'])), text(r.get(V['status'])), text(r.get(V['method']))
        if not placed and vid and prov and (V['for'] == 'all' or is_counted):
            if ';' not in vid and vstatus in V['ok'] and vmethod in V['methodOk']:
                v = venue_rows.get(vid)
                if v and v.get('located') and isinstance(v.get('lat'), (int, float)) and isinstance(v.get('lon'), (int, float)) and v.get('provinceCode') == prov['id']:
                    lat, lon, placed, venue_id = float(v['lat']), float(v['lon']), 'venue', vid
                else:
                    point_dropped.append({'id': oid, 'venue': vid, 'why': 'the venue has no point in the row’s province'})
            else:
                report[f'venueLinkNotUsed:{kind_id}'][public_word(vstatus)] += 1
        if placed:
            m = prov_shapes.metres(prov['id'], lon, lat, tolerance)
            if m is None:
                point_out.append({'id': oid, 'kind': placed, 'province': prov['id'], 'pointIn': prov_shapes.find(lon, lat) or 'outside every province'})
                lat = lon = None
                placed, venue_id, ref, ref_site, ref_why = '', '', '', '', ''
        if ref and any(on_host(h) for h in hosts_in(ref)):
            sys.exit(f'{oid}: a point reference on a restricted host')
        # district: from the point, inside the row's own province
        admin, district = 'province', ''
        if placed:
            district = district_shapes.find(lon, lat, prov['id'])
            if district:
                admin = 'point'
            else:
                district, m = district_shapes.nearest(lon, lat, prov['id'], near_m)
                if district:
                    admin = 'near'
                    near_rows.append({'id': oid, 'district': district, 'm': round(m)})
            if district and district not in district_ids:
                sys.exit(f'{oid}: district {district} is not in the area index')
        # where the source says the row stands (a campus, a centre): shown as written, without an address
        place = '' if venue_id else host_label(r.get('venue'))
        if place and (oid in parent_withheld or fold(place) in withheld_names):
            place = ''
            hosts_withheld.append(oid)
        if venue_id:
            v = venue_rows[venue_id]
            venues_used[venue_id] = {'id': venue_id, 'name': v['name'], 'nameEn': v.get('nameEn') or ''}
        # one https link to the source — or, when the link's own text carries a contact detail, the name of its site
        link, site, link_why = shown_link(r.get('source_url'), r.get('status_source_url'))
        if (link and any(on_host(h) for h in hosts_in(link))) or on_host(site) or on_host(ref_site):
            sys.exit(f'{oid}: a published link on a restricted host')
        if link_why:
            links_withheld['source'][link_why].append(oid)
            site_only.setdefault(oid, {})['source'] = site
        elif not link:
            no_link.append(oid)
        if ref_why:
            links_withheld['point'][ref_why].append(oid)
            site_only.setdefault(oid, {})['point'] = ref_site
        # rail
        rail = rail2 = -1
        rail_m = rail2_m = -1
        if placed:
            st, d = grid_op.nearest(lat, lon, rail_max)
            if st:
                rail, rail_m = st['i'], round(d)
            st, d = grid_cx.nearest(lat, lon, rail_max)
            if st:
                rail2, rail2_m = st['i'], round(d)
        relation = rel.get(oid, '')
        cols['key'].append(oid)
        cols['kind'].append(kind)
        cols['name'].append(name)
        cols['group'].append(group_of[seg])
        cols['type'].append(type_ids.index(seg))
        cols['ctype'].append(bits)
        cols['province'].append(intern('province', prov['id']) if prov else -1)
        cols['district'].append(intern('district', district) if district else -1)
        cols['admin'].append(ADMIN.index(admin))
        cols['lat'].append(round(lat, 6) if placed else None)
        cols['lon'].append(round(lon, 6) if placed else None)
        cols['point'].append(POINT.index(placed))
        cols['venue'].append(intern('venue', venue_id) if venue_id else -1)
        cols['place'].append(intern('text', place) if place else -1)
        cols['src'].append(intern('link', link) if link else -1)
        cols['ref'].append(intern('ref', ref) if ref else -1)
        cols['rail'].append(rail)
        cols['railM'].append(rail_m)
        cols['rail2'].append(rail2)
        cols['rail2M'].append(rail2_m)
        cols['add'].append(0 if relation else 1)
        cols['rel'].append(REL.index(relation))
        under = parent_of.get(oid) or site_of_network.get(oid)
        cols['parent'].append(row_at[under] if under else -1)
        cols['checked'].append(checked_days.index(day_of[oid]) if day_of[oid] else -1)
        report['kind'][kind_id] += 1
        report[f'placed:{kind_id}'][placed or 'none'] += 1
        report[f'admin:{kind_id}'][admin] += 1
        report[f'group:{kind_id}'][group_ids[group_of[seg]]] += 1
        report[f'type:{kind_id}'][seg] += 1
        report[f'pointStatus:{kind_id}'][public_word(gs) or '(empty)'] += 1
        report['relation'][relation or 'none'] += 1
        if prov:
            report[f'province:{kind_id}'][prov['id']] += 1
            if not relation:
                report['province:total'][prov['id']] += 1
        if placed and rail >= 0:
            report[f'rail:{placed}'][kind_id] += 1

    n = len(cols['key'])
    listed_n, review_n = report['kind']['listed'], report['kind']['review']
    if listed_n != len(counted) or n != len(by_id) - len(restricted):
        sys.exit('The file does not hold every publishable row of the master')
    for i in range(n):
        p_ = cols['parent'][i]
        if p_ < 0:
            continue
        # A possible duplicate or a part stands under a row a total adds; a site that is added stands under its network's entry.
        ok = (cols['add'][i] == 0 and cols['add'][p_] == 1) or (cols['add'][i] == 1 and REL[cols['rel'][p_]] == 'network')
        if not ok:
            sys.exit(f'{cols["key"][i]}: listed under a row it cannot stand under')

    # rows sharing one point, and the same name at the same point (reported; nothing is merged)
    point_groups, twin_groups = defaultdict(list), defaultdict(list)
    for i in range(n):
        if cols['lat'][i] is None:
            continue
        point_groups[(cols['lat'][i], cols['lon'][i])].append(i)
        twin_groups[(re.sub(r'\s+', '', cols['name'][i]).casefold(), cols['lat'][i], cols['lon'][i])].append(i)
    stacks = {str(i): len(g) for g in point_groups.values() if len(g) > 1 for i in g}
    twins = {str(i): len(g) for g in twin_groups.values() if len(g) > 1 for i in g}
    # the same name in the same province among the rows that pass the count rule: none is expected; reported when it happens
    name_groups = defaultdict(list)
    for i in range(n):
        if cols['kind'][i] == 0:
            name_groups[(re.sub(r'[\s\-–—·.,/"\'’“”()]+', '', cols['name'][i]).casefold(), cols['province'][i])].append(cols['key'][i])
    same_name = [g for g in name_groups.values() if len(g) > 1]

    checked_rows = Counter(cols['checked'])
    if checked_rows.get(-1):
        sys.exit(f'{checked_rows[-1]} published rows carry no day of the check')
    point_read = sorted({text(by_id[k].get('point_read_on')) for k, p in zip(cols['key'], cols['point']) if p == 1} - {''})
    point_license = sorted({clean(by_id[k].get('point_license')) for k, p in zip(cols['key'], cols['point']) if p == 1} - {''})
    S = C['statuses']
    kinds = [{'id': 'listed', 'th': S['listed']['th'], 'en': S['listed']['en'], 'unit': 'รายการ', 'rows': listed_n},
             {'id': 'review', 'th': S['review']['th'], 'en': S['review']['en'], 'unit': 'รายการ', 'rows': review_n}]
    placed_by = lambda kind_id: dict(report[f'placed:{kind_id}'])
    placed_all = Counter()
    for k in ('listed', 'review'):
        placed_all.update(report[f'placed:{k}'])
    rel_counts = {k: report['relation'].get(k, 0) for k in REL if k}
    added = n - sum(rel_counts.values())
    no_province = sum(1 for p in cols['province'] if p < 0)
    added_in_province = sum(1 for a_, p in zip(cols['add'], cols['province']) if a_ and p >= 0)
    districts_total = len({d for d, a_ in zip(cols['district'], cols['add']) if a_ and d >= 0})
    raw_hosts = Counter(urlparse(lists['ref'][0][x]).netloc.lower().removeprefix('www.') if x >= 0 else site_only.get(oid, {}).get('point', '')
                        for oid, x, p in zip(cols['key'], cols['ref'], cols['point']) if p == POINT.index('raw'))
    meta = {
        'dataset': C['datasetName'], 'datasetTh': C['nameTh'], 'registryId': C['registryId'], 'registryRole': f'{C["group"]} · TH',
        'productId': C['productId'], 'datasetKey': C['datasetKey'],
        'master': {'title': C['masterTitle'], 'tab': tabs['stores'], 'exportSha256': master_sha, 'exportedOn': a.read_on, 'rows': len(by_id)},  # no link: the sheet is internal
        'asOf': C['asOf'], 'checkedOn': checked_days[-1], 'checkedFrom': checked_days[0],
        'checkedDays': [{'day': d, 'rows': checked_rows[i]} for i, d in enumerate(checked_days)],
        'readOn': a.read_on, 'builtOn': a.built_on,
        'rows': n, 'listed': listed_n, 'review': review_n,
        'showAll': C['showAll'],
        'totals': {'rows': n, 'passCountRule': listed_n, 'waiting': review_n, 'added': added, 'addedInProvince': added_in_province,
                   'notAdded': rel_counts, 'withoutProvince': no_province,
                   'rule': 'an area total adds every listing with a province once; a possible duplicate of another published row, a part of another published row and the entry of a network whose sites are listed themselves stay visible and are not added'},
        'withheld': {'rows': len(restricted), 'markedByMaster': len(marked & set(by_id)), 'byLinkOnly': len(by_link_only),
                     'rule': 'rows that carry material of a source with rights conditions (research and education use only) are not published in any form'},
        'kinds': kinds,
        'grain': C['grain'], 'countRule': C['countRuleEn'], 'countRuleTh': C['countRuleTh'],
        'countUnit': policy.get('count_unit', ''), 'metricId': public_word(policy.get('metric_id', '')),
        'counts': {'placed': dict(placed_all), 'placedListed': placed_by('listed'), 'placedReview': placed_by('review'),
                   'provinces': len(report['province:total']), 'districts': districts_total,
                   'provincesListed': len(report['province:listed']), 'districtsListed': len({d for d, k in zip(cols['district'], cols['kind']) if k == 0 and d >= 0}),
                   'groups': dict(report['group:listed']), 'reviewGroups': dict(report['group:review']), 'reasons': dict(report['reasons']), 'mainReason': dict(main_reason),
                   'reviewProvinces': len(report['province:review']), 'reviewWithoutProvince': sum(1 for k, p in zip(cols['kind'], cols['province']) if k == 1 and p < 0)},
        'point': {'own': 'the reference point of the OpenStreetMap element the research master matched to the listing (a point inside its outline, or its node): selected by the master, not an entrance',
                  'cited': 'a point the responsible agency or the place itself publishes, or the source directory’s point where it stands inside the grounds OpenStreetMap maps for the host the listing is named after: checked by the master, not an entrance',
                  'raw': 'a position the source directory publishes for the listing; the master keeps it as evidence and has not selected or checked it: position not verified',
                  'venue': 'the reference point of the CityMETER retail venue the listing stands in, when the master confirmed the link by id (demo family rule of 2026-11-29): not the listing’s own position or entrance',
                  'statuses': P['own'], 'citedStatuses': P['cited']['rules'], 'rawStatuses': P['raw']['rules'], 'rejectedStatuses': P['rejected']['rules'], 'venueLinkStatuses': P['venue']['ok'],
                  'rawSources': dict(raw_hosts), 'readOn': point_read[-1] if point_read else '',
                  'license': point_license[0] if len(point_license) == 1 else '© OpenStreetMap contributors, ODbL 1.0',
                  'borderToleranceM': tolerance, 'notInProvince': point_out, 'notUsed': point_dropped, 'rejected': point_rejected},
        'adminMethods': {'point': 'the district of the row’s own province whose outline holds its point',
                         'near': f'the point lies outside every outline and a district of its province is within {round(near_m)} m: that district',
                         'province': 'no point: counted in its province, in no district'},
        'near': near_rows,
        'districts': 'CityMETER production base info (data/area-index.json) and district outlines (data/frames/{CODE}.json), as the demo family publishes them',
        'context': {
            'rail': {'source': 'CityMETER · Transit (montri-th/transit)', 'commit': tr_commit, 'file': 'data/transit.json', 'sha256': sha256_file(tr / 'data/transit.json'),
                     'release': (transit.get('meta') or {}).get('release', ''), 'asOf': (transit.get('meta') or {}).get('asOf', ''),
                     'rule': f'operating = on the operator roster of CityMETER · Transit; construction = a project station, not a service; straight-line distance from the listing’s point to the station reference point, up to {round(rail_max)} m'},
            'venues': {'source': 'CityMETER retail venue registry, as CityMETER · Shopping Center publishes it (montri-th/shoppingcenter data/venues.json)',
                       'commit': sc_commit, 'sha256': sha256_file(sc / 'data/venues.json'), 'asOf': (venues_json.get('meta') or {}).get('asOf', '')},
        },
        'checks': {'sameNameSameProvinceCounted': same_name, 'rowsOnSharedPoints': len(stacks), 'sameNameSamePoint': len(twins),
                   'withoutLink': len(no_link), 'namesWithheld': names_withheld, 'hostTextsWithheld': len(hosts_withheld),
                   'linksWithheld': {of: {why: len(ids_) for why, ids_ in by.items()} for of, by in links_withheld.items()},
                   'unknownProvinceLabels': dict(unknown_labels)},
        'excludedFields': ['telephone numbers', 'e-mail addresses', 'links whose own address carries a contact detail', 'street addresses', 'operators and organisations', 'opening hours and access notes', 'descriptions and research notes',
                           'brand and institution profiles', 'every tab other than those scripts/dataset.json names'],
        'limitations': C['limitations'],
    }
    data = {
        'meta': meta,
        'kinds': [{k: x[k] for k in ('id', 'th', 'en', 'unit')} for x in kinds],
        'groups': [{'id': g['id'], 'th': g['th'], 'short': g['short'], 'en': g['en'], 'shortEn': g['shortEn']} for g in C['groups']],
        'types': [{'id': t['id'], 'th': t['th'], 'en': t['en'], 'group': group_ids[group_of[t['id']]]} for t in C['types']],
        'reasons': [{'id': x['id'], 'th': x['th'], 'en': x['en']} for x in C['reviewReasons']],
        'siteOnly': site_only,
        'texts': lists['text'][0],
        'links': lists['link'][0],
        'refs': lists['ref'][0],
        'venues': [venues_used[v] for v in lists['venue'][0]],
        'stations': [{k: v for k, v in s.items() if k != 'i'} for s in stations],
        'provinces': lists['province'][0],
        'districts': lists['district'][0],
        'vocab': {'admin': ADMIN, 'point': POINT, 'rel': REL},
        'twins': twins,
        'stacks': stacks,
        'cols': cols,
    }
    out.mkdir(parents=True, exist_ok=True)
    target = out / 'arts-edutainment.json'
    dump(target, data)
    rep = {
        'builtOn': a.built_on, 'readOn': a.read_on, 'masterExportSha256': master_sha, 'masterRows': len(by_id),
        'rows': n, 'listed': listed_n, 'review': review_n,
        'totals': meta['totals'],
        'withheld': {'rows': len(restricted), 'markedByMaster': len(marked & set(by_id)), 'byLinkOnly': len(by_link_only),
                     'markers': dict(Counter(w for oid in restricted for w in why[oid]))},
        'relations': {'duplicateGroups': dict(dup_report), 'parents': dict(part_report), 'rows': rel_counts},
        'counts': {k: dict(v) for k, v in sorted(report.items())},
        'mainReason': dict(main_reason),
        'provinces': {'total': len(report['province:total']), 'listed': len(report['province:listed']), 'review': len(report['province:review'])},
        'pointsNotInProvince': point_out, 'pointsNotUsed': point_dropped, 'pointsRejected': point_rejected, 'near': near_rows,
        'rawPointSources': dict(raw_hosts),
        'stations': {'operating': sum(1 for s in stations if s['status'] == 'operating'), 'construction': sum(1 for s in stations if s['status'] == 'construction')},
        'rail': {'listed': sum(1 for i in range(n) if cols['kind'][i] == 0 and cols['rail'][i] >= 0), 'all': sum(1 for i in range(n) if cols['rail'][i] >= 0)},
        'checks': meta['checks'], 'withoutLink': no_link,
        # published rows whose host text is left out because it would name a row withheld for a rights condition
        'hostTextsWithheld': hosts_withheld,
        # published rows whose source link or point link is not published because its address carries a contact detail
        # (the row names the site instead: `siteOnly` of the data file); never the link itself
        'linksWithheld': links_withheld,
        'output': {'file': 'data/arts-edutainment.json', 'bytes': target.stat().st_size, 'sha256': sha256_file(target)},
    }
    dump(out / 'build-report.json', rep, indent=1)
    print(json.dumps({k: rep[k] for k in ('masterRows', 'rows', 'listed', 'review', 'totals', 'withheld', 'relations', 'mainReason', 'provinces', 'pointsNotInProvince', 'pointsNotUsed', 'pointsRejected', 'near', 'rawPointSources', 'rail', 'checks')}
                     | {'placed': dict(placed_all), 'placedListed': placed_by('listed'), 'placedReview': placed_by('review'), 'groups': dict(report['group:listed']),
                        'adminListed': dict(report['admin:listed']), 'adminReview': dict(report['admin:review']), 'bytes': rep['output']['bytes']}, ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()
