/**
 * Arts and Edutainment — the panel's context pieces as HTML strings. Pure: no DOM access, no map.
 *
 *  - the area's context over time: people in the civil register of the country, the province or the district in view
 *    (js/trend-view.js renders the reading; the file is CityMETER · Administrative Area's). The heading says it is the
 *    area's context: never the visitors, the audience or the demand of a place.
 *  - the share of every group among a set of records against the whole country's share (the tick of the group bars).
 */
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const pic = (kind, cls = '') => `<i class="${cls ? `${cls} ` : ''}pictogram pic-${esc(kind)}" aria-hidden="true"></i>`;

const section = (kind, title, hint, body, cls = '', id = '') => `<section class="panel-section ctx-section${cls ? ` ${cls}` : ''}"${id ? ` id="${esc(id)}" aria-labelledby="${esc(id)}-title"` : ''}>
  <div class="section-heading"><h3${id ? ` id="${esc(id)}-title"` : ''}>${pic(kind)}${esc(title)}</h3>${hint ? `<span class="hint">${esc(hint)}</span>` : ''}</div>${body}</section>`;

/**
 * The area's context (docs: DATA_METHOD.md §10): the registered population of the place in view, read with the shared
 * trend module. `html` is js/trend-view.js#trendBlocks; '' leaves the section out (never drawn empty).
 */
export function trendSection(html) {
  if (!html) return '';
  return section('area', 'บริบทของพื้นที่', 'คนในทะเบียน · ไม่ใช่จำนวนผู้เข้าชม', html, 'trend-section', 'ctx-trend');
}

/** Each group's share of a set of rows against the whole country's, in one read of the register (`all`: every row): [{id, count, share, national}]. */
export function sharesOf(rows, allRows, kind, groups) {
  const mine = r => kind === 'all' || !kind || r.kind === kind;
  const own = rows.filter(mine), all = allRows.filter(mine);
  return groups.map(g => ({
    ...g,
    count: own.filter(r => r.groupId === g.id).length,
    share: own.length ? own.filter(r => r.groupId === g.id).length / own.length : 0,
    national: all.length ? all.filter(r => r.groupId === g.id).length / all.length : 0,
  }));
}
