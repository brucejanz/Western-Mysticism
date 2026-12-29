// Builds the site: legacy/ (the original pages, untouched) -> docs/ (what GitHub Pages serves).
// Run: npm install && npm run build. All links are relative, so docs/index.html also opens straight from disk.
import * as cheerio from 'cheerio';
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
const L = path.join(ROOT, 'legacy'), OUT = path.join(ROOT, 'docs');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'assets'), { recursive: true });

const SITE = 'Western Mysticism';
const EMAIL = 'bruce.janz@ucf.edu';
const WAYBACK = 'https://web.archive.org/web/2009/';
// links.json: what the December 2026 link check found. now = new address, copy = saved Internet Archive copy, gone = neither
// (group = one note covers the whole list). Links not listed are left alone.
const LINKS = JSON.parse(fs.readFileSync(path.join(ROOT, 'links.json'), 'utf8'));
const used = new Set();
const COURSE = 'From Bruce Janz’s course Roots of Western Mysticism, taught at the University of Central Florida.';

// Course notes: page name -> [file(s), title, short label, note]
const NOTES = {
  introductions: [['mystintro.htm', ...Array.from({ length: 13 }, (_, i) => `mystintro${i + 1}.html`)], 'Twelve introductions to mysticism', 'Twelve introductions to mysticism', COURSE],
  'religious-experience': [['mystlec2.htm'], 'Religious and mystical experience', 'Religious and mystical experience', COURSE + ' The six kinds of experience described here follow Caroline Franks Davis, <i>The Evidential Force of Religious Experience</i> (Oxford, 1989).'],
  definitions: [['mystdefs.htm'], 'Mystical experience: some definitions', 'Some definitions', COURSE],
  'beyond-experience': [['myst&exp.html'], 'Is mysticism all about the experience?', 'Is mysticism all about the experience?', COURSE],
  modernity: [['mystmodern1.html'], 'Mysticism and modernity', 'Mysticism and modernity', COURSE],
  'cataphatic-apophatic': [['cataapophatic1.htm'], 'Cataphatic and apophatic theology', 'Cataphatic and apophatic theology', COURSE],
  women: [['womenmysticism1.htm', 'wommystic1.htm'], 'Women and mysticism in the Middle Ages', 'Women and mysticism in the Middle Ages', COURSE + ' The grouping of German women mystics into four currents probably comes from another scholar’s work. The source has not yet been traced.'],
  art: [['mystvisual.html'], 'Mysticism and art', 'Mysticism and art', COURSE],
  'reading-the-mystics': [['mysticalwritings1.htm'], 'Reading the mystics', 'Reading the mystics', COURSE],
  questions: [['mystques.htm'], 'Philosophical questions concerning mysticism', 'Philosophical questions', COURSE + ' These were starting points for student essays.'],
  'bad-idea': [['badidea.htm'], 'Why studying mysticism is a really bad idea', 'Why studying mysticism is a really bad idea', COURSE + ' A list of objections for students to answer.'],
};
// Links page: page name -> [title, table rows of the old page, [label for each row]]
const GUIDE = {
  general: ['General resources', { 6: 'Sites', 8: 'Bibliographies', 10: 'Primary text sources' }],
  study: ['The academic study of mysticism', { 13: 'What is mysticism? Definitions and descriptions', 15: 'Contextual vs. perennial philosophy', 17: 'Mysticism and the human sciences', 19: 'Science and mysticism', 21: 'Literature and mysticism' }],
  roots: ['The roots of Western mysticism', { 25: 'Greek mysticism', 27: 'Neo-Platonism', 29: 'Gnosticism', 31: 'Esoterica: alchemy, Hermeticism' }],
  early: ['Christian mysticism to 1000', { 35: 'Ancient and early Christian mysticism (up to 400 CE)', 37: 'Early mediaeval mysticism (354 - 1000 CE)' }],
  mediaeval: ['Later mediaeval mysticism (1000-1500)', { 39: '' }],
  'early-modern': ['Early modern mysticism (1500-1700)', { 41: '' }],
  modern: ['Modern mysticism (1700-)', { 43: '' }],
  orthodox: ['Eastern Christian and Orthodox mysticism', { 45: '' }],
  jewish: ['Jewish mysticism', { 48: '' }],
  islamic: ['Islamic mysticism', { 50: '' }],
  comparative: ['Comparative mysticism', { 53: '' }],
  papers: ['Papers and books on mysticism', { 56: '' }],
  groups: ['Courses, journals and groups', { 58: 'Related courses', 60: 'Related journals', 62: 'Email lists, blogs', 64: 'Institutes, programmes and activities', 66: 'Contemporary mystics, mystical and esoteric writing', 68: '“Mysticism” broadly' }],
};
const GROUPS = [
  { id: 'who', title: 'Who’s Who', pages: { 'whos-who': 'Who’s Who in the History of Western Mysticism', influences: 'Lines of influence', terms: 'Terms, trends and movements', 'secondary-sources': 'Important secondary sources', 'debate-bibliography': 'Interpretive debate bibliography' } },
  { id: 'notes', title: 'Teaching notes', pages: Object.fromEntries(Object.entries(NOTES).map(([k, v]) => [k, v[2]])) },
  { id: 'web', title: 'Guide to the web', pages: Object.fromEntries(Object.entries(GUIDE).map(([k, v]) => [k, v[0]])) },
];
const labels = Object.fromEntries(GROUPS.flatMap((g) => Object.entries(g.pages)));

