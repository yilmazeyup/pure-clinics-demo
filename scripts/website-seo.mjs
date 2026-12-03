// What search engines and social apps read on Pure's website, added when the site is published, because these need
// the site's full address: link previews (Open Graph), structured data (schema.org JSON-LD: Pure Clinics, its two
// clinics with address and hours, each treatment with its price and questions, the team), sitemap.xml and robots.txt.
//
//   node scripts/website-seo.mjs <published website folder> <its address> [--noindex]
//   e.g. node scripts/website-seo.mjs _site/website https://pureclinics.savastana.com/website/ --noindex
//
// --noindex keeps the copy out of search results: on the demo address the site must not compete with pureclinics.nl.
// Leave it out when the site runs on Pure's own domain. Account and checkout are never indexed (data-always).
// Titles and descriptions are in the pages themselves (<title data-static>, meta description); canonical and
// hreflang links are set by js/site/shell.js (seoLinks), because the language is part of the address (?lang=en).
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const [dir, address, ...flags] = process.argv.slice(2);
if (!dir || !address) {
  console.error('usage: node scripts/website-seo.mjs <folder> <address> [--noindex]');
  process.exit(1);
}
const BASE = address.endsWith('/') ? address : `${address}/`;
const NOINDEX = flags.includes('--noindex');
const data = JSON.parse(readFileSync(join(dir, 'data/pure.json'), 'utf8'));
const LANGS = ['nl', 'en', 'es', 'fr', 'de', 'it', 'ar'];
const L = (x) => (x && typeof x === 'object' ? (x.nl ?? '') : (x ?? ''));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const unesc = (s) => String(s).replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const byId = Object.fromEntries(data.treatments.map((t) => [t.id, t]));

const ORG = `${BASE}#organisatie`;
const HERO = `${BASE}img/close/c-web81-hero.webp`;
const e164 = (phone) => `+31 ${phone.replace(/^0/, '')}`;
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const hhmm = (h) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
const ROLES = { maud: 'Huidtherapeut', margot: 'Huidtherapeut', nadila: 'Huidtherapeut', sam: 'Huidtherapeut', husna: 'Receptie', hawin: 'Schoonheidsspecialist' };

const clinic = (l) => {
  const [street, postal] = l.address.split(',').map((s) => s.trim());
  return {
    '@type': 'MedicalClinic',
    '@id': `${BASE}#${l.id}`,
    name: `Pure Clinics ${l.city}`,
    url: `${BASE}over-ons/`,
    image: HERO,
    telephone: e164(l.phone ?? data.clinic.phone),
    email: data.clinic.email,
    address: { '@type': 'PostalAddress', streetAddress: street, postalCode: postal, addressLocality: l.city, addressCountry: 'NL' },
    openingHoursSpecification: Object.entries(l.hours ?? {})
      .filter(([, h]) => h)
      .map(([d, h]) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: `https://schema.org/${DAYS[d]}`, opens: hhmm(h.open), closes: hhmm(h.close) })),
    parentOrganization: { '@id': ORG },
  };
};
const organisation = {
  '@type': 'MedicalBusiness',
  '@id': ORG,
  name: 'Pure Clinics',
  url: BASE,
  logo: `${BASE}img/favicon.svg`,
  image: HERO,
  email: data.clinic.email,
  telephone: e164(data.clinic.phone),
  description: 'Huidtherapie, laserontharen en huidverbetering door hbo-opgeleide huidtherapeuten in Nijmegen en Uden.',
  sameAs: ['https://www.instagram.com/pureclinics_/', 'https://www.facebook.com/pureclinics.huidtherapie', 'https://www.pureclinics.nl/'],
  department: data.locations.map((l) => ({ '@id': `${BASE}#${l.id}` })),
};
const website = { '@type': 'WebSite', '@id': `${BASE}#website`, url: BASE, name: 'Pure Clinics', inLanguage: 'nl-NL', publisher: { '@id': ORG } };
const crumbs = (items) => ({
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: url })),
});
const faq = (list) => ({
  '@type': 'FAQPage',
  mainEntity: list.map((f) => ({ '@type': 'Question', name: L(f.q), acceptedAnswer: { '@type': 'Answer', text: L(f.a) } })),
});

/** Every index.html under the folder, with its address. */
function pages(folder, out = []) {
  for (const name of readdirSync(folder)) {
    const p = join(folder, name);
    if (statSync(p).isDirectory()) pages(p, out);
    else if (name === 'index.html') out.push(p);
  }
  return out;
}

