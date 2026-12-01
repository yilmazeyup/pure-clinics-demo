// Shop: every product the clinic sells, filtered by kind; add to the cart here or open the product. Price and stock come
// from Huidly (/products, laid over the site's own list in site/core.js): a product that is gone or taken off the shop
// shows "sold out" and cannot be added.
import { $, $$, L, S, cart, data, dealsForProduct, esc, money, onLang, params, productLink, soldOut, watch } from '../core.js';
import { productImage } from '../shell.js';

const KINDS = ['all', 'face', 'aftercare', 'body', 'kits'];
let kind = KINDS.includes(params.get('soort')) ? params.get('soort') : 'all';

export function productTile(p) {
  const gone = soldOut(p);
  return `<li class="shop-item card" data-kind="${p.category}">
    <a class="shop-link" href="${productLink(p.id)}">
      <figure><img src="${esc(productImage(p))}" alt="" loading="lazy" />${dealsForProduct(p.id).length ? `<span class="deal-badge">${esc(L(dealsForProduct(p.id)[0].campaign.name))}</span>` : ''}</figure>
      <p class="brand-name">${esc(p.brand ?? 'Pure Clinics')}</p>
      <h3>${esc(L(p.name))}</h3>
      ${dealsForProduct(p.id).map(({ deal }) => `<p class="deal-line">${esc(L(deal.text))}</p>`).join('')}
    </a>
    <div class="shop-buy"><span class="price">${money(p.price)}</span>${
      gone ? `<span class="sold-out">${S('soldOut')}</span>` : `<button type="button" class="btn btn-line btn-small" data-add="${p.id}">${S('addToCart')}</button>`
    }</div>
  </li>`;
}

export function bindAdd(scope) {
  scope.addEventListener('click', (e) => {
    const b = e.target.closest('[data-add]');
    if (!b) return;
    cart.add({ kind: 'product', id: b.dataset.add });
    b.textContent = S('added');
    b.classList.add('done');
    setTimeout(() => {
      b.textContent = S('addToCart');
      b.classList.remove('done');
    }, 1600);
  });
}

export function start() {
  const grid = $('#shop-grid');
  let drawn = false;
  const draw = () => {
    $('#shop-filters').innerHTML = KINDS.map((k) => `<button type="button" role="tab" data-k="${k}" aria-selected="${k === kind}">${S('kind_' + k)}</button>`).join('');
    const list = data.products.filter((p) => kind === 'all' || p.category === kind);
    grid.innerHTML = list.map(productTile).join('');
    $('#shop-count').textContent = S('productCount', { n: list.length });
    watch(grid);
    // Drawn again (a filter, or Huidly's prices coming in): the tiles are already in view, no second reveal.
    if (drawn) $$('.shop-item', grid).forEach((el) => el.classList.add('in'));
    drawn = true;
  };
  $('#shop-filters').addEventListener('click', (e) => {
    const b = e.target.closest('[data-k]');
    if (!b) return;
    kind = b.dataset.k;
    draw();
  });
  bindAdd(grid);
  onLang(draw);
}
