/**
 * Comparison charts rendered as plain HTML — no chart vendor.
 *
 * Three views share the committed selection (scopeRows: the rows a total adds), the map's membership and the map's
 * measure (one read of the register):
 *  - areas (URL view key `areas`): records per province (country view) or per เขต/อำเภอ (inside a province), bars in
 *    the map's colour (the same 41-sample rank ramp over the same areas, js/scales.js#buildMetricRamp)
 *  - mix: area × group, a numeric table with equal cells (its own 41-sample ramp over the cells that hold a record; a
 *    cell without one is empty and hatched — no record yet, never a measured zero)
 *  - types: the read's own breakdown — its categories, or the reasons the rows that wait are held for — one neutral bar
 *    colour (a category or a reason is not a category of the map)
 * Area marks emit {type: 'area' | 'province', id}; breakdown marks {type: 'type', id}.
 */
import {buildChartModel, areaMatrix, detailRanking} from './chart-model.js';
import {buildMetricRamp, classify, classifyCoverage, rampLegendHTML} from './scales.js';
import {cueMarkup} from './cues.js';
import {areaWord} from './areas.js';
import {provinceByCode} from './model.js';

const NUMBER = new Intl.NumberFormat('th-TH', {maximumFractionDigits: 0});
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const num = n => NUMBER.format(n);
const place = a => (a.level === 'province' ? a.name : `${areaWord(a.province)}${a.name}`);
/** The word of the areas a chart reads: จังหวัด (country view), เขต or อำเภอ (inside a province). */
const levelWord = model => (model.level === 'province' ? 'จังหวัด' : areaWord(model.areas[0]?.province));
const pick = a => ({type: a.level === 'province' ? 'province' : 'area', id: a.id});

function empty(element, message) {
  element.innerHTML = `<div class="chart-empty"><p>${esc(message)}</p></div>`;
}

/** “อีก 35 แห่ง ระบุได้แค่จังหวัด”: the records of the selection the chart's level cannot hold. */
const unplacedNote = (model, unit) => (model.unplacedValue ? ` · อีก ${num(model.unplacedValue)} ${unit.one} ${model.level === 'province' ? 'ไม่ระบุจังหวัด' : 'ระบุได้แค่จังหวัด'}` : '');

function areas(element, model, select, selectedId, unit) {
  // Every area of the reading, not only the 20 drawn: the same ramp as the map's layer of that level.
  const ramp = buildMetricRamp(model.values, {metric: model.metric, unit: unit.one});
  const max = Math.max(1, ...model.areas.map(a => a.value));
  const rows = model.areas.map((a, i) => {
    const cls = classify(a.value, ramp);
    const pressed = a.id === selectedId;
    return `<li><button type="button" class="bar-row${pressed ? ' is-selected' : ''}" data-area="${esc(a.id)}" aria-pressed="${pressed}"
      aria-label="อันดับ ${i + 1} ${esc(place(a))}: ${num(a.value)} ${esc(unit.one)} กดเพื่อดูพื้นที่นี้">
      <span class="bar-rank data-number" aria-hidden="true">${i + 1}</span>
      <span class="bar-label">${esc(place(a))}</span>
      <span class="bar-track" aria-hidden="true"><span class="bar-fill" style="width:${Math.max(2, Math.round((a.value / max) * 100))}%;background:${cls.fill}"></span></span>
      <span class="bar-value" aria-hidden="true"><b class="data-number">${num(a.value)}</b><small>${esc(unit.one)}</small></span>
    </button></li>`;
  }).join('');
  const w = levelWord(model);
  element.innerHTML = `<p class="chart-caption">${esc(unit.subject)}ต่อ${esc(w)} · ${num(model.areas.length)} จาก ${num(model.totalAreas)} ${esc(w)} · สีเดียวกับแผนที่${esc(unplacedNote(model, unit))}</p><ol class="chart-bars">${rows}</ol>`;
  const byId = new Map(model.areas.map(a => [a.id, a]));
  element.querySelectorAll('[data-area]').forEach(b => b.addEventListener('click', () => select(pick(byId.get(b.dataset.area)))));
}

