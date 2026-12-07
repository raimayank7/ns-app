/* NSBiz App screens (owner 7 Dec 2026, "work on everything"): the figures come from biz4core.js (pure, node scripts/test_biz4.js).
     #rmd   Payment reminders: today's list (bills past due or due in the next 3 days), one tap opens the user's OWN WhatsApp with the
            message typed in (the user presses Send there; nothing is ever sent by NSBiz), Done / remind again in N days, history per party.
            Kept in the data home: meta 'payremind' = { <business id>: { snooze: { billId: date }, log: [{ d, p, pn, id, no, amt, how }] } }
     #cfl   Cash-flow forecast: the next 30 or 60 days of money due in and out, running balance from today's cash and bank, days below zero.
     #bhc   Business health card: sales against last month and last year, gross profit, money owed (over 60 days), slow items, tips. Printable.
   The App is English only (owner 19 Nov 2026), so the words are here. Designed & Developed by: Nivesh Sahayak (https://www.niveshsahayak.in/) */
(function () {
  'use strict';
  var A = window.NSApp, X = window.NSBiz4, B = window.NSBooks; if (!A || !X || !B) return;
  var $ = NS.$, $$ = NS.$$, esc = NS.esc, money = NS.money, key = B.key;
  var ST = null, loaded = false, showOff = false, histP = '', days = 30;
  var PROG = !!(window.chrome && window.chrome.webview);
  function bizId() { var b = A.biz(); return b ? (b.id || key(b.name)) : ''; }
  function mine() { ST = ST || {}; return (ST[bizId()] = ST[bizId()] || { snooze: {}, log: [] }); }
  function save() { return NSStore.meta('payremind', ST).catch(function () {}); }
  function load() { if (loaded) return Promise.resolve(); return NSStore.meta('payremind').then(function (v) { ST = v && typeof v === 'object' ? v : {}; loaded = true; }, function () { ST = {}; loaded = true; }); }
  function cdays() { var o = {}; (A.data().party || []).forEach(function (p) { if (+p.cdays > 0) o[key(p.name)] = +p.cdays; }); return o; }
  function d(iso) { return A.ldate(iso); }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function lateWords(r) { return r.late > 0 ? plural(r.late, 'day') + ' late' : r.late === 0 ? 'Due today' : 'Due in ' + plural(-r.late, 'day'); }
  function head(title, intro, extra) { return '<div class="pane-hd" data-nosp><h2>' + esc(title) + ' <small class="soft">' + esc(A.bizName()) + '</small></h2>' + (extra ? '<div class="quick no-print">' + extra + '</div>' : '') + '</div><p class="soft">' + esc(intro) + '</p>'; }
  function tile(label, v, cls) { return '<div class="tile' + (cls ? ' ' + cls : '') + '"><span>' + esc(label) + '</span><b>' + v + '</b></div>'; }

  /* ---------- #rmd payment reminders ---------- */
  function list() { return X.reminders({ docs: A.data().doc, biz: A.bizName(), today: NS.today(), cdays: cdays(), state: mine() }); }
  function lastOf(pkey) { var h = X.history(mine(), pkey); return h[0]; }
  function rmdHtml() {
    if (!loaded) { load().then(function () { if (A.cur() === 'rmd') A.show(false); }); return head(A.T('rmd'), 'Loading…'); }
    var L = list(), late = L.filter(function (r) { return r.late > 0; }), soon = L.filter(function (r) { return r.late <= 0; }), t = NS.today();
    var lateAmt = late.reduce(function (a, r) { return a + r.left; }, 0), soonAmt = soon.reduce(function (a, r) { return a + r.left; }, 0);
    var off = Object.keys(mine().snooze).filter(function (id) { return mine().snooze[id] > t; });
    var rows = L.map(function (r) {
      var last = lastOf(r.pkey), today = last && last.d === t && last.id === r.id && last.how === 'wa';
      return '<tr><th scope="row" data-l="Party"><a href="#st/' + encodeURIComponent(r.pkey) + '">' + esc(r.party) + '</a>' + (last ? '<br><span class="soft">Last reminded ' + esc(d(last.d)) + '</span>' : '') + '</th>' +
        '<td data-l="Bill">' + esc(r.no || '—') + '<br><span class="soft">' + esc(d(r.date)) + '</span></td><td class="n" data-l="Amount left"><b>' + money(r.left) + '</b></td>' +
        '<td data-l="Due"><span class="pill ' + (r.late > 30 ? 'bad' : r.late > 0 ? 'warn' : 'ok') + '">' + esc(lateWords(r)) + '</span><br><span class="soft">' + esc(d(r.due)) + '</span></td>' +
        '<td class="no-print rmd-act"><button type="button" class="btn sm wa" data-rmwa="' + esc(r.id) + '">' + (today ? 'Open WhatsApp again' : 'Send on WhatsApp') + '</button>' +
        ' <label class="rmd-n">Remind again in <select data-rmn="' + esc(r.id) + '" aria-label="Remind again in how many days">' + [1, 2, 3, 7, 15, 30].map(function (n) { return '<option value="' + n + '"' + (n === 3 ? ' selected' : '') + '>' + plural(n, 'day') + '</option>'; }).join('') + '</select></label>' +
        ' <button type="button" class="btn sm" data-rmdone="' + esc(r.id) + '">Done</button>' + (today ? '<br><span class="soft">WhatsApp opened today. Press Done after you send it.</span>' : '') + '</td></tr>';
    }).join('');
    var H = X.history(mine(), histP), names = {}; mine().log.forEach(function (x) { names[x.p] = x.pn; });
    return head(A.T('rmd'), 'Bills past their due date or due in the next 3 days. "Send on WhatsApp" opens your own WhatsApp with the message typed in: you check it and press Send there. NSBiz never sends anything by itself. A bill with no due date is due after the party\'s credit days, else 30 days after the bill.') +
      '<div class="tiles">' + tile('Late bills', late.length, late.length ? 'warn' : '') + tile('Late amount', money(lateAmt)) + tile('Due in 3 days', soon.length) + tile('Amount due soon', money(soonAmt)) + '</div>' +
      (L.length ? '<div class="tbl-wrap"><table class="tbl rmd-t"><thead><tr><th>Party</th><th>Bill</th><th class="n">Amount left</th><th>Due</th><th class="no-print"></th></tr></thead><tbody>' + rows + '</tbody></table></div>'
        : '<p class="note">No reminders today: no customer bill is late or due in the next 3 days.</p>') +
      (off.length ? '<p class="soft no-print">' + plural(off.length, 'bill') + ' put off for later. <button type="button" class="bi-lnk" data-rmoff>' + (showOff ? 'Hide them' : 'Show them') + '</button></p>' +
        (showOff ? '<ul class="rows">' + off.map(function (id) { return '<li><div class="ln"><span>' + esc(billLabel(id)) + '</span><span class="soft">until ' + esc(d(mine().snooze[id])) + '</span></div><div class="acts"><button type="button" class="btn sm" data-rmback="' + esc(id) + '">Remind today</button></div></li>'; }).join('') + '</ul>' : '') : '') +
      '<h3>Reminder history</h3><div class="tools-row no-print"><label>Party <select data-rmhp><option value="">All parties</option>' + Object.keys(names).sort().map(function (k) { return '<option value="' + esc(k) + '"' + (histP === k ? ' selected' : '') + '>' + esc(names[k]) + '</option>'; }).join('') + '</select></label></div>' +
      (H.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Date</th><th>Party</th><th>Bill</th><th class="n">Amount</th><th>What was done</th></tr></thead><tbody>' + H.slice(0, 200).map(function (x) {
        return '<tr><td data-l="Date">' + esc(d(x.d)) + '</td><td data-l="Party">' + esc(x.pn) + '</td><td data-l="Bill">' + esc(x.no || '—') + '</td><td class="n" data-l="Amount">' + money(x.amt) + '</td><td data-l="What was done">' + esc(x.how === 'wa' ? 'WhatsApp opened with the reminder' : x.how === 'done' ? 'Marked done, remind again on ' + d(x.next) : x.how) + '</td></tr>'; }).join('') + '</tbody></table></div>'
        : '<p class="soft">No reminders yet.</p>');
  }
  function billLabel(id) { var b = (A.data().doc || []).filter(function (x) { return x.id === id; })[0]; return b ? (b.no || '—') + ' · ' + B.partyName(b) : id; }
  function byId(id) { return list().filter(function (r) { return r.id === id; })[0]; }
  function others(r) { var o = 0; B.bills(A.data().doc, A.bizName(), r.pkey).bills.forEach(function (b) { if (b.side === 'recv' && b.id !== r.id) o += b.left; }); return o; }
  function howOpen() { if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) return 'phone'; return PROG ? 'app' : 'web'; }
  function sendWa(r) {
    var biz = A.biz() || {}, text = X.waText(r, { biz: A.bizName(), upi: biz.upi || '', money: function (v) { return money(v); }, date: d, others: others(r) });
    var P = B.parties(A.mine(), A.bizName()), ph = A.phoneOf ? A.phoneOf(r.pkey, P) : '';
    var link = window.NSMsg && NSMsg.ownLink ? NSMsg.ownLink('mywa', ph, text, howOpen()) : 'https://wa.me/' + (ph.length === 10 ? '91' + ph : ph) + '?text=' + encodeURIComponent(text);
    if (!ph) NS.toast('No mobile number is saved for ' + r.party + ': choose the chat in WhatsApp yourself.');
    if (PROG || /^https:/.test(link)) window.open(link, /^https:/.test(link) ? 'ns-wa' : '_blank', 'noopener'); else location.href = link;
    X.logAdd(mine(), { d: NS.today(), p: r.pkey, pn: r.party, id: r.id, no: r.no, amt: r.left, how: 'wa' });
    if (A.fuMark) A.fuMark(r.pkey);   /* the Dues screen shows "last reminded" too */
    save(); A.show(false);
  }
  function rmdWire(pane) {
    pane.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var id;
      if ((id = b.getAttribute('data-rmwa'))) { var r = byId(id); if (r) sendWa(r); }
      else if ((id = b.getAttribute('data-rmdone'))) {
        var r2 = byId(id), s = $('[data-rmn="' + CSS.escape(id) + '"]', pane), n = s ? +s.value : 3, next = X.addDays(NS.today(), n);
        mine().snooze[id] = next;
        if (r2) X.logAdd(mine(), { d: NS.today(), p: r2.pkey, pn: r2.party, id: id, no: r2.no, amt: r2.left, how: 'done', next: next });
        save().then(function () { NS.toast('Done. This bill comes back on ' + d(next) + ' if it is still unpaid.'); A.show(false); });
      }
      else if ((id = b.getAttribute('data-rmback'))) { delete mine().snooze[id]; save().then(function () { A.show(false); }); }
      else if (b.hasAttribute('data-rmoff')) { showOff = !showOff; A.show(false); }
    });
    var hp = $('[data-rmhp]', pane); if (hp) hp.addEventListener('change', function () { histP = hp.value; A.show(false); });
  }
  A.addSection('rmd', rmdHtml, rmdWire);

  /* ---------- #cfl cash-flow forecast ---------- */
  function recurring(last) { try { return NS.recurringDue ? NS.recurringDue(A.mine(), last) : []; } catch (e) { return []; } }
  var WHAT = { bill: 'Sales bill', pbill: 'Purchase bill', chq: 'Cheque', rec: 'Repeating bill (not made yet)' };
  function cflHtml() {
    var t = NS.today(), last = X.addDays(t, days), F = X.forecast({ docs: A.data().doc, biz: A.bizName(), today: t, days: days, cdays: cdays(), recurring: recurring(last) });
    var lowest = F.days.reduce(function (m, x) { return !m || x.bal < m.bal ? x : m; }, null);
    var warn = F.firstLow ? '<p class="note bad cfl-low" role="alert"><b>On ' + esc(d(F.firstLow)) + ' the balance would go below zero</b> (' + money(F.days.filter(function (x) { return x.date === F.firstLow; })[0].bal) + '). ' + plural(F.low.length, 'day') + ' in this period are below zero, marked red. Collect money due before then, or move a payment later.</p>' : '';
    return head(A.T('cfl'), 'Money due to come in and go out in the next ' + days + ' days, from open bills (by due date), cheques not cleared yet and repeating bills, with the balance each day starting from today\'s cash and bank. Bills already late are counted today. A bill with no due date is due after the party\'s credit days, else 30 days after the bill. Only what is entered in NSBiz is counted: rent, salary and other payments not entered as bills are not in it. Nothing here changes your books.',
      '<span class="seg" role="group" aria-label="Days ahead"><button type="button" class="btn sm" data-cfd="30" aria-pressed="' + (days === 30) + '">30 days</button><button type="button" class="btn sm" data-cfd="60" aria-pressed="' + (days === 60) + '">60 days</button></span> <button type="button" class="btn sm" data-cfprint>Print</button>') +
      '<div class="tiles">' + tile('Cash and bank today', money(F.start)) + tile('Due to come in', money(F.totIn)) + tile('Due to go out', money(F.totOut)) + tile('Balance on ' + d(F.last), money(F.end), F.end < 0 ? 'warn' : '') +
      (lowest ? tile('Lowest balance (' + d(lowest.date) + ')', money(lowest.bal), lowest.bal < 0 ? 'warn' : '') : '') + '</div>' + warn +
      (F.overdueIn || F.overdueOut ? '<p class="soft">Already late and counted today: ' + money(F.overdueIn) + ' customers owe, ' + money(F.overdueOut) + ' you owe.</p>' : '') +
      (F.days.length ? '<div class="tbl-wrap"><table class="tbl cfl-t"><thead><tr><th>Date</th><th>What</th><th class="n">Money in</th><th class="n">Money out</th><th class="n">Balance</th></tr></thead><tbody>' + F.days.map(function (x) {
        var neg = x.bal < 0;
        return '<tr' + (neg ? ' class="cfl-neg"' : '') + '><td data-l="Date">' + esc(d(x.date)) + (x.date === t ? '<br><span class="soft">Today</span>' : '') + '</td><td data-l="What">' + x.items.map(function (e) {
          return '<span class="' + (e.dir === 'in' ? 'cfl-in' : 'cfl-out') + '">' + esc(WHAT[e.what] + (e.no ? ' ' + e.no : '') + (e.party ? ', ' + e.party : '')) + ' ' + money(e.amt) + (e.late ? ' <span class="pill warn">' + plural(e.late, 'day') + ' late</span>' : '') + '</span>'; }).join('<br>') + '</td>' +
          '<td class="n" data-l="Money in">' + (x.inn ? money(x.inn) : '') + '</td><td class="n" data-l="Money out">' + (x.out ? money(x.out) : '') + '</td><td class="n" data-l="Balance"><b>' + money(x.bal) + '</b>' + (neg ? ' <span class="pill bad">Below zero</span>' : '') + '</td></tr>';
      }).join('') + '</tbody></table></div>' : '<p class="note">Nothing is due in or out in the next ' + days + ' days.</p>') +
      '<p class="soft">Cash ' + money(F.cash) + ' and bank ' + money(F.bank) + ' as per your books today.</p>';
  }
  function cflWire(pane) {
    pane.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-cfd')) { days = +b.getAttribute('data-cfd'); A.show(false); }
      else if (b.hasAttribute('data-cfprint')) window.print();
    });
  }
  A.addSection('cfl', cflHtml, cflWire);

  /* ---------- #bhc business health card ---------- */
  function mname(ym) { var m = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']; return m[+ym.slice(5, 7) - 1] + ' ' + ym.slice(0, 4); }
  function change(p) { return p == null ? '<span class="soft">no sales to compare</span>' : '<span class="pill ' + (p >= 0 ? 'ok' : p <= -15 ? 'bad' : 'warn') + '">' + (p >= 0 ? '+' : '') + Math.round(p) + '%</span>'; }
  function bhcHtml() {
    var C = A.data(), H = X.health({ docs: C.doc, items: C.item || [], biz: A.bizName(), today: NS.today(), monthly: window.NSHome && NSHome.monthly,
      profit: window.NSAcct && NSAcct.profit, movement: window.NSStock && NSStock.movement }), S = H.sales;
    if (!(window.NSHome && NSHome.monthly)) return head(A.T('bhc'), 'This card needs the My day part of NSBiz, which is not on this page.');
    var gp = H.gp;
    return head(A.T('bhc'), 'One page on how the business is doing, worked out from what is entered in NSBiz. It only reads your books; nothing is changed or sent.', '<button type="button" class="btn sm" data-bhprint>Print</button>') +
      '<div class="bhc">' +
      '<div class="card"><h3>Sales (without GST)</h3><div class="tiles">' + tile(mname(S.ym) + ' so far', money(S.now)) + tile(mname(S.lm) + ', same ' + plural(S.day, 'day'), money(S.lastTo)) + tile(mname(S.ly) + ', same ' + plural(S.day, 'day'), money(S.yearTo)) + '</div>' +
        '<p>Against the same days of last month: ' + change(S.vsLast) + ' · against the same days a year ago: ' + change(S.vsYear) + '</p>' +
        '<p class="soft">Whole months: ' + esc(mname(S.lm)) + ' ' + money(S.lastFull) + ', ' + esc(mname(S.ly)) + ' ' + money(S.yearFull) + '. Sales less returns, from your books.</p></div>' +
      '<div class="card"><h3>Gross profit this month</h3>' + (gp ? (gp.value > 0 ? '<div class="tiles">' + tile('Sales value', money(gp.value)) + tile('Cost of goods sold', money(gp.cost)) + tile('Gross profit', money(gp.profit) + ' <small>(' + gp.pct + '%)</small>') + '</div>' +
        (gp.lastPct != null ? '<p class="soft">Last month gross profit was ' + gp.lastPct + '% of sales.</p>' : '') + (gp.unknown ? '<p class="soft">' + plural(gp.unknown, 'bill line') + ' had no purchase cost, so they count as cost 0.</p>' : '') : '<p class="soft">No sales this month yet.</p>') + '<p class="soft">Cost is the purchase rate of each item (as in the Bill-wise Gross Profit report).</p>' : '<p class="soft">Not available on this page.</p>') + '</div>' +
      '<div class="card"><h3>Money customers owe</h3><div class="tiles">' + tile('Total owed', money(H.recv.owed)) + tile('Bills over 60 days old', money(H.recv.old) + ' <small>(' + H.recv.oldPct + '%)</small>', H.recv.old ? 'warn' : '') + '</div>' +
        (H.recv.oldTop.length ? '<p>Most owed on old bills: ' + H.recv.oldTop.map(function (x) { return esc(x.party) + ' ' + money(x.amt); }).join(', ') + '</p>' : '') + '<p class="no-print"><a class="btn sm" href="#rmd">Payment reminders</a> <a class="btn sm" href="#dues">Outstandings</a></p></div>' +
      '<div class="card"><h3>Slow-moving items</h3>' + (H.slow.length ? '<p>Items in stock with no movement for 90 days (stock worth about ' + money(H.slowVal) + '):</p><ul>' + H.slow.map(function (x) { return '<li>' + esc(x.name) + ': ' + esc(String(x.close)) + ' ' + esc(x.unit) + ', ' + money(x.value) + (x.idle != null ? ' <span class="soft">(' + plural(x.idle, 'day') + ' idle)</span>' : '') + '</li>'; }).join('') + '</ul>' : '<p class="soft">No item has been idle for 90 days, or stock is not kept in NSBiz.</p>') + '</div>' +
      '<div class="card"><h3>Tips</h3><ul class="bhc-tips">' + H.tips.map(function (x) { return '<li>' + esc(x.t) + '</li>'; }).join('') + '</ul></div>' +
      '<p class="soft">As on ' + esc(d(H.today)) + '. Designed &amp; Developed by: Nivesh Sahayak</p></div>';
  }
  function bhcWire(pane) { var p = $('[data-bhprint]', pane); if (p) p.addEventListener('click', function () { window.print(); }); }
  A.addSection('bhc', bhcHtml, bhcWire);

  /* ---------- side menu (the App's own section list) and the dashboard card ---------- */
  function menu() {
    var nav = $('.hub-nav'), app = $('#app'); if (!nav || !app || app.getAttribute('data-secs')) return;
    [['rmd', 'dues'], ['cfl', 'rmd'], ['bhc', 'cfl']].forEach(function (x) {
      if ($('[data-sec="' + x[0] + '"]', nav)) return;
      var a = NS.el('a', { href: '#' + x[0], 'data-sec': x[0] }, '<span>' + esc(A.T(x[0])) + '</span>'), after = $('[data-sec="' + x[1] + '"]', nav) || $('[data-sec="money"]', nav);
      if (after && after.nextSibling) nav.insertBefore(a, after.nextSibling); else nav.appendChild(a);
    });
  }
  A.addHome(function () {
    if (!loaded) { load().then(function () { if (A.cur() === 'home') A.show(false); }); return ''; }
    var L = list(); if (!L.length) return '';
    var late = L.filter(function (r) { return r.late > 0; }).length;
    return '<div class="card"><h3>' + esc(A.T('rmd')) + '</h3><p>' + esc(plural(L.length, 'bill') + ' to remind today' + (late ? ' (' + late + ' late)' : '') + ': ' + money(L.reduce(function (a, r) { return a + r.left; }, 0)).replace(/<[^>]+>/g, '')) + '</p><p><a class="btn" href="#rmd">Open payment reminders</a></p></div>';
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', menu); else menu();
  document.addEventListener('ns-data', function () { if (loaded) NSStore.meta('payremind').then(function (v) { if (v && typeof v === 'object') ST = v; }, function () {}); });   /* another tab or device changed it */
})();