const read = (f) => { const b = fs.readFileSync(path.join(L, f)); try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); } };
const sq = (s) => s.replace(/[\s\u00a0]+/g, ' ').trim();
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const slug = (n) => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z]+/g, '-').replace(/^-|-$/g, '').toLowerCase();

const count = { ext: 0, local: {} };
function hrefFor(raw) {
  let h = raw.trim().replace(/\s+/g, ' ').replace(/^\/web\/\d+\*?\//, ''); // undo the Wayback Machine's rewriting
  if (/^mailto:/i.test(h)) return { href: 'mailto:' + EMAIL };
  if (/wienrund/.test(h)) return { withheld: true };
  if (/boehme\/home\.html$/.test(h)) return { href: 'https://brucejanz.github.io/Jacob-Boehme/' };
  if (/religiousworlds\.com\/mystic\/whoswho|\/~thursby\/mysticism\/whoswho/i.test(h)) return { href: 'whos-who.html' };
  if (/religiousworlds\.com\/mystic\/debate/i.test(h)) return { href: 'debate-bibliography.html' };
  if (/courses\/(home\.html)?$/.test(h) && /^\.\.|janzb/.test(h)) return { href: 'index.html#notes' };
  if (/^images\/(joachim|suso)/.test(h)) return { href: 'assets/' + h.slice(7) };
  if (/^https?:\/\/(pegasus\.cc\.ucf\.edu|www\.augustana\.(ab\.)?ca)\/~janzb\/?$/.test(h)) return { href: 'https://brucejanz.github.io/' };
  if (/^(https?|ftp):/i.test(h)) return { href: h.replace(/ /g, '%20'), ext: true };
  count.local[h] = 1; return { drop: true };
}

// Old markup -> plain, well-formed blocks
function clean(html) {
  html = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|head)\b[\s\S]*?<\/\1>/gi, '').replace(/<\/?(font|span|center|div|table|tbody|tr|form|html|body|input|img)\b[^>]*>/gi, '').replace(/<\/?td\b[^>]*>/gi, ' ');
  const $ = cheerio.load(html, null, false);
  $('a').each((_, e) => {
    const a = $(e), raw = a.attr('href'); for (const k of Object.keys(e.attribs)) a.removeAttr(k);
    const r = raw ? hrefFor(raw) : { drop: true };
    if (r.withheld) { a.after(' <span class="withheld">(not included in this archive)</span>'); a.replaceWith(a.contents()); return; }
    if (r.drop || !sq(a.text())) { a.replaceWith(a.contents()); return; }
    if (!r.ext) { a.attr('href', r.href); return; }
    count.ext++;
    const [page, spot] = r.href.split('#'), at = spot ? '#' + spot : '', l = LINKS[page] || {};
    if (LINKS[page]) used.add(page);
    if (l.gone) { if (!l.group) a.after(' <span class="gone">(no longer available)</span>'); a.replaceWith(a.contents()); return; }
    if (l.copy) { a.attr({ href: l.copy + at, class: 'saved', title: `Copy saved by the Internet Archive in ${l.copy.slice(28, 32)}. Original address: ${r.href}` }); return; }
    a.attr('href', l.now ?? r.href);
    if (!/web\.archive\.org/.test(r.href)) a.after($('<a class="arch"></a>').attr({ href: WAYBACK + r.href, title: 'Look for an archived copy', 'aria-label': `Archived copy of ${sq(a.text())}` }));
  });
  $('*').each((_, e) => { for (const k of Object.keys(e.attribs || {})) if (!['href', 'id', 'class', 'title', 'aria-label'].includes(k)) $(e).removeAttr(k); });
  // Two line breaks were how these pages made a paragraph
  let s = $.html().replace(/(<br>\s*){2,}/g, '</p><p>');
  const $2 = cheerio.load(s, null, false);
  for (let i = 0; i < 4; i++) $2('p,b,strong,i,em,li,h1,h2,h3,h4,h5,ul,ol').each((_, e) => { if (!sq($2(e).text())) $2(e).replaceWith(' '); });
  $2('p').each((_, e) => { const p = $2(e); p.html(p.html().replace(/^(\s|<br>|&nbsp;)+|(\s|<br>|&nbsp;)+$/g, '')); });
  // Loose text between paragraphs
  $2.root().contents().each((_, n) => { if (n.type === 'text' && sq(n.data)) $2(n).replaceWith(`<p>${esc(sq(n.data))}</p>`); });
  return $2;
}
const index = [], pages = {};
function add(page, title, html, opts = {}) {
  const $ = cheerio.load(html, null, false);
  $('.arch,.sr,.gone').remove();
  if (!opts.noindex) $('li,p,h2,h3').each((_, e) => { const c = $(e).clone(); c.find('li,p').remove(); const t = sq(c.text()); if (t.length > 3) index.push([page, t, $(e).attr('id') || $(e).closest('[id]').attr('id') || $(e).prevAll('[id]').first().attr('id') || $(e).parent().prevAll('[id]').first().attr('id') || '']); });
  pages[page] = { title, html, ...opts };
}

