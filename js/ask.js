/**
 * Contextual outbound actions: the next question a reader has at each view, answered outside the demo.
 *
 *  - ถาม Google AI — Google Search with a question written for the view: a place (is it open to visitors, the opening
 *    hours and fees, getting there), a district or a station (which museums, galleries and learning places are there),
 *    a building, or the country/province overview. Google answers at the top of the results (AI Overview) and its AI
 *    Mode tab carries the question on. Never a link straight into AI Mode (`udm=50`): Google stops one that comes from
 *    another site at “Continue with this search?”. The answers are Google's and are never brought back into this page;
 *  - Street View — only where the view has a point of its own (a place's own reference point, or a station's reference
 *    point, which is not an entrance: the label says "ใกล้"); the reference point of the retail venue a place stands
 *    in is not offered (it is not the place's own position);
 *  - Google Maps — a search by name + district + province (or a kind of place + place).
 *
 * Pure: builds labels and https URLs from public names only (no user data, no internal ids). The Google names on the
 * buttons say where the answers come from (no caveat lines).
 * An English page (citymeter-shell 0.5.1) asks in English, with the English names the data gives (js/lang.js); the
 * button labels are translated by js/shell/i18n.js like the rest of the page.
 */
import {LANG, englishName} from './shell/i18n.js';

const enc = encodeURIComponent;
export const googleAskURL = q => `https://www.google.com/search?q=${enc(q)}`;
export const mapsSearchURL = q => `https://www.google.com/maps/search/?api=1&query=${enc(q)}`;
export const streetViewURL = (lat, lon) => (Number.isFinite(lat) && Number.isFinite(lon)
  ? `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat.toFixed(6)},${lon.toFixed(6)}` : '');

const clean = s => String(s ?? '').replace(/\s+/g, ' ').trim();
const join = (...parts) => clean(parts.filter(Boolean).join(' '));
const WHAT_TH = 'พิพิธภัณฑ์ หอศิลป์ และแหล่งเรียนรู้';
const WHAT_EN = 'museums, galleries and learning places';
/**
 * ctx: {kind: 'place'|'building'|'area'|'station'|'overview', row?, area?: {place, province}, station?, province?,
 *       point?: {lat, lon, role}, rows?, metric?}
 * → [{id, label, href, note}] in display order (only the actions that apply).
 */
export function contextActions(ctx = {}, lang = LANG) {
  if (lang === 'en') return contextActionsEnglish(ctx);
  const out = [], place = ctx.area ? join(ctx.area.place, ctx.area.province) : '';
  const add = (id, label, href, note = '') => { if (href) out.push({id, label, href, note}); };
  if (ctx.kind === 'place' && ctx.row) {
    const r = ctx.row, name = clean(r.name || r.nameEn), at = place ? `(${place})` : '';
    add('ai', 'ถาม Google AI', googleAskURL(`${join(name, at)} เปิดให้เข้าชมไหม เวลาเปิดปิดและค่าเข้าชมเท่าไร มีอะไรน่าสนใจ และเดินทางไปอย่างไร`));
    add('maps', 'Google Maps', mapsSearchURL(join(name, ctx.area?.place, ctx.area?.province)));
  } else if (ctx.kind === 'building') {
    const names = [...new Set((ctx.rows || []).map(r => clean(r.name || r.nameEn)).filter(Boolean))].slice(0, 2);
    add('ai', 'ถาม Google AI', googleAskURL(`${join(names.join(' และ '), place)} อยู่ที่เดียวกันไหม และที่นี่มีอะไรให้ชมบ้าง`));
  } else if (ctx.kind === 'area' && ctx.area) {
    add('ai', 'ถาม Google AI', googleAskURL(`${WHAT_TH}ใน${clean(ctx.area.place)} ${clean(ctx.area.province)} มีที่ไหนบ้าง เปิดวันไหน และเดินทางอย่างไร`));
    add('maps', 'Google Maps', mapsSearchURL(`พิพิธภัณฑ์ หอศิลป์ ${join(ctx.area.place, ctx.area.province)}`));
  } else if (ctx.kind === 'station' && ctx.station) {
    const s = ctx.station, line = (s.lines || []).join(' ');
    add('ai', 'ถาม Google AI', googleAskURL(`${WHAT_TH}ใกล้สถานี${clean(s.name)}${line ? ` (${clean(line)})` : ''} มีที่ไหนบ้าง เดินไปกี่นาที และเปิดกี่โมง`));
    add('maps', 'Google Maps', mapsSearchURL(`พิพิธภัณฑ์ หอศิลป์ ใกล้สถานี${clean(s.name)}`));
  } else if (ctx.kind === 'overview') {
    const where = clean(ctx.province) || 'ประเทศไทย';
    add('ai', 'ถาม Google AI', googleAskURL(`${WHAT_TH}ใน${where}ที่น่าไปมีที่ไหนบ้าง และช่วงนี้มีนิทรรศการอะไร`));
  }
  const p = ctx.point;
  if (p && p.role !== 'reference' && Number.isFinite(p.lat) && Number.isFinite(p.lon)) {
    add('streetview', p.role === 'station' ? 'Street View ใกล้สถานี' : 'Street View', streetViewURL(p.lat, p.lon));
  }
  return out;
}

