/* NSMktG (byof2-marketplace, 28 Nov 2026): marketplace reports -> GSTR-1 figures, TCS check, Table 14(a) and a payout match, for the
   standalone marketplace.niveshsahayak.in (no NSBiz needed). Pure functions, no screen (mktfile.js is the screen;
   node scripts/test_mktgst.js tests this file).

   In: sales / tax reports read by NSMkt (mktcore.js: Amazon Merchant Tax Report, Flipkart Sales Report, Meesho tcs_sales /
   tcs_sales_return, any sales register found by its headings) and payout (settlement) reports: Amazon Payments "Transaction" date
   range report (real file layout), Flipkart Settled Transactions and Meesho payment report (layouts from third-party parsers only,
   see nsbiz-addon/docs/marketplace-reports.md), or any other payout file through NSMarket (mpcore.js: found by headings).
   Out:
     sellers(sheets)            the seller GSTINs the sales files name
     readSales(rows, k, opt)    { lines, why } (why = rows left out, with the reason)
     problems(lines, own)       per-row things to correct or check before a portal file is made
     dupes(lines)               the same line in two files (a report dropped twice)
     gstr1(lines, opt)          { b2b, b2cl, b2cs, cdnr, hsnB2b, hsnB2c, totals } for the months picked
     t14(lines, eco)            GSTR-1 Table 14(a) by marketplace GSTIN and month
     tcs(lines)                 TCS in the report against 0.5 % of net taxable value, by marketplace and month
     payKind(rows)              { src, name, head } when the rows look like a payout report
     payRead(rows, k)           { lines, transfers, account } one line per order row
     payMatch(saleLines, payLines) per order: the sales report figures beside the payout figures; lists of what did not match
     register(lines, opt)       rows of a sales register in the headings the GSTR-1 tool (gstr1.niveshsahayak.in) reads
     sample()                   made-up sample files
   Rules (dates as checked): TCS under s.52 CGST Act = 0.5 % of the net value of taxable supplies (0.25 % CGST + 0.25 % SGST, or
   0.5 % IGST) from 10 July 2024 (Notification 15/2024-Central Tax). TDS by the operator = 0.1 % of the gross amount of sales from
   1 Oct 2024 (section 393 of the Income-tax Act 2025, old 194-O of the 1961 Act); GST charged separately is left out of the base
   (CBDT Circular 17/2020). B2C Large = inter-state invoice to an unregistered buyer above Rs 1 lakh from the August 2024 period
   (Notification 12/2024-Central Tax), Rs 2.5 lakh before. Figures are for checking, not advice. */
