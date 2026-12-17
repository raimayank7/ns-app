const CACHE = 'ns-app-d63133ceb9';
const SHELL = ["/", "/assets/b-slip.55891154e9.css", "/assets/b-core.752947a9d4.js", "/assets/b-store.072620cc07.js", "/assets/books.js?v=127d3ac089", "/assets/xlsx.js?v=1433e62b5b", "/assets/tally.js?v=0e19932c25", "/assets/acct.js?v=74872c0977", "/assets/cashare.js?v=c7cf4d6b68", "/assets/caui.js?v=b89018e749", "/assets/rpcore.js?v=e20c35ac90", "/assets/pmforms.js?v=bc331e94da"];
const WARM = ["/do/billing/", "/assets/b-phonesize-t.238f1c0c27.css", "/assets/b-store-do.5ef8d1d1fd.js", "/do/quotation/", "/assets/b-phonesize-t.ff35c2a2a5.css", "/assets/b-store-do.a8684cc42e.js", "/do/proforma/", "/assets/b-phonesize-t.2b7416177c.css", "/do/sales-order/", "/assets/b-phonesize-t.5ed0d3198a.css", "/do/challan/", "/assets/b-phonesize-t.980e7ee53a.css", "/assets/b-store-do.d92fb4ab6c.js", "/do/purchase-order/", "/assets/b-phonesize-t.ce6988c7ee.css", "/do/self-invoice/", "/assets/b-phonesize-t.dd14e477e8.css", "/do/credit-note/", "/assets/b-phonesize-t.e45906cbc9.css", "/do/debit-note/", "/assets/b-intbulk-t.b2ffb639cc.css", "/assets/b-store-do.016dcedfce.js", "/do/receipt/", "/assets/b-rcptbulk-t.e81fd3948b.css", "/assets/b-store-do.545098ba06.js", "/do/voucher/", "/assets/b-phonesize-t.589ff3a77b.css", "/assets/b-store-do.5019bb35a7.js", "/do/cash-memo/", "/assets/b-phonesize-t.8e4fcd0ddf.css", "/do/rent-receipt/", "/assets/b-phonesize-t.8e2e5874e5.css", "/do/salary-slip/", "/assets/b-salbulk-t.a930d30654.css", "/assets/b-store-do.95cc5a452d.js", "/do/petty-cash/", "/assets/b-phonesize-t.341de602f3.css", "/do/my/", "/assets/b-acx.19337f732c.css", "/assets/b-store-do.f375717ecf.js"], LGROUPS = ["store-do.54b6b0bba6", "store-do.5bea09e0e1", "store-do.67b1f12fc6", "store-do.e482d3536c", "store-do.e58b723231", "store-do.efb0b5288f"];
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
