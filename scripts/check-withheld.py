#!/usr/bin/env python3
"""CityMETER · Arts and Edutainment — nothing of a withheld row is in the tree.

    python3 -I scripts/check-withheld.py --master <xlsx export of the research master> [--tree <repository>] [--show]

The research master holds rows that carry material of a source with rights conditions (scripts/dataset.json
`restricted`). They are published in no form. This check reads the export again, on its own code (it shares no line
with scripts/build-data.py), decides which rows are withheld by the rule the config states, and then reads every text
file of the tree:

  export   the export is the one the data file names (SHA-256), and the rows of the data file are exactly the rows of
           the master that are not withheld
  ids      no id of a withheld row (its row id, its site id, the ids of its observations) stands in any file
  links    no link the master keeps only for withheld rows stands in any file, and no link on the restricted host
  names    no name that only a withheld row carries stands in any file — as a whole text of the data file, or inside
           another file outside a published row's own name (a published row may carry, from its own source, a longer
           name that contains it)

It prints numbers only. With --show (on your own screen, never into a file of the tree) it also prints what it found.
Exit code 0: nothing found. The export stays outside the repository: tests/withheld.test.js runs this check when the
environment names the export (CITYMETER_ARTS_MASTER), and is skipped otherwise.
"""
import argparse, hashlib, json, re, sys, unicodedata
from collections import defaultdict
from pathlib import Path
from urllib.parse import urlparse

import openpyxl

TEXT_FILES = {'.js', '.mjs', '.json', '.geojson', '.md', '.html', '.css', '.py', '.txt', '.webmanifest', '.svg', '.yml', '.yaml'}
SKIP_DIRS = {'.git', 'node_modules', 'dist', 'evidence', '.handoff-stage', '.cache', '__pycache__'}
URL = re.compile(r'https?://[^\s|;,"\'<>\\)\]]+')
TOKEN = re.compile(r'[A-Za-z0-9]+(?:[-_:.][A-Za-z0-9]+)+')
NAME_MIN = 6


def cell(v):
    if v is None:
        return ''
    if isinstance(v, float) and v.is_integer():
        v = int(v)
    return str(v).strip()


def fold(v):
    s = unicodedata.normalize('NFC', cell(v)).replace('\u200b', '').replace('\ufeff', '').replace('\xa0', ' ')
    return re.sub(r'\s+', ' ', s).strip().casefold()


def link(u):
    return u.rstrip('/.').casefold()


def sheet(wb, name):
    rows = list(wb[name].iter_rows(values_only=True))
    head = [cell(h) for h in rows[0]]
    return [dict(zip(head, r)) for r in rows[1:] if any(v not in (None, '') for v in r)]


def many(v):
    return [x.strip() for x in re.split(r'[;|\n]+', cell(v)) if x.strip()]