/** The same actions for an English page: English questions, English names where the data has them. */
function contextActionsEnglish(ctx = {}) {
  const out = [], N = s => englishName(clean(s));
  const add = (id, label, href) => { if (href) out.push({id, label, href, note: ''}); };
  const where = ctx.area ? [N(ctx.area.place), N(ctx.area.province)].filter(Boolean).join(', ') : '';
  if (ctx.kind === 'place' && ctx.row) {
    const r = ctx.row, name = N(r.name || r.nameEn), at = where ? ` (${where})` : '';
    add('ai', 'ถาม Google AI', googleAskURL(`${name}${at}: is it open to visitors, what are the opening hours and fees, what is there to see, and how do I get there?`));
    add('maps', 'Google Maps', mapsSearchURL(join(name, N(ctx.area?.place), N(ctx.area?.province))));
  } else if (ctx.kind === 'building') {
    const names = [...new Set((ctx.rows || []).map(r => N(r.name || r.nameEn)).filter(Boolean))].slice(0, 2);
    add('ai', 'ถาม Google AI', googleAskURL(`Are ${names.join(' and ')}${where ? ` (${where})` : ''} at the same place, and what is there to see?`));
  } else if (ctx.kind === 'area' && ctx.area) {
    add('ai', 'ถาม Google AI', googleAskURL(`Which ${WHAT_EN} are in ${where}, when are they open, and how do I get there?`));
    add('maps', 'Google Maps', mapsSearchURL(`museums and galleries ${where}`));
  } else if (ctx.kind === 'station' && ctx.station) {
    const s = ctx.station, station = N(s.name);
    add('ai', 'ถาม Google AI', googleAskURL(`Which ${WHAT_EN} are near ${station} station, how many minutes' walk, and when are they open?`));
    add('maps', 'Google Maps', mapsSearchURL(`museums and galleries near ${station} station`));
  } else if (ctx.kind === 'overview') {
    const place = N(ctx.province) || 'Thailand';
    add('ai', 'ถาม Google AI', googleAskURL(`Which ${WHAT_EN} in ${place} are worth a visit, and which exhibitions are on now?`));
  }
  const p = ctx.point;
  if (p && p.role !== 'reference' && Number.isFinite(p.lat) && Number.isFinite(p.lon)) add('streetview', p.role === 'station' ? 'Street View ใกล้สถานี' : 'Street View', streetViewURL(p.lat, p.lon));
  return out;
}

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

/** The action bar (icon + short label). '' when nothing applies. */
export function actionBar(ctx) {
  const list = contextActions(ctx);
  if (!list.length) return '';
  return `<div class="ask-bar" role="group" aria-label="ค้นต่อใน Google">${list.map(a => `<a class="ask-link ask-${esc(a.id)}" href="${esc(a.href)}" target="_blank" rel="noopener noreferrer"${a.note ? ` title="${esc(a.note)}"` : ''}><i class="pictogram pic-${a.id === 'ai' ? 'ai' : a.id === 'streetview' ? 'streetview' : 'maps'}" aria-hidden="true"></i><span>${esc(a.label)}</span></a>`).join('')}</div>`;
}
