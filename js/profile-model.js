/**
 * Reading-panel view models. Pure: no DOM, no map.
 *
 * Every profile reads `scopeRows` (filters before any area selection, one read of the register) so ranks and comparisons
 * keep the whole selection as reference. A row is one publishable listing of the research master; the measure is
 * listings of the read the reader chose (every listing, the ones that pass the count rule, the ones that wait).
 *
 * Totals and lists (owner ruling of 2026-12-24, DATA_METHOD.md §2): `scopeRows` holds the rows a total adds; `listRows`
 * holds every listing of the same selection, the ones the master links to another published listing included (a
 * possible duplicate, a part, a network entry). Numbers come from the first, lists from the second, and a linked row
 * stands right under the row it is linked to (listOrder).
 *
 * Points are of three kinds (row.point) and are never upgraded; district membership is decided at build time from the
 * point (row.admin says how).
 *
 * Distances (round a record, round a station) are straight lines between reference points, computed here from the
 * published coordinates; they are not walking routes, travel times or catchments.
 */
import {mixOf, hasPoint, valueOf, rowValue, railShare, typesOf, statusOf} from './model.js';
import {summarizeAreas, byMetric, levelWords} from './areas.js';

const COLLATOR = new Intl.Collator('th');
const plainOrder = (a, b) => (a.group - b.group) || COLLATOR.compare(a.name, b.name) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
/**
 * Lists: by group, then name — the order a reader scans a list by; a row the master links to another row (row.parent)
 * stands right under that row, wherever its own name would put it. Stable by id last.
 */
export const listOrder = (a, b) => {
  const ha = a.parent || a, hb = b.parent || b;
  if (ha !== hb) return plainOrder(ha, hb);
  if (a === b) return 0;
  if (a === ha) return -1;
  if (b === hb) return 1;
  return plainOrder(a, b);
};

/** The breakdown of a read: its categories; for the rows that wait, the master's reasons. */
const breakdown = (rows, metric, ctypes, limit = 8) => typesOf(rows, {limit, ctypes, reasons: metric === 'review'});
/** The reasons of the rows of a selection that wait for a check (a row can carry several). */
const reasonsOf = (rows, ctypes, limit = 10) => typesOf(rows.filter(r => r.kind === 'review'), {limit, ctypes, reasons: true});
/** Points of a selection by kind: {points, own, cited, raw, venue} (js/model.js: own · cited · raw “ตำแหน่งยังไม่ยืนยัน” · venue). */
export function pointKinds(rows) {
  const out = {points: 0, own: 0, cited: 0, raw: 0, venue: 0};
  for (const r of rows) if (hasPoint(r)) { out.points++; if (out[r.point] !== undefined) out[r.point]++; }
  return out;
}

