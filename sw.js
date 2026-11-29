const CACHE = 'ns-app-6799f8743a';
const SHELL = ["/", "/assets/b-slip.142f8f38dc.css", "/assets/b-core.870340834b.js", "/assets/b-store.9ab59d00c6.js", "/assets/books.js?v=fefe7d77a5", "/assets/xlsx.js?v=1433e62b5b", "/assets/tally.js?v=b0d7bd0579", "/assets/acct.js?v=9fb0bd38a9", "/assets/cashare.js?v=c7cf4d6b68", "/assets/caui.js?v=b89018e749", "/assets/rpcore.js?v=c80649591a", "/assets/pmforms.js?v=bc331e94da"];
const WARM = ["/do/billing/", "/assets/b-base-t.b6cf051429.css", "/assets/b-store-do.46abb754ad.js", "/do/quotation/", "/assets/b-store-do.fb8c4bc232.js", "/do/proforma/", "/do/sales-order/", "/do/challan/", "/assets/b-store-do.4aaa0a8b86.js", "/do/purchase-order/", "/do/self-invoice/", "/do/credit-note/", "/do/debit-note/", "/assets/b-intbulk-t.cfc51de92b.css", "/assets/b-store-do.533a53bbd6.js", "/do/receipt/", "/assets/b-rcptbulk-t.8a882835aa.css", "/assets/b-store-do.957376b53b.js", "/do/voucher/", "/assets/b-store-do.24f573ee4f.js", "/do/cash-memo/", "/do/rent-receipt/", "/do/salary-slip/", "/assets/b-salbulk-t.b052a5d9fe.css", "/assets/b-store-do.fd7b58a319.js", "/do/petty-cash/", "/do/my/", "/assets/b-acx.5b18899d69.css", "/assets/b-store-do.5f706ed3f6.js"], LGROUPS = ["store-do.43c9aae8e3", "store-do.74d3efd484", "store-do.c16fe84d33", "store-do.c69e436d86", "store-do.c77631621a", "store-do.f96f805e09"];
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
