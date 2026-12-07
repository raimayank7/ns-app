/* NSBiz4: payment reminders day list, cash-flow forecast, bill numbers in bank narrations and the business health card
   (owner 7 Dec 2026, "work on everything"). Pure functions, no screen; node scripts/test_biz4.js. The screens are biz4.js.
     reminders(ctx)  bills to remind about today: past their due date or due in the next 3 days, less the ones put off ("remind again in N days")
     waText(r, o)    the WhatsApp words for one reminder (the user's own WhatsApp opens with them typed in; the user presses Send)
     forecast(ctx)   the next 30 / 60 days of money due in and out: open bills by due date, uncleared cheques, repeating bills; running balance
     billNoIn(text, bills)  an open sales bill whose number is written in a bank line's details (letters and digits only, so INV/26-27/001 = INV2627001)
     health(ctx)     sales this month against last month and the same month last year, gross profit, money owed (over 60 days), slow items, tips
   A bill with no due date is due after the party's credit days, else 30 days after the bill (the same rule as My day and the Dues screen). */
(function (G) {
  'use strict';
  var B = (typeof require === 'function' && typeof module !== 'undefined') ? require('./books.js') : G.NSBooks;
  var num = B.num, r2 = B.r2, key = B.key;
  function addDays(iso, n) { var d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + (+n || 0)); return d.toISOString().slice(0, 10); }
  function gap(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5); }
  function monthOf(iso) { return String(iso || '').slice(0, 7); }
  function addMonth(ym, n) { var y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + '-' + String(m + 1).padStart(2, '0'); }
  function monthEnd(ym) { return new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).toISOString().slice(0, 10); }
  /* the same day of another month, never past that month's last day */
  function sameDay(iso, ym) { var e = monthEnd(ym); return ym + '-' + String(Math.min(+iso.slice(8, 10), +e.slice(8, 10))).padStart(2, '0'); }
  function dueOf(b, cdays) { var c = cdays && num(cdays[key(b.party)]); return b.due || (c > 0 ? addDays(b.date, c) : addDays(b.date, 30)); }

  /* ---------- 1. payment reminders ----------
     ctx: { docs, biz, today, cdays: { partyKey: days }, state: { snooze: { billId: 'yyyy-mm-dd' } }, ahead: 3 }
     -> [{ id, no, date, due, late (days past due; minus = days left), left, party, pkey, total }] most late first */
  function reminders(ctx) {
    var today = ctx.today, ahead = ctx.ahead == null ? 3 : num(ctx.ahead), sn = (ctx.state && ctx.state.snooze) || {};
    return B.bills(ctx.docs, ctx.biz).bills.filter(function (b) { return b.side === 'recv' && b.left > 0.004; }).map(function (b) {
      var due = dueOf(b, ctx.cdays);
      return { id: b.id, no: b.no || '', date: b.date, due: due, late: gap(due, today), left: b.left, total: b.total, party: b.party, pkey: key(b.party), type: b.type };
    }).filter(function (r) { return r.late >= -ahead && !(sn[r.id] && sn[r.id] > today); })
      .sort(function (a, b) { return b.late - a.late || b.left - a.left; });
  }
  /* o: { biz, upi, money (formatter), date (formatter), others: total of the party's other open bills } */
  function waText(r, o) {
    o = o || {}; var m = o.money || function (v) { return 'Rs ' + r2(v).toFixed(2); }, d = o.date || function (x) { return x; };
    var when = r.late > 0 ? 'was due on ' + d(r.due) + ' (' + r.late + (r.late === 1 ? ' day' : ' days') + ' ago)' : r.late === 0 ? 'is due today' : 'is due on ' + d(r.due);
    var s = 'Dear ' + r.party + ',\n' + 'This is a gentle reminder that bill ' + (r.no || '') + ' dated ' + d(r.date) + ' for ' + m(r.left) + (r.left < r.total - 0.004 ? ' (balance left)' : '') + ' ' + when + '.';
    if (o.others > 0.004) s += '\nOther bills still open: ' + m(o.others) + '.';
    if (o.upi) s += '\nYou can pay by UPI to ' + o.upi + (r.no ? ' with the note "' + r.no + '"' : '') + '.';
    s += '\nPlease ignore this if you have already paid. Thank you.\n' + (o.biz || '');
    return s.trim();
  }
  /* history kept per business: newest first, at most 500 */
  function logAdd(state, entry) { var L = (state.log || []).slice(); L.unshift(entry); state.log = L.slice(0, 500); return state; }
  function history(state, pkey) { return (state.log || []).filter(function (x) { return !pkey || x.p === pkey; }); }

  /* ---------- 2. cash-flow forecast ----------
     ctx: { docs, biz, today, days (30 | 60), cdays, recurring: [{ tpl, date }] (NS.recurringDue up to the last day; only days after today count) }
     -> { start, cash, bank, days: [{ date, inn, out, bal, items: [{ dir, amt, what, party, no, id, late }] }], low: [dates below zero], totIn, totOut, end, overdueIn, overdueOut } */
  function isBankAcct(a) { return a === 'bank' || String(a || '').indexOf('bank:') === 0; }
  function forecast(ctx) {
    var today = ctx.today, last = addDays(today, ctx.days || 30), A = B.accounts(ctx.docs, ctx.biz, today), cash = 0, bank = 0, ev = [];
    Object.keys(A).forEach(function (a) { if (a === 'cash') cash += num(A[a]); else if (isBankAcct(a)) bank += num(A[a]); });
    cash = r2(cash); bank = r2(bank);
    var od = { inn: 0, out: 0 };
    B.bills(ctx.docs, ctx.biz).bills.forEach(function (b) {
      if (b.left <= 0.004) return;
      var due = dueOf(b, ctx.cdays), late = due < today, at = late ? today : due;
      if (at > last) return;
      if (late) od[b.side === 'recv' ? 'inn' : 'out'] += b.left;
      ev.push({ date: at, dir: b.side === 'recv' ? 'in' : 'out', amt: b.left, what: b.side === 'recv' ? 'bill' : 'pbill', party: b.party, no: b.no || '', id: b.id, late: late ? gap(due, today) : 0, due: due });
    });
    /* cheques written in the books but not cleared yet: the money moves on the cheque date (or today when that has passed) */
    (ctx.docs || []).forEach(function (d) {
      if (!d || d.mode !== 'cheque' || !d.chq || B.key(d.seller && d.seller.name) !== key(ctx.biz)) return;
      var st = d.chq.st; if (!(st === 'hand' || st === 'dep' || st === 'iss')) return;
      var out = d.type === 'voucher' || d.kind === 'ref', amt = out ? (d.lines || []).reduce(function (a, l) { return a + num(l.amt); }, 0) || num(d.total) || num(d.amount) : num(d.amount) || num(d.total);
      if (!(amt > 0)) return;
      var at = d.chq.date && d.chq.date > today ? d.chq.date : today; if (at > last) return;
      ev.push({ date: at, dir: out ? 'out' : 'in', amt: r2(amt), what: 'chq', party: B.partyName(d), no: d.chq.no || d.no || '', id: d.id, late: 0 });
    });
    /* repeating bills that will be made: the money falls due after the template's own gap between bill date and due date (else credit days / 30) */
    (ctx.recurring || []).forEach(function (x) {
      var t = x.tpl; if (!t || x.date <= today) return;
      var R = B.role(t), dir = R === 'sale' ? 'in' : R === 'buy' || R === 'exp' ? 'out' : ''; if (!dir) return;
      var amt = R === 'exp' ? num(t.amount) : B.itemTotals(t).total; if (!(amt > 0)) return;
      var gp = t.due ? gap(t.date, t.due) : null, pk = key(B.partyName(t)), cd = ctx.cdays && num(ctx.cdays[pk]);
      var at = t.mode && R === 'exp' && t.mode !== 'credit' ? x.date : addDays(x.date, gp != null ? gp : cd > 0 ? cd : (R === 'exp' ? 0 : 30));
      if (at > last) return;
      ev.push({ date: at, dir: dir, amt: r2(amt), what: 'rec', party: B.partyName(t), no: '', id: t.id, late: 0 });
    });
    ev.sort(function (a, b) { return a.date.localeCompare(b.date) || (a.dir === 'in' ? -1 : 1); });
    var byDay = {}, days = [], bal = r2(cash + bank), low = [], ti = 0, to = 0;
    ev.forEach(function (e) { (byDay[e.date] = byDay[e.date] || []).push(e); });
    Object.keys(byDay).sort().forEach(function (dt) {
      var L = byDay[dt], inn = 0, out = 0;
      L.forEach(function (e) { if (e.dir === 'in') inn += e.amt; else out += e.amt; });
      inn = r2(inn); out = r2(out); bal = r2(bal + inn - out); ti += inn; to += out;
      days.push({ date: dt, inn: inn, out: out, bal: bal, items: L });
      if (bal < 0) low.push(dt);
    });
    return { start: r2(cash + bank), cash: cash, bank: bank, last: last, days: days, low: low, totIn: r2(ti), totOut: r2(to), end: bal, overdueIn: r2(od.inn), overdueOut: r2(od.out), firstLow: low[0] || '' };
  }

  /* ---------- 3. a bill number in a bank line ---------- */
  function flat(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  /* the open sales bill (side recv) whose number is in the text. A number must have at least 5 letters and digits once cleaned and,
     when it is digits only, 6 (a plain "1234" is everywhere in bank details). The longest number found wins; two bills with the same
     number (two businesses' numbering) give nothing. */
  function billNoIn(text, bills) {
    var t = flat(text); if (!t) return null;
    var hit = null, tie = false;
    (bills || []).forEach(function (b) {
      if (b.side !== 'recv' || !(b.left > 0.004)) return;
      var n = flat(b.no); if (n.length < 5 || (/^\d+$/.test(n) && n.length < 6)) return;
      var at = t.indexOf(n); if (at < 0) return;
      /* the number must not be the start of a longer number (INV2627001 inside INV26270015) */
      if (/\d$/.test(n) && /\d/.test(t.charAt(at + n.length))) return;
      if (!hit || n.length > flat(hit.no).length) { hit = b; tie = false; } else if (n.length === flat(hit.no).length && hit.id !== b.id) tie = true;
    });
    return tie ? null : hit;
  }
  /* the note that goes into the UPI QR: the bill number first, so it is what the bank shows */
  function upiNote(no, name) { return String((no ? no + ' ' : '') + (name || '')).trim().slice(0, 40); }

  /* ---------- 4. business health card ----------
     ctx: { docs, items, biz, today, monthly (homecore.js), profit (acctcore.js, optional), movement (stockcore.js, optional) } */
  function pct(a, b) { return b > 0 ? r2((a - b) / b * 100) : null; }
  function health(ctx) {
    var today = ctx.today, ym = monthOf(today), lm = addMonth(ym, -1), ly = addMonth(ym, -12), M = ctx.monthly(ctx.docs, ctx.biz, today);
    function s(m) { return M[m] ? M[m].s : 0; }
    var lmTo = ctx.monthly(ctx.docs, ctx.biz, sameDay(today, lm)), lyTo = ctx.monthly(ctx.docs, ctx.biz, sameDay(today, ly));
    var sales = { now: s(ym), lastFull: s(lm), lastTo: lmTo[lm] ? lmTo[lm].s : 0, yearFull: s(ly), yearTo: lyTo[ly] ? lyTo[ly].s : 0, day: +today.slice(8, 10), ym: ym, lm: lm, ly: ly };
    sales.vsLast = pct(sales.now, sales.lastTo); sales.vsYear = pct(sales.now, sales.yearTo);
    var gp = null;
    if (ctx.profit) { var P = ctx.profit(ctx.docs, ctx.items || [], ctx.biz, ym + '-01', today).tot; gp = { value: P.value, cost: P.cost, profit: P.profit, pct: P.pct, unknown: P.unknown };
      var PL = ctx.profit(ctx.docs, ctx.items || [], ctx.biz, lm + '-01', monthEnd(lm)).tot; gp.lastPct = PL.value > 0 ? PL.pct : null; }
    var open = B.bills(ctx.docs, ctx.biz).bills.filter(function (b) { return b.side === 'recv' && b.left > 0.004; }), owed = 0, old = 0, oldN = 0, top = {};
    open.forEach(function (b) { owed += b.left; if (gap(b.date, today) > 60) { old += b.left; oldN++; var k = key(b.party); top[k] = top[k] || { party: b.party, amt: 0 }; top[k].amt += b.left; } });
    var oldTop = Object.keys(top).map(function (k) { top[k].amt = r2(top[k].amt); return top[k]; }).sort(function (a, b) { return b.amt - a.amt; }).slice(0, 5);
    var recv = { owed: r2(owed), old: r2(old), oldN: oldN, oldPct: owed > 0 ? Math.round(old / owed * 100) : 0, oldTop: oldTop };
    var slow = [];
    if (ctx.movement) {
      try { slow = ctx.movement(ctx.docs, ctx.items || [], ctx.biz, addDays(today, -90), today, 90).filter(function (a) { return a.cls === 'none' && a.close > 0; })
        .sort(function (a, b) { return b.value - a.value; }).slice(0, 8).map(function (a) { return { name: a.name, close: a.close, unit: a.unit || '', value: r2(a.value), idle: a.idle }; }); } catch (e) { slow = []; }
    }
    var slowVal = r2(slow.reduce(function (a, x) { return a + x.value; }, 0));
    /* plain-words tips, the most useful first */
    var tips = [];
    if (recv.old > 0) tips.push({ k: 'old', t: 'Bills over 60 days old: ' + oldN + ' (' + recv.oldPct + '% of what customers owe). Call the biggest ones first; Payment Reminders opens WhatsApp with the message ready.' });
    if (sales.vsLast != null && sales.vsLast <= -15) tips.push({ k: 'down', t: 'Sales so far this month are ' + Math.abs(Math.round(sales.vsLast)) + '% below the same days of last month. Look at which customers have not bought this month.' });
    if (sales.vsLast != null && sales.vsLast >= 15) tips.push({ k: 'up', t: 'Sales so far this month are ' + Math.round(sales.vsLast) + '% above the same days of last month. Check that stock and cash will keep up.' });
    if (gp && gp.value > 0 && gp.lastPct != null && gp.pct < gp.lastPct - 3) tips.push({ k: 'margin', t: 'Gross profit is ' + gp.pct + '% of sales this month against ' + gp.lastPct + '% last month. Check purchase rates and discounts given.' });
    if (gp && gp.unknown) tips.push({ k: 'cost', t: gp.unknown + ' bill lines have no purchase cost, so the profit may be shown too high. Add a purchase rate on those items.' });
    if (slow.length) tips.push({ k: 'slow', t: slow.length + ' items have not moved for 90 days and hold stock worth about ' + slowVal.toFixed(2) + '. A small discount or a return to the supplier frees that money.' });
    if (!tips.length) tips.push({ k: 'ok', t: 'Nothing needs attention right now. Keep entering every bill and payment so these figures stay right.' });
    return { sales: sales, gp: gp, recv: recv, slow: slow, slowVal: slowVal, tips: tips, today: today };
  }

  var API = { reminders: reminders, waText: waText, logAdd: logAdd, history: history, forecast: forecast, billNoIn: billNoIn, flat: flat, upiNote: upiNote, health: health, dueOf: dueOf, addDays: addDays, gap: gap, sameDay: sameDay };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else G.NSBiz4 = API;
})(typeof window !== 'undefined' ? window : globalThis);
