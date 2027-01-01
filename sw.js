const CACHE = 'ns-app-d3832976bd';
const SHELL = ["/", "/assets/b-slip.3511fb4b5e.css", "/assets/b-core.f54e189d49.js", "/assets/b-store.8815212cb8.js", "/assets/books.js?v=a5eef945e3", "/assets/xlsx.js?v=1433e62b5b", "/assets/tally.js?v=0e19932c25", "/assets/acct.js?v=74872c0977", "/assets/cashare.js?v=c7cf4d6b68", "/assets/caui.js?v=b89018e749", "/assets/rpcore.js?v=08e4a53604", "/assets/pmforms.js?v=bc331e94da"];
const WARM = ["/do/billing/", "/assets/b-phonesize-t.bd0d071780.css", "/assets/b-store-do.952bd4060f.js", "/do/quotation/", "/assets/b-phonesize-t.9f2df4e4d1.css", "/assets/b-store-do.bd8dc6ce43.js", "/do/proforma/", "/assets/b-phonesize-t.d40382c595.css", "/do/sales-order/", "/assets/b-phonesize-t.cac9d0163a.css", "/do/challan/", "/assets/b-phonesize-t.6d8e661b7e.css", "/assets/b-store-do.b948a0a7cb.js", "/do/purchase-order/", "/assets/b-phonesize-t.eafc1e8556.css", "/do/self-invoice/", "/assets/b-phonesize-t.e436a71c89.css", "/do/credit-note/", "/assets/b-phonesize-t.9509bdff1a.css", "/do/debit-note/", "/assets/b-intbulk-t.d863f4ea3a.css", "/assets/b-store-do.bf3d8c7ad1.js", "/do/receipt/", "/assets/b-rcptbulk-t.c8f883cf5d.css", "/assets/b-store-do.45376fc2ea.js", "/do/voucher/", "/assets/b-phonesize-t.5acfc3cfed.css", "/assets/b-store-do.7ca9ec413b.js", "/do/cash-memo/", "/assets/b-phonesize-t.af206460e0.css", "/do/rent-receipt/", "/assets/b-phonesize-t.742b729302.css", "/do/salary-slip/", "/assets/b-salbulk-t.29186d68e5.css", "/assets/b-store-do.b750b49e08.js", "/do/petty-cash/", "/assets/b-phonesize-t.bd3b59d312.css", "/do/my/", "/assets/b-acx.6d428713ee.css", "/assets/b-store-do.ee8223a23d.js"], LGROUPS = ["store-do.246e7c5271", "store-do.2f63e8778e", "store-do.64d650a44b", "store-do.b146950762", "store-do.e55ee95441", "store-do.e5ee1ab331"];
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
