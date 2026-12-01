// Pure only (Huidly's Kliniek has no webshop: a business runs its shop from its own site). The texts of Webshop &
// voorraad in Pure's admin (en): the screen's own name and help, which load with the panel (i18n/praktijk/index.ts), and
// the webshop part above the stock (praktijk/screens/Stock.tsx, praktijk/live/ShopOrders.tsx). Every other file in this
// folder is Huidly's (huidly app/src/i18n/praktijk/en/) as it is.
export const webshopShell = {
  "pk.screen.voorraad": "Webshop & stock",
  "pk.help.voorraad": "Sales, stock per location, what runs out soon, suppliers and requests. Webshop and desk together.",
};

export const webshop = {
  "pk.voorraad.part.label": "Webshop or stock",
  "pk.voorraad.part.web": "Webshop",
  "pk.voorraad.part.stock": "Stock & purchasing",
  "pk.live.orders.eyebrow": "Own site and app",
  "pk.live.orders.title": "Orders from your *site and app*",
  "pk.live.orders.help": "What clients order on your own website and in your app, gift cards included. For pickup the client pays in the clinic; for delivery you first send a payment request. When an order is ready, shipped or cancelled, the client gets an e-mail.",
  "pk.live.orders.waiting": "{n} new",
  "pk.live.orders.empty": "No orders yet.",
  "pk.live.orders.number": "No.",
  "pk.live.orders.items": "Items",
  "pk.live.orders.for": "for {name}",
  "pk.live.orders.delivery": "Delivery",
  "pk.live.orders.pickup": "Pickup in {city}",
  "pk.live.orders.post": "Ship to {city}",
  "pk.live.orders.total": "Total",
  "pk.live.orders.paid": "Paid",
  "pk.live.orders.inClinic": "Pays in the clinic",
  "pk.live.orders.request": "Send a payment request",
  "pk.live.orders.st.new": "New",
  "pk.live.orders.st.ready": "Ready for pickup",
  "pk.live.orders.st.shipped": "Shipped",
  "pk.live.orders.st.done": "Done",
  "pk.live.orders.st.cancelled": "Cancelled",
  "pk.live.orders.track": "Track & trace",
  "pk.live.stock.title": "Stock of the *webshop*",
  "pk.live.stock.help": "How many clients can still order on your site and in your app: the shelves of both locations, the same stock as in Stock & purchasing. An order takes it off, a cancellation puts it back; counting and restocking happen in Stock & purchasing.",
  "pk.live.stock.product": "Product",
  "pk.live.stock.count": "Stock",
  "pk.live.stock.shown": "In the shop",
  "pk.live.stock.onSale": "On sale",
  "pk.live.stock.hidden": "Off the shop",
};
