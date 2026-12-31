/**
 * CityMETER · Arts and Edutainment — application orchestration.
 *
 * One committed selection drives everything. Row scopes, named the same way everywhere:
 *   scopeAll  — every listing of the read after the search/group/type/province filters, BEFORE any district selection
 *               or district focus: the pins, the lists, the table.
 *   scopeRows — the rows of scopeAll a total adds (js/model.js#additiveRows: without the listings the master links to
 *               another published listing): the comparison base for the findings, the choropleth, the charts and every rank.
 *   baseRows  — scopeRows narrowed by the selected เขต/อำเภอ (if any).
 *   rows      — baseRows narrowed by the district focus (if any): the counters.
 *   listRows  — scopeAll narrowed the same way: pins with detail and the table.
 *
 * Read (DATA_METHOD.md §2, state.metric): the register is read three ways — `all` (default: every listing, shown in
 * full at the owner's request), `listed` (the listings that pass the master's count rule) or `review` (the listings
 * that wait for a check, with the master's reasons) — each a count of listings (LDS `count`). The map, the legend, the
 * labels, the findings, the ranks, the charts and the table read the same read. Every listing carries its status; a
 * point the register has not checked is an open symbol named “ตำแหน่งยังไม่ยืนยัน”.
 *
 * District focus has three modes (state.focusAreaIds / state.autoFocus):
 *   auto     — default: up to three เขต/อำเภอ with the most of the measure in the province that holds the most of it
 *              at district level, so the first screen is one coherent 3D city scene.
 *   explicit — ?areas=a,b,c chosen by the user.
 *   none     — ?areas=all: every district filled, nothing quiet.
 *
 * National scale: the area index (data/area-index.json) has every district without geometry, so ranks, panels,
 * charts and camera fits work at once; outlines arrive per province (js/frames.js) — the provinces the selection
 * needs, and the provinces under the map once it is zoomed in to district level.
 *
 * Focus + quiet on the map: data fills, cue pins and rounded focus massing only for the focused part; everything
 * else stays visible but quiet (outline-only districts, grey dots, pale city massing). Below PROVINCE_FILL_MAX_ZOOM
 * the province frames carry the reading — except with a จังหวัด filter: that province shows its own เขต/อำเภอ at every
 * zoom (province view) and is fitted whole. A frame without a record is hatched (EVID-05 no_data: not covered yet),
 * never drawn as a zero.
 *
 * Context from the same registry: rail stations of CityMETER · Transit (operating stations drawn quietly and
 * clickable → the station panel: records within 500 m), round a counted place the other counted places within 1 km,
 * and the registered population of the area in view over time (CityMETER · Administrative Area's shared file, read by
 * its address beside this page: js/trend-view.js). Distances are straight lines between reference points.
 *
 * Buildings: the places' own reference points are joined to the focus-tier footprints the map draws (OpenStreetMap;
 * js/shell/building-join.js, “จุดตกในอาคาร”; pieces of one building cut by a tile edge are one building). A building is
 * a click target: its one record, else the building panel. A place with a reference point of its own is looked at in
 * two-point perspective: the building its pin falls in, else the drawn building nearest its pin within PLACE_REACH_M,
 * else the ground round the pin (a zoo, a garden: the terrain is the scene). A place whose point is the reference
 * point of the retail venue it stands in opens on the ground round that point, never on a building.
 *
 * Map clicks, in order: focus pin → the building being looked at (x-ray: frame again) → focus building → station →
 * below PROVINCE_FILL_MAX_ZOOM a เขต/อำเภอ of the selected จังหวัด, else a province → เขต/อำเภอ (`area-hit`, every
 * zoom from AREA_MIN_ZOOM). Quiet context dots are never targets.
 * Panel modes: overview | area | station | building | place (with a back stack).
 * URL state (own names, inside): filters, metric, area, areas, view, place, station, view3d — written in the shared
 * grammar d · at · e · m · f.* · focus · view · v3d by citymeter-shell (js/shell/url.js), with a browser history entry
 * per level (the back button goes up a level).
 */
import {registerDataNames} from './lang.js';
import {provinces as provinceList, provinceByCode, provinceCodeFrom, setProvinces, decodeDataset, filterRows, summarize, hasPoint, ownPoint, unverifiedPoint, unitWords, rowValue, additiveRows, pinRadius, KIND_IDS, METRICS, DEFAULT_METRIC, STATUS_TH, RELATION_TH, NOT_ADDED_TH, UNVERIFIED_TH, groupsOf} from './model.js';
import {buildAreaIndex, areaWord, areaLocator, recordBounds} from './areas.js';
import {summarizeAreaInsight, filterAreaRows} from './area-insight.js';
import {renderInsightChart, DETAIL_VIEW, chartLevel} from './charts.js';
import {loadMapLibrary} from './shell/vendors.js';
import {installBranchPins, DETAIL_MIN_ZOOM} from './pins.js';
import {installAreaLayers, installAreaLabels, buildAreaModel, labelledAreas, labelValue, setFillSwitchZoom, AREA_MIN_ZOOM, PROVINCE_VIEW_MIN_ZOOM, FILL_MAX_ZOOM} from './map-layers.js';
import {installProvinceLayers, buildProvinceModel, PROVINCE_FILL_MAX_ZOOM, PROVINCE_LABEL_MAX_ZOOM} from './provinces.js';
import {createFrameStore, provinceLocator} from './frames.js';
import {buildOverview, buildAreaProfile, buildPlaceDetail, buildBuildingProfile, buildStationProfile, stationsOf, listOrder, STATION_RADIUS_M} from './profile-model.js';
import {sharesOf} from './context.js';
import {trendAt, contextFile, contextDoc, validTrend, trendBlocks, trendSource} from './trend-view.js';
import {LANG} from './shell/i18n.js';
import {renderOverview, renderArea, renderBuilding, renderPlace, renderStation, renderFilterChips, terrainChipsHTML, subLine, esc, num, pct, words, meters} from './panel.js';
import {installStationLayer} from './stations.js';
import {joinBuildings, nearestBuilding, buildingsAtPoints} from './shell/building-join.js';
import {buildMapStyle, basemapPalette, TILEJSON_URL, MASSING_BEFORE, VENUE_XRAY_BEFORE} from './shell/map-style.js';
import {installMassing, outerRings} from './massing.js';
import {presetFor, applyPreset, fitPitched, fitBuilding, twoPointBearing, screenBounds, groundAt, pieceGround, groundProbes, BUILDING_MAX_ZOOM} from './shell/camera.js';
import {installVenueXray} from './shell/venue-xray.js';
import {installSiteCampus} from './shell/venue-campus.js';
import {createGrounds, framePoints, widthM, groundsCamera, groundsRegion, fitGrounds, buildingsInGrounds, installGroundsLayer, GROUNDS_MIN_ZOOM} from './grounds.js';
import {guardRetainedTiles, guardElevationFreeze, mapBudget, budgetPixelRatio, watchContext} from './shell/maplibre-guard.js';
import {buildBreadcrumb, renderBreadcrumb, breadcrumbText} from './breadcrumb.js';
import {rampLegendHTML} from './scales.js';
import {cueMarkup} from './cues.js';
import {installPlaceLabels} from './labels.js';
import {installTerrain, terrainFacts, terrainChips, TERRAIN} from './shell/terrain.js';
import {createCodec, createNavigator} from './shell/url.js';
import {pageTitle} from './shell/title.js';
import {installFinder} from './shell/finder.js';
import {installLitPlaces} from './shell/lit-places.js';
import {LOOK} from './look.js';
import * as FIND from './find.js';
import {createMarket} from './shell/market.js';
import {zoneOpen, watchZone} from './shell/zones.js';
import {openParts, refill} from './shell/parts.js';
import {pageFreshness} from './shell/fresh-line.js';

const freshness = pageFreshness();        // which source waits for its next round (data/freshness.json)

const $ = id => document.getElementById(id);
const FIELDS = ['search', 'group', 'type', 'province'];
/** Filters that remove rows from a district (the province does not narrow its own districts). `type` is a category
 * (every listing, the ones that pass the count rule) or a reason (the ones that wait): it is cleared when the read
 * changes between the two. */
const NARROWING = ['search', 'group', 'type'];
const BANGKOK = {center: [100.56, 13.735], zoom: 11.5};
/** Release tag of this module (index.html import map) — also versions the province frame files. */
const RELEASE = (() => { try { return new URL(import.meta.url).searchParams.get('v') || ''; } catch { return ''; } })();
const THEME_KEY = 'citymeter-artsedutainment-theme';
const KIND_FIELDS = ['type'];
const COLLATOR = new Intl.Collator('th');
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobilePortrait = () => matchMedia('(max-width: 760px) and (orientation: portrait)').matches;

const state = {
  data: null, index: null, provincesGeo: null, frames: null,
  // The area's context series (js/trend-view.js): documents by file, the files that failed or are on their way, the chosen range.
  trend: {docs: new Map(), failed: new Set(), loading: new Set(), chip: ''},
  scopeAll: [], scopeRows: [], baseRows: [], rows: [], listRows: [], insight: null,
  view: 'areas', page: 0, metric: DEFAULT_METRIC, stationById: new Map(), stationProfile: null, stations: null,
  focusAreaIds: [], autoFocus: true, focusIds: [], selectedArea: '', selectedId: '',
  panel: {mode: 'overview', id: ''}, history: [],
  map: null, loaded: false, mapTheme: '', popup: null, initialCameraDone: false, tileTemplate: '', budget: mapBudget(), mapRestarts: 0, resumeView: null,
  view3d: true, showAreas: true,
  pins: null, massing: null, areaLayers: null, labels: null, areaModel: null,
  provinceLayers: null, provinceLabels: null, provinceModel: null, rowById: new Map(),
  scopeKey: '', join: null, buildingSel: null, labelView: new Map(), renderedSig: '', locateArea: null, locateProvince: null,
  blueBuildings: false, lastPreset: '',
  // Building camera: the x-ray solid, what was framed last ({id, key, refits}) and whether the user moved the map since.
  xray: null, framed: null, userCamera: false,
  // The grounds of places (js/grounds.js): the outlines, their layer, the drawn buildings inside the open one, and the outline whose surroundings the map was asked for and has read.
  grounds: null, groundsLayer: null, groundsLit: null, groundsAsked: '', groundsRead: '',
};

/* ---------- address (citymeter-shell, js/shell/url.js) ---------- */
// The page keeps its own parameter names inside (saveURL / restoreFromURL); the shell writes them in the shared
// grammar d · at · e · m · f.* · focus · view · v3d, and opening an area or an item adds one browser history entry,
// so the back button goes up a level. Own-name links (?area=, ?place= …) still open and are rewritten.
// The `e` kinds are provisional until the dataset registry declares them.
const nav = createNavigator(createCodec({
  dataset: 'artsEdutainment', levels: ['P', 'D'], place: {province: 'province', D: 'area'},
  items: {place: 'place', station: 'station'}, filters: FIELDS,
  provinceOf: code => state.index?.byId.get(code)?.province || '',
}), {onPop: restoreFromHistory});

/* ---------- helpers ---------- */
const values = () => Object.fromEntries(FIELDS.map(k => [k, $(k).value]));
const unit = () => unitWords(state.metric);
const rowById = id => state.rowById.get(id) || null;
const areaById = id => state.index.byId.get(id) || null;
const stationById = id => (id && state.stationById.get(id)) || null;
const provinceRecord = code => state.index.provinceById.get(code) || null;
// Null-safe: an embedding page or extension may detach the tray while map callbacks are still queued.
const bottomSpace = () => ($('insights')?.getBoundingClientRect().height ?? 0) + 12;
/** Area/province labels also keep clear of the map attribution (its live height is --attrib-height on .map-panel). */
const labelBottomSpace = () => { const panel = document.querySelector('.map-panel'); return bottomSpace() + (panel ? parseFloat(getComputedStyle(panel).getPropertyValue('--attrib-height')) || 0 : 0); };
const activeFilterCount = f => FIELDS.filter(k => f[k]).length;
const overviewPanel = () => ({mode: 'overview', id: ''});
const announce = text => { $('announcement').textContent = text; };
const theme = () => document.documentElement.dataset.theme;
const focusMode = () => (state.focusAreaIds.length ? 'explicit' : state.focusIds.length ? 'auto' : 'none');
const sheetOpen = () => mobilePortrait() && $('panel').classList.contains('is-open');
const animate = () => !reduced();
const cssVar = (name, fallback = '') => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
/** The building being looked at (building mode): {key, kind, footprint, rows, height}. */
const currentBuilding = () => (state.panel.mode === 'building' ? state.buildingSel : null);
/**
 * A building, and a place with a reference point of its own, are looked at in two-point perspective (eye), framed to
 * the free part of the map (the demo family's building camera: the selected building is always shown in two-point
 * perspective, zoomed to fit). The reference point of a retail venue is not the place's own position: a place that
 * carries one is framed with its surroundings instead (fitPlacePoint).
 */
// A place whose grounds OpenStreetMap maps under its name is looked at as its whole site, wherever its point stands (js/grounds.js).
/** A point of its own, checked or not: tied to the building it stands in, or the nearest one. An unchecked one keeps its hollow mark and its words (“ตำแหน่งยังไม่ยืนยัน”). */
const tied = r => Boolean(r) && (ownPoint(r) || unverifiedPoint(r));
const eyeRow = r => tied(r) || Boolean(r && state.grounds?.has(r.id));
/** The outline of the open listing's grounds: null without one, undefined while its file is on the way. */
const openGrounds = () => (state.panel.mode === 'place' && state.grounds ? state.grounds.of(state.panel.id) : null);
/** What the camera holds of the open grounds: the outline, and the listing's own point when that stands outside. */
const heldOf = g => { const r = rowById(g.key); return framePoints(g, hasPoint(r) ? [r.longitude, r.latitude] : null); };
/** The camera of the open grounds, by the width of what is framed and how far the buildings in them reach; '' without an outline. */
const groundsView = () => {
  const g = openGrounds();
  if (g) return groundsCamera(widthM(heldOf(g)), widthM(g.outer), state.groundsRead === g.key ? state.groundsLit?.reachM || 0 : null);
  return g === undefined && !tied(rowById(state.panel.id)) ? 'model' : '';   // on its way to the point of a venue: the ground round that point
};
/** What the panel says of the open grounds: null without an outline, {loading} while the file is on its way. */
const groundsCtx = () => { const g = openGrounds(); return g === undefined ? {loading: true} : g && {sqm: g.sqm, pinM: g.pinM, day: state.grounds.day}; };
const twoPoint = () => state.panel.mode === 'building' || (state.panel.mode === 'place' && eyeRow(rowById(state.panel.id)));
const cameraPreset = () => presetFor({view3d: state.view3d, mode: state.panel.mode === 'overview' ? 'overview' : 'detail', twoPoint: twoPoint() && groundsView() !== 'model'});

function saveURL() {
  const f = values(), p = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) if (v) p.set(k, v);
  if (state.metric !== DEFAULT_METRIC) p.set('metric', state.metric);
  if (state.selectedArea) p.set('area', state.selectedArea);
  if (state.focusAreaIds.length) p.set('areas', state.focusAreaIds.join(','));
  else if (!state.autoFocus) p.set('areas', 'all');
  if (state.view !== 'areas') p.set('view', state.view);
  if (state.panel.mode === 'place' && state.panel.id && rowById(state.panel.id)) p.set('place', state.panel.id);
  if (state.panel.mode === 'station' && state.panel.id) p.set('station', state.panel.id);
  if (!state.view3d) p.set('view3d', '0');
  // A building view has no address of its own: the address stays on what it was opened from.
  if (state.panel.mode !== 'building') nav.commit(p);
}

/* ---------- theme ---------- */
function applyTheme() {
  const value = $('theme').value;
  const next = value === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : value;
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem(THEME_KEY, value); } catch {}
  if (state.map && next !== state.mapTheme) {
    state.loaded = false;
    disposeSpatial();
    state.mapTheme = next;
    state.map.setStyle(buildMapStyle(next), {diff: false});
  }
  if (state.data) drawChart();
}

function disposeSpatial() {
  for (const k of ['placeLabels', 'terrain', 'campus', 'xray', 'groundsLayer', 'massing', 'pins', 'stations']) { try { state[k]?.dispose(); } catch (e) { console.warn('dispose', k, e); } state[k] = null; }
  state.areaLayers = null; state.provinceLayers = null; state.join = null; state.groundsLit = null; state.groundsRead = ''; refreshJoin.key = ''; syncFocusBuilding.key = '';
}

/* ---------- selection ---------- */
// ---- the register arrives in parts (js/shell/parts.js): the exact points and the sources of a province come when it is looked into ----
/** What a record says only once its part is here. */
const LATE = Object.freeze(['longitude', 'latitude', 'source', 'pointRef']);
/** The provinces of some records, and of what stands round them or round a point. */
const partsOf = (rows, points = []) => [...rows.map(r => r?.province), ...state.parts.near([...rows.map(r => [r?.longitude, r?.latitude]), ...points])];
/** A place opens with its exact point and its sources, and those round it: their parts are read first. True while they are on their way. */
function waitFor(rows, again, points) {
  if (!state.parts || state.parts.whole || state.parts.has(partsOf(rows, points))) return false;
  $('panel').setAttribute('aria-busy', 'true');
  state.parts.need(partsOf(rows, points)).then(() => { $('panel').removeAttribute('aria-busy'); again(); });
  return true;
}
/** What the view looks into: the chosen province, the open area, and the areas in focus. */
function lookInto() {
  if (!state.parts || state.parts.whole) return null;
  return state.parts.need([values().province, ...[state.selectedArea, ...(state.focusIds || [])].map(id => id && (areaById(id)?.province || id))]);
}
/** The open record or station of an address: [records, points]. */
const openOf = () => { const {mode, id} = state.panel, s = mode === 'station' ? stationById(id) : null; return [mode === 'place' ? [rowById(id)] : [], s ? [[s.lon, s.lat]] : []]; };
/** Parts have come: the same records say it exactly now. The view, the panel and the camera stay as they are. */
function onParts([rows]) {
  refill(state.data.rows, decodeDataset(state.raw, state.index, rows).rows, LATE);
  state.arrived = (state.arrived || 0) + 1;
  refreshJoin.key = ''; syncFocusBuilding.key = '';
  if (!state.started) return;
  updatePins();
  if (state.loaded) updateSpatialLayers();
}
/** The rows of the quiet dots: the same list until the view changes, or a part has moved some of them. */
function pinContext(rows) {
  if (pinContext.of !== rows || pinContext.at !== state.arrived) Object.assign(pinContext, {of: rows, at: state.arrived, rows: state.arrived ? rows.slice() : rows});
  return pinContext.rows;
}
/** The outlines of a province are read after its places are here in full, so its subdistricts are counted once and rightly. */
const outlineJSON = async (resource, options) => { await state.parts?.need([/([A-Z]{3})\.json$/.exec(resource)?.[1]]); return fetchJSON(resource, options); };
/** The longest the page waits, at its start, for the exact points of what it opens on. */
const PART_WAIT_MS = 2500;
const forParts = asked => Promise.race([asked, new Promise(resolve => setTimeout(resolve, PART_WAIT_MS))]);

