/**
 * Dataset vocabulary, decoding, shared filter and summary helpers.
 *
 * Rows are the publishable rows of “CityMETER Arts and Edutainment Thailand — Research Master”
 * (data/arts-edutainment.json, built by scripts/build-data.py from what scripts/dataset.json declares). Nothing here
 * merges, moves or mutates a row.
 *
 * One register, read three ways (a contract, see DATA_METHOD.md §2). Every publishable listing is shown, at the owner's
 * request, with its status in the register:
 *   all (default) — every listing of the research master (“รายการ”)
 *   listed        — the listings that pass the master's own count rule: an independently visitable place that its own
 *                   primary source lists, in the scope the master has checked
 *   review        — the listings that wait for a check, each with the master's reasons
 * A listing is a source observation: never a field-verified place. Each read is a count of listings (LDS `count`): not
 * visitors, not capacity, not a ranking of quality. A province, a district or a group without a listing is not covered
 * yet — never a measured zero.
 *
 * Area totals: a listing the master links to another published listing — a possible duplicate of it, a part of it, or
 * the entry of a network whose sites are listed themselves — stays visible under that label and is not added into a
 * total (row.additive false, row.relation, row.parent): adding it would count one place twice. `additiveRows` gives the
 * rows a total adds.
 *
 * Area = the เขต/อำเภอ (DISTRICT) of CityMETER production that holds the row's point (row.admin: point · near ·
 * province). The province is always the one the source names. A point is one of three kinds (row.point): `own` — a
 * reference point the master selected · `raw` — a position a source directory publishes and the master has not checked
 * (“ตำแหน่งยังไม่ยืนยัน”) · `venue` — the reference point of the retail venue the listing stands in.
 */
import {seriesOf} from './cues.js';

/** The three reads of the register, in the order of the switch; `all` is the default. */
export const KIND_IDS = Object.freeze(['all', 'listed', 'review']);
export const METRICS = Object.freeze({
  all: Object.freeze({id: 'all', one: 'รายการ', label: 'รายการในทะเบียนวิจัย', short: 'ทุกรายการ', subject: 'รายการ', per: 'รายการ', item: 'รายการ'}),
  listed: Object.freeze({id: 'listed', one: 'รายการ', label: 'รายการที่ผ่านกติกานับ', short: 'ผ่านกติกานับ', subject: 'รายการที่ผ่านกติกานับ', per: 'รายการ', item: 'รายการที่ผ่านกติกานับ'}),
  review: Object.freeze({id: 'review', one: 'รายการ', label: 'รายการรอตรวจ', short: 'รอตรวจ', subject: 'รายการรอตรวจ', per: 'รายการ', item: 'รายการรอตรวจ'}),
});
export const DEFAULT_METRIC = 'all';
/** A listing's status in the register, as the page says it (row.kind): it passes the count rule, or it waits for a check. */
export const STATUS_TH = Object.freeze({listed: 'ผ่านกติกานับของทะเบียน', review: 'รอตรวจ'});
/** What the master links a listing to (row.relation), as the page says it; such a listing is not added into an area total. */
export const RELATION_TH = Object.freeze({
  same: 'ที่เดียวกับ',
  duplicate: 'อาจซ้ำกับ',
  part: 'ส่วนหนึ่งของ',
  network: 'ชื่อเครือข่าย · แต่ละแห่งอยู่ในรายการแยก',
});
export const NOT_ADDED_TH = 'ไม่นับซ้ำในยอดพื้นที่';
/** The label of a position the register has not checked (row.point === 'raw'). */
export const UNVERIFIED_TH = 'ตำแหน่งยังไม่ยืนยัน';
export const metricOf = id => METRICS[id] || METRICS[DEFAULT_METRIC];
/** Unit words for a measure. */
export const unitWords = (metric = DEFAULT_METRIC) => ({...metricOf(metric), mode: metricOf(metric).id});

/**
 * Symbol size on the map: one size for every record (the data carries no size); the symbol grows with the zoom only.
 * PIN_SCALE gives the radius (px) by zoom; the legend and the HTML pins use the same numbers.
 */
