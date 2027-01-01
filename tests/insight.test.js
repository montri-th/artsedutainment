import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {load} from './helpers.js';
import {summarizeAreaInsight, filterAreaRows, RAIL_M} from '../js/area-insight.js';
import {levelWords, areaLabel} from '../js/areas.js';
import {filterRows, additiveRows, rowValue} from '../js/model.js';
import {buildAreaModel, labelledAreas, labelValue} from '../js/map-layers.js';
import {buildProvinceModel} from '../js/provinces.js';
import {COUNT_SCALE} from '../js/scales.js';

/** Every listing of a read, and the rows of it a total adds (what the page hands to its totals, ranks and colours). */
const all = (data, kind, f = {}) => filterRows(data.rows, {kind, ...f});
const of = (data, kind, f = {}) => additiveRows(all(data, kind, f));

test('first Aha (snapshot fixture, every listing): the three เขต above the next one in the province holding the most listings', () => {
  const {data, index} = load();
  const rows = of(data, 'all');
  assert.deepEqual([all(data, 'all').length, rows.length], [1307, 1156], 'every listing, and the listings a total adds');
  const a = summarizeAreaInsight(rows, index, {metric: 'all'});
  assert.equal(a.metric, 'all');
  assert.equal(a.home, 'BKK');
  assert.deepEqual(a.areas.map(x => [x.id, x.name, x.value]), [['1001', 'พระนคร', 28], ['1007', 'ปทุมวัน', 21], ['1013', 'สัมพันธวงศ์', 20]]);
  assert.deepEqual([a.value, a.homePlacedValue, a.homeValue, Math.round(a.share)], [69, 206, 241, 29], 'the share is of the province’s whole total, with the 64 listings that have no point');
  // Rail (CityMETER · Transit): within 500 m of an operating station, straight line; both bases stated.
  assert.equal(RAIL_M, 500);
  assert.deepEqual([a.rail.focus.within, a.rail.focus.base, a.rail.focus.noPoint], [18, 69, 0]);
  assert.deepEqual([a.rail.rest.within, a.rail.rest.base, a.rail.rest.noPoint], [32, 137, 0]);
  assert.deepEqual([a.outside.id, a.outside.name, a.outside.province, a.outside.value], ['5001', 'เมืองเชียงใหม่', 'CMI', 28]);
  assert.equal(filterAreaRows(rows, new Set(a.areaIds)).length, a.count);
  assert.deepEqual([a.totalRows, a.placedRows], [1156, 944]);
});

test('one filter away: the listings that pass the count rule, and the listings that wait, each read by itself', () => {
  const {data, index} = load();
  const l = summarizeAreaInsight(of(data, 'listed'), index, {metric: 'listed'});
  assert.equal(l.home, 'BKK');
  // ปทุมวัน 7 and พระนคร 3, then several เขต tied at 2: the focus never cuts through a tie.
  assert.deepEqual(l.areas.map(x => [x.id, x.name, x.value]), [['1007', 'ปทุมวัน', 20], ['1013', 'สัมพันธวงศ์', 16], ['1001', 'พระนคร', 15]]);
  assert.deepEqual([l.value, l.homePlacedValue, l.homeValue, Math.round(l.share)], [51, 120, 131, 39]);
  assert.deepEqual([l.rail.focus.within, l.rail.focus.base, l.rail.rest.within, l.rail.rest.base], [14, 51, 19, 69]);
  assert.deepEqual([l.outside.id, l.outside.name, l.outside.province, l.outside.value], ['5001', 'เมืองเชียงใหม่', 'CMI', 15]);
  assert.deepEqual([l.totalRows, l.placedRows], [506, 429]);
  const r = summarizeAreaInsight(of(data, 'review'), index, {metric: 'review'});
  assert.deepEqual([all(data, 'review').length, r.totalRows, r.placedRows], [801, 650, 515], 'the listings that wait: all of them, those a total adds, those with a point');
  assert.deepEqual(r.areas.map(x => [x.id, x.value]), [['1001', 13], ['1002', 9], ['1030', 7]]);
  assert.deepEqual([r.value, r.homeValue, Math.round(r.share), r.outside.id, r.outside.value], [29, 110, 26, '5001', 13]);
  // The three reads are one register: what passes and what waits add up to every listing, in the totals too.
  assert.equal(of(data, 'listed').length + of(data, 'review').length, of(data, 'all').length);
});