// ---------- Who's Who ----------
const who = cheerio.load(read('whoswho.html'));
const cell = who('td').filter((_, e) => /INTRODUCTION/.test(who(e).text()) && !who(e).find('td').length).first();
if (!cell.length) throw new Error('Who’s Who text not found');
const $w = clean(cell.html());
$w.root().children('b').each((_, e) => { $w(e).wrap('<p></p>'); }); // two headings sat outside any paragraph
const ps = $w('p').toArray().map((e) => ({ html: $w(e).html().trim(), text: sq($w(e).text()) }));
const at = (re) => { const i = ps.findIndex((p) => re.test(p.text)); if (i < 0) throw new Error('missing ' + re); return i; };
const iIntro = at(/^INTRODUCTION/), iPeople = at(/^PRE-CHRISTIAN/), iTerms = at(/^ADDENDUM/), iSec = at(/^IMPORTANT SECONDARY/), iEnd = ps.length;
const HEADS = [[/^PRE-CHRISTIAN/, 'h2', 'Pre-Christian mystics and influences on mysticism'], [/^CHRISTIAN MYSTICS/, 'h2', 'Christian mystics and movements'], [/^\(1\) Early/, 'h3', 'Early Church'], [/^\(2\) Mediaeval/, 'h3', 'Mediaeval (Catholic and Orthodox) Church'], [/^\(3\) Non-Catholic/, 'h3', 'Non-Catholic Christian mystics (16th-18th century)'], [/^JEWISH MYSTICS/, 'h2', 'Jewish mystics and mysticism'], [/^Kabbalah( \[|$)/, 'h3', null], [/^Hasidism$/, 'h3', null], [/^ISLAMIC/, 'h2', 'Islamic mystics and mysticism']];
// Corrections, shown in brackets after the original wording
const ADDED = { 'margery-kempe': 'Added for this archive, 2026: Kempe is a significant mystic in her own right, known for <i>The Book of Margery Kempe</i>, which includes an account of her visit to Julian.' };
const people = [], jump = [];
let whoHtml = '';
for (const p of ps.slice(iPeople, iTerms)) {
  const h = HEADS.find(([re]) => re.test(p.text));
  if (h) { const t = h[2] ?? p.html.replace(/<\/?(b|strong)>/g, ''), id = slug(h[2] ?? p.text.split('[')[0]); if (h[2]) jump.push([id, h[2]]); whoHtml += `<${h[1]} id="${id}">${t}</${h[1]}>\n`; continue; }
  const m = p.text.match(/^([^(:]+?)\s*(?:\((?!Brigida|Adelwip|John|Cusanus|Juan|Phill|Johannes|Besht)|:|\()/);
  const dated = /\([^)]*(?:\d{3}|\d\d B\.C\.E)[^)]*\)|\(\d+th century\)/.test(p.text.slice(0, 170)) && !/^NOTE|^Sufism/.test(p.text);
  if (!dated) { whoHtml += `<p class="aside">${p.html}</p>\n`; continue; }
  const name = m[1].replace(/, $/, '').trim(); let id = slug(name); if (/^anonymous/.test(id)) id = /Cloud/.test(p.text) ? 'cloud-of-unknowing' : 'theologia-germanica';
  const date = p.text.slice(0, 200).match(/\(([^()]*(?:\d{3}|\d\d B\.C\.E|\dth century)[^()]*)\)/)[1];
  people.push({ id, name: id === 'cloud-of-unknowing' ? 'The Cloud of Unknowing' : id === 'theologia-germanica' ? 'Theologia Germanica' : name, date, text: p.text });
  whoHtml += `<p class="person" id="${id}">${p.html}${ADDED[id] ? ` <span class="added">[${ADDED[id]}]</span>` : ''}</p>\n`;
}
const intro = ps.slice(iIntro + 1, iPeople).filter((p) => p.text);
add('whos-who', 'Who’s Who in the History of Western Mysticism', `<details class="about"><summary>About this list</summary>${intro.map((p) => `<p>${p.html}</p>`).join('\n')}</details>\n<div class="filter"><label for="f">Show only entries with</label><input id="f" type="search" autocomplete="off" placeholder="A name, word or year"><p id="fc" aria-live="polite"></p></div>\n${whoHtml}`, { jump, filter: true, note: 'Compiled by Bruce B. Janz, 1997-2009, and edited and linked to web sites by Gene R. Thursby, who hosted it for many years on his site <a href="https://web.archive.org/web/20140210142445/http://www.religiousworlds.com/mystic/whoswho.html">Religious Worlds</a>. See also the <a href="influences.html">lines of influence</a> between these figures, <a href="terms.html">terms and movements</a>, and <a href="secondary-sources.html">secondary sources</a>.' });
const termHtml = ps.slice(iTerms + 1, iSec).filter((p) => p.text).map((p) => `<p class="person" id="${slug(p.text.split(':')[0])}">${p.html}</p>`).join('\n');
add('terms', 'Terms, trends and movements worth knowing about', termHtml, { note: 'An addendum to the <a href="whos-who.html">Who’s Who in the History of Western Mysticism</a>.' });
add('secondary-sources', 'Important secondary sources', ps.slice(iSec + 1, iEnd).filter((p) => p.text && !/^“?"?Who's Who" text|^Mystics Page/.test(p.text)).map((p) => /^\(\d\) /.test(p.text) && p.text.length < 60 ? `<h2 id="${slug(p.text)}">${esc(p.text.replace(/^\(\d\) /, ''))}</h2>` : `<p class="source">${p.html}</p>`).join('\n'), { note: 'Bruce Janz’s annotated reading list, last revised in 2009 as part of the <a href="whos-who.html">Who’s Who</a>. For the argument over how mystical experience is interpreted, see the <a href="debate-bibliography.html">interpretive debate bibliography</a>.' });
// Copied by hand from Gene Thursby's site; a line starting with * is an entry the original marked with a bullet
add('debate-bibliography', 'Interpretive debate bibliography', `<p>Note: entries marked by a "bullet" are particularly recommended.</p>\n<ul class="debate">\n${read('debate.txt').trim().split(/\r?\n/).map((l) => l.startsWith('* ') ? `<li class="rec"><span class="sr">Recommended: </span>${esc(l.slice(2))}</li>` : `<li>${esc(l)}</li>`).join('\n')}\n</ul>`, { note: 'Bruce Janz’s reading list on whether mystical experience is shaped by the mystic’s own tradition, the debate between Steven Katz, Robert Forman and others. It runs to 1996, and is taken from the copy on Gene Thursby’s site <a href="https://web.archive.org/web/2009/http://www.religiousworlds.com/mystic/debate.html">Religious Worlds</a>.' });

// ---------- Lines of influence, read from the "Influences:" part of each entry ----------
const KEYS = { Pythagoras: 'pythagoras', Parmenides: 'parmenides', Plato: 'plato', Aristotle: 'aristotle', Plotinus: 'plotinus', Augustine: 'augustine', 'Pseudo-Dionysius': 'pseudo-dionysius-the-areopagite', Eriugena: 'john-scotus-eriugena', 'Bernard of Clairvaux': 'bernard-of-clairvaux', Hildegard: 'hildegard-of-bingen', 'Gregory of Nyssa': 'gregory-of-nyssa', 'Richard of St\\. ?Victor|Victorines': 'victorines', 'Francis of Assisi': 'francis-of-assisi', Bonaventure: 'bonaventure', Athanasius: 'st-athanasius', Eckhart: 'meister-eckhart', Hadewijch: 'hadewijch', 'Mechthild of Magdeburg': 'mechthild-of-magdeburg', Tauler: 'johannes-tauler', Aquinas: 'st-thomas-aquinas', 'Teresa of Avila': 'teresa-of-avila', 'Theologi?[ca]+ Germanica': 'theologia-germanica', Paracelsus: 'paracelsus', Weigel: 'valentin-weigel', Boehme: 'jacob-boehme', Swedenborg: 'emanuel-swedenborg', '\\bLaw\\b': 'william-law', Cusanus: 'nicolaus-of-cusa', Leibnitz: 'gottfried-wilhelm-leibnitz' };
const ids = new Set(people.map((p) => p.id));
for (const k of Object.values(KEYS)) if (!ids.has(k)) throw new Error('influence target not in the Who’s Who: ' + k + '\n' + [...ids].join(' '));
const year = (d) => { const bc = /B\.C\.E/.test(d) && !/C\.E\.$/.test(d.replace('B.C.E.', '')) , n = d.match(/\d{2,4}/g).map(Number); if (/th century/.test(d)) return (n[0] - 1) * 100 + 50; const y = /^d\.|^ca?\.1413/.test(d) || n.length < 2 ? n[0] : n[0]; return /B\.C\.E/.test(d) ? -y : y; };
const edges = [], unread = [];
for (const p of people) {
  p.year = year(p.date); const m = p.text.match(/Influence[sd]\b:?(?: by the)?(.*)$/); if (!m) continue;
  let rest = m[1];
  for (const [k, to] of Object.entries(KEYS)) if (new RegExp(k).test(rest)) { rest = rest.replace(new RegExp(k), ''); if (to !== p.id) edges.push([to, p.id]); }
  rest = rest.replace(/\b(St|and|the|of|Neo)\b|[\s.,?()]+/g, ' ').trim(); if (rest) unread.push(p.name + ' < ' + rest);
}
const linked = people.filter((p) => edges.some((e) => e.includes(p.id))).sort((a, b) => a.year - b.year);
const pos = Object.fromEntries(linked.map((p, i) => [p.id, i]));
const short = (p) => ({ 'pseudo-dionysius-the-areopagite': 'Pseudo-Dionysius', 'john-scotus-eriugena': 'Eriugena', 'st-thomas-aquinas': 'Aquinas', 'gottfried-wilhelm-leibnitz': 'Leibnitz', 'heinrich-cornelius-agrippa-von-nettesheim': 'Agrippa', 'louis-claude-de-saint-martin': 'Saint-Martin', 'johann-gottfried-herder': 'Herder', 'friedrich-christoph-oetinger': 'Oetinger', 'christian-knorr-von-rosenroth': 'Knorr von Rosenroth', 'emanuel-swedenborg': 'Swedenborg', 'nicolaus-of-cusa': 'Nicolaus of Cusa', 'st-john-of-the-cross': 'John of the Cross', 'st-athanasius': 'Athanasius', 'birgitta': 'Birgitta of Sweden' }[p.id] ?? p.name.replace(/^St\. /, ''));
const rel = (id) => { const from = edges.filter((e) => e[1] === id).map((e) => e[0]), to = edges.filter((e) => e[0] === id).map((e) => e[1]); const nm = (l) => l.sort((a, b) => pos[a] - pos[b]).map((x) => short(linked[pos[x]])).join(', '); return [from.length ? `Drew on ${nm(from)}.` : '', to.length ? `Influenced ${nm(to)}.` : ''].filter(Boolean).join(' '); };
// Banner: figures left to right in order of date
{
  const S = 20, W = linked.length * S + 20, B = 330, x = (id) => 20 + pos[id] * S;
  const arcs = edges.map(([a, b]) => { const p = Math.min(x(a), x(b)), q = Math.max(x(a), x(b)), rx = (q - p) / 2, ry = Math.min(rx * .92, 90 + rx * .4); return `<path d="M${p} ${B}A${rx} ${+ry.toFixed(1)} 0 0 1 ${q} ${B}"/>`; }).join('');
  const deg = (id) => edges.filter((e) => e[0] === id).length;
  var banner = `<svg class="lines" preserveAspectRatio="xMidYMin slice" viewBox="0 0 ${W} ${B + 150}" role="img" aria-label="Arcs joining ${linked.length} figures, from Pythagoras to Herder, to those who influenced them"><g class="arcs">${arcs}</g><g class="dots">${linked.map((p) => `<circle cx="${x(p.id)}" cy="${B}" r="${(2.6 + Math.sqrt(deg(p.id)) * 1.9).toFixed(1)}"/>`).join('')}</g><g class="names">${linked.map((p) => `<text transform="translate(${x(p.id) + 4} ${B + 16}) rotate(90)">${esc(short(p))}</text>`).join('')}</g></svg>`;
}
// Page: figures top to bottom
{
  const R = 30, H = linked.length * R, W = 330, y = (id) => pos[id] * R + R / 2;
  const arcs = edges.map(([a, b]) => { const d = Math.abs(y(b) - y(a)), rx = Math.min(W - 12, 14 + d * .5, 60 + d * .19); return `<path data-a="${a}" data-b="${b}" d="M${W} ${Math.min(y(a), y(b))}A${rx.toFixed(1)} ${d / 2} 0 0 0 ${W} ${Math.max(y(a), y(b))}"/>`; }).join('');
  const deg = (id) => edges.filter((e) => e[0] === id).length;
  const rows = linked.map((p) => `<li data-id="${p.id}"><a href="whos-who.html#${p.id}">${esc(short(p))}</a> <span class="when">${esc(p.date.replace(/^Johannes Scheffler /, ''))}</span><span class="sr"> ${esc(rel(p.id))}</span></li>`).join('\n');
  add('influences', 'Lines of influence', `<p id="say" class="say" aria-live="polite">Point to a name to see whom that figure drew on, and who drew on them.</p>
<div class="chart"><svg viewBox="0 0 ${W + 12} ${H}" width="${W + 12}" height="${H}" aria-hidden="true"><g class="arcs">${arcs}</g><g class="dots">${linked.map((p) => `<circle data-id="${p.id}" cx="${W}" cy="${y(p.id)}" r="${(3 + Math.sqrt(deg(p.id)) * 1.9).toFixed(1)}"/>`).join('')}</g></svg><ol>${rows}</ol></div>`, { noindex: true, script: 'influences.js', wide: true, note: `Drawn from the “Influences” given in the <a href="whos-who.html">Who’s Who</a>: ${edges.length} links among ${linked.length} of its figures. A larger dot means more figures drew on that person. Influences outside the list, such as Stoicism, the Kabbalah and Renaissance alchemy, are not shown.` });
}

// ---------- Teaching notes ----------
const SPLIT = { // lines that were headings in all but markup
  'religious-experience': [[/^1\) What is the nature[^;]*\?$/, 'h2'], [/^\d\. [A-Z][\w-]+(?: Experiences?)+:/, 'h3'], [/^(Are there other definitions\?)/, null], [/^4 types of interpretation/i, 'h2'], [/^[A-D]\. (Unity|Varieties|Mystical, Num|Extrov)/, 'h3'], [/^Summary:$/, 'h3'], [/^Considerations in Interpreting/, 'h2'], [/^Three Times Removed/, 'h3'], [/^Advantages? of seeing/, 'h3']],
};
for (const [page, [files, title, , note]] of Object.entries(NOTES)) {
  let html = '';
  files.forEach((f, n) => {
    const $ = clean(read('course/' + f).replace(/^[\s\S]*?<body[^>]*>/i, ''));
    if (page === 'introductions') { if (n === 0) { $('ul,ol').remove(); $('h1,h2').first().remove(); $('p').each((_, e) => { if (/^Introductions:|^(Philosophical|Religious|Conclusion)/.test(sq($(e).text()))) $(e).remove(); }); $('a').each((_, e) => { $(e).remove(); }); } else $('h1,h2').each((_, e) => { const t = sq($(e).text()); e.name = 'h2'; $(e).attr('id', 'intro-' + n).text(t.replace(/ Introduction$/, '')); }); }
    else if (page === 'women') $('h1').each((_, e) => { e.name = 'h2'; });
    else $('h1').remove();
    if (page !== 'introductions') { const hs = [...new Set($('h1,h2,h3,h4,h5').get().map((e) => e.name))].sort(); $('h1,h2,h3,h4,h5').each((_, e) => { e.name = 'h' + (2 + hs.indexOf(e.name)); }); }
    for (const [re, tag] of SPLIT[page] ?? []) if (tag) $('p').each((_, e) => {
      const t = sq($(e).text()); if (!re.test(t)) return;
      if (t.length < 90 || /^4 types/.test(t)) { e.name = tag; $(e).text(t.replace(/^\d\) |:$/g, '')); return; }
      const h = $(e).html(), i = h.indexOf(':'); if (i > 0 && i < 90) { $(e).before(`<${tag}>${h.slice(0, i).replace(/<[^>]+>/g, '')}</${tag}>`); $(e).html(h.slice(i + 1).replace(/^(\s|<\/\w+>|<br>)+/, '')); }
    });
    html += $.html().replace(/\n\s*\n+/g, '\n') + '\n';
  });
  if (page === 'women') { // the Male/Female comparison was a two-column table
    const T = [['Agency (Active)', 'Receptivity (Passive)'], ['Strength', 'Weakness'], ['Mind', 'Body'], ['Contemplation', 'Action'], ['Reason', 'Emotion']];
    const a = html.search(/<h\d>\s*Male/), b = html.search(/<h\d>\s*Themes/); if (a < 0 || b < a) throw new Error('women table');
    html = html.slice(0, a) + `<table><tr><th>Male</th><th>Female</th></tr>${T.map((r) => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</table>\n` + html.slice(b);
  }
  if (page === 'art') html = html.replace(/(<h\d>|<p>|<li>)?\s*Medieval and Before/, (m) => `<div class="figs"><figure><img src="assets/joachimfiore1.jpg" alt="Joachim of Fiore’s drawing of the Trinity as linked circles rising through a flowering tree"><figcaption>Joachim of Fiore, Trinity</figcaption></figure><figure><img src="assets/joachimfiore2.jpg" alt="Joachim of Fiore’s drawing of the ascent to God as a branching tree"><figcaption>Joachim of Fiore, Ascent to God</figcaption></figure><figure><img src="assets/susoviamystica.jpg" alt="Heinrich Suso’s drawing of the mystical way"><figcaption>Heinrich Suso, mystical drawing</figcaption></figure></div>${m}`);
  if (page === 'art') { // the 25 separate images were never archived
    const n = html.length;
    html = html.replace(/(<h\d>(?:(?!<\/h\d>)[\s\S])*Rothschild Canticles[\s\S]*?<\/h\d>)/, '$1\n<p class="added">[Added for this archive, 2026: the links to these separate images no longer work. Yale has digitized <a href="https://collections.library.yale.edu/catalog/2002755">the whole manuscript</a>.]</p>');
    if (html.length === n) throw new Error('Rothschild heading not found');
  }
  const $h = cheerio.load(html, null, false), j = [];
  $h('h2').each((i, e) => { if (!$h(e).attr('id')) $h(e).attr('id', slug($h(e).text()).slice(0, 50) || 's' + i); j.push([$h(e).attr('id'), sq($h(e).text())]); });
  add(page, title, $h.html(), { note, jump: j.length > 4 ? j : [] });
}

