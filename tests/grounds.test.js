/**
 * The grounds of places (js/grounds.js, data/grounds.json): what the file may hold, which buildings an outline takes, which
 * camera the family gives it, what the panel says, and that the file is read only when a listing with an outline is opened.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {ROOT, load, readBytes, readJSON} from './helpers.js';
import {OUTLINED, GROUNDS_SCHEMA, GROUNDS_LICENCE, GROUNDS_MIN_ZOOM, SQM_PER_RAI, readGrounds, createGrounds, framePoints, widthM, groundsCamera, groundsRegion, inGrounds, buildingsInGrounds, sizeWords} from '../js/grounds.js';
import {LOOK} from '../js/look.js';
import {additiveRows} from '../js/model.js';
import {buildPlaceDetail} from '../js/profile-model.js';
import {renderPlace, thaiDate} from '../js/panel.js';
import {registerDictionary, translate} from '../js/shell/i18n.js';
import ARTS_EN from '../js/lang-en.js';

const doc = readJSON('data/grounds.json'), {raw, data, index} = load(), rowOf = new Map(data.rows.map(r => [r.id, r]));
const pointOf = key => { const r = rowOf.get(key); return [r.longitude, r.latitude]; };

/** Metres from a point to the nearest side of an outline. */
function metresTo([lon, lat], rings) {
  const kx = 111320 * Math.cos((lat * Math.PI) / 180), ky = 110574;
  let best = Infinity;
  for (const ring of rings.flat()) for (let i = 1; i < ring.length; i++) {
    const ax = (ring[i - 1][0] - lon) * kx, ay = (ring[i - 1][1] - lat) * ky, dx = (ring[i][0] - ring[i - 1][0]) * kx, dy = (ring[i][1] - ring[i - 1][1]) * ky, n = dx * dx + dy * dy;
    const t = n ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / n)) : 0;
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return best;
}
const areaOf = rings => rings.reduce((sum, poly) => sum + poly.reduce((a, ring, hole) => {
  const kx = 111320 * Math.cos((ring[0][1] * Math.PI) / 180), ky = 110574, [x0, y0] = ring[0];
  let twice = 0;
  for (let i = 1; i < ring.length; i++) twice += (ring[i - 1][0] - x0) * kx * (ring[i][1] - y0) * ky - (ring[i][0] - x0) * kx * (ring[i - 1][1] - y0) * ky;
  return a + (hole ? -1 : 1) * Math.abs(twice) / 2;
}, 0), 0);

