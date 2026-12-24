/**
 * Nothing of a withheld row is in the tree.
 *
 * The research master holds rows that carry material of a source with rights conditions (scripts/dataset.json
 * `restricted`): they are published in no form — not counted, not listed, not named. Their ids, names and links
 * cannot be written here to look for them (that would publish them), so the check has two parts:
 *
 *   always    what can be decided from the tree alone: every row id any file mentions is the id of a published row,
 *             no file but the builder's config names the withheld source's host, and the numbers add up to the export
 *   deep      with the export beside the tree (never inside it): scripts/check-withheld.py reads the master again on
 *             its own code, decides which rows are withheld, and looks for their ids, links and names in every text
 *             file. Run it with   CITYMETER_ARTS_MASTER=<export.xlsx> npm test   (skipped when the variable is unset).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync, readdirSync, readFileSync, statSync} from 'node:fs';
import {join, relative} from 'node:path';
import {ROOT, readJSON} from './helpers.js';

const SKIP = new Set(['.git', 'node_modules', 'evidence', 'dist', '.handoff-stage', '.cache']);
const TEXT = /\.(js|mjs|json|geojson|md|html|css|py|txt|webmanifest|svg|yml|yaml)$/;
const CONFIG = 'scripts/dataset.json';

function textFiles(dir = ROOT, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) textFiles(p, out);
    else if (TEXT.test(name) && statSync(p).size < 40e6) out.push(p);
  }
  return out;
}

test('every row id a file of the tree mentions is the id of a published row', () => {
  const raw = readJSON('data/arts-edutainment.json');
  const published = new Set(raw.cols.key);
  assert.equal(published.size, raw.meta.rows);
  // The leading word of the master's row ids, read from the published ones (never typed by hand): every token that
  // starts with it, whatever follows, must be a published row.
  const lead = raw.cols.key[0].split('-').slice(0, 2).join('-') + '-';
  assert.ok(raw.cols.key.every(k => k.startsWith(lead) && /^[0-9A-Za-z-]+$/.test(k)), 'every row id starts with the same word');
  const id = new RegExp(`${lead}[0-9A-Za-z]+(?:-[0-9A-Za-z]+)*`, 'g');
  let seen = 0;
  for (const p of textFiles()) {
    const rel = relative(ROOT, p).split('\\').join('/');
    for (const [found] of readFileSync(p, 'utf8').matchAll(id)) {
      seen++;
      assert.ok(published.has(found), `${rel}: mentions a row id that is not a published row`);
    }
  }
  assert.ok(seen >= published.size, 'the data file itself was read');
});

test('published + withheld = the rows of the export, and only the builder’s config names the withheld source', () => {
  const raw = readJSON('data/arts-edutainment.json'), report = readJSON('data/build-report.json'), config = readJSON(CONFIG);
  const w = raw.meta.withheld;
  assert.equal(raw.meta.rows + w.rows, raw.meta.master.rows);
  assert.deepEqual([raw.meta.master.rows, raw.meta.rows, w.rows], [2902, 1307, 1595]);
  assert.equal(report.withheld.rows, w.rows);
  assert.equal(report.masterRows, raw.meta.master.rows);
  const {hosts, sourceTypes, sourceKinds, reasonCodes} = config.restricted;
  assert.ok(hosts.length && sourceTypes.length && sourceKinds.length && reasonCodes.length, 'the rule is written out: explicit values, never a pattern');
  for (const p of textFiles()) {
    const rel = relative(ROOT, p).split('\\').join('/');
    if (rel === CONFIG) continue;
    const text = readFileSync(p, 'utf8');
    for (const host of hosts) assert.ok(!text.includes(host), `${rel}: names the host of the withheld source`);
  }
  // No published row carries a marker of the withheld source in what the file keeps of it.
  const vocabulary = JSON.stringify([raw.vocab, raw.reasons, raw.types, raw.kinds]);
  for (const word of [...sourceTypes, ...sourceKinds, ...reasonCodes]) assert.ok(!vocabulary.includes(word), `${word}: in the published vocabulary`);
  // A place a published row stands in is never the name of a withheld row: the builder leaves such a text out and says how many.
  assert.equal(raw.meta.checks.hostTextsWithheld, report.hostTextsWithheld.length);
  for (const key of report.hostTextsWithheld) {
    const i = raw.cols.key.indexOf(key);
    assert.ok(i >= 0, `${key}: a published row`);
    assert.equal(raw.cols.place[i], -1, `${key}: its host text is left out`);
  }
});

test('deep check against the export: no id, link or name of a withheld row in any text file (needs CITYMETER_ARTS_MASTER)', t => {
  const master = process.env.CITYMETER_ARTS_MASTER;
  if (!master) return t.skip('set CITYMETER_ARTS_MASTER=<xlsx export of the research master> to run scripts/check-withheld.py');
  assert.ok(existsSync(master), 'the export named by CITYMETER_ARTS_MASTER exists');
  const run = spawnSync('python3', ['-I', join(ROOT, 'scripts/check-withheld.py'), '--master', master, '--tree', ROOT], {encoding: 'utf8', timeout: 300000});
  assert.equal(run.status, 0, `${run.stdout}\n${run.stderr}`);
  assert.match(run.stdout, /PASS — nothing of a withheld row is in the tree/);
});
