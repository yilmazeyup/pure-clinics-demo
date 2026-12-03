// One treatment, on its own page: what it is, how it works, sessions and price, the clinic's own before-and-after
// photos, aftercare, questions, products that fit and the treatments next to it. ?id=<treatment id> picks it.
import {
  $,
  L,
  S,
  bookLink,
  byId,
  data,
  dealsFor,
  emailLink,
  esc,
  link,
  money,
  onLang,
  params,
  phoneLink,
  photo,
  priceLine,
  productLink,
  soldOut,
  state,
  treatmentLink,
  treatmentOnline,
  treatments,
  untilLine,
  watch,
} from '../core.js';
import { laserPackages, results } from '../parts.js';
import { track } from '../track.js';
import { productImage } from '../shell.js';

// The treatment's own page (behandeling/skinpen/) or the shared one opened the old way (behandeling/?id=skinpen).
const t = byId[params.get('id') ?? location.pathname.match(/\/behandeling\/([^/]+)\/?$/)?.[1]];
// Only what differs is written: the treatment's own page already carries its name and intro for search engines.
const put = (el, v) => el && el.textContent !== v && (el.textContent = v);

export function start() {
  if (!t) {
    location.replace(link('behandelingen/'));
    return;
  }
  document.body.dataset.title = '';
  onLang(draw);
  track('view_item', { item_category: 'treatment', item_id: t.id, item_name: t.name.nl, price: t.priceFrom, currency: 'EUR' });
  results({ ids: [t.id], perTreatment: 3 });
  if (t.id === 'laser') laserPackages();
  else $('#t-laser')?.remove();
}

function draw() {
  const i = t.info ?? {};
  if (!(state.lang === 'nl' && document.querySelector('title[data-static]'))) document.title = `${L(t.name)} · Pure Clinics`;
  put($('#t-crumb'), L(t.name));
  put($('#t-cat'), t.category === 'consult' ? S('cat_consult') : S('cat_' + t.category));
  put($('#t-name'), L(t.name));
  put($('#t-intro'), L(i.intro) || L(t.description));
  if (!$('#t-photo').src.endsWith(photo(t.photo, false).split('/').pop())) $('#t-photo').src = photo(t.photo, false);

  const facts = [
    i.sessions && [S('sessions'), L(i.sessions)],
    i.interval && [S('interval'), L(i.interval)],
    i.downtime && [S('downtime'), L(i.downtime)],
    [S('duration'), S('minutes', { m: t.minutes })],
    [S('price'), priceLine(t)],
  ].filter(Boolean);
  $('#t-facts').innerHTML = facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('');

  const deals = dealsFor(t.id);
  $('#t-deal').innerHTML = deals
    .map(({ campaign, deal }) => `<p class="deal-note"><b>${esc(L(campaign.name))}</b> ${esc(L(deal.text))} <small>${untilLine(campaign)}</small></p>`)
    .join('');

  // Booked online only when Pure takes it online now (Huidly's booking rules); otherwise call or mail.
  const online = treatmentOnline(t.id);
  $('#t-book').hidden = !online;
  $('#t-book').href = bookLink(t.id);
  $('#t-book').textContent = t.id === 'consult' ? S('ctaIntakePlan') : S('bookThis');
  const intake = $('#t-intake');
  intake.hidden = t.id === 'consult' || !treatmentOnline('consult');
  intake.href = bookLink('consult');
  intake.textContent = S('ctaIntake');
  const closedLine = S('treatClosed', { phone: phoneLink(), email: emailLink() });
  $('#t-closed').hidden = online;
  $('#t-closed').innerHTML = online ? '' : closedLine;

  $('#t-text').innerHTML = [
    i.how && `<h2 class="card-title">${S('howH')}</h2><p>${esc(L(i.how))}</p>`,
    i.results && `<h2 class="card-title">${S('resultH')}</h2><p>${esc(L(i.results))}</p>`,
    i.aftercare?.length && `<h2 class="card-title">${S('aftercareH')}</h2><ul class="ticks">${i.aftercare.map((a) => `<li>${esc(L(a))}</li>`).join('')}</ul>`,
  ]
    .filter(Boolean)
    .join('');
  $('#t-aside').innerHTML = `
    <div class="aside-card">
      <p class="eyebrow">${S('price')}</p>
      <p class="aside-price">${priceLine(t)}</p>
      ${t.insurable ? `<p class="insured">${S('insurable')}</p><p class="fine">${S('q2Body')}</p>` : ''}
      ${
        online
          ? `<a class="btn btn-solid" href="${bookLink(t.id)}">${t.id === 'consult' ? S('ctaIntakePlan') : S('bookThis')}</a>
      <p class="fine">${S('orCall')} ${phoneLink()}</p>`
          : `<p class="notice">${closedLine}</p>`
      }
    </div>`;

  // Questions the clinic answers about this treatment
  const faq = i.faq ?? [];
  $('#t-faq').hidden = !faq.length;
  $('#t-faq-list').innerHTML = faq.map((f) => `<details><summary><span>${esc(L(f.q))}</span></summary><div class="faq-answer"><p>${esc(L(f.a))}</p></div></details>`).join('');

  // Products that go with it (the clinic's own "after" list)
  const products = data.products.filter((p) => p.after?.includes(t.id));
  $('#t-products').hidden = !products.length;
  $('#t-product-list').innerHTML = products
    .map(
      (p) => `<a class="product-tile" href="${productLink(p.id)}">
        <figure><img src="${esc(productImage(p))}" alt="" loading="lazy" /></figure>
        <p class="brand-name">${esc(p.brand ?? 'Pure Clinics')}</p><h3>${esc(L(p.name))}</h3><p class="price">${money(p.price)}${soldOut(p) ? ` · <span class="sold-out">${S('soldOut')}</span>` : ''}</p>
      </a>`,
    )
    .join('');

  // The treatments next to it
  const more = treatments.filter((x) => x.category === t.category && x.id !== t.id).slice(0, 4);
  $('#t-more').hidden = !more.length;
  $('#t-more-list').innerHTML = more
    .map(
      (x) => `<a class="more-tile" href="${treatmentLink(x.id)}"><figure><img src="${photo(x.photo)}" alt="" loading="lazy" /></figure><h3>${esc(L(x.name))}</h3><p>${priceLine(x)}</p></a>`,
    )
    .join('');
  watch();
}