function update({fit = false} = {}) {
  const f = values();
  // The scope only changes with the filters and the read: a selection reuses it (and the pins keep their context).
  const scopeKey = JSON.stringify({...f, kind: state.metric});
  if (scopeKey !== state.scopeKey) {
    state.scopeAll = filterRows(state.data.rows, {...f, kind: state.metric});
    state.scopeRows = additiveRows(state.scopeAll);
    state.scopeKey = scopeKey;
  }
  const area = state.selectedArea ? areaById(state.selectedArea) : null;
  const station = state.panel.mode === 'station' ? stationById(state.panel.id) : null;
  state.baseRows = area ? state.scopeRows.filter(r => r.area === area.id) : state.scopeRows;
  const baseAll = area ? state.scopeAll.filter(r => r.area === area.id) : state.scopeAll;
  state.insight = summarizeAreaInsight(state.scopeRows, state.index, {metric: state.metric});
  state.focusIds = state.focusAreaIds.length ? state.focusAreaIds : (state.autoFocus && !zoneOpen() && !area && !station ? state.insight.areaIds : []);
  const focusSet = new Set(state.focusIds);
  state.rows = state.focusIds.length ? filterAreaRows(state.baseRows, focusSet) : state.baseRows;
  state.listRows = state.focusIds.length ? filterAreaRows(baseAll, focusSet) : baseAll;
  state.stationProfile = station ? buildStationProfile(station, {scopeRows: state.scopeRows, listRows: state.scopeAll, groups: state.data.groups, metric: state.metric}) : null;
  state.page = 0;
  if (update.modelScope !== state.scopeRows || update.modelProvince !== f.province || update.modelMetric !== state.metric) {
    state.areaModel = buildAreaModel(state.scopeRows, state.index, {province: f.province, metric: state.metric});
    update.modelScope = state.scopeRows; update.modelProvince = f.province; update.modelMetric = state.metric;
  }

  // Keep the panel honest: drop a record or building that left the filtered scope.
  const fallback = () => (area ? {mode: 'area', id: area.id} : overviewPanel());
  if (state.panel.mode === 'place' && !state.scopeAll.some(r => r.id === state.panel.id)) { state.panel = fallback(); state.history = []; }
  if (state.panel.mode === 'station' && !station) { state.panel = fallback(); state.history = []; }
  if (state.panel.mode === 'building') {
    // The building keeps its key: its list follows the filters (the join is redone for the new scope; without a map
    // the rows it had are narrowed by the scope); none left → back to the district.
    const b = state.buildingSel;
    refreshJoin();
    const rows = !b ? [] : state.join ? buildingRows(b.key) : b.rows.filter(r => state.scopeAll.includes(r));
    if (rows.length) state.buildingSel = {...b, rows};
    else { state.panel = fallback(); state.history = []; state.buildingSel = null; }
  }
  if (state.panel.mode === 'area' && !area) state.panel = overviewPanel();
  if (state.panel.mode === 'overview' && area) state.panel = fallback();
  if (state.panel.mode !== 'place') { state.selectedId = ''; state.pins?.select(''); state.popup?.remove(); state.popup = null; }
  else state.selectedId = state.panel.id;
  state.stations?.select(state.panel.mode === 'station' ? state.panel.id : '', STATION_RADIUS_M);
  ensureFrames();

  const s = summarize(state.rows);
  $('filter-count').textContent = activeFilterCount(f) ? String(activeFilterCount(f)) : '';
  $('filter-chips').innerHTML = renderFilterChips(f, {
    group: Object.fromEntries(state.data.groups.map(g => [g.id, g.th])),
    type: Object.fromEntries([...state.data.types.map(t => [t.id, t.th]), ...state.data.ctypes.map(t => [t.id, t.th])]),
    province: Object.fromEntries(provinceList().map(p => [p.code, p.th]))});
  renderPanel(s);
  renderLegend();
  syncMetricSwitch();
  if (state.loaded) {
    updatePins();
    updateSpatialLayers();
    if (fit) fitMap();
    else if (state.lastPreset && cameraPreset() !== state.lastPreset) applyPreset(state.map, cameraPreset(), {animate: animate()});
    state.lastPreset = cameraPreset();
  }
  drawChart();
  syncList();
  lookInto();
  saveURL();
  announce(`พบ${unit().subject} ${num(s.count)} ${unit().one}`);
}

/** Rows with full detail on the map and in the table: the open building's or station's rows, else every listing of the focus. */
function detailRows() {
  const b = currentBuilding();
  if (b) return b.rows;
  if (state.panel.mode === 'station' && state.stationProfile) return state.stationProfile.rows;
  return state.listRows;
}

/** Counter + table follow the rows that carry detail. */
function syncList() {
  const rows = detailRows(), b = currentBuilding();
  const st = state.panel.mode === 'station' ? state.stationProfile?.station : null;
  $('result-count').textContent = num(rows.length);
  const u = unit();
  $('results-title').textContent = b ? `${u.subject}ในอาคารนี้` : st ? `${u.subject}รอบสถานี${st.name} ${meters(STATION_RADIUS_M)}` : `${u.subject}ตามตัวกรอง`;
  const sig = rows.map(r => r.id).join(',');
  if (syncList.sig !== sig) state.page = 0;
  syncList.sig = sig;
  renderTable();
}

function updatePins() {
  if (!state.pins) return;
  const focus = detailRows();
  const selected = state.selectedId ? rowById(state.selectedId) : null;
  const ids = new Set(focus.map(r => r.id));
  const list = selected && !ids.has(selected.id) ? [...focus, selected] : focus;
  // Context = the whole scope (same array while the filters are unchanged → not re-sent); focus symbols cover their own dot.
  state.pins.update(list, {context: pinContext(state.scopeAll)});
  if (state.selectedId) state.pins.select(state.selectedId);
  // Names near the middle of the view follow the same focus rows (the open record has its popup instead).
  state.placeLabels?.update(list, {selectedId: state.selectedId});
}

/* ---------- province frames on demand ---------- */
/** Provinces the current selection needs outlines for (fills, massing regions, hit targets). */
function wantedProvinces() {
  const codes = new Set();
  const f = $('province').value;
  if (f) codes.add(f);
  const area = state.selectedArea && areaById(state.selectedArea);
  if (area) codes.add(area.province);
  for (const id of state.focusIds) { const a = areaById(id); if (a) codes.add(a.province); }
  if (state.panel.mode === 'place') { const r = rowById(state.panel.id); if (r?.province) codes.add(r.province); }
  if (state.panel.mode === 'station') for (const r of state.stationProfile?.rows || []) if (r.province) codes.add(r.province);
  return [...codes].filter(Boolean).slice(0, 8);
}
function ensureFrames() { state.frames?.ensureMany(wantedProvinces()); }

/** Once the map shows districts, load the provinces under it (nearest the centre first, bounded). */
function ensureFramesInView() {
  const map = state.map;
  if (!map || !state.frames || !state.provincesGeo?.features?.length || map.getZoom() < AREA_MIN_ZOOM - 0.5) return;
  state.locateProvince ||= provinceLocator(state.provincesGeo);
  const el = map.getContainer(), w = el.clientWidth, h = el.clientHeight;
  const found = new Map();
  for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) {
    const sx = ((i + 0.5) / 5) * w, sy = ((j + 0.5) / 4) * h;
    const code = state.locateProvince(map.unproject([sx, sy]).toArray());
    if (!code) continue;
    const d = Math.hypot(sx - w / 2, sy - h / 2);
    if (!found.has(code) || d < found.get(code)) found.set(code, d);
  }
  state.frames.ensureMany([...found].sort((a, b) => a[1] - b[1]).slice(0, 6).map(([code]) => code));
}

function onFramesLoaded() {
  state.locateArea = null;
  refreshLabelView.key = '';
  if (!state.loaded) return;
  state.areaLayers?.setFrames(state.frames.areas());
  updateSpatialLayers();
  scheduleLabelView();
}

/* ---------- breadcrumb ---------- */
function renderCrumbs() {
  const {mode, id} = state.panel;
  let crumbs;
  if (mode === 'place' || mode === 'building') {
    const r = mode === 'place' ? rowById(id) : currentBuilding()?.rows[0];
    crumbs = buildBreadcrumb({area: r?.area ? areaById(r.area) : null, province: r?.province || ''});
  } else {
    crumbs = buildBreadcrumb({province: $('province').value, area: state.selectedArea ? areaById(state.selectedArea) : null});
  }
  $('crumbs').innerHTML = renderBreadcrumb(crumbs);
  // Tab title: what the view shows, then the product, ≤ 60 characters (LDS FAVICON-01, js/shell/title.js).
  const st = mode === 'station' ? stationById(id) : null;
  const place = crumbs[crumbs.length - 1].label;
  document.title = pageTitle(mode === 'place' ? rowById(id)?.name || rowById(id)?.nameEn || place
    : mode === 'building' ? `อาคาร ${place}` : st ? `สถานี${st.name}` : `${unit().label} ${place}`);
  return crumbs;
}

/* ---------- panel ---------- */
const countClassOf = a => state.areaModel?.byId.get(a.id)?.fill || 'var(--scale-count-3)';

function panelCtx() {
  const f = values();
  const osm = /planet\/(\d{4})(\d{2})(\d{2})_/.exec(state.tileTemplate || '');
  return {meta: state.data.meta || {}, unit: unit(), index: state.index, ctypes: state.data.ctypes, filtered: NARROWING.some(k => f[k]), osmDate: osm ? `${osm[1]}-${osm[2]}-${osm[3]}` : '',
    national: nationalShares()};
}

/** The whole country's share of every group of the current read, among the rows a total adds (the ticks of the group bars). */
function nationalShares() {
  if (nationalShares.metric !== state.metric) {
    nationalShares.metric = state.metric;
    nationalShares.map = Object.fromEntries(sharesOf([], additiveRows(state.data.rows), state.metric, state.data.groups).map(g => [g.id, g.national]));
  }
  return nationalShares.map;
}

/* ---------- the area's context over time (js/trend-view.js) ---------- */
/** Read the population pack a place needs, once; the panel redraws when it arrives (the page works without it). */
function ensureTrend(at) {
  const file = contextFile(at);
  if (state.trend.docs.has(file) || state.trend.failed.has(file) || state.trend.loading.has(file)) return;
  state.trend.loading.add(file);
  fetchJSON(file, {timeout: 30000}).then(json => {
    const doc = contextDoc(json);
    if (!validTrend(doc)) throw new Error(`Invalid trend file ${file}`);
    state.trend.docs.set(file, doc);
  }).catch(error => {
    state.trend.failed.add(file);
    // A site that does not carry Administrative Area beside it (404) does not offer the section and says nothing.
    if (error?.status !== 404) { partial('trend'); console.warn('Area context unavailable', file, error); }
  }).finally(() => {
    state.trend.loading.delete(file);
    if (state.data && ['overview', 'area'].includes(state.panel.mode)) renderPanel();
  });
}
/**
 * The registered population of the place in view — the country, the province the reader chose, or the open district —
 * as {html, source}: the reading of the shared trend module and its part of the provenance line ('' until the file is
 * read, and for a place the file does not hold).
 */
function trendCtx(sel = {}) {
  const at = trendAt(sel), doc = state.trend.docs.get(contextFile(at));
  if (!doc) { ensureTrend(at); return {html: '', source: ''}; }
  const en = LANG === 'en';
  const nameOf = a => {
    if (a === 'TH') return en ? 'Thailand' : 'ทั้งประเทศ';
    const [province, level, code] = String(a).split('/');
    if (level === 'D') { const x = areaById(code); return x ? (en ? x.nameEn || x.name : `${areaWord(x.province)}${x.name}`) : a; }
    return (en ? provinceByCode(province)?.en : provinceByCode(province)?.th) || a;
  };
  const html = trendBlocks(doc, at, {chip: state.trend.chip, nameOf, lang: LANG});
  return {html, source: html ? trendSource(doc, LANG) : ''};
}

/** Rows for the province frames: current filters WITHOUT the province filter, so every frame keeps its own count. */
function provinceScopeRows() {
  const f = {...values(), province: '', kind: state.metric}, key = JSON.stringify(f);
  if (key !== provinceScopeRows.key) { provinceScopeRows.key = key; provinceScopeRows.rows = additiveRows(filterRows(state.data.rows, f)); }
  return provinceScopeRows.rows;
}
function provinceSummaries() {
  try {
    const current = state.provinceModel?.metric === state.metric ? state.provinceModel : null;
    const list = current?.provinces || (state.provincesGeo?.features?.length ? buildProvinceModel(provinceScopeRows(), state.provincesGeo, {metric: state.metric}).provinces : []);
    return list.filter(p => p.value > 0).sort((a, b) => b.value - a.value || COLLATOR.compare(a.name, b.name));
  } catch { return []; }
}

/**
 * The two numbers of the headline: every listing of the selection whatever the read, and how many of them pass the
 * register's count rule (the same filters, read as `all`).
 */
function registerCounts() {
  const f = {...values(), kind: 'all'}, key = JSON.stringify(f);
  if (key !== registerCounts.key) {
    const rows = filterRows(state.data.rows, f);
    registerCounts.key = key;
    registerCounts.value = {listings: rows.length, pass: rows.filter(r => r.kind === 'listed').length};
  }
  return registerCounts.value;
}

/** The Aha of a user-chosen focus: the chosen districts and the rows in them. */
function explicitInsight() {
  const areas = state.focusAreaIds.map(areaById).filter(Boolean).map(a => {
    const rs = state.rows.filter(r => r.area === a.id);
    return {...a, count: rs.length, value: rs.reduce((s, r) => s + rowValue(r, state.metric), 0)};
  });
  return {...state.insight, areas, areaIds: areas.map(a => a.id), count: state.rows.length, value: areas.reduce((s, a) => s + a.value, 0)};
}

// Reading the market (shared shell, js/shell/market.js): the area on screen, or the whole country without one, or the place that is open.
const market = createMarket({fetchJSON, dataset: 'artsedutainment'});
function marketView() {
  const {mode, id} = state.panel, r = mode === 'place' ? rowById(id) : mode === 'building' ? currentBuilding()?.rows.find(hasPoint) : null, a = mode === 'area' && areaById(id);
  if (r) return hasPoint(r) ? {lon: r.longitude, lat: r.latitude, province: r.province, district: r.area || ''} : {code: r.area ? `${r.province}/D/${r.area}` : r.province};
  return a ? {code: `${a.province}/D/${a.id}`} : mode === 'overview' ? {code: values().province || 'TH'} : null;
}

function renderPanel(summary = summarize(state.rows)) {
  const view = $('panel-view');
  const {mode, id} = state.panel;
  renderCrumbs();
  const groups = state.data.groups, ctx = panelCtx(), metric = state.metric;
  let html = '';
  if (mode === 'area') {
    const t = trendCtx({area: areaById(id)});
    html = renderArea(buildAreaProfile(state.scopeRows, id, state.index, groups, {metric, ctypes: state.data.ctypes, listRows: state.scopeAll}), countClassOf, {...ctx, trendHTML: t.html, trendSource: t.source});
  } else if (mode === 'station') html = renderStation(state.stationProfile, ctx);
  else if (mode === 'building') html = renderBuilding(buildBuildingProfile(currentBuilding(), state.index, groups, {metric}), ctx);
  else if (mode === 'place') {
    html = renderPlace(buildPlaceDetail(rowById(id), {scopeRows: state.scopeRows, allRows: state.data.rows, index: state.index, groups, building: placeBuilding(id)}), {...ctx, grounds: groundsCtx()});
  }
  state.renderedSig = panelSpatialSig();
  if (!html) {
    const f = values();
    const overview = buildOverview(state.scopeRows, state.index, {province: f.province, groups, ctypes: state.data.ctypes, metric, listRows: state.scopeAll});
    const insight = focusMode() === 'explicit' ? explicitInsight() : state.insight;
    const t = trendCtx({province: f.province});
    const register = registerCounts();
    html = renderOverview({insight, summary, overview, register, focusMode: focusMode(), classOf: countClassOf, provinces: f.province ? [] : provinceSummaries(),
      unknownProvince: f.province ? 0 : state.scopeAll.filter(r => !r.province).length, province: f.province, stations: stationsOf(state.scopeRows, metric),
      ctx: {...ctx, trendHTML: t.html, trendSource: t.source}});
    renderMapAha(insight, overview, register);
  } else {
    $('map-aha').hidden = true;
  }
  view.innerHTML = html;
  market.mount(view, marketView(), {fold: '#ctx-trend'});
  view.dataset.mode = mode;
  if (mode === 'place') fillTerrain(rowById(id));
  $('panel').dataset.mode = mode;
  $('sheet-back').hidden = mode === 'overview';
  const key = `${mode}:${id}:${$('province').value}:${state.metric}`;
  // A new subject opens the phone sheet at its resting height (short for a record, a building, a station or an area).
  if (key !== renderPanel.lastKey) { $('panel').scrollTop = 0; setSheet(restSheet()); state.readerPitch = false; state.readerMovedAt = 0; }
  renderPanel.lastKey = key;
}

/** Terrain chips of the open record (async; the DEM tiles and the basemap water/land cover are read in the browser). */
async function fillTerrain(r, attempt = 0) {
  const box = document.querySelector(`[data-terrain-for="${CSS.escape(r?.id || '')}"]`);
  if (!box) return;
  const facts = state.map && state.loaded ? await terrainFacts(state.map, r).catch(() => null) : null;
  const chips = terrainChips(facts, {num, subject: METRICS.all.subject});
  const now = document.querySelector(`[data-terrain-for="${CSS.escape(r.id)}"]`);
  if (!now) return;
  // The map may not reach 'idle' while terrain tiles stream in (building view on terrain), and the sea and tree cover
  // need the basemap at the point (a record chosen far away is read before the camera lands): read again a little later.
  const partial = facts && facts.seaBand === null && facts.treeShare === null;
  if ((!facts || partial) && attempt < 4) { setTimeout(() => fillTerrain(r, attempt + 1), 1500 * (attempt + 1)); if (attempt && !facts) return; }
  const html = chips.length ? terrainChipsHTML(chips) : '<span class="hint">อ่านภูมิประเทศไม่ได้ในตอนนี้</span>';
  if (now.innerHTML !== html) now.innerHTML = html;
}

/**
 * The card on the map (the first thing a phone shows): how many listings the register holds in the selection and how
 * many of them pass its count rule — both numbers side by side — then where they concentrate. Never “the country has N”.
 */