// ---------- Guide to the web ----------
const home = cheerio.load(read('home.html'));
const rows = home('tr').toArray();
for (const [page, [title, map]] of Object.entries(GUIDE)) {
  let html = '';
  if (page === 'early') html += clean(home(rows[33]).children('td').last().html()).html().replace(/<h2>[\s\S]*?<\/h2>/, '');
  for (const [r, label] of Object.entries(map)) {
    const $ = clean(home(rows[r]).children('td').last().html());
    const lone = !label; $('h1,h2,h3,h4').each((_, e) => { e.name = lone ? 'h2' : 'h3'; $(e).html(sq($(e).text())); });
    if (!lone && label === 'Sites') $('h3').first().remove();
    const side = page === 'general' && r === '10' ? '<p>(see also in the various sections below for more specific text archives)</p>'.replace('sections below', 'sections of this guide') : page === 'jewish' ? '<p>(includes Hekhalot, Merkabah, Zoharic and Lurianic Kabbalah, and Chassidism)</p>' : '';
    html += (lone ? '' : `<h2>${esc(label)}</h2>\n`) + side + $.html() + '\n';
  }
  const $h = cheerio.load(html, null, false), j = [], seen = {};
  $h('h2,h3').each((_, e) => { let id = slug($h(e).text()); if (seen[id]) id += '-2'; seen[id] = 1; $h(e).attr('id', id); if (e.name === 'h2') j.push([id, sq($h(e).text())]); });
  add(page, title, $h.html(), { jump: j.length > 4 ? j : [] });
}

