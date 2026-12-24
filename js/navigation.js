/**
 * This demo's navigation on the shared header code: the titles of its controls and its pictogram subset. The
 * nav-7 glyphs and the help dialog are js/shell/navigation.js, the dataset picker js/shell/header.js
 * (citymeter-shell: edit those in every repository at once, js/shell/manifest.json).
 */
import {installNavigation, NAV_GLYPHS, NAV_ICON_CONTRACT} from './shell/navigation.js';
import {installHeader} from './shell/header.js';

export {NAV_GLYPHS, NAV_ICON_CONTRACT};

/**
 * Metric-tile pictograms (a test exception to the LDS nav-7 rule the demo family carries since Luxury Brands; to be
 * registered in LDS if it proves itself). The font is the family's subset, byte for byte: this demo adds no glyph.
 * Glyph → meaning here: area (map) = เขต/อำเภอ · province (location_city) = จังหวัด · segment (category) = ประเภท ·
 * rail (train) = สถานีราง · building (apartment) = อาคาร · maps (location_on) = จุดบนแผนที่ and a counted place ·
 * venue (local_mall) = ศูนย์การค้าที่สถานที่ตั้งอยู่ · distance (straighten) = ระยะตรง · date (event) = วันที่ · rank ·
 * dataset = ชุดข้อมูล and a row held for review · construction · the terrain glyphs (sea, elevation, relief, forest).
 * The other glyphs stay in the font unused. No star glyph: it would read as a rating.
 */
export const PICTOGRAM_CONTRACT = Object.freeze({
  family: 'LDS Material Symbols Rounded Pictogram',
  file: 'assets/icons/material-pictogram-300.woff2', bytes: 3540,
  sha256: '0e68b6b0207bf62a5c592dba7dfb5149dceb951e5548c931289192cb1244f52b',
  manifest: 'assets/icons/material-pictogram-300.json',
  axes: Object.freeze({FILL: 0, wght: 300, GRAD: 0, opsz: 24}),
  glyphs: Object.freeze({area: '\uE55B', province: '\uE7F1', segment: '\uE72C', venue: '\uE54C', ai: '\uE65F', streetview: '\uE56E', maps: '\uE0C8', building: '\uEA40',
    hotel: '\uE53A', rooms: '\uEFDF', rail: '\uE570', meeting: '\uF233', price: '\uEF63', chain: '\uE97A', compare: '\uE915',
    sea: '\uE176', elevation: '\uE564', relief: '\uEA16', forest: '\uEA99',
    rank: '\uF20C', date: '\uE878', distance: '\uE41C', construction: '\uEA3C', dataset: '\uF20E'}),
  status: 'test exception to LDS nav-7 carried by the demo family (2026-10-22; action and building glyphs 2026-10-29; terrain glyphs, rank, date, distance, construction and dataset glyphs 2026-11-01 for short copy)',
  fallback: 'Text labels carry the meaning; pictograms stay hidden until the font has loaded.',
});
const TITLES = {
  'fit-map': 'ปรับแผนที่ให้เห็นพื้นที่ที่โฟกัสหรือพื้นที่ที่เลือก',
  'country-map': 'ดูทั้งประเทศรายจังหวัด',
  'toggle-3d': 'สลับ 3 มิติ / 2 มิติ',
  'toggle-neighborhoods': 'แสดงหรือซ่อนสีและขอบเขตเขต/อำเภอ',
  'mobile-panel': 'เปิดแผงข้อมูลและตัวกรอง',
  'close-mobile-panel': 'กลับไปแผนที่',
  'sheet-back': 'กลับไปหน้าก่อน',
  'open-help': 'เปิดวิธีใช้',
  'open-help-sheet': 'เปิดวิธีใช้',
  'toggle-insights': 'เปิดหรือย่อกราฟเปรียบเทียบพื้นที่',
  'open-table': 'เปิดตารางรายชื่อตามตัวกรอง',
  'toggle-table': 'ปิดตารางและกลับไปแผนที่',
  'search': 'ค้นหาชื่อ ประเภท เขต/อำเภอ หรือจังหวัด',
  'group': 'กรองตามประเภท',
  'type': 'กรองตามประเภทย่อยหรือเหตุที่รอตรวจ',
  'province': 'กรองตามจังหวัด',
  'prev-page': 'ดูหน้าก่อนหน้าของตาราง',
  'next-page': 'ดูหน้าถัดไปของตาราง',
  'tab-areas': 'เปรียบเทียบจำนวนของแต่ละจังหวัดหรือเขต/อำเภอ',
  'tab-mix': 'ดูประเภทในแต่ละจังหวัดหรือเขต/อำเภอ',
  'tab-types': 'ดูประเภทย่อย หรือเหตุที่รายการรอตรวจ',
};

if (typeof document !== 'undefined') {
  installNavigation({titles: TITLES, pictogramProbe: PICTOGRAM_CONTRACT.glyphs.area});
  installHeader();
}
