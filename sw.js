const CACHE = 'ns-app-3e5c01d802';
const SHELL = ["/", "/assets/b-slip.a223b3e8b0.css", "/assets/b-core.49d5a2523c.js", "/assets/b-store.9fa603526c.js", "/assets/books.js?v=127d3ac089", "/assets/xlsx.js?v=1433e62b5b", "/assets/tally.js?v=0e19932c25", "/assets/acct.js?v=74872c0977", "/assets/cashare.js?v=c7cf4d6b68", "/assets/caui.js?v=b89018e749", "/assets/rpcore.js?v=e20c35ac90", "/assets/pmforms.js?v=bc331e94da"];
const WARM = ["/do/billing/", "/assets/b-phonesize-t.da7e44db7a.css", "/assets/b-store-do.dde09595bf.js", "/do/quotation/", "/assets/b-phonesize-t.9a4a0db81b.css", "/assets/b-store-do.ada63bdf5d.js", "/do/proforma/", "/assets/b-phonesize-t.74961c1794.css", "/do/sales-order/", "/assets/b-phonesize-t.f8527dfea4.css", "/do/challan/", "/assets/b-phonesize-t.a02202d415.css", "/assets/b-store-do.010f576871.js", "/do/purchase-order/", "/assets/b-phonesize-t.be08c02bdd.css", "/do/self-invoice/", "/assets/b-phonesize-t.97dd1216be.css", "/do/credit-note/", "/assets/b-phonesize-t.ceb34f6312.css", "/do/debit-note/", "/assets/b-intbulk-t.8ad966d4bc.css", "/assets/b-store-do.750a521351.js", "/do/receipt/", "/assets/b-rcptbulk-t.4f92790b8a.css", "/assets/b-store-do.7b4cc8626f.js", "/do/voucher/", "/assets/b-phonesize-t.490d48a384.css", "/assets/b-store-do.7286880914.js", "/do/cash-memo/", "/assets/b-phonesize-t.a2f0ff251a.css", "/do/rent-receipt/", "/assets/b-phonesize-t.08d32d342a.css", "/do/salary-slip/", "/assets/b-salbulk-t.35eb18e340.css", "/assets/b-store-do.1b8201bda3.js", "/do/petty-cash/", "/assets/b-phonesize-t.584aa4c2f2.css", "/do/my/", "/assets/b-acx.eaa74b35f9.css", "/assets/b-store-do.c4bb70de81.js"], LGROUPS = ["store-do.1b0449941e", "store-do.3c870ae7dd", "store-do.5074c8d8d4", "store-do.52891fa11d", "store-do.d6540168f7", "store-do.d6ea882a52"];
const slow = () => { const c = self.navigator && navigator.connection; return !!c && (c.saveData || /2g/.test(c.effectiveType || '')); };
const keep = (c, list) => Promise.allSettled(list.map(u => c.match(u).then(m => m || c.add(u))));
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL).then(() => slow() ? 0 : keep(c, WARM))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('ns-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())); });
const langDone = {};
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (u.origin !== location.origin) {
    if (/fonts\.(googleapis|gstatic)\.com|cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|assets\.niveshsahayak\.in/.test(u.host))
      e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => { const c = res.clone(); caches.open(CACHE).then(x => x.put(r, c)); return res; })));
    return;
  }
  if (r.mode === 'navigate' || u.pathname.endsWith('.html') || u.pathname.endsWith('/')) {
    const key = u.origin + u.pathname, net = fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(key, c)); } return res; });
    e.respondWith(caches.match(key).then(saved => {
      if (!saved) return net.catch(() => u.pathname.startsWith('/do/') ? Response.error() : caches.match('/'));
      return Promise.race([net.catch(() => saved), new Promise(ok => setTimeout(() => ok(saved), 2500))]);
    }));
    e.waitUntil(net.then(() => 0, () => 0));
    return;
  }
  const lm = LGROUPS.length && /^\/assets\/lang\/([a-z]+)\.[^/]+\.js$/.exec(u.pathname);
  if (lm && !langDone[lm[1]] && !slow()) { langDone[lm[1]] = 1; e.waitUntil(caches.open(CACHE).then(c => keep(c, LGROUPS.map(g => '/assets/lang/' + lm[1] + '.' + g + '.js')))); }
  e.respondWith(caches.match(r, { ignoreSearch: false }).then(m => m || fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(r, c)); } return res; })));
});