// ---------- templates ----------
const list = (g, cur) => Object.entries(g.pages).map(([s, l]) => `<li><a href="${s}.html"${s === cur ? ' aria-current="page"' : ''}>${esc(l)}</a></li>`).join('');
const nav = (cur) => `<nav id="sections" class="sections" aria-label="All sections">${GROUPS.map((g) => `<section id="${g.id}"><h2>${g.title}</h2><ul>${list(g, cur)}</ul></section>`).join('')}</nav>`;
const shell = (title, body, isHome) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title ? esc(title) + ' | ' : ''}${SITE}</title>
<meta name="description" content="${title ? esc(title) + ': from' : 'An archive of'} Bruce B. Janz’s resources on the history and philosophy of Western mysticism.">
<meta name="author" content="Bruce B. Janz">
<link rel="stylesheet" href="assets/style.css?v=3">
</head>
<body${isHome ? ' class="home"' : ''}>
<a class="skip" href="#main">Skip to content</a>
<header class="banner"><div class="wrap">
${isHome ? `<h1>Western Mysticism</h1>\n<p>A who’s who, teaching notes and a guide to the web, by Bruce B. Janz</p>\n<a class="chartlink" href="influences.html">${banner}<span>Who influenced whom, from Pythagoras to Herder. Open the chart</span></a>` : `<p class="site"><a href="index.html">${SITE}</a></p>\n<p class="tools"><a href="index.html#search">Search</a> <a href="#sections">All sections</a></p>`}
</div></header>
${body}
<footer><div class="wrap">
<p>By <a href="https://brucejanz.github.io/">Bruce B. Janz</a>, Department of Philosophy, University of Central Florida. Contact: <a href="mailto:${EMAIL}">${EMAIL}</a></p>
<p>This archive keeps the original wording of the pages in a new layout. Researchers and students are welcome to use it; please credit the author. See also <a href="https://brucejanz.github.io/Jacob-Boehme/">Jacob Boehme Resources</a>, <a href="https://brucejanz.github.io/African-Philosophy/">African Philosophy Resources</a> and <a href="https://brucejanz.github.io/Place-and-Space/">Research on Place and Space</a>.</p>
</div></footer>
</body>
</html>
`;
for (const [s, p] of Object.entries(pages)) {
  const j = p.jump?.length ? `<nav class="jump" aria-label="On this page"><ul>${p.jump.map(([i, n]) => `<li><a href="#${i}">${esc(n)}</a></li>`).join('')}</ul></nav>` : '';
  fs.writeFileSync(path.join(OUT, s + '.html'), shell(p.title, `<div class="wrap cols"><main id="main" class="content p-${s}${p.wide ? ' wide' : ''}"><h1>${esc(p.title)}</h1>
