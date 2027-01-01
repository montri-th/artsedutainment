/**
 * Publication hygiene: the research sheet stays internal. No sheet, document, deck or Drive file id may stand in the
 * tree, in a link or bare, and no spreadsheet file either; a source is named by its title, tab, export date and SHA-256
 * (data/arts-edutainment.json `meta.master`). The repository's own files (the shared shell apart, which is the
 * family's) name no production API address and none of the words kept for internal work. The data and the page name no
 * host of a source whose rows are withheld. No published text file carries a contact detail — a telephone number, an
 * e-mail address, a LINE account page, a personal account handle — in the text of a link either, read the way the address
 * bar shows it (percent-decoded). A source whose link would carry one is named by its site only (`siteOnly`).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, readFileSync, statSync} from 'node:fs';
import {join, relative} from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SKIP = new Set(['.git', 'node_modules', 'evidence', 'dist', '.handoff-stage', '.cache']);
const LINK = /(?:docs\.google\.com\/(?:spreadsheets|document|presentation)\/d\/|drive\.google\.com\/(?:file\/d\/|drive\/folders\/|open\?id=))[A-Za-z0-9_-]{20,}/;
const bareId = text => [...text.matchAll(/['"`](1[A-Za-z0-9_-]{32,43})['"`]/g)].some(m => /[A-Z]/.test(m[1]) && /[a-z]/.test(m[1]));
// Built from pieces so this file does not hold the words it looks for.
const WORDS = ['lando' + 'meter\\.com/api', 'city' + 'meter-pages-deploy', 'sso-city' + 'meter', 'yo' + 'lk'];
const INTERNAL = new RegExp([...WORDS, 'mon' + 'tri(?!-th)'].join('|'), 'i');
// A source's own words (a name, a link) may hold a name that is also a person's: the rows are checked for the other words only.
const INTERNAL_IN_ROWS = new RegExp(WORDS.join('|'), 'i');
const DATA = 'data/arts-edutainment.json';
const TEXT = /\.(js|mjs|json|geojson|md|html|css|py|txt|webmanifest)$/;
// Thai telephone numbers, the forms scripts/build-data.py refuses in a link's own text (LINK_PHONE, LINK_PHONE_END; the
// demo family's patterns): with separators anywhere in a text; without separators only at the end of a link's path, of a
// query value or of its fragment.
const SEP = '[-\\s.\\u2010-\\u2015]', EDGE = '(?<![0-9A-Za-z])';
const PHONE_ANYWHERE = new RegExp([
  `${EDGE}\\(?02\\)?${SEP}\\d{3}${SEP}\\d{4}(?!\\d)`,
  `${EDGE}\\(?0[3-9]\\d\\)?${SEP}\\d{3}${SEP}\\d{3,4}(?!\\d)`,
  `${EDGE}0${SEP}\\d{4}${SEP}\\d{4}(?!\\d)`,
  `${EDGE}0[689]${SEP}\\d{4}${SEP}\\d{4}(?!\\d)`,
  `${EDGE}(?:02${SEP}\\d{7}|0[3-9]\\d${SEP}\\d{6,7})(?!\\d)`,
  `\\+66${SEP}?\\d{1,2}(?:${SEP}?\\d{3,4}){2}(?!\\d)`,
  '\\+66\\d{8,9}(?!\\d)',
  '(?<![A-Za-z])[Tt][Ee][Ll]:\\+?[\\d\\-]{6,}',
].join('|'));
const PHONE_AT_END = new RegExp(`${EDGE}(?:0[2-9]\\d{7,8}|66[2-9]\\d{7,8})(?=/?$|\\.[A-Za-z]{2,5}$)`);
const LINK_IN_TEXT = /https?:\/\/[^\s"'<>\\)\]}]+/g;
const LINE_HOST = /(^|\.)(line\.me|lin\.ee)$/, LINE_PAGE = /(?:line\.me|lin\.ee)\/[A-Za-z0-9@~/_-]+/, HANDLE = /\/@(?!-?\d+\.\d+,)[^/?#]+/, EMAIL = /[\w.+-]+@[\w-]+\.[a-z]{2,}/i;
const PERSON = /^https?:\/\/(?:[^/?#]+\.)?linkedin\.com\/in\//i;          // a person's own page is that person's account
const thaiDigits = s => s.replace(/[๐-๙]/g, d => String('๐๑๒๓๔๕๖๗๘๙'.indexOf(d)));
/** A text as the address bar shows it: percent-decoded (three rounds, run by run), Thai digits as ASCII digits, zero-width characters removed. */
function decoded(text) {
  let s = text;
  for (let i = 0; i < 3; i++) {
    const d = s.replace(/(?:%[0-9A-Fa-f]{2})+/g, run => { try { return decodeURIComponent(run); } catch { return run; } });
    if (d === s) break;
    s = d;
  }
  return thaiDigits(s).replace(/[\u200b\u200c\u200d\u2060\ufeff]/g, '');
}
const phoneIn = text => PHONE_ANYWHERE.exec(thaiDigits(text)) || PHONE_ANYWHERE.exec(decoded(text));
const afterHost = link => decoded(link.replace(/^https?:\/\/[^/?#]+/, ''));
const phoneAtLinkEnd = link => afterHost(link).split(/[?#&]/).map(piece => PHONE_AT_END.exec(piece)).find(Boolean);
const hostOf = link => link.replace(/^https?:\/\//, '').split(/[/?#]/)[0].toLowerCase();
/** The contact detail a link's own text carries ('' when none). */
const contactIn = link => (phoneIn(afterHost(link)) || phoneAtLinkEnd(link) ? 'telephone' : EMAIL.test(afterHost(link)) ? 'email'
  : LINE_HOST.test(hostOf(link)) ? 'line_id' : HANDLE.test(afterHost(link).split(/[?#]/)[0]) || PERSON.test(link) ? 'account_handle' : '');

function files(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) files(p, out); else out.push(p);
  }
  return out;
}

test('no sheet, document or Drive file id and no spreadsheet file in the tree', () => {
  for (const p of files(ROOT)) {
    const rel = relative(ROOT, p);
    assert.ok(!/\.(xlsx|xls|ods|csv)$/i.test(rel), `${rel}: no spreadsheet file`);
    if (!TEXT.test(rel) || statSync(p).size > 20e6) continue;
    const text = readFileSync(p, 'utf8');
    assert.ok(!LINK.test(text), `${rel}: a link with a Google file id`);
    assert.ok(!bareId(text), `${rel}: a bare Google file id`);
  }
});

test('the patterns catch an id and pass a placeholder or a hash', () => {
  const host = ['google', 'com'].join('.');   // in pieces: this file holds no private-document host itself
  assert.ok(LINK.test(`https://docs.${host}/spreadsheets/d/1${'aB_'.repeat(14)}/edit`));
  assert.ok(!LINK.test(`https://drive.${host}/file/d/private/view`));
  assert.ok(bareId(`'1${'aB_'.repeat(14)}x'`));
  assert.ok(!bareId(`'${'0f'.repeat(32)}'`));
});

test('the repository’s own files name no production API address and no internal word', () => {
  for (const p of files(ROOT)) {
    const rel = relative(ROOT, p).split('\\').join('/');
    if (rel.startsWith('js/shell/') || rel === 'tests/shell.test.js' || rel.startsWith('assets/lds/')) continue;   // the family's shared bytes
    if (!TEXT.test(rel) || statSync(p).size > 20e6) continue;
    const hit = readFileSync(p, 'utf8').match(rel === DATA ? INTERNAL_IN_ROWS : INTERNAL);
    assert.ok(!hit, `${rel}: ${hit?.[0]}`);
  }
});

test('no production area identifier in the data: the frames carry codes and names only', () => {
  const uuid = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/;
  for (const p of files(join(ROOT, 'data'))) {
    const rel = relative(ROOT, p).split('\\').join('/');
    if (!TEXT.test(rel)) continue;
    // A link to a source may carry an identifier of that site: the links are looked at without their addresses.
    assert.doesNotMatch(readFileSync(p, 'utf8').replace(/https?:\/\/[^"\s]+/g, ''), uuid, rel);
  }
});

test('the data names its master without a link, and neither the data nor the page names a host whose rows are withheld', () => {
  const {meta} = JSON.parse(readFileSync(join(ROOT, DATA), 'utf8'));
  assert.equal(meta.master.url, undefined);
  for (const k of ['title', 'tab', 'exportSha256', 'exportedOn', 'rows']) assert.ok(meta.master[k], k);
  const hosts = JSON.parse(readFileSync(join(ROOT, 'scripts/dataset.json'), 'utf8')).restricted.hosts;
  assert.ok(hosts.length >= 1);
  const published = [...files(join(ROOT, 'data')), ...files(join(ROOT, 'js')), join(ROOT, 'index.html')];
  for (const p of published) {
    const rel = relative(ROOT, p).split('\\').join('/');
    if (!TEXT.test(rel) || statSync(p).size > 20e6) continue;
    const text = readFileSync(p, 'utf8');
    for (const host of hosts) assert.ok(!text.includes(host), `${rel}: names ${host}`);
  }
});

test('no contact detail in any published text file: no telephone number, e-mail address or LINE account page', () => {
  for (const p of files(ROOT)) {
    const rel = relative(ROOT, p).split('\\').join('/');
    if (!TEXT.test(rel) || statSync(p).size > 20e6) continue;
    const text = readFileSync(p, 'utf8');
    const phone = phoneIn(text);
    assert.ok(!phone, `${rel}: a telephone number (${phone?.[0].replace(/\d/g, '#')})`);
    for (const link of text.match(LINK_IN_TEXT) || []) assert.ok(!phoneAtLinkEnd(link), `${rel}: a link to ${hostOf(link)} ends with a telephone number`);
    if (rel.startsWith('tests/') || rel.startsWith('scripts/')) continue;      // patterns, not contacts
    const mail = decoded(text).match(new RegExp(EMAIL.source, 'gi'))?.find(x => !/@\dx\./.test(x) && x !== 'hello@landometer.com');        // the team's own public address (js/shell/keep.js)
    assert.ok(!mail, `${rel}: an e-mail address`);
    assert.ok(!LINE_PAGE.test(decoded(text).replaceAll('social-plugins.line.me/lineit/share', '')), `${rel}: a LINE account page`);        // the share button's address is nobody's page (js/shell/share.js)
  }
});

test('the contact patterns catch the Thai forms, encoded ones too, and pass ids, dates, hashes and coordinates', () => {
  const d = (n, digit = '0') => digit.repeat(n);   // digits are made here, so that this file holds no number of its own
  const mobile = `08${d(1, '1')}-${d(3)}-${d(4)}`, bangkok = `02-${d(3)}-${d(4)}`, province = `05${d(1, '3')}-${d(3)}-${d(3)}`;
  const forms = [mobile, bangkok, province, mobile.replaceAll('-', ' '), `0-2${d(3)}-${d(4)}`, `08-1${d(3)}-${d(4)}`, `081-${d(7)}`, `02-${d(7)}`,
    `+66 81 ${d(3)} ${d(4)}`, `+6681${d(7)}`, `(02) ${d(3)} ${d(4)}`, thaiDigits(mobile).replace(/0/g, '๐')];
  for (const n of forms) assert.ok(phoneIn(`พิพิธภัณฑ์ ${n}`), n.replace(/[\d๐-๙]/g, '#'));
  const name = encodeURIComponent('พิพิธภัณฑ์'), at = String.fromCharCode(64), line = ['line', 'me'].join('.');
  const cases = [[`https://example.org/${name}-${mobile}`, 'telephone'], [`https://example.org/museum/${province}`, 'telephone'], [`https://example.org/x?q=${mobile.replaceAll('-', '%20')}`, 'telephone'],
    [`https://example.org/x?q=${mobile.replaceAll('-', '%252D')}`, 'telephone'], [`https://example.org/${name}-08${d(8)}`, 'telephone'], [`https://example.org/x?tel=08${d(8)}&y=1`, 'telephone'],
    [`https://example.org/p/66${d(1, '8')}${d(8)}.html`, 'telephone'], [`https://example.org/contact?to=museum${at}example.org`, 'email'], [`https://example.org/contact?to=museum%40example.org`, 'email'],
    [`https://page.${line}/zoo`, 'line_id'], [`https://www.example.org/${at}museum`, 'account_handle'],
    [`https://www.google.com/maps/${at}13.74,100.53,17z`, ''], [`https://example.org/newsdetail/00${d(8, '5')}`, ''], [`https://example.org/p/A00${d(6, '1')}`, ''], ['https://www.openstreetmap.org/way/48966995', '']];
  for (const [link, why] of cases) assert.equal(contactIn(link), why, link.replace(/\d/g, '#'));
  for (const ok of ['2026-12-14T07:24:57+00:00', 'ART-POS-eaa6ebc58413', 'SC-001244', 'VN-938c7726e93cf8', '13.86080, 100.70917', '65,627,487', '1440×900',
    '806ea784cfe90ba335bed1f6bff202776bfa69e167f7c7bd265c4054cd798693']) assert.ok(!phoneIn(ok), ok);
});

test('no published link carries a contact detail in its own text; the report names rows and sites, never the link', () => {
  const raw = JSON.parse(readFileSync(join(ROOT, DATA), 'utf8')), report = JSON.parse(readFileSync(join(ROOT, 'data/build-report.json'), 'utf8'));
  for (const link of [...raw.links, ...raw.refs]) assert.equal(contactIn(link), '', `a link to ${hostOf(link)}`);
  for (const sites of Object.values(raw.siteOnly)) for (const site of Object.values(sites)) { assert.match(site, /^[a-z0-9.-]+$/); assert.ok(!phoneIn(site)); }
  assert.doesNotMatch(JSON.stringify([report.linksWithheld, raw.siteOnly]), /https?:/);
});
