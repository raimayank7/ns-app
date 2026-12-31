const CACHE = 'ns-app-79647493c2';
const SHELL = ["/", "/assets/b-slip.84fc519335.css", "/assets/b-core.cee46f2eb0.js", "/assets/b-store.448218a5e3.js", "/assets/books.js?v=a5eef945e3", "/assets/xlsx.js?v=1433e62b5b", "/assets/tally.js?v=0e19932c25", "/assets/acct.js?v=74872c0977", "/assets/cashare.js?v=c7cf4d6b68", "/assets/caui.js?v=b89018e749", "/assets/rpcore.js?v=08e4a53604", "/assets/pmforms.js?v=bc331e94da"];
const WARM = ["/do/billing/", "/assets/b-phonesize-t.d52140a575.css", "/assets/b-store-do.f3b342918a.js", "/do/quotation/", "/assets/b-phonesize-t.21608daeb5.css", "/assets/b-store-do.1979d5c5e2.js", "/do/proforma/", "/assets/b-phonesize-t.1139ae10df.css", "/do/sales-order/", "/assets/b-phonesize-t.1ff17d03a1.css", "/do/challan/", "/assets/b-phonesize-t.3bf367aa40.css", "/assets/b-store-do.5779e82a20.js", "/do/purchase-order/", "/assets/b-phonesize-t.bb92a0ee18.css", "/do/self-invoice/", "/assets/b-phonesize-t.9860afc1a9.css", "/do/credit-note/", "/assets/b-phonesize-t.4252aab15e.css", "/do/debit-note/", "/assets/b-intbulk-t.3b2a194307.css", "/assets/b-store-do.228ff2d18d.js", "/do/receipt/", "/assets/b-rcptbulk-t.6ef94cf1f2.css", "/assets/b-store-do.77fe23133d.js", "/do/voucher/", "/assets/b-phonesize-t.9aa5e34d25.css", "/assets/b-store-do.8620ac9ac5.js", "/do/cash-memo/", "/assets/b-phonesize-t.80015a87a3.css", "/do/rent-receipt/", "/assets/b-phonesize-t.d666b89fbc.css", "/do/salary-slip/", "/assets/b-salbulk-t.1183170771.css", "/assets/b-store-do.aff0d235b2.js", "/do/petty-cash/", "/assets/b-phonesize-t.60b9e9dceb.css", "/do/my/", "/assets/b-acx.8bff39e925.css", "/assets/b-store-do.41940ebd47.js"], LGROUPS = ["store-do.780e340d8e", "store-do.8576ebc230", "store-do.8e1daf8716", "store-do.aac552a515", "store-do.c48d035f1d", "store-do.f4b890a155"];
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