function matrix(element, model, select, selectedId, unit) {
  const m = areaMatrix(model, {areaLimit: 12});
  const ramp = buildMetricRamp(m.cells.map(c => c.value), {metric: model.metric, unit: unit.one});
  const head = m.groups.map(g => `<th scope="col" title="${esc(g.th)}"><span class="matrix-col">${g.series ? cueMarkup(g.series) : ''}<span>${esc(g.short || g.th)}</span></span></th>`).join('');
  const body = m.areas.map(a => {
    const pressed = a.id === selectedId;
    const cells = m.groups.map(g => {
      const cell = m.cells.find(c => c.areaId === a.id && c.groupId === g.id);
      // EVID-05: a cell without a record is “no record yet” (hatched ground, a dash), never a 0.
      const cls = classifyCoverage(cell.value, ramp);
      if (cls.state !== 'measured') return `<td><button type="button" class="matrix-cell is-no_data" data-area="${esc(a.id)}"
        aria-label="${esc(place(a))} × ${esc(g.th)}: ยังไม่มีรายการ กดเพื่อดูพื้นที่นี้" title="${esc(place(a))} × ${esc(g.th)} — ยังไม่มีรายการ"><span class="data-number" aria-hidden="true">–</span></button></td>`;
      return `<td><button type="button" class="matrix-cell is-${cls.state}" data-area="${esc(a.id)}" style="background:${cls.fill};color:${cls.ink}"
        aria-label="${esc(place(a))} × ${esc(g.th)}: ${num(cell.value)} ${esc(unit.one)} กดเพื่อดูพื้นที่นี้" title="${esc(place(a))} × ${esc(g.th)} — ${num(cell.value)} จาก ${num(cell.total)} ${esc(unit.one)}"><span class="data-number${cls.plate ? ' on-plate' : ''}">${num(cell.value)}</span></button></td>`;
    }).join('');
    return `<tr${pressed ? ' class="is-selected"' : ''}><th scope="row"><button type="button" class="matrix-row" data-area="${esc(a.id)}" aria-pressed="${pressed}">${esc(a.name)}<small class="data-number">${num(a.value)}</small></button></th>${cells}</tr>`;
  }).join('');
  const columns = `<colgroup><col class="matrix-head-col">${m.groups.map(() => '<col class="matrix-cell-col">').join('')}</colgroup>`;
  const w = levelWord(model);
  element.innerHTML = `<p class="chart-caption">${num(m.areas.length)} ${esc(w)}ที่มี${esc(unit.subject)}มากที่สุด × ${num(m.groups.length)} ประเภท · ตัวเลข = ${esc(unit.one)}${esc(unplacedNote(model, unit))}</p>
    <div class="matrix-scroll"><table class="matrix" style="--matrix-columns:${m.groups.length}">${columns}<thead><tr><th scope="col" class="matrix-corner">พื้นที่ · ${esc(unit.one)}</th>${head}</tr></thead><tbody>${body}</tbody></table></div>
    <p class="chart-legend"><span class="legend-title">${esc(unit.one)}ในช่อง · สีเข้ม = มาก</span>${rampLegendHTML(ramp, {noData: true, noDataLabel: '– = ยังไม่มีรายการ', noDataTitle: 'ช่องที่ยังไม่มีรายการในตัวกรองนี้ ไม่ใช่ศูนย์ที่ตรวจแล้ว'})}</p>`;
  const byId = new Map(m.areas.map(a => [a.id, a]));
  element.querySelectorAll('[data-area]').forEach(b => b.addEventListener('click', () => select(pick(byId.get(b.dataset.area)))));
}

/** The words of the third view per read: tab label, caption subject, unit of the list. */
export const DETAIL_VIEW = Object.freeze({
  all: Object.freeze({tab: 'ประเภทย่อย', caption: 'ประเภทย่อยของรายการในทะเบียนวิจัย', list: 'ประเภทย่อย'}),
  listed: Object.freeze({tab: 'ประเภทย่อย', caption: 'ประเภทย่อยของรายการที่ผ่านกติกานับ', list: 'ประเภทย่อย'}),
  review: Object.freeze({tab: 'เหตุที่รอตรวจ', caption: 'เหตุที่รายการยังรอตรวจ · รายการหนึ่งมีได้หลายเหตุ', list: 'เหตุ'}),
});

