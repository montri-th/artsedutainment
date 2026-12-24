/**
 * Arts and Edutainment · page language (citymeter-shell, js/shell/i18n.js). js/app.js imports this module first, so an
 * English page is translated before anything renders. The words are in js/lang-en.js. Names come from the data's own
 * English and are never translated here: provinces and districts from the area index (OpenGISData-Thailand names,
 * DOPA-credited, data/area-index.json metadata.englishNames), stations from their nameEn, retail venues from the
 * CityMETER venue registry's nameEn, the groups, categories and review reasons from the data's `en` (vocabulary of this
 * product, a draft like the rest of the English). The research master carries one name per record, so a record's name
 * stays as it is — in Thai when it is Thai (keepThai) — and so do the place texts.
 */
import {LANG, registerDictionary, registerNames, keepThai, startTranslation} from './shell/i18n.js';
import ARTS_EN from './lang-en.js';

const THAI = /[ก-ฺเ-๎]/;

if (LANG === 'en') {
  registerDictionary(ARTS_EN);
  startTranslation();
  // The English is a draft until reviewed: the help dialog says so.
  const note = () => {
    const intro = document.querySelector('.usage-dialog .help-intro');
    if (!intro || document.getElementById('draft-english-note')) return;
    const p = document.createElement('p');
    p.id = 'draft-english-note';
    p.className = 'help-intro';
    p.textContent = 'English is a draft translation from the Thai. Names with no English in the data stay in Thai, and the product statement is in Thai.';
    intro.after(p);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', note, {once: true}); else note();
}

/** Register the English the data carries. index = js/areas.js buildAreaIndex, data = js/model.js decodeDataset. */
export function registerDataNames({index, data}) {
  if (LANG !== 'en') return;
  // A label never replaces a page word.
  const labels = {};
  const add = (th, en) => { if (th && en && THAI.test(th) && !(th in ARTS_EN.exact)) labels[th] = en; };
  for (const g of data?.groups || []) { add(g.th, g.en); add(g.short, g.shortEn || g.en); }
  for (const t of data?.ctypes || []) add(t.th, t.en);
  for (const t of data?.types || []) add(t.th, t.en);
  registerDictionary({exact: labels});
  const pairs = [];
  for (const p of index?.provinces || []) if (p.nameEn) pairs.push([p.name, p.nameEn], [`จังหวัด${p.name}`, p.nameEn]);
  const bangkok = (index?.provinces || []).find(p => p.id === 'BKK')?.nameEn;
  if (bangkok) pairs.push(['กรุงเทพฯ', bangkok], ['กรุงเทพ', bangkok]);
  // A district the area index gives no English name for stays Thai (kept, never guessed).
  const thaiAreas = [];
  for (const a of index?.areas || []) {
    const withWord = `${a.province === 'BKK' ? 'เขต' : 'อำเภอ'}${a.name}`;
    if (!a.nameEn) { thaiAreas.push(a.name, withWord); continue; }
    pairs.push([a.name, a.nameEn], [withWord, a.nameEn]);
  }
  // Stations: the name alone, with “สถานี”, and with their lines as js/panel.js writes them (“อโศก (สุขุมวิท)”).
  const lineEn = l => (THAI.test(l) ? ARTS_EN.exact[l] || null : l);
  const thaiStations = [];
  for (const s of data?.stations || []) {
    if (!s.nameEn) {
      // A station without English stays Thai, with its lines as js/panel.js writes them.
      const th = s.lines?.length ? `${s.name} (${s.lines.join(' · ')})` : '';
      thaiStations.push(s.name, `สถานี${s.name}`, ...(th ? [th, `สถานี${th}`] : []));
      continue;
    }
    pairs.push([s.name, s.nameEn], [`สถานี${s.name}`, `${s.nameEn} station`]);
    const lines = (s.lines || []).map(lineEn);
    if (s.lines?.length && lines.every(Boolean)) {
      const th = `${s.name} (${s.lines.join(' · ')})`, en = `(${lines.join(' · ')})`;
      pairs.push([th, `${s.nameEn} ${en}`], [`สถานี${th}`, `${s.nameEn} station ${en}`]);
    }
  }
  // A retail venue reads the English name of the venue registry; without one it stays Thai.
  const thaiNames = [];
  for (const v of data?.venues || []) {
    if (!v.name || !THAI.test(v.name)) continue;
    if (v.nameEn && !THAI.test(v.nameEn)) pairs.push([v.name, v.nameEn]); else thaiNames.push(v.name);
  }
  // A record's name and its place text stay as the research master writes them.
  for (const r of data?.rows || []) {
    if (r.name && THAI.test(r.name)) (r.nameEn && !THAI.test(r.nameEn) ? pairs.push([r.name, r.nameEn]) : thaiNames.push(r.name));
    if (r.place && THAI.test(r.place)) thaiNames.push(r.place);
  }
  registerNames(pairs);
  keepThai([...thaiNames, ...thaiStations, ...thaiAreas]);
}

/** On an English page the line under a record's English heading is its Thai name, marked as Thai and left alone. */
export const thaiSubName = r => (LANG === 'en' && r?.name && THAI.test(r.name) && r.nameEn && !THAI.test(r.nameEn) ? r.name : '');
