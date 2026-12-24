import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {load} from './helpers.js';
import {buildOverview, buildAreaProfile, buildPlaceDetail, buildBuildingProfile, buildStationProfile, stationsOf, nearbyOf, listOrder, unplacedOf, NEARBY_RADIUS_M} from '../js/profile-model.js';
import {renderOverview, renderArea, renderBuilding, renderPlace, renderStation, renderFilterChips, provenance, placeList, pct, meters, thaiDate, KIND_PIC} from '../js/panel.js';
import {summarizeAreaInsight, filterAreaRows} from '../js/area-insight.js';
import {summarize, productionLink, filterRows, additiveRows, unitWords, ownPoint, stationLink, venueLink, KIND_IDS, UNVERIFIED_TH, NOT_ADDED_TH} from '../js/model.js';
import {buildChartModel, areaMatrix, detailRanking, rankProvinces} from '../js/chart-model.js';
import {chartLevel, DETAIL_VIEW} from '../js/charts.js';
import {buildBreadcrumb, renderBreadcrumb, breadcrumbText, productionHref, DATASET} from '../js/breadcrumb.js';
import {CUES, CUE_PATHS, GROUP_SERIES, cueMarkup, seriesOf} from '../js/cues.js';
import {pointCollection} from '../js/pins.js';
import {contextActions} from '../js/ask.js';

const text = html => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ');
const KINDS = ['all', 'listed', 'review'];
const SOURCE = {all: 'ทะเบียนวิจัย CityMETER · แหล่งตามที่แต่ละรายการระบุ', listed: 'ทะเบียนวิจัย CityMETER · แหล่งหลักของแต่ละรายการ', review: 'ทะเบียนวิจัย CityMETER · แหล่งตามที่แต่ละรายการระบุ'};
const BACC = 'ART-POS-bf83e19b9a92';      // หอศิลปวัฒนธรรมแห่งกรุงเทพมหานคร (เขตปทุมวัน): passes the count rule, a reference point of its own
const SEALIFE = 'ART-POS-f7430a1e1a45';   // SEA LIFE Bangkok Ocean World: passes the count rule, the reference point of the retail venue it stands in
const DIB = 'ART-POS-bf3154014be9';       // Dib Bangkok: passes the count rule, no point
const HELD = 'ART-POS-369359e3727a';      // waits; the register pairs another listing with it as a possible duplicate; no point
const DUPLICATE = 'ART-POS-7f8eeefa4d40'; // waits: the possible duplicate of HELD, on a position the register has not checked
const RIPLEY = 'ART-POS-66e95a1b55bb';    // passes the count rule; eleven parts are listed under it
const PART = 'ART-POS-791b9dd34e62';      // a part of RIPLEY
const NETWORK = 'ART-POS-c9ab66a15065';   // a network's entry: its site passes the count rule
const SITE = 'ART-POS-a531517a3271';      // that site
const PLACE = {all: BACC, listed: BACC, review: HELD};

/** A read as the page builds it: the rows a total adds, and every listing of the same selection for the lists. */
function scope(kind, f = {}) {
  const {data} = load();
  const list = filterRows(data.rows, {kind, ...f});
  return {list, rows: additiveRows(list)};
}
const register = (f = {}) => { const {data} = load(); const all = filterRows(data.rows, {kind: 'all', ...f}); return {listings: all.length, pass: all.filter(r => r.kind === 'listed').length}; };

function views(kind) {
  const {data, index} = load();
  const {rows, list} = scope(kind), ctx = {meta: data.meta, unit: unitWords(kind), index, ctypes: data.ctypes};
  const insight = summarizeAreaInsight(rows, index, {metric: kind});
  const siam = data.stations.find(s => s.name === 'สยาม');
  const place = data.rows.find(r => r.id === PLACE[kind]);
  return {
    overview: renderOverview({insight, summary: summarize(insight.areaIds.length ? filterAreaRows(rows, new Set(insight.areaIds)) : rows),
      overview: buildOverview(rows, index, {groups: data.groups, ctypes: data.ctypes, metric: kind, listRows: list}), register: register(),
      focusMode: 'auto', provinces: rankProvinces(rows).map(p => ({...p, code: p.id, fill: '#000'})), unknownProvince: list.filter(r => !r.province).length, province: '', stations: stationsOf(rows, kind), ctx}),
    area: renderArea(buildAreaProfile(rows, '1007', index, data.groups, {metric: kind, ctypes: data.ctypes, listRows: list}), () => '#000', ctx),
    station: renderStation(buildStationProfile(siam, {scopeRows: rows, listRows: list, groups: data.groups, metric: kind}), ctx),
    place: renderPlace(buildPlaceDetail(place, {scopeRows: rows, allRows: data.rows, index, groups: data.groups}), ctx),
    building: renderBuilding(buildBuildingProfile({key: 'osm:1', kind: 'osm', rows: filterRows(data.rows, {kind: 'listed'}).filter(ownPoint).slice(0, 3), height: 24}, index, data.groups, {metric: kind}), ctx),
  };
}
const placeView = id => {
  const {data, index} = load();
  const ctx = {meta: data.meta, unit: unitWords('all'), index, ctypes: data.ctypes};
  const html = renderPlace(buildPlaceDetail(data.rows.find(r => r.id === id), {scopeRows: additiveRows(data.rows), allRows: data.rows, index, groups: data.groups}), ctx);
  return {html, t: text(html)};
};

