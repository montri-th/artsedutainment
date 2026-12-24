import test from 'node:test';
import assert from 'node:assert/strict';
import {rankLabelCandidates, shortName, labelParts, centreCandidates, placeLabels, LABEL_MIN_ZOOM, LABEL_MAX} from '../js/labels.js';

// The Hotel rule of 2026-11-01 (point 5), kept: names near the middle of the view, short, never covering the chrome or
// each other. A listing carries no size, popularity or rating, so nearness ranks (none is invented).
test('labels: nearness to the centre ranks (importance is 0 for every record); stable', () => {
  const c = [{row: {id: 'b', importance: 0}, d: 0.4}, {row: {id: 'a', importance: 0}, d: 0.9}, {row: {id: 'c', importance: 0}, d: 0.05}];
  assert.deepEqual(rankLabelCandidates(c).map(x => x.row.id), ['c', 'b', 'a']);
  assert.deepEqual(rankLabelCandidates([{row: {id: 'y'}, d: 0.2}, {row: {id: 'x'}, d: 0.2}]).map(x => x.row.id), ['x', 'y'], 'a tie reads by id');
  assert.ok(LABEL_MIN_ZOOM >= 12 && LABEL_MAX.phone < LABEL_MAX.desktop);
});

test('short names drop the place the map already says; the type word is part of the name and stays', () => {
  const P = ['เชียงราย', 'Chiang Rai'];
  assert.equal(shortName({name: 'วัดพระแก้ว เชียงราย', nameEn: ''}, {places: P}), 'วัดพระแก้ว');
  assert.equal(shortName({name: 'น้ำตกขุนกรณ์', nameEn: 'Khun Korn Waterfall'}, {places: P}), 'น้ำตกขุนกรณ์', 'a Thai page reads the Thai name');
  assert.equal(shortName({name: 'เชียงราย', nameEn: ''}, {places: P}), 'เชียงราย', 'never shorter than 3 characters: the full name stays');
  assert.equal(shortName({name: '(ตลาดน้ำอัมพวา)', nameEn: ''}), 'ตลาดน้ำอัมพวา', 'wrapping brackets go');
});

test('candidates come from the central ellipse only; placement avoids blockers and other labels and respects the cap', () => {
  const rows = Array.from({length: 30}, (_, i) => ({id: `h${i}`, longitude: i, latitude: 0, importance: 0}));
  const box = {left: 0, right: 1000, top: 0, bottom: 600};
  const project = ([x]) => ({x: 100 + x * 30, y: 300});
  const cands = centreCandidates(rows, project, box, {skip: 'h3'});
  assert.ok(cands.every(c => Math.abs(c.x - 500) <= 360) && !cands.some(c => c.row.id === 'h3'));
  const blockers = [{left: 380, right: 520, top: 0, bottom: 600}];
  const placed = placeLabels(rankLabelCandidates(cands), () => ({w: 80, h: 20}), () => 5, box, {max: 4, blockers});
  assert.ok(placed.length <= 4);
  const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  for (const p of placed) assert.ok(!blockers.some(b => overlaps(p.box, b)), 'never on the chrome');
  for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) assert.ok(!overlaps(placed[i].box, placed[j].box), 'never on another label');
});

test('label text: one short name, no brand and no number (a record has no size to show)', () => {
  assert.deepEqual(labelParts({name: 'น้ำตกเอราวัณ กาญจนบุรี', nameEn: 'Erawan Waterfall'}, {places: ['กาญจนบุรี']}), {brand: '', site: 'น้ำตกเอราวัณ', rooms: null});
});
