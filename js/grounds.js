/**
 * Arts and Edutainment · the grounds of a place: the outline OpenStreetMap maps under the listing's name (or another spelling of it).
 *
 *   data/grounds.json   {schema, licence, osmDataDate, rows: [[key, OpenStreetMap element, square metres, MultiPolygon rings
 *                       in lon/lat, metres from the listing's point to the outline (0: the point stands in it), the day of the
 *                       OpenStreetMap data when it is not the file's], …]}. Read
 *                       once, when a listing that has an outline is opened (OUTLINED names them), never at start.
 *
 * An opened listing with an outline is its whole site: a line round a quiet ground, both in foundation tones (never a data
 * colour), every building the map draws inside it, and a camera that takes all of it. Every number of that scene — the
 * camera by width, the reach of the solid neighbours, how quiet they are — is the family's (js/look.js).
 * An outline is matched to its listing by the name and the position of the shape, read one by one. It is not the area of a title deed, it
 * counts nothing and it moves nothing: a listing's point that stands outside the outline stays where the register puts it,
 * and the panel says how far away that is.
 */
import {LOOK} from './look.js';
import {GEOJSON_MAXZOOM} from './map-layers.js';
import {CAMERA, fitBuilding} from './shell/camera.js';
import {interiorOf} from './shell/building-join.js';
import {pointInRing} from './shell/geometry.js';

export const GROUNDS_SCHEMA = 'citymeter-arts-grounds/1';
export const GROUNDS_LICENCE = '© OpenStreetMap contributors (ODbL 1.0)';
export const GROUNDS_LAYERS = Object.freeze({fill: 'site-ground', casing: 'site-ground-casing', line: 'site-ground-line'});
export const SQM_PER_RAI = 1600;
/** The ground lies on the bare land, under the greens, the water and the roads of the basemap: a lake in a garden stays a lake. */
const GROUND_BEFORE = 'landcover-wood';
const SOURCE = 'site-grounds';
const NOTHING = Object.freeze({type: 'FeatureCollection', features: []});

/** The listings that have an outline: the keys of data/grounds.json (tests/grounds.test.js compares the two), known at start so that the file is asked for only when one of them is opened. */
export const OUTLINED = Object.freeze('0245f6c1ea73 02932fdee117 03cdda286851 042b2ba9a0cc 052518b3eec2 0582e3bfa2d2 085c3e31a9f6 089527e7556d 09022d4906c9 091078fd7586 0ae8bc0b5086 0bd5db52e0d1 0dd4479f957b 1440378d50f5 145bd799d240 14abcec07c46 14fc8947c7bd 186c62bcac69 1a63331d3c6f 1b8e098898ce 1cbd60399106 1d7593b18add 1e0cd5f769db 20bc5ef389cf 217ae30f725a 218d7451cccc 2301eb68ff38 275547987d35 29fb0cb72f6d 2abc46824269 2ccd8542b6fa 2d9ca5a0dade 2e13e5ede2b2 2eb15890ef96 32248d4213cc 3307e7b9e5ec 3397d1dc895f 33ff3d1c279f 36c0268bfe3d 3790512a76bf 39201ff65482 3ac9bcb9524c 3b4ad98a71cb 3b4e265cf01d 3d9e8b756c25 42b9762c8a66 42ea8c169fb7 43c73b53f435 43f4b6809c3f 46430a55bfbb 4a75896657a7 4a7a7a5b9164 4bb5b7dfc716 4c5f665a4988 5089097147f2 5105fb28581f 51e93a94e2d3 5968ba77a9bc 664f707e0e8c 6813c8f1624c 6f6a6b2bbfb7 708a519712b7 719220787691 71f9fbe2f08e 72c948e11b2a 7784489b35be 7a158970e03c 7a193b1d7ab3 7f30ba9fdb9a 81fe92fd52be 853d7761d6d4 85c3e60d9b8f 88c5cb8326c9 8abe25a5354a 8de65fdd1cea 8f525682b1a4 90f62179d8a0 91c1f250937f 92a15c76a136 948b1dc5e711 9530f1759ddb 9554c79369f1 96369105cab8 96f8f97c50fb 979cc3e224ff 9a1d23bfe517 9b1f6ee8a1ef 9d6ca207569e 9ea8b29bdbd2 9f3aefc5d3cb a119f25d1f98 a2bcb6e7e17a a2ccaa755c78 a3328b08e7ef a352cba54a27 a379c95cb1fa a3bd432eba91 a41b62bd477e a6027db52cfb a7d5867e518b a8405ec02697 aa49719cdf4e ad5fca18b245 aee063b7bf7e af0cd6ff2d94 af6943d3df1d b3903d823c7b b42dbebee35e b4b6f873d1cd b5d479bf00d3 b7c8c943bfc0 bbd0f284befd bd97448794fa bdf963b97414 be249752fbb4 bf83e19b9a92 c03fca43d367 c088a8bb6850 c0a74007114e c39d866fb7af c3a1005e47f2 c60f948970d6 c708a87f69b2 cb1c53adc94c cd8ca633510c cdb39349c58a d4b48137d590 d6e1ed1ffb53 d730f25d1aec dac5fac4d649 dc207f71ab6c dd61ecaf0eb2 e01dda191f8d e16107479a6e e1c74b42dcb6 e64021c99bfc e7b5f1596db4 ec2c1315846a ee5b4050b563 f04036822db5 f067b5681dac f4503df9a98d f485c65309f3 f4910b475a53 f6508963eaa4 f6a2a45cde14 fa0e96b3dfb4 fada530a65c1 fc3749ab5435 fc7d0ee8dea8 fd49a4dd5b8b fe7efd4a8d36'.split(' ').map(id => `ART-POS-${id}`));