test('every panel view ends with one provenance line — dataset · source · date · boundary, then the method — and makes no claim the data cannot carry', () => {
  for (const kind of KINDS) {
    for (const [name, html] of Object.entries(views(kind))) {
      const t = text(html), where = `${kind} ${name}`;
      for (const k of ['dataset', 'source', 'date', 'boundary']) assert.equal((html.match(new RegExp(`data-prov="${k}"`, 'g')) || []).length, 1, `${where}: ${k}`);
      assert.ok(t.includes('ชุดข้อมูล CityMETER Arts and Edutainment'), `${where}: dataset`);
      // A record reads as a listing of the register whatever read it was opened from.
      assert.ok(t.includes(`แหล่ง จาก ${SOURCE[name === 'place' ? 'all' : kind]}`), `${where}: source`);
      assert.ok(t.includes(`วันที่ ตรวจแหล่ง ${name === 'place' ? '8 พ.ย. 2569' : '8 พ.ย. – 25 ธ.ค. 2569'} · อ่านทะเบียน 25 ธ.ค. 2569`), `${where}: date — the days the sources were checked (a listing: its own day) and the day the master was read`);
      assert.ok(/ขอบเขต \S/.test(t), `${where}: boundary`);
      assert.ok(html.includes('<span class="prov-part prov-method"><a href="DATA_METHOD.md"'), `${where}: the method link`);
      assert.equal((html.match(/class="hint panel-foot provenance"/g) || []).length, 1, `${where}: exactly one provenance line`);
      assert.ok(!/ผู้เข้าชม \d|ผู้เยี่ยมชม|ยอดขาย|รายได้|ความนิยม|ยอดนิยม|คะแนน|ความหนาแน่น|เปิดให้บริการ|เปิดอยู่|ยืนยันแล้ว|ตรวจแล้ว|ทางการ|ปัจจุบัน/.test(t),
        `${where}: no visitor, sales, revenue, popularity, rating, density or open-now claim, and no listing called verified, checked, official or current`);
      assert.doesNotMatch(html, /undefined|NaN|\[object/, where);
      assert.doesNotMatch(t, /(^| )(แห่ง|สถานที่ที่นับ)( |$)/, `${where}: the unit is a listing, never a place`);
    }
  }
});

test('first screen: both numbers side by side — the listings of the register and how many pass its count rule — then the district finding; never “the country has N”', () => {
  const html = views('all').overview, o = text(html);
  assert.ok(o.includes('1,307 รายการในทะเบียนวิจัย · 100 รายการผ่านกติกานับ'), o.slice(0, 300));
  assert.ok(o.includes('อีก 1,207 รายการรอตรวจ · ทุกรายการแสดงพร้อมสถานะ'), 'how many wait');
  assert.ok(o.indexOf('1,307 รายการในทะเบียนวิจัย') < o.indexOf('25% ของรายการในกรุงเทพมหานคร'), 'the two numbers come before the finding');
  assert.match(o, /25% ของรายการในกรุงเทพมหานคร อยู่ใน 3 เขตนี้ ?: พระนคร · สัมพันธวงศ์ · ปทุมวัน \( ?63 จาก 255 รายการ\)/, 'the finding with numerator and denominator');
  assert.ok(o.includes('ใกล้รถไฟฟ้า ≤ 500 ม. 3 เขตนี้ 29% 18 จาก 63 รายการที่มีจุดบนแผนที่') && o.includes('เขตอื่น 23% 30 จาก 128 รายการที่มีจุดบนแผนที่'), 'both bases');
  assert.ok(o.includes('อันดับ 1 นอกกรุงเทพมหานคร: อำเภอเมืองเชียงใหม่ เชียงใหม่ 27 รายการ'));
  assert.ok(o.includes('นับในยอดพื้นที่ 1,208 จาก 1,307 รายการ · 99 รายการไม่นับซ้ำในยอดพื้นที่'), 'what the totals add, out of every listing');
  assert.ok(o.includes('มีจุดบนแผนที่ 853 จาก 1,208 รายการ · ทะเบียนเลือกแล้ว 47 · จุดอ้างอิงศูนย์การค้า 26 · ตำแหน่งยังไม่ยืนยัน 780 · อีก 355 รายการระบุได้แค่จังหวัด'), 'the base of everything the map shows, by the kind of point');
  assert.ok(o.includes('สถานะในทะเบียน') && o.includes('ผ่านกติกานับของทะเบียน 100') && o.includes('รอตรวจ 1,207'), 'the two statuses add up to the headline');
  assert.ok(o.includes('เหตุที่รอตรวจ') && o.includes('ยังไม่ชัดว่าเปิดให้เข้าชมทั่วไป 973') && o.includes('อาจซ้ำกับรายการอื่น หรือที่อยู่ขัดกัน 485'));
  assert.ok(o.includes('ยังไม่ระบุจังหวัด 2 รายการ · อยู่ในรายชื่อและตาราง ไม่อยู่ในยอดของจังหวัดใด'), 'the rows without a province are said, in no area');
  assert.ok(o.includes('จังหวัดที่มีรายการมากที่สุด 76 จังหวัด') && o.includes('กรุงเทพมหานคร 255 รายการ'), 'the provinces, by what a total adds');
  assert.ok(o.includes('ประวัติศาสตร์และวัฒนธรรม 756') && o.includes('ประวัติศาสตร์ วัฒนธรรม ชุมชน 711'), 'group and category bars');
  assert.match(html, /data-action="set-metric" data-value="listed"/, 'the listings that pass the count rule are one filter away');
  assert.doesNotMatch(o, /ประเทศไทยมี|ทั่วประเทศมี|ไทยมี/, 'never “the country has N”');
});

test('the other two reads: the read’s own number stands against every listing of the register', () => {
  const l = text(views('listed').overview);
  assert.ok(l.includes('100 รายการผ่านกติกานับของทะเบียน · จาก 1,307 รายการในทะเบียนวิจัย') && l.includes('อีก 1,207 รายการรอตรวจ'), l.slice(0, 300));
  assert.match(l, /42% ของรายการที่ผ่านกติกานับในกรุงเทพมหานคร อยู่ใน 2 เขตนี้ ?: ปทุมวัน · พระนคร \( ?10 จาก 24 รายการ\)/);
  assert.ok(l.includes('2 เขตนี้ 70% 7 จาก 10 รายการที่มีจุดบนแผนที่') && l.includes('เขตอื่น 33% 4 จาก 12 รายการที่มีจุดบนแผนที่'));
  assert.ok(l.includes('อันดับ 1 นอกกรุงเทพมหานคร: อำเภอบางละมุง ชลบุรี 5 รายการ'));
  assert.ok(l.includes('มีจุดบนแผนที่ 66 จาก 100 รายการ · ทะเบียนเลือกแล้ว 47 · จุดอ้างอิงศูนย์การค้า 6 · ตำแหน่งยังไม่ยืนยัน 13 · อีก 34 รายการระบุได้แค่จังหวัด'));
  assert.ok(!l.includes('นับในยอดพื้นที่ 100 จาก'), 'every listing that passes the count rule is added: no totals line');
  assert.ok(l.includes('สัตว์และพฤกษศาสตร์ 34') && l.includes('สวนสัตว์ สัตว์ป่า ช้าง 21'));
  const r = text(views('review').overview);
  assert.ok(r.includes('1,207 รายการรอตรวจ · จาก 1,307 รายการในทะเบียนวิจัย') && r.includes('100 รายการผ่านกติกานับ · ทุกรายการที่รอมีเหตุกำกับ'), r.slice(0, 300));
  assert.ok(r.includes('นับในยอดพื้นที่ 1,108 จาก 1,207 รายการ · 99 รายการไม่นับซ้ำในยอดพื้นที่'));
  assert.ok(r.includes('เหตุที่รอตรวจ') && r.includes('ยังไม่ชัดว่าเปิดให้เข้าชมทั่วไป 973') && r.includes('อาจซ้ำกับรายการอื่น หรือที่อยู่ขัดกัน 485'), 'the reasons count every listing that waits, as the filter and the default read do');
});

test('district and station panels: ranks, shares, statuses, points by kind, straight-line context, the list with every listing', () => {
  const html = views('all').area, a = text(html);
  assert.ok(a.includes('เขตปทุมวัน') && a.includes('อันดับ 4 จาก 320 ทั่วประเทศ · 3 จาก 42 ในกรุงเทพมหานคร'), a.slice(0, 260));
  assert.ok(a.includes('7% ของกรุงเทพมหานคร 18 จาก 255 รายการของกรุงเทพมหานคร'), 'the share tile carries numerator and denominator');
  assert.ok(a.includes('56% ใกล้รถไฟฟ้า 10 จาก 18 รายการที่มีจุดบนแผนที่'));
  assert.ok(a.includes('ผ่านกติกานับ 7 · รอตรวจ 13'), 'the statuses of every listing in the district');
  assert.ok(a.includes('นับในยอดพื้นที่ 18 จาก 20 รายการ · 2 รายการไม่นับซ้ำในยอดพื้นที่'));
  assert.ok(a.includes('มีจุดบนแผนที่ 18 จาก 18 รายการ · ทะเบียนเลือกแล้ว 3 · จุดอ้างอิงศูนย์การค้า 3 · ตำแหน่งยังไม่ยืนยัน 12'));
  assert.ok(a.includes('ประเภทย่อย') && a.includes('ดูใน CityMETER'));
  assert.equal((html.match(/data-action="select-place"/g) || []).length, 20, 'the list holds every listing, linked rows included');
  const l = text(views('listed').area);
  assert.ok(l.includes('อันดับ 1 จาก 41 ทั่วประเทศ · 1 จาก 12 ในกรุงเทพมหานคร') && l.includes('29% ของกรุงเทพมหานคร 7 จาก 24 รายการของกรุงเทพมหานคร') && l.includes('86% ใกล้รถไฟฟ้า 6 จาก 7 รายการที่มีจุดบนแผนที่'));
  const s = text(views('all').station);
  assert.ok(s.includes('สถานีสยาม') && s.includes('4 รายการ') && s.includes('500 ม. รอบสถานี'));
  assert.ok(s.includes('SEA LIFE Bangkok Ocean World') && s.includes('ทะเบียนศูนย์การค้า CityMETER 14 ธ.ค. 2569'), 'a venue point names the venue registry in the provenance');
});

test('every listing says its status; a linked row stands under the row it is linked to with the label and is not added; a network’s sites stand under its entry', () => {
  const {data} = load();
  const by = id => data.rows.find(r => r.id === id);
  // In a list: status on every line, the label on a linked row.
  const list = placeList([by(HELD), by(DUPLICATE), by(BACC)].sort(listOrder)), lt = text(list);
  assert.ok(lt.includes('ผ่านกติกานับ') && lt.includes('รอตรวจ: อาจซ้ำกับรายการอื่น หรือที่อยู่ขัดกัน'));
  assert.ok(lt.includes(`ไม่นับซ้ำ · อาจซ้ำกับ ${by(HELD).name}`), lt);
  assert.equal((list.match(/<li class="is-linked">/g) || []).length, 1);
  assert.ok(list.indexOf(HELD) < list.indexOf(DUPLICATE), 'the linked row stands under the row it is linked to');
  // A possible duplicate: waits, not added, a position the register has not checked.
  const d = placeView(DUPLICATE);
  assert.equal(by(DUPLICATE).additive, false);
  assert.ok(d.t.includes('รอตรวจ') && d.t.includes(`${NOT_ADDED_TH} · อาจซ้ำกับ ${by(HELD).name}`) && d.html.includes(`data-id="${HELD}"`), 'the label and the way to the row it is linked to');
  assert.ok(d.t.includes(UNVERIFIED_TH) && d.t.includes('ตำแหน่งตามที่สารบบต้นทางระบุ · ทะเบียนวิจัยยังไม่ได้เลือกหรือตรวจ · ไม่ใช่ทางเข้า'));
  for (const why of ['อาจซ้ำกับรายการอื่น หรือที่อยู่ขัดกัน', 'มีในสารบบเท่านั้น ยังไม่มีแหล่งหลักยืนยัน', 'ยังไม่ชัดว่าเปิดให้เข้าชมทั่วไป']) assert.ok(d.t.includes(why), `a listing that waits says every reason: ${why}`);
  assert.ok(d.t.includes('ที่มาของตำแหน่ง: museumthailand.com') && !d.html.includes('streetview') && !d.html.includes('terrain-section'), 'no Street View and no building reading at a position that is not verified');
  assert.ok(d.html.includes(`class="cue-shape category-${by(DUPLICATE).series} is-unverified"`), 'the open cue of the group’s own series');
  // The row it is linked to lists it.
  const h = placeView(HELD);
  assert.ok(h.t.includes('รายการที่ทะเบียนผูกกับรายการนี้ 1 รายการ') && h.html.includes(`data-id="${DUPLICATE}"`));
  assert.ok(h.t.includes('รอตรวจ') && h.t.includes('อาจซ้ำกับรายการอื่น หรือที่อยู่ขัดกัน') && h.t.includes('ยังไม่มีจุดบนแผนที่') && h.t.includes('ระบุได้แค่จังหวัด'), 'every reason the register gives, and that the row has no point');
  // Parts under a listing that passes the count rule.
  const rp = placeView(RIPLEY);
  assert.equal(by(RIPLEY).children.length, 11);
  assert.ok(rp.t.includes('รายการที่ทะเบียนผูกกับรายการนี้ 11 รายการ') && rp.t.includes('ผ่านกติกานับของทะเบียน'));
  assert.ok(placeView(PART).t.includes(`${NOT_ADDED_TH} · ส่วนหนึ่งของ ${by(RIPLEY).name}`));
  // A network's entry is the row left out; its site passes the count rule, is added and points back to the entry.
  const n = placeView(NETWORK);
  assert.ok(n.t.includes(`${NOT_ADDED_TH} · ชื่อเครือข่าย · แต่ละแห่งอยู่ในรายการแยก`) && n.t.includes('แต่ละแห่งของเครือข่ายนี้ 1 รายการ') && n.html.includes(`data-id="${SITE}"`));
  const st = placeView(SITE);
  assert.equal(by(SITE).additive, true);
  assert.ok(st.t.includes(`เครือข่าย: ${by(NETWORK).name}`) && !st.t.includes(NOT_ADDED_TH));
});

test('one record: its status, category and district, the nearest stations, its source link, what its point is, and what is around within 1 km', () => {
  const {data} = load();
  const {html, t: w} = placeView(BACC);
  assert.ok(w.includes('รายการในทะเบียนวิจัย · ศิลปะและการออกแบบ') && w.includes('หอศิลปวัฒนธรรมแห่งกรุงเทพมหานคร (BACC)'));
  assert.ok(w.includes('ศิลปะ หอศิลป์ แกลเลอรี') && w.includes('ผ่านกติกานับของทะเบียน') && w.includes('เขตปทุมวัน · กรุงเทพมหานคร'));
  assert.ok(html.includes('ไม่ใช่การยืนยันภาคสนาม'), 'passing the count rule is a status in the register, not a field verification');
  assert.ok(w.includes('สนามกีฬาแห่งชาติ (สีลม) 100 ม.') && !w.includes('กำลังสร้าง'), 'the nearest operating station; a station under construction is named only when it is nearer');
  assert.ok(html.includes('href="https://www.bacc.or.th/about"') && w.includes('bacc.or.th แหล่งหลักของรายการ'), 'the source link of the record, by its host');
  assert.ok(w.includes('จุดอ้างอิงที่ทะเบียนวิจัยเลือกแล้ว จาก OpenStreetMap · ไม่ใช่ทางเข้า') && html.includes('href="https://www.openstreetmap.org/way/48966995"'), 'a point says what it is');
  assert.ok(w.includes('เขต/อำเภอที่จุดของรายการตกอยู่ · ทะเบียนวิจัยยังไม่ได้ตรวจเขต/อำเภอ'), 'the district is this build’s, and says so');
  assert.ok(w.includes(`รอบ ๆ ${meters(NEARBY_RADIUS_M)}`) && w.includes('รายการอื่น 10 รายการ'));
  assert.ok(html.includes('streetview') && html.includes('terrain-section'), 'Street View and the terrain at a reference point the register selected');
  // A venue reference point: the venue is named and linked by id; never Street View, never the building camera's subject.
  const sea = placeView(SEALIFE);
  assert.ok(sea.t.includes('อยู่ใน สยามพารากอน') && sea.html.includes('href="https://montri-th.github.io/shoppingcenter/?e=venue%3ASC-001244"'));
  assert.ok(sea.t.includes('จุดอ้างอิงของศูนย์การค้าที่รายการระบุว่าตั้งอยู่ · ไม่ใช่ตำแหน่งหรือทางเข้าของรายการ') && !sea.html.includes('streetview') && !sea.html.includes('terrain-section'));
  // A listing without a point: in its province, and says so.
  const dib = placeView(DIB);
  assert.ok(dib.t.includes('ยังไม่มีจุดบนแผนที่') && dib.t.includes('ระบุได้แค่จังหวัด') && !dib.t.includes('รอบ ๆ'));
  // Nearby: straight line, never the record itself, nearest first; the rows a total adds, whatever their status.
  const bacc = data.rows.find(r => r.id === BACC);
  const nb = nearbyOf(bacc, data.rows);
  assert.equal(nb.radius, 1000);
  assert.deepEqual(nb.kinds.map(k => [k.kind, k.count]), [['all', 10]]);
  for (const kind of nb.kinds) {
    assert.ok(kind.rows.every(x => x.row.id !== bacc.id && x.m <= 1000 && x.row.additive));
    for (let i = 1; i < kind.rows.length; i++) assert.ok(kind.rows[i - 1].m <= kind.rows[i].m);
  }
});

test('a source or a position whose link is withheld is named by its site, with the reason, and never as a link', () => {
  const {data} = load();
  const why = 'ไม่แสดงลิงก์ เพราะที่อยู่ของหน้านั้นมีข้อมูลติดต่อ';
  const source = data.rows.filter(r => r.sourceSite), point = data.rows.filter(r => r.pointSite);
  assert.deepEqual([source.length, point.length], [2, 1]);
  for (const r of source) {
    const {html, t} = placeView(r.id);
    assert.equal(r.source, '');
    assert.ok(t.includes(`${r.sourceSite} ชื่อเว็บไซต์ของแหล่งที่ทะเบียนอ้าง ${why}`), t.slice(0, 900));
    assert.ok(!t.includes('ไม่มีลิงก์แหล่งแบบ https'), 'withheld is not the same as missing');
    assert.ok(!html.includes(`href="https://${r.sourceSite}`) && !html.includes(`href="https://www.${r.sourceSite}`), `${r.id}: no link to the site`);
  }
  for (const r of point) {
    const {t} = placeView(r.id);
    assert.equal(r.pointRef, '');
    assert.ok(t.includes(`ที่มาของตำแหน่ง: ${r.pointSite} ${why}`), t.slice(0, 900));
  }
  // The one listing whose only source link is not https still says so.
  assert.ok(placeView('ART-POS-af07f70c0d67').t.includes('ไม่มีลิงก์แหล่งแบบ https'));
});

test('on the map an unchecked position is the open variant of its group’s cue: the same shape and series, no other colour', () => {
  const {data} = load();
  const rows = [BACC, SEALIFE, DUPLICATE].map(id => data.rows.find(r => r.id === id));
  const fc = pointCollection(rows);
  assert.deepEqual(fc.features.map(f => [f.properties.k, f.properties.r]), [[BACC, 1], [SEALIFE, 1], [DUPLICATE, 0]], 'r = 0 draws the open icon of the same series');
  assert.equal(fc.features[2].properties.s, data.rows.find(r => r.id === DUPLICATE).series);
  const pins = readFileSync(new URL('../js/pins.js', import.meta.url), 'utf8');
  assert.match(pins, /\['case', \['>', \['get', 'r'\], 0\], \['concat', 'place-cue-', \['to-string', \['get', 's'\]\]\], \['concat', 'place-cue-', \['to-string', \['get', 's'\]\], '-hollow'\]\]/);
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(css, /\.cue-shape\.is-unverified \{ fill: none; stroke: var\(--pin-fill, var\(--text-muted\)\);/, 'the open cue keeps the series colour as its stroke');
  assert.doesNotMatch(css.slice(css.indexOf('Every listing of the register')), /opacity\s*:|rgba\(|color-mix\(/, 'no opacity on a data colour, and no colour of its own');
  assert.equal(UNVERIFIED_TH, 'ตำแหน่งยังไม่ยืนยัน');
  assert.match(cueMarkup(2, {className: 'is-unverified'}), /class="cue-shape category-2 is-unverified"/);
});

test('missing stays missing: a district without a listing says “ยังไม่มี”, never 0; a record without a province stays without', () => {
  const {data, index} = load();
  const ctx = {meta: data.meta, unit: unitWords('listed'), index};
  const listed = filterRows(data.rows, {kind: 'listed'});
  assert.deepEqual(unplacedOf(listed), {noArea: 34, noProvince: 0, total: 34});
  assert.deepEqual(unplacedOf(additiveRows(data.rows)), {noArea: 353, noProvince: 2, total: 355});
  const empty = buildAreaProfile(listed, '1002', index, data.groups, {metric: 'listed', listRows: listed});
  assert.equal(empty.coverageState, 'no_data');
  const html = renderArea(empty, () => '#000', ctx), t = text(html);
  assert.ok(t.includes('ยังไม่มีรายการที่ผ่านกติกานับที่มีจุดในเขตดุสิต') && t.includes('กรุงเทพมหานคร มีอีก 2 รายการที่ระบุได้แค่จังหวัด'), t.slice(0, 400));
  assert.ok(html.includes('<strong class="data-number">—</strong><span>รายการ</span>'), 'the tile shows a dash, not 0');
  assert.doesNotMatch(t, /(^| )0 รายการ/);
  const none = data.rows.find(r => !r.province);
  const nt = placeView(none.id).t;
  assert.ok(nt.includes('ยังไม่ระบุจังหวัด') && nt.includes('แหล่งยังไม่ระบุจังหวัด'), 'a row without a province says so, and why it waits');
});

test('charts: provinces for the country, a province’s districts inside it, area × group, the read’s own breakdown', () => {
  const {data, index} = load();
  assert.deepEqual([chartLevel(''), chartLevel('BKK')], ['province', 'district']);
  const all = scope('all').rows;
  const m = buildChartModel(all, index, data.groups, {metric: 'all', level: 'province'});
  assert.equal(m.areas.length, 20);
  assert.deepEqual([m.totalAreas, m.unplacedValue, m.placedRows], [76, 2, 1206], 'every listing a total adds, by the province its source names');
  for (let i = 1; i < m.areas.length; i++) assert.ok(m.areas[i - 1].value >= m.areas[i].value);
  assert.deepEqual(m.areas.slice(0, 3).map(a => [a.id, a.name, a.value, a.level]), [['BKK', 'กรุงเทพมหานคร', 255, 'province'], ['CMI', 'เชียงใหม่', 81, 'province'], ['CBI', 'ชลบุรี', 41, 'province']]);
  assert.equal(rankProvinces(all).reduce((s, p) => s + p.value, 0), 1206);
  const mx = areaMatrix(m);
  assert.equal(mx.cells.length, 12 * 6, 'six groups');
  for (const a of mx.areas) assert.equal(mx.cells.filter(c => c.areaId === a.id).reduce((s, c) => s + c.value, 0), a.value, 'cells add up to the area');
  const listed = scope('listed').rows;
  const lm = buildChartModel(listed, index, data.groups, {metric: 'listed', level: 'province'});
  assert.deepEqual([lm.totalAreas, lm.unplacedValue, lm.placedRows, lm.areas[0].id, lm.areas[0].value], [31, 0, 100, 'BKK', 24], 'one filter away: the register’s own count');
  const bkk = buildChartModel(scope('listed', {province: 'BKK'}).rows, index, data.groups, {metric: 'listed', level: 'district'});
  assert.deepEqual([bkk.totalAreas, bkk.unplacedValue, bkk.areas[0].name, bkk.areas[0].value], [12, 2, 'ปทุมวัน', 7], 'inside a province: its districts, and the listings placed by province only are said');
  const types = detailRanking(listed, {metric: 'listed'});
  assert.equal(types.kind, 'type');
  assert.equal(types.total, 12, 'twelve of the fifteen categories hold a listing that passes the count rule');
  assert.deepEqual([types.items[0].th, types.items[0].count], ['สวนสัตว์ สัตว์ป่า ช้าง', 21]);
  assert.deepEqual(detailRanking(all, {metric: 'all'}).items.slice(0, 2).map(t => [t.id, t.count]), [['history_culture_community', 711], ['art_gallery', 98]]);
  const reasons = detailRanking(scope('review').list, {metric: 'review', ctypes: data.ctypes});
  assert.deepEqual(reasons.items.slice(0, 3).map(t => [t.id, t.count]), [['access', 973], ['directory', 820], ['duplicate', 485]]);
  assert.deepEqual(Object.keys(DETAIL_VIEW), ['all', 'listed', 'review']);
});

test('breadcrumb follows production: ประเทศไทย › จังหวัด › เขต/อำเภอ with /D/ deep links and no dataset code (production has no such dataset yet)', () => {
  const {index} = load();
  const area = index.byId.get('1007');
  const crumbs = buildBreadcrumb({province: 'BKK', area});
  assert.equal(DATASET, '');
  assert.equal(breadcrumbText(crumbs), 'ประเทศไทย › กรุงเทพมหานคร › เขตปทุมวัน');
  assert.equal(crumbs.at(-1).current, true);
  assert.equal(crumbs[2].href, 'https://landometer.com/v3/citymeter/BKK/D/1007');
  assert.equal(productionHref(crumbs), 'https://landometer.com/v3/citymeter/BKK/D/1007');
  assert.ok(renderBreadcrumb(crumbs).includes('aria-current="location"'));
  assert.equal(productionLink(), 'https://landometer.com/v3/citymeter');
  assert.equal(productionLink({province: 'CMI'}), 'https://landometer.com/v3/citymeter/CMI');
  assert.equal(stationLink({id: 'RAILCAT:BTS_SUKHUMVIT:E4'}), 'https://montri-th.github.io/transit/?station=RAILCAT%3ABTS_SUKHUMVIT%3AE4');
  assert.equal(venueLink({id: 'SC-001244'}), 'https://montri-th.github.io/shoppingcenter/?e=venue%3ASC-001244');
});

test('groups bind to LDS series by stable id with the series shape cue; no star (it would read as a rating)', () => {
  const {data} = load();
  assert.deepEqual(CUES, ['circle', 'square', 'triangle', 'diamond', 'cross', 'star', 'hexagon', 'ring', 'dash', 'plus']);
  assert.ok(!Object.values(GROUP_SERIES).includes(6));
  const series = data.groups.map(g => g.series);
  assert.equal(new Set(series).size, series.length, 'one series per group');
  for (const g of data.groups) { assert.equal(g.series, seriesOf(g.id)); assert.equal(g.series, GROUP_SERIES[g.id]); }
  for (const name of CUES) assert.ok(CUE_PATHS[name].startsWith('M'));
  assert.match(cueMarkup(2), /class="cue-shape category-2".*data-cue="square".*aria-hidden="true"/);
  assert.deepEqual(Object.keys(KIND_PIC), KIND_IDS);
});

test('lists: by group then name, a linked row right under the row it is linked to — deterministic', () => {
  const {data} = load();
  for (const kind of KINDS) {
    const rows = filterRows(data.rows, {kind, province: 'BKK'}).sort(listOrder);
    assert.ok(rows.length > 10);
    assert.deepEqual([...rows].reverse().sort(listOrder).map(r => r.id), rows.map(r => r.id), `${kind}: deterministic`);
    for (let i = 1; i < rows.length; i++) assert.ok((rows[i - 1].parent || rows[i - 1]).group <= (rows[i].parent || rows[i]).group, `${kind}: by the group of the row a family stands under`);
  }
});

test('Google actions: public names and points only, https, the question of the view; Street View only at a reference point the register selected', () => {
  const {data} = load();
  const bacc = data.rows.find(r => r.id === BACC), sea = data.rows.find(r => r.id === SEALIFE);
  const acts = contextActions({kind: 'place', row: bacc, area: {place: 'เขตปทุมวัน', province: 'กรุงเทพมหานคร'}, point: {lat: bacc.latitude, lon: bacc.longitude, role: 'point'}});
  assert.deepEqual(acts.map(a => a.id), ['ai', 'maps', 'streetview']);
  assert.ok(acts.every(a => a.href.startsWith('https://www.google.com/')));
  const ref = contextActions({kind: 'place', row: sea, area: {place: 'เขตปทุมวัน', province: 'กรุงเทพมหานคร'}, point: {lat: sea.latitude, lon: sea.longitude, role: 'reference'}});
  assert.ok(!ref.some(a => a.id === 'streetview'), 'no Street View at a venue’s reference point or at a position that is not verified');
  for (const list of [acts, ref, contextActions({kind: 'area', area: {place: 'เขตพระนคร', province: 'กรุงเทพมหานคร'}}), contextActions({kind: 'overview', province: 'เชียงใหม่'})]) {
    const ai = list.find(a => a.id === 'ai');
    assert.ok(ai, 'every view asks Google AI');
    assert.match(ai.href, /^https:\/\/www\.google\.com\/search\?q=[^&]+$/, 'a plain search, the question only');
  }
  assert.ok(![...acts, ...ref].some(a => a.href.includes(bacc.id) || a.href.includes(sea.id)), 'no internal id leaves the page');
  assert.ok(contextActions({kind: 'overview'}, 'en').find(a => a.id === 'ai').href.includes('museums'), 'an English page asks in English');
});

test('filter chips escape user text, name the filters and offer one clear-all', () => {
  const html = renderFilterChips({search: '<b>หอศิลป์</b>', group: 'art', type: 'art_gallery', province: 'CMI'},
    {group: {art: 'ศิลปะและการออกแบบ'}, type: {art_gallery: 'ศิลปะ หอศิลป์ แกลเลอรี'}, province: {CMI: 'เชียงใหม่'}});
  assert.ok(!html.includes('<b>'));
  for (const w of ['ศิลปะและการออกแบบ', 'ศิลปะ หอศิลป์ แกลเลอรี', 'เชียงใหม่']) assert.ok(text(html).includes(w), w);
  assert.equal((html.match(/data-id="all"/g) || []).length, 1);
});

test('shares print whole percentages; a non-zero part never prints as 0%; the sources a view shows travel in its provenance', () => {
  assert.equal(pct(6, 21), '29%');
  assert.equal(pct(1, 352), '<1%');
  assert.equal(pct(0, 10), '0%');
  assert.equal(pct(3, 0), '—');
  assert.deepEqual([meters(84), meters(1291), meters(2000)], ['80 ม.', '1.3 กม.', '2 กม.']);
  assert.equal(thaiDate('2026-11-08'), '8 พ.ย. 2569');
  const meta = {asOf: '2026-11-08', readOn: '2026-12-24', point: {readOn: '2026-11-29'}, context: {rail: {asOf: '2026-10-31'}, venues: {asOf: '2026-12-14'}}};
  const p = text(provenance({meta, unit: unitWords('all'), trendSource: 'คนในทะเบียน: ทะเบียนราษฎร (CityMETER production) ผ่าน CityMETER Administrative Area อ่าน 13 ธ.ค. 2569'}, 'x', {rail: true, points: true, raw: true, venue: true}));
  for (const w of ['CityMETER Transit 31 ต.ค. 2569', 'จุดอ้างอิง OpenStreetMap 29 พ.ย. 2569', 'ตำแหน่งยังไม่ยืนยัน: ตามที่สารบบต้นทางระบุ', 'ทะเบียนศูนย์การค้า CityMETER 14 ธ.ค. 2569', 'คนในทะเบียน: ทะเบียนราษฎร']) assert.ok(p.includes(w), w);
  const bare = text(provenance({meta, unit: unitWords('all')}, 'x'));
  assert.ok(!bare.includes('Transit') && !bare.includes('ตำแหน่งยังไม่ยืนยัน'), 'a source the view does not show is not named');
  const rounds = {...meta, checkedFrom: '2026-11-08', checkedOn: '2026-12-25'};
  assert.ok(text(provenance({meta: rounds, unit: unitWords('all')}, 'x')).includes('ตรวจแหล่ง 8 พ.ย. – 25 ธ.ค. 2569'), 'the days of the rounds');
  assert.ok(text(provenance({meta: rounds, unit: unitWords('all')}, 'x', {checked: '2026-12-25'})).includes('ตรวจแหล่ง 25 ธ.ค. 2569'), 'one listing: its own day');
});