(function (G) {
  'use strict';
  var MK = G.NSMkt || (typeof require === 'function' ? require('./mktcore.js') : null);
  var MP = G.NSMarket || null;
  function s(v) { return String(v == null ? '' : v).trim(); }
  function key(v) { return s(v).toLowerCase().replace(/[^a-z0-9%]+/g, ' ').trim(); }
  function r2(n) { return Math.round((+n + (n < 0 ? -1e-9 : 1e-9)) * 100) / 100; }
  var num = MK.num;
  var CH = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  function check(g14) { var t = 0; for (var i = 0; i < 14; i++) { var v = CH.indexOf(g14[i]) * (i % 2 ? 2 : 1); t += Math.floor(v / 36) + v % 36; } return CH[(36 - t % 36) % 36]; }
  function gstinOk(g) { g = s(g).toUpperCase(); return /^[0-9]{2}[0-9A-Z]{13}$/.test(g) && check(g) === g[14]; }
  function withCheck(g14) { return g14 + check(g14); }
  function ratesFor(date) {
    var S = [['2026-02-01', [0, 0.1, 0.25, 1.5, 3, 5, 12, 18, 40]], ['2025-09-22', [0, 0.1, 0.25, 1.5, 3, 5, 12, 18, 28, 40]], ['', [0, 0.1, 0.25, 3, 5, 12, 18, 28]]];
    return S.filter(function (r) { return String(date || '') >= r[0]; })[0][1];
  }
  function b2clLimit(date) { return String(date) >= '2024-08-01' ? 100000 : 250000; }
  var TCS_RATE = 0.5, TDS_RATE = 0.1;
  var SRC = { amazon: 'Amazon', flipkart: 'Flipkart', meesho: 'Meesho', other: 'Other marketplace' };
  function srcName(x) { return SRC[x] || x || ''; }
  function stateName(c) { var st = (G.NS && G.NS.STATES) || []; for (var i = 0; i < st.length; i++) if (st[i][0] === c) return st[i][1]; return c === '96' ? 'Other countries' : c || ''; }
  function posLabel(c) { return c ? c + '-' + stateName(c) : ''; }

  /* ---------- the seller's GSTIN, from the sales files ---------- */
  function sellers(list) {   /* list: [{ rows, k }] */
    var seen = {};
    (list || []).forEach(function (x) {
      if (!x.k || x.k.type !== 'sales') return;
      var h = (x.rows[x.k.head] || []).map(key), i = h.indexOf('seller gstin');
      if (i < 0 && x.k.src === 'meesho') i = h.indexOf('gstin');
      if (i < 0) return;
      x.rows.slice(x.k.head + 1).forEach(function (r) { var g = s(r && r[i]).toUpperCase(); if (gstinOk(g)) seen[g] = (seen[g] || 0) + 1; });
    });
    return Object.keys(seen).sort(function (a, b) { return seen[b] - seen[a]; });
  }

  /* ---------- sales report rows -> lines (NSMkt.sales), with every left-out row named ---------- */
  function readSales(rows, k, opt) {
    opt = opt || {};
    var why = [], R = MK.sales(rows, k, { gstin: opt.gstin, state: opt.state, isReturn: opt.isReturn, why: why });
    R.lines.forEach(function (L) {
      L.file = opt.file || ''; L.sheet = opt.sheet || '';
      /* NSMkt checks only the pattern of a buyer GSTIN; a wrong check letter makes it a B2C sale here, and the row is listed */
      if (L.gstin && !gstinOk(L.gstin)) { why.push({ row: L._r, why: 'badgstin', v: L.gstin, kept: 1 }); L.badGstin = L.gstin; L.gstin = ''; }
    });
    why.forEach(function (w) { w.file = opt.file || ''; w.sheet = opt.sheet || ''; w.src = k.src; });
    return { lines: R.lines, why: why, skipped: R.skipped };
  }

  /* ---------- what to correct or check, row by row ---------- */
  function problems(lines, own) {
    var P = [];
    function add(L, sev, k, v) { P.push({ sev: sev, k: k, v: v || '', file: L.file, sheet: L.sheet, row: L._r, inv: L.inv, src: L.src }); }
    if (!own) P.push({ sev: 'err', k: 'noown', file: '', row: '', inv: '' });
    lines.forEach(function (L) {
      if (!L.pos) add(L, 'err', 'nopos');
      var rs = ratesFor(L.date);
      if (rs.indexOf(L.rate) < 0) add(L, 'warn', 'rate', L.rate);
      var tax = r2(L.igst + L.cgst + L.sgst), want = r2(L.taxable * L.rate / 100);
      if (Math.abs(tax - want) > 1) add(L, 'warn', 'taxmis', { tax: tax, want: want });
      if (own && L.pos && tax > 0) {
        var inter = L.pos !== own;
        if (inter && (L.cgst || L.sgst)) add(L, 'warn', 'splitc');
        if (!inter && L.igst) add(L, 'warn', 'spliti');
      }
      if (!L.hsn) add(L, 'warn', 'nohsn');
      if (L.ret && !(L.orig && L.orig.no)) add(L, 'info', 'noorig');
    });
    return P;
  }
  function lineKey(L) { return [L.src, L.ret ? 'R' : 'S', L.inv, L.order, L.hsn, L.taxable, L.rate, L.date].join('|'); }
  /* the same line in a second file: a report dropped twice. Returns { keep, dup } (dup lines are left out of every table) */
  function dupes(lines) {
    var seen = {}, keep = [], dup = [];
    lines.forEach(function (L) { var k = lineKey(L); if (seen[k] && seen[k] !== L.file + '|' + L.sheet) dup.push(L); else { seen[k] = L.file + '|' + L.sheet; keep.push(L); } });
    return { keep: keep, dup: dup };
  }

  /* ---------- GSTR-1 tables ---------- */
  function inMonths(L, months) { return !months || !months.length || months.indexOf(L.date.slice(0, 7)) >= 0; }
  function gstr1(lines, opt) {
    opt = opt || {};
    var own = opt.own || '', eco = opt.eco || {};
    function ecoOf(L) { return L.eco || eco[L.src] || ''; }
    var L1 = lines.filter(function (L) { return inMonths(L, opt.months); });
    var inv = {}, invOrder = [];
    L1.forEach(function (L) {
      if (L.ret) return;
      var k = L.src + '|' + L.inv;
      if (!inv[k]) { inv[k] = { src: L.src, no: L.inv, date: L.date, gstin: L.gstin, buyer: L.buyer || '', pos: L.pos, val: 0, inter: own ? L.pos !== own : !!L.igst, eco: ecoOf(L), lines: [] }; invOrder.push(k); }
      var I = inv[k]; I.val = r2(I.val + L.taxable + L.igst + L.cgst + L.sgst); I.lines.push(L);
      if (L.gstin && !I.gstin) I.gstin = L.gstin;
    });
    var b2b = [], b2cl = [], b2cs = {}, cdnr = [], hB = {}, hC = {};
    function byRate(ls) { var o = {}, ord = []; ls.forEach(function (L) { var x = o[L.rate]; if (!x) { x = o[L.rate] = { rate: L.rate, taxable: 0, igst: 0, cgst: 0, sgst: 0 }; ord.push(L.rate); } x.taxable = r2(x.taxable + L.taxable); x.igst = r2(x.igst + L.igst); x.cgst = r2(x.cgst + L.cgst); x.sgst = r2(x.sgst + L.sgst); }); return ord.map(function (r) { return o[r]; }); }
    function bcs(L, sg) {
      var e = ecoOf(L), k = L.pos + '|' + L.rate + '|' + e;
      var x = b2cs[k] || (b2cs[k] = { pos: L.pos, rate: L.rate, eco: e, type: e ? 'E' : 'OE', taxable: 0, igst: 0, cgst: 0, sgst: 0 });
      x.taxable = r2(x.taxable + sg * L.taxable); x.igst = r2(x.igst + sg * L.igst); x.cgst = r2(x.cgst + sg * L.cgst); x.sgst = r2(x.sgst + sg * L.sgst);
    }
    function hsn(T, L, sg) {
      var k = (L.hsn || '') + '|' + L.rate, x = T[k] || (T[k] = { hsn: L.hsn || '', rate: L.rate, uqc: 'NOS-NUMBERS', qty: 0, val: 0, taxable: 0, igst: 0, cgst: 0, sgst: 0 });
      x.qty += sg * (L.qty || 1); x.taxable = r2(x.taxable + sg * L.taxable); x.igst = r2(x.igst + sg * L.igst); x.cgst = r2(x.cgst + sg * L.cgst); x.sgst = r2(x.sgst + sg * L.sgst);
      x.val = r2(x.taxable + x.igst + x.cgst + x.sgst);
    }
    invOrder.forEach(function (k) {
      var I = inv[k];
      if (I.gstin) { byRate(I.lines).forEach(function (x) { b2b.push(Object.assign({ src: I.src, gstin: I.gstin, buyer: I.buyer, no: I.no, date: I.date, val: I.val, pos: I.pos, eco: I.eco }, x)); }); I.lines.forEach(function (L) { hsn(hB, L, 1); }); return; }
      if (I.inter && I.val > b2clLimit(I.date)) { byRate(I.lines).forEach(function (x) { b2cl.push(Object.assign({ src: I.src, no: I.no, date: I.date, val: I.val, pos: I.pos, eco: I.eco }, x)); }); }
      else I.lines.forEach(function (L) { bcs(L, 1); });
      I.lines.forEach(function (L) { hsn(hC, L, 1); });
    });
    /* returns: with the buyer's GSTIN = credit note to a registered buyer (CDNR); without = taken off B2C Small of the same state and rate */
    var notes = {}, nOrder = [];
    L1.forEach(function (L) {
      if (!L.ret) return;
      if (L.gstin) {
        var k = L.src + '|' + L.inv;
        if (!notes[k]) { notes[k] = { src: L.src, gstin: L.gstin, buyer: L.buyer || '', no: L.inv, date: L.date, orig: L.orig || {}, pos: L.pos, val: 0, lines: [] }; nOrder.push(k); }
        notes[k].val = r2(notes[k].val + L.taxable + L.igst + L.cgst + L.sgst); notes[k].lines.push(L); hsn(hB, L, -1);
      } else { bcs(L, -1); hsn(hC, L, -1); }
    });
    nOrder.forEach(function (k) { var N = notes[k]; byRate(N.lines).forEach(function (x) { cdnr.push(Object.assign({ src: N.src, gstin: N.gstin, buyer: N.buyer, no: N.no, date: N.date, orig: N.orig.no || '', origDate: N.orig.date || '', val: N.val, pos: N.pos, type: 'C' }, x)); }); });
    function sorted(o) { return Object.keys(o).sort().map(function (k) { return o[k]; }); }
    var T = { taxable: 0, igst: 0, cgst: 0, sgst: 0, invoices: invOrder.length, notes: 0 };
    L1.forEach(function (L) { var sg = L.ret ? -1 : 1; T.taxable = r2(T.taxable + sg * L.taxable); T.igst = r2(T.igst + sg * L.igst); T.cgst = r2(T.cgst + sg * L.cgst); T.sgst = r2(T.sgst + sg * L.sgst); });
    var rn = {}; L1.forEach(function (L) { if (L.ret) rn[L.src + '|' + L.inv] = 1; }); T.notes = Object.keys(rn).length;
    var cs = sorted(b2cs).filter(function (x) { return x.taxable || x.igst || x.cgst || x.sgst; });   /* a state where sales and returns cancel out */
    return { b2b: b2b, b2cl: b2cl, b2cs: cs, cdnr: cdnr, hsnB2b: sorted(hB), hsnB2c: sorted(hC), totals: T };
  }
  function months(lines) { var o = {}; lines.forEach(function (L) { o[L.date.slice(0, 7)] = 1; }); return Object.keys(o).sort(); }

  /* ---------- TCS and Table 14(a), per marketplace ---------- */
  function bySrc(lines) { var o = {}; lines.forEach(function (L) { (o[L.src] = o[L.src] || []).push(L); }); return o; }
  function tcs(lines) {
    var o = bySrc(lines), out = [];
    Object.keys(o).sort().forEach(function (src) { MK.tcsCheck(o[src]).forEach(function (x) { out.push(Object.assign({ src: src }, x)); }); });
    return out;
  }
  function t14(lines, eco) {
    eco = eco || {};
    var o = bySrc(lines), out = [];
    Object.keys(o).sort().forEach(function (src) { MK.table14(o[src]).forEach(function (x) { out.push(Object.assign({ src: src }, x, { eco: x.eco || eco[src] || '' })); }); });
    return out;
  }

  /* ---------- payout (settlement) reports ---------- */
  function hk(v) { return key(v).replace(/\brs\b/g, '').replace(/\s+/g, ' ').trim(); }
  var PAY = [
    { src: 'amazon', name: 'Amazon Payments transaction report', need: ['date time', 'settlement id', 'order id', 'total'], any: ['product sales'],
      order: ['order id'], date: ['date time'], ref: ['settlement id'], type: ['type'],
      sale: ['product sales', 'shipping credits', 'gift wrap credits', 'promotional rebates', /^total sales tax liable/], ret: [],
      fee: ['selling fees', 'fba fees', 'other transaction fees'], gstfee: [], tcs: ['tcs cgst', 'tcs sgst', 'tcs igst'], tds: [/^tds/], other: ['other'], net: ['total'] },
    { src: 'flipkart', name: 'Flipkart payments (settled transactions) report', need: ['neft id', 'bank settlement value'], any: ['order item id', 'order id'],
      order: ['order item id', 'order id'], alt: ['order id'], date: ['payment date'], ref: ['neft id'], type: ['neft type'],
      sale: ['sale amount'], ret: ['refund'], fee: ['marketplace fee'], gstfee: ['gst on mp fees'], tcs: ['tcs'], tds: ['tds'],
      other: ['total offer amount', 'my share', 'customer add ons amount', 'offer adjustments', 'protection fund'], net: ['bank settlement value'] },
    { src: 'meesho', name: 'Meesho payment report', need: ['sub order no', 'final settlement amount'], any: [],
      order: ['sub order no'], date: ['payment date'], ref: ['transaction id'], type: ['live order status'],
      sale: ['total sale amount'], ret: ['total sale return amount'],
      fee: ['meesho commission', 'fixed fee', 'warehousing fee', 'shipping charge', 'return shipping charge', 'meesho gold platform fee', 'meesho mall platform fee', 'net other support service charges'],
      gstfee: ['gst on net other support service charges'], tcs: ['tcs'], tds: ['tds'], other: ['compensation', 'claims', 'recovery', 'waivers'], net: ['final settlement amount'] }
  ];
  function payKind(rows) {
    for (var i = 0; i < Math.min(60, (rows || []).length); i++) {
      var h = (rows[i] || []).map(hk);
      for (var j = 0; j < PAY.length; j++) {
        var p = PAY[j];
        if (p.need.every(function (n) { return h.indexOf(n) >= 0; }) && (!p.any.length || p.any.some(function (n) { return h.indexOf(n) >= 0; }))) return { src: p.src, name: p.name, head: i, P: p };
      }
    }
    if (MP) { var d = MP.detect(rows); if (d.header >= 0 && (d.map.net != null || d.map.sale != null || d.map.amt != null)) return { src: 'other', name: 'Payout file (columns found by their headings)', head: d.header, map: d.map }; }
    return null;
  }
  function colsOf(h, names) {
    var out = [];
    (names || []).forEach(function (n) { h.forEach(function (x, i) { if (out.indexOf(i) >= 0) return; if (n instanceof RegExp ? n.test(x) : x === n) out.push(i); }); });
    return out;
  }
  function normOrder(v) { return s(v).toUpperCase().replace(/^OI:/, '').replace(/["'\s]/g, ''); }
  function payRead(rows, k) {
    var out = { lines: [], transfers: [], account: { fee: 0, other: 0, n: 0 }, src: k.src };
    if (k.map) {   /* any other payout file: NSMarket's reader */
      var p = MP.parse(rows, k.map, { header: k.head });
      p.lines.forEach(function (L) { out.lines.push({ src: 'other', order: normOrder(L.order), alt: '', date: L.date || '', ref: L.ref, sale: L.sale, ret: L.ret, fee: r2(L.comm + L.ship + L.fee), gstfee: L.gstfee, tcs: L.tcs, tds: L.tds, other: L.other, net: L.net, _r: 0 }); });
      return out;
    }
    var P = k.P, h = (rows[k.head] || []).map(hk), C = {};
    ['order', 'alt', 'date', 'ref', 'type', 'sale', 'ret', 'fee', 'gstfee', 'tcs', 'tds', 'other', 'net'].forEach(function (f) { C[f] = colsOf(h, P[f]); });
    function sum(r, f) { return r2(C[f].reduce(function (a, i) { return a + num(r[i]); }, 0)); }
    function one(r, f) { var i = C[f][0]; return i == null ? '' : r[i]; }
    /* sign of deductions in this file: most marketplaces show fees, TCS and TDS as minus figures */
    var negs = 0, poss = 0;
    rows.slice(k.head + 1, k.head + 400).forEach(function (r) { ['fee', 'tcs', 'tds'].forEach(function (f) { var v = r ? sum(r, f) : 0; if (v < 0) negs++; else if (v > 0) poss++; }); });
    var ded = negs >= poss ? -1 : 1;
    rows.slice(k.head + 1).forEach(function (r, ri) {
      if (!r || !r.some(function (c) { return s(c); })) return;
      var ty = key(one(r, 'type')), o = normOrder(one(r, 'order'));
      var net = C.net.length ? sum(r, 'net') : null;
      if (!o) {
        if (/transfer/.test(ty)) out.transfers.push({ ref: s(one(r, 'ref')), date: MK.isoDate(one(r, 'date')), amount: r2(Math.abs(net || 0)) });
        else if (net) { out.account.n++; out.account.fee = r2(out.account.fee + ded * (sum(r, 'fee') + sum(r, 'gstfee'))); out.account.other = r2(out.account.other + (net - (sum(r, 'fee') + sum(r, 'gstfee')))); }
        return;
      }
      var sale = sum(r, 'sale'), L = { src: k.src, order: o, alt: C.alt.length ? normOrder(one(r, 'alt')) : '', date: MK.isoDate(one(r, 'date')), ref: s(one(r, 'ref')), type: s(one(r, 'type')), sale: 0, ret: 0, _r: k.head + 2 + ri };
      if (sale < 0 || /refund|return/.test(ty)) L.ret = r2(Math.abs(sale)); else L.sale = sale;
      L.ret = r2(L.ret + Math.abs(sum(r, 'ret')));
      L.fee = r2(ded * sum(r, 'fee')); L.gstfee = r2(ded * sum(r, 'gstfee')); L.tcs = r2(ded * sum(r, 'tcs')); L.tds = r2(ded * sum(r, 'tds'));
      L.other = sum(r, 'other'); L.net = net;
      out.lines.push(L);
    });
    return out;
  }

  /* ---------- the sales reports beside the payouts, order by order ---------- */
  function payMatch(sales, pays) {
    var S = {}, alias = {};
    sales.forEach(function (L) {
      var o = normOrder(L.order); if (!o) return;
      var x = S[o] || (S[o] = { order: o, src: L.src, date: L.date, inv: [], taxable: 0, tax: 0, value: 0, ret: 0, tcsRep: 0 });
      var sg = L.ret ? -1 : 1, tx = r2(L.igst + L.cgst + L.sgst);
      x.taxable = r2(x.taxable + sg * L.taxable); x.tax = r2(x.tax + sg * tx); x.value = r2(x.value + sg * (L.taxable + tx));
      if (L.ret) x.ret = r2(x.ret + L.taxable + tx); else if (x.inv.indexOf(L.inv) < 0) x.inv.push(L.inv);
      x.tcsRep = r2(x.tcsRep + sg * (L.tcs || 0));
      if (L.date < x.date) x.date = L.date;
    });
    var Pm = {}, order = [];
    pays.forEach(function (L) {
      var o = L.order, x = Pm[o];
      if (!x) { x = Pm[o] = { order: o, alt: L.alt, src: L.src, date: L.date, refs: [], sale: 0, ret: 0, fee: 0, gstfee: 0, tcs: 0, tds: 0, other: 0, net: 0, hasNet: false, n: 0 }; order.push(o); }
      ['sale', 'ret', 'fee', 'gstfee', 'tcs', 'tds', 'other'].forEach(function (f) { x[f] = r2(x[f] + (L[f] || 0)); });
      if (L.net != null) { x.net = r2(x.net + L.net); x.hasNet = true; }
      if (L.ref && x.refs.indexOf(L.ref) < 0) x.refs.push(L.ref);
      if (L.date && (!x.date || L.date > x.date)) x.date = L.date;
      x.n++;
    });
    var used = {}, rows = order.map(function (o) {
      var x = Pm[o], m = S[o] ? o : (x.alt && S[x.alt] ? x.alt : '');
      if (!m && x.alt) { Object.keys(S).some(function (k) { if (k.indexOf(x.alt) === 0) { m = k; return true; } return false; }); }
      var sl = m ? S[m] : null; if (m) used[m] = 1;
      x.computed = r2(x.sale - x.ret - x.fee - x.gstfee - x.tcs - x.tds + x.other);
      x.unexpl = x.hasNet ? r2(x.net - x.computed) : 0;
      var paidSale = r2(x.sale - x.ret);
      return { p: x, s: sl, saleDiff: sl ? r2(paidSale - sl.value) : null, flag: !sl ? 'nosale' : (Math.abs(paidSale - sl.value) > Math.max(1, Math.abs(sl.value) * 0.01) ? 'diff' : '') };
    });
    var unpaid = Object.keys(S).filter(function (o) { return !used[o] && S[o].value > 0.005; }).map(function (o) { return S[o]; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    var T = { orders: rows.length, matched: 0, sale: 0, ret: 0, fee: 0, gstfee: 0, tcs: 0, tds: 0, other: 0, net: 0, unexpl: 0, taxable: 0, value: 0 };
    rows.forEach(function (r) {
      var x = r.p; if (r.s) { T.matched++; T.taxable = r2(T.taxable + r.s.taxable); T.value = r2(T.value + r.s.value); }
      ['sale', 'ret', 'fee', 'gstfee', 'tcs', 'tds', 'other', 'unexpl'].forEach(function (f) { T[f] = r2(T[f] + x[f]); });
      T.net = r2(T.net + (x.hasNet ? x.net : x.computed));
    });
    T.tcsWant = r2(T.taxable * TCS_RATE / 100); T.tdsWant = r2(T.taxable * TDS_RATE / 100);
    return { rows: rows, unpaid: unpaid, totals: T };
  }

  /* ---------- a sales register in the GSTR-1 tool's own headings (gstr1.niveshsahayak.in reads it as it is) ---------- */
  var REG_H = ['Invoice No', 'Invoice Date', 'Customer Name', 'GSTIN/UIN', 'Place of Supply', 'Voucher Type', 'Against Invoice', 'Original Invoice Date', 'HSN/SAC', 'Item', 'Qty', 'Taxable Value', 'GST Rate %', 'IGST', 'CGST', 'SGST', 'Invoice Value', 'Order ID', 'Marketplace'];
  function dmy(iso) { return iso ? iso.slice(8, 10) + '-' + iso.slice(5, 7) + '-' + iso.slice(0, 4) : ''; }
  function register(lines, opt) {
    opt = opt || {};
    var val = {};
    lines.forEach(function (L) { var k = L.src + '|' + (L.ret ? 'R' : 'S') + '|' + L.inv; val[k] = r2((val[k] || 0) + L.taxable + L.igst + L.cgst + L.sgst); });
    return [REG_H].concat(lines.filter(function (L) { return inMonths(L, opt.months); }).map(function (L) {
      return [L.inv, dmy(L.date), L.buyer || (srcName(L.src) + ' customer'), L.gstin || '', stateName(L.pos), L.ret ? 'Credit Note' : 'Sales', L.ret && L.orig ? L.orig.no || '' : '', L.ret && L.orig ? dmy(L.orig.date) : '',
        L.hsn || '', (L.desc || '').slice(0, 60), L.qty || 1, L.taxable, L.rate, L.igst || '', L.cgst || '', L.sgst || '', val[L.src + '|' + (L.ret ? 'R' : 'S') + '|' + L.inv], L.order || '', srcName(L.src)];
    }));
  }

  /* ---------- made-up sample files (clearly marked sample; GSTINs with correct check letters) ---------- */
  function sample() {
    var me = withCheck('03AAACN1234A1Z'), b1 = withCheck('07AAACD9999B1Z'), b2 = withCheck('03AAACG1234A1Z'), ecoM = withCheck('03AAACM0001M1Z');
    var A = [['Seller Gstin', 'Invoice Number', 'Invoice Date', 'Transaction Type', 'Order Id', 'Quantity', 'Item Description', 'Hsn/sac', 'Ship To State', 'Invoice Amount', 'Tax Exclusive Gross', 'Total Tax Amount', 'Cgst Rate', 'Sgst Rate', 'Utgst Rate', 'Igst Rate', 'Tcs Cgst Amount', 'Tcs Sgst Amount', 'Tcs Utgst Amount', 'Tcs Igst Amount', 'Customer Bill To Gstid', 'Buyer Name', 'Credit Note No', 'Credit Note Date'],
      [me, 'AMZ-IN-2601', '2026-10-03 11:20:05', 'Shipment', '402-1111111-0000001', 1, 'Steel water bottle 1 L (sample)', '7323', 'PUNJAB', 590, 500, 90, 0.09, 0.09, 0, 0, 1.25, 1.25, 0, 0, '', '', '', ''],
      [me, 'AMZ-IN-2602', '2026-10-05 09:02:10', 'Shipment', '402-1111111-0000002', 2, 'Steel lunch box (sample)', '7323', 'HARYANA', 2360, 2000, 360, 0, 0, 0, 0.18, 0, 0, 0, 10, '', '', '', ''],
      [me, 'AMZ-IN-2603', '2026-10-09 18:45:00', 'Shipment', '402-1111111-0000003', 1, 'Cotton kitchen towels (sample)', '6302', 'DELHI', 1050, 1000, 50, 0, 0, 0, 0.05, 0, 0, 0, 5, b1, 'Delhi Steels Pvt Ltd (sample)', '', ''],
      [me, 'AMZ-IN-2604', '2026-10-12 10:10:10', 'Cancel', '402-1111111-0000004', 1, 'Steel water bottle 1 L (sample)', '7323', 'PUNJAB', 590, 500, 90, 0.09, 0.09, 0, 0, 0, 0, 0, 0, '', '', '', ''],
      [me, 'AMZ-IN-2602', '2026-10-05 09:02:10', 'Refund', '402-1111111-0000002', 1, 'Steel lunch box (sample)', '7323', 'HARYANA', -1180, -1000, -180, 0, 0, 0, 0.18, 0, 0, 0, -5, '', '', 'AMZ-CN-101', '2026-10-20'],
      [me, 'AMZ-IN-2610', '2026-11-02 08:00:00', 'Shipment', '402-1111111-0000010', 3, 'Steel water bottle 1 L (sample)', '7323', 'PUNJAB', 1770, 1500, 270, 0.09, 0.09, 0, 0, 3.75, 3.75, 0, 0, '', '', '', ''],
      [me, 'AMZ-IN-2611', '2026-11-07 14:30:00', 'Shipment', '402-1111111-0000011', 1, 'Copper jug (sample)', '', 'MAHARASHTRA', 1180, 1000, 170, 0, 0, 0, 0.18, 0, 0, 0, 5, '', '', '', ''],
      [me, 'AMZ-IN-2612', '2026-11-15 16:00:00', 'Shipment', '402-1111111-0000012', 1, 'Steel tiffin (sample)', '7323', 'PUNJAB', 1180, 1000, 180, 0.09, 0.09, 0, 0, 2.5, 2.5, 0, 0, '12AAAAA0000A1ZZ', 'Wrong GSTIN Traders (sample)', '', '']];
    var F = [['Seller GSTIN', 'Order ID', 'Order Item ID', 'Product Title/Description', 'HSN Code', 'Event Type', 'Event Sub Type', 'Order Date', 'Item Quantity', 'Taxable Value (Final Invoice Amount -Taxes)', 'IGST Rate', 'IGST Amount', 'CGST Rate', 'CGST Amount', 'SGST Rate (or UTGST as applicable)', 'SGST Amount (Or UTGST as applicable)', 'Total TCS Deducted', 'Buyer Invoice ID', 'Buyer Invoice Date', "Customer's Delivery State", 'Business Name', 'Business GST Number'],
      [me, 'OD1001', 'OI-5001', 'Steel water bottle 1 L (sample)', '7323', 'Sale', 'Sale', '2026-10-04', 1, 500, 0, 0, 9, 45, 9, 45, 2.5, 'FAKBNG2700001', '2026-10-04', 'Punjab', '', ''],
      [me, 'OD1002', 'OI-5002', 'Steel lunch box (sample)', '7323', 'Sale', 'Sale', '2026-10-08', 1, 1000, 18, 180, 0, 0, 0, 0, 5, 'FAKBNG2700002', '2026-10-08', 'Rajasthan', '', ''],
      [me, 'OD1003', 'OI-5003', 'Cotton kitchen towels (sample)', '6302', 'Sale', 'Sale', '2026-11-03', 2, 1600, 5, 80, 0, 0, 0, 0, 8, 'FAKBNG2700003', '2026-11-03', 'Uttar Pradesh', '', ''],
      [me, 'OD1002', 'OI-5002', 'Steel lunch box (sample)', '7323', 'Return', 'Return', '2026-11-10', 1, -1000, 18, -180, 0, 0, 0, 0, -5, 'FAKBNG2700002', '2026-10-08', 'Rajasthan', '', '']];
    var M = [['identifier', 'sup_name', 'gstin', 'sub_order_num', 'order_date', 'hsn_code', 'quantity', 'gst_rate', 'total_taxable_sale_value', 'tax_amount', 'total_invoice_value', 'taxable_shipping', 'end_customer_state_new', 'enrollment_no', 'manifest_date', 'transaction_type', 'eco_tcs_gstin', 'financial_year', 'month_number', 'supplier_id'],
      ['1', 'Sample Supplier', me, '300000000000000001_1', '2026-10-06', '6302', 1, 5, 400, 20, 420, 0, 'PUNJAB', '', '2026-10-06', 'Shipment', ecoM, '2026-27', 10, 'S1'],
      ['2', 'Sample Supplier', me, '300000000000000002_1', '2026-10-18', '6302', 2, 5, 800, 40, 840, 0, 'BIHAR', '', '2026-10-18', 'Shipment', ecoM, '2026-27', 10, 'S1'],
      ['3', 'Sample Supplier', me, '300000000000000003_1', '2026-11-11', '7323', 1, 18, 300, 54, 354, 0, 'PUNJAB', '', '2026-11-11', 'Shipment', ecoM, '2026-27', 11, 'S1']];
    var head = [['Includes Amazon Selling Fees, FBA fees, all other transaction fees and other amounts (sample)'], ['All amounts in INR, except as noted (sample made-up file)'], []];
    var T = [['date/time', 'settlement id', 'type', 'order id', 'Sku', 'description', 'quantity', 'marketplace', 'account type', 'fulfillment', 'order city', 'order state', 'order postal', 'product sales', 'shipping credits', 'gift wrap credits', 'promotional rebates', 'Total sales tax liable(GST before adjusting TCS)', 'TCS-CGST', 'TCS-SGST', 'TCS-IGST', 'TDS (Section 194-O)', 'selling fees', 'fba fees', 'other transaction fees', 'other', 'total'],
      ['05 Oct 2026 10:00:00 IST', 'S-7001', 'Order', '402-1111111-0000001', 'BTL1', 'Steel water bottle (sample)', 1, 'amazon.in', 'Standard', 'Seller', 'Ludhiana', 'PUNJAB', '141001', 500, 0, 0, 0, 90, -1.25, -1.25, 0, -0.5, -75, 0, -10, 0, 502],
      ['07 Oct 2026 10:00:00 IST', 'S-7001', 'Order', '402-1111111-0000002', 'LBX2', 'Steel lunch box (sample)', 2, 'amazon.in', 'Standard', 'Seller', 'Panipat', 'HARYANA', '132103', 2000, 0, 0, 0, 360, 0, 0, -10, -2, -300, 0, -20, 0, 2028],
      ['21 Oct 2026 10:00:00 IST', 'S-7002', 'Refund', '402-1111111-0000002', 'LBX2', 'Steel lunch box (sample)', 1, 'amazon.in', 'Standard', 'Seller', 'Panipat', 'HARYANA', '132103', -1000, 0, 0, 0, -180, 0, 0, 5, 1, 120, 0, 0, 0, -1054],
      ['11 Oct 2026 10:00:00 IST', 'S-7001', 'Order', '402-1111111-0000003', 'TWL1', 'Kitchen towels (sample)', 1, 'amazon.in', 'Standard', 'Seller', 'Delhi', 'DELHI', '110001', 1000, 0, 0, 0, 50, 0, 0, -5, -1, -150, 0, -10, 0, 884],
      ['12 Oct 2026 10:00:00 IST', 'S-7001', 'Order', '402-1111111-0000099', 'BTL1', 'Order not in the tax report (sample)', 1, 'amazon.in', 'Standard', 'Seller', 'Patiala', 'PUNJAB', '147001', 500, 0, 0, 0, 90, -1.25, -1.25, 0, -0.5, -75, 0, -10, 0, 502],
      ['15 Oct 2026 10:00:00 IST', 'S-7001', 'Service Fee', '', '', 'Advertising (sample)', '', 'amazon.in', 'Standard', '', '', '', '', 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -236, 0, -236],
      ['16 Oct 2026 10:00:00 IST', 'S-7001', 'Transfer', '', '', 'To account ending with 1234 (sample)', '', 'amazon.in', 'Standard', '', '', '', '', 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -2626]];
    return [
      { name: 'sample-amazon-MTR-B2C.csv', rows: A },
      { name: 'sample-flipkart-sales-report.csv', rows: F },
      { name: 'sample-meesho-tcs_sales.csv', rows: M },
      { name: 'sample-amazon-payments-transaction.csv', rows: head.concat(T) }
    ].map(function (f) { f.sample = true; return f; });
  }

  var API = { gstinOk: gstinOk, withCheck: withCheck, ratesFor: ratesFor, b2clLimit: b2clLimit, sellers: sellers, readSales: readSales, problems: problems, dupes: dupes, gstr1: gstr1, months: months,
    tcs: tcs, t14: t14, payKind: payKind, payRead: payRead, payMatch: payMatch, register: register, REG_H: REG_H, sample: sample, srcName: srcName, stateName: stateName, posLabel: posLabel, TCS_RATE: TCS_RATE, TDS_RATE: TDS_RATE, normOrder: normOrder };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else G.NSMktG = API;
})(typeof window !== 'undefined' ? window : globalThis);