export const PIN_SCALE = Object.freeze([[6, 1.6], [8, 2.2], [10, 3.0], [12, 4.0], [14, 5.4], [16, 6.4], [18, 7.0]]);
export const PIN_MIN_RADIUS = 1.6;
export function pinK(zoom) {
  const s = PIN_SCALE;
  if (!(zoom > s[0][0])) return s[0][1];
  for (let i = 1; i < s.length; i++) if (zoom <= s[i][0]) return s[i - 1][1] + (s[i][1] - s[i - 1][1]) * (zoom - s[i - 1][0]) / (s[i][0] - s[i - 1][0]);
  return s.at(-1)[1];
}
/** Symbol radius in px at a zoom (the first argument is kept for the shared pin code: every record is one size). */
export const pinRadius = (_row, zoom) => Math.max(PIN_MIN_RADIUS, pinK(zoom));
/** The same size as a MapLibre expression: min(cap, `factor` × radius) + `add` px (zoom stays the top-level input). */
export function pinSizeExpression(factor = 1, add = 0, cap = 1e6) {
  const at = k => ['+', add, ['min', cap, ['*', factor, Math.max(PIN_MIN_RADIUS, k)]]];
  return ['interpolate', ['linear'], ['zoom'], ...PIN_SCALE.flatMap(([z, k]) => [z, at(k)])];
}
/** Size class kept for HTML pins and lists: every record is one size. */
export const pinSizeOf = () => 1;

/** The value a row adds to a total: one listing — nothing when the master links it to another published listing. */
export const rowValue = r => (r && r.additive === false ? 0 : 1);
/** The rows an area total adds (see the header): every listing but the ones linked to another published listing. */
export const additiveRows = rows => rows.filter(r => r.additive !== false);
/** The value of an aggregate ({count}) under a measure. */
export const valueOf = a => a?.count || 0;

/** Every province of the production base info, keyed by the production route code (/v3/citymeter/{code}). */
let PROVINCE_LIST = [];
export function setProvinces(list) { PROVINCE_LIST = Object.freeze((list || []).map(p => Object.freeze({code: p.id, dopa: p.code, th: p.name, en: p.nameEn}))); }
export const provinces = () => PROVINCE_LIST;
export const provinceByCode = code => PROVINCE_LIST.find(p => p.code === String(code || '').toUpperCase()) || null;
/** Accept a production code (BKK), a DOPA code (10) or an English/Thai name; returns the production code or ''. */
export const provinceCodeFrom = value => {
  const v = String(value || '').trim();
  const p = PROVINCE_LIST.find(x => x.code === v.toUpperCase() || x.dopa === v || x.en.toLowerCase() === v.toLowerCase() || x.th === v);
  return p ? p.code : '';
};

/** A usable coordinate inside Thailand's bounding box (never invented). */
export const hasPoint = r => Number.isFinite(r?.latitude) && Number.isFinite(r?.longitude) &&
  r.latitude >= 5 && r.latitude <= 21 && r.longitude >= 97 && r.longitude <= 106;
/**
 * A row whose point is its own site's reference point (`own`: an OpenStreetMap element the master matched to the listing;
 * `cited`: a point the agency, the place or the directory publishes and the master checked against the listing): it
 * is looked at like a building. A position the master has not checked, and a venue reference point (the centre the
 * listing stands in), are never joined to a building: they open on the ground round them.
 */
export const ownPoint = r => hasPoint(r) && (r.point === 'own' || r.point === 'cited');
/** A point the register has not checked: drawn as an open symbol and named “ตำแหน่งยังไม่ยืนยัน”. */
export const unverifiedPoint = r => hasPoint(r) && r.point === 'raw';

const lower = v => String(v || '').toLocaleLowerCase('th-TH');
/**
 * Source names sometimes hold HTML entities; the screen reads the character. A name can also begin with a Thai vowel
 * or tone mark typed before the keyboard was switched: a mark with no letter under it cannot be read, so it is left off
 * the screen. The data file keeps the source's spelling; correct it in the source.
 */