function renderMapAha(insight, overview, register = registerCounts()) {
  const el = $('map-aha'), u = unit();
  const total = register.listings, pass = register.pass;
  if (!overview?.listings) { el.hidden = true; return; }
  const mode = focusMode();
  el.hidden = $('panel').classList.contains('is-open');
  const crumb = `<p class="map-aha-crumb">${esc(breadcrumbText(buildBreadcrumb({province: insight.home || $('province').value})))}</p>`;
  const w = words(insight.areas);
  const names = insight.areas.map(a => esc(a.name)).join(' · ');
  const both = state.metric === 'all'
    ? `<span class="nowrap">${num(total)} รายการในทะเบียนวิจัย</span> · <span class="nowrap">${num(pass)} ผ่านกติกานับ</span>`
    : `<span class="nowrap">${num(overview.listings)} ${esc(u.label)}</span> · <span class="nowrap">จาก ${num(total)} รายการในทะเบียนวิจัย</span>`;
  const lead = `<span class="nowrap">${pct(insight.value, insight.homeValue ?? insight.homePlacedValue)}</span> ของ${esc(u.subject)}ใน${esc(provinceByCode(insight.home)?.th || '')} อยู่ใน`;
  const where = !insight.areas.length ? '' : insight.areas.length === 1
    ? `<p>${lead}<span class="map-aha-names">${esc(areaWord(insight.areas[0].province))}${names}</span></p>`
    : `<p>${lead} <span class="nowrap">${num(insight.areas.length)} ${esc(w)}นี้</span>: <span class="map-aha-names">${names}</span></p>`;
  el.innerHTML = mode === 'explicit'
    ? `<div>${crumb}<h2>โฟกัส ${num(insight.areas.length)} ${esc(w)}</h2><p>${num(insight.value)} ${esc(u.one)}</p></div><button type="button" class="btn" data-action="clear-focus">ดูทุกพื้นที่</button>`
    : `<div>${crumb}<h2>${both}</h2>${where}</div>${!insight.areas.length ? '' : mode === 'auto'
      ? '<button type="button" class="btn" data-action="clear-focus">ดูทุกพื้นที่</button>'
      : '<button type="button" class="btn primary" data-action="explore-top">โฟกัส</button>'}`;
}

function pushHistory() {
  state.history.push({...state.panel, area: state.selectedArea, building: state.buildingSel, province: $('province').value});
  if (state.history.length > 20) state.history.shift();
}

function goBack() {
  // Every level change is a browser history entry (citymeter-shell): go up the way the browser's button does.
  if (state.panel.mode !== 'building' && nav.canGoBack()) { nav.back(); return; }
  const previous = state.history.pop();
  if (!previous) { state.selectedArea = ''; state.panel = overviewPanel(); update({fit: true}); return; }
  // Leaving or reaching a building or station view always moves the camera.
  const fromView = twoPoint() || state.panel.mode === 'station';
  const fit = fromView || ['station', 'building', 'place'].includes(previous.mode) || previous.area !== state.selectedArea || previous.province !== $('province').value;
  if (previous.province !== $('province').value) $('province').value = previous.province || '';
  state.selectedArea = previous.area || '';
  if (previous.mode === 'building') state.buildingSel = previous.building || null;
  state.panel = {mode: previous.mode, id: previous.id};
  update({fit});
}

/** A selection in another province moves the จังหวัด filter with it (the scope stays one coherent province). */
function alignProvince(code) {
  const current = $('province').value;
  if (current && code && current !== code) $('province').value = code;
}

function selectArea(id, {fromMap = false} = {}) {
  const area = areaById(id);
  if (!area) return;
  if (state.panel.mode !== 'area' || state.panel.id !== id) pushHistory();
  alignProvince(area.province);
  state.selectedArea = id;
  state.focusAreaIds = [];
  state.panel = {mode: 'area', id};
  update();
  if (!fromMap) openMobilePanel();
  if (state.loaded) fitRecord(area, {maxZoom: 16});
}

/**
 * Open a rail station of CityMETER · Transit: the records of the measure within STATION_RADIUS_M (straight line) of its
 * reference point, framed with the radius on the map. A station in another province moves the จังหวัด filter with it.
 */
function selectStation(id) {
  const s = stationById(id);
  if (!s) return;
  if (waitFor([], () => selectStation(id), [[s.lon, s.lat]])) return;
  if (state.panel.mode !== 'station' || state.panel.id !== id) pushHistory();
  if (state.provincesGeo?.features?.length) { state.locateProvince ||= provinceLocator(state.provincesGeo); alignProvince(state.locateProvince([s.lon, s.lat])); }
  state.selectedArea = '';
  state.focusAreaIds = [];
  state.panel = {mode: 'station', id};
  update();
  openMobilePanel({frame: false});
  if (state.loaded) { fitStation(s); state.lastPreset = cameraPreset(); }
  announce(`สถานี${s.name}`);
}

/** The station's radius on the map (detail preset; plan while the phone sheet covers the map). */
function fitStation(s = stationById(state.panel.id), {instant = false} = {}) {
  if (!s || !state.map) return;
  const r = STATION_RADIUS_M + 150, dLat = r / 110574, dLon = r / (111320 * Math.cos((s.lat * Math.PI) / 180));
  const bounds = new maplibregl.LngLatBounds([s.lon - dLon, s.lat - dLat], [s.lon + dLon, s.lat + dLat]);
  const preset = sheetOpen() ? 'plan' : cameraPreset();
  const pitched = preset !== 'plan' && !mobilePortrait();
  fitPitched(state.map, bounds, {preset, padding: pitched ? pitchedPadding() : cameraPadding(), maxZoom: 17, minZoom: 12, animate: animate() && !instant});
}

function placePopup(r) {
  const wrap = document.createElement('div');
  wrap.className = 'popup-card';
  const group = state.data.groups[r.group];
  const meta = [group?.short || group?.th, r.type, STATUS_TH[r.kind] ? (r.kind === 'listed' ? 'ผ่านกติกานับ' : 'รอตรวจ') : '', r.point === 'raw' ? UNVERIFIED_TH : ''].filter(Boolean).join(' · ');
  wrap.innerHTML = `<div class="popup-identity">${cueMarkup(r.series, {className: r.point === 'raw' ? 'is-unverified' : ''})}<div><h3>${esc(r.name || r.nameEn || 'ไม่มีชื่อ')}</h3>${subLine(r, 'popup-branch', 'p')}</div></div>
    <p class="popup-meta">${esc(meta)}</p>`;
  return wrap;
}

/** A venue's reference point is not the place's own position: frame the ground round it (PLACE_AREA_M), never a building. */
const PLACE_AREA_M = 700;
function fitPlacePoint(r, {instant = false} = {}) {
  if (!hasPoint(r) || !state.map) return;
  const dLat = PLACE_AREA_M / 110574, dLon = PLACE_AREA_M / (111320 * Math.cos((r.latitude * Math.PI) / 180));
  const bounds = new maplibregl.LngLatBounds([r.longitude - dLon, r.latitude - dLat], [r.longitude + dLon, r.latitude + dLat]);
  const preset = sheetOpen() ? 'plan' : cameraPreset();
  const pitched = preset !== 'plan' && !mobilePortrait();
  fitPitched(state.map, bounds, {preset, padding: pitched ? pitchedPadding() : cameraPadding(), maxZoom: 16, minZoom: 12, animate: animate() && !instant});
}

/**
 * Open a record. A place with a reference point of its own is looked at like a building: the building its pin falls
 * in, else the drawn building nearest its pin within PLACE_REACH_M, else the ground round the pin — in two-point
 * perspective, zoomed to fit, from every way in (pin, building, list, table, search, URL). A place that carries the
 * reference point of its retail venue opens on the ground round that point. A record without a point frames its province. A record the current read does not hold (a listing that waits,
 * while the map reads the ones that pass the count rule) moves the read to every listing, keeping the area.
 */
function selectPlace(id, {fly = true, showPopup = false, fromPin = false} = {}) {
  const r = rowById(id);
  if (!r) return;
  if (waitFor([r], () => selectPlace(id, {fly, showPopup, fromPin}))) return;
  if (eyeRow(r)) ensure3d();
  if (state.panel.mode !== 'place') pushHistory();
  // Outside the read, or outside the filters (a nearby row reads every row): move to every listing and clear what
  // would hide it, so the record stays in scope.
  let rescope = false;
  if (state.metric !== 'all' && r.kind !== state.metric) { if (state.metric === 'review') for (const k of KIND_FIELDS) $(k).value = ''; state.metric = 'all'; refreshOptionCounts(); rescope = true; }
  if (!rescope && !state.scopeAll.includes(r)) rescope = true;
  if (rescope && !filterRows([r], {...values(), kind: state.metric}).length) { for (const k of FIELDS) $(k).value = ''; state.selectedArea = ''; }
  state.panel = {mode: 'place', id};
  state.selectedId = id;
  if (rescope) update();
  else {
    ensureFrames();
    renderPanel();
    syncList();
    saveURL();
    if (state.loaded) { updatePins(); updateSpatialLayers(); state.pins?.select(id); }
  }
  state.popup?.remove(); state.popup = null;
  if (!fromPin || mobilePortrait()) openMobilePanel({frame: false});
  if (state.loaded) {
    state.framed = null;
    if (eyeRow(r)) {
      if (!frameFocus()) { state.userCamera = false; fitPlacePoint(r); }   // its outline is on the way: the ground round its point first
      if (showPopup && !mobilePortrait()) {
        state.popup = new maplibregl.Popup({maxWidth: '280px', offset: 14, closeButton: true}).setLngLat([r.longitude, r.latitude]).setDOMContent(placePopup(r)).addTo(state.map);
      }
    } else if (hasPoint(r)) {
      fitPlacePoint(r);
      if (showPopup && !mobilePortrait()) {
        state.popup = new maplibregl.Popup({maxWidth: '280px', offset: 14, closeButton: true}).setLngLat([r.longitude, r.latitude]).setDOMContent(placePopup(r)).addTo(state.map);
      }
    } else if (fly) {
      // No point: frame the province the row is counted in.
      const record = r.area ? areaById(r.area) : r.province ? provinceRecord(r.province) : null;
      if (record) fitRecord(record, {maxZoom: 15});
    }
    state.lastPreset = cameraPreset();
  }
  announce(`เลือก ${r.name || r.nameEn || ''}`);
}

/**
 * Where the tallest drawn piece of a building gets its height (D35, 2026-12-13): 'cm' (a CityMETER Building V4
 * building), 'osm-cm' (an OpenStreetMap building whose own height is OpenMapTiles' default, given the CityMETER Building
 * V4 height of the same building) or 'osm'. The panel names it with the height.
 */
function heightFromOf(refs = []) {
  const ids = new Set(refs), mine = (state.massing?.buildings() || []).filter(p => ids.has(p.id));
  const top = mine.reduce((a, p) => ((Number(p.height) || 0) > (Number(a?.height) || 0) ? p : a), null);
  return !top ? '' : top.source === 'cm' ? 'cm' : top.heightSource === 'cm' ? 'osm-cm' : 'osm';
}

/** A building the map draws, opened from a click (or from a record's panel): the records whose points fall in it. */
function selectBuilding(key) {
  const b = state.join?.buildings.get(key);
  const rows = buildingRows(key);
  if (!b || !rows.length) return;
  ensure3d();
  if (state.panel.mode !== 'building' || state.panel.id !== key) pushHistory();
  state.buildingSel = {key, kind: b.kind, footprint: b, rows, height: b.height, heightFrom: heightFromOf(b.refs)};
  state.panel = {mode: 'building', id: key};
  state.selectedId = '';
  state.pins?.select('');
  state.popup?.remove(); state.popup = null;
  renderPanel();
  syncList();
  saveURL();
  if (state.loaded) { updatePins(); updateSpatialLayers(); }
  openMobilePanel({frame: false});
  state.framed = null;
  if (state.loaded) { frameFocus(); state.lastPreset = cameraPreset(); }
  announce(`อาคาร ${num(rows.length)} ${unit().one}`);
}

/* ---------- spatial join (points × drawn buildings) ---------- */

/**
 * Join the scope's points to the focus-tier footprints on the map — OpenStreetMap, or CityMETER Building V4 inside a
 * CityMETER unit (keys `osm:` / `cm:`). Recomputed only when either side changes. Places with a point of their own only.
 */
function refreshJoin() {
  if (!state.loaded) return false;
  const pieces = state.massing?.buildings() || [];
  const g = openGrounds() || null, key = `${state.massing?.version ?? 0}|${state.scopeKey}|${g?.key || ''}`;
  if (key === refreshJoin.key && state.join) return false;
  refreshJoin.key = key;
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (const b of pieces) { const [bw, bs, be, bn] = b.bbox; if (bw < w) w = bw; if (be > e) e = be; if (bs < s) s = bs; if (bn > n) n = bn; }
  const within = x => x.longitude >= w && x.longitude <= e && x.latitude >= s && x.latitude <= n;
  // A venue's reference point is not a building the listing stands in; a point of its own is, checked or not.
  const rows = pieces.length ? state.scopeAll.filter(r => tied(r) && within(r)) : [];
  state.join = joinBuildings(pieces, rows, []);
  // Every drawn building that stands in the open listing's outline is the place's, wherever the listing's point stands.
  state.groundsLit = g ? buildingsInGrounds(pieces, g, state.join.keyOfPiece) : null;
  return true;
}

/** The records whose points fall in a drawn building (display only — never an area count). */
function buildingRows(key) {
  return state.join?.byBuilding.get(key) || [];
}


/** A record's panel: the drawn building its point falls in and how many other records' points fall in it. */
function placeBuilding(id) {
  const key = state.join?.byRow.get(id);
  if (!key) return null;
  return {key, others: Math.max(0, buildingRows(key).filter(r => r.id !== id).length)};
}

/** What the open panel shows from the join — re-render only when this changes. */
function panelSpatialSig() {
  const {mode, id} = state.panel;
  if (mode === 'place') { const b = placeBuilding(id); return b ? `${b.key}|${b.others}` : ''; }
  return '';
}

/**
 * How far round a record's pin the building camera looks for a building (the demo family's rule: a record with a point
 * opens on the 3D building it stands in): PLACE_REACH_M. Many places stand in the open (a zoo, a botanic garden, an
 * elephant sanctuary): with no drawn building that close, the camera looks at the ground round the pin (terrain on
 * hills) — the reach is never widened to a building farther away, which would read as the place's building.
 */
const PLACE_REACH_M = 150;
/** … and how far round a point nobody has checked: the family's reach for a likely building. */
const RAW_REACH_M = 25;
/** Refits of one frame: the building may arrive in steps (the nearest drawn, then the one holding the pin) and the
 *  ground may move once when its DEM tile arrives; never after the user has moved the map. */
const MAX_REFITS = 3;
/** Refits of one frame when the ground under it moves — a budget of their own (a site on a slope can spend the three
 *  above on the legend and the arriving buildings before its DEM comes in, and would stay framed on flat ground). */
const MAX_GROUND_REFITS = 3;

/** The drawn building nearest a pin that falls in none (js/shell/building-join.js#nearestBuilding), per join and pieces. */
function nearestOf(r) {
  const pieces = state.massing?.buildings() || [], join = state.join, reach = ownPoint(r) ? PLACE_REACH_M : RAW_REACH_M, key = `${r.id}|${reach}`;
  if (nearestOf.key !== key || nearestOf.join !== join || nearestOf.pieces !== pieces) {
    Object.assign(nearestOf, {key, join, pieces});
    nearestOf.value = join ? nearestBuilding(pieces, [r.longitude, r.latitude], {keyOfPiece: join.keyOfPiece, maxM: reach}) : null;
  }
  return nearestOf.value;
}

/**
 * The building being looked at: the open building; else the building the open record's point falls in, else the drawn
 * building nearest its pin within PLACE_REACH_M (`near`: the camera's building, named “อาคารใกล้หมุด”, never a join).
 * {id, key, refs, anchor: [lon, lat], near} — key/refs are null/[] while no building is known (tiles still loading,
 * or nothing drawn within the reach: the camera frames the ground round the pin); null without a point.
 */
function focusTarget() {
  const {mode, id} = state.panel, j = state.join;
  const of = key => ({key: key || null, refs: key ? j?.buildings.get(key)?.refs || [] : []});
  if (mode === 'building') {
    const b = state.buildingSel;
    if (!b) return null;
    const [w, s, e, n] = b.footprint.bbox;
    return {id: `building:${b.key}`, ...of(b.key), anchor: [(w + e) / 2, (s + n) / 2], near: false};
  }
  if (mode === 'place') {
    const r = rowById(id);
    const g = openGrounds();
    // The whole site: the buildings in its outline, round the middle of it; `hold` is what the camera keeps in view.
    if (g) return {id: `place:${r.id}`, key: null, refs: state.groundsLit?.of === g.key ? state.groundsLit.refs : [], anchor: [(g.box[0] + g.box[2]) / 2, (g.box[1] + g.box[3]) / 2], near: false, hold: heldOf(g), grounds: g};
    if (!tied(r)) return null;
    const inside = j?.byRow.get(r.id) || null;
    const near = inside ? null : nearestOf(r)?.key || null;
    return {id: `place:${r.id}`, ...of(inside || near), anchor: [r.longitude, r.latitude], near: Boolean(near)};
  }
  return null;
}

/** Focus buildings drawn in the data colour: the building being looked at (every piece of it). */
function highlightIds() {
  return focusTarget()?.refs || [];
}

/**
 * The open listing, or the listings of the open building: what js/shell/venue-campus.js looks for a mall site at. A listing
 * that names a mall of CityMETER · Shopping Center is looked for at that mall; one with a point of its own at that point.
 */
function campusPlaces() {
  const rows = state.panel.mode === 'place' ? [rowById(state.panel.id)] : state.panel.mode === 'building' ? buildingRows(state.buildingSel?.key) : [], out = new Map();
  for (const r of rows) {
    if (!r || !hasPoint(r) || !(r.venue?.id || tied(r)) || state.grounds?.has(r.id)) continue;   // an outline of its own says which buildings are the place's
    const p = {id: String(r.venue?.id || r.id), ...(r.venue?.id ? {siteId: r.venue.id} : {}), label: '', lon: r.longitude, lat: r.latitude, province: r.province || '', rowIds: [String(r.id)]};
    if (!out.has(p.id)) out.set(p.id, p);
  }
  return [...out.values()].slice(0, 60);
}

/**
 * Drawn shape of the building being looked at: x-ray features, outer rings with heights, and fit points — the
 * pieces as the focus tier draws them at building zoom (≥ 18), not as drawn at the zoom the camera starts from.
 * In a mall with a checked site it is every building of the site.
 */
