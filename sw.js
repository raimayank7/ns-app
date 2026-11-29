const CACHE = 'ns-app-908d4a44b2';
const SHELL = ["/", "/assets/b-slip.27a4b4e5a2.css", "/assets/b-core.b1f5b68d0b.js", "/assets/b-store.7a700f0f73.js", "/assets/books.js?v=fefe7d77a5", "/assets/xlsx.js?v=1433e62b5b", "/assets/tally.js?v=b0d7bd0579", "/assets/acct.js?v=9fb0bd38a9", "/assets/cashare.js?v=c7cf4d6b68", "/assets/caui.js?v=b89018e749", "/assets/rpcore.js?v=c80649591a", "/assets/pmforms.js?v=bc331e94da"];
const WARM = ["/do/billing/", "/assets/b-base-t.26d562a44e.css", "/assets/b-store-do.f0566cfb57.js", "/do/quotation/", "/assets/b-store-do.8bd6cbe3cc.js", "/do/proforma/", "/do/sales-order/", "/do/challan/", "/assets/b-store-do.7ddf753c5f.js", "/do/purchase-order/", "/do/self-invoice/", "/do/credit-note/", "/do/debit-note/", "/assets/b-intbulk-t.e1202efa50.css", "/assets/b-store-do.ea9f6a20e9.js", "/do/receipt/", "/assets/b-rcptbulk-t.5ff223a9fc.css", "/assets/b-store-do.05be8652a5.js", "/do/voucher/", "/assets/b-store-do.8749e81a58.js", "/do/cash-memo/", "/do/rent-receipt/", "/do/salary-slip/", "/assets/b-salbulk-t.bdfcc6f75d.css", "/assets/b-store-do.828be67c79.js", "/do/petty-cash/", "/do/my/", "/assets/b-acx.40270553cf.css", "/assets/b-store-do.6858461e73.js"], LGROUPS = ["store-do.43c9aae8e3", "store-do.74d3efd484", "store-do.c16fe84d33", "store-do.c69e436d86", "store-do.c77631621a", "store-do.f96f805e09"];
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
