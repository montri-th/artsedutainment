/**
 * CityMETER · Arts and Edutainment — the names a reader of this page may type (js/shell/finder.js lists them and opens what they name).
 * A museum, a gallery or a learning place by its name; a group or a type of them; the site it is in.
 */
import {provinces, setProvinces, decodeDataset} from './model.js';
import {areaWord, buildAreaIndex} from './areas.js';

export const SEARCH_KINDS = Object.freeze([{id: 'group', auto: true}, {id: 'type', auto: true}, {id: 'place'}, {id: 'station', level: 'station'}]);
/** Words a name may begin with, or carry, that people add or leave out; an array is one word written several ways. */
export const SEARCH_HEADS = Object.freeze([['พิพิธภัณฑสถาน', 'พิพิธภัณฑ์'], 'หอศิลป์', 'ศูนย์', 'museum', 'gallery', 'the']);
export const SEARCH_HINT = 'ลองชื่อพิพิธภัณฑ์ หอศิลป์ แหล่งเรียนรู้ ประเภท หรือพื้นที่';

/** Every entry, the few groups first, then the places. */
export function* searchEntries({data, index}) {
  const byCode = new Map(provinces().map(p => [p.code, p])), places = new Map();
  const within = r => {
    const key = r.area || r.province || '';
    if (!places.has(key)) { const a = r.area ? index.byId.get(r.area) : null, p = byCode.get(r.province); places.set(key, [a?.name, a?.nameEn, p?.th, p?.en]); }
    return places.get(key);
  };
  for (const g of data.groups) yield {id: g.id, kind: 'group', name: g.th, nameEn: g.en, aka: [g.short]};
  for (const t of data.types) yield {id: t.id, kind: 'type', name: t.th, nameEn: t.en};
  for (const s of data.stations) yield {id: s.id, kind: 'station', name: s.name, nameEn: s.nameEn, station: s};
  for (const r of data.rows) yield {id: r.id, kind: 'place', name: r.name, nameEn: r.nameEn || undefined, within: within(r), province: r.province || '', area: r.area || '', weight: r.importance || 0, row: r};
}

/** The line under a name: what it is and where. Thai; an English page translates it part by part. */
export function searchNote(entry, {data, index}) {
  if (entry.kind === 'group') return 'กลุ่ม';
  if (entry.kind === 'type') return 'ประเภท';
  if (entry.kind === 'station') return ['สถานีรถไฟฟ้า', ...(entry.station.lines || [])].join(' · ');
  const r = entry.row, a = r.area ? index.byId.get(r.area) : null, p = provinces().find(x => x.code === r.province);
  return [r.type || data.groups[r.group]?.short, a?.name, p?.th].filter(Boolean).join(' · ');
}

/** The address a name opens, in the shared grammar (js/shell/url.js). */
export function searchAddress(entry) {
  const id = encodeURIComponent(entry.id);
  if (entry.kind === 'group') return `f.group=${id}`;
  if (entry.kind === 'type') return `f.type=${id}`;
  return `e=${entry.kind}:${id}`;
}

/** The files the names come from, and how they are read, for the pictures and titles of shared links. */
export const SEARCH_FILES = Object.freeze({rows: 'data/arts-edutainment.json', index: 'data/area-index.json'});
export function searchContext({rows, index: raw}) { setProvinces(raw.provinces); const index = buildAreaIndex(raw); return {data: decodeDataset(rows, index), index}; }
