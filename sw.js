const CACHE = 'ns-app-cb0323413d';
const SHELL = ["/", "/assets/b-slip.a83c69e103.css", "/assets/b-core.db4697314c.js", "/assets/b-store.2aaf96c6a9.js", "/assets/books.js?v=127d3ac089", "/assets/xlsx.js?v=1433e62b5b", "/assets/tally.js?v=0e19932c25", "/assets/acct.js?v=74872c0977", "/assets/cashare.js?v=c7cf4d6b68", "/assets/caui.js?v=b89018e749", "/assets/rpcore.js?v=e20c35ac90", "/assets/pmforms.js?v=bc331e94da"];
const WARM = ["/do/billing/", "/assets/b-phonesize-t.dfa0acb6bd.css", "/assets/b-store-do.08a30d2c5b.js", "/do/quotation/", "/assets/b-phonesize-t.ab0af0c371.css", "/assets/b-store-do.388385ef3e.js", "/do/proforma/", "/assets/b-phonesize-t.ab5053b598.css", "/do/sales-order/", "/assets/b-phonesize-t.6109c3b9a5.css", "/do/challan/", "/assets/b-phonesize-t.79c2064537.css", "/assets/b-store-do.8778bb20cf.js", "/do/purchase-order/", "/assets/b-phonesize-t.1a1485dc9c.css", "/do/self-invoice/", "/assets/b-phonesize-t.343387d384.css", "/do/credit-note/", "/assets/b-phonesize-t.cf06f6e397.css", "/do/debit-note/", "/assets/b-intbulk-t.2443a60896.css", "/assets/b-store-do.4e0ffc85a4.js", "/do/receipt/", "/assets/b-rcptbulk-t.aff1ad7d2b.css", "/assets/b-store-do.720d928494.js", "/do/voucher/", "/assets/b-phonesize-t.e441c7bb7b.css", "/assets/b-store-do.7e7fca80c9.js", "/do/cash-memo/", "/assets/b-phonesize-t.4795426478.css", "/do/rent-receipt/", "/assets/b-phonesize-t.9ad3662427.css", "/do/salary-slip/", "/assets/b-salbulk-t.cb69a835ef.css", "/assets/b-store-do.5cbd9fd111.js", "/do/petty-cash/", "/assets/b-phonesize-t.bd6e36b32b.css", "/do/my/", "/assets/b-acx.5850c5c9e4.css", "/assets/b-store-do.3558279c98.js"], LGROUPS = ["store-do.3a82d998e5", "store-do.5bab82a28f", "store-do.5da5b07259", "store-do.7b1f179287", "store-do.a7965b35ad", "store-do.e97847c689"];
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