const PRIVATE = ['account/', 'afrekenen/', 'behandeling/', 'product/'];
const indexable = [];
for (const file of pages(dir)) {
  const rel = relative(dir, file).replace(/index\.html$/, '').replace(/\\/g, '/');
  const url = BASE + rel;
  let html = readFileSync(file, 'utf8');
  const title = unesc(html.match(/<title[^>]*>([^<]*)<\/title>/)?.[1] ?? 'Pure Clinics');
  const description = unesc(html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? organisation.description);
  const pageType = html.match(/<body[^>]*data-page="([^"]+)"/)?.[1] ?? (rel.startsWith('team/') ? 'team' : '');
  const t = byId[html.match(/data-treatment="([^"]+)"/)?.[1]];
  const short = title.split(' · ')[0];
  const home = ['Pure Clinics', BASE];

  // The picture a shared link shows.
  let image = HERO;
  if (t) image = `${BASE}img/${t.photo}.webp`;

  // Structured data, per kind of page.
  const graph = [];
  if (pageType === 'home') graph.push(website, organisation, ...data.locations.map(clinic));
  else if (pageType === 'about') graph.push(organisation, ...data.locations.map(clinic), crumbs([home, [short, url]]));
  else if (t) {
    graph.push({
      '@type': 'Service',
      '@id': `${url}#behandeling`,
      name: L(t.name),
      description: L(t.info?.intro) || L(t.description),
      url,
      image,
      provider: { '@id': ORG },
      areaServed: data.locations.map((l) => ({ '@type': 'City', name: l.city })),
      offers: { '@type': 'Offer', price: t.priceFrom ?? 0, priceCurrency: 'EUR', url },
    });
    if (t.info?.faq?.length) graph.push(faq(t.info.faq));
    graph.push(crumbs([home, ['Behandelingen', `${BASE}behandelingen/`], [L(t.name), url]]));
  } else if (pageType === 'faq') {
    graph.push(faq(data.treatments.flatMap((x) => x.info?.faq ?? [])), crumbs([home, [short, url]]));
  } else if (pageType === 'team') {
    const who = rel.split('/')[1];
    graph.push(
      { '@type': 'Person', name: who.charAt(0).toUpperCase() + who.slice(1), jobTitle: ROLES[who] ?? 'Huidtherapeut', worksFor: { '@id': ORG }, url },
      crumbs([home, ['Over ons', `${BASE}over-ons/`], [short.split(',')[0], url]]),
    );
  } else if (rel) graph.push(crumbs([home, [short, url]]));

  const head = [
    NOINDEX && !/<meta name="robots"/.test(html) ? '<meta name="robots" content="noindex, nofollow" />' : '',
    '<meta property="og:type" content="website" />',
    '<meta property="og:site_name" content="Pure Clinics" />',
    '<meta property="og:locale" content="nl_NL" />',
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(description)}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    `<meta property="og:image" content="${esc(image)}" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
    graph.length
      ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>`
      : '',
  ]
    .filter(Boolean)
    .map((l) => `    ${l}\n`)
    .join('');
  html = html.replace(/(\s*)<\/head>/, `\n${head}  </head>`);
  writeFileSync(file, html);
  if (!PRIVATE.includes(rel)) indexable.push(url);
}

// The site map, with the same page in every language.
const today = new Date().toISOString().slice(0, 10);
const at = (url, lang) => (lang === 'nl' ? url : `${url}?lang=${lang}`);
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${indexable
  .sort()
  .map(
    (url) => `  <url>
    <loc>${esc(url)}</loc>
    <lastmod>${today}</lastmod>
${LANGS.map((l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${esc(at(url, l))}" />`).join('\n')}
    <xhtml:link rel="alternate" hreflang="x-default" href="${esc(url)}" />
  </url>`,
  )
  .join('\n')}
</urlset>
`;
writeFileSync(join(dir, 'sitemap.xml'), sitemap);

// robots.txt belongs at the top of the domain, one folder up from the website.
const origin = new URL(BASE).origin;
writeFileSync(
  join(dir, '..', 'robots.txt'),
  `User-agent: *\nAllow: /\nDisallow: /beheer/\nDisallow: /app/\nDisallow: ${new URL(BASE).pathname}account/\nDisallow: ${new URL(BASE).pathname}afrekenen/\n\nSitemap: ${origin}${new URL(BASE).pathname}sitemap.xml\n`,
);
console.log(`${indexable.length} pages in the sitemap${NOINDEX ? ', noindex on every page' : ''}`);