const boxOf = points => points.reduce(([w, s, e, n], [x, y]) => [Math.min(w, x), Math.min(s, y), Math.max(e, x), Math.max(n, y)], [Infinity, Infinity, -Infinity, -Infinity]);
/** The larger side of what these points cover, in metres. */
export function widthM(points) {
  if (!points?.length) return 0;
  const [w, s, e, n] = boxOf(points);
  return Math.max((e - w) * 111320 * Math.cos((((s + n) / 2) * Math.PI) / 180), (n - s) * 110574);
}

/** The file as Map(key → {key, osm, sqm, rings, pinM, day, outer: the vertices of its outer rings, box}). Throws for another shape of file or one without its licence line. Pure. */
export function readGrounds(json) {
  if (json?.schema !== GROUNDS_SCHEMA || json.licence !== GROUNDS_LICENCE || !Array.isArray(json.rows)) throw new Error('Invalid grounds file');
  const out = new Map();
  for (const [key, osm, sqm, rings, pinM, day] of json.rows) {
    const outer = (rings || []).flatMap(polygon => polygon[0]);
    if (typeof key === 'string' && sqm > 0 && outer.length) out.set(key, {key, osm, sqm, rings, pinM: pinM > 0 ? pinM : 0, day: day || json.osmDataDate || '', outer, box: boxOf(outer)});
  }
  return out;
}

/**
 * The outlines of the page. `of(key)`: null without an outline, or when the file could not be read; undefined while it is on
 * its way (the first call asks for it).
 */
export function createGrounds({keys = OUTLINED, file = 'data/grounds.json', version = '', fetchJSON, onLoad = () => {}, onError = () => {}} = {}) {
  const known = new Set(keys);
  let rows = null, day = '', asked = false, failed = false;
  function ask() {
    if (asked) return;
    asked = true;
    fetchJSON(`${file}${version ? `?v=${version}` : ''}`, {timeout: 30000}).then(json => [readGrounds(json), json.osmDataDate])
      .then(read => { [rows, day] = read; onLoad(); }, error => { failed = true; onError(error); });
  }
  const has = key => !failed && known.has(key);
  return {
    has,
    of(key) { if (!has(key)) return null; if (!rows) { ask(); return undefined; } return rows.get(key) || null; },
    /** The day of the OpenStreetMap data the outlines were read from ('' until the file is here). */
    get day() { return day; },
  };
}

/** What the camera holds of an opened place: its outline, and its own point when that stands outside (both stay in view). */
export const framePoints = (g, point = null) => (g.pinM > 0 && point ? [...g.outer, point] : g.outer);

/**
 * The camera of an opened place with an outline: the family's for the width of what is framed (js/look.js cameraOnOpen: corner-on
 * up to its limit, a wider place from above). From above too when the place's buildings reach over less than half of the
 * frame: then the ground, or the way from the point to the place, is what there is to see. `reachM`: how far the buildings
 * reach; null while the map's buildings are not read yet, when the width of the ground itself stands in for it.
 */
export const groundsCamera = (frameM, groundM, reachM = null) => ((reachM ?? groundM) * 2 < frameM ? LOOK.open.wide.camera : LOOK.cameraOnOpen('point', frameM));

/** The solid neighbours round what is framed (js/look.js around), for the massing's regions. */
export const groundsRegion = points => LOOK.around(points);

