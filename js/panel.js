/**
 * Reading panel views as HTML strings. Pure: no DOM access, no map.
 *
 * Every actionable element carries data-action (+ data-id / data-value); the app binds one delegated handler.
 * Actions: select-area · select-place · select-building · select-station · select-province · filter-group ·
 * filter-type · set-metric · back · explore-top · clear-focus · open-charts · open-table · clear-filter · leave-area.
 *
 * Copy (the demo family's rule): short Thai in the words of the people deciding where arts and learning places are — a
 * cultural office, a school planning a visit, a developer reading an area; pictograms and small bar charts carry what a
 * sentence used to; no caveat on screen. Exactness comes from the names themselves — “รายการ”, “ผ่านกติกานับ”,
 * “รอตรวจ”, “ตำแหน่งยังไม่ยืนยัน”, “จุดอ้างอิง”, “ระยะตรง”, a rank “จาก N”, the numerator and denominator of every
 * share (visible, or in the tile's title and accessible name) — and from one provenance line per view: dataset ·
 * source · date · boundary, then “วิธีนับ” (DATA_METHOD.md, where the method and its limits live).
 *
 * One register, every listing (shown in full at the owner's request, DATA_METHOD.md §2). The first screen gives both
 * numbers side by side — the listings of the research register and how many of them pass its count rule — and never
 * reads as “the country has N places”: a listing is a source observation, not a field-verified place. Every listing
 * carries its status (js/model.js#STATUS_TH) and, when it waits, the master's reasons. A listing the master links to
 * another published listing (a possible duplicate, a part, a network entry) is listed under that row with the label
 * and is not added into a number (“ไม่นับซ้ำในยอดพื้นที่”). An area without a listing reads “ยังไม่มี”, never 0.
 * Distances are straight lines (the distance pictogram; “ระยะตรง” in titles). A point is never an entrance; a position
 * the register has not checked is named so wherever it is read. A record's pin inside a drawn building is
 * “ในอาคารนี้”, never “ตั้งอยู่ใน”. Sources, methods and ids sit in one closed <details>.
 */
import {LANG} from './shell/i18n.js';
import {thaiSubName} from './lang.js';
import {productionLink, provinceByCode, hasPoint, ownPoint, stationLink, venueLink, subName, METRICS, STATUS_TH, RELATION_TH, NOT_ADDED_TH, UNVERIFIED_TH} from './model.js';
import {areaWord} from './areas.js';
import {cueMarkup} from './cues.js';
import {actionBar} from './ask.js';
import {trendSection} from './context.js';
import {sizeWords} from './grounds.js';

const NUMBER = new Intl.NumberFormat('th-TH', {maximumFractionDigits: 0});
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
export const num = n => NUMBER.format(n);
/** Whole-number share; a non-zero part never prints as 0% ("<1%"). */
export const pct = (part, whole) => (!whole ? '—' : part && Math.round((part / whole) * 100) === 0 ? '<1%' : `${NUMBER.format(Math.round((part / whole) * 100))}%`);
/** A number and its unit never split across lines in running text. */
const nw = html => `<span class="nowrap">${html}</span>`;
const safeURL = value => { try { const u = new URL(value); return u.protocol === 'https:' && !/(^|\.)github(usercontent)?\.com$/.test(u.hostname) ? u.href : ''; } catch { return ''; } };
const hostOf = value => { try { return new URL(value).hostname.replace(/^www\./, ''); } catch { return ''; } };
/** Straight-line distance for display: "320 ม." / "1.4 กม.". */
export const meters = m => (!Number.isFinite(m) ? '' : m < 1000 ? `${num(Math.round(m / 10) * 10)} ม.` : `${(m / 1000).toLocaleString('th-TH', {maximumFractionDigits: 1})} กม.`);
/** A decorative pictogram of the approved subset (js/navigation.js PICTOGRAM_CONTRACT); the text carries the meaning. */
const pic = (kind, cls = '') => `<i class="${cls ? `${cls} ` : ''}pictogram pic-${esc(kind)}" aria-hidden="true"></i>`;
/** The method and its limits (one link at the end of every provenance line). */
export const METHOD_URL = 'DATA_METHOD.md';

export function link(url, label, cls = 'source-link') {
  const u = safeURL(url);
  return u ? `<a class="${cls}" href="${esc(u)}" target="_blank" rel="noopener">${esc(label)}</a>` : '';
}

/** Why a link is not shown (DATA_METHOD.md §8): its own address carries a telephone number, an e-mail address, a LINE account or a personal account. */
export const LINK_WITHHELD_TH = 'ไม่แสดงลิงก์ เพราะที่อยู่ของหน้านั้นมีข้อมูลติดต่อ';
/** A source whose link is withheld: the site's name as text, what it is, and the reason. Never a link. */
const siteName = site => `<span class="source-site" translate="no">${esc(site)}</span>`;

/** The line under a record's name: its English name (Thai page) or its Thai name (English page), when the data has one. */
export function subLine(r, cls, tag = 'p') {
  const thai = thaiSubName(r);
  if (thai) return `<${tag} class="${cls}" lang="th" translate="no">${esc(thai)}</${tag}>`;
  const sub = LANG === 'en' ? '' : subName(r);
  return sub ? `<${tag} class="${cls}">${esc(sub)}</${tag}>` : '';
}

const MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
export function thaiDate(iso) {
  if (!/^\d{4}-\d{2}-\d{2}/.test(iso || '')) return iso || '';
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y + 543}`;
}
/** “8 พ.ย. – 25 ธ.ค. 2569”: the days between which the register checked its rows; one day when they are the same. */
export function thaiDateRange(from, to) {
  const a = thaiDate(from), b = thaiDate(to);
  if (!a || !b || a === b) return b || a;
  return String(from).slice(0, 4) === String(to).slice(0, 4) ? `${a.replace(/ \d{4}$/, '')} – ${b}` : `${a} – ${b}`;
}

/** Metric tile with a decorative pictogram; value may be a preformatted string. `detail` (numerator and denominator)
 *  is the tile's title and part of its accessible text. */
export function metricTile(value, label, kind = '', detail = '') {
  const shown = typeof value === 'string' ? value : num(value);
  return `<div class="metric${kind ? ` metric-${kind}` : ''}"${detail ? ` title="${esc(detail)}"` : ''}>${pic(kind || 'plain', 'metric-symbol')}<strong class="data-number">${esc(shown)}</strong><span>${esc(label)}</span>${detail ? `<span class="sr-only">${esc(detail)}</span>` : ''}</div>`;
}
export const heading = (kind, text, id = '') => `<h3${id ? ` id="${esc(id)}"` : ''}>${pic(kind)}${esc(text)}</h3>`;

const provinceName = code => provinceByCode(code)?.th || code || '';
/** "เขตพระนคร" / "อำเภอเมืองเชียงใหม่". */
const placeName = a => (a ? `${areaWord(a.province)}${a.name}` : '');
/** One word for a list of districts: เขต (all Bangkok), อำเภอ (none), else เขต/อำเภอ. */
export const words = areas => {
  const p = new Set(areas.map(a => a.province));
  return p.size === 1 ? areaWord([...p][0]) : 'เขต/อำเภอ';
};
const valueText = (v, unit) => nw(`<strong class="data-number">${num(v)}</strong> ${esc(unit.one)}`);
/** "อโศก (สุขุมวิท)" — next to the rail pictogram; "สถานีอโศก (สุขุมวิท)" in running text. */
const stationShort = s => (s ? `${s.name}${s.lines?.length ? ` (${s.lines.join(' · ')})` : ''}` : '');
const stationName = s => (s ? `สถานี${stationShort(s)}` : '');
/** The pictogram of a read: a line of the register; the listings that pass the count rule, a point on the map. */
export const KIND_PIC = Object.freeze({all: 'dataset', listed: 'maps', review: 'dataset'});

/* ---------- vocabularies (source details only) ---------- */

/** How the row's district was matched at build time (row.admin). The research master itself has not checked districts. */
export const ADMIN_TH = Object.freeze({
  point: 'เขต/อำเภอที่จุดของรายการตกอยู่ · ทะเบียนวิจัยยังไม่ได้ตรวจเขต/อำเภอ',
  near: 'จุดของรายการอยู่ริมขอบ ใช้เขต/อำเภอที่ใกล้ที่สุดในจังหวัดเดียวกัน',
  province: 'ระบุได้แค่จังหวัด',
});
/** What the point of a record is (row.point): never an entrance; `raw` is a position the register has not checked. */
export const POINT_ROLE_TH = Object.freeze({
  own: 'จุดอ้างอิงที่ทะเบียนวิจัยเลือกแล้ว จาก OpenStreetMap · ไม่ใช่ทางเข้า',
  cited: 'จุดที่หน่วยงาน เจ้าของสถานที่ หรือสารบบเผยแพร่ · ทะเบียนวิจัยตรวจกับชื่อและบริเวณแล้ว · ไม่ใช่ทางเข้า',
  raw: 'ตำแหน่งตามที่สารบบต้นทางระบุ · ทะเบียนวิจัยยังไม่ได้เลือกหรือตรวจ · ไม่ใช่ทางเข้า',
  venue: 'จุดอ้างอิงของศูนย์การค้าที่รายการระบุว่าตั้งอยู่ · ไม่ใช่ตำแหน่งหรือทางเข้าของรายการ',
});
/** Where the rows of a read come from, for the provenance line. */
const SOURCE_TH = Object.freeze({
  all: 'ทะเบียนวิจัย CityMETER · แหล่งตามที่แต่ละรายการระบุ',
  listed: 'ทะเบียนวิจัย CityMETER · แหล่งหลักของแต่ละรายการ',
  review: 'ทะเบียนวิจัย CityMETER · แหล่งตามที่แต่ละรายการระบุ',
});

/**
 * The provenance line every view that shows numbers ends with: dataset · source · date · boundary (each part in
 * `data-prov`, its word for screen readers), then the method link. The sources of the points — the ones the register
 * selected, the positions it has not checked, the retail venues — of the rail stations, of the terrain and of the
 * area's context series join the source part when the view shows them. The date part says when the register checked its
 * evidence (`checked`: the day of the one listing a view is about; else the days of its rounds) and when it was read.
 */
export function provenance(ctx = {}, boundary = '', {rail = false, terrain = false, points = false, cited = false, raw = false, venue = false, checked = ''} = {}) {
  const meta = ctx.meta || {};
  const unit = ctx.unit || METRICS.all;
  const sources = [SOURCE_TH[unit.id] || SOURCE_TH.all,
    points ? `จุดอ้างอิง OpenStreetMap ${thaiDate(meta.point?.readOn || '')}`.trim() : '',
    cited ? 'จุดที่หน่วยงาน เจ้าของสถานที่ หรือสารบบเผยแพร่' : '',
    raw ? `${UNVERIFIED_TH}: ตามที่สารบบต้นทางระบุ` : '',
    venue ? `ทะเบียนศูนย์การค้า CityMETER ${thaiDate(meta.context?.venues?.asOf || '')}`.trim() : '',
    rail ? `CityMETER Transit ${thaiDate(meta.context?.rail?.asOf || '')}`.trim() : '',
    terrain ? `SRTM 30 ม. (2543)${ctx.osmDate ? ` · OSM ${thaiDate(ctx.osmDate)}` : ''}` : '',
    ctx.grounds?.day ? `ขอบเขตบริเวณ OpenStreetMap ${thaiDate(ctx.grounds.day)}` : '',
    // The area's context series (CityMETER Administrative Area) joins the source part while its section shows.
    ctx.trendSource || ''].filter(Boolean);
  const checkedText = checked ? thaiDate(checked) : thaiDateRange(meta.checkedFrom || meta.asOf || '', meta.checkedOn || meta.asOf || '');
  const date = [checkedText ? `ตรวจแหล่ง ${checkedText}` : '', meta.readOn ? `อ่านทะเบียน ${thaiDate(meta.readOn)}` : ''].filter(Boolean).join(' · ');
  return `<p class="hint panel-foot provenance"><span class="prov-part" data-prov="dataset">${pic('dataset')}<span class="sr-only">ชุดข้อมูล </span>CityMETER Arts and Edutainment</span> <span class="prov-part" data-prov="source"><span class="sr-only">แหล่ง</span>จาก ${esc(sources.join(' · '))}</span><span class="prov-part" data-prov="date">${pic('date')}<span class="sr-only">วันที่ </span>${esc(date)}</span><span class="prov-part" data-prov="boundary">${pic('area')}<span class="sr-only">ขอบเขต </span>${esc(boundary)}</span><span class="prov-part prov-method"><a href="${METHOD_URL}" target="_blank" rel="noopener">วิธีนับ</a></span></p>`;
}
/** Which point sources a set of rows brings to the provenance line. */
const pointSources = rows => ({points: rows.some(r => r.point === 'own'), cited: rows.some(r => r.point === 'cited'), raw: rows.some(r => r.point === 'raw'), venue: rows.some(r => r.point === 'venue')});

/* ---------- shared fragments ---------- */

/** Bars per group of the read in the group's series colour + shape cue; value = listings. */
function groupBars(byGroup, unit, national = null) {
  const list = byGroup.filter(g => g.count > 0).sort((a, b) => b.count - a.count || a.index - b.index);
  if (!list.length) return `<p class="hint">ยังไม่มี${esc(unit.subject)}</p>`;
  if (national) return shareBars(list, unit, national);
  const max = Math.max(1, ...list.map(g => g.count));
  return `<ul class="mix-list" aria-label="ประเภท (${esc(unit.one)})">${list.map(g => `
    <li><button type="button" class="mix-row" data-action="filter-group" data-value="${esc(g.id)}" title="ดูเฉพาะ${esc(g.th)}"><span class="mix-label">${cueMarkup(g.series)}${esc(g.short || g.th)}</span>
      <span class="mix-track" aria-hidden="true"><span class="mix-fill category-${g.series}" style="width:${Math.max(3, Math.round((g.count / max) * 100))}%"></span></span>
      <span class="mix-value data-number">${num(g.count)}</span></button></li>`).join('')}</ul>`;
}

/**
 * The groups of an area as shares of its listings, each with the whole country's share as a tick: the bar is the
 * area's share, the tick the country's, the value the area's listings and share. A group at least 1.5 times the
 * country's share (and 3 listings or more) says so.
 */
function shareBars(list, unit, national) {
  const total = list.reduce((s, g) => s + g.count, 0);
  return `<ul class="mix-list share-list" aria-label="ประเภท เทียบทั้งประเทศ (${esc(unit.one)})">${list.map(g => {
    const share = g.count / total, nat = national[g.id] || 0;
    const lift = nat > 0 && g.count >= 3 && share >= nat * 1.5 ? `<span class="share-lift">${(share / nat).toLocaleString('th-TH', {maximumFractionDigits: 1})} เท่าของทั้งประเทศ</span>` : '';
    return `<li><button type="button" class="mix-row" data-action="filter-group" data-value="${esc(g.id)}" title="ดูเฉพาะ${esc(g.th)}"><span class="mix-label">${cueMarkup(g.series)}${esc(g.short || g.th)}</span>
      <span class="mix-track share-track" aria-hidden="true"><span class="mix-fill category-${g.series}" style="width:${Math.max(2, Math.round(share * 100))}%"></span><span class="share-tick" style="left:${Math.round(nat * 100)}%"></span></span>
      <span class="mix-value data-number">${pct(g.count, total)}<small>${num(g.count)}</small></span></button>${lift}<span class="sr-only">ทั้งประเทศ ${pct(Math.round(nat * 1000), 1000)}</span></li>`;
  }).join('')}</ul><p class="hint share-key"><span class="share-tick-key" aria-hidden="true"></span>สัดส่วนทั้งประเทศ</p>`;
}

/** The words of a read's breakdown: categories, or the reasons the rows wait for. */
const DETAIL_WORDS = Object.freeze({
  all: Object.freeze({title: 'ประเภทย่อย', hint: ''}),
  listed: Object.freeze({title: 'ประเภทย่อย', hint: ''}),
  review: Object.freeze({title: 'เหตุที่รอตรวจ', hint: 'รายการหนึ่งมีได้หลายเหตุ'}),
});

/** Categories or reasons, most listings first; each filters the map. */
function typeBars(types, unit, title = '') {
  if (!types.length) return '';
  const max = Math.max(1, ...types.map(t => t.count));
  return `<ul class="mix-list size-list" aria-label="${esc(title || DETAIL_WORDS[unit.id]?.title || 'ประเภทย่อย')} (${esc(unit.one)})">${types.map(t => `
    <li><button type="button" class="mix-row" data-action="filter-type" data-value="${esc(t.id)}" title="ดูเฉพาะ${esc(t.th)}"><span class="mix-label">${esc(t.th)}</span>
      <span class="mix-track" aria-hidden="true"><span class="mix-fill size-fill" style="width:${Math.max(3, Math.round((t.count / max) * 100))}%"></span></span>
      <span class="mix-value data-number">${num(t.count)}</span></button></li>`).join('')}</ul>`;
}

/** The breakdown section of a read. */
function detailSection(p, unit) {
  if (!p.types?.length) return '';
  const w = DETAIL_WORDS[unit.id] || DETAIL_WORDS.all;
  return `<section class="panel-section"><div class="section-heading">${heading(unit.id === 'review' ? 'dataset' : 'segment', w.title)}<span class="hint">${esc(w.hint || unit.one)}</span></div>${typeBars(p.types, unit)}</section>`;
}

/**
 * “สถานะในทะเบียน”: how the listings of a selection read by status — the ones that pass the register's count rule and
 * the ones that wait — two bars that open each read, then the reasons the waiting ones wait for (each opens the waiting
 * rows with that reason). Shown while every listing is read; the other two reads are one status already.
 */
function statusSection(p, unit) {
  if (unit.id !== 'all' || !p.status?.length || !p.listings) return '';
  const max = Math.max(1, ...p.status.map(s => s.count));
  const bars = `<ul class="mix-list status-list" aria-label="สถานะในทะเบียน (${esc(unit.one)})">${p.status.map(s => `
    <li><button type="button" class="mix-row" data-action="set-metric" data-value="${esc(s.id)}" title="ดูเฉพาะรายการที่${esc(s.th)}"${s.count ? '' : ' disabled'}><span class="mix-label">${pic(KIND_PIC[s.id])}${esc(s.th)}</span>
      <span class="mix-track" aria-hidden="true"><span class="mix-fill size-fill" style="width:${s.count ? Math.max(3, Math.round((s.count / max) * 100)) : 0}%"></span></span>
      <span class="mix-value data-number">${num(s.count)}</span></button></li>`).join('')}</ul>`;
  const reasons = p.reasons?.length ? `<p class="hint status-why">เหตุที่รอตรวจ · รายการหนึ่งมีได้หลายเหตุ</p>${typeBars(p.reasons, unit, 'เหตุที่รอตรวจ')}` : '';
  return `<section class="panel-section status-section"><div class="section-heading">${heading('dataset', 'สถานะในทะเบียน')}<span class="hint">${esc(unit.one)}</span></div>${bars}${reasons}</section>`;
}

/** A listing's status in a list line: “ผ่านกติกานับ”, or “รอตรวจ: <the first reason>”. */
const statusText = r => (r.kind === 'listed' ? 'ผ่านกติกานับ' : `รอตรวจ${r.reason ? `: ${r.reason}` : ''}`);
/** What the master links a listing to, for a list line and a chip: “อาจซ้ำกับ <ชื่อ>”, “ส่วนหนึ่งของ <ชื่อ>”. */
export const relationText = r => (!r?.relation ? '' : `${RELATION_TH[r.relation] || ''}${r.parent ? ` ${r.parent.name}` : ''}`);

/** The short line under a record in a list: what it is linked to (not added) · category · status · where · distance. */
function rowMeta(r, {showArea = false, index = null, distance = null} = {}) {
  const area = showArea && index && r.area ? index.byId.get(r.area) : null;
  const d = distance?.get?.(r.id);
  return [r.relation ? `ไม่นับซ้ำ · ${relationText(r)}` : '', r.type, statusText(r),
    area ? placeName(area) : showArea && !r.area ? (r.province ? provinceName(r.province) : 'ยังไม่ระบุจังหวัด') : '',
    Number.isFinite(d) ? meters(d) : ''].filter(Boolean).join(' · ');
}

/**
 * Records: cue (group; an open cue when the position is not verified) + name, then the meta line. A listing the master
 * links to another one stands under it (js/profile-model.js#listOrder) and is marked.
 */
export function placeList(rows, opts = {}) {
  return `<ul class="outlet-list">${rows.map(r => `<li${r.relation && r.parent ? ' class="is-linked"' : ''}><button type="button" class="brand-row" data-action="select-place" data-id="${esc(r.id)}">${cueMarkup(r.series, {className: `row-cue${r.point === 'raw' ? ' is-unverified' : ''}`})}<span class="row-text"><strong>${esc(r.name || r.nameEn || 'ไม่มีชื่อ')}</strong>${subLine(r, 'row-branch', 'span')}<span class="row-meta">${esc(rowMeta(r, opts))}</span></span></button></li>`).join('')}</ul>`;
}

/** "ดูทั้งหมด 193 รายการ" under a shortened list. */
const moreButton = (count, unit) => `<p class="list-more"><button type="button" class="link-button" data-action="open-table">ดูทั้งหมด ${num(count)} ${esc(unit.one)}</button></p>`;

/** Districts ranked by the measure, bars in the map's 41-sample ramp colour (classOf). */
function areaRanking(list, classOf, unit, {title, note = '', limit = 10, showProvince = false, id = 'rank-title'} = {}) {
  const top = list.filter(a => a.value > 0).slice(0, limit);
  if (!top.length) return '';
  const max = Math.max(1, ...top.map(a => a.value));
  return `<section class="panel-section" aria-labelledby="${esc(id)}">
    <div class="section-heading">${heading('area', title, id)}<span class="hint">${esc(note)}</span></div>
    <ol class="rank-list">${top.map((a, i) => {
      const where = `${showProvince ? `${provinceName(a.province)} · ` : ''}${num(a.value)} ${unit.one}`;
      return `<li><button type="button" class="rank-row" data-action="select-area" data-id="${esc(a.id)}" aria-label="อันดับ ${i + 1} ${esc(placeName(a))} ${showProvince ? esc(provinceName(a.province)) : ''} ${num(a.value)} ${esc(unit.one)}">
        <span class="rank-index data-number" aria-hidden="true">${i + 1}</span>
        <span class="rank-name">${esc(placeName(a))}<small>${esc(where)}</small></span>
        <span class="rank-track" aria-hidden="true"><span class="rank-fill" style="width:${Math.max(3, Math.round((a.value / max) * 100))}%;background:${esc(classOf(a))}"></span></span>
        <span class="rank-value data-number" aria-hidden="true">${num(a.value)}</span></button></li>`;
    }).join('')}</ol>
  </section>`;
}

/** Stations of CityMETER · Transit whose 500 m holds the most of the measure (each row at its nearest station). */
function stationRanking(list, unit, {title, limit = 6} = {}) {
  const top = list.slice(0, limit);
  if (!top.length) return '';
  const max = Math.max(1, ...top.map(s => s.value));
  return `<section class="panel-section"><div class="section-heading">${heading('rail', title || `สถานีที่มี${unit.subject}รอบ ๆ มากที่สุด`)}<span class="hint" title="ระยะตรงจากสถานีที่เปิดแล้ว ถึงจุดของรายการ (บางจุดยังไม่ยืนยัน)">${pic('distance', 'hint-pic')}≤ 500 ม.</span></div>
    <ol class="rank-list">${top.map((s, i) => `<li><button type="button" class="rank-row" data-action="select-station" data-id="${esc(s.station.id)}" aria-label="${esc(stationName(s.station))} ${num(s.value)} ${esc(unit.one)}">
      <span class="rank-index data-number" aria-hidden="true">${i + 1}</span>
      <span class="rank-name">${esc(stationShort(s.station))}<small>${esc(`${num(s.count)} ${unit.one}`)}</small></span>
      <span class="rank-track" aria-hidden="true"><span class="rank-fill rail-fill" style="width:${Math.max(3, Math.round((s.value / max) * 100))}%"></span></span>
      <span class="rank-value data-number" aria-hidden="true">${num(s.value)}</span></button></li>`).join('')}</ol></section>`;
}

/** "x จาก y รายการที่มีจุดบนแผนที่ ห่างสถานีที่เปิดแล้วไม่เกิน 500 ม." — the title and accessible text of a rail share. */
const railDetail = (s, unit) => `${num(s.within)} จาก ${num(s.base)} ${unit.one}ที่มีจุดบนแผนที่ ห่างสถานีรถไฟฟ้าที่เปิดแล้วไม่เกิน 500 ม. (ระยะตรง · บางจุดยังไม่ยืนยัน)`;

/** The read switch inside the panel (the same as the legend's): one button per read, the current one pressed. */
function kindSwitch(current) {
  return `<div class="kind-switch" role="group" aria-label="อ่านรายการชุดไหน">${Object.values(METRICS).map(m => `<button type="button" class="btn quiet kind-button" data-action="set-metric" data-value="${esc(m.id)}" aria-pressed="${m.id === current}" title="${esc(m.label)}">${pic(KIND_PIC[m.id])}${esc(m.short)}</button>`).join('')}</div>`;
}

/**
 * “นับในยอดพื้นที่ 1,208 จาก 1,307 รายการ · 99 รายการไม่นับซ้ำ”: the listings a number of the view adds, out of every
 * listing of the selection — said whenever the two differ, so no total is read as the whole list. '' when every
 * listing is added.
 */
function totalsLine(p, unit) {
  if (!p.linked || !p.listings) return '';
  return `<p class="rank-line totals-line" title="รายการที่ทะเบียนวิจัยระบุว่าซ้ำหรืออาจซ้ำกับอีกรายการ เป็นส่วนหนึ่งของอีกรายการ หรือเป็นชื่อเครือข่ายที่แต่ละแห่งมีรายการแยก ยังแสดงในรายชื่อพร้อมป้าย แต่ไม่บวกในยอด">${pic('dataset')}นับในยอดพื้นที่ ${num(p.count)} จาก ${num(p.listings)} ${esc(unit.one)} · ${nw(`${num(p.linked)} ${esc(unit.one)}${esc(NOT_ADDED_TH)}`)}</p>`;
}

/**
 * “มีจุดบนแผนที่ 906 จาก 1,208 รายการ · ทะเบียนเลือกแล้ว 47 · ศูนย์การค้า 26 · ยังไม่ยืนยัน 833 · อีก 302 รายการระบุได้
 * แค่จังหวัด”: how many listings of the selection stand on the map, by the kind of their point — the numerator and
 * denominator of everything the map and the district figures show. '' when the selection holds no listing.
 */
function placementLine(p, unit) {
  if (!p.count) return '';
  const without = p.count - p.points;
  const chosen = p.own + (p.cited || 0);
  const kinds = [chosen ? `ทะเบียนเลือกแล้ว ${num(chosen)}` : '', p.venue ? `จุดอ้างอิงศูนย์การค้า ${num(p.venue)}` : '', p.raw ? `${UNVERIFIED_TH} ${num(p.raw)}` : ''].filter(Boolean).join(' · ');
  return `<p class="rank-line placement-line">${pic('maps')}มีจุดบนแผนที่ ${num(p.points)} จาก ${num(p.count)} ${esc(unit.one)}${kinds ? ` · ${esc(kinds)}` : ''}${without ? ` · อีก ${num(without)} ${esc(unit.one)}ระบุได้แค่จังหวัด` : ''}</p>`;
}

/* ---------- Overview ---------- */

/** The district(s) with the most of the measure outside the leading province — every district tied at that value. */
function outsideLine(insight, home, unit, province) {
  const o = insight.outside;
  if (!o || province || o.value < 2) return '';
  const linkTo = a => `<button type="button" class="link-button" data-action="select-area" data-id="${esc(a.id)}">${esc(placeName(a))}</button> ${esc(provinceName(a.province))}`;
  const tied = o.tied || [o];
  const top = insight.areas[0];
  const lead = `${pic('rank')}อันดับ 1 นอก${esc(home)}`;
  if (tied.length === 1) {
    const more = top && o.value > top.value ? ` · มากกว่าทุก${esc(areaWord(insight.home))}ของ${esc(home)}` : '';
    return `<p class="aha-secondary">${lead}: ${linkTo(tied[0])} ${valueText(o.value, unit)}${more}</p>`;
  }
  const shown = tied.slice(0, 3), rest = tied.length - shown.length;
  return `<p class="aha-secondary">${lead} (เท่ากัน ${num(tied.length)} พื้นที่): ${shown.map(linkTo).join(' · ')}${rest ? ` +${num(rest)}` : ''} · ${valueText(o.value, unit)}</p>`;
}

/** Rail comparison of the district finding as two bars: the focus vs the rest of the province (bases in the title and
 *  for screen readers); hidden when nothing is near rail. */
function railCompare(insight, unit, count, w) {
  const f = insight.rail?.focus, r = insight.rail?.rest;
  if (!f || !r || !f.base || !r.base || !(f.within + r.within)) return '';
  const here = count === 1 ? placeName(insight.areas[0]) : `${num(count)} ${w}นี้`;
  const bar = (label, s) => `<li title="${esc(railDetail(s, unit))}"><span class="mix-label">${esc(label)}</span>
      <span class="mix-track" aria-hidden="true"><span class="mix-fill rail-fill" style="width:${Math.max(2, Math.round((s.within / s.base) * 100))}%"></span></span>
      <span class="mix-value data-number">${pct(s.within, s.base)}</span><span class="sr-only">${esc(railDetail(s, unit))}</span></li>`;
  return `<div class="aha-rail"><p class="aha-rail-title">${pic('rail')}ใกล้รถไฟฟ้า ≤ 500 ม.</p>
    <ul class="mix-list rail-compare">${bar(here, f)}${bar(`${w}อื่น`, r)}</ul></div>`;
}

/**
 * The headline of the first screen: both numbers side by side — the listings of the research register in the selection
 * and how many of them pass the register's count rule — and how many wait. In the other two reads the read's own
 * number stands against every listing of the same selection. Never “the country has N”: the unit is a listing.
 */
function registerHeadline(overview, unit, register) {
  const total = register.listings, pass = register.pass, wait = total - pass;
  if (unit.id === 'listed') {
    return `<h2><span class="aha-number data-number">${num(overview.listings)}</span><span class="aha-headline">รายการผ่านกติกานับของทะเบียน · ${nw(`จาก ${num(total)} รายการในทะเบียนวิจัย`)}</span></h2>${wait ? `
      <p class="aha-copy">${nw(`อีก <strong class="data-number">${num(wait)}</strong> รายการรอตรวจ`)}</p>` : ''}`;
  }
  if (unit.id === 'review') {
    return `<h2><span class="aha-number data-number">${num(overview.listings)}</span><span class="aha-headline">รายการรอตรวจ · ${nw(`จาก ${num(total)} รายการในทะเบียนวิจัย`)}</span></h2>
      <p class="aha-copy">${nw(`<strong class="data-number">${num(pass)}</strong> รายการผ่านกติกานับ`)} · ทุกรายการที่รอมีเหตุกำกับ</p>`;
  }
  return `<h2><span class="aha-number data-number">${num(total)}</span><span class="aha-headline">รายการในทะเบียนวิจัย · ${nw(`<strong class="data-number">${num(pass)}</strong> รายการผ่านกติกานับ`)}</span></h2>
      <p class="aha-copy">${wait ? `${nw(`อีก <strong class="data-number">${num(wait)}</strong> รายการรอตรวจ`)} · ` : ''}ทุกรายการแสดงพร้อมสถานะ</p>`;
}

/**
 * focusMode: 'auto' (default top districts) · 'explicit' (user-chosen) · 'none' (every district).
 * register: {listings, pass} — every listing of the selection whatever the read, and how many pass the count rule.
 */
export function renderOverview({insight, summary, overview, focusMode = 'auto', classOf = () => 'var(--scale-count-3)', provinces = [], unknownProvince = 0,
  province = '', stations = [], register = null, ctx = {}}) {
  const unit = ctx.unit;
  const count = insight.areas.length;
  const w = words(insight.areas);
  const names = insight.areas.map(a => `<button type="button" class="link-button" data-action="select-area" data-id="${esc(a.id)}">${esc(a.name)}</button>`).join(' · ');
  const home = provinceName(insight.home);
  const reg = register || {listings: overview.listings, pass: overview.status?.find(s => s.id === 'listed')?.count || 0};
  let aha;
  if (!overview.listings && focusMode !== 'explicit') {
    aha = `<section class="aha" aria-label="ข้อค้นพบ"><p class="eyebrow">ทะเบียนวิจัย</p><h2>ไม่พบ${esc(unit.subject)}ตามตัวกรองนี้</h2>
      <div class="aha-actions"><button type="button" data-action="clear-filter" data-id="all" class="btn">ล้างตัวกรอง</button></div></section>`;
  } else if (focusMode === 'explicit') {
    aha = `<section class="aha is-focused" aria-label="ข้อค้นพบ"><p class="eyebrow">โฟกัส ${num(count)} ${esc(w)}</p>
      <h2>${insight.areas.map(a => esc(a.name)).join(' · ')}</h2>
      <p class="aha-copy">${valueText(insight.value, unit)}</p>
      <div class="aha-actions"><button type="button" data-action="clear-focus" class="btn">ดูทุกพื้นที่</button><button type="button" data-action="open-charts" class="btn quiet">เปรียบเทียบพื้นที่</button></div></section>`;
  } else {
    // The district finding under the headline: where the listings of the leading province concentrate.
    let finding = '', actions = '<button type="button" data-action="open-table" class="btn">ดูรายชื่อ</button>';
    if (!count && insight.spread) {
      const sw = areaWord(insight.home), sp = insight.spread;
      finding = `<p class="aha-finding">${nw(`${num(sp.areas)} ${esc(sw)}`)}ใน${esc(home)} มี${esc(unit.subject)}เท่ากัน ${esc(sw)}ละ ${num(sp.value)} ${esc(unit.one)}</p>${outsideLine(insight, home, unit, province)}`;
    } else if (count) {
      // One district is named once (and opens); several are counted, then named.
      const where = count === 1
        ? `<button type="button" class="link-button" data-action="select-area" data-id="${esc(insight.areas[0].id)}">${esc(placeName(insight.areas[0]))}</button>`
        : ` ${nw(`${num(count)} ${esc(w)}นี้`)}: ${names}`;
      const total = insight.homeValue ?? insight.homePlacedValue;
      finding = `<p class="aha-finding"><strong class="data-number">${pct(insight.value, total)}</strong> ของ${esc(unit.subject)}ใน${esc(home)} อยู่ใน${where} ${nw(`(<span class="data-number">${num(insight.value)}</span> จาก ${num(total)} ${esc(unit.one)})`)}</p>
      ${railCompare(insight, unit, count, w)}${outsideLine(insight, home, unit, province)}`;
      actions = focusMode === 'auto'
        ? '<button type="button" data-action="clear-focus" class="btn">ดูทุกพื้นที่</button>'
        : `<button type="button" data-action="explore-top" class="btn primary">โฟกัส ${num(count)} ${esc(w)}นี้</button>`;
    }
    aha = `<section class="aha${focusMode === 'auto' && count ? ' is-auto' : ''}" aria-label="ข้อค้นพบ"><p class="eyebrow">ทะเบียนวิจัย${province ? ` · ${esc(provinceName(province))}` : ''}</p>
      ${registerHeadline(overview, unit, reg)}
      ${finding}
      <div class="aha-actions">${actions}<button type="button" data-action="open-charts" class="btn quiet">เปรียบเทียบพื้นที่</button></div></section>`;
  }
  const narrowed = focusMode !== 'none' && count > 0 && summary.count !== overview.count;
  const metrics = `<section class="metrics" aria-label="${narrowed ? 'ตัวเลขของพื้นที่ที่โฟกัส' : 'ตัวเลขรวมของรายการที่เลือก'}">
    ${metricTile(summary.count, `${unit.one}${narrowed ? ' ในโฟกัส' : ''}`, KIND_PIC[unit.id], `นับในยอดพื้นที่ ${num(summary.count)} ${unit.one}${unit.id === 'all' ? ` · ผ่านกติกานับ ${num(summary.listed)} · รอตรวจ ${num(summary.review)}` : ''}`)}
    ${metricTile(summary.areas, narrowed ? w : 'เขต/อำเภอ', 'area', narrowed ? '' : `เขต/อำเภอที่จุดของ${unit.subject}ตกอยู่`)}
    ${metricTile(summary.provinces, 'จังหวัด', 'province')}
  </section>`;
  const scopeText = province ? provinceName(province) : 'ประเทศไทย';
  const provinceRows = p => `<li><button type="button" class="province-row" data-action="select-province" data-id="${esc(p.code)}" aria-label="${esc(p.name)} ${num(p.value)} ${esc(unit.one)} กดเพื่อดูจังหวัด"><i class="province-swatch" style="background:${esc(p.fill)}" aria-hidden="true"></i><span class="province-name">${esc(p.name)}</span><span class="province-count data-number">${num(p.value)}<small>${esc(unit.one)}</small></span></button></li>`;
  const shown = provinces.slice(0, 8), rest = provinces.slice(8);
  const unknown = unknownProvince ? `<p class="hint">ยังไม่ระบุจังหวัด ${nw(`${num(unknownProvince)} ${esc(unit.one)}`)} · อยู่ในรายชื่อและตาราง ไม่อยู่ในยอดของจังหวัดใด</p>` : '';
  const provinceList = provinces.length > 1 ? `<section class="panel-section" aria-labelledby="province-title">
    <div class="section-heading">${heading('province', `จังหวัดที่มี${unit.subject}มากที่สุด`, 'province-title')}<span class="hint">${num(provinces.length)} จังหวัด</span></div>
    <ul class="province-list">${shown.map(provinceRows).join('')}</ul>
    ${rest.length ? `<details class="more-provinces"><summary>อีก ${num(rest.length)} จังหวัด</summary><ul class="province-list">${rest.map(provinceRows).join('')}</ul></details>` : ''}
    ${unknown}</section>` : '';
  const rw = province ? areaWord(province) : 'เขต/อำเภอ';
  const ranking = areaRanking(overview.ranking, classOf, unit, {title: `${rw}ที่มี${unit.subject}มากที่สุด`, note: `${num(overview.ranking.filter(a => a.value > 0).length)} ${rw}`, showProvince: !province});
  const mix = overview.count ? `<section class="panel-section"><div class="section-heading">${heading('segment', 'ประเภท')}<span class="hint">${esc(province ? 'เทียบทั้งประเทศ' : unit.one)}</span></div>${groupBars(overview.mix.byGroup, unit, province ? ctx.national : null)}</section>` : '';
  const rail = stationRanking(stations, unit);
  const context = trendSection(ctx.trendHTML || '');
  return `${kindSwitch(unit.id)}${aha}${metrics}${totalsLine(overview, unit)}${placementLine(overview, unit)}${statusSection(overview, unit)}${provinceList}${ranking}${mix}${detailSection(overview, unit)}${rail}${context}${actionBar({kind: 'overview', province: province ? provinceName(province) : '', metric: unit.id})}${provenance({...ctx, trendSource: context ? ctx.trendSource : ''}, scopeText, {rail: Boolean(rail || insight.rail?.focus?.within), points: overview.own > 0, raw: overview.raw > 0, venue: overview.venue > 0})}`;
}

/* ---------- Empty selections (EVID-05) ---------- */

/**
 * no_data: the register is a research subset, so a district without a listing is not covered yet — said as “ยังไม่มี”,
 * never as a zero — with how many listings of its province stand at province level only and where the same filters
 * match.
 */
function selectionNote(p, place, prov, unit, ctx) {
  if (p.count) return '';
  const provinceOnly = p.provinceUnplaced
    ? `<span>${esc(prov)} มีอีก <strong class="data-number">${num(p.provinceUnplaced)}</strong> ${esc(unit.one)}ที่ระบุได้แค่จังหวัด</span><button type="button" class="btn quiet" data-action="select-province" data-id="${esc(p.area.province)}">ดูทั้งจังหวัด</button>` : '';
  const elsewhere = !provinceOnly && p.scopeCount > 0
    ? `<span>พบในพื้นที่อื่น <strong class="data-number">${num(p.scopeCount)}</strong> ${esc(unit.one)}</span><button type="button" class="btn quiet" data-action="leave-area">ดูพื้นที่ที่พบ</button>`
    : '';
  // A district can hold listings that are all linked to another listing: they stand there and none is added.
  const lead = p.listings
    ? `ยังไม่มี${esc(unit.subject)}ที่นับในยอดของ${esc(place)}${ctx.filtered ? 'ตามตัวกรองนี้' : ''} · มี ${num(p.listings)} ${esc(unit.one)}ที่ทะเบียนผูกกับรายการอื่น`
    : `ยังไม่มี${esc(unit.subject)}ที่มีจุดใน${esc(place)}${ctx.filtered ? 'ตามตัวกรองนี้' : ''}`;
  return `<div class="empty-note" role="note"><strong>${lead}</strong>${provinceOnly}${elsewhere}</div>`;
}

/** “ผ่านกติกานับ 3 · รอตรวจ 22” — the two statuses of a selection in one line (each opens its read). */
function statusLine(p, unit) {
  if (unit.id !== 'all' || !p.status?.length || !p.listings) return '';
  return `<p class="rank-line status-line">${pic('dataset')}${p.status.map(s => `<button type="button" class="link-button" data-action="set-metric" data-value="${esc(s.id)}"${s.count ? '' : ' disabled'}>${esc(s.id === 'listed' ? 'ผ่านกติกานับ' : 'รอตรวจ')} ${num(s.count)}</button>`).join(' · ')}</p>`;
}

/* ---------- District (เขต/อำเภอ) ---------- */

export function renderArea(p, classOf, ctx = {}) {
  if (!p) return '';
  const unit = ctx.unit, a = p.area, w = p.words;
  const place = `${w.area}${a.name}`, prov = provinceName(a.province);
  const rank = p.rank ? `<p class="rank-line">${pic('rank')}อันดับ ${num(p.rank)} จาก ${num(p.rankOf)} ทั่วประเทศ${p.rankProvince && p.rankProvinceOf > 1 ? ` · ${num(p.rankProvince)} จาก ${num(p.rankProvinceOf)} ใน${esc(prov)}` : ''}</p>` : '';
  const listLimit = 30;
  const share = p.count && p.provinceValue ? pct(p.value, p.provinceValue) : '—';
  const shareDetail = p.count && p.provinceValue ? `${num(p.value)} จาก ${num(p.provinceValue)} ${unit.one}ของ${prov}` : '';
  const railShare = p.rail?.base ? pct(p.rail.within, p.rail.base) : '—';
  const head = `<section class="detail-head">
      <button type="button" class="btn quiet back" data-action="back">กลับ</button>
      <p class="eyebrow">${esc(w.area)} · <button type="button" class="link-button" data-action="select-province" data-id="${esc(a.province)}">${esc(prov)}</button></p>
      <h2>${esc(place)}</h2>${LANG === 'en' ? `<p class="subtle" lang="th" translate="no">${esc(place)}</p>` : a.nameEn ? `<p class="subtle">${esc(a.nameEn)}</p>` : ''}
      ${rank}
      ${kindSwitch(unit.id)}
      <div class="metrics compact">${metricTile(p.count ? p.count : '—', unit.one, KIND_PIC[unit.id], p.count ? `${unit.subject}ที่จุดตกใน${place} · นับในยอดพื้นที่` : p.listings ? `ยังไม่มี${unit.subject}ที่นับในยอดของพื้นที่นี้` : `ยังไม่มี${unit.subject}ที่มีจุดในพื้นที่นี้`)}${metricTile(share, `ของ${prov}`, 'province', shareDetail)}${metricTile(railShare, 'ใกล้รถไฟฟ้า', 'rail', p.rail?.base ? railDetail(p.rail, unit) : '')}</div>
      ${statusLine(p, unit)}${totalsLine(p, unit)}${placementLine(p, unit)}
      ${selectionNote(p, place, prov, unit, ctx)}
      ${actionBar({kind: 'area', area: {place, province: prov}, metric: unit.id})}
      <div class="detail-actions">${p.listings ? '<button type="button" class="btn" data-action="open-table">ดูรายชื่อ</button><button type="button" class="btn quiet" data-action="open-charts">เปรียบเทียบพื้นที่</button>' : ''}${link(productionLink({province: a.province, area: a.id}), 'ดูใน CityMETER', 'btn quiet source-link')}</div>
    </section>
