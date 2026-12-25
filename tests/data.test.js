/**
 * The built data against the research master's export and the page's own vocabulary:
 *   register   every publishable listing is in the file and in the default read, each with its status in the register:
 *              it passes the master's count rule, or it waits for a check and says why (shown in full at the owner's
 *              request, 2026-12-24)
 *   totals     a listing the master links to another published listing — a possible duplicate, a part, a network entry
 *              — is visible under that label and is not added into an area total
 *   rights     rows that carry material of a source with rights conditions are in no file: the file holds the other
 *              rows only, and says how many were withheld
 *   minimal    a row is identity, location, status and a source link — no telephone, address, e-mail, note or prose
 *   points     every point the master records, inside the row's province: the ones it selected, the ones it has not
 *              checked (“position not verified”), and the reference point of a retail venue; never a point it marks wrong
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {join} from 'node:path';
import {load, readJSON, readBytes, frameFiles, ROOT} from './helpers.js';
import {hasPoint, ownPoint, unverifiedPoint, filterRows, summarize, rowValue, additiveRows, statusOf, unitWords, METRICS, KIND_IDS, DEFAULT_METRIC, STATUS_TH, RELATION_TH, typesOf, venueLink, productionLink} from '../js/model.js';
import {distanceM, listOrder} from '../js/profile-model.js';

const THAILAND = {minLon: 97.3, maxLon: 105.7, minLat: 5.6, maxLat: 20.5};
const report = readJSON('data/build-report.json');
const config = readJSON('scripts/dataset.json');
const inRing = ([x, y], ring) => { let inside = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside; } return inside; };
const polygons = f => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates);
const inFeature = (p, f) => polygons(f).some(poly => inRing(p, poly[0]) && !poly.slice(1).some(h => inRing(p, h)));
/** Metres from a point to the nearest edge of a feature (0 inside): the builder's 2 km tolerance at a province border. */
function metresTo(p, f) {
  if (inFeature(p, f)) return 0;
  const kx = 111320 * Math.cos((p[1] * Math.PI) / 180), ky = 110574;
  let best = Infinity;
  for (const poly of polygons(f)) for (const ring of poly) for (let i = 1; i < ring.length; i++) {
    const ax = (ring[i - 1][0] - p[0]) * kx, ay = (ring[i - 1][1] - p[1]) * ky, bx = (ring[i][0] - p[0]) * kx, by = (ring[i][1] - p[1]) * ky;
    const dx = bx - ax, dy = by - ay, t = dx === 0 && dy === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return best;
}

test('arts-edutainment.json decodes every publishable row of the master; ids unique; the master is named by its export, never by a link', () => {
  const {raw, data} = load();
  assert.equal(data.dropped, 0);
  assert.equal(data.rows.length, raw.meta.rows);
  assert.equal(new Set(data.rows.map(r => r.id)).size, data.rows.length);
  assert.deepEqual(raw.meta.kinds.map(k => [k.id, k.rows]), [['listed', 100], ['review', 1207]]);
  for (const k of raw.meta.kinds) assert.equal(data.rows.filter(r => r.kind === k.id).length, k.rows, k.id);
  assert.deepEqual([raw.meta.rows, raw.meta.listed, raw.meta.review], [1307, 100, 1207]);
  assert.equal(raw.meta.registryId, 'research.TH.arts_edutainment');
  assert.equal(raw.meta.productId, 'citymeter-arts-edutainment');
  assert.equal(raw.meta.datasetKey, 'artsEdutainment');
  assert.equal(raw.meta.master.url, undefined, 'the research sheet stays internal');
  for (const k of ['title', 'tab', 'exportSha256', 'exportedOn', 'rows']) assert.ok(raw.meta.master[k], k);
  assert.match(raw.meta.master.exportSha256, /^[a-f0-9]{64}$/);
  assert.equal(report.masterExportSha256, raw.meta.master.exportSha256);
  assert.equal(raw.meta.readOn, '2026-12-25', 'the day the master was read');
  // The master checks its rows in rounds; every row keeps its own day.
  assert.deepEqual([raw.meta.checkedFrom, raw.meta.checkedOn, raw.meta.checkedDays], ['2026-11-08', '2026-12-25', [{day: '2026-11-08', rows: 1289}, {day: '2026-12-25', rows: 18}]]);
  assert.equal(data.rows.filter(r => r.checkedOn === '2026-12-25').length, 18);
  assert.equal(data.rows.filter(r => r.checkedOn === '2026-12-25' && r.kind === 'listed').length, 12, 'the later round added 12 listings to the register’s count');
  assert.ok(data.rows.every(r => /^2026-1[12]-\d{2}$/.test(r.checkedOn)));
  assert.match(raw.meta.builtOn, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(raw.meta.builtOn >= raw.meta.readOn, 'built on or after the day the master was read');
  assert.equal(raw.meta.asOf, '2026-11-08', 'the date the master checked its sources');
  assert.match(raw.meta.showAll, /at the owner’s request/, 'why every listing is shown is said, without a name or a quote');
});

test('rights: every row of the master is published or withheld, and the withheld rows are in no file', () => {
  const {raw} = load();
  const w = raw.meta.withheld;
  assert.equal(raw.meta.rows + w.rows, raw.meta.master.rows, 'published + withheld = the rows of the export');
  assert.deepEqual([raw.meta.master.rows, w.rows, w.markedByMaster, w.byLinkOnly], [2902, 1595, 1590, 5]);
  assert.equal(w.markedByMaster + w.byLinkOnly, w.rows);
  assert.deepEqual(report.withheld.rows, w.rows);
  // The builder names its markers explicitly (never a pattern), and none of them is left in a published link.
  const hosts = config.restricted.hosts;
  assert.ok(hosts.length >= 1 && config.restricted.sourceTypes.length >= 1 && config.restricted.reasonCodes.length >= 1);
  const onHost = url => { try { const h = new URL(url).hostname; return hosts.some(x => h === x || h.endsWith(`.${x}`)); } catch { return false; } };
  for (const url of [...raw.links, ...raw.refs]) assert.ok(!onHost(url), `${url}: a link on a withheld source's host`);
  for (const code of config.restricted.reasonCodes) assert.equal(report.counts.reasonCodes[code], undefined, `${code}: a withheld row is counted nowhere`);
  // Showing every listing did not publish them: the ruling leaves the rights-conditioned rows out, as before.
  assert.equal(report.rows, 1307);
});

test('read contract: one register read three ways; the default read is every listing; a filter by status returns that status only', () => {
  const {data} = load();
  assert.deepEqual(KIND_IDS, ['all', 'listed', 'review']);
  assert.equal(DEFAULT_METRIC, 'all');
  assert.deepEqual(KIND_IDS.map(k => unitWords(k).one), ['รายการ', 'รายการ', 'รายการ'], 'the unit is a listing, never a place');
  assert.equal(unitWords('').id, 'all', 'the default read is every listing');
  assert.equal(filterRows(data.rows, {kind: 'all'}).length, data.rows.length);
  assert.equal(filterRows(data.rows, {}).length, data.rows.length);
  for (const k of ['listed', 'review']) {
    const rows = filterRows(data.rows, {kind: k});
    assert.ok(rows.length > 0 && rows.every(r => r.kind === k), `${k}: a filter by status returns only that status`);
    assert.equal(METRICS[k].id, k);
  }
  assert.equal(filterRows(data.rows, {kind: 'listed'}).length + filterRows(data.rows, {kind: 'review'}).length, data.rows.length, 'the two statuses partition the listings');
  assert.deepEqual(statusOf(data.rows).map(s => [s.id, s.th, s.count]), [['listed', STATUS_TH.listed, 100], ['review', STATUS_TH.review, 1207]]);
  assert.deepEqual(config.counted.count_eligibility, ['eligible_bounded_source_listed_metric'], 'the count rule is the master’s own column, named in the config');
  // Every row with a province is in the default read (the two rows without one are listed, in no area).
  const shown = filterRows(data.rows, {kind: DEFAULT_METRIC});
  assert.equal(shown.filter(r => r.province).length, 1305);
  assert.equal(shown.filter(r => !r.province).length, 2);
});

test('every listing carries its status: one that passes the count rule has no reason; one that waits says why', () => {
  const {raw, data, index} = load();
  const reasons = new Set(raw.reasons.map(r => r.id));
  for (const r of data.rows) {
    assert.ok(r.name, `${r.id} has a name`);
    assert.ok(r.groupId && r.typeId, `${r.id} has a group and a category`);
    assert.ok(['listed', 'review'].includes(r.kind), `${r.id}: a status`);
    if (r.kind === 'listed') {
      assert.ok(r.province, `${r.id}: a listing that passes the count rule names its province`);
      assert.deepEqual(r.ctypes, [], `${r.id}: it carries no reason`);
      assert.equal(r.additive, true, `${r.id}: a listing that passes the count rule is always added`);
    } else {
      assert.ok(r.ctypes.length >= 1 && r.ctypes.every(c => reasons.has(c)), `${r.id}: a listing that waits says why`);
      assert.equal(r.reason, raw.reasons.find(x => x.id === r.ctypes[0]).th);
    }
    if (r.area) {
      assert.equal(index.byId.get(r.area)?.province, r.province, `${r.id}: district in its own province`);
      assert.ok(['point', 'near'].includes(r.admin), r.id);
      assert.ok(hasPoint(r), `${r.id}: a district comes from a point`);
    } else assert.equal(r.admin, 'province', r.id);
  }
  assert.equal(data.rows.filter(r => r.kind === 'review' && !r.province).length, 2, 'two waiting rows whose source names no province');
});

test('area totals: a listing the master links to another published listing is visible under that label and is not added', () => {
  const {raw, data} = load();
  const t = raw.meta.totals;
  assert.deepEqual([t.rows, t.passCountRule, t.waiting, t.added, t.addedInProvince, t.withoutProvince], [1307, 100, 1207, 1208, 1206, 2]);
  assert.deepEqual(t.notAdded, {duplicate: 82, part: 15, network: 2});
  assert.equal(t.added + 82 + 15 + 2, t.rows);
  const added = additiveRows(data.rows), linked = data.rows.filter(r => !r.additive);
  assert.equal(added.length, 1208);
  assert.equal(linked.length, 99);
  assert.equal(data.rows.reduce((s, r) => s + rowValue(r), 0), 1208, 'a linked row adds nothing');
  assert.deepEqual(Object.keys(RELATION_TH).sort(), ['duplicate', 'network', 'part']);
  for (const r of data.rows) {
    assert.equal(r.additive, r.relation === '', `${r.id}: a row is left out exactly when the master links it`);
    if (r.relation === 'duplicate' || r.relation === 'part') {
      assert.ok(r.parent && r.parent.additive, `${r.id}: listed under a row a total adds`);
      assert.equal(r.kind, 'review', `${r.id}: a linked row waits for a check`);
      assert.ok(r.parent.children.includes(r));
      if (r.relation === 'duplicate') {
        assert.ok(r.ctypes.includes('duplicate'), `${r.id}: the master holds it as a possible duplicate`);
        assert.equal(r.parent.province, r.province, `${r.id}: a possible duplicate names the same province as the row it is linked to`);
      }
    }
    if (r.relation === 'network') {
      assert.equal(r.parent, null);
      assert.ok(r.children.length >= 1 && r.children.every(c => c.kind === 'listed' && c.additive), `${r.id}: the sites of a network pass the count rule and are added`);
    }
    if (r.relation === '' && r.parent) assert.equal(r.parent.relation, 'network', `${r.id}: only a network’s site stands under a row that is not added`);
  }
  // A possible duplicate whose pair is not published stands for its place itself: it stays in the totals.
  const flagged = data.rows.filter(r => r.ctypes.includes('duplicate'));
  assert.deepEqual([flagged.length, flagged.filter(r => r.additive).length, flagged.filter(r => r.relation === 'duplicate').length], [485, 403, 82]);
  assert.deepEqual(report.relations.duplicateGroups, {'1 published · 1 withheld': 321, '2 published · 1 withheld': 37, '2 published · 0 withheld': 45, '0 published · 2 withheld': 4});
  // Province totals add the rows with a province once.
  const byProvince = new Map();
  for (const r of added) if (r.province) byProvince.set(r.province, (byProvince.get(r.province) || 0) + 1);
  assert.equal([...byProvince.values()].reduce((s, n) => s + n, 0), 1206);
  assert.deepEqual([byProvince.size, byProvince.get('BKK'), byProvince.get('CMI')], [76, 255, 81]);
  assert.deepEqual(report.counts['province:total'], Object.fromEntries(byProvince));
  // In a list a linked row stands right under the row it is linked to.
  const bkk = data.rows.filter(r => r.province === 'BKK').sort(listOrder);
  for (const r of bkk.filter(x => x.relation === 'duplicate' || x.relation === 'part')) {
    const before = bkk[bkk.indexOf(r) - 1];
    assert.ok(before === r.parent || before.parent === r.parent, `${r.id}: under ${r.parent.id}`);
  }
});

test('points: every point the master records, inside Thailand and inside the row’s own province; an unchecked one is “position not verified”', () => {
  const {raw, data, provincesGeo} = load();
  const withPoint = data.rows.filter(hasPoint);
  assert.deepEqual([withPoint.length, withPoint.filter(ownPoint).length, withPoint.filter(unverifiedPoint).length, withPoint.filter(r => r.point === 'venue').length], [947, 47, 862, 38]);
  assert.deepEqual(raw.meta.counts.placed, {own: 47, none: 360, venue: 38, raw: 862});
  assert.deepEqual(raw.meta.counts.placedListed, {own: 47, none: 34, venue: 6, raw: 13});
  assert.deepEqual(raw.meta.counts.placedReview, {none: 326, raw: 849, venue: 32});
  // The statuses are named one by one in the config: selected, recorded without selection, marked wrong, none.
  assert.deepEqual(config.point.own.map(o => [o.geometry_status[0], o.geometry_role[0]]), [
    ['osm_element_matched', 'osm_site_reference_point_not_entrance'], ['address_point_matched', 'address_building_reference_point_not_entrance']]);
  assert.deepEqual(config.point.raw.rules, [{geometry_status: ['raw_source_only'], geometry_role: ['directory_provider_point_unselected'], map_audit_status: ['not_audited']}]);
  assert.deepEqual(config.point.rejected.rules, [{geometry_status: ['invalid_provider_coordinate_retained_for_repair']}]);
  assert.equal(config.point.raw.draw, true);
  assert.deepEqual(raw.meta.point.statuses, config.point.own);
  assert.deepEqual(raw.meta.point.rawStatuses, config.point.raw.rules);
  // Reported, never drawn: a point outside its row's province, a point the master marks wrong.
  assert.equal(raw.meta.point.notInProvince.length, 5);
  assert.ok(raw.meta.point.notInProvince.every(p => p.kind === 'raw' && p.pointIn !== p.province));
  assert.deepEqual(raw.meta.point.rejected.map(p => p.id).length, 1);
  const undrawn = new Set([...raw.meta.point.notInProvince, ...raw.meta.point.rejected].map(p => p.id));
  for (const id of undrawn) assert.ok(!hasPoint(data.rows.find(r => r.id === id)), `${id}: reported and not drawn`);
  assert.deepEqual(raw.meta.near.map(n => n.id).length, 2, 'two points just outside every district outline take the nearest district of their province');
  assert.deepEqual(raw.meta.point.rawSources, {'museumthailand.com': 862}, 'where the unchecked positions come from');
  const features = new Map(provincesGeo.features.map(f => [String(f.id ?? f.properties?.id), f]));
  for (const r of withPoint) {
    assert.ok(r.longitude >= THAILAND.minLon && r.longitude <= THAILAND.maxLon && r.latitude >= THAILAND.minLat && r.latitude <= THAILAND.maxLat, r.id);
    assert.ok(r.area, `${r.id}: a point gives a district`);
    const f = features.get(r.province);
    assert.ok(f && metresTo([r.longitude, r.latitude], f) <= config.point.borderToleranceM, `${r.id}: the point lies in ${r.province} (2 km at a border)`);
    if (r.point === 'own') {
      assert.equal(r.kind, 'listed', `${r.id}: the master selected points for rows of its count view`);
      assert.match(r.pointRef, /^https:\/\/www\.openstreetmap\.org\/(node|way|relation)\/\d+$/, r.id);
      assert.equal(r.venue, null);
    } else if (r.point === 'raw') {
      if (r.pointSite) assert.deepEqual([r.pointRef, r.pointSite], ['', 'museumthailand.com'], `${r.id}: the directory by name, its page's address carries a contact detail`);
      else assert.match(r.pointRef, /^https:\/\/www\.museumthailand\.com\//, `${r.id}: an unchecked position names the directory page it comes from`);
      assert.equal(r.venue, null);
    } else {
      assert.equal(r.point, 'venue');
      assert.ok(r.venue?.id && r.venue.name, `${r.id}: a venue point names its venue by id`);
      assert.equal(r.pointRef, '');
      assert.match(venueLink(r.venue), /^https:\/\/montri-th\.github\.io\/shoppingcenter\/\?e=venue%3A/);
    }
  }
  assert.equal(data.rows.filter(r => r.kind === 'listed' && !hasPoint(r)).length, 34, 'listings that pass the count rule and have no point: in their province only');
  assert.equal(data.rows.filter(r => r.kind === 'listed' && r.point === 'raw').length, 13, 'thirteen of them stand on a position the master has not selected: the source directory publishes it');
});

test('minimal facts only: the columns of a row are identity, location, status and source — no telephone, address, e-mail or note', () => {
  const {raw} = load();
  assert.deepEqual(Object.keys(raw.cols).sort(), ['add', 'admin', 'checked', 'ctype', 'district', 'group', 'key', 'kind', 'lat', 'lon', 'name', 'parent', 'place', 'point', 'province', 'rail', 'rail2', 'rail2M', 'railM', 'ref', 'rel', 'src', 'type', 'venue'].sort());
  assert.deepEqual(Object.keys(raw).sort(), ['cols', 'districts', 'groups', 'kinds', 'links', 'meta', 'provinces', 'reasons', 'refs', 'siteOnly', 'stacks', 'stations', 'texts', 'twins', 'types', 'venues', 'vocab'].sort());
  assert.deepEqual(raw.vocab, {admin: ['point', 'near', 'province'], point: ['', 'own', 'venue', 'raw'], rel: ['', 'duplicate', 'part', 'network']});
  const phone = /(?<!\d)(?:\+66|0)\d{1,2}[\s\-.]?\d{3}[\s\-.]?\d{3,4}(?!\d)/, email = /[\w.+-]+@[\w-]+\.[\w.]+/, postal = /(?<!\d)[1-9]\d{4}(?!\d)/;
  for (const text of [...raw.cols.name, ...raw.texts]) {
    assert.doesNotMatch(text, phone, `a telephone number: ${text}`);
    assert.doesNotMatch(text, email, `an e-mail address: ${text}`);
    assert.doesNotMatch(text, postal, `a postal code (an address stands in for a name): ${text}`);
    assert.ok(text.length <= 160, `a name, not prose: ${text.slice(0, 60)}…`);
  }
  for (const url of [...raw.links, ...raw.refs]) {
    assert.ok(url.startsWith('https://'), `${url}: https only`);
    assert.doesNotMatch(url, /(docs|drive|sheets)\.google\.com/, url);
  }
  for (const v of raw.venues) assert.deepEqual(Object.keys(v).sort(), ['id', 'name', 'nameEn']);
  assert.equal(raw.meta.checks.withoutLink, 1, 'one row whose only source link is not https: it carries no link');
  // A link whose own address carries a contact detail is not published: the row names the site, and the report the reason.
  assert.deepEqual(raw.meta.checks.linksWithheld, {source: {telephone: 1, email: 0, line_id: 1, account_handle: 0}, point: {telephone: 1, email: 0, line_id: 0, account_handle: 0}});
  const withheldOf = of => Object.values(report.linksWithheld[of]).flat().sort();
  for (const [of, col] of [['source', 'src'], ['point', 'ref']]) {
    assert.deepEqual(Object.keys(raw.siteOnly).filter(id => raw.siteOnly[id][of]).sort(), withheldOf(of), `${of}: every withheld link names its site`);
    for (const id of withheldOf(of)) {
      const i = raw.cols.key.indexOf(id);
      assert.equal(raw.cols[col][i], -1, `${id}: no link beside the site's name`);
      assert.match(raw.siteOnly[id][of], /^[a-z0-9.-]+$/, `${id}: a site's name, never an address`);
    }
  }
  assert.ok(raw.meta.excludedFields.includes('brand and institution profiles'), 'the profiles of the master stay internal');
  assert.ok(raw.meta.excludedFields.length >= 5);
});

test('groups: at most six, each with Thai and English labels; every category belongs to one group; the config names every value', () => {
  const {raw, data} = load();
  assert.ok(raw.groups.length >= 1 && raw.groups.length <= 6);
  assert.deepEqual(raw.groups.map(g => g.id), config.groups.map(g => g.id));
  for (const g of raw.groups) for (const k of ['th', 'short', 'en', 'shortEn']) assert.ok(g[k], `${g.id}.${k}`);
  assert.equal(raw.types.length, 15);
  const groupIds = new Set(raw.groups.map(g => g.id));
  for (const t of raw.types) { assert.ok(groupIds.has(t.group), t.id); assert.ok(t.th && t.en, t.id); }
  assert.deepEqual(config.groups.flatMap(g => g.segments).sort(), raw.types.map(t => t.id).sort(), 'the groups list the master’s segments one by one');
  for (const t of raw.types) assert.equal(config.groups.find(g => g.segments.includes(t.id)).id, t.group);
  assert.deepEqual(raw.reasons.map(r => r.id), ['closed', 'duplicate', 'planned', 'historical', 'component', 'scope', 'province', 'directory', 'access', 'identity']);
  for (const r of raw.reasons) assert.ok(r.th && r.en, r.id);
  const pass = filterRows(data.rows, {kind: 'listed'});
  const byGroup = pass.reduce((m, r) => ({...m, [r.groupId]: (m[r.groupId] || 0) + 1}), {});
  assert.deepEqual(byGroup, raw.meta.counts.groups);
  assert.deepEqual(byGroup, {art: 23, history: 15, science: 24, nature: 34, learning: 1, show: 3});
  const reasons = typesOf(filterRows(data.rows, {kind: 'review'}), {limit: Infinity, ctypes: data.ctypes, reasons: true});
  assert.deepEqual(Object.fromEntries(reasons.map(t => [t.id, t.count])), raw.meta.counts.reasons);
  assert.deepEqual(raw.meta.counts.mainReason, {duplicate: 482, access: 14, component: 189, directory: 462, historical: 9, scope: 8, planned: 18, identity: 19, closed: 6});
});

test('the master’s own count stays what it is: no two listings that pass the count rule share a name in a province, and none is a possible duplicate', () => {
  const {raw, data} = load();
  assert.deepEqual(raw.meta.checks.sameNameSameProvinceCounted, []);
  const pass = filterRows(data.rows, {kind: 'listed'});
  const names = new Set(pass.map(r => `${r.province}|${r.name.toLocaleLowerCase('th-TH')}`));
  assert.equal(names.size, pass.length);
  assert.equal(filterRows(data.rows, {kind: 'review', type: 'duplicate'}).length, 485);
  assert.ok(!pass.some(r => r.ctypes.includes('duplicate') || r.relation));
  assert.equal(summarize(pass).count, 100);
});

test('rail context: stations of CityMETER Transit, the nearest within 2 km in a straight line from a listing’s point', () => {
  const {raw, data} = load();
  assert.equal(raw.meta.context.rail.release, 'transit-data-2026-10-31-r1');
  assert.match(raw.meta.context.rail.commit, /^[0-9a-f]{40}$/);
  assert.match(raw.meta.context.venues.commit, /^[0-9a-f]{40}$/);
  const withRail = data.rows.filter(r => r.rail);
  assert.deepEqual([withRail.length, withRail.filter(r => r.kind === 'listed').length], [192, 22]);
  for (const r of withRail) {
    assert.ok(hasPoint(r) && r.rail.station.status === 'operating' && r.rail.m <= 2000, r.id);
    assert.ok(Math.abs(distanceM(r.latitude, r.longitude, r.rail.station.lat, r.rail.station.lon) - r.rail.m) <= 2, `${r.id}: the distance is the straight line`);
  }
  for (const r of data.rows.filter(x => x.railNext)) assert.equal(r.railNext.station.status, 'construction', r.id);
});

test('frames: 77 provinces and 928 districts carried from the family, without production identifiers', () => {
  const index = readJSON('data/area-index.json');
  assert.equal(index.provinces.length, 77);
  assert.equal(index.areas.id.length, 928);
  assert.equal(frameFiles().length, 77);
  assert.match(index.metadata.carriedFrom, /^https:\/\/github\.com\/montri-th\/touristdestination\/blob\/[0-9a-f]{40}\/data\/area-index\.json$/);
  const uuid = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/;
  assert.doesNotMatch(JSON.stringify(index), uuid, 'no production area id in the index');
  for (const p of index.provinces) assert.equal(p.uuid, undefined);
  for (const f of frameFiles()) assert.doesNotMatch(readBytes(`data/frames/${f}`).toString('utf8'), uuid, f);
  assert.ok(!existsSync(join(ROOT, 'data/context')), 'no context files of another dataset');
  assert.equal(productionLink({province: 'BKK', area: '1007'}), 'https://landometer.com/v3/citymeter/BKK/D/1007', 'production links name the place, with no dataset code');
});
