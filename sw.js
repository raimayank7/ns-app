const CACHE = 'ns-app-16a4030de4';
const SHELL = ["/", "/assets/b-slip.341162d867.css", "/assets/b-core.5fee7cda22.js", "/assets/b-store.3a9084ef46.js", "/assets/books.js?v=127d3ac089", "/assets/xlsx.js?v=1433e62b5b", "/assets/tally.js?v=0e19932c25", "/assets/acct.js?v=74872c0977", "/assets/cashare.js?v=c7cf4d6b68", "/assets/caui.js?v=b89018e749", "/assets/rpcore.js?v=e20c35ac90", "/assets/pmforms.js?v=bc331e94da"];
const WARM = ["/do/billing/", "/assets/b-phonesize-t.c2b6f2e296.css", "/assets/b-store-do.068a236d01.js", "/do/quotation/", "/assets/b-phonesize-t.44f8c8f1a2.css", "/assets/b-store-do.e5caf09bd5.js", "/do/proforma/", "/assets/b-phonesize-t.41fa445ccf.css", "/do/sales-order/", "/assets/b-phonesize-t.58f10f5efa.css", "/do/challan/", "/assets/b-phonesize-t.6bc8eea0aa.css", "/assets/b-store-do.096720919a.js", "/do/purchase-order/", "/assets/b-phonesize-t.e00052c3cf.css", "/do/self-invoice/", "/assets/b-phonesize-t.44f67a325a.css", "/do/credit-note/", "/assets/b-phonesize-t.449667713e.css", "/do/debit-note/", "/assets/b-intbulk-t.e30fa2a8fc.css", "/assets/b-store-do.bb2b7a0ee5.js", "/do/receipt/", "/assets/b-rcptbulk-t.64439cfa21.css", "/assets/b-store-do.95fb2db33b.js", "/do/voucher/", "/assets/b-phonesize-t.9fdcf0c468.css", "/assets/b-store-do.421570d974.js", "/do/cash-memo/", "/assets/b-phonesize-t.6921724ed1.css", "/do/rent-receipt/", "/assets/b-phonesize-t.34cfe2cebf.css", "/do/salary-slip/", "/assets/b-salbulk-t.df829ff2d1.css", "/assets/b-store-do.8745b19042.js", "/do/petty-cash/", "/assets/b-phonesize-t.56a0292225.css", "/do/my/", "/assets/b-acx.72a946b094.css", "/assets/b-store-do.389a19a443.js"], LGROUPS = ["store-do.45d3742370", "store-do.45f42f5d4a", "store-do.49ae5a2974", "store-do.8b97f29881", "store-do.e64a488ca6", "store-do.e71278b5fb"];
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