`;
  const boundary = `${place} ${prov}`;
  const context = trendSection(ctx.trendHTML || '');
  const foot = {...ctx, trendSource: context ? ctx.trendSource : ''};
  if (!p.listings) return `${head}${context}${provenance(foot, boundary)}`;
  const mix = p.count ? `<section class="panel-section"><div class="section-heading">${heading('segment', 'ประเภท')}<span class="hint">เทียบทั้งประเทศ</span></div>${groupBars(p.byGroup, unit, ctx.national)}</section>` : '';
  return `${head}    ${mix}
    ${detailSection(p, unit)}
    ${stationRanking(p.stations, unit, {title: `สถานีใกล้${unit.subject}`})}
    <section class="panel-section"><div class="section-heading">${heading(KIND_PIC[unit.id], unit.label)}<span class="hint">ตามประเภท</span></div>${placeList(p.rows.slice(0, listLimit))}
      ${p.listings > listLimit ? moreButton(p.listings, unit) : ''}</section>
    ${context}
    ${provenance(foot, boundary, {rail: Boolean(p.rail?.within), ...pointSources(p.rows)})}`;
}

/* ---------- Station (CityMETER · Transit) ---------- */

export function renderStation(p, ctx = {}) {
  if (!p) return '';
  const unit = ctx.unit, s = p.station;
  const building = s.status !== 'operating';
  const listLimit = 40;
  const none = `ยังไม่มี${unit.subject}ที่มีจุดรอบสถานีนี้`;
  const head = `<section class="detail-head station">
      <button type="button" class="btn quiet back" data-action="back">กลับ</button>
      <div class="identity">${pic('rail', 'identity-pic')}<div>
        <p class="eyebrow">สถานีรถไฟฟ้า${s.lines?.length ? ` · ${esc(s.lines.join(' · '))}` : ''}${building ? ` · ${pic('construction')}กำลังสร้าง` : ''}</p>
        <h2>สถานี${esc(s.name)}</h2>${LANG === 'en' ? `<p class="subtle" lang="th" translate="no">สถานี${esc(s.name)}</p>` : s.nameEn ? `<p class="subtle">${esc(s.nameEn)}</p>` : ''}</div></div>
      <div class="metrics compact">${metricTile(p.count ? p.count : '—', unit.one, KIND_PIC[unit.id], p.count ? '' : none)}${metricTile(p.radius, 'ม. รอบสถานี', 'distance', `ระยะตรงจากจุดอ้างอิงของสถานี ${meters(p.radius)}`)}</div>
      ${statusLine(p, unit)}${totalsLine(p, unit)}${placementLine(p, unit)}
      ${actionBar({kind: 'station', station: s, point: {lat: s.lat, lon: s.lon, role: 'station'}, metric: unit.id})}
      <div class="detail-actions">${link(stationLink(s), 'ดูใน CityMETER Transit', 'btn quiet source-link')}</div>
    </section>