function focusShape(target = focusTarget()) {
  if (target?.grounds) return groundsShape(target);
  const site = target ? state.campus?.features() || [] : [];
  if (site.length) {
    const features = site.map(f => ({type: 'Feature', geometry: f.geometry, properties: {height: f.properties.display_height_m, base: f.properties.display_base_m}}));
    const rings = features.flatMap(f => outerRings(f).map(ring => ({ring, height: Number(f.properties.height) || 3})));
    return {features, rings, points: rings.flatMap(({ring, height}) => ring.flatMap(([lng, lat]) => [[lng, lat, 0], [lng, lat, height]])), key: `site:${site[0].properties.site_id}:${site.length}`};
  }
  const features = target?.refs.length ? state.massing?.featuresOf(target.refs) || [] : [];
  const rings = features.flatMap(f => outerRings(f).map(ring => ({ring, height: Number(f.properties.height) || 3})));
  // On terrain each piece stands on the ground as drawn (pieceGrounds: its roof on the ground at its centroid, its
  // walls down to the lowest ground under it, as the x-ray draws it): its fit points carry that ground (4th value,
  // js/shell/camera.js#fitBuilding) — the base at the low ground, the roof at the centroid's.
  const map = state.map, terrain = Boolean(map?.terrain) && state.view3d;
  const pinGround = terrain && target ? groundAt(map, target.anchor) : 0;
  let points = features.flatMap(f => {
    const pts = state.massing?.fitPointsOf([f.id], 18) || [];
    if (!terrain) return pts;
    const {g, low} = pieceGrounds(f, pinGround);
    return pts.map(q => [q[0], q[1], q[2], q[2] ? g : low]);
  });
  if (!points.length) points = rings.flatMap(({ring, height}) => ring.flatMap(([lng, lat]) => [[lng, lat, 0], [lng, lat, height]]));
  // The building nearest the pin is framed with the pin, so the record's symbol stays in view beside it.
  if (points.length && target?.near) points = [...points, terrain ? [target.anchor[0], target.anchor[1], 0, pinGround] : [target.anchor[0], target.anchor[1], 0]];
  if (!points.length && target) {
    // No building (yet, or none within the reach): a 90 m box round the point (12 m tall), framed the same way.
    const [lon, lat] = target.anchor, dLat = 45 / 110574, dLng = 45 / (111320 * Math.cos((lat * Math.PI) / 180));
    points = [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([a, b]) => [[lon + a * dLng, lat + b * dLat, 0], [lon + a * dLng, lat + b * dLat, 12]]);
  }
  return {features, rings, points, key: features.length ? features.map(f => f.id).sort((a, b) => a - b).join(',') : 'point'};
}

/** The drawn shape of an opened site: its buildings, and the points the camera fits — the outline on its own ground, the roofs (at most 900 of their corners). */
function groundsShape(target) {
  const map = state.map, terrain = Boolean(map?.terrain) && state.view3d, middle = terrain ? groundAt(map, target.anchor) : 0;
  const features = target.refs.length ? state.massing?.featuresOf(target.refs) || [] : [];
  const rings = features.flatMap(f => outerRings(f).map(ring => ({ring, height: Number(f.properties.height) || 3})));
  const roofs = features.flatMap(f => { const h = Number(f.properties.height) || 3, on = terrain ? [pieceGrounds(f, middle).g] : []; return outerRings(f).flat().map(([x, y]) => [x, y, h, ...on]); });
  const step = Math.max(1, Math.ceil(roofs.length / 900));
  return {features, rings, points: [...target.hold.map(p => [p[0], p[1], 0, ...(terrain ? [groundAt(map, p) || middle] : [])]), ...roofs.filter((_, i) => i % step === 0)],
    key: `${target.grounds.key}:${features.map(f => f.id).sort((a, b) => a - b).join(',')}`};
}

/** Theme colours of the x-ray: LDS map.activeLayer faces, map.selectedStroke edges (context, not a data scale). */
const xrayColors = () => ({fill: cssVar('--map-active-layer', '#347DA8'), stroke: cssVar('--map-selected-stroke', '#176B82')});

/**
 * Highlight, eye-view scene and x-ray of the building being looked at (after every join or selection change).
 * No other 3D building may hide the building being looked at (the demo family's rule): it is drawn over every other
 * building (js/shell/venue-xray.js) and the focus buildings standing in front of it turn see-through
 * (js/massing.js#setScene, SCENE.eye).
 */
function syncFocusBuilding() {
  if (!state.loaded) return;
  const shape = focusShape();
  const eye = state.view3d && twoPoint() && (shape.features.length > 0 || Boolean(openGrounds()));
  state.massing?.setScene(eye ? 'eye' : 'default', eye ? shape.rings : []);
  // On terrain every piece stands on the ground at its centroid, as MapLibre lifts fill-extrusions; the x-ray is drawn
  // over the ground, so its walls go down to the lowest ground under the piece (0.3.2: a fixed 10 m into the slope
  // showed below the ground on a hillside), never deeper.
  const grounds = shape.features.map(f => (state.view3d ? pieceGrounds(f) : {g: 0, low: 0}));
  const key = `${state.view3d}|${shape.key}|${state.massing?.version ?? 0}|${theme()}|${grounds.map(x => `${x.g.toFixed(1)}/${x.low.toFixed(1)}`).join(',')}`;
  if (key !== syncFocusBuilding.key) {
    syncFocusBuilding.key = key;
    state.xray?.update(state.view3d ? shape.features.map((f, i) => {
      const base = Number(f.properties.base) || 0, top = Number(f.properties.height) || 3, {g, low} = grounds[i];
      return {type: 'Feature', geometry: f.geometry, properties: {display_height_m: top + g, display_base_m: base > 0 ? base + g : low}};
    }) : [], {colors: xrayColors()});
  }
  state.xray?.setEnabled(state.view3d);
}
/**
 * Ground of a drawn piece on terrain (0 without): `g` at its centroid — where MapLibre lifts a fill-extrusion, so its
 * roof is at height + g — and `low`, the lowest ground under its outline's vertices, where its walls meet the slope.
 * A sample whose DEM tile has not arrived (0 while the other samples are not) is left out; `fallback` stands in for a
 * missing centroid sample.
 */
function pieceGrounds(f, fallback = 0) {
  const map = state.map;
  if (!map?.terrain) return {g: 0, low: 0};
  const ring = outerRings(f)[0] || [];
  // A DEM artefact far below the piece's ground is not a wall to draw or frame (js/shell/camera.js#pieceGround).
  return pieceGround(groundAt(map, centroidOf(f)), ring.slice(0, -1).map(p => groundAt(map, p)), fallback);
}

/** Vertex mean of a feature's first outer ring ([lon, lat]): where MapLibre samples the ground of a fill-extrusion. */
function centroidOf(f) {
  const ring = outerRings(f)[0] || [];
  const n = Math.max(1, ring.length - 1);
  let x = 0, y = 0;
  for (let i = 0; i < n; i++) { x += ring[i]?.[0] || 0; y += ring[i]?.[1] || 0; }
  return [x / n, y / n];
}

/**
 * The free part of the map in container pixels: below the toolbar, above whatever covers the bottom (Aha card,
 * legend, chart tray, table, open phone sheet), left of the zoom control.
 */
function visibleBox() {
  const el = $('map'), r = el.getBoundingClientRect();
  const W = el.clientWidth, H = el.clientHeight;
  const shown = x => x && !x.hidden && x.offsetHeight > 0 && getComputedStyle(x).display !== 'none';
  let top = document.querySelector('.map-toolbar').getBoundingClientRect().bottom - r.top + 10;
  let bottom = H - 10;
  for (const x of [$('insights'), $('results'), $('map-legend'), $('map-aha')]) if (shown(x)) bottom = Math.min(bottom, x.getBoundingClientRect().top - r.top - 10);
  if (sheetOpen()) bottom = Math.min(bottom, window.innerHeight - $('panel').offsetHeight - r.top - 10);
  let right = W - 12;
  // The map controls hold the top-right corner only: they bound the box on the right only where they reach into it
  // (a phone keeps the compass alone, beside the toolbar — 0.3.5).
  const nav = el.querySelector('.maplibregl-ctrl-top-right');
  if (nav?.offsetWidth && nav.getBoundingClientRect().bottom - r.top > top) right = Math.min(right, nav.getBoundingClientRect().left - r.left - 8);
  const left = 12;
  if (bottom - top < 140) top = Math.max(4, bottom - 140); // very short screens borrow the toolbar strip
  return {left, top, right: Math.max(left + 120, right), bottom: Math.max(top + 120, bottom)};
}

/**
 * Building camera (the CityMETER · Shopping Center venue camera): the eye camera turns
 * corner-on to the building — the diagonal where the drawn focus buildings hide least of it, then the one nearest
 * the current bearing — and every footprint and roof vertex fills the free part of the map. While the building is
 * not known a 90 m box round the point is framed the same way; the camera turns to the building when it arrives
 * (at most twice, never after the user has moved the map). 3D off: the same box, flat. Returns false when the
 * open panel has nothing to frame.
 */
function frameFocus({instant = false} = {}) {
  const map = state.map;
  if (!map || !state.loaded || !twoPoint()) return false;
  const target = focusTarget();
  const shape = focusShape(target);
  if (!target || !shape.points.length) return false;
  const box = visibleBox();
  state.userCamera = false;
  // The ground the frame was computed on (0 off terrain or before its DEM tile arrives): onGroundChange refits when it moves.
  // A site reaches past its pin: the ground is watched at its outermost points too (js/shell/camera.js#groundProbes).
  const probes = groundProbes(target.anchor, shape.points);
  const same = state.framed?.id === target.id;
  state.framed = {id: target.id, key: shape.key, view: groundsView(), refits: same ? state.framed.refits : 0, groundRefits: same ? state.framed.groundRefits || 0 : 0,
    ground: groundAt(map, target.anchor), probes, grounds: probes.map(p => groundAt(map, p)), box};
  if (!state.view3d) {
    const [q0] = shape.points;
    const b = shape.points.reduce((acc, q) => acc.extend([q[0], q[1]]), new maplibregl.LngLatBounds([q0[0], q0[1]], [q0[0], q0[1]]));
    const W = map.getContainer().clientWidth, H = map.getContainer().clientHeight;
    fitPitched(map, b, {preset: 'plan', padding: {top: box.top, left: box.left, right: W - box.right, bottom: H - box.bottom}, maxZoom: shape.rings.length ? BUILDING_MAX_ZOOM : 18, minZoom: target.grounds ? GROUNDS_MIN_ZOOM : 14, animate: animate() && !instant});
    return true;
  }
  if (groundsView() === 'model') {
    fitGrounds(map, shape.points, {box, maxZoom: 18, phoneZoom: mobilePortrait() ? state.budget?.focusZoom || 0 : 0, animate: animate() && !instant});
    return true;
  }
  const known = shape.rings.length > 0;
  const obstacles = known ? state.massing?.obstaclesNear(target.anchor, 400, target.refs) || [] : [];
  const bearing = known ? twoPointBearing(shape.rings.map(t => t.ring), map.getBearing(), obstacles) : map.getBearing();
  // The other corners, opposite first (downhill of a building on a slope), when MapLibre lifts the camera out of the terrain.
  const alternates = known ? [180, 90, -90].map(d => bearing + d) : [];
  fitBuilding(map, shape.points, {box, bearing, alternates, maxZoom: known ? (target.near ? BUILDING_MAX_ZOOM - 1 : BUILDING_MAX_ZOOM) : 18, animate: animate() && !instant});
  return true;
}

/**
 * The ground changed under the building being looked at (terrain on or off, its DEM tiles arrived): the x-ray moves
 * with it, and the building camera frames it again on the ground as drawn — unless the user moved the map (a budget
 * of its own, MAX_GROUND_REFITS: the refits for a new box or building come before the DEM on a first load).
 */
function onGroundChange() {
  if (!state.loaded) return;
  syncFocusBuilding();
  const target = twoPoint() ? focusTarget() : null;
  if (!target || !state.framed || state.framed.id !== target.id || state.userCamera || (state.framed.groundRefits || 0) >= MAX_GROUND_REFITS) return;
  const {probes = [target.anchor], grounds = [state.framed.ground || 0]} = state.framed;
  if (probes.every((p, i) => Math.abs(groundAt(state.map, p) - (grounds[i] || 0)) < 3)) return; // the frame still holds
  state.framed.groundRefits = (state.framed.groundRefits || 0) + 1;
  frameFocus();
}

/**
 * The free box changed after the building was framed — the legend re-rendered for the new zoom (an area's ramp gives
 * way to the pin's keys), a tray or a sheet: frame
 * it again in the box it now has, unless the user moved the map (the refits count here too).
 */
function refitOnNewBox() {
  const target = twoPoint() ? focusTarget() : null;
  const framed = state.framed;
  if (!target || !framed?.box || framed.id !== target.id || state.userCamera || framed.refits >= MAX_REFITS) return;
  const b = visibleBox(), f = framed.box;
  if (Math.max(Math.abs(b.top - f.top), Math.abs(b.bottom - f.bottom), Math.abs(b.left - f.left), Math.abs(b.right - f.right)) < 8) return;
  framed.refits++;
  frameFocus();
}

/** The building arrived (or changed) after the target was framed: turn to it, unless the user moved the map. */
function refitOnNewBuilding() {
  const target = focusTarget();
  if (!target || !state.framed || state.framed.id !== target.id || state.userCamera || state.framed.refits >= MAX_REFITS) return;
  const shape = focusShape(target), view = groundsView();
  if (shape.key === state.framed.key && view === state.framed.view) return;
  // A site seen from above was framed by its outline: the buildings that arrive move the camera again only when one stands outside the free part of the map.
  const b = view === 'model' && state.framed.view === 'model' && state.view3d ? screenBounds(state.map, shape.points) : null, f = state.framed.box;
  if (b && b.minX >= f.left && b.maxX <= f.right && b.minY >= f.top && b.maxY <= f.bottom) { state.framed.key = shape.key; return; }
  state.framed.refits++;
  frameFocus();
}

/** The outlines arrived, or could not be read: the open listing is shown and framed by what is known now. */
function onGrounds() {
  if (state.panel.mode !== 'place') return;
  renderPanel();
  if (!state.loaded) return;
  updateSpatialLayers();
  if (openGrounds() && !state.userCamera) { state.framed = null; frameFocus(); state.lastPreset = cameraPreset(); }
}

function applyJoin() {
  refreshJoin();
  const n = state.massing?.setHighlight(highlightIds()) || 0, site = (state.campus?.features() || []).length > 0;
  state.blueBuildings = (state.lit?.features() || []).length > 0 || n > 0 || site;
  document.querySelector('.map-panel')?.classList.toggle('has-open-building', state.blueBuildings);
  const label = $('legend-building-label');
  if (label) label.textContent = site ? 'อาคารของศูนย์ทั้งไซต์' : currentBuilding() ? 'อาคารที่เปิด' : focusTarget()?.grounds ? 'อาคารในบริเวณ' : focusTarget()?.near ? 'อาคารใกล้หมุด' : 'อาคารที่หมุดอยู่';
  if (panelSpatialSig() !== state.renderedSig) renderPanel();
  syncFocusBuilding();
  refitOnNewBuilding();
}

/** Focus the top districts of the current scope (auto mode; URL stays clean). */
function exploreTop() { state.autoFocus = true; state.focusAreaIds = []; update({fit: true}); closeMobilePanel(); }
/** Show every district with detail (no quiet context) — ?areas=all. */
function clearFocus() { state.autoFocus = false; state.focusAreaIds = []; update({fit: true}); }

function selectProvince(code) {
  const c = provinceCodeFrom(code);
  if (!c) return;
  $('province').value = c;
  state.selectedArea = '';
  state.focusAreaIds = [];
  state.panel = overviewPanel();
  state.history = [];
  update({fit: true});
  announce(`จังหวัด${provinceByCode(c)?.th || c}`);
}

function resetToOverview({fit = true} = {}) {
  state.focusAreaIds = [];
  state.selectedArea = '';
  state.panel = overviewPanel();
  state.history = [];
  update({fit});
}

function clearFilter(key) {
  if (key === 'all') { $('filters').reset(); resetToOverview(); return; }
  if (FIELDS.includes(key)) $(key).value = '';
  update({fit: key !== 'search'});
}

/**
 * A type bar or chip: filter to that category, or to that reason of the rows that wait (a reason chosen while every
 * listing is read moves the read to the rows that wait), staying in the open district or station.
 */
function filterType(id) {
  if (state.metric !== 'review' && state.data.ctypes.some(t => t.id === id)) { state.metric = 'review'; $('type').value = ''; refreshOptionCounts(); }
  else if (state.metric === 'review' && state.data.types.some(t => t.id === id)) { state.metric = 'all'; $('type').value = ''; refreshOptionCounts(); }
  if (![...$('type').options].some(o => o.value === id)) return;
  $('type').value = id;
  state.focusAreaIds = [];
  state.history = [];
  const keep = ['area', 'station'].includes(state.panel.mode);
  if (!keep) state.panel = overviewPanel();
  update({fit: !keep});
}

/** A group bar in a panel: filter to that group of the account, staying in the open district or station. */
function filterGroup(id) {
  if (![...$('group').options].some(o => o.value === id)) return;
  $('group').value = id;
  state.focusAreaIds = [];
  state.history = [];
  const keep = ['area', 'station'].includes(state.panel.mode);
  if (!keep) state.panel = overviewPanel();
  update({fit: !keep});
}

/**
 * The read of the register: ทุกรายการ | ผ่านกติกานับ | รอตรวจ. The map, legend, labels, findings, ranks, charts and
 * table switch together; the type filter is cleared when the read changes between categories and reasons (the rows
 * that wait are filtered by reason), the search, the group, the province and the open district or station are kept.
 * An explicit focus is kept; the automatic focus follows the new read and the overview frames it. An open record or
 * building gives way to its district.
 */
function setMetric(value) {
  const next = KIND_IDS.includes(value) ? value : DEFAULT_METRIC;
  if (next === state.metric) { syncMetricSwitch(); return; }
  if ((next === 'review') !== (state.metric === 'review')) for (const k of KIND_FIELDS) $(k).value = '';
  state.metric = next;
  refreshOptionCounts();
  if (state.panel.mode === 'place' || state.panel.mode === 'building') {
    state.panel = state.selectedArea ? {mode: 'area', id: state.selectedArea} : overviewPanel();
    state.history = []; state.buildingSel = null;
  }
  update({fit: state.panel.mode === 'overview' && focusMode() !== 'explicit'});
  announce(`อ่าน${METRICS[next].label}`);
}
function syncMetricSwitch() {
  for (const b of document.querySelectorAll('[data-metric]')) {
    const on = b.dataset.metric === state.metric;
    b.setAttribute('aria-checked', String(on));
    b.tabIndex = on ? 0 : -1;
  }
}