const plain = v => String(v || '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/^[ัิ-ฺ็-๎​-‍﻿]+/, '');

/** The line under a record's name: its English name when the source gives one that differs. '' when there is none. */
export const subName = r => (r?.nameEn && r.nameEn !== r.name ? r.nameEn : '');

/**
 * Decode data/arts-edutainment.json into row objects plus dictionaries.
 * `index` is the area index (js/areas.js#buildAreaIndex): every placed district code must exist there.
 */
export function decodeDataset(json, index, only = null) {
  if (!json?.cols || !Array.isArray(json.cols.key)) throw new Error('Invalid arts and edutainment dataset');
  const c = json.cols, n = c.key.length, V = json.vocab || {};
  const kinds = (json.kinds || []).map((k, i) => ({...k, index: i}));
  const groups = (json.groups || []).map((g, i) => ({...g, index: i, series: seriesOf(g.id), short: g.short || g.th}));
  const types = (json.types || []).map((t, i) => ({...t, index: i}));
  // The master's reasons for holding a row (a row can carry several): one bit each, in the order of the file.
  const ctypes = (json.reasons || []).map((t, i) => ({...t, bit: 1 << i, index: i}));
  const texts = json.texts || [], links = json.links || [], refs = json.refs || [];
  const venues = (json.venues || []).map((v, i) => ({...v, index: i}));
  const stations = (json.stations || []).map((s, i) => ({...s, index: i}));
  const twins = json.twins || {}, stacks = json.stacks || {};
  // Rows whose link is not published because its address carries a contact detail: {row id: {source, point}} = the site's name.
  const siteOnly = json.siteOnly || {};
  const rows = [], at = new Map();
  let dropped = 0;
  for (const i of only || Array(n).keys()) { // `only`: the rows a part has brought (js/shell/parts.js)
    const area = c.district[i] >= 0 ? json.districts[c.district[i]] : '';
    const province = c.province[i] >= 0 ? json.provinces[c.province[i]] : '';
    if (area && !index?.byId.has(area)) { dropped++; continue; }
    const kind = kinds[c.kind[i]];
    const group = groups[c.group[i]] || groups.at(-1);
    const type = c.type[i] >= 0 ? types[c.type[i]] : null;
    const ct = c.ctype[i] || 0;
    const lat = c.lat[i], lon = c.lon[i];
    const venue = c.venue[i] >= 0 ? venues[c.venue[i]] : null;
    const row = {
      id: c.key[i], name: plain(c.name[i]), nameEn: '', index: i,
      kind: kind.id, kindIndex: kind.index,
      group: group.index, groupId: group.id, series: group.series,
      type: type ? type.th : '', typeId: type ? type.id : '',
      ctypes: ctypes.filter(t => ct & t.bit).map(t => t.id),
      // The first reason in the file's order (its priority): the one a list shows under a held row.
      reason: ctypes.find(t => ct & t.bit)?.th || '',
      area, province, admin: V.admin?.[c.admin[i]] || 'province',
      longitude: Number.isFinite(lon) ? lon : null, latitude: Number.isFinite(lat) ? lat : null,
      point: V.point?.[c.point[i]] || '',
      venue, place: c.place[i] >= 0 ? texts[c.place[i]] || '' : '',
      source: c.src[i] >= 0 ? links[c.src[i]] || '' : '', pointRef: c.ref[i] >= 0 ? refs[c.ref[i]] || '' : '',
      sourceSite: siteOnly[c.key[i]]?.source || '', pointSite: siteOnly[c.key[i]]?.point || '',
      // The day the register last checked this row's evidence (it checks in rounds; every row keeps its own day).
      checkedOn: json.meta?.checkedDays?.[c.checked?.[i]]?.day || json.meta?.checkedOn || '',
      rail: c.rail[i] >= 0 ? {station: stations[c.rail[i]], m: c.railM[i]} : null,
      railNext: c.rail2[i] >= 0 ? {station: stations[c.rail2[i]], m: c.rail2M[i]} : null,
      twins: twins[String(i)] || 0, stack: stacks[String(i)] || 0,
      // What the master links the row to (see the header): '' · duplicate · part · network; a linked row is not added.
      // `parent` is the row it stands under in a list: the row a possible duplicate or a part is linked to, or — for a
      // site that is added itself — the entry of its network.
      additive: c.add ? c.add[i] !== 0 : true, relation: V.rel?.[c.rel?.[i] || 0] || '', parentIndex: c.parent ? c.parent[i] : -1,
      parent: null, children: [],
      importance: 0,
    };
    const a = area ? index.byId.get(area) : null;
    const p = province ? PROVINCE_LIST.find(x => x.code === province) : null;
    row.haystack = lower([row.name, a?.name, a?.nameEn, p?.th, p?.en, group.th, group.en, row.type, type?.en, row.place, venue?.name, venue?.nameEn, row.reason].filter(Boolean).join(' '));
    rows.push(row);
    at.set(i, row);
  }
  // The row a linked row is listed under, and the rows listed under a row (ids of the file, never names).
  for (const row of rows) {
    const parent = row.parentIndex >= 0 ? at.get(row.parentIndex) || null : null;
    if (parent) { row.parent = parent; parent.children.push(row); }
  }
  return {meta: json.meta || {}, rows, kinds, groups, types, ctypes, venues, stations, dropped};
}

/** The groups of an account: the same six groups read both accounts. */
export const groupsOf = groups => groups;

/**
 * Shared filter used by map, counters, charts, panel and table.
 * f = {kind, search, group, type, province}: `kind` is the read of the register (`all`: every listing · `listed` ·
 * `review`); `type` is a category id or a review reason id.
 * Area selection and area focus are applied by the caller (row scopes, see app.js).
 */
export function filterRows(rows, f = {}) {
  // Every word of the search, anywhere in the record's name, group, category, place text or area.
  const terms = lower(f.search).trim().split(/\s+/).filter(Boolean);
  return rows.filter(r => {
    if (f.kind && f.kind !== 'all' && r.kind !== f.kind) return false;
    if (f.group && r.groupId !== f.group) return false;
    if (f.type && r.typeId !== f.type && !r.ctypes.includes(f.type)) return false;
    if (f.province && r.province !== f.province) return false;
    return terms.every(t => r.haystack.includes(t));
  });
}

/** Totals for a selection: listings, how many pass the count rule and how many wait, points by kind, placement. */
export function summarize(rows) {
  let points = 0, placed = 0, provinced = 0, listed = 0, review = 0, own = 0, cited = 0, raw = 0, venue = 0;
  const areas = new Set(), provinces = new Set(), groups = new Set();
  for (const r of rows) {
    if (r.kind === 'listed') listed++; else review++;
    if (hasPoint(r)) { points++; if (r.point === 'own') own++; else if (r.point === 'cited') cited++; else if (r.point === 'raw') raw++; else if (r.point === 'venue') venue++; }
    if (r.area) { placed++; areas.add(r.area); }
    if (r.province) { provinced++; provinces.add(r.province); }
    groups.add(r.groupId);
  }
  return {count: rows.length, listed, review, points, own, cited, raw, venue, placed, provinced, areas: areas.size, provinces: provinces.size, groups: groups.size};
}

/** How a selection of listings reads by status: [{id, th, count}] — passes the count rule, then waits for a check. */
export function statusOf(rows) {
  let listed = 0;
  for (const r of rows) if (r.kind === 'listed') listed++;
  return [{id: 'listed', th: STATUS_TH.listed, count: listed}, {id: 'review', th: STATUS_TH.review, count: rows.length - listed}];
}

/** Records per group for a selection (every group listed, zero kept). */
export function mixOf(rows, groups) {
  const byGroup = groups.map(g => ({id: g.id, index: g.index, series: g.series, th: g.th, short: g.short, source: g.source, count: 0}));
  const at = new Map(groups.map((g, i) => [g.index, i]));
  for (const r of rows) { const i = at.get(r.group); if (i !== undefined) byGroup[i].count++; }
  return {byGroup};
}

/**
 * The breakdown of a selection, most listings first: its categories, or the reasons the master gives for the rows that
 * wait (`reasons`: a row can carry several, so the bars can add up to more than the rows).
 */
export function typesOf(rows, {limit = 8, ctypes = [], reasons = false} = {}) {
  const m = new Map();
  for (const r of rows) {
    if (reasons) for (const t of r.ctypes) { const ct = ctypes.find(x => x.id === t); m.set(t, {id: t, th: ct?.th || t, count: (m.get(t)?.count || 0) + 1}); }
    else if (r.type) m.set(r.typeId, {id: r.typeId, th: r.type, count: (m.get(r.typeId)?.count || 0) + 1});
  }
  return [...m.values()].sort((a, b) => b.count - a.count || a.th.localeCompare(b.th, 'th')).slice(0, limit);
}

/** Share of the measure that lies within `m` metres (straight line) of an operating rail station; rows with a point only. */
export function railShare(rows, _metric = DEFAULT_METRIC, m = 500) {
  let within = 0, base = 0, noPoint = 0;
  for (const r of rows) {
    if (!hasPoint(r)) { noPoint++; continue; }
    base++;
    if (r.rail && r.rail.m <= m) within++;
  }
  return {within, base, noPoint, share: base ? (within / base) * 100 : null};
}

export const safeURL = value => {
  try { const u = new URL(value); return u.protocol === 'https:' && !/(^|\.)github(usercontent)?\.com$/.test(u.hostname) ? u.href : ''; }
  catch { return ''; }
};

/**
 * CityMETER production deep links (route scheme observed in the production bundle). Production has no dataset of this
 * kind yet, so the link opens the same area without a dataset code.
 */
export const PRODUCTION = 'https://landometer.com/v3/citymeter';
export function productionLink({province = '', area = ''} = {}) {
  if (!province) return PRODUCTION;
  if (area) return `${PRODUCTION}/${province}/D/${area}`;
  return `${PRODUCTION}/${province}`;
}
/** CityMETER sibling demos linked by registry id. */
export const TRANSIT_SITE = 'https://montri-th.github.io/transit/';
export const SHOPPING_SITE = 'https://montri-th.github.io/shoppingcenter/';
export const stationLink = s => (s?.id ? `${TRANSIT_SITE}?station=${encodeURIComponent(s.id)}` : '');
/** The retail venue a place stands in, in CityMETER · Shopping Center (by its registry id). */
export const venueLink = v => (v?.id ? `${SHOPPING_SITE}?e=${encodeURIComponent(`venue:${v.id}`)}` : '');
