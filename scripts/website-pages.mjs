// Gives every treatment of Pure's website its own page, so search engines see one address per treatment
// (behandeling/skinpen/ instead of behandeling/?id=skinpen), with a Dutch title and description written for search
// results and the name, intro, photo and texts already in the HTML for crawlers that do not run scripts. The page's
// script then draws it as before, with Huidly's live prices and hours.
//
//   node scripts/website-pages.mjs            (from the repository root; also run by .github/workflows/pages.yml)
//
// Writes site/website/behandeling/<id>/index.html and site/website/js/site/static-pages.js (the ids that have a page).
// The texts come from site/website/data/pure.json, the site's copy of Pure's own texts; the shared page
// behandeling/index.html stays for old links and for treatments that only Huidly knows yet.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

// i18n.js is a browser module in a folder without "type": "module"; read it as one.
const { STRINGS } = await import(
  'data:text/javascript,' + encodeURIComponent(readFileSync(new URL('../site/website/js/i18n.js', import.meta.url), 'utf8'))
);

const ROOT = new URL('../site/website/', import.meta.url);
const data = JSON.parse(readFileSync(new URL('data/pure.json', ROOT), 'utf8'));
const template = readFileSync(new URL('behandeling/index.html', ROOT), 'utf8');
const nl = STRINGS.nl;
const L = (x) => (x && typeof x === 'object' ? (x.nl ?? '') : (x ?? ''));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** At most n characters, cut at a word, with a full stop. */
function fit(text, n) {
  if (text.length <= n) return text;
  const cut = text.slice(0, n - 1);
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:·-]+$/, '') + '.';
}

function titleOf(t) {
  const long = `${L(t.name)} in Nijmegen en Uden · Pure Clinics`;
  return long.length <= 60 ? long : `${L(t.name)} · Pure Clinics`;
}

function descriptionOf(t) {
  const price = t.priceFrom ? `Vanaf €${t.priceFrom}` : 'Gratis';
  const lead = L(t.description).replace(/\.$/, '');
  // the longest that still fits in a search result (about 158 characters)
  const options = [
    `${lead}. ${price} bij Pure Clinics in Nijmegen en Uden. Plan je gratis intake.`,
    `${lead}. ${price} bij Pure Clinics in Nijmegen en Uden.`,
    `${lead}. ${price}, Pure Clinics Nijmegen en Uden.`,
  ];
  return options.find((o) => o.length <= 158) ?? fit(options.at(-1), 158);
}

function page(t) {
  const i = t.info ?? {};
  const name = L(t.name);
  const cat = t.category === 'consult' ? nl.cat_consult : nl[`cat_${t.category}`] ?? '';
  const text = [
    i.how && `<h2 class="card-title">${esc(nl.howH)}</h2><p>${esc(L(i.how))}</p>`,
    i.results && `<h2 class="card-title">${esc(nl.resultH)}</h2><p>${esc(L(i.results))}</p>`,
    i.aftercare?.length && `<h2 class="card-title">${esc(nl.aftercareH)}</h2><ul class="ticks">${i.aftercare.map((a) => `<li>${esc(L(a))}</li>`).join('')}</ul>`,
  ]
    .filter(Boolean)
    .join('');
  let html = template
    // one folder deeper than the shared page
    .replace(/(href|src)="\.\.\//g, '$1="../../')
    .replace(/<title>[^<]*<\/title>/, `<title data-static>${esc(titleOf(t))}</title>\n    <meta name="description" content="${esc(descriptionOf(t))}" />`)
    .replace('<span id="t-crumb"></span>', `<span id="t-crumb">${esc(name)}</span>`)
    .replace('<p class="eyebrow" id="t-cat"></p>', `<p class="eyebrow" id="t-cat">${esc(cat)}</p>`)
    .replace('<h1 class="display" id="t-name"></h1>', `<h1 class="display" id="t-name">${esc(name)}</h1>`)
    .replace('<p class="lede" id="t-intro"></p>', `<p class="lede" id="t-intro">${esc(L(i.intro) || L(t.description))}</p>`)
    .replace('<img id="t-photo" alt="" />', `<img id="t-photo" src="../../img/${t.photo}.webp" alt="${esc(name)}" fetchpriority="high" />`)
    .replace('<div class="treat-text" id="t-text"></div>', `<div class="treat-text" id="t-text">${text}</div>`)
    .replace('<a class="btn btn-solid" id="t-book" href="../../afspraak/"></a>', `<a class="btn btn-solid" id="t-book" href="../../afspraak/?behandeling=${t.id}">${esc(t.id === 'consult' ? nl.ctaIntakePlan : nl.bookThis)}</a>`);
  html = html.replace('<body data-page="treatment">', `<body data-page="treatment" data-treatment="${t.id}">`);
  return html;
}

const ids = [];
for (const t of data.treatments) {
  const dir = new URL(`behandeling/${t.id}/`, ROOT);
  mkdirSync(dir, { recursive: true });
  writeFileSync(new URL('index.html', dir), page(t));
  ids.push(t.id);
}
writeFileSync(
  new URL('js/site/static-pages.js', ROOT),
  `// Made by scripts/website-pages.mjs: the treatments that have their own page (behandeling/<id>/).\nexport const STATIC_TREATMENTS = ${JSON.stringify(ids)};\n`,
);
console.log(`${ids.length} treatment pages`);