function onPanelAction(event) {
  const target = event.target.closest('[data-action]');
  if (!target) return;
  const {action, id, value} = target.dataset;
  switch (action) {
    case 'select-area': selectArea(id); break;
    case 'select-place': selectPlace(id); break;
    case 'select-building': selectBuilding(id); break;
    case 'select-station': selectStation(id); break;
    case 'select-province': selectProvince(id); break;
    case 'filter-group': filterGroup(value); break;
    case 'filter-type': filterType(value); break;
    case 'set-metric': setMetric(value); break;
    case 'back': goBack(); break;
    case 'explore-top': exploreTop(); break;
    case 'clear-focus': clearFocus(); break;
    // An empty selection under the filters: keep the filters, leave the district, fit to where they match.
    case 'leave-area': resetToOverview(); announce('แสดงทุกพื้นที่ตามตัวกรอง'); break;
    case 'open-charts': if (value) { state.view = value; saveURL(); } openInsights(true); closeMobilePanel(); break;
    case 'open-table': $('results').hidden = false; if (renderTable.stale) renderTable(); closeMobilePanel(); $('toggle-table').focus({preventScroll: true}); break;
    case 'clear-filter': clearFilter(id); break;
    case 'crumb-country': $('province').value = ''; resetToOverview(); break;
    case 'crumb-province': { const c = provinceCodeFrom(id); if (c) $('province').value = c; resetToOverview(); break; }
    case 'crumb-area': selectArea(id); break;
    case 'crumb-expand': { const ol = target.closest('.crumbs'); ol.classList.add('is-expanded'); target.setAttribute('aria-expanded', 'true'); ol.querySelector('.crumb:not(.crumb-more)')?.focus({preventScroll: true}); break; }
    default: break;
  }
}

/* ---------- legend ---------- */
/** Hillshade in the theme's basemap tones (foundation colours, never data colours). */
function terrainColors() {
  const dark = theme() === 'dark';
  return dark
    ? {shadow: cssVar('--basemap-sky') || '#0D1418', highlight: cssVar('--basemap-label-quiet') || '#8D9D99', accent: cssVar('--basemap-sky') || '#0D1418', dark}
    : {shadow: cssVar('--basemap-label') || '#5F635A', highlight: cssVar('--basemap-halo') || '#F6F7F3', accent: cssVar('--basemap-label-quiet') || '#7B877D', dark};
}

/**
 * Symbol key: one symbol = one listing (every listing is one size; the shape and colour say the group). A filled
 * symbol stands on a point the register selected or on the reference point of the listing's retail venue; an open one
 * on a position the register has not checked (the same shape and colour, not filled — no other colour, no opacity).
 */
function symbolKeyHTML() {
  const u = unit();
  const series = groupsOf(state.data?.groups || [], state.metric)[0]?.series || 1;
  return `${cueMarkup(series)}<span class="size-step"><span>1 = 1 ${esc(u.one)}</span></span>${cueMarkup(series, {className: 'is-unverified'})}<span class="size-step"><span>${esc(UNVERIFIED_TH)}</span></span>`;
}

/** Map status: pin + number in view (icons instead of long text); the sentence is the title. */
function renderMapStatus(stats) {
  const el = $('map-status');
  const u = unit();
  const text = `${u.subject}ในจอ ${num(stats.focusInView)} ${u.one}${stats.contextRows ? ` · นอกโฟกัส ${num(stats.contextRows)} ${u.one}` : ''}`;
  el.innerHTML = `<i class="pictogram pic-maps" aria-hidden="true"></i><span class="data-number">${num(stats.focusInView)}</span> ในจอ`;
  el.title = text;
  el.setAttribute('aria-label', text);
}
/** Below district zoom (the province frames' window), whether or not a จังหวัด is selected. */
const belowAreaZoom = () => Boolean(state.provinceLayers) && (state.map?.getZoom?.() ?? 12) < PROVINCE_FILL_MAX_ZOOM;
/** The province frames carry the reading: below district zoom with no จังหวัด filter (else: province view). */
const provinceZoom = () => belowAreaZoom() && !$('province').value;
function renderLegend() {
  const u = unit(), atProvince = provinceZoom(), steps = $('legend-steps');
  const m = atProvince ? state.provinceModel : state.areaModel;
  $('legend-title').textContent = atProvince ? `จังหวัด · ${u.label}` : `เขต/อำเภอ · ${u.label}`;
  // All 41 LDS samples with value ticks (the family's standing rule), plus the no-data swatch when a frame has no
  // record (EVID-05: not covered yet, never a zero).
  steps.innerHTML = m?.ramp?.levels.length
    ? rampLegendHTML(m.ramp, {noData: m.noDataCount > 0, noDataLabel: 'ยังไม่มี', noDataTitle: `พื้นที่ที่ยังไม่มี${u.subject}ในตัวกรองนี้ · ไม่ใช่ศูนย์ที่ตรวจแล้ว`})
    : `<span class="hint">${esc(`ยังไม่มี${u.subject}ในตัวกรองนี้`)}</span>`;
  spaceTicks(steps);
  $('legend-areas').title = atProvince
    ? `${u.label}รวมต่อจังหวัด · สีเข้ม = มาก · ซูมเข้าเพื่อดูรายเขต/อำเภอ`
    : `${u.label}รวมต่อเขต/อำเภอ · สีเข้ม = มาก`;
  $('legend-pin-label').innerHTML = symbolKeyHTML();
  $('legend-pin').title = `1 สัญลักษณ์ = 1 ${u.one} · สีและรูปทรง = ประเภท · สัญลักษณ์ทึบ = จุดอ้างอิงที่ทะเบียนเลือกแล้วหรือจุดอ้างอิงของศูนย์การค้า · สัญลักษณ์โปร่ง = ${UNVERIFIED_TH} · ไม่ใช่ทางเข้า`;
  const terrainItem = $('legend-terrain');
  if (terrainItem) terrainItem.hidden = !state.terrainActive;
  // Which outlines the focus buildings come from.
  const buildingItem = document.querySelector('.legend-building-item'), src = state.buildingSources || {};
  if (buildingItem) buildingItem.title = `อาคารที่เปิดดูอยู่ · ขอบอาคาร ${src.cm && src.osm ? 'CityMETER Building V4 และ OpenStreetMap' : src.cm ? 'CityMETER Building V4' : 'OpenStreetMap'}`;
  const panel = document.querySelector('.map-panel');
  panel.dataset.metric = state.metric;
  panel.classList.toggle('is-3d', state.view3d);
  panel.classList.toggle('has-open-building', Boolean(state.blueBuildings));
  panel.classList.toggle('is-province-zoom', atProvince);
}

/* ---------- charts ---------- */
let chartDispose = null;
function drawChart() {
  if (!state.data) return;
  chartDispose?.(); chartDispose = null;
  for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-selected', String(b.dataset.view === state.view));
  $('chart').setAttribute('aria-labelledby', 'tab-' + state.view);
  const u = unit();
  const narrowed = state.selectedArea || state.panel.mode === 'station' || state.focusIds.length;
  $('chart-scope').textContent = `${num(state.scopeRows.length)} ${u.one}ในตัวกรอง${narrowed ? ' · ทุกพื้นที่' : ''}`;
  $('tab-types').textContent = DETAIL_VIEW[state.metric]?.tab || DETAIL_VIEW.all.tab;
  // The charts read the level the map reads: provinces for the country, the province's เขต/อำเภอ inside one.
  const level = chartLevel($('province').value);
  $('tab-areas').textContent = level === 'province' ? 'จังหวัด' : 'เขต/อำเภอ';
  if ($('insight-content').hidden) return;
  // The reasons the listings wait for count every listing of the read (as the filter's options and the panel do);
  // every other view counts what a total adds.
  const chartRows = state.view === 'types' && state.metric === 'review' ? state.scopeAll : state.scopeRows;
  chartDispose = renderInsightChart({elementId: 'chart', view: state.view, rows: chartRows, index: state.index, groups: state.data.groups, ctypes: state.data.ctypes, theme: theme(),
    selectedAreaId: state.selectedArea, selectedDetail: $('type').value, unit: u, level},
  selection => {
    if (selection.type === 'area') selectArea(selection.id, {fromMap: true});
    else if (selection.type === 'province') selectProvince(selection.id);
    else if (selection.type === 'type') filterType(selection.id);
  });
}

function openInsights(open) {
  $('insight-content').hidden = !open;
  $('insights').classList.toggle('is-collapsed', !open);
  $('toggle-insights').setAttribute('aria-expanded', String(open));
  $('toggle-insights').textContent = open ? 'ย่อกราฟ' : 'เปิดกราฟ';
  requestAnimationFrame(() => { syncBottomPanel(); drawChart(); });
}

function syncBottomPanel() {
  const tray = $('insights');
  if (!tray) return;
  document.documentElement.style.setProperty('--bottom-panel-height', `${tray.getBoundingClientRect().height}px`);
  state.pins?.layout();
  state.labels?.layout();
}

/* ---------- table ---------- */
function areaCell(r) {
  const a = r.area ? areaById(r.area) : null;
  const province = provinceByCode(r.province)?.th || '';
  if (a) return `${esc(areaWord(a.province))}${esc(a.name)}<small>${esc(province)}</small>`;
  return province ? esc(province) : '<span class="hint">ยังไม่ระบุจังหวัด</span>';
}

function renderTable() {
  if ($('results').hidden && renderTable.done) { renderTable.stale = true; return; }
  renderTable.done = true; renderTable.stale = false;
  const pageSize = 25, start = state.page * pageSize;
  const list = detailRows(), u = unit();
  if (!renderTable.sorted || renderTable.source !== list) { renderTable.sorted = [...list].sort(listOrder); renderTable.source = list; }
  const rs = renderTable.sorted.slice(start, start + pageSize);
  $('table-hint').textContent = 'เรียงตามประเภทและชื่อ · รายการที่ทะเบียนผูกกับอีกรายการอยู่ใต้รายการนั้น · กดชื่อเพื่อดูรายละเอียด';
  $('result-rows').innerHTML = rs.map(r => {
    // Every listing reads its status in the register: it passes the count rule, or it waits — with every reason the
    // master gives — and, when the master links it to another listing, what it is linked to (not added into a total).
    const reasons = r.kind === 'review' ? (r.ctypes || []).map(id => state.data.ctypes.find(t => t.id === id)?.th).filter(Boolean).join(' · ') : '';
    const linked = r.relation ? `<small>${esc(NOT_ADDED_TH)} · ${esc(RELATION_TH[r.relation] || '')}${r.parent ? ` ${esc(r.parent.name)}` : ''}</small>` : '';
    const status = `${esc(STATUS_TH[r.kind] || '')}${reasons ? `<small>${esc(reasons)}</small>` : ''}${linked}`;
    const sub = [state.data.groups[r.group]?.th, r.type].filter(Boolean).join(' · ');
    return `<tr${r.relation && r.parent ? ' class="is-linked"' : ''}>
      <td><button type="button" class="row-name brand-row" data-id="${esc(r.id)}">${cueMarkup(r.series, {className: `row-cue${r.point === 'raw' ? ' is-unverified' : ''}`})}<span>${esc(r.name || r.nameEn || 'ไม่มีชื่อ')}</span></button><small>${esc(sub)}</small></td>
      <td>${status}</td>
      <td>${areaCell(r)}${r.point === 'raw' ? `<small>${esc(UNVERIFIED_TH)}</small>` : ''}</td>
      <td>${r.rail ? `${esc(r.rail.station.name)}<small class="data-number">${esc(meters(r.rail.m))}</small>` : '<span class="hint">—</span>'}</td></tr>`;
  }).join('') || `<tr><td colspan="4">ไม่พบ${esc(u.subject)}ตามตัวกรอง</td></tr>`;
  $('page-label').textContent = list.length ? `${num(start + 1)}–${num(Math.min(start + pageSize, list.length))} / ${num(list.length)}` : `0 ${u.one}`;
  $('prev-page').disabled = state.page === 0;
  $('next-page').disabled = start + pageSize >= list.length;
  for (const b of $('result-rows').querySelectorAll('[data-id]')) b.onclick = () => { selectPlace(b.dataset.id); $('panel').scrollTop = 0; };
}

/* ---------- map ---------- */
function cameraPadding() {
  const height = $('map').clientHeight, panel = $('insights').getBoundingClientRect().height;
  const edge = Math.min(48, Math.max(12, (height - panel) / 6));
  const mapTop = $('map').getBoundingClientRect().top, toolbar = document.querySelector('.map-toolbar').getBoundingClientRect();
  const aha = $('map-aha'), legend = $('map-legend');
  const chromeTop = !aha.hidden && aha.offsetHeight ? aha.getBoundingClientRect().top : legend.offsetHeight ? legend.getBoundingClientRect().top : null;
  let bottom = chromeTop != null ? height - (chromeTop - mapTop) + 12 : panel + edge;
  if (mobilePortrait() && $('panel').classList.contains('is-open')) bottom = Math.max(bottom, Math.round($('panel').getBoundingClientRect().height) - (window.innerHeight - height - mapTop) + 8);
  return {top: Math.max(edge, toolbar.bottom - mapTop + 12), left: edge, right: edge, bottom: Math.min(height * 0.7, bottom)};
}

/** Padding for pitched fits: the legend is ignored (foreshortening already lifts the content). */
function pitchedPadding() {
  const mapTop = $('map').getBoundingClientRect().top, toolbar = document.querySelector('.map-toolbar').getBoundingClientRect();
  return {top: Math.round(toolbar.bottom - mapTop + 12), bottom: Math.round($('insights').getBoundingClientRect().height + 40), left: 24, right: 24};
}

function vertices(features) {
  const out = [];
  const walk = v => { if (typeof v[0] === 'number') out.push(v); else v.forEach(walk); };
  for (const f of features) walk(f.geometry.coordinates);
  return out;
}
/** Containment points of a record: its outline when loaded, else its bbox corners (the index has every bbox). */
function recordPoints(record) {
  if (record?.feature) return vertices([record.feature]);
  const b = recordBounds(record);
  return b ? [[b[0][0], b[0][1]], [b[1][0], b[0][1]], [b[1][0], b[1][1]], [b[0][0], b[1][1]]] : [];
}
/** LngLatBounds around [[w, s], [e, n]] boxes, or null. */
function boundsOf(boxes) {
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (const b of boxes) if (b) { w = Math.min(w, b[0][0]); s = Math.min(s, b[0][1]); e = Math.max(e, b[1][0]); n = Math.max(n, b[1][1]); }
  return Number.isFinite(w) ? new maplibregl.LngLatBounds([w, s], [e, n]) : null;
}
const countryBox = () => {
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (const p of state.index.provinces) if (p.bbox) { w = Math.min(w, p.bbox[0]); s = Math.min(s, p.bbox[1]); e = Math.max(e, p.bbox[2]); n = Math.max(n, p.bbox[3]); }
  return Number.isFinite(w) ? [[w, s], [e, n]] : [[97.34, 5.61], [105.64, 20.47]];
};

/** Frame one district or province (plan while the mobile sheet covers the map; 3D preset when it closes). */
function fitRecord(record, {maxZoom = 16, instant = false} = {}) {
  const bounds = boundsOf([recordBounds(record)]);
  if (!bounds) return;
  const wide = bounds.getNorth() - bounds.getSouth() > 0.3 || bounds.getEast() - bounds.getWest() > 0.3;
  const preset = sheetOpen() || wide ? 'plan' : cameraPreset();
  const pitched = preset !== 'plan' && !mobilePortrait();
  fitPitched(state.map, bounds, {preset, padding: pitched ? pitchedPadding() : cameraPadding(), maxZoom, minZoom: 5, animate: animate() && !instant, points: recordPoints(record), shift: mobilePortrait() ? -0.08 : null});
}

function fitCountry({instant = false} = {}) {
  fitPitched(state.map, boundsOf([countryBox()]), {preset: 'plan', padding: cameraPadding(), maxZoom: 7, minZoom: 4, animate: animate() && !instant});
}

function fitMap({instant = false} = {}) {
  if (!state.loaded) return;
  // A building, or a place with a reference point of its own: the building camera (two-point, zoomed to fit) — before
  // the district it was opened from. A station frames its radius; a place on its venue's reference point the ground
  // round that point; a record without a point its province.
  if (frameFocus({instant})) return;
  if (state.panel.mode === 'station') { fitStation(stationById(state.panel.id), {instant}); return; }
  if (state.panel.mode === 'place') {
    const r = rowById(state.panel.id);
    if (hasPoint(r)) { fitPlacePoint(r, {instant}); return; }
    const record = r?.area ? areaById(r.area) : r?.province ? provinceRecord(r.province) : null;
    if (record) { fitRecord(record, {maxZoom: 15, instant}); return; }
  }
  const area = state.selectedArea ? areaById(state.selectedArea) : null;
  if (area) { fitRecord(area, {instant}); return; }
  // A spread Aha (no district stands out) frames the leading province's districts that hold rows.
  const spread = !state.focusIds.length && state.autoFocus && state.insight?.spread ? state.insight.homeAreaIds : [];
  const focus = (state.focusIds.length ? state.focusIds : spread).map(areaById).filter(Boolean);
  const province = $('province').value ? provinceRecord($('province').value) : null;
  if (!focus.length && !province) { fitCountry({instant}); return; }
  const b = boundsOf((focus.length ? focus : [province]).map(recordBounds));
  if (!b) return;
  const wide = b.getNorth() - b.getSouth() > 0.3 || b.getEast() - b.getWest() > 0.3;
  const preset = wide ? 'plan' : cameraPreset();
  const pitched = preset !== 'plan' && !mobilePortrait();
  const target = fitPitched(state.map, b, {preset, padding: pitched ? pitchedPadding() : cameraPadding(), maxZoom: 15, minZoom: 4.5, apply: false,
    points: focus.length ? focus.flatMap(recordPoints) : null, shift: mobilePortrait() && !wide ? -0.12 : null});
  if (!target) return;
  // A province is fitted whole: its เขต/อำเภอ are drawn at every zoom (province view), so no zoom floor is needed.
  if (animate() && !instant) state.map.easeTo({...target, duration: 650}); else state.map.jumpTo(target);
}

/**
 * Labels: the selection and the focus first (from AREA_MIN_ZOOM), then — once the map is close enough to read
 * them — the other districts of the scope with the most of the measure as quiet chips (bounded: fewer on a phone).
 * Each chip carries the value and a swatch of its ramp colour (the legend link).
 */