def host_of(u):
    try:
        return urlparse(u).netloc.lower()
    except ValueError:
        return ''


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--master', required=True, help='the xlsx export of the research master (kept outside the repository)')
    ap.add_argument('--tree', default=str(Path(__file__).resolve().parent.parent))
    ap.add_argument('--show', action='store_true', help='print what was found (on screen only)')
    a = ap.parse_args()
    tree = Path(a.tree)
    config = json.loads((tree / 'scripts/dataset.json').read_text(encoding='utf-8'))
    data = json.loads((tree / 'data/arts-edutainment.json').read_text(encoding='utf-8'))
    tabs, ids, rs = config['tabs'], config['id'], config['restricted']
    problems = []

    digest = hashlib.sha256(Path(a.master).read_bytes()).hexdigest()
    if digest != data['meta']['master']['exportSha256']:
        problems.append('the export is not the one the data file names')

    wb = openpyxl.load_workbook(a.master, read_only=True, data_only=True)
    stores = sheet(wb, tabs['stores'])
    decisions = {cell(r.get(ids['held'])): r for r in sheet(wb, tabs['held'])}
    sources = {cell(r.get('source_id')): r for r in sheet(wb, tabs['sources'])}
    observations, venue_links = defaultdict(list), defaultdict(list)
    for r in sheet(wb, tabs['observations']):
        observations[cell(r.get('outlet_id'))].append(r)
    for r in sheet(wb, tabs['venueLinks']):
        venue_links[cell(r.get('outlet_id'))].append(r)
    by_id = {cell(r.get(ids['store'])): r for r in stores}

    hosts = tuple(rs['hosts'])
    on_host = lambda h: any(h == x or h.endswith('.' + x) for x in hosts)

    def records(oid):
        """Every record the master keeps for one row: the row, its sources, its observations, its venue links."""
        r = by_id[oid]
        return [r] + [sources[s] for s in many(r.get('source_ids')) if s in sources] + observations[oid] + venue_links[oid]

    def urls(record):
        out = set()
        for col, v in record.items():
            out.update(URL.findall(cell(v)))
            if col == 'official_website' and cell(v) and '://' not in cell(v):
                out.add('https://' + cell(v))
        return out

    def restricted(oid):
        r = by_id[oid]
        if set(many(r.get('source_type'))) & set(rs['sourceTypes']):
            return True
        if any(cell(sources[s].get('source_kind')) in rs['sourceKinds'] for s in many(r.get('source_ids')) if s in sources):
            return True
        if any(cell(o.get('source_kind')) in rs['sourceKinds'] for o in observations[oid]):
            return True
        if oid in decisions and set(many(decisions[oid].get(config['reasonColumn']))) & set(rs['reasonCodes']):
            return True
        return any(on_host(host_of(u)) for rec in records(oid) for u in urls(rec))

    withheld = {oid for oid in by_id if restricted(oid)}
    published = set(by_id) - withheld
    in_file = set(data['cols']['key'])
    print(f'master rows {len(by_id)} · withheld by the rule {len(withheld)} · rows of the data file {len(in_file)}')
    if in_file != published:
        problems.append(f'the data file and the rule disagree: {len(in_file - published)} withheld rows in the file, {len(published - in_file)} publishable rows missing')
    if len(withheld) != data['meta']['withheld']['rows']:
        problems.append('the data file states another number of withheld rows')

    # what belongs to withheld rows only
    def id_values(oid):
        out = {oid}
        for rec in [by_id[oid]] + observations[oid] + venue_links[oid]:
            for col, v in rec.items():
                if col.endswith('_id') or col.endswith('_ids'):
                    out.update(x for x in many(v) if len(x) >= 8)
        return out
    own_ids, w_ids = set(), set()
    for oid in published:
        own_ids |= id_values(oid)
    for oid in withheld:
        w_ids |= id_values(oid)
    w_ids -= own_ids
    own_links, w_links = set(), set()
    for oid in published:
        for rec in records(oid):
            own_links |= {link(u) for u in urls(rec)}
    for oid in withheld:
        for rec in records(oid):
            w_links |= {link(u) for u in urls(rec)}
    w_links -= own_links
    own_names = {fold(by_id[oid].get('store_name')) for oid in published}
    w_names = {fold(by_id[oid].get('store_name')) for oid in withheld} - own_names
    w_names = {n for n in w_names if len(n) >= NAME_MIN}
    print(f'of withheld rows only: ids {len(w_ids)} · links {len(w_links)} · names {len(w_names)}')

    # the tree
    files = [p for p in sorted(tree.rglob('*')) if p.is_file() and p.suffix in TEXT_FILES and not (set(p.relative_to(tree).parts) & SKIP_DIRS)]
    texts = {}
    for p in files:
        raw = p.read_text(encoding='utf-8', errors='replace')
        if p.suffix in ('.json', '.geojson', '.webmanifest'):
            try:
                raw = json.dumps(json.loads(raw), ensure_ascii=False)     # \\u escapes read as the text they stand for
            except ValueError:
                pass
        texts[p.relative_to(tree).as_posix()] = raw
    print(f'text files read {len(texts)} · {sum(len(t) for t in texts.values()):,} characters')

    found_ids, found_links, found_names = defaultdict(set), defaultdict(set), defaultdict(set)
    # A published row's own texts: a name only a withheld row carries may stand inside one of these (the row's own, longer name).
    own_texts = {fold(v) for v in data['cols']['name']} | {fold(v) for v in data.get('texts', [])}
    def leaves(o, out):
        if isinstance(o, dict):
            for v in o.values():
                leaves(v, out)
        elif isinstance(o, list):
            for v in o:
                leaves(v, out)
        elif isinstance(o, str):
            out.add(fold(o))
        return out
    # Names the data file takes from the family's shared files, not from the master: a rail station, a retail venue,
    # a province or a district may carry the very name a withheld row carries.
    shared = set()
    for key in ('stations', 'venues', 'provinces', 'districts'):
        leaves(data.get(key), shared)
    holders = {n: [t for t in own_texts if n in t and t != n] + [t for t in shared if n in t] for n in w_names}
    for n in w_names & (leaves({k: v for k, v in data.items() if k not in ('stations', 'venues', 'provinces', 'districts')}, set())):
        found_names['data/arts-edutainment.json'].add(n)
    for rel, t in texts.items():
        tokens = set(TOKEN.findall(t))
        for x in tokens & w_ids:
            found_ids[rel].add(x)
        for u in URL.findall(t):
            if link(u) in w_links or on_host(host_of(u)):
                found_links[rel].add(u)
        low = unicodedata.normalize('NFC', t).casefold()
        for n in w_names:
            at = low.find(n)
            while at >= 0:
                covered = any(low[at - k:at - k + len(h)] == h for h in holders[n] for k in [m.start() for m in re.finditer(re.escape(n), h)] if at - k >= 0)
                if not covered:
                    found_names[rel].add(n)
                    break
                at = low.find(n, at + 1)
    for label, found in (('ids', found_ids), ('links', found_links), ('names', found_names)):
        total = sum(len(v) for v in found.values())
        print(f'{label} of withheld rows found in the tree: {total}' + (f' · in {sorted(found)}' if total else ''))
        if total:
            problems.append(f'{total} {label} of withheld rows in {len(found)} files')
            if a.show:
                for rel, values in sorted(found.items()):
                    for v in sorted(values):
                        print(f'    {rel}: {v}')
    inside = sum(1 for n in w_names if any(t != n for t in holders[n]))
    same = sorted(n for n in w_names if n in shared)
    print(f'names only a withheld row carries that also stand inside a published row’s own longer name: {inside} (the published row’s own text)')
    print(f'names only a withheld row carries that a rail station, a retail venue or an area of the family’s shared files also carries: {len(same)} (not read from the master)')
    if problems:
        print('FAIL — ' + ' | '.join(problems))
        sys.exit(1)
    print('PASS — nothing of a withheld row is in the tree')


if __name__ == '__main__':
    main()
