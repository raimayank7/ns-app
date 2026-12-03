const CACHE = 'ns-app-f2caefcc65';
const SHELL = ["/", "/assets/b-slip.736be253ad.css", "/assets/b-core.74e344f6e3.js", "/assets/b-store.dcceb91b5e.js", "/assets/books.js?v=f9303bfbe2", "/assets/xlsx.js?v=1433e62b5b", "/assets/tally.js?v=0e19932c25", "/assets/acct.js?v=9fb0bd38a9", "/assets/cashare.js?v=c7cf4d6b68", "/assets/caui.js?v=b89018e749", "/assets/rpcore.js?v=c80649591a", "/assets/pmforms.js?v=bc331e94da"];
const WARM = ["/do/billing/", "/assets/b-base-t.0a17cb6021.css", "/assets/b-store-do.caf1afb6d3.js", "/do/quotation/", "/assets/b-store-do.6d14a4bf71.js", "/do/proforma/", "/do/sales-order/", "/do/challan/", "/assets/b-store-do.04f430bd19.js", "/do/purchase-order/", "/do/self-invoice/", "/do/credit-note/", "/do/debit-note/", "/assets/b-intbulk-t.8efcde4a6d.css", "/assets/b-store-do.f490cc4b0f.js", "/do/receipt/", "/assets/b-rcptbulk-t.beb69437e4.css", "/assets/b-store-do.fbaf839511.js", "/do/voucher/", "/assets/b-store-do.2bfd5224c9.js", "/do/cash-memo/", "/do/rent-receipt/", "/do/salary-slip/", "/assets/b-salbulk-t.15b92e2063.css", "/assets/b-store-do.5ceb9ec49d.js", "/do/petty-cash/", "/do/my/", "/assets/b-acx.65c8424579.css", "/assets/b-store-do.4cf9f28cb1.js"], LGROUPS = ["store-do.7b2255c649", "store-do.9fec835ee4", "store-do.c3fa52959f", "store-do.c4830b97ad", "store-do.d292eaddf1", "store-do.e2eb5512bb"];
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