function areaLabelItems() {
  const m = state.areaModel;
  if (!m) return [];
  const u = unit(), zoom = state.map?.getZoom?.() ?? 12;
  // Below district zoom only the province view labels districts (its focus / selection; quiet chips need zoom ≥ 9).
  if (zoom < AREA_MIN_ZOOM && !$('province').value) return [];
  const focus = new Set(state.selectedArea ? [state.selectedArea] : state.focusIds);
  const quietOK = zoom >= 9;
  const pool = labelledAreas(m.areas, state.selectedArea);
  const byRank = (a, b) => b.value - a.value || b.count - a.count;
  // Navigating (a district, station, building or record is open): the frames on screen keep their label first,
  // so the neighbouring เขต/อำเภอ is one click away (refreshed on moveend).
  const navigating = Boolean(state.selectedArea) || ['building', 'place', 'station'].includes(state.panel.mode);
  const near = navigating && quietOK ? pool.filter(a => !focus.has(a.id) && state.labelView.has(a.id)).sort(byRank).slice(0, mobilePortrait() ? 4 : 16) : [];
  const nearIds = new Set(near.map(a => a.id));
  const quietLimit = !quietOK ? 0 : focus.size ? (mobilePortrait() ? 0 : 12) : (mobilePortrait() ? 10 : 30);
  const others = quietLimit ? pool.filter(a => !focus.has(a.id) && !nearIds.has(a.id)).sort(byRank).slice(0, quietLimit) : [];
  const ordered = [...pool.filter(a => focus.has(a.id)), ...near, ...others];
  return ordered.map(a => ({id: a.id, name: a.name, value: labelValue(a, num), state: a.state, quiet: focus.size > 0 && !focus.has(a.id),
    selected: a.id === state.selectedArea, center: navigating && state.labelView.has(a.id) ? state.labelView.get(a.id) : a.label, swatch: a.fill || '',
    title: a.value > 0 ? `${areaWord(a.province)}${a.name} · ${num(a.value)} ${u.one}` : `${areaWord(a.province)}${a.name} · ยังไม่มี${u.subject}ในตัวกรองนี้`}));
}

/**
 * Frames on screen and a visible anchor for each (after every camera move): its own label point when that is
 * on screen, else the grid point over the free part of the map that lies in the frame and is nearest its label
 * point. A neighbour whose centre is off screen still gets a label where it is visible.
 */
function refreshLabelView() {
  const map = state.map, m = state.areaModel;
  if (!map || !m || !state.index) return;
  state.locateArea ||= areaLocator(state.index);
  const el = map.getContainer(), w = el.clientWidth, h = el.clientHeight, zoom = map.getZoom();
  const top = 56, bottom = Math.min(h * 0.45, labelBottomSpace() + 8), left = 16, right = w - 16;
  // A label never sits on the building being looked at (its chip is ~140 × 30 px round its anchor).
  const avoid = buildingScreenBox();
  const onBuilding = q => avoid && q.x > avoid.minX - 70 && q.x < avoid.maxX + 70 && q.y > avoid.minY - 18 && q.y < avoid.maxY + 18;
  const free = q => q.x >= left && q.x <= right && q.y >= top && q.y <= h - bottom && !onBuilding(q);
  const best = new Map();
  if (zoom >= AREA_MIN_ZOOM) {
    const vb = map.getBounds(), W = vb.getWest(), E = vb.getEast(), S = vb.getSouth(), N = vb.getNorth();
    for (const a of m.areas) {
      if ((!a.count && a.id !== state.selectedArea) || !Array.isArray(a.label)) continue;
      const [x, y] = a.label;
      if (x < W || x > E || y < S || y > N) continue;
      if (free(map.project(a.label))) best.set(a.id, {center: a.label, d: 0});
    }
    const cols = 9, rows = 6;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const sx = left + ((i + 0.5) / cols) * (right - left), sy = top + ((j + 0.5) / rows) * (h - bottom - top);
      if (onBuilding({x: sx, y: sy})) continue;
      const ll = map.unproject([sx, sy]).toArray();
      const id = state.locateArea(ll);
      const a = id && best.get(id)?.d !== 0 ? areaById(id) : null;
      if (!a) continue;
      const lp = Array.isArray(a.label) ? map.project(a.label) : {x: sx, y: sy};
      const d = Math.hypot(lp.x - sx, lp.y - sy);
      if (!best.has(id) || d < best.get(id).d) best.set(id, {center: ll, d});
    }
  }
  const bucket = `${zoom >= AREA_MIN_ZOOM ? 1 : 0}${zoom >= 9 ? 1 : 0}`;
  const key = `${bucket}|${[...best].map(([id, b]) => `${id}:${b.center.map(v => v.toFixed(5)).join(',')}`).sort().join('|')}`;
  if (key === refreshLabelView.key) return;
  refreshLabelView.key = key;
  state.labelView = new Map([...best].map(([id, b]) => [id, b.center]));
  state.labels?.update(state.showAreas ? areaLabelItems() : [], {visible: state.showAreas});
  state.provinceLabels?.layout();
  // The chips keep priority over the names in the middle of the view (js/labels.js reads their boxes as blockers):
  // chips rebuilt after the names were placed ask for the names to be placed again.
  state.placeLabels?.layout();
}
/** Screen box of the building being looked at (null when none is known or no building view is open). */
function buildingScreenBox() {
  if (!state.map || !twoPoint() || groundsView() === 'model') return null;   // a site seen from above keeps the names that stand in it
  const shape = focusShape();
  return shape.features.length ? screenBounds(state.map, shape.points) : null;
}
function scheduleLabelView() {
  clearTimeout(scheduleLabelView.timer);
  scheduleLabelView.timer = setTimeout(() => { if (state.loaded) { syncMapFocus(); refreshLabelView(); ensureFramesInView(); renderLegend(); } }, 60);
}

/**
 * National scale: the AUTOMATIC focus quiets the map only while one of its districts is on screen. Panned or
 * zoomed to another part of the country, the map fills every loaded frame (the panel keeps the Aha); a
 * user-chosen focus, a selected district or a station never releases.
 */
function mapFocusIds() {
  if (focusMode() !== 'auto' || !state.map || !state.loaded) return state.focusIds;
  const b = state.map.getBounds(), w = b.getWest(), e = b.getEast(), s = b.getSouth(), n = b.getNorth();
  const onScreen = state.focusIds.some(id => { const box = areaById(id)?.bbox; return Array.isArray(box) && !(box[2] < w || box[0] > e || box[3] < s || box[1] > n); });
  return onScreen ? state.focusIds : [];
}
/** After a camera move: re-apply the area layers only when the released/kept focus flips. */
function syncMapFocus() {
  const key = mapFocusIds().join(',');
  if (key !== syncMapFocus.key) updateSpatialLayers();
}

/** A small square (lon/lat ring) around a point: the massing region of a record or a station. */
function squareAround(lon, lat, metres = 250) {
  const dy = metres / 110574, dx = metres / (111320 * Math.cos((lat * Math.PI) / 180));
  return [[lon - dx, lat - dy], [lon + dx, lat - dy], [lon + dx, lat + dy], [lon - dx, lat + dy], [lon - dx, lat - dy]];
}

/**
 * Massing focus regions: around the open building, the open record's point, the open station, else the selected
 * district, else the focus. A building view keeps its building (and a ring of neighbours) in the focus tier.
 */
function massingRegions() {
  if (state.panel.mode === 'building' && state.buildingSel?.footprint?.bbox) {
    const [w, s, e, n] = state.buildingSel.footprint.bbox, lat = (s + n) / 2;
    const half = Math.max((e - w) * 111320 * Math.cos((lat * Math.PI) / 180), (n - s) * 110574) / 2;
    return [squareAround((w + e) / 2, lat, Math.max(300, half + 150))];
  }
  if (state.panel.mode === 'station') {
    const st = stationById(state.panel.id);
    if (st) return [squareAround(st.lon, st.lat, STATION_RADIUS_M + 200)];
  }
  if (state.panel.mode === 'place') {
    const r = rowById(state.panel.id), g = openGrounds();
    if (g) return [groundsRegion(heldOf(g))];
    if (hasPoint(r)) return [squareAround(r.longitude, r.latitude, tied(r) ? Math.max(PLACE_REACH_M, 300) : PLACE_AREA_M)];
    const a = r?.area ? areaById(r.area) : null;
    if (a?.feature) return outerRings(a.feature);
  }
  const records = state.selectedArea ? [areaById(state.selectedArea)] : state.focusIds.map(areaById);
  return records.map(a => a?.feature).filter(Boolean).flatMap(outerRings);
}

function updateSpatialLayers() {
  if (!state.loaded) return;
  state.lit?.update();
  // Terrain mode reads the land at hilly sites — also round a building or record being looked at (buildings are shown
  // on the terrain): the building camera and the x-ray stand on the drawn ground (js/shell/camera.js).
  state.terrain?.setEnabled(state.view3d && state.budget.terrain);
  const code = $('province').value, u = unit();
  const pm = state.provinceLayers?.update({rows: provinceScopeRows(), selectedCode: code, visible: true, metric: state.metric}) || null;
  state.provinceModel = pm;
  const focusIds = mapFocusIds();
  syncMapFocus.key = focusIds.join(',');
  state.areaLayers?.update({model: state.areaModel, selectedId: state.selectedArea, focusIds, outlineFocus: true, visible: state.showAreas, provinceCode: code});
  state.labels?.update(state.showAreas ? areaLabelItems() : [], {visible: state.showAreas});
  state.placeLabels?.layout();   // the names keep clear of the chips just rebuilt (see refreshLabelView)
  // Province chips after the district chips: they keep clear of them (installAreaLabels `avoid`), so they lay out second.
  state.provinceLabels?.update(pm ? labelledAreas(pm.provinces, code).sort((a, b) => (b.code === code) - (a.code === code) || b.value - a.value)
    .map(p => ({id: p.code, name: p.name, value: labelValue(p, num), state: p.state, quiet: Boolean(code) && p.code !== code, selected: p.code === code, center: p.label, swatch: p.fill || '',
      title: p.value > 0 ? `${p.name} · ${num(p.value)} ${u.one}` : `${p.name} · ยังไม่มี${u.subject}ในตัวกรองนี้`})) : [], {visible: true});
  renderLegend();
  const st = state.panel.mode === 'station' ? stationById(state.panel.id) : null;
  state.stations?.select(st ? st.id : '', STATION_RADIUS_M);
  const target = twoPoint() ? focusTarget() : null;
  const anchorPoints = target ? [target.anchor] : st ? [[st.lon, st.lat]]
    : (state.selectedArea ? [areaById(state.selectedArea)] : state.focusIds.map(areaById)).filter(Boolean).map(r => r.label).filter(Array.isArray);
  const anchors = anchorPoints.length ? anchorPoints : [state.map.getCenter().toArray()];
  const regions = massingRegions();
  // Buildings come from OpenStreetMap everywhere: this demo carries no CityMETER building-unit files (DATA_METHOD.md §9).
  const ground = openGrounds() || null;
  state.groundsLayer?.show(ground);
  state.groundsAsked = ground?.key || '';
  state.campus?.update({places: campusPlaces()});
  state.massing?.update({regions, hosts: [...(state.campus?.rings() || []), ...litRings()].map(ring => ({ring, joined: true})), anchors, zones: [], enabled: true, city: state.view3d, zoom: state.map.getZoom(), latitude: state.map.getCenter().lat})?.catch(e => console.warn('Massing', e));
  applyJoin();
  state.pins?.layout();
}

/** Below district zoom: the เขต/อำเภอ of the selected จังหวัด under a point ('' outside it or without a filter). */
function provinceViewArea(point) {
  const code = $('province').value;
  if (!code || !state.showAreas) return '';
  const id = state.areaLayers?.hitTest(point) || '';
  return id && areaById(id)?.province === code ? id : '';
}
/** The province frame under a point (its code, or ''). Quiet frames (opacity 0) still answer the query. */
function provinceAt(point) {
  const layers = ['province-fill'].filter(id => state.map.getLayer(id));
  const f = layers.length ? state.map.queryRenderedFeatures(point, {layers})[0] : null;
  return f ? String(f.id ?? f.properties?.id) : '';
}

/** What a building under the pointer would open (null: nothing → the click falls through): its one record, else the building. */
function buildingTarget(point) {
  const b = state.massing?.hitTest(point);
  if (!b || !state.join) return null;
  const key = state.join.keyOfPiece.get(b.id);
  if (!key) return null;
  const rows = buildingRows(key);
  if (!rows.length) return null;
  return rows.length === 1 ? {kind: 'place', id: rows[0].id} : {kind: 'building', key};
}

/**
 * One click handler, in priority order: focus pin → the building being looked at (x-ray: frame it again) → a focus
 * building (its one record or its list; every way in frames the building) → a station → province (country zoom) →
 * district. A click on another เขต/อำเภอ moves there at any zoom from AREA_MIN_ZOOM; a click inside the selected one
 * changes nothing (pan and tilt freely).
 */
/** The places whose buildings are coloured: those that pass the filters, while none is open. The grey buildings leave them out. */
const litPlaces = v => (focusTarget() ? [] : (state.selectedArea ? state.rows : state.scopeAll).filter(r => r.longitude >= v.west && r.longitude <= v.east && r.latitude >= v.south && r.latitude <= v.north && hasPoint(r)).map(r => ({id: r.id, lon: r.longitude, lat: r.latitude, province: r.province, points: r.site?.points})));
const litRings = () => state.lit?.rings() || [];
function onMapClick(e) {
  const point = e.point;
  const r = state.pins?.hitTest(point);
  if (r) { selectPlace(r.id, {fly: false, showPopup: true, fromPin: true}); return; }
  // The building being looked at is drawn over every other building (x-ray): a tap on it frames it again.
  if (state.xray?.hitTest([point.x, point.y]) && frameFocus()) return;
  if (state.lit?.at(point)) return;                       // a coloured building opens its own place
  const hit = buildingTarget(point);
  if (hit?.kind === 'place') { selectPlace(hit.id, {fly: false, showPopup: true, fromPin: true}); return; }
  if (hit?.kind === 'building') { selectBuilding(hit.key); return; }
  const station = state.stations?.hitTest(point);
  if (station) { selectStation(station); return; }
  if (belowAreaZoom()) {
    // Province view: a เขต/อำเภอ of the selected จังหวัด; anywhere else a province frame (another จังหวัด).
    const area = provinceViewArea(point);
    if (area) { if (area !== state.selectedArea) selectArea(area, {fromMap: true}); return; }
    const code = provinceAt(point);
    if (code && code !== $('province').value) selectProvince(code);
    return;
  }
  if (!state.showAreas) return;
  const id = state.areaLayers?.hitTest(point) || '';
  if (id && id !== state.selectedArea) selectArea(id, {fromMap: true});
}

/** Pointer feedback (one query per frame): pointer over anything clickable, outline on another district. */
function onMapMove(e) {
  onMapMove.point = e.point;
  if (onMapMove.frame) return;
  onMapMove.frame = requestAnimationFrame(() => {
    onMapMove.frame = 0;
    const map = state.map, p = onMapMove.point;
    if (!map || !state.loaded || !p) return;
    const pinRow = state.pins?.hitTest(p) || null;
    // A record under a fine pointer opens its card (icon chips); leaving it closes the card.
    state.placeLabels?.hover(pinRow);
    let over = Boolean(pinRow) || Boolean(state.xray?.hitTest([p.x, p.y])) || Boolean(buildingTarget(p)) || Boolean(state.stations?.hitTest(p));
    let area = '';
    if (!over && belowAreaZoom()) {
      const inProvince = provinceViewArea(p);
      if (inProvince) area = inProvince === state.selectedArea ? '' : inProvince;
      else { const code = provinceAt(p); over = Boolean(code) && code !== $('province').value; }
    } else if (!over && state.showAreas && map.getZoom() >= AREA_MIN_ZOOM) {
      area = state.areaLayers?.hitTest(p) || '';
      if (area === state.selectedArea) area = '';
    }
    state.areaLayers?.hover(area);
    over = over || Boolean(area);
    map.getCanvas().style.cursor = over ? 'pointer' : '';
  });
}

function installSpatialLayers() {
  const map = state.map;
  state.loaded = true;
  state.parts.follow(state.map);
  // MapLibre 5.6.2 throws in its tile cover when the pitched building camera zooms out through 13–14 (js/shell/maplibre-guard.js).
  guardRetainedTiles(map, maplibregl.getVersion?.());
  // After a programmatic ease on terrain MapLibre 5.6.2 stops clamping the centre to the ground (js/shell/maplibre-guard.js).
  guardElevationFreeze(map, maplibregl.getVersion?.());
  const palette = basemapPalette(theme());
  state.provinceLayers = state.provincesGeo?.features?.length ? installProvinceLayers(map, state.provincesGeo) : null;
  state.areaLayers = installAreaLayers(map, {areas: state.frames.areas()});
  // While nothing is open, the places of a close view stand in their buildings (js/shell/lit-places.js); the grey ones leave them out.
  try { state.lit = installLitPlaces(map, {places: litPlaces, fetchJSON, scene: LOOK, beforeId: MASSING_BEFORE, onChange: () => updateSpatialLayers(), onSelect: ({id}) => selectPlace(id, {fly: false, showPopup: true, fromPin: true})}); }
  catch (e) { state.lit = null; console.warn('Place buildings unavailable', e); }
  state.massing = installMassing(map, {
    beforeId: MASSING_BEFORE,
    // The open building is drawn in the data colour (LDS map.activeLayer), read from the theme.
    colors: {quiet: palette.massingQuiet, focus: palette.massingFocus, ground: palette.ground, venue: cssVar('--map-active-layer') || undefined},
    tileUrl: t => (state.tileTemplate ? state.tileTemplate.replace('{z}', t.z).replace('{x}', t.x).replace('{y}', t.y) : ''),
    // A phone shapes the focus buildings round the camera only (js/shell/maplibre-guard.js#mapBudget).
    budget: state.budget.level === 'full' ? null : state.budget,
    onResult: result => {
      const status = $('map-status');
      status.dataset.massing = `${result.features || 0}`;
      status.dataset.cmBuildings = `${result.cm?.kept || 0}`;
      state.buildingSources = {osm: result.osm || 0, cm: result.cm?.kept || 0};
      if (result.tiles) state.groundsRead = state.groundsAsked;   // the buildings round the open grounds are read
      applyJoin();
      renderLegend();
    },
  });
  // The grounds of the open place and the line round them, under its buildings (js/grounds.js).
  try { state.groundsLayer = installGroundsLayer(map, {lineBefore: state.massing.layerIds.city}); }
  catch (e) { state.groundsLayer = null; console.warn('Grounds layer unavailable', e); }
  // The building being looked at, drawn over every other building and over road names (below place labels and pins).
  // The whole campus of the mall the open listing stands in: every building of its checked site (js/shell/venue-campus.js).
  state.campus = installSiteCampus(map, {fetchJSON, beforeId: MASSING_BEFORE, colors: xrayColors, onChange: () => updateSpatialLayers(), onError: e => console.warn('Venue sites unavailable', e?.message || e)});
  try { state.xray = installVenueXray(map, {beforeId: VENUE_XRAY_BEFORE, colors: xrayColors()}); }
  catch (e) { state.xray = null; console.warn('Building x-ray unavailable', e); }
  // Rail stations (CityMETER · Transit): quiet, clickable context under the pins.
  try { state.stations = installStationLayer(map, state.data.stations); }
  catch (e) { state.stations = null; console.warn('Station layer unavailable', e); }
  state.pins = installBranchPins(map, $('map'), {
    reservedBottom: bottomSpace,
    onSelect: r => selectPlace(r.id, {fly: false, showPopup: true, fromPin: true}),
    onHover: (r, el) => state.placeLabels?.hover(r, el),
    // Icon + number (icons instead of long text); the sentence stays in the title.
    onLayout: stats => renderMapStatus(stats),
  });
  // Terrain mode at hilly sites (js/shell/terrain.js): 3D ground + hillshade; the district fill switches off at site scale.
  try {
    state.terrain = installTerrain(map, {beforeId: 'water', colors: terrainColors(), onChange: active => {
      setFillSwitchZoom(map, active ? TERRAIN.minZoom : FILL_MAX_ZOOM);
      state.terrainActive = active;
      renderLegend();
      state.labels?.layout();
      onGroundChange();
    }, onLoaded: onGroundChange, site: () => (twoPoint() ? focusTarget()?.anchor || null : null), pool: state.budget.terrainPool});
    state.terrain.setEnabled(state.view3d && state.budget.terrain);
  } catch (e) { state.terrain = null; console.warn('Terrain unavailable', e); }
  state.placeLabels = installPlaceLabels(map, $('map'), {
    onSelect: r => selectPlace(r.id, {fly: false, showPopup: true, fromPin: true}),
    bounds: () => state.pins?.bounds?.() || {left: 0, top: 0, right: map.getContainer().clientWidth, bottom: map.getContainer().clientHeight, exclusions: []},
    // In the building view a name never sits on the building being looked at (as the district chips).
    avoid: () => { const b = buildingScreenBox(); return b ? [{left: b.minX - 4, right: b.maxX + 4, top: b.minY - 4, bottom: b.maxY + 4}] : []; },
    radius: (r, zoom) => (zoom >= DETAIL_MIN_ZOOM ? Math.max(4, Math.min(20, pinRadius(r, zoom))) : pinRadius(r, zoom)),
    isPhone: mobilePortrait,
    finePointer: () => matchMedia('(hover: hover) and (pointer: fine)').matches,
    num,
    groupName: r => state.data.groups[r.group]?.short || state.data.groups[r.group]?.th || '',
    // Place words a label may drop (the map already shows the place): the province in Thai and English.
    placesOf: r => { const p = provinceByCode(r.province); return [p?.th, p?.en, ...(r.province === 'BKK' ? ['กรุงเทพฯ', 'กรุงเทพ', 'Bangkok'] : [])].filter(Boolean); },
  });
  updatePins();
  updateSpatialLayers();
  if (!state.initialCameraDone) {
    state.initialCameraDone = true;
    // A map started again after a lost context returns to where the reader was (a building view is framed anew).
    const resume = state.resumeView; state.resumeView = null;
    const r = state.panel.mode === 'place' ? rowById(state.panel.id) : null;
    // A deep link to a place with a reference point of its own opens on its building (a 90 m box until the tiles
    // arrive); a place on its venue's reference point on the ground round it; a station on its radius.
    if (twoPoint() && frameFocus({instant: true})) state.userCamera = false;
    else if (resume) state.map.jumpTo(resume);
    else if (state.panel.mode === 'station') fitStation(stationById(state.panel.id), {instant: true});
    else if (hasPoint(r)) fitPlacePoint(r, {instant: true});
    else if (r && (r.area || r.province)) fitRecord(r.area ? areaById(r.area) : provinceRecord(r.province), {maxZoom: 15, instant: true});
    else fitMap({instant: true});
    state.lastPreset = cameraPreset();
  }
  scheduleLabelView();
}