export function distanceM(lat1, lon1, lat2, lon2) {
  const R = 6371008.8, rad = Math.PI / 180;
  const p1 = lat1 * rad, p2 = lat2 * rad, dp = (lat2 - lat1) * rad, dl = (lon2 - lon1) * rad;
  const h = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Districts of a selection ranked by the measure (ties: name). */
export function rankAreas(rows, index, {province = '', metric = 'all'} = {}) {
  return summarizeAreas(rows, index, {province}).map(a => ({...a, value: valueOf(a, metric)})).sort(byMetric(metric));
}

/** Rows of the selection that no district holds, by reason (rows are never placed by name). */
export function unplacedOf(rows) {
  let noArea = 0, noProvince = 0;
  for (const r of rows) {
    if (r.area) continue;
    if (r.province) noArea++;
    else noProvince++;
  }
  return {noArea, noProvince, total: noArea + noProvince};
}

const sum = (rows, metric) => rows.reduce((s, r) => s + rowValue(r, metric), 0);

export function buildOverview(scopeRows, index, {province = '', groups = [], ctypes = [], metric = 'all', listRows = scopeRows} = {}) {
  return {ranking: rankAreas(scopeRows, index, {province, metric}), unplaced: unplacedOf(scopeRows),
    // Categories are a composition of what a total adds; the reasons the listings wait for (the breakdown of the review
    // read) describe every listing of the selection, as the statuses do: they add up to the headline, linked rows included.
    mix: mixOf(scopeRows, groups), types: metric === 'review' ? breakdown(listRows, metric, ctypes, 10) : breakdown(scopeRows, metric, ctypes, 8),
    status: statusOf(listRows), reasons: metric === 'all' ? reasonsOf(listRows, ctypes) : [],
    count: scopeRows.length, listings: listRows.length, linked: listRows.length - scopeRows.length,
    noProvince: listRows.filter(r => !r.province).length,
    ...pointKinds(scopeRows), rail: railShare(scopeRows, metric)};
}

/**
 * EVID-05 state of a selection: the dataset is a bounded research subset, so a district with no record is not covered
 * yet (no_data) — never a measured zero.
 */
const selectionState = count => (count ? 'measured' : 'no_data');

/**
 * Stations whose 500 m straight-line radius holds the most of the measure among `rows` (each row counted at its
 * nearest operating station only, so the list never adds a row twice).
 */
export function stationsOf(rows, metric = 'all', m = 500, limit = 6) {
  const by = new Map();
  for (const r of rows) {
    if (!r.rail || r.rail.m > m) continue;
    const s = r.rail.station, e = by.get(s.id) || {station: s, count: 0, value: 0};
    e.count++; e.value += rowValue(r, metric); by.set(s.id, e);
  }
  return [...by.values()].sort((a, b) => b.value - a.value || COLLATOR.compare(a.station.name, b.station.name)).slice(0, limit);
}

export function buildAreaProfile(scopeRows, areaId, index, groups, {metric = 'all', ctypes = [], listRows = scopeRows} = {}) {
  const area = index.byId.get(areaId);
  if (!area) return null;
  const ranking = rankAreas(scopeRows, index, {metric});
  const inProvince = ranking.filter(a => a.province === area.province);
  const mine = scopeRows.filter(r => r.area === areaId);
  // Every listing whose point stands in the district: the ones a total adds and the ones linked to another listing.
  const shown = listRows.filter(r => r.area === areaId);
  // Share of the province's whole total in the scope (placed rows and rows placed only at province level).
  const provinceRows = scopeRows.filter(r => r.province === area.province);
  const pos = ranking.findIndex(a => a.id === areaId);
  const posProvince = inProvince.findIndex(a => a.id === areaId);
  const value = sum(mine, metric), provinceValue = sum(provinceRows, metric);
  return {
    area, words: levelWords(area.province), metric, value, count: mine.length,
    km2: area.km2, coverageState: selectionState(mine.length), scopeCount: scopeRows.length,
    rank: pos >= 0 && value > 0 ? pos + 1 : null, rankOf: ranking.filter(a => a.value > 0).length,
    rankProvince: posProvince >= 0 && value > 0 ? posProvince + 1 : null, rankProvinceOf: inProvince.filter(a => a.value > 0).length,
    provinceValue, share: provinceValue ? (value / provinceValue) * 100 : null,
    provinceCount: provinceRows.length, provinceUnplaced: provinceRows.filter(r => !r.area).length,
    ...pointKinds(mine), ...mixOf(mine, groups), types: breakdown(metric === 'review' ? shown : mine, metric, ctypes),
    status: statusOf(shown), reasons: metric === 'all' ? reasonsOf(shown, ctypes, 6) : [],
    rail: railShare(mine, metric), stations: stationsOf(mine, metric),
    rows: [...shown].sort(listOrder), listings: shown.length, linked: shown.length - mine.length,
  };
}

/**
 * A building the map draws, with the rows whose points fall inside it (building-join.js):
 * sel = {key, kind: 'osm', rows, height}. Not a venue: no name.
 */
export function buildBuildingProfile(sel, index, groups, {metric = 'all'} = {}) {
  if (!sel?.rows?.length) return null;
  const rows = [...sel.rows].sort(listOrder);
  const area = index.byId.get(rows[0].area) || null;
  const areaIds = [...new Set(rows.map(r => r.area))];
  return {key: sel.key, kind: sel.kind || 'osm', heightFrom: sel.heightFrom || '', rows, count: rows.length,
    area, areaCount: areaIds.length, words: levelWords(rows[0].province), height: Number.isFinite(sel.height) ? sel.height : null,
    ...mixOf(rows, groups)};
}

/** Radius (m) of “รอบ ๆ” in a listing's panel: the other listings within this straight-line distance. */
export const NEARBY_RADIUS_M = 1000;
export const NEARBY_LIMIT = 3;
/** Listings sharing the listing's point (one venue, one reference point) listed in its panel. */
export const SAME_POINT_LIMIT = 8;

/** One block: every listing that carries a point (of whichever kind) and that a total adds. */
export const NEARBY_KINDS = Object.freeze(['all']);

/**
 * Round a listing: the other listings whose points lie within `radius` in a straight line of its point, nearest first
 * — the count and the nearest few. Reads every row of the dataset a total adds (`allRows`; a row linked to another row
 * is read under that row, and the listing's own linked rows are never its neighbours), so it does not move with the
 * filters. Rows at the very same point are counted here and also listed apart (samePoint). A straight line between two
 * points, some of them not verified: never a walking route.
 */
export function nearbyOf(row, allRows, {radius = NEARBY_RADIUS_M, limit = NEARBY_LIMIT} = {}) {
  if (!hasPoint(row)) return null;
  const dLat = radius / 110574, dLon = radius / (111320 * Math.cos((row.latitude * Math.PI) / 180));
  const near = [], samePoint = [];
  for (const r of allRows) {
    if (r === row || !hasPoint(r)) continue;
    if (Math.abs(r.latitude - row.latitude) > dLat || Math.abs(r.longitude - row.longitude) > dLon) continue;
    const same = r.latitude === row.latitude && r.longitude === row.longitude;
    // Every listing on the very same point is listed apart, linked rows included; a total's rows make the neighbours.
    if (same) samePoint.push(r);
    if (r.additive === false || r === row.parent || r.parent === row) continue;
    const m = distanceM(row.latitude, row.longitude, r.latitude, r.longitude);
    if (m <= radius) near.push({row: r, m});
  }
  near.sort((a, b) => a.m - b.m || listOrder(a.row, b.row));
  return {radius, kinds: [{kind: 'all', count: near.length, rows: near.slice(0, limit)}],
    samePoint: samePoint.sort(listOrder).slice(0, SAME_POINT_LIMIT), samePointCount: samePoint.length};
}

/** A listing's panel: its district, the listings round it, the row it is linked to and the rows linked to it. */
export function buildPlaceDetail(row, {scopeRows, allRows, index, groups, building = null}) {
  if (!row) return null;
  const area = row.area ? index.byId.get(row.area) || null : null;
  const sameArea = row.area ? scopeRows.filter(r => r.area === row.area && r.id !== row.id) : [];
  return {row, area, words: levelWords(row.province), group: groups[row.group], building,
    nearby: nearbyOf(row, allRows),
    parent: row.parent || null, children: [...(row.children || [])].sort(plainOrder),
    sameArea: {count: sameArea.length}};
}

export const STATION_RADIUS_M = 500;

/**
 * A rail station of CityMETER · Transit and the records whose points lie within STATION_RADIUS_M of its reference
 * point (straight line; a record near two stations is listed at both — this view never adds stations together).
 */
export function buildStationProfile(station, {scopeRows, groups, radius = STATION_RADIUS_M, metric = 'all', listRows = scopeRows}) {
  if (!station) return null;
  const rows = [];
  const dLat = radius / 110574, dLon = radius / (111320 * Math.cos((station.lat * Math.PI) / 180));
  for (const r of listRows) {
    if (!hasPoint(r) || Math.abs(r.latitude - station.lat) > dLat || Math.abs(r.longitude - station.lon) > dLon) continue;
    const m = distanceM(station.lat, station.lon, r.latitude, r.longitude);
    if (m <= radius) rows.push({row: r, m});
  }
  rows.sort((a, b) => a.m - b.m || listOrder(a.row, b.row));
  // The list holds every listing round the station; the numbers add only the rows a total adds.
  const list = rows.map(x => x.row), added = list.filter(r => r.additive !== false);
  return {station, radius, metric, count: added.length, value: sum(added, metric), listings: list.length, linked: list.length - added.length,
    ...pointKinds(added), status: statusOf(list), ...mixOf(added, groups), rows: list, distance: new Map(rows.map(x => [x.row.id, x.m]))};
}
