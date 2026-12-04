const CACHE = 'ns-app-8e842fd5e7';
const SHELL = ["/", "/assets/b-slip.12ea027337.css", "/assets/b-core.a1d63eda6a.js", "/assets/b-store.c939b42d5d.js", "/assets/books.js?v=127d3ac089", "/assets/xlsx.js?v=1433e62b5b", "/assets/tally.js?v=0e19932c25", "/assets/acct.js?v=9fb0bd38a9", "/assets/cashare.js?v=c7cf4d6b68", "/assets/caui.js?v=b89018e749", "/assets/rpcore.js?v=c80649591a", "/assets/pmforms.js?v=bc331e94da"];
const WARM = ["/do/billing/", "/assets/b-base-t.76183772e5.css", "/assets/b-store-do.a89db9913a.js", "/do/quotation/", "/assets/b-store-do.07861b2b6f.js", "/do/proforma/", "/do/sales-order/", "/do/challan/", "/assets/b-store-do.86d279c1e5.js", "/do/purchase-order/", "/do/self-invoice/", "/do/credit-note/", "/do/debit-note/", "/assets/b-intbulk-t.ef3d7c355d.css", "/assets/b-store-do.580a0bfa16.js", "/do/receipt/", "/assets/b-rcptbulk-t.99c4bfc49e.css", "/assets/b-store-do.5ec474cf84.js", "/do/voucher/", "/assets/b-store-do.aee580113c.js", "/do/cash-memo/", "/do/rent-receipt/", "/do/salary-slip/", "/assets/b-salbulk-t.32cc505e43.css", "/assets/b-store-do.267583f91c.js", "/do/petty-cash/", "/do/my/", "/assets/b-acx.0ef48295c2.css", "/assets/b-store-do.967357bd36.js"], LGROUPS = ["store-do.2b3941b3aa", "store-do.5a77f32017", "store-do.91190f9b20", "store-do.95ce1684f8", "store-do.a6302d2721", "store-do.b43e4f8d7f"];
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
