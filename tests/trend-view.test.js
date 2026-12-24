/**
 * The area's context over time (docs/new-demo/STARTER.md §7): people in the civil register, the series CityMETER ·
 * Administrative Area publishes, read by relative URL with the shared trend module.
 *   file     the address of the page's selection (country, province or district) and the URL of its pack · a file that
 *            is not the contract or names another measure is refused
 *   view     the block with the module's pieces · no block for a place the file does not hold · the source for the one
 *            provenance line, in Thai and in English
 *   page     the overview and the district carry the section under a heading that calls it the area's context
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CONTEXT_BASE, CONTEXT, MEASURE, contextDoc, contextFile, trendAt, trendBlocks, trendSource, validTrend, defaultChip} from '../js/trend-view.js';
import {trendSection} from '../js/context.js';
import {TREND_PACK_SCHEMA} from '../js/shell/trend.js';

const read = rel => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const text = html => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ');
// A cut of the published pack: the country, one province and one district (tests/fixtures/context-sample.json).
const sample = JSON.parse(read('tests/fixtures/context-sample.json'));
const doc = contextDoc(sample.json);
const PLACE = sample.province, DISTRICT = `${sample.province}/D/${sample.district}`;
const nameOf = at => ({TH: 'ทั้งประเทศ', [PLACE]: sample.provinceTh, [DISTRICT]: sample.districtTh}[at] || at);

test('the address of a selection and the URL of its pack', () => {
  assert.equal(trendAt(), 'TH');
  assert.equal(trendAt({province: PLACE}), PLACE);
  assert.equal(trendAt({area: {id: sample.district, province: PLACE}}), DISTRICT);
  assert.equal(trendAt({province: 'CMI', area: {id: sample.district, province: PLACE}}), DISTRICT, 'the open district decides');
  assert.equal(CONTEXT_BASE, '../administrativearea/data/trend/');
  assert.equal(contextFile('TH'), '../administrativearea/data/trend/population-pack/TH.json');
  assert.equal(contextFile(PLACE), `../administrativearea/data/trend/population-pack/${PLACE}.json`);
  assert.equal(contextFile(DISTRICT), contextFile(PLACE), 'a district reads its province’s pack');
  assert.deepEqual([CONTEXT.kind, CONTEXT.measure, MEASURE.id], ['pack', 'population', 'population']);
  assert.equal(sample.json.schema, TREND_PACK_SCHEMA);
  assert.ok(validTrend(doc), 'the sample is the contract and names the measure');
  assert.equal(validTrend({...doc, measure: {...doc.measure, id: 'another-measure'}}), false, 'another measure is refused');
  assert.equal(validTrend({...doc, schema: 'something-else/1'}), false, 'another schema is refused');
  assert.equal(validTrend(contextDoc({schema: TREND_PACK_SCHEMA, docs: {}})), false, 'a pack without the measure is refused');
});

test('the block: the module’s pieces for a place the file holds, nothing for one it does not', () => {
  for (const at of ['TH', PLACE, DISTRICT]) {
    const html = trendBlocks(doc, at, {nameOf});
    assert.match(html, /class="trend"/, at);
    assert.match(html, /data-trend-chip=/, `${at}: the range chips`);
    assert.match(html, /data-measure="population"/);
    assert.doesNotMatch(text(html), /undefined|NaN|null/, at);
    assert.ok(['10y', 'all'].includes(defaultChip(doc, at)));
  }
  assert.match(text(trendBlocks(doc, PLACE, {nameOf})), new RegExp(sample.provinceTh));
  assert.match(text(trendBlocks(doc, DISTRICT, {nameOf})), new RegExp(sample.districtTh));
  assert.match(trendBlocks(doc, PLACE, {nameOf, lang: 'en'}), /Show as a table/);
  assert.equal(trendBlocks(doc, '', {nameOf}), '', 'no address, no section');
  assert.equal(trendBlocks(doc, 'ZZZ', {nameOf}), '', 'a place the file does not hold');
  assert.equal(trendBlocks(doc, 'BKK/D/9999', {nameOf}), '', 'a district the file does not hold');
});

test('the source of the file for the one provenance line, in both languages', () => {
  assert.ok(trendSource(doc).startsWith(`${CONTEXT.th}: ${CONTEXT.sourceTh} ผ่าน CityMETER Administrative Area อ่าน `));
  assert.ok(trendSource(doc, 'en').startsWith(`${CONTEXT.en}: ${CONTEXT.sourceEn} via CityMETER Administrative Area, read `));
  assert.equal(trendSource(null), '');
});

test('the panel carries the section as the area’s context, never as visitors, and one provenance line names its source', () => {
  const section = trendSection('<div class="trend">x</div>');
  assert.match(section, /id="ctx-trend"/);
  assert.ok(text(section).includes('บริบทของพื้นที่') && text(section).includes('ไม่ใช่จำนวนผู้เข้าชม'));
  assert.equal(trendSection(''), '', 'no reading, no section');
  const panel = read('js/panel.js');
  const overview = panel.slice(panel.indexOf('export function renderOverview'), panel.indexOf('/* ---------- Empty selections'));
  assert.match(overview, /trendSection\(ctx\.trendHTML/);
  assert.match(overview, /trendSource: context \? ctx\.trendSource : ''/, 'the source is named only while the section shows');
  const app = read('js/app.js');
  assert.match(app, /trendCtx\(\{province: f\.province\}\)/);
  assert.match(app, /trendCtx\(\{area: areaById\(id\)\}\)/);
  assert.match(app, /'trend': \['กราฟบริบทของพื้นที่/, 'a missing context file is said on the page');
  assert.match(app, /#ctx-trend \[data-trend-chip\]/, 'the range chips redraw the section');
  assert.match(read('index.html'), /trend\.css\?v=/);
  assert.match(read('js/trend-view.js'), /from '\.\/shell\/trend\.js'/);
});