test('the focus never cuts through a tie; a province where every district holds the same value is “spread”', () => {
  const {index} = load();
  const rows = (area, n) => Array.from({length: n}, (_, i) => ({id: `t${area}-${i}`, kind: 'listed', area, province: index.byId.get(area).province, latitude: null, longitude: null}));
  // Bangkok: 1033 (4), then 1037 and 1039 tied (2) above 1001 (1): the cut after three is above the tie.
  const tie = [...rows('1033', 4), ...rows('1037', 2), ...rows('1039', 2), ...rows('1001', 1)];
  assert.deepEqual(summarizeAreaInsight(tie, index, {metric: 'listed'}).areas.map(a => a.id), ['1033', '1037', '1039']);
  const tie4 = [...tie, ...rows('1002', 2)];
  assert.deepEqual(summarizeAreaInsight(tie4, index, {metric: 'listed'}).areas.map(a => a.id), ['1033'], 'three districts tied at 2: only 1033 is above them');
  const spread = [...rows('1033', 1), ...rows('1037', 1), ...rows('1039', 1), ...rows('1001', 1)];
  const s = summarizeAreaInsight(spread, index, {metric: 'listed'});
  assert.deepEqual(s.areas, []);
  assert.deepEqual(s.spread, {areas: 4, value: 1});
});

test('the Aha follows the filters: a province, a group, nothing', () => {
  const {data, index} = load();
  const pkt = summarizeAreaInsight(of(data, 'all', {province: 'PKT'}), index, {metric: 'all'});
  assert.equal(pkt.home, 'PKT');
  assert.equal(pkt.outside, null, 'a one-province selection has no outside finding');
  assert.deepEqual([pkt.homeValue, pkt.areas.map(a => [a.id, a.value])], [29, [['8301', 14], ['8302', 5]]]);
  const pktListed = summarizeAreaInsight(of(data, 'listed', {province: 'PKT'}), index, {metric: 'listed'});
  assert.deepEqual([pktListed.homeValue, pktListed.areas.map(a => [a.id, a.value]), pktListed.spread], [17, [['8301', 8], ['8302', 4]], null], 'one district stands above the rest');
  const art = summarizeAreaInsight(of(data, 'all', {group: 'art'}), index, {metric: 'all'});
  assert.deepEqual([art.home, art.homeValue, art.areas[0].id, art.areas[0].value], ['BKK', 58, '1013', 16]);
  const none = summarizeAreaInsight([], index, {metric: 'all'});
  assert.deepEqual([none.areas.length, none.share, none.home], [0, 0, '']);
});

test('district model: EVID-05 — a district without a listing is “no data” (not covered yet), never a measured zero; the ramp is the 41-sample count scale, closed by the maximum', () => {
  const {data, index} = load();
  const m = buildAreaModel(of(data, 'all'), index, {metric: 'all'});
  assert.equal(m.areas.length, 928);
  assert.equal(m.zeroCount, 0, 'no district is drawn as a zero');
  assert.equal(m.noDataCount, 590);
  assert.equal(m.areas.filter(a => a.state === 'measured').length, 338);
  assert.equal(m.ramp.scaleId, COUNT_SCALE.scaleId);
  assert.deepEqual([m.ramp.min, m.ramp.max, m.ramp.steps], [1, 28, 41]);
  assert.equal(COUNT_SCALE.lut.length, 41, 'all 41 samples of the LDS count scale');
  assert.equal(m.byId.get('5001').fill, COUNT_SCALE.lut[40], 'the maximum closes the ramp on sample 40');
  assert.ok(m.areas.filter(a => a.state === 'no_data').every(a => a.value === 0 && a.fill == null));
  assert.ok(!m.areas.some(a => a.state === 'measured_zero'));
  assert.equal(m.areas.reduce((s, a) => s + a.value, 0), 944, 'the districts add the listings a total adds that have a point');
  const listed = buildAreaModel(of(data, 'listed'), index, {metric: 'listed'});
  assert.deepEqual([listed.noDataCount, listed.areas.filter(a => a.state === 'measured').length, listed.ramp.min, listed.ramp.max, listed.ramp.steps], [727, 201, 1, 20, 41]);
  assert.equal(listed.byId.get('1007').fill, COUNT_SCALE.lut[40]);
  const waits = buildAreaModel(of(data, 'review'), index, {metric: 'review'});
  assert.deepEqual([waits.noDataCount, waits.areas.filter(a => a.state === 'measured').length, waits.ramp.max], [667, 261, 13]);
});

test('a listing the register links to another one never raises an area total, whichever rows a model is handed', () => {
  const {data, index, provincesGeo} = load();
  const every = all(data, 'all'), added = of(data, 'all');
  const linked = every.filter(r => !r.additive);
  assert.equal(linked.length, 151);
  assert.ok(linked.every(r => rowValue(r) === 0) && added.every(r => rowValue(r) === 1));
  assert.ok(linked.some(r => r.area), 'some of them have a point in a district: they are drawn, and add nothing');
  const a = buildAreaModel(added, index, {metric: 'all'}), b = buildAreaModel(every, index, {metric: 'all'});
  for (const x of a.areas) assert.equal(b.byId.get(x.id).value, x.value, `district ${x.id}`);
  const p = buildProvinceModel(added, provincesGeo, {metric: 'all'}), q = buildProvinceModel(every, provincesGeo, {metric: 'all'});
  const byCode = new Map(q.provinces.map(x => [x.code, x.value]));
  for (const x of p.provinces) assert.equal(byCode.get(x.code), x.value, `province ${x.code}`);
});

