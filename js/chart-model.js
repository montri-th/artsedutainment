/**
 * Chart models — every chart describes scopeRows (filters before any area selection) over the same membership as
 * the map and the same measure (the records of one account). Ranking and top-N trimming happen only after every area
 * has been summarised.
 *
 * Level: the charts read the level the map reads. With no province chosen the country is read by province (the
 * province the source names: every record has one, with or without a point); inside a province its เขต/อำเภอ are read
 * (the district that holds the record's reference point: only records with a point have one — the model says how many
 * records of the selection stand at province level only).
 */
import {rankAreas} from './profile-model.js';
import {rowValue, groupsOf, typesOf, provinceByCode} from './model.js';

const COLLATOR = new Intl.Collator('th');

/** Provinces of a selection ranked by the measure, in the shape of a ranked district ({id, name, province, value, count, rows}). */
export function rankProvinces(rows) {
  const by = new Map();
  for (const r of rows) {
    if (!r.province) continue;
    let e = by.get(r.province);
    if (!e) by.set(r.province, e = {id: r.province, name: provinceByCode(r.province)?.th || r.province, province: r.province, level: 'province', value: 0, count: 0, rows: []});
    e.count++; e.value += rowValue(r); e.rows.push(r);
  }
  return [...by.values()].sort((a, b) => b.value - a.value || COLLATOR.compare(a.name, b.name));
}

export function buildChartModel(rows, index, groups, {limit = 20, metric = 'all', level = 'district'} = {}) {
  const list = Array.isArray(rows) ? rows : [];
  const ranking = (level === 'province' ? rankProvinces(list) : rankAreas(list, index, {metric})).filter(a => a.value > 0);
  const unplaced = list.filter(r => (level === 'province' ? !r.province : !r.area));
  return {metric, level, areas: ranking.slice(0, limit), totalAreas: ranking.length, values: ranking.map(a => a.value), groups: groupsOf(groups, metric), totalRows: list.length,
    placedRows: list.length - unplaced.length, unplacedValue: unplaced.reduce((s, r) => s + rowValue(r, metric), 0)};
}

/**
 * Area × group matrix of the measure (equal cells). A cell with no record is empty — the dataset is a bounded research
 * subset, so an empty cell is “no record yet”, never a measured zero.
 */
export function areaMatrix(model, {areaLimit = 12} = {}) {
  const areas = model.areas.slice(0, areaLimit);
  const columns = model.groups;
  const cells = areas.flatMap(a => {
    const values = new Map(columns.map(c => [c.id, 0]));
    for (const r of a.rows) values.set(r.groupId, (values.get(r.groupId) || 0) + rowValue(r, model.metric));
    return columns.map(c => ({areaId: a.id, areaName: a.name, groupId: c.id, groupName: c.th, value: values.get(c.id) || 0, total: a.value}));
  });
  return {areas, groups: columns, cells, max: Math.max(0, ...cells.map(c => c.value))};
}

/**
 * The read's own breakdown, ranked after counting every listing: its categories, or — for the rows that wait — the
 * reasons the research master gives (a row can carry several reasons).
 */
export function detailRanking(rows, {metric = 'all', ctypes = [], limit = 20} = {}) {
  const list = Array.isArray(rows) ? rows : [];
  const all = typesOf(list, {limit: Infinity, ctypes, reasons: metric === 'review'});
  return {kind: 'type', items: all.slice(0, limit), total: all.length};
}
