/**
 * Arts and Edutainment · the area's context over time: people in the civil register, the series CityMETER ·
 * Administrative Area publishes on the same Pages site, read with the shared trend module (citymeter-shell,
 * js/shell/trend.js) the way every demo reads a series. Context for the area — the country, a province or a district —
 * never a figure about a place, its visitors or its audience. No file is read from production and none is copied here.
 *
 * One pack per province (`population-pack/<CODE>.json`, citymeter-trend-pack/1) holds the country, the province and
 * its districts for five measures of registered people; `TH.json` holds the country alone. This view takes the measure
 * `population` out of the pack (js/shell/trend.js#trendFromPack). The file is optional: a site that does not carry it
 * does not offer the section. The panel's one provenance line names the file's source while the section shows
 * (`trendSource`).
 */
import {summaryText, chartHtml, badgeHtml, tableHtml, chipsHtml, chipsOf, direction, dateLabel, isMeasured, trendFromPack, TREND_SCHEMA} from './shell/trend.js';

/**
 * Where Administrative Area publishes its trend files, relative to this page as every data fetch is: the demos stand
 * side by side on the CityMETER Pages site and on GitHub Pages.
 */
export const CONTEXT_BASE = '../administrativearea/data/trend/';
/** The series this view reads, and the words of its heading and of its part of the provenance line. */
export const CONTEXT = Object.freeze({
  kind: 'pack', measure: 'population', path: '../administrativearea/data/trend/population-pack/<CODE>.json',
  th: 'คนในทะเบียน', en: 'Registered population',
  sourceTh: 'ทะเบียนราษฎร (CityMETER production)', sourceEn: 'civil register (CityMETER production)',
});
export const MEASURE = Object.freeze({id: CONTEXT.measure});

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

/**
 * The trend address of the page's selection: a district (`BKK/D/1007`), else the province the reader chose (`BKK`),
 * else the country (`TH`).
 */
export const trendAt = ({province = '', area = null} = {}) => (area?.id && area.province ? `${area.province}/D/${area.id}` : province || 'TH');
/** The pack a place reads from: its province's, or the country's. */
export const contextFile = at => `${CONTEXT_BASE}population-pack/${!at || at === 'TH' ? 'TH' : String(at).split('/')[0]}.json`;
/** The trend document of a fetched pack: the measure this view reads. */
export const contextDoc = json => trendFromPack(json, CONTEXT.measure);

/** A file is usable when it is the contract and names the measure this view expects. */
export const validTrend = (doc, id = MEASURE.id) => doc?.schema === TREND_SCHEMA && doc.measure?.id === id && Boolean(doc.areas) && typeof doc.areas === 'object';

/** Ten years where the area's latest definition holds ten, else every period. */
export function defaultChip(doc, at) {
  return chipsOf(doc, at).includes('10y') ? '10y' : 'all';
}
const chipFor = (doc, at, chip) => (chip && chipsOf(doc, at).includes(chip) ? chip : defaultChip(doc, at));

/**
 * The reading of one place with the module's pieces: the question, the sentence, the chart, the badge, the table
 * behind “ดูเป็นตาราง” and the range chips. Empty when the file holds no measured period for the place (the section is
 * then left out, never drawn empty).
 */
export function trendBlocks(doc, at, {chip = '', t = '', nameOf = a => a, lang = 'th', id = MEASURE.id} = {}) {
  if (!at || !validTrend(doc, id) || !(doc.areas[at] || []).some(p => isMeasured(p[2]))) return '';
  const e = lang === 'en';
  const c = chipFor(doc, at, chip);
  const question = e ? doc.display?.questionEn : doc.display?.question;
  return `<div class="trend" data-schema="${TREND_SCHEMA}" data-measure="${esc(doc.measure.id)}" data-scale="${esc(doc.display?.scale || 'landometer-series-10-v8')}">`
    + (question ? `<p class="trend-question">${esc(question)}</p>` : '')
    + `<p class="trend-summary">${esc(summaryText(doc, at, {chip: c, lang, nameOf}))}</p>`
    + chartHtml(doc, at, {chip: c, lang, nameOf, t})
    + badgeHtml(direction(doc, at, {chip: c}), {lang})
    + `<details class="trend-table-fold"><summary>${e ? 'Show as a table' : 'ดูเป็นตาราง'}</summary>${tableHtml(doc, at, {chip: c, lang, nameOf})}</details>`
    + chipsHtml(doc, at, {chip: c, lang})
    + '</div>';
}

/** The file's source as one part of the panel's provenance line, in the page's language (with the date it was read). */
export function trendSource(doc, lang = 'th') {
  if (!validTrend(doc)) return '';
  const read = dateLabel(doc.source?.retrievedAt || '', lang);
  return lang === 'en'
    ? `${CONTEXT.en}: ${CONTEXT.sourceEn} via CityMETER Administrative Area, read ${read}`
    : `${CONTEXT.th}: ${CONTEXT.sourceTh} ผ่าน CityMETER Administrative Area อ่าน ${read}`;
}
