#!/usr/bin/env python3
"""CityMETER · Arts and Edutainment — the family's administrative frames, carried over unchanged.

    python3 -I scripts/build-frames.py --family <checkout of montri-th/touristdestination> [--out data]

The provinces (77) and the เขต/อำเภอ (928) this page reads are the CityMETER production frames the demo family already
publishes (Pharmacy → Hotel → Tourist Destination): the same codes, names, label points, boxes and outlines. Nothing is
drawn, simplified or renamed here. The script copies three things from a checkout of CityMETER · Tourist Destination and
writes them without the fields this repository does not carry (service addresses and internal record ids):

  data/area-index.json      every province and district without geometry (codes, Thai and English names, areaSqm,
                            a label point, a box)
  data/frames/{CODE}.json   the district outlines of one province (coordinates unchanged)
  data/provinces.geojson    the 77 province outlines for the country view (coordinates unchanged)

Each output names the commit and the SHA-256 of the file it was copied from, so the copy can be checked again.
"""
import argparse, hashlib, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE_REPO = 'https://github.com/montri-th/touristdestination'
# What a frame's metadata keeps: words about the source, never an address of a service.
KEEP_META = ('source', 'retrievedOn', 'builtOn', 'simplification', 'areaSqm', 'englishNames', 'limits', 'level', 'features')


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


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


def dump(path, obj):
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))
        f.write('\n')


def meta_of(src, extra):
    m = {k: src[k] for k in KEEP_META if k in src}
    m.update(extra)
    return m


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--family', required=True, help='a checkout of montri-th/touristdestination (the frames are read from its data/)')
    ap.add_argument('--out', default=str(ROOT / 'data'))
    a = ap.parse_args()
    fam, out = Path(a.family) / 'data', Path(a.out)
    commit = git_head(a.family)
    if not re.fullmatch(r'[0-9a-f]{40}', commit):
        sys.exit('The family checkout has no commit to name')
    (out / 'frames').mkdir(parents=True, exist_ok=True)
    carried = lambda rel: {'carriedFrom': f'{SOURCE_REPO}/blob/{commit}/data/{rel}', 'carriedSha256': sha256_file(fam / rel)}

    # ---- the index: provinces and districts without geometry ----------------------------------------------------
    index = json.load(open(fam / 'area-index.json', encoding='utf-8'))
    provinces = [{k: p[k] for k in ('id', 'code', 'name', 'nameEn', 'areaSqm', 'districts', 'label', 'bbox')} for p in index['provinces']]
    codes = [p['id'] for p in provinces]
    if len(codes) != 77 or len(index['areas']['id']) != 928:
        sys.exit(f'Unexpected frame counts: {len(codes)} provinces, {len(index["areas"]["id"])} districts')
    frames_sha = {}

    # ---- district outlines, one file per province ---------------------------------------------------------------
    district_ids = set()
    for code in codes:
        rel = f'frames/{code}.json'
        frame = json.load(open(fam / rel, encoding='utf-8'))
        for f in frame['areas']['features']:
            district_ids.add(str(f['id']))
            if set(f['properties']) - {'id', 'name', 'province'}:
                sys.exit(f'{rel}: a property this script does not know: {sorted(f["properties"])}')
        dump(out / rel, {'metadata': meta_of(frame['metadata'], {**carried(rel), 'outlines': 'coordinates unchanged'}), 'areas': frame['areas']})
        frames_sha[code] = sha256_file(out / rel)
    if district_ids != set(index['areas']['id']):
        sys.exit('The outlines and the index name different districts')

    dump(out / 'area-index.json', {
        'metadata': meta_of(index['metadata'], {**carried('area-index.json'), 'frames': frames_sha,
                                                'outlines': 'data/frames/{CODE}.json, one file per province (coordinates unchanged)'}),
        'provinces': provinces, 'areas': index['areas']})

    # ---- province outlines for the country view ------------------------------------------------------------------
    geo = json.load(open(fam / 'provinces.geojson', encoding='utf-8'))
    features = []
    for f in geo['features']:
        p = f['properties']
        features.append({'type': 'Feature', 'id': f.get('id', p['id']), 'geometry': f['geometry'],
                         'properties': {k: p[k] for k in ('id', 'code', 'name', 'nameEn', 'areaSqm', 'districts', 'subdistricts', 'label', 'bbox') if k in p}})
    if [f['properties']['id'] for f in features] != codes:
        sys.exit('The province outlines and the index name different provinces')
    dump(out / 'provinces.geojson', {'type': 'FeatureCollection', 'metadata': meta_of(geo['metadata'], carried('provinces.geojson')), 'features': features})

    print(json.dumps({'provinces': len(codes), 'districts': len(district_ids), 'frames': len(frames_sha), 'familyCommit': commit,
                      'provincesSha256': sha256_file(out / 'provinces.geojson'), 'indexSha256': sha256_file(out / 'area-index.json')}, ensure_ascii=False))


if __name__ == '__main__':
    main()