/**
 * The attribution (OpenStreetMap / OpenMapTiles / CityMETER) must stay readable: its live height — expanded on
 * load, compact after the first drag — becomes --attrib-height, which keeps the phone dock above it while it is open.
 * Folded to its (i) button (`is-attrib-compact`, 0.3.5) the phone dock drops to the tray and leaves the button its corner.
 */
function trackAttribution(map) {
  const panel = map.getContainer().closest('.map-panel');
  const el = map.getContainer().querySelector('.maplibregl-ctrl-attrib');
  if (!panel || !el) return null;
  const set = () => {
    panel.style.setProperty('--attrib-height', `${Math.ceil(el.getBoundingClientRect().height) + 10}px`);
    panel.classList.toggle('is-attrib-compact', el.classList.contains('maplibregl-compact') && !el.classList.contains('maplibregl-compact-show'));
  };
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(set) : null;
  observer?.observe(el);
  if (typeof MutationObserver === 'function') new MutationObserver(set).observe(el, {attributes: true, attributeFilter: ['class']});
  set();
  return observer;
}

/**
 * Ramp tick labels on the ramp's actual width (the phone dock narrows it): a label that would touch the one before it
 * steps aside; the highest value keeps its tick and the one before it steps aside instead (js/scales.js#rampTicks
 * already spaces them for the narrowest ramp; this is the safety net for fonts and widths it cannot know).
 */
function spaceTicks(root) {
  for (const ramp of root?.querySelectorAll('.ramp-ticks') || []) {
    const ticks = [...ramp.querySelectorAll('.ramp-tick')];
    ticks.forEach(t => t.classList.remove('is-crowded'));
    if (ticks.length < 3 || !ramp.offsetWidth) continue;
    const shown = [ticks[0]];
    for (const t of ticks.slice(1)) {
      const last = t === ticks.at(-1);
      while (shown.length > 1 && shown.at(-1).getBoundingClientRect().right + 4 > t.getBoundingClientRect().left) {
        if (!last) break;
        shown.pop().classList.add('is-crowded');
      }
      if (shown.at(-1).getBoundingClientRect().right + 4 > t.getBoundingClientRect().left && !last) { t.classList.add('is-crowded'); continue; }
      shown.push(t);
    }
  }
}

/** The legend's height changes with the measure switch and the ramp (--legend-height); its ticks are spaced again on resize. */
function trackLegend() {
  const panel = document.querySelector('.map-panel'), el = $('map-legend');
  if (!panel || !el) return null;
  const set = () => { panel.style.setProperty('--legend-height', `${Math.ceil(el.offsetParent ? el.getBoundingClientRect().height : 0)}px`); spaceTicks(el); };
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(set) : null;
  observer?.observe(el);
  set();
  return observer;
}

/**
 * The parts that bound the free box of the building view (js/app.js#visibleBox) can change size after a frame — the
 * legend re-rendered for the new zoom, the trays, the phone sheet: once the camera is still, frame the building again
 * in the box it now has (refitOnNewBox; never re-entered from a fit's own jumps, never after a user camera move).
 */
function watchFreeBox() {
  if (typeof ResizeObserver !== 'function') return null;
  let timer = 0;
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!state.loaded || !state.map) return;
      if (state.map.isMoving()) { state.map.once('moveend', later); return; }
      refitOnNewBox();
    }, 150);
  };
  const observer = new ResizeObserver(later);
  for (const el of [$('map'), $('map-legend'), $('insights'), $('results'), $('map-aha'), $('panel')]) if (el) observer.observe(el);
  return observer;
}

/** Thai labels for the map's own controls. */
const MAP_LOCALE = {
  'Map.Title': 'แผนที่รายการศิลปะและแหล่งเรียนรู้', 'NavigationControl.ZoomIn': 'ซูมเข้า', 'NavigationControl.ZoomOut': 'ซูมออก',
  'NavigationControl.ResetBearing': 'หมุนกลับทิศเหนือ (ลากเพื่อหมุนหรือเอียง)', 'Popup.Close': 'ปิด', 'AttributionControl.ToggleAttribution': 'แสดงหรือซ่อนที่มาของแผนที่',
};

function initMap() {
  if (!window.maplibregl) throw new Error('Map library is unavailable');
  try {
    state.mapTheme = theme();
    // What this device's map may hold (a phone: a lighter canvas, fewer cached tiles, focus buildings round the camera).
    state.budget = mapBudget();
    state.map = new maplibregl.Map({container: 'map', center: BANGKOK.center, zoom: BANGKOK.zoom, pitch: 0, maxPitch: 85, attributionControl: {compact: true}, locale: MAP_LOCALE, style: buildMapStyle(state.mapTheme),
      pixelRatio: budgetPixelRatio(state.budget), maxTileCacheZoomLevels: state.budget.cacheZoomLevels});
    $('map').dataset.budget = state.budget.level;
    state.map.addControl(new maplibregl.NavigationControl({showCompass: true, visualizePitch: true}), 'top-right');
    state.attribObserver = trackAttribution(state.map);
    state.legendObserver ||= trackLegend();
    document.fonts?.ready?.then(() => spaceTicks($('map-legend')));
    state.freeBoxObserver ||= watchFreeBox();
    state.labels = installAreaLabels(state.map, $('map'), {className: 'neighborhood-label', hostId: 'area-labels', hostLabel: 'เขต/อำเภอบนแผนที่', minZoom: PROVINCE_VIEW_MIN_ZOOM, verb: 'กดเพื่อสำรวจพื้นที่', onSelect: id => selectArea(id, {fromMap: true}), reservedBottom: labelBottomSpace, maxLabels: 40});
    state.provinceLabels = installAreaLabels(state.map, $('map'), {className: 'province-label', hostId: 'province-labels', hostLabel: 'จังหวัดบนแผนที่', minZoom: 0, maxZoom: PROVINCE_LABEL_MAX_ZOOM, verb: 'กดเพื่อดูจังหวัด', detailZoomClass: false, onSelect: code => selectProvince(code), reservedBottom: labelBottomSpace, maxLabels: 77, avoid: '.neighborhood-label:not([hidden])'});
    state.map.on('zoomend', () => { if (state.loaded) renderLegend(); });
    // Coalesced: a camera fit jumps the map many times in one task; labels and frame loading follow the last position.
    state.map.on('moveend', scheduleLabelView);
    // The open record's terrain chips read the basemap tiles round it: read again once the map has settled there.
    state.map.on('idle', () => { if (state.loaded && state.panel.mode === 'place') fillTerrain(rowById(state.panel.id)); });
    state.map.on('mouseout', () => { state.areaLayers?.hover(''); });
    state.map.on('style.load', installSpatialLayers);
    state.map.on('click', onMapClick);
    state.map.on('mousemove', onMapMove);
    // A camera move started by the user (drag, pinch, wheel, keys): a building found later never moves the camera again.
    state.map.on('movestart', e => { if (e.originalEvent) state.userCamera = true; });
    // tiltWhenNear: any new move calls the pending tilt off; a pitch gesture makes the pitch the reader's.
    state.map.on('movestart', () => clearTimeout(state.tiltTimer));
    state.map.on('pitchstart', e => { if (e.originalEvent) state.readerPitch = true; });
    state.map.on('moveend', tiltWhenNear);
    for (const type of ['wheel', 'touchend', 'pointerup', 'dblclick']) state.map.getCanvasContainer().addEventListener(type, () => { state.readerMovedAt = Date.now(); }, {passive: true});
    state.map.on('error', e => { watchBasemap.error(e); console.warn('Map resource', e.error?.message || e); });
    state.map.on('sourcedata', watchBasemap.data);
    // A lost WebGL context leaves an empty map: start a new one in the same place (js/shell/maplibre-guard.js#watchContext).
    state.contextWatch = watchContext(state.map, () => restartMap('context-lost'));
    fetch(TILEJSON_URL).then(r => r.json()).then(j => { state.tileTemplate = j.tiles?.[0] || ''; if (state.loaded) updateSpatialLayers(); }).catch(e => { partial('basemap'); console.warn('TileJSON', e); });
  } catch (e) {
    state.loaded = false; state.initialCameraDone = false;
    dropMap();
    throw e;
  }
}

/** Take the map down (a failed start, a lost context): observers, labels, layers, then the map itself. */
function dropMap() {
  state.loaded = false; state.initialCameraDone = false;
  for (const cleanup of [() => state.contextWatch?.(), () => state.attribObserver?.disconnect(), () => state.labels?.dispose(), () => state.provinceLabels?.dispose(), disposeSpatial, () => state.map?.remove()]) { try { cleanup(); } catch (err) { console.warn('Map cleanup', err); } }
  state.map = null; state.labels = null; state.provinceLabels = null; state.provinceModel = null; state.contextWatch = null; state.attribObserver = null;
  watchBasemap.reset();
}

/**
 * The basemap's own tiles (roads, water, the buildings of both tiers): when they fail and none has arrived, the page
 * says so (`basemap` in PARTIAL) instead of showing pins on an empty ground; the first tile that arrives takes it back.
 */
const watchBasemap = {
  errors: 0, loaded: false, told: false,
  reset() { this.errors = 0; this.loaded = false; },
  error: e => {
    const w = watchBasemap;
    if (w.loaded || e?.sourceId !== 'openmaptiles') return;
    if (++w.errors >= 3 && !w.told) { w.told = true; partial('basemap'); trouble('basemap-tiles'); }
  },
  data: e => {
    const w = watchBasemap;
    if (w.loaded || e?.sourceId !== 'openmaptiles' || !e.tile || e.tile.state !== 'loaded') return;
    w.loaded = true;
    if (w.told) { w.told = false; window.dispatchEvent(new CustomEvent('citymeter:partial', {detail: {id: 'basemap', resolved: true}})); }
  },
};
/** Tell the launch script the map was in trouble (it keeps the last few for a report and turns the tab lean). */
function trouble(kind, note = '') { window.dispatchEvent(new CustomEvent('citymeter:map-trouble', {detail: {kind, note}})); }

/**
 * A new map in place of one that lost its context (a phone under memory pressure): the launch script marks the tab
 * lean first, so the new map starts with the lighter budget; the camera returns to where it was. Twice at most — a
 * third loss shows the map's own failure card with its button.
 */
function restartMap(reason) {
  if (!state.map) return;
  const view = {center: state.map.getCenter(), zoom: state.map.getZoom(), pitch: state.map.getPitch(), bearing: state.map.getBearing()};
  state.mapRestarts = (state.mapRestarts || 0) + 1;
  trouble(reason, `restart ${state.mapRestarts}`);
  dropMap();
  if (state.mapRestarts > 2) {
    const el = $('map-failure');
    el.hidden = false;
    el.innerHTML = '<p>แผนที่หยุดแสดงผล ข้อมูล ตาราง และกราฟยังใช้งานได้</p><button type="button" class="btn">เปิดแผนที่อีกครั้ง</button>';
    el.querySelector('button').onclick = event => { event.target.disabled = true; state.mapRestarts = 0; startMap(); };
    return;
  }
  state.resumeView = view;
  startMap();
}

async function startMap() {
  const el = $('map-failure');
  // The places in view are framed on their exact points: they come while the map's own code does.
  const near = lookInto();
  try { await loadMapLibrary(); await forParts(near); el.hidden = true; initMap(); }
  catch (e) {
    el.hidden = false;
    el.innerHTML = `<p>โหลดแผนที่ไม่สำเร็จ ข้อมูล ตาราง และกราฟยังใช้งานได้</p><p class="hint">${esc(e.message || '')}</p><button type="button" class="btn">ลองโหลดแผนที่ใหม่</button>`;
    el.querySelector('button').onclick = event => { event.target.disabled = true; startMap(); };
    console.warn(e);
  }
}

/**
 * The building view is 3D (the demo family's rule: a record with a point always shows the two-point perspective of its
 * 3D building): a place or a building chosen on the flat map turns the map 3D, as the 3D button does (the caller
 * updates the layers and frames the building). Returns true when it switched.
 */
function ensure3d() {
  if (state.view3d) return false;
  state.view3d = true;
  $('toggle-3d').setAttribute('aria-pressed', 'true');
  renderLegend();
  return true;
}

/**
 * A phone's plan view turns 3D where the buildings are (a phone panned at building level showed no 3D buildings).
 * Under the open sheet an area or a station is framed flat; the reader who then zoomed to building level saw the
 * buildings from straight above with the 3D button on. Once the map has rested 220 ms after the reader's own move (a
 * move of the page's own that follows a newly opened subject does not count), at
 * the zoom where the focus buildings are drawn (the map budget's, 14 without one), a flat camera takes the 3D preset,
 * as the 3D button does; a tilt the reader's next gesture leaves nearly flat is finished after that gesture. Never
 * against the reader: a pitch set by hand (readerPitch) stands until another subject is opened or the 3D button is
 * pressed.
 */
const TILT_ZOOM = 14, FLAT_PITCH = 20;
function tiltWhenNear(e) {
  clearTimeout(state.tiltTimer);
  if (e?.originalEvent) state.readerMovedAt = Date.now();
  // A wheel zoom and a fling end on a move of the map's own, after the reader's hand has left: the reader's last touch
  // of the map (readerMoved) counts for 2.5 s.
  if (state.readerPitch || Date.now() - (state.readerMovedAt || 0) > 2500) return;
  state.tiltTimer = setTimeout(() => {
    const map = state.map;
    if (!map || state.readerPitch || !state.view3d || !mobilePortrait() || twoPoint() || map.isMoving()) return;
    if (map.getZoom() < (state.budget?.focusZoom || TILT_ZOOM)) return;
    // flat, or left nearly flat by a gesture that cut a camera move short; a building's own frame (twoPoint) is not touched
    if (map.getPitch() >= FLAT_PITCH) return;
    applyPreset(map, cameraPreset(), {animate: animate(), duration: 600});
    state.lastPreset = cameraPreset();
  }, 220);
}

function toggle3d() {
  state.view3d = !state.view3d;
  state.readerPitch = false;
  $('toggle-3d').setAttribute('aria-pressed', String(state.view3d));
  renderLegend();
  updateSpatialLayers();
  if (state.map) {
    // A building being looked at is framed again (two-point in 3D, the same box flat in 2D).
    if (!frameFocus()) applyPreset(state.map, cameraPreset(), {animate: animate()});
    state.lastPreset = cameraPreset();
  }
  saveURL();
}

/* ---------- mobile sheet ---------- */
/**
 * How tall the phone sheet stands (the sheet must leave the map most of a phone's screen): 'peek' for a place, a
 * building, a station or an area — the card's head alone, so the map keeps most of the screen — 'half' for the
 * overview (56 %) and 'full' when the reader opens it. styles.css reads #panel[data-sheet]; the building camera frames
 * again in the strip the sheet leaves (watchFreeBox).
 */