`;
  const boundary = `รัศมี ${meters(p.radius)} จากสถานี${s.name}`;
  if (!p.listings) return `${head}<div class="empty-note" role="note"><strong>${esc(none)}</strong></div>${provenance(ctx, boundary, {rail: true})}`;
  const mix = p.count ? `<section class="panel-section"><div class="section-heading">${heading('segment', 'ประเภท')}<span class="hint">${esc(unit.one)}</span></div>${groupBars(p.byGroup, unit)}</section>` : '';
  return `${head}    ${mix}
    <section class="panel-section"><div class="section-heading">${heading(KIND_PIC[unit.id], unit.label)}<span class="hint">ใกล้ก่อน</span></div>${placeList(p.rows.slice(0, listLimit), {showArea: true, index: ctx.index, distance: p.distance})}
      ${p.listings > listLimit ? moreButton(p.listings, unit) : ''}</section>
    ${provenance(ctx, boundary, {rail: true, ...pointSources(p.rows)})}`;
}

/* ---------- Building (display-time spatial join) ---------- */

/** Where a drawn building's outline and height come from (per อปท./เขต, js/shell/building-units.js). */
export const BUILDING_SOURCE_TH = Object.freeze({osm: 'OpenStreetMap', cm: 'CityMETER Building V4'});
/** D35 (2026-12-13): an OpenStreetMap building whose own height is OpenMapTiles' default takes the CityMETER Building V4 height of the same building. */
export const HEIGHT_FROM_CM_TH = 'ความสูงประมาณจากแบบจำลองของ CityMETER Building V4';

export function renderBuilding(b, ctx = {}) {
  if (!b) return '';
  const unit = ctx.unit, w = b.words;
  const area = b.area ? `${w.area}${b.area.name}` : '';
  const source = BUILDING_SOURCE_TH[b.kind] || BUILDING_SOURCE_TH.osm;
  // “สูงราว”: a CityMETER height is the dataset's model estimate, an OSM height a tag or the schema's default; the
  // source is named in the title and in the provenance line.
  const height = b.height != null ? `<span title="${b.heightFrom === 'osm-cm' ? HEIGHT_FROM_CM_TH : `ความสูงจาก ${esc(source)}`}">สูงราว ${num(Math.round(b.height))} ม.</span>` : '';
  const withPoint = b.rows.find(ownPoint);
  return `<section class="detail-head building">
      <button type="button" class="btn quiet back" data-action="back">กลับ</button>
      <p class="eyebrow">${pic('building')} ${b.area ? `<button type="button" class="link-button" data-action="select-area" data-id="${esc(b.area.id)}">${esc(area)}</button>` : 'อาคาร'}${height ? ` · ${height}` : ''}</p>
      <h2>${esc(unit.subject)}ในอาคารนี้</h2>
      <div class="metrics compact">${metricTile(b.count, unit.one, KIND_PIC[unit.id])}</div>
      ${actionBar({kind: 'building', rows: b.rows, area: b.area ? {place: area, province: provinceName(b.area.province)} : null,
        point: withPoint ? {lat: withPoint.latitude, lon: withPoint.longitude, role: 'point'} : null, metric: unit.id})}
    </section>
    <section class="panel-section"><div class="section-heading">${heading(KIND_PIC[unit.id], unit.label)}<span class="hint">${num(b.count)}</span></div>${placeList(b.rows.slice(0, 40), {showArea: b.areaCount > 1, index: ctx.index})}
      ${b.count > 40 ? moreButton(b.count, unit) : ''}</section>
    ${provenance(ctx, `หมุดในขอบอาคาร ${source}${area ? ` · ${area}` : ''}`, {points: true})}`;
}

/* ---------- One record ---------- */

/** “รอบ ๆ”: the other listings within the radius (straight line), their count and the nearest few, each opening. */
function nearbySection(nb) {
  if (!nb) return '';
  const blocks = nb.kinds.map(k => {
    const list = k.rows.length ? `<ul class="outlet-list nearby-list">${k.rows.map(({row: r, m: d}) => `<li><button type="button" class="brand-row" data-action="select-place" data-id="${esc(r.id)}">${cueMarkup(r.series, {className: `row-cue${r.point === 'raw' ? ' is-unverified' : ''}`})}<span class="row-text"><strong>${esc(r.name || r.nameEn || 'ไม่มีชื่อ')}</strong><span class="row-meta">${esc([meters(d), r.type, statusText(r)].filter(Boolean).join(' · '))}</span></span></button></li>`).join('')}</ul>` : '';
    const value = k.count ? nw(`<strong class="data-number">${num(k.count)}</strong> ${esc(METRICS.all.one)}`) : 'ยังไม่มี';
    return `<div class="nearby-kind"><p class="fact-line">${pic(KIND_PIC.all, 'fact-icon')}รายการอื่น ${value}</p>${list}</div>`;
  }).join('');
  return `<section class="panel-section nearby-section"><div class="section-heading">${heading('distance', `รอบ ๆ ${meters(nb.radius)}`)}<span class="hint" title="ระยะตรงระหว่างจุดของรายการ (บางจุดยังไม่ยืนยัน) ไม่ใช่ระยะเดินทาง">ระยะตรง</span></div>${blocks}</section>`;
}

/** Listings whose point is the very same point (several listings in one retail venue, or one position given twice). */
function samePointSection(nb) {
  if (!nb?.samePointCount) return '';
  return `<section class="panel-section"><div class="section-heading">${heading('maps', 'ใช้จุดเดียวกัน')}<span class="hint">อีก ${num(nb.samePointCount)} ${esc(METRICS.all.one)}</span></div>${placeList(nb.samePoint)}</section>`;
}

/** The rows the master links to this listing — possible duplicates, parts, the sites of a network — each opening. */
function linkedSection(d) {
  if (!d.children?.length) return '';
  const title = d.row.relation === 'network' ? 'แต่ละแห่งของเครือข่ายนี้' : 'รายการที่ทะเบียนผูกกับรายการนี้';
  return `<section class="panel-section linked-section"><div class="section-heading">${heading('dataset', title)}<span class="hint">${num(d.children.length)} ${esc(METRICS.all.one)}</span></div>${placeList(d.children)}</section>`;
}

/**
 * The grounds of the open listing (js/grounds.js): the size of the shape OpenStreetMap maps under its name — never the area of
 * a title deed — and one sentence on where the outline comes from and, for a point outside it, how far away that point is.
 */
function groundsFact(g) {
  if (!g) return '';
  if (g.loading) return `<p class="fact-line grounds-line">${pic('area', 'fact-icon')}<span class="hint">กำลังอ่านขอบเขตบริเวณ</span></p>`;
  const size = sizeWords(g.sqm), out = g.pinM ? ` · หมุดตามทะเบียนอยู่นอกเส้น ห่าง ${num(g.pinM)} ม.` : '';
  return `<p class="fact-line grounds-line">${pic('area', 'fact-icon')}<span>ขนาดบริเวณตามแผนที่ OpenStreetMap</span> ${nw(`<strong class="data-number">${esc(size.rai)}</strong>`)} · ${nw(`<span class="data-number">${esc(size.sqm)}</span>`)} <span class="hint">ไม่ใช่เนื้อที่ตามเอกสารสิทธิ์</span></p>
      <p class="fact-line grounds-note"><span class="hint">เส้นขอบมาจาก OpenStreetMap ณ ${esc(thaiDate(g.day))}${out}</span></p>`;
}

export function renderPlace(d, ctx = {}) {
  if (!d) return '';
  const r = d.row, w = d.words;
  const unit = METRICS.all;
  const prov = provinceName(r.province);
  const coords = hasPoint(r) ? `${r.latitude.toFixed(6)}, ${r.longitude.toFixed(6)}` : '';
  const areaChip = d.area
    ? `<button type="button" class="fact-chip" data-action="select-area" data-id="${esc(d.area.id)}">${pic('area')}${esc(w.area)}${esc(d.area.name)} · ${esc(prov)}</button>`
    : r.province ? `<button type="button" class="fact-chip" data-action="select-province" data-id="${esc(r.province)}">${pic('province')}${esc(prov)}</button>` : '<span class="fact-chip is-quiet">ยังไม่ระบุจังหวัด</span>';
  const typeChip = !r.type ? '' : `<button type="button" class="fact-chip" data-action="filter-type" data-value="${esc(r.typeId)}" title="ดูเฉพาะ${esc(r.type)}">${pic('segment')}${esc(r.type)}</button>`;
  // The status in the register, as the master states it: it passes the count rule, or it waits — with every reason.
  const statusChip = r.kind === 'listed'
    ? `<span class="fact-chip status-chip" title="สถานะตามทะเบียนวิจัย: แหล่งหลักของรายการระบุสถานที่นี้ไว้ ณ วันที่ตรวจ และรายการผ่านกติกานับของทะเบียน · ไม่ใช่การยืนยันภาคสนาม">${pic('dataset')}${esc(STATUS_TH.listed)}</span>`
    : `<span class="fact-chip status-chip" title="สถานะตามทะเบียนวิจัย: รายการนี้ยังรอตรวจ จึงยังไม่อยู่ในยอดนับของทะเบียน">${pic('dataset')}${esc(STATUS_TH.review)}</span>`;
  const reasonChips = r.kind === 'review' ? (r.ctypes || []).map(id => {
    const t = (ctx.ctypes || []).find(x => x.id === id);
    return t ? `<button type="button" class="fact-chip" data-action="filter-type" data-value="${esc(id)}" title="ดูรายการที่รอตรวจด้วยเหตุเดียวกัน">${esc(t.th)}</button>` : '';
  }).join('') : '';
  // What the master links the listing to: it stays visible and is not added into an area total.
  const relationLine = !r.relation ? '' : `<p class="fact-line relation-line" title="ทะเบียนวิจัยผูกรายการนี้กับอีกรายการ การบวกทั้งคู่จะนับสถานที่เดียวกันซ้ำ">${pic('dataset', 'fact-icon')}${esc(NOT_ADDED_TH)} · ${esc(RELATION_TH[r.relation] || '')}${d.parent ? ` <button type="button" class="link-button" data-action="select-place" data-id="${esc(d.parent.id)}">${esc(d.parent.name)}</button>` : ''}</p>`;
  // A site that is added itself and belongs to a network the register also lists as one entry.
  const networkLine = !r.relation && d.parent?.relation === 'network' ? `<p class="fact-line network-line" title="ทะเบียนวิจัยบันทึกชื่อเครือข่ายนี้เป็นอีกรายการหนึ่ง ซึ่งไม่บวกในยอดพื้นที่">${pic('dataset', 'fact-icon')}เครือข่าย: <button type="button" class="link-button" data-action="select-place" data-id="${esc(d.parent.id)}">${esc(d.parent.name)}</button></p>` : '';
  const venueLine = r.venue ? `<p class="fact-line" title="${esc(POINT_ROLE_TH.venue)}">${pic('venue', 'fact-icon')}อยู่ใน ${link(venueLink(r.venue), r.venue.name) || esc(r.venue.name)}</p>` : '';
  const placeLine = r.place && r.place !== r.venue?.name && r.place !== r.venue?.nameEn ? `<p class="fact-line">${pic('building', 'fact-icon')}${esc(r.place)}</p>` : '';
  const from = r.point === 'raw' ? `ระยะตรงจากตำแหน่งที่ยังไม่ยืนยัน` : r.point === 'venue' ? 'ระยะตรงจากจุดอ้างอิงของศูนย์การค้า' : 'ระยะตรงจากจุดอ้างอิง';
  const railChip = r.rail ? `<button type="button" class="fact-chip" data-action="select-station" data-id="${esc(r.rail.station.id)}" title="สถานีที่เปิดแล้วที่ใกล้ที่สุด · ${esc(from)}">${pic('rail')}${esc(stationShort(r.rail.station))} ${nw(esc(meters(r.rail.m)))}</button>` : '';
  const nextChip = r.railNext && (!r.rail || r.railNext.m < r.rail.m)
    ? `<span class="fact-chip" title="สถานีที่กำลังสร้างที่ใกล้ที่สุด · ${esc(from)}">${pic('construction')}${esc(stationShort(r.railNext.station))} ${nw(esc(meters(r.railNext.m)))} · กำลังสร้าง</span>` : '';
  const bd = d.building;
  const buildingChip = bd?.others ? `<button type="button" class="fact-chip" data-action="select-building" data-id="${esc(bd.key)}" title="หมุดของ${esc(unit.subject)}อีก ${num(bd.others)} ${esc(unit.one)}อยู่ในอาคารนี้บนแผนที่">${pic('building')}อีก ${num(bd.others)} ${esc(unit.one)}ในอาคารนี้</button>` : '';
  const pointChip = r.point === 'raw'
    ? `<span class="fact-chip is-unverified" title="${esc(POINT_ROLE_TH.raw)}">${cueMarkup(r.series, {className: 'is-unverified'})}${esc(UNVERIFIED_TH)}</span>`
    : coords ? '' : '<span class="fact-chip is-quiet" title="ทะเบียนวิจัยยังไม่มีจุดของรายการนี้ จึงอยู่ในจังหวัดเท่านั้น">ยังไม่มีจุดบนแผนที่</span>';
  const onOSM = /^https:\/\/www\.openstreetmap\.org\//.test(r.pointRef || '');
  const refLabel = r.point === 'cited' && onOSM ? 'ดูบริเวณที่จุดนี้ตั้งอยู่ใน OpenStreetMap' : r.point === 'own' ? 'ดูจุดนี้ใน OpenStreetMap' : `ที่มาของตำแหน่ง: ${hostOf(r.pointRef) || 'สารบบต้นทาง'}`;
  const refNote = onOSM && r.point !== 'raw' ? ' <span class="hint">© OpenStreetMap contributors (ODbL)</span>' : '';
  const point = coords
    ? `<span class="data-number">${esc(coords)}</span><br><span class="hint">${esc(POINT_ROLE_TH[r.point] || '')}</span>${r.pointRef ? `<br>${link(r.pointRef, refLabel)}${refNote}`
      : r.pointSite ? `<br><span>ที่มาของตำแหน่ง:</span> ${siteName(r.pointSite)}<br><span class="hint">${esc(LINK_WITHHELD_TH)}</span>` : ''}`
    : '<span>ยังไม่มีจุดบนแผนที่</span>';
  const group = d.group;
  const eyebrow = `${esc(unit.label)}${group ? ` · ${esc(group.th)}` : ''}`;
  const source = safeURL(r.source);
  const terrain = ownPoint(r);
  return `<section class="detail-head store">
      <button type="button" class="btn quiet back" data-action="back">กลับ</button>
      <div class="identity"><span class="identity-cue">${cueMarkup(r.series, {className: r.point === 'raw' ? 'is-unverified' : ''})}</span><div>
        <p class="eyebrow eyebrow-cue">${eyebrow}</p>
        <h2>${esc(r.name || r.nameEn || 'ไม่มีชื่อ')}</h2>
        ${subLine(r, 'branch-name', 'p')}</div></div>
      <div class="fact-chips">${statusChip}${reasonChips}${typeChip}${areaChip}${pointChip}${railChip}${nextChip}${buildingChip}</div>
      ${relationLine}${networkLine}${venueLine}${placeLine}${groundsFact(ctx.grounds)}
      ${actionBar({kind: 'place', row: r, area: d.area ? {place: `${w.area}${d.area.name}`, province: prov} : r.province ? {place: '', province: prov} : null,
        point: ownPoint(r) ? {lat: r.latitude, lon: r.longitude, role: 'point'} : hasPoint(r) ? {lat: r.latitude, lon: r.longitude, role: 'reference'} : null, metric: r.kind})}
      <details class="source-details"><summary>ที่มาและพิกัด</summary>
        <dl class="facts">
          <dt>แหล่ง</dt><dd>${source ? `${link(source, hostOf(source) || 'เปิดแหล่ง')} <span class="hint">${r.kind === 'listed' ? 'แหล่งหลักของรายการ' : 'แหล่งที่รายการนี้ระบุ'}</span>`
            : r.sourceSite ? `${siteName(r.sourceSite)}<br><span class="hint">ชื่อเว็บไซต์ของแหล่งที่ทะเบียนอ้าง</span><br><span class="hint">${esc(LINK_WITHHELD_TH)}</span>`
            : '<span>ไม่มีลิงก์แหล่งแบบ https</span>'}</dd>
          <dt>พื้นที่</dt><dd>${esc(ADMIN_TH[r.admin] || '')}</dd>
          <dt>พิกัด</dt><dd>${point}</dd>
          <dt>รหัส</dt><dd><span class="hint data-number">${esc(r.id)}</span></dd>
        </dl>
        <p class="links">${d.area ? link(productionLink({province: r.province, area: r.area}), 'ดูพื้นที่นี้ใน CityMETER') : r.province ? link(productionLink({province: r.province}), 'ดูจังหวัดนี้ใน CityMETER') : ''}</p>
      </details>
    </section>
    ${linkedSection(d)}
    ${samePointSection(d.nearby)}
    ${nearbySection(d.nearby)}
    ${terrain ? `<section class="panel-section terrain-section"><div class="section-heading">${heading('elevation', 'ภูมิประเทศ')}</div>
      <div class="fact-chips terrain-chips" data-terrain-for="${esc(r.id)}"><span class="hint">กำลังอ่านภูมิประเทศ</span></div></section>` : ''}
    ${provenance({...ctx, unit, trendSource: ''}, d.area ? `${w.area}${d.area.name} ${prov}` : prov || 'ยังไม่ระบุจังหวัด', {rail: Boolean(r.rail || r.railNext), terrain, points: r.point === 'own', cited: r.point === 'cited', raw: r.point === 'raw', venue: r.point === 'venue', checked: r.checkedOn})}`;
}

/** Terrain chips (js/shell/terrain.js#terrainChips) as fact chips; '' when nothing is known. */
export function terrainChipsHTML(chips) {
  return chips.map(c => `<span class="fact-chip" title="${esc(c.title)}">${pic(c.kind)}${esc(c.text)}</span>`).join('');
}

/* ---------- Active filter chips ---------- */

export function renderFilterChips(values, labels) {
  const chips = [];
  const push = (key, text) => chips.push(`<li><button type="button" class="filter-chip" data-action="clear-filter" data-id="${esc(key)}" aria-label="ล้างตัวกรอง ${esc(text)}"><span>${esc(text)}</span><i aria-hidden="true">×</i></button></li>`);
  if (values.search) push('search', `ค้นหา “${values.search}”`);
  if (values.group) push('group', labels.group[values.group] || values.group);
  if (values.type) push('type', labels.type[values.type] || values.type);
  if (values.province) push('province', labels.province[values.province] || values.province);
  return chips.length ? `<ul class="filter-chips" aria-label="ตัวกรองที่ใช้อยู่">${chips.join('')}<li><button type="button" class="filter-chip clear-all" data-action="clear-filter" data-id="all">ล้างทั้งหมด</button></li></ul>` : '';
}