function details(element, rows, select, selected, unit, ctypes) {
  const r = detailRanking(rows, {metric: unit.id, ctypes});
  const words = DETAIL_VIEW[unit.id] || DETAIL_VIEW.all;
  if (!r.items.length) { empty(element, `ไม่มี${words.list}ในตัวกรองนี้`); return; }
  const max = Math.max(1, ...r.items.map(x => x.count));
  const list = r.items.map((x, i) => {
    const pressed = x.id === selected;
    return `<li><button type="button" class="bar-row${pressed ? ' is-selected' : ''}" data-detail="${esc(x.id)}" aria-pressed="${pressed}"
      aria-label="อันดับ ${i + 1} ${esc(x.th)}: ${num(x.count)} ${esc(unit.one)} กดเพื่อดูเฉพาะ${esc(x.th)}">
      <span class="bar-rank data-number" aria-hidden="true">${i + 1}</span>
      <span class="bar-label">${esc(x.th)}</span>
      <span class="bar-track" aria-hidden="true"><span class="bar-fill chain-fill" style="width:${Math.max(2, Math.round((x.count / max) * 100))}%"></span></span>
      <span class="bar-value" aria-hidden="true"><b class="data-number">${num(x.count)}</b><small>${esc(unit.one)}</small></span>
    </button></li>`;
  }).join('');
  element.innerHTML = `<p class="chart-caption">${esc(words.caption)} · ${num(r.items.length)} จาก ${num(r.total)} ${esc(words.list)}</p><ol class="chart-bars">${list}</ol>`;
  element.querySelectorAll('[data-detail]').forEach(b => b.addEventListener('click', () => select({type: 'type', id: b.dataset.detail})));
}

/** The level a chart reads for a selection: provinces for the country, the province's เขต/อำเภอ inside one. */
export const chartLevel = province => (province ? 'district' : 'province');

/** Render one view into #elementId. Returns an idempotent disposer. */
export function renderInsightChart({elementId, view = 'areas', rows = [], index, groups, ctypes = [], theme, selectedAreaId = '', selectedDetail = '', unit, level = 'district'} = {}, onSelect = () => {}) {
  const element = document.getElementById(elementId);
  if (!element) return () => {};
  const select = typeof onSelect === 'function' ? onSelect : () => {};
  element.replaceChildren();
  if (theme) element.dataset.chartTheme = theme;
  const w = level === 'province' ? 'จังหวัด' : 'เขต/อำเภอ';
  const labels = {areas: `${w}เรียงตาม${unit.subject}`, mix: `ประเภทของ${unit.subject}ในแต่ละ${w}`, types: DETAIL_VIEW[unit.id]?.caption || ''};
  element.setAttribute('aria-label', labels[view] || labels.areas);
  if (!Array.isArray(rows) || !rows.length) { empty(element, `ไม่พบ${unit.subject}ตามตัวกรอง`); return () => element.replaceChildren(); }
  try {
    if (view === 'types') details(element, rows, select, selectedDetail, unit, ctypes);
    else {
      const model = buildChartModel(rows, index, groups, {metric: unit.id, level});
      // Inside a province only the listings with a point stand in a เขต/อำเภอ: say how many do not.
      if (!model.areas.length) { empty(element, `${unit.subject} ${num(rows.length)} ${unit.one}ในตัวกรองนี้ระบุได้แค่จังหวัด · ดูรายชื่อในตาราง`); return () => element.replaceChildren(); }
      if (view === 'mix') matrix(element, model, select, selectedAreaId, unit);
      else areas(element, model, select, selectedAreaId, unit);
    }
  } catch (error) {
    console.error('CityMETER chart could not render:', error);
    empty(element, 'แสดงกราฟไม่ได้ · ดูในตารางแทน');
  }
  return () => element.replaceChildren();
}