${p.note ? `<p class="note">${p.note}</p>` : ''}
${j}
${p.html}</main>${nav(s)}</div>${p.filter ? '<script src="assets/filter.js"></script>' : ''}${p.script ? `<script src="assets/${p.script}"></script>` : ''}`));
}
const all = sq(home('body').text());
const para = (a, b) => { const m = all.match(new RegExp(a + '.*?' + b)); if (!m) throw new Error('lead: ' + a); return m[0]; };
fs.writeFileSync(path.join(OUT, 'index.html'), shell('', `<main id="main" class="wrap">
<div class="intro"><div class="words"><p>${esc(para('This page is designed to collect', 'I will do my best\\.'))}</p>
<p>${esc(para('The resources on this page do not', 'for further additions\\.'))}</p>
<p>${esc(para('"Western" in this case includes', 'or anything like that\\.').replace('modern Europea and', 'modern Europe and'))}</p></div>
<div class="note"><h2>This site is an archive</h2>
<p>Bruce Janz wrote and gathered these pages for his course on the roots of Western mysticism, first at Augustana University College and then at the University of Central Florida. The Who’s Who dates from 1997 to 2009, and the guide to the web was last saved in 2016. They are kept as a record and are no longer updated.</p>
<p>The outside links were checked in December 2026. Where a page has gone, its title now opens a copy saved by the Internet Archive and is marked <span class="saved"></span>. Beside the other links, the <span class="arch demo" role="img" aria-label="archive"></span> looks for an archived copy.</p></div></div>
<form id="search" class="search" role="search" onsubmit="return false"><label for="q">Search all the pages</label><input id="q" type="search" autocomplete="off" placeholder="A name, title or subject"><div id="results" aria-live="polite"></div></form>
${nav('')}</main>
<script src="assets/search-data.js"></script><script src="assets/search.js"></script>`, true));
fs.writeFileSync(path.join(OUT, 'assets/search-data.js'), `window.SITE_INDEX=${JSON.stringify({ labels, entries: index })};`);
for (const f of fs.readdirSync(path.join(ROOT, 'assets'))) fs.copyFileSync(path.join(ROOT, 'assets', f), path.join(OUT, 'assets', f));
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
console.log(`${Object.keys(pages).length + 1} pages, ${count.ext} outside links, ${index.length} search entries, ${people.length} people, ${linked.length} linked, ${edges.length} influences`);
for (const u of Object.keys(LINKS)) if (!used.has(u)) console.warn('links.json entry not used:', u);
console.log('dropped local links:', Object.keys(count.local).join(' '));
console.log('influences not in the list:', unread.join(' | '));
if (process.argv[2] === '-v') console.log(people.map((p) => `${p.id} [${p.date}] ${p.year}`).join('\n'));