/** The widest view a site is fitted to: from this zoom on the map draws the buildings of a focus one by one. */
export const GROUNDS_MIN_ZOOM = LOOK.tiles.focusMinZoom;
/** Seen from above: everything that must stay in view inside the free box of the map. `phoneZoom`: never below the zoom a phone's buildings are drawn from. */
export const fitGrounds = (map, points, {box, maxZoom, phoneZoom = 0, animate = true}) => fitBuilding(map, points, {box, maxZoom, animate,
  preset: LOOK.open.wide.camera, bearing: CAMERA[LOOK.open.wide.camera].bearing, minZoom: Math.max(GROUNDS_MIN_ZOOM, phoneZoom)});

/** Does a point stand in the outline (inside an outer ring and in none of its holes)? */
export const inGrounds = (point, rings) => rings.some(([outer, ...holes]) => pointInRing(point, outer) && !holes.some(hole => pointInRing(point, hole)));

/**
 * The drawn buildings that stand in the outline: one of a building's pieces has its interior point inside, and then every
 * piece of that building is the place's (one cut by a tile's edge too). Never by a name and never the nearest one.
 * pieces: js/massing.js buildings(); keyOfPiece: Map(piece id → building) of the join.
 * → {of: the outline's key, refs: piece ids, reachM: how far they reach}. Pure.
 */
export function buildingsInGrounds(pieces, g, keyOfPiece = null) {
  const [w, s, e, n] = g.box, buildingOf = p => keyOfPiece?.get(p.id) ?? `piece:${p.id}`, mine = new Set();
  for (const p of pieces || []) {
    const [pw, ps, pe, pn] = p.bbox || boxOf(p.outer);
    if (pe < w || pw > e || pn < s || ps > n || mine.has(buildingOf(p))) continue;
    if (inGrounds(interiorOf(p.outer), g.rings)) mine.add(buildingOf(p));
  }
  const inside = mine.size ? pieces.filter(p => mine.has(buildingOf(p))) : [];
  return {of: g.key, refs: inside.map(p => p.id), reachM: widthM(inside.flatMap(p => { const b = p.bbox || boxOf(p.outer); return [[b[0], b[1]], [b[2], b[3]]]; }))};
}

/** The size of a mapped ground for a reader: {rai: '0.08 ไร่', sqm: '121 ตร.ม.'} — two decimals under one rai, one under a hundred; never rounded to zero. */
export function sizeWords(sqm) {
  const say = (v, digits) => v.toLocaleString('th-TH', {maximumFractionDigits: digits}), rai = sqm / SQM_PER_RAI;
  return {rai: rai < 0.01 ? 'น้อยกว่า 0.01 ไร่' : `${say(rai, rai < 1 ? 2 : rai < 100 ? 1 : 0)} ไร่`, sqm: `${say(Math.max(1, Math.round(sqm)), 0)} ตร.ม.`};
}

function tone(name, fallback) {
  const value = typeof document === 'undefined' ? '' : getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

/** The ground and the line of the open place. `lineBefore`: the first layer of the buildings, which stand on both. */
export function installGroundsLayer(map, {lineBefore = undefined} = {}) {
  const L = GROUNDS_LAYERS, under = id => (id && map.getLayer(id) ? id : undefined);
  // Wider close by: a line that lies on the ground is seen foreshortened from the building camera.
  const width = (far, near) => ['interpolate', ['linear'], ['zoom'], 13, far, 17, near, 20, near * 2];
  const layout = {'line-join': 'round', 'line-cap': 'round'};
  map.addSource(SOURCE, {type: 'geojson', data: NOTHING, maxzoom: GEOJSON_MAXZOOM});
  map.addLayer({id: L.fill, type: 'fill', source: SOURCE, paint: {'fill-color': tone('--surface-beige-tint', '#F2F1DF')}}, under(GROUND_BEFORE));
  map.addLayer({id: L.casing, type: 'line', source: SOURCE, layout, paint: {'line-color': tone('--surface-card', '#FCFCFA'), 'line-width': width(3.5, 6)}}, under(lineBefore));
  map.addLayer({id: L.line, type: 'line', source: SOURCE, layout, paint: {'line-color': tone('--map-selected-stroke', '#176B82'), 'line-width': width(1.8, 3)}}, under(lineBefore));
  let shown = '';
  return {
    /** Draw the outline of an opened place; null takes it off the map. */
    show(g) {
      if ((g?.key || '') === shown) return;
      shown = g?.key || '';
      map.getSource(SOURCE)?.setData(g ? {type: 'Feature', properties: {}, geometry: {type: 'MultiPolygon', coordinates: g.rings}} : NOTHING);
    },
    dispose() {
      for (const id of Object.values(L)) if (map.getLayer(id)) map.removeLayer(id);
      if (map.getSource(SOURCE)) map.removeSource(SOURCE);
    },
  };
}
