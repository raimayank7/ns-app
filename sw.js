const CACHE = 'ns-app-7279a45d31';
const SHELL = ["/", "/assets/b-slip.824521429f.css", "/assets/b-core.fa4e17ca7a.js", "/assets/b-store.835151bb08.js", "/assets/books.js?v=a5eef945e3", "/assets/xlsx.js?v=1433e62b5b", "/assets/tally.js?v=0e19932c25", "/assets/acct.js?v=74872c0977", "/assets/cashare.js?v=c7cf4d6b68", "/assets/caui.js?v=b89018e749", "/assets/rpcore.js?v=08e4a53604", "/assets/pmforms.js?v=bc331e94da"];
const WARM = ["/do/billing/", "/assets/b-phonesize-t.afc81bb25b.css", "/assets/b-store-do.43b244e93b.js", "/do/quotation/", "/assets/b-phonesize-t.671f7891b2.css", "/assets/b-store-do.e1859d6838.js", "/do/proforma/", "/assets/b-phonesize-t.773f8803c2.css", "/do/sales-order/", "/assets/b-phonesize-t.6b8a42ea56.css", "/do/challan/", "/assets/b-phonesize-t.342724efd4.css", "/assets/b-store-do.f68d9010ae.js", "/do/purchase-order/", "/assets/b-phonesize-t.4eaf11c64e.css", "/do/self-invoice/", "/assets/b-phonesize-t.f9c6f0a4f3.css", "/do/credit-note/", "/assets/b-phonesize-t.4d9ffcb308.css", "/do/debit-note/", "/assets/b-intbulk-t.64a9a45aa7.css", "/assets/b-store-do.66c5da1583.js", "/do/receipt/", "/assets/b-rcptbulk-t.b26a410f30.css", "/assets/b-store-do.509d24c10d.js", "/do/voucher/", "/assets/b-phonesize-t.14e79048b5.css", "/assets/b-store-do.7b45cbc5a6.js", "/do/cash-memo/", "/assets/b-phonesize-t.7551dbcc34.css", "/do/rent-receipt/", "/assets/b-phonesize-t.045dfdbd18.css", "/do/salary-slip/", "/assets/b-salbulk-t.82b4bf8ebe.css", "/assets/b-store-do.df43c4672f.js", "/do/petty-cash/", "/assets/b-phonesize-t.1a56b02d26.css", "/do/my/", "/assets/b-acx.6457f5b46d.css", "/assets/b-store-do.124c305da1.js"], LGROUPS = ["store-do.38e5414519", "store-do.53497febab", "store-do.5a58dae326", "store-do.62500141bf", "store-do.6873c3054f", "store-do.b7ffe32004"];
const slow = () => { const c = self.navigator && navigator.connection; return !!c && (c.saveData || /2g/.test(c.effectiveType || '')); };
const keep = (c, list) => Promise.allSettled(list.map(u => c.match(u).then(m => m || c.add(u))));
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL).then(() => slow() ? 0 : keep(c, WARM))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('ns-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())); });
/* the browser loads it itself (address + ?nosw=1, which this worker leaves alone); core.js removes the mark from the address */
const MISS = u => '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Opening…</title>' +
  '<script>location.replace(' + JSON.stringify(u.pathname + (u.search ? u.search + "&" : "?") + "nosw=1" + u.hash) + ')<\/script>' +
  '<p style="font:16px system-ui,sans-serif;margin:20vh auto;max-width:30em;padding:0 20px">Opening the page… <a href="' + u.pathname + '?nosw=1">Tap here</a> if it does not open.</p>';
const langDone = {};
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.searchParams.has('nosw')) return;
  if (u.origin !== location.origin) {
    if (/fonts\.(googleapis|gstatic)\.com|cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|assets\.niveshsahayak\.in/.test(u.host))
      e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => { const c = res.clone(); caches.open(CACHE).then(x => x.put(r, c)); return res; })));
    return;
  }
  if (r.mode === 'navigate' || u.pathname.endsWith('.html') || u.pathname.endsWith('/')) {
    const key = u.origin + u.pathname, net = fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(key, c)); } return res; });
    e.respondWith(caches.match(key).then(saved => {
      /* a page never saved before that cannot be fetched: try once more, then say so plainly. Before 29 Dec 2026 it showed the home page under
         the asked-for address, so a sponsor offer page opened as the promo home page (owner screenshot) */
      if (!saved) return net.catch(() => new Promise(ok => setTimeout(ok, 1200)).then(() => fetch(r))).catch(() => u.pathname.startsWith('/do/') ? Response.error() :
        u.pathname === '/' ? caches.match('/') : new Response(MISS(u), { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
      return Promise.race([net.catch(() => saved), new Promise(ok => setTimeout(() => ok(saved), 2500))]);
    }));
    e.waitUntil(net.then(() => 0, () => 0));
    return;
  }
  const lm = LGROUPS.length && /^\/assets\/lang\/([a-z]+)\.[^/]+\.js$/.exec(u.pathname);
  if (lm && !langDone[lm[1]] && !slow()) { langDone[lm[1]] = 1; e.waitUntil(caches.open(CACHE).then(c => keep(c, LGROUPS.map(g => '/assets/lang/' + lm[1] + '.' + g + '.js')))); }
  e.respondWith(caches.match(r, { ignoreSearch: false }).then(m => m || fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(r, c)); } return res; })));
});