const restSheet = () => (state.panel.mode === 'overview' ? 'half' : 'peek');
function setSheet(next) {
  const panel = $('panel'), grip = $('sheet-grip');
  if (!grip || panel.dataset.sheet === next) return;
  const full = next === 'full', words = full ? 'ย่อแผ่นข้อมูล' : 'ขยายแผ่นข้อมูล';
  panel.dataset.sheet = next;
  grip.setAttribute('aria-expanded', String(full));
  grip.title = words;
  const label = grip.querySelector('.sr-only');
  if (label) label.textContent = words;
  if (!full) panel.scrollTop = 0;
}
const toggleSheet = () => setSheet($('panel').dataset.sheet === 'full' ? restSheet() : 'full');
/** A swipe on the sheet's bar: up opens the sheet whole, down brings it back to its resting height, down again closes it. */
function installSheetSwipe() {
  const bar = $('sheet-bar'), grip = $('sheet-grip');
  if (!bar || !grip) return;
  let startY = null, pointer = null, swipedAt = 0;
  bar.addEventListener('pointerdown', e => { if (!e.target.closest('#sheet-back, #close-mobile-panel')) { startY = e.clientY; pointer = e.pointerId; } });
  const end = e => {
    if (startY === null || e.pointerId !== pointer) return;
    const dy = e.clientY - startY;
    startY = null;
    if (Math.abs(dy) < 28) return; // a tap: the grip's own click
    swipedAt = Date.now();
    if (dy < 0) setSheet('full');
    else if ($('panel').dataset.sheet === 'full') setSheet(restSheet());
    else closeMobilePanel();
  };
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', () => { startY = null; });
  // The click a browser sends after a swipe that ended on the grip is not a second command.
  grip.addEventListener('click', () => { if (Date.now() - swipedAt > 350) toggleSheet(); });
}
/**
 * Open the phone sheet. A building being looked at is framed again in the strip above it (`frame: false` when the
 * caller frames right after, so the camera moves once).
 */
function openMobilePanel({frame = true} = {}) {
  if (!mobilePortrait()) return;
  const wasOpen = $('panel').classList.contains('is-open');
  $('panel').classList.add('is-open');
  $('mobile-panel').setAttribute('aria-expanded', 'true');
  $('map-aha').hidden = true;
  if (frame && !wasOpen && state.loaded && twoPoint()) frameFocus();
}
function closeMobilePanel() {
  const wasOpen = $('panel').classList.contains('is-open');
  $('panel').classList.remove('is-open');
  $('mobile-panel').setAttribute('aria-expanded', 'false');
  if (mobilePortrait()) {
    $('mobile-panel').focus({preventScroll: true});
    if (state.panel.mode === 'overview') renderPanel();
    else if (wasOpen && state.loaded && state.panel.mode === 'area') { const a = areaById(state.panel.id); if (a) fitRecord(a); }
    // The building fills the larger map again.
    else if (wasOpen && state.loaded && twoPoint()) frameFocus();
    updateSpatialLayers();
  }
}

/* ---------- data loading ---------- */
function validFeatureCollection(value) {
  if (value?.type !== 'FeatureCollection' || !Array.isArray(value.features)) return false;
  const position = p => Array.isArray(p) && p.length >= 2 && p.every(Number.isFinite) && Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90;
  const ring = r => Array.isArray(r) && r.length >= 4 && r.every(position);
  const polygon = p => Array.isArray(p) && p.length > 0 && p.every(ring);
  return value.features.every(f => {
    const g = f?.geometry, id = f?.id ?? f?.properties?.id;
    return f?.type === 'Feature' && (typeof id === 'string' || typeof id === 'number') && (g?.type === 'Polygon' ? polygon(g.coordinates) : g?.type === 'MultiPolygon' && g.coordinates.every(polygon));
  });
}

// citymeter-shell 0.7.1 (2026-12-13): right after a release a large file can take tens of seconds to arrive, so each
// data file may take at least 90 s before the page gives up on it; the launch card then reloads the page once.
const DATA_WAIT_MS = 90000;
async function fetchJSON(resource, {timeout = 20000} = {}) {
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), Math.max(timeout, DATA_WAIT_MS));
  try {
    const r = await fetch(resource, {signal: controller.signal, cache: 'no-cache'});
    if (!r.ok) { const e = new Error('โหลดข้อมูลไม่สำเร็จ'); e.status = r.status; throw e; }
    return await r.json();
  } catch (e) { e.resource = resource; e.phase = 'data'; throw e; }
  finally { clearTimeout(timer); }
}

/** Replace a select's options after its first (empty) one. */
function setOptions(id, items) {
  const s = $(id), keep = s.value;
  while (s.options.length > 1) s.remove(1);
  for (const [value, label] of items) { const o = document.createElement('option'); o.value = value; o.textContent = label; s.append(o); }
  s.value = [...s.options].some(o => o.value === keep) ? keep : '';
}

/**
 * The filters of the read, with their listing counts (counted over the read's whole population): the six groups; the
 * categories, or — for the rows that wait — the reasons; the provinces. Every listing is counted here, linked rows
 * included: a filter says how many listings it shows. Called at start and whenever the read changes.
 */
function refreshOptionCounts() {
  const kind = state.metric, own = state.data.rows.filter(r => kind === 'all' || r.kind === kind);
  const groups = new Map(), provinces = new Map(), types = new Map();
  for (const r of own) {
    groups.set(r.groupId, (groups.get(r.groupId) || 0) + 1);
    if (r.province) provinces.set(r.province, (provinces.get(r.province) || 0) + 1);
    if (kind === 'review') for (const t of r.ctypes) types.set(t, (types.get(t) || 0) + 1);
    else if (r.typeId) types.set(r.typeId, (types.get(r.typeId) || 0) + 1);
  }
  const kindGroups = groupsOf(state.data.groups, kind);
  setOptions('group', kindGroups.filter(g => groups.get(g.id)).map(g => [g.id, `${g.th} (${num(groups.get(g.id) || 0)})`]));
  const typeList = kind === 'review' ? state.data.ctypes : state.data.types;
  setOptions('type', typeList.filter(t => types.get(t.id)).sort((a, b) => (types.get(b.id) || 0) - (types.get(a.id) || 0) || COLLATOR.compare(a.th, b.th))
    .map(t => [t.id, `${t.th} (${num(types.get(t.id) || 0)})`]));
  // Only the provinces that hold a listing of the read: a province without one is not a zero to choose.
  setOptions('province', [...provinceList()].filter(p => provinces.get(p.code)).sort((a, b) => COLLATOR.compare(a.th, b.th)).map(p => [p.code, `${p.th} (${num(provinces.get(p.code) || 0)})`]));
  $('type-label').textContent = kind === 'review' ? 'เหตุที่รอตรวจ' : 'ประเภทย่อย';
  $('type').options[0].textContent = kind === 'review' ? 'ทุกเหตุ' : 'ทุกประเภทย่อย';
  $('search').placeholder = kind === 'review' ? 'ค้นหารายการรอตรวจ ประเภท หรือพื้นที่' : 'ค้นหาชื่อรายการ ประเภท หรือพื้นที่';
  $('category-items').innerHTML = kindGroups.map(g => `<span>${cueMarkup(g.series)}${esc(g.th)}</span>`).join('');
  // The closed key shows the shapes themselves (symbols before words).
  $('category-cues').innerHTML = kindGroups.map(g => cueMarkup(g.series)).join('');
}

function restoreFromURL() {
  const p = nav.read();
  // The read first: its type filter (a category or a reason) only exists for it. A record the address opens outside
  // the read it names is shown among every listing.
  const place = (p.get('place') && rowById(p.get('place'))) || null;
  state.metric = KIND_IDS.includes(p.get('metric')) ? p.get('metric') : DEFAULT_METRIC;
  if (place && state.metric !== 'all' && place.kind !== state.metric) state.metric = 'all';
  refreshOptionCounts();
  for (const f of FIELDS) if (p.has(f)) { const v = f === 'province' ? provinceCodeFrom(p.get(f)) : p.get(f); if (f === 'search' || [...($(f).options || [])].some(o => o.value === v)) $(f).value = v; }
  if (['areas', 'mix', 'types'].includes(p.get('view'))) state.view = p.get('view');
  if (p.get('area') && areaById(p.get('area'))) state.selectedArea = p.get('area');
  const areas = p.get('areas') || '';
  if (areas === 'all') { state.autoFocus = false; state.focusAreaIds = []; }
  else state.focusAreaIds = [...new Set(areas.split(','))].filter(id => areaById(id)).slice(0, 3);
  state.view3d = p.get('view3d') !== '0';
  if (state.selectedArea) state.panel = {mode: 'area', id: state.selectedArea};
  const station = stationById(p.get('station'));
  if (station) { state.selectedArea = ''; state.panel = {mode: 'station', id: station.id}; }
  if (place) state.panel = {mode: 'place', id: place.id};
}

/** Browser back / forward (citymeter-shell): show the level the restored address names. */
function restoreFromHistory() {
  for (const f of FIELDS) $(f).value = '';
  Object.assign(state, {view: 'areas', metric: DEFAULT_METRIC, selectedArea: '', focusAreaIds: [], autoFocus: true, panel: overviewPanel(), history: [], buildingSel: null});
  restoreFromURL();
  if (waitFor(openOf()[0], restoreFromHistory, openOf()[1])) return;
  $('toggle-3d').setAttribute('aria-pressed', String(state.view3d));
  update({fit: true});
}

function wireEvents() {
  let timer;
  for (const f of FIELDS) $(f).addEventListener(f === 'search' ? 'input' : 'change', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      state.focusAreaIds = [];
      state.history = [];
      if (f === 'province') state.selectedArea = '';
      state.panel = state.selectedArea ? {mode: 'area', id: state.selectedArea} : overviewPanel();
      update({fit: true});
    }, f === 'search' ? 450 : 0);
  });
  $('filters').addEventListener('reset', () => setTimeout(resetToOverview, 0));
  // Read switch (radio group): click, or arrow keys between the three reads.
  const metrics = [...document.querySelectorAll('[data-metric]')];
  metrics.forEach((b, i) => {
    b.onclick = () => setMetric(b.dataset.metric);
    b.addEventListener('keydown', e => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
      e.preventDefault();
      const step = ['ArrowLeft', 'ArrowUp'].includes(e.key) ? -1 : 1;
      const next = metrics[(i + step + metrics.length) % metrics.length];
      next.focus(); setMetric(next.dataset.metric);
    });
  });
  $('panel-view').addEventListener('click', onPanelAction);
  // The range chips of the area's context (js/trend-view.js): the same section, another window of time.
  $('panel-view').addEventListener('click', event => {
    const chip = event.target.closest('#ctx-trend [data-trend-chip]');
    if (!chip) return;
    state.trend.chip = chip.dataset.trendChip;
    renderPanel();
    document.querySelector(`#ctx-trend [data-trend-chip="${CSS.escape(state.trend.chip)}"]`)?.focus({preventScroll: true});
  });
  $('filter-chips').addEventListener('click', onPanelAction);
  $('map-aha').addEventListener('click', onPanelAction);
  $('crumbs').addEventListener('click', onPanelAction);

  const tabs = [...document.querySelectorAll('[data-view]')];
  tabs.forEach((b, i) => {
    b.onclick = () => { state.view = b.dataset.view; drawChart(); saveURL(); };
    b.addEventListener('keydown', e => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      const j = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      tabs[j].focus(); tabs[j].click();
    });
  });

  $('fit-map').onclick = () => { if (state.map) fitMap(); };
  // ทั้งประเทศ = the whole country with every district filled: no province filter, no focus (?areas=all).
  $('country-map').onclick = () => {
    $('province').value = '';
    state.autoFocus = false; state.focusAreaIds = []; state.selectedArea = '';
    state.panel = overviewPanel(); state.history = [];
    update({fit: true});
    announce('ทั้งประเทศ · ทุกพื้นที่');
  };
  $('toggle-3d').onclick = toggle3d;
  $('toggle-neighborhoods').onclick = () => { state.showAreas = !state.showAreas; $('toggle-neighborhoods').setAttribute('aria-pressed', String(state.showAreas)); updateSpatialLayers(); };
  $('mobile-panel').onclick = () => { $('panel').classList.contains('is-open') ? closeMobilePanel() : openMobilePanel(); };
  $('close-mobile-panel').onclick = closeMobilePanel;
  $('sheet-back').onclick = goBack;
  installSheetSwipe();
  document.querySelector('.skip').onclick = () => { openMobilePanel(); $('dataset-title').focus(); };
  $('toggle-insights').onclick = () => openInsights($('insight-content').hidden);
  if (typeof ResizeObserver === 'function') new ResizeObserver(syncBottomPanel).observe($('insights')); else window.addEventListener('resize', syncBottomPanel);
  $('open-table').onclick = () => { $('results').hidden = false; if (renderTable.stale) renderTable(); closeMobilePanel(); $('toggle-table').focus(); };
  $('toggle-table').onclick = () => { $('results').hidden = true; $('open-table').focus(); };
  $('prev-page').onclick = () => { state.page--; renderTable(); };
  $('next-page').onclick = () => { state.page++; renderTable(); };
  $('theme').onchange = applyTheme;
  const colorMedia = matchMedia('(prefers-color-scheme: dark)');
  const onColorChange = () => { if ($('theme').value === 'auto') applyTheme(); };
  if (colorMedia.addEventListener) colorMedia.addEventListener('change', onColorChange); else colorMedia.addListener(onColorChange);
  matchMedia('(max-width: 760px) and (orientation: portrait)').addEventListener?.('change', () => { if (!mobilePortrait()) $('panel').classList.remove('is-open'); renderPanel(); });
}

/**
 * A part of the data that did not load is said on the page (citymeter-shell 0.6.0, js/shell/launch.js
 * `citymeter:partial`): what is missing and what that does to the result on screen, with a reload that keeps the
 * address. The words live here, by file: [Thai name, Thai effect, English name, English effect].
 */
const PARTIAL = {
  'trend': ['กราฟบริบทของพื้นที่ (จาก Administrative Area)', 'แผงไม่แสดงคนในทะเบียนของพื้นที่ ตัวเลขรายการและแผนที่ยังครบ', 'Area context chart (from Administrative Area)', 'The panel shows no registered population of the area; the listing figures and the map are complete'],
  'data/provinces.geojson': ['กรอบจังหวัด', 'แผนที่ไม่แสดงขอบจังหวัด', 'Province outlines', 'The map shows no province outlines'],
  'grounds': ['ขอบเขตบริเวณของสถานที่ (OpenStreetMap)', 'แผนที่แสดงสถานที่จากหมุดอย่างเดียว ยังไม่มีเส้นขอบและขนาดบริเวณ', 'Outlines of the places’ grounds (OpenStreetMap)', 'The map shows a place by its pin only, without the outline and the size of its grounds'],
  'parts': ['จุดละเอียดและแหล่งข้อมูลของบางจังหวัด', 'จุดของจังหวัดนั้นอาจคลาดได้ราวหนึ่งกิโลเมตร ชื่อและจำนวนยังใช้ได้', 'Exact points and sources of some provinces', 'Points there may be off by about a kilometre; names and counts still hold'],
  'frames': ['เส้นขอบเขต/อำเภอ', 'บางจังหวัดไม่แสดงเส้นขอบเขต/อำเภอบนแผนที่', 'District outlines', 'Some provinces show no district outlines on the map'],
  'basemap': ['แผนที่ฐาน', 'ถนน แหล่งน้ำ และอาคารพื้นหลังอาจไม่แสดง ข้อมูลในแผงและตารางยังใช้ได้', 'Basemap', 'Roads, water and background buildings may be missing; the panel and the table still work'],
};
function partial(key) {
  const words = PARTIAL[key];
  if (!words || typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('citymeter:partial', {detail: {id: key, label: words[0], effect: words[1], labelEn: words[2], effectEn: words[3]}}));
}

async function init() {
  try {
    const [rowsJSON, indexJSON, provincesJSON] = await Promise.all([
      fetchJSON('data/arts-edutainment.json', {timeout: 30000}),
      fetchJSON('data/area-index.json', {timeout: 30000}),
      fetchJSON('data/provinces.geojson', {timeout: 30000}).catch(e => { partial('data/provinces.geojson'); console.warn('Province frames unavailable', e); return null; }),
    ]);
    if (!Array.isArray(indexJSON?.provinces) || !indexJSON.provinces.length || !Array.isArray(indexJSON?.areas?.id)) {
      const e = new Error('Invalid area index'); e.resource = 'data/area-index.json'; e.phase = 'data-schema'; throw e;
    }
    setProvinces(indexJSON.provinces);
    state.index = buildAreaIndex(indexJSON);
    state.provincesGeo = validFeatureCollection(provincesJSON) ? provincesJSON : {type: 'FeatureCollection', features: []};
    state.raw = rowsJSON;
    state.parts = openParts(state.raw, {fetchJSON, onChange: onParts, onError: e => { partial('parts'); console.warn('Part of the register unavailable', e?.message || e); }});
    state.data = decodeDataset(rowsJSON, state.index);
    registerDataNames({index: state.index, data: state.data});
    state.stationById = new Map(state.data.stations.map(s => [s.id, s]));
    if (state.data.dropped) console.warn('Rows outside the area index', state.data.dropped);
    state.rowById = new Map(state.data.rows.map(r => [r.id, r]));
    state.frames = createFrameStore({index: state.index, fetchJSON, version: RELEASE, onLoad: onFramesLoaded,
      onError: (code, e) => { partial('frames'); console.warn('Province outlines unavailable', code, e); $('map-status').dataset.framesError = code; }});
    state.grounds = createGrounds({version: RELEASE, fetchJSON, onLoad: onGrounds,
      onError: e => { partial('grounds'); console.warn('Outlines of grounds unavailable', e); onGrounds(); }});
    restoreFromURL();
    $('toggle-3d').setAttribute('aria-pressed', String(state.view3d));
    try { $('theme').value = localStorage.getItem(THEME_KEY) || 'auto'; } catch {}
    applyTheme();
    wireEvents();
    // A name typed opens what it names (js/shell/finder.js; the names of this page: js/find.js).
    state.finder = installFinder({register: FIND, context: () => ({data: state.data, index: state.index}), rows: text => filterRows(state.data.rows, {...values(), search: text}).length, unit: 'แห่ง'});
    // A neighbourhood of this kind lies over the view: every place it counts is on the map, whatever the page put in focus by itself.
    watchZone(() => { update(); });
    // A link to a place opens on its exact point: its part is waited for a moment, never longer.
    if (openOf().some(x => x.length)) await forParts(state.parts.need(partsOf(...openOf())));
    update();
    if (state.panel.mode !== 'overview') openMobilePanel();
    state.started = true;
    window.dispatchEvent(new CustomEvent('citymeter:ready'));
    startMap();
  } catch (e) {
    window.dispatchEvent(new CustomEvent('citymeter:load-error', {detail: {message: 'โหลดข้อมูลศิลปะและแหล่งเรียนรู้ไม่สำเร็จ กรุณาลองอีกครั้ง', resource: e.resource, status: e.status, phase: e.phase || 'startup', diagnostic: e.message}}));
    console.error(e);
  }
}

// Developer hook for live tuning in a browser console (not an API; may change without notice).
window.__citymeter = {state, get map() { return state.map; }, update, fitMap, updateSpatialLayers, applyPreset: (name, opts) => state.map && applyPreset(state.map, name, opts), fitPitched: (b, opts) => state.map && fitPitched(state.map, b, opts), cameraPadding, visibleBox, focusTarget: () => focusTarget(), focusShape: () => focusShape(), frameFocus, selectPlace, selectStation, selectBuilding, buildingRows, setMetric, buildMapStyle};

init();
