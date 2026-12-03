/* duty drawback finder on export-invoice /duty-drawback-rates/ (gov-data, 3 Dec 2026): reads /data/drawback.json
   (Notification 77/2023-Customs (N.T.) as amended, built by scripts/drawback_data.py). Designed & Developed by: Nivesh Sahayak */
(function () {
  'use strict';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function go() {
    var box = document.querySelector('[data-dbk]'); if (!box) return;
    var q = box.querySelector('[data-dbk-q]'), out = box.querySelector('[data-dbk-out]'), D = null;
    function rate(r) { var v = r.r; if (!v) return 'see the items below'; return /%$/.test(v) || /^nil$/i.test(v) || /^₹/.test(v) ? v : 'Rs ' + v + (r.u ? ' per ' + r.u : ''); }
    function show() {
      if (!D) return;
      var w = q.value.trim().toLowerCase(); if (w.length < 2) { out.innerHTML = ''; return; }
      var digits = w.replace(/\s/g, ''), L;
      if (/^\d{2,8}$/.test(digits)) L = D.rows.filter(function (r) { return r.c.indexOf(digits) === 0 || digits.indexOf(r.c) === 0; });
      else { var ws = w.split(/\s+/); L = D.rows.filter(function (r) { return ws.every(function (x) { return r.t.indexOf(x.replace(/s$/, '')) >= 0; }); }); }
      out.innerHTML = L.length ? '<p class="soft">' + L.length + ' found' + (L.length > 60 ? ', first 60 shown' : '') + '</p><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Tariff item</th><th>Description</th><th class="n">Rate</th><th class="n">Cap (Rs)</th></tr></thead><tbody>' +
        L.slice(0, 60).map(function (r) { return '<tr><th scope="row" class="mono"><a href="/duty-drawback-rates/chapter-' + ('0' + r.ch).slice(-2) + '/">' + esc(r.c) + '</a></th><td>' + esc(r.d) + '</td><td class="n">' + esc(rate(r)) + '</td><td class="n">' + esc(r.k) + (r.k && r.u ? ' per ' + esc(r.u) : '') + '</td></tr>'; }).join('') + '</tbody></table></div>'
        : '<p class="note">Nothing found. Try the first four digits of the tariff heading.</p>';
    }
    q.addEventListener('input', function () { if (D) show(); else fetch('/data/drawback.json').then(function (r) { return r.json(); }).then(function (j) { D = j; var H = {}; D.rows.forEach(function (r) { if (r.c.length === 4) H[r.c] = r.d; }); D.rows.forEach(function (r) { r.t = ((r.c.length > 4 ? (H[r.c.slice(0, 4)] || '') + ' ' : '') + r.d).toLowerCase(); }); show(); }).catch(function () { out.innerHTML = '<p class="note">The rates did not load. Check your internet connection.</p>'; }); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