test('the file holds outlines and nothing else of OpenStreetMap, each of one published listing, under its licence line and its day', () => {
  assert.deepEqual(Object.keys(doc).sort(), ['licence', 'osmDataDate', 'rows', 'schema']);
  assert.equal(doc.schema, GROUNDS_SCHEMA);
  assert.equal(doc.licence, GROUNDS_LICENCE);
  assert.match(doc.osmDataDate, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(doc.rows.length > 0 && readBytes('data/grounds.json').length < 100000, 'one light file');
  assert.equal(new Set(doc.rows.map(r => r[0])).size, doc.rows.length, 'a listing has one outline');
  assert.equal(new Set(doc.rows.map(r => r[1])).size, doc.rows.length, 'an outline belongs to one listing');
  for (const row of doc.rows) {
    const [key, osm, sqm, rings] = row;
    assert.ok(row.length === 5 || (row.length === 6 && /^\d{4}-\d{2}-\d{2}$/.test(row[5]) && row[5] !== doc.osmDataDate), `${key}: its own day only when it is not the file’s`);
    assert.ok(rowOf.has(key), `${key} is a published listing`);
    assert.match(osm, /^(way|relation)\/\d+$/, key);
    for (const ring of rings.flat()) {
      assert.ok(ring.length >= 4 && ring[0].join() === ring.at(-1).join(), `${key}: a closed ring`);
      for (const [x, y] of ring) assert.ok(x > 97 && x < 106 && y > 5 && y < 21 && [x, y].every(v => (String(v).split('.')[1] || '').length <= 6), `${key}: ${x}, ${y}`);
    }
    assert.ok(Math.abs(areaOf(rings) - sqm) <= Math.max(4, sqm * 0.04), `${key}: ${sqm} m² is the size of the shape`);
  }
});

test('the distance of a point outside its outline is the straight line from the point this release publishes', () => {
  for (const [key, , , rings, m] of doc.rows) {
    if (inGrounds(pointOf(key), rings)) assert.equal(m, 0, `${key}: its point stands in the outline`);
    else assert.ok(m >= 1 && Math.abs(metresTo(pointOf(key), rings) - m) <= 2, `${key}: ${m} m, measured ${metresTo(pointOf(key), rings).toFixed(1)}`);
  }
});

test('the page knows which listings have an outline before it reads the file', () => {
  assert.deepEqual([...OUTLINED].sort(), doc.rows.map(r => r[0]).sort());
});

test('the outlines are read once, when the first listing that has one is opened, and a file that fails leaves the page as it was', async () => {
  const calls = [], turn = () => new Promise(resolve => setTimeout(resolve, 0));
  let loaded = 0;
  const store = createGrounds({version: '20260101-r1', fetchJSON: async url => { calls.push(url); return doc; }, onLoad: () => { loaded++; }});
  const [first, second] = OUTLINED, without = data.rows.find(r => !OUTLINED.includes(r.id)).id;
  assert.ok(store.has(first) && !store.has(without));
  assert.equal(store.of(without), null);
  assert.deepEqual(calls, [], 'a listing without an outline reads nothing');
  assert.equal(store.of(first), undefined, 'on its way');
  store.of(second);
  await turn();
  assert.deepEqual(calls, ['data/grounds.json?v=20260101-r1']);
  assert.equal(loaded, 1);
  assert.equal(store.of(first).key, first);
  assert.equal(store.day, doc.osmDataDate);
  let failed = 0;
  const offline = createGrounds({fetchJSON: async () => { throw new Error('offline'); }, onError: () => { failed++; }});
  assert.equal(offline.of(first), undefined);
  await turn();
  assert.deepEqual([failed, offline.of(first), offline.has(first)], [1, null, false]);
  assert.throws(() => readGrounds({...doc, licence: ''}), /Invalid/);
});

test('every drawn building whose interior point stands in the outline is the place’s: whole, never one in a hole, never the nearest one', () => {
  const at = (x, y, s = 0.0001) => [[x, y], [x + s, y], [x + s, y + s], [x, y + s], [x, y]];
  const g = readGrounds({...doc, rows: [['K', 'way/1', 100, [[at(100, 13, 0.002), at(100.0008, 13.0008, 0.0004)]], 0]]}).get('K');
  const pieces = [
    {id: 1, outer: at(100.0002, 13.0002)}, {id: 2, outer: at(100.0009, 13.0009)}, {id: 3, outer: at(100.0021, 13.0002)},
    {id: 4, outer: at(100.0015, 13.0015)}, {id: 5, outer: at(100.0025, 13.0015)}];
  const lit = buildingsInGrounds(pieces, g, new Map([[4, 'osm:4'], [5, 'osm:4']]));
  assert.deepEqual([lit.of, lit.refs], ['K', [1, 4, 5]], 'one inside · one in the hole · one just outside · a building of two pieces, one of them outside');
  assert.ok(lit.reachM > 200 && lit.reachM < 300, `${lit.reachM}`);
  assert.deepEqual(buildingsInGrounds([], g), {of: 'K', refs: [], reachM: 0});
});

test('the camera is the family’s: corner-on up to its limit, from above for a wider place and where the ground is what there is to see', () => {
  const {overM, camera} = LOOK.open.wide;
  assert.equal(groundsCamera(overM, overM), LOOK.open.camera);
  assert.equal(groundsCamera(overM + 1, overM + 1), camera);
  assert.equal(groundsCamera(100, 100, 60), LOOK.open.camera, 'its buildings reach over more than half of the frame');
  assert.equal(groundsCamera(100, 100, 40), camera, 'less than half');
  assert.equal(groundsCamera(100, 100, 0), camera, 'no building stands on it');
  assert.equal(groundsCamera(200, 60), camera, 'the way from a far point is wider than the place');
  assert.ok(GROUNDS_MIN_ZOOM > 0);
  for (const g of readGrounds(doc).values()) {
    const held = framePoints(g, pointOf(g.key)), ring = groundsRegion(held);
    assert.equal(held.length, g.outer.length + (g.pinM ? 1 : 0), `${g.key}: a point outside is held in view with the outline`);
    assert.ok(widthM(held) + 1 > widthM(g.outer) && held.every(p => inGrounds(p, [[ring]])), `${g.key}: solid neighbours all round`);
  }
});

test('the panel gives the size of the mapped ground, where the outline comes from and how far a point outside it is, in Thai and in English', () => {
  registerDictionary(ARTS_EN);
  const all = readGrounds(doc), ctx = {meta: raw.meta, index, ctypes: data.ctypes, groups: data.groups};
  const panel = (key, grounds) => renderPlace(buildPlaceDetail(rowOf.get(key), {scopeRows: additiveRows(data.rows), allRows: data.rows, index, groups: data.groups}), {...ctx, grounds});
  for (const g of [[...all.values()].find(x => x.pinM), [...all.values()].find(x => !x.pinM)]) {
    const html = panel(g.key, {sqm: g.sqm, pinM: g.pinM, day: doc.osmDataDate}), text = html.replace(/<[^>]*>/g, '');
    const size = sizeWords(g.sqm);
    assert.ok(text.includes('ขนาดบริเวณตามแผนที่ OpenStreetMap') && text.includes(size.rai) && text.includes(size.sqm) && text.includes('ไม่ใช่เนื้อที่ตามเอกสารสิทธิ์'), g.key);
    assert.ok(text.includes(`เส้นขอบมาจาก OpenStreetMap ณ ${thaiDate(doc.osmDataDate)}`) && text.includes(`ขอบเขตบริเวณ OpenStreetMap ${thaiDate(doc.osmDataDate)}`), 'the sentence and the provenance line');
    assert.equal(text.includes('หมุดตามทะเบียนอยู่นอกเส้น'), g.pinM > 0);
    assert.doesNotMatch(text, /โฉนด/);
    for (const node of [...html.matchAll(/grounds-(?:line|note)">([\s\S]*?)<\/p>/g)].flatMap(m => m[1].split(/<[^>]*>/)).map(s => s.trim()).filter(s => /[ก-๙]/.test(s))) {
      const en = translate(node);
      assert.ok(en && !/[ก-๙]/.test(en), `“${node}” has English`);
    }
  }
  const without = panel(doc.rows[0][0], null);
  assert.ok(!without.includes('grounds-line') && !without.includes('ขอบเขตบริเวณ'), 'a listing without an outline says nothing of one');
  assert.match(panel(doc.rows[0][0], {loading: true}), /กำลังอ่านขอบเขตบริเวณ/);
  assert.deepEqual([sizeWords(12), sizeWords(SQM_PER_RAI * 18.8), sizeWords(1544806)], [{rai: 'น้อยกว่า 0.01 ไร่', sqm: '12 ตร.ม.'}, {rai: '18.8 ไร่', sqm: '30,080 ตร.ม.'}, {rai: '966 ไร่', sqm: '1,544,806 ตร.ม.'}]);
});

test('a ground is drawn in foundation tones, never in a data colour or a category', () => {
  const source = readFileSync(join(ROOT, 'js/grounds.js'), 'utf8');
  assert.doesNotMatch(source, /--scale-|--category-|-opacity/);
  const theme = readFileSync(join(ROOT, 'assets/theme.css'), 'utf8');
  for (const [, token] of source.matchAll(/tone\('(--[a-z-]+)'/g)) assert.equal(theme.match(new RegExp(`^ *${token}: `, 'gm'))?.length >= 2, true, `${token} is set in light and in dark`);
});
