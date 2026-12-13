const CACHE = 'ns-app-efe358d329';
const SHELL = ["/", "/assets/b-slip.d7c84d0d08.css", "/assets/b-core.db4697314c.js", "/assets/b-store.2f9b1e6dfc.js", "/assets/books.js?v=127d3ac089", "/assets/xlsx.js?v=1433e62b5b", "/assets/tally.js?v=0e19932c25", "/assets/acct.js?v=74872c0977", "/assets/cashare.js?v=c7cf4d6b68", "/assets/caui.js?v=b89018e749", "/assets/rpcore.js?v=e20c35ac90", "/assets/pmforms.js?v=bc331e94da"];
const WARM = ["/do/billing/", "/assets/b-phonesize-t.e08981e53d.css", "/assets/b-store-do.23316c587f.js", "/do/quotation/", "/assets/b-phonesize-t.5c7a5603e5.css", "/assets/b-store-do.35820fadb5.js", "/do/proforma/", "/assets/b-phonesize-t.14fe6c1897.css", "/do/sales-order/", "/assets/b-phonesize-t.d707ae1257.css", "/do/challan/", "/assets/b-phonesize-t.f9e003c90d.css", "/assets/b-store-do.50eeef84ee.js", "/do/purchase-order/", "/assets/b-phonesize-t.a8a678bb5b.css", "/do/self-invoice/", "/assets/b-phonesize-t.0c288d6f93.css", "/do/credit-note/", "/assets/b-phonesize-t.5e7a296c6d.css", "/do/debit-note/", "/assets/b-intbulk-t.e51c1a20c8.css", "/assets/b-store-do.c9cbf44f52.js", "/do/receipt/", "/assets/b-rcptbulk-t.0ec3f23d42.css", "/assets/b-store-do.f4e1b371ec.js", "/do/voucher/", "/assets/b-phonesize-t.7ff40d1abd.css", "/assets/b-store-do.10b355be91.js", "/do/cash-memo/", "/assets/b-phonesize-t.fba1ce45b8.css", "/do/rent-receipt/", "/assets/b-phonesize-t.eb7998c789.css", "/do/salary-slip/", "/assets/b-salbulk-t.f9c11f75e8.css", "/assets/b-store-do.69292f0b63.js", "/do/petty-cash/", "/assets/b-phonesize-t.ecb2726c04.css", "/do/my/", "/assets/b-acx.325c8c89a4.css", "/assets/b-store-do.1194361a14.js"], LGROUPS = ["store-do.3a82d998e5", "store-do.5bab82a28f", "store-do.5da5b07259", "store-do.7b1f179287", "store-do.a7965b35ad", "store-do.e97847c689"];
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