test('province frames add the read per province; a province without a listing is “no data”', () => {
  const {data, provincesGeo} = load();
  for (const [kind, top, max, empty, total] of [['all', 'BKK', 241, 1, 1154], ['listed', 'BKK', 131, 7, 506], ['review', 'BKK', 110, 2, 648]]) {
    const rows = of(data, kind);
    const m = buildProvinceModel(rows, provincesGeo, {metric: kind});
    assert.equal(m.provinces.length, 77);
    const by = new Map();
    for (const r of rows) if (r.province) by.set(r.province, (by.get(r.province) || 0) + 1);
    for (const p of m.provinces) assert.equal(p.value, by.get(p.code) || 0, `${kind} ${p.code}`);
    assert.equal(m.provinces.reduce((s, p) => s + p.value, 0), total, `${kind}: the provinces add every listing a total adds that names a province`);
    const first = m.provinces.find(p => p.code === top);
    assert.deepEqual([first.value, first.fill], [max, COUNT_SCALE.lut[40]], `${kind}: ${top} closes the province ramp`);
    assert.equal(m.noDataCount, empty, kind);
    assert.equal(m.zeroCount, 0, kind);
    assert.ok(m.provinces.filter(p => p.value === 0).every(p => p.state === 'no_data'));
  }
  const none = buildProvinceModel([], provincesGeo, {metric: 'all'});
  assert.ok(none.provinces.every(p => p.state === 'no_data'));
});

test('labels on the map: a search that leaves one listing labels its district and its province only — no area at zero, except the selected one', () => {
  const {data, index, provincesGeo} = load();
  const models = search => { const rows = of(data, 'all', {search}); return {rows, areas: buildAreaModel(rows, index, {metric: 'all'}).areas, provinces: buildProvinceModel(rows, provincesGeo, {metric: 'all'}).provinces}; };
  const names = (areas, selected = '') => labelledAreas(areas, selected).map(a => [a.name, labelValue(a)]);
  const one = models('SEA LIFE');
  assert.equal(one.rows.length, 1, 'the search leaves one listing');
  assert.deepEqual(names(one.areas), [['ปทุมวัน', '1']]);
  assert.deepEqual(names(one.provinces), [['กรุงเทพมหานคร', '1']]);
  // The areas at zero keep their place in the models (their colour, the legend, the readings): only the label goes.
  assert.deepEqual([one.areas.length, one.provinces.length], [928, 77]);
  assert.equal(one.provinces.filter(p => p.state === 'no_data').length, 76);
  // The selected area is labelled whatever its value, and never as 0.
  assert.deepEqual(names(one.provinces, 'CMI').sort(), [['กรุงเทพมหานคร', '1'], ['เชียงใหม่', '–']].sort());
  assert.deepEqual(names(one.areas, '1002').sort(), [['ดุสิต', '–'], ['ปทุมวัน', '1']].sort());
  // A listing placed by its province only labels no district; a search that finds nothing labels nothing.
  assert.deepEqual([names(models('Dib Bangkok').areas), names(models('zzzzqq').areas), names(models('zzzzqq').provinces)], [[], [], []]);
  // Every read and every group: no label ever prints a zero.
  for (const f of [{}, {group: 'show'}, {group: 'art', province: 'CMI'}, {search: 'หอศิลป์'}]) for (const kind of ['all', 'listed', 'review']) {
    const rows = of(data, kind, f);
    for (const a of [...labelledAreas(buildAreaModel(rows, index, {metric: kind}).areas), ...labelledAreas(buildProvinceModel(rows, provincesGeo, {metric: kind}).provinces)]) assert.ok(a.value > 0, `${kind} ${a.name}`);
  }
  // The page's two label hosts (districts, provinces) both take their areas from this rule.
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.match(app, /const pool = labelledAreas\(m\.areas, state\.selectedArea\);/);
  assert.match(app, /state\.provinceLabels\?\.update\(pm \? labelledAreas\(pm\.provinces, code\)/);
});

test('level words follow the province: เขต in Bangkok, อำเภอ elsewhere', () => {
  const {index} = load();
  assert.deepEqual(levelWords('BKK'), {area: 'เขต'});
  assert.deepEqual(levelWords('PKT'), {area: 'อำเภอ'});
  assert.equal(areaLabel(index.byId.get('1039')), 'เขตวัฒนา');
  assert.equal(areaLabel(index.byId.get('8301')), 'อำเภอเมืองภูเก็ต');
});
