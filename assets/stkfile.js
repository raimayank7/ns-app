/* NSStkFile: stock.niveshsahayak.in "From your file" (byof2-stock, 28 Nov 2026). Pure, no screen; runs in the page and in Node (tests).
   A visitor drops a stock export from Tally, Busy or any Excel / CSV sheet; this turns it into the same records NSBiz keeps
   (stock opening, purchase bills, sales bills, goods back, adjustments) and asks NSStock (stockcore.js) for the answers, so the
   numbers here are exactly the stock register's own: closing stock at FIFO and at weighted average cost side by side, the lower of
   cost and net realisable value (AS 2, Valuation of Inventories (ICAI), paragraph 5: inventories are valued at the lower of cost and NRV, item by item) when
   the file has a selling price, items with no movement for N days, fast and slow items, and batches expiring soon.

   Files:
   - Tally XML (Day Book / vouchers with stock items, and Masters with stock item opening balances): NSTallyIn.plan(M).docs/items.
     Busy XML (.DAT): NSBusy.plan(B). Both give NSBiz documents with item lines (purchase, sale, returns) and the opening stock.
   - Any sheet (Tally "Stock Item Vouchers" or "Stock Summary" saved as Excel, Busy stock reports, a hand-made list):
     NSTpl.pick('stock' | 'stocksum', rows) finds the heading row; one row = one movement (item, date, inwards / outwards
     quantity or one signed quantity, rate or value, batch, expiry, selling price) or, for a stock summary, one item's closing
     quantity and rate / value (then FIFO and average are both the file's own rate: a summary has no purchase dates).
   rows(objs, opt) -> { docs, items, skipped: [{ row, sheet, why, text }], mode: 'move'|'sum', n, from, to }
   report(docs, items, opt) -> { to, items: [{ name, unit, close, avgRate, avgValue, fifoRate, fifoValue, nrv, nrvFrom, lowFifo, lowAvg,
     down }], totals, move (NSStock.movement), exp ({ gone, d30, d60, d90 }), neg }
   Designed & Developed by: Nivesh Sahayak (https://www.niveshsahayak.in/) */
(function (G) {
  'use strict';
  function S() { return G.NSStock || (typeof require === 'function' ? require('./stockcore.js') : null); }
  function T() { return G.NSTpl || (typeof require === 'function' ? require('./tplcore.js') : null); }
  function key(s) { return String(s || '').trim().toLowerCase().replace(/\s+/g, ' '); }
  function t(s) { return String(s == null ? '' : s).trim(); }
  function r2(n) { return Math.round((+n + Number.EPSILON) * 100) / 100; }
  function r3(n) { return Math.round((+n + Number.EPSILON) * 1000) / 1000; }
  var BIZ = 'From your file';
  var SELLER = { name: BIZ };

  /* quantities: "2 PCS", "1,250.500 Kg", "(5)", "5 Dr" */
  function qty(v) {
    var s = t(v); if (!s) return { q: null, u: '' };
    var neg = /^\(.*\)$/.test(s) || /^-/.test(s);
    var m = s.replace(/[()]/g, '').match(/-?[\d,]*\.?\d+/); if (!m) return { q: null, u: '' };
    var q = Math.abs(parseFloat(m[0].replace(/,/g, ''))); if (!isFinite(q)) return { q: null, u: '' };
    var u = t(s.replace(/[()]/g, '').slice(s.replace(/[()]/g, '').indexOf(m[0]) + m[0].length)).replace(/^[\/.]/, '').split(/\s+/)[0] || '';
    if (/^(dr|cr)$/i.test(u)) u = '';
    return { q: neg ? -q : q, u: u };
  }
  function amt(v) { var s = t(v); if (!s) return null; var a = T().amt(s); return a && isFinite(a.v) ? a.v : null; }
  /* a rate written "50.00/PCS" */
  function rateOf(v) { var s = t(v); if (!s) return null; return amt(s.split('/')[0]); }
  /* expiry: a date (31-12-2026, 2026-12-31, Excel day), a month (12/2026, 12-26, Dec-2026, Dec 26, 2026-12) -> YYYY-MM */
  var MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function expOf(v) {
    var s = t(v), m; if (!s) return '';
    if ((m = s.match(/^(\d{4})[-\/.](\d{1,2})$/)) && +m[2] >= 1 && +m[2] <= 12) return m[1] + '-' + pad(+m[2]);
    if ((m = s.match(/^(\d{1,2})[-\/.](\d{2}|\d{4})$/)) && +m[1] >= 1 && +m[1] <= 12) return (m[2].length === 2 ? '20' + m[2] : m[2]) + '-' + pad(+m[1]);
    if ((m = s.match(/^([A-Za-z]{3})[A-Za-z]*[-\/. ,']+(\d{2}|\d{4})$/)) && MON[m[1].toLowerCase()]) return (m[2].length === 2 ? '20' + m[2] : m[2]) + '-' + pad(MON[m[1].toLowerCase()]);
    var d = T().date(s); return d ? d.slice(0, 7) : '';
  }
  /* what a row is, from its voucher type words */
  function kindOf(s) {
    s = key(s); if (!s) return '';
    if (/open/.test(s)) return 'open';
    if (/purchase return|purc?h? ret|debit note|rejection out|return to supplier|returned to supplier|pr ret/.test(s)) return 'pret';
    if (/sales? return|sale ret|credit note|rejection in|return from customer|returned by customer/.test(s)) return 'sret';
    if (/damage|wastage|breakage|loss|lost|stolen|expired|expiry|write ?off|written off|shortage|short|destroy|sample|gift|own use|consum/.test(s)) return 'lossout';
    if (/found|excess|surplus/.test(s)) return 'found';
    if (/purchase|receipt note|grn|inward|purc|purch|stock in|production|manufactur|made/.test(s)) return 'in';
    if (/sale|sales|invoice|delivery|outward|issue|stock out|dispatch/.test(s)) return 'out';
    return '';
  }

  function blankDoc(type, date, no) { return { id: 'f' + (++SEQ), type: type, date: date, no: no || '', seller: SELLER, buyer: { name: '' }, app: 1, created: SEQ }; }
  var SEQ = 0;

  /* rows from a sheet (objects by field, as NSTpl.objects gives them) -> NSBiz records */
  function rows(objs, opt) {
    opt = opt || {}; SEQ = 0;
    var asOn = opt.asOn || new Date().toISOString().slice(0, 10), docs = [], skipped = [], seen = {}, items = [], n = 0, from = '', to = '';
    var summary = !!opt.summary || (objs || []).every(function (o) { return !t(o.inq) && !t(o.outq) && !t(o.qty) && !t(o.date); }) && (objs || []).some(function (o) { return t(o.close); });
    var item0 = t(opt.item);   /* Tally's Stock Item Vouchers sheet names the item only in its title */
    function skip(o, why, text) { skipped.push({ row: o._r, sheet: o._s || '', why: why, text: text || '' }); }
    function master(nm, unit, sale, rate) {
      var k = key(nm); if (!seen[k]) { seen[k] = { desc: nm, unit: unit || '', kind: 'goods', rate: '', sale: null }; items.push(seen[k]); }
      if (unit && !seen[k].unit) seen[k].unit = unit;
      if (sale != null && sale > 0) seen[k].sale = sale;
      return seen[k];
    }
    var lastItem = '';
    (objs || []).forEach(function (o) {
      var nm = t(o.item) || item0;
      /* a Tally / Busy register prints the item once and leaves it empty on the rows below */
      if (!nm && opt.carry !== false) nm = lastItem;
      var words = key(o.vtype) + ' ' + key(o.party);
      if (/^(grand )?total|^closing balance|^opening balance$|^sub ?total|^carried|^brought/.test(key(nm)) || /^(grand )?total$/.test(key(o.party))) { skip(o, 'total', nm); return; }
      if (!nm) { skip(o, 'noitem', t(o.party) || t(o.date)); return; }
      lastItem = nm;
      var unit = t(o.unit), batch = t(o.batch), exp = expOf(o.exp), sale = amt(o.sale);
      if (t(o.exp) && !exp) { skip(o, 'badexp', t(o.exp)); return; }
      if (summary) {
        var cq = qty(o.close); if (cq.q == null) { skip(o, 'noqty', nm); return; }
        if (!cq.q) { master(nm, unit || cq.u, sale); return; }
        var cr = rateOf(o.rate), cv = amt(o.cval);
        if (cr == null && cv != null && cq.q) cr = Math.abs(cv) / Math.abs(cq.q);
        if (cr == null) { skip(o, 'norate', nm); }
        master(nm, unit || cq.u, sale);
        var d0 = blankDoc('stk', asOn, 'FILE'); d0.kind = 'open'; d0.lines = [{ desc: nm, unit: unit || cq.u, qty: r3(cq.q), rate: cr == null ? 0 : r2(cr), batch: batch, exp: exp }];
        docs.push(d0); n++; return;
      }
      var date = T().date(o.date);
      if (!date && !t(o.date) && opt.openDate && /open/.test(words)) date = opt.openDate;
      if (!date) { skip(o, t(o.date) ? 'baddate' : 'nodate', t(o.date) || [t(o.party), t(o.vtype)].filter(Boolean).join(' · ')); return; }
      var inq = qty(o.inq), outq = qty(o.outq), sq = qty(o.qty), kind = kindOf(o.vtype);
      if (/open/.test(key(o.party))) kind = 'open';
      var q = 0, u = unit || inq.u || outq.u || sq.u;
      if (inq.q != null && Math.abs(inq.q) > 0) q = Math.abs(inq.q);
      if (outq.q != null && Math.abs(outq.q) > 0) q = r3(q - Math.abs(outq.q));
      if (!q && sq.q != null) {
        q = sq.q;
        /* one quantity column with words: "Sales 5" is out even when it is written without a minus */
        if (q > 0 && (kind === 'out' || kind === 'pret' || kind === 'lossout')) q = -q;
        if (q < 0 && (kind === 'in' || kind === 'sret' || kind === 'open' || kind === 'found')) q = -q;
      }
      if (!q) { if (inq.q == null && outq.q == null && sq.q == null) skip(o, 'noqty', nm); else master(nm, u, sale); return; }
      var rt = rateOf(o.rate);
      if (q > 0) { var iv = amt(o.inval); if (iv != null && Math.abs(iv) > 0) rt = Math.abs(iv) / Math.abs(q); }
      else { var ov = amt(o.outval); if (rt == null && ov != null && Math.abs(ov) > 0) rt = Math.abs(ov) / Math.abs(q); }
      var m = master(nm, u, sale);
      var line = { desc: nm, unit: u, qty: r3(Math.abs(q)), rate: rt == null ? '' : r2(rt), batch: batch, exp: exp };
      var no = t(o.vno), d;
      if (q > 0) {
        if (!kind || kind === 'out') kind = 'in';
        if (kind === 'open') { d = blankDoc('stk', date, no || 'OPEN'); d.kind = 'open'; line.rate = rt == null ? 0 : r2(rt); d.lines = [line]; if (rt == null) skip(o, 'norate', nm); }
        else if (kind === 'sret') { d = blankDoc('stk', date, no); d.kind = 'rejin'; d.lines = [line]; }
        else if (kind === 'found') { d = blankDoc('stk', date, no); d.kind = 'adj'; line.reason = 'found'; d.lines = [line]; }
        else { d = blankDoc('pbill', date, no); d.kind = 'bill'; d.buyer = { name: t(o.party) || 'Supplier' }; d.items = [line]; if (rt == null) skip(o, 'norate', nm); }
      } else {
        if (!kind || kind === 'in' || kind === 'open') kind = 'out';
        if (kind === 'pret') { d = blankDoc('pbill', date, no); d.kind = 'return'; d.buyer = { name: t(o.party) || 'Supplier' }; d.items = [line]; }
        else if (kind === 'lossout') { d = blankDoc('stk', date, no); d.kind = 'adj'; line.reason = /expir/.test(words) ? 'expired' : /sample/.test(words) ? 'sample' : /gift/.test(words) ? 'gift' : /own use|consum/.test(words) ? 'own' : /lost|stolen/.test(words) ? 'lost' : /short/.test(words) ? 'short' : 'damage'; line.qty = -line.qty; d.lines = [line]; }
        else { d = blankDoc('invoice', date, no); d.kind = 'tax'; d.buyer = { name: t(o.party) || 'Customer' }; d.items = [line]; if (rt != null && rt > 0 && (sale == null || !(sale > 0))) m.lastSale = { date: date, rate: r2(rt) }; }
      }
      docs.push(d); n++;
      if (!from || date < from) from = date; if (!to || date > to) to = date;
    });
    return { docs: docs, items: items, skipped: skipped, mode: summary ? 'sum' : 'move', n: n, from: summary ? asOn : from, to: summary ? asOn : to };
  }

  /* Tally's and Busy's Excel reports write a heading over two rows ("Inwards" over "Quantity | Value"): join such a pair into one
     heading row ("Inwards Quantity", "Inwards Value") so the column names match. Returns a copy of the rows. */
  var TOPW = /^(inwards?|outwards?|closing( balance)?|opening( balance)?|receipts?|issues?|in|out|balance|stock)$/i, SUBW = /^(qty|quantity|value|rate|amount|amt)$/i;
  function joinHeads(rows) {
    rows = (rows || []).slice();
    for (var r = 1; r < Math.min(rows.length, 16); r++) {
      var up = rows[r - 1] || [], lo = rows[r] || [];
      if (!lo.some(function (c) { return SUBW.test(t(c)); }) || !up.some(function (c) { return TOPW.test(t(c)); })) continue;
      var n = Math.max(up.length, lo.length), carry = '', out = [];
      for (var i = 0; i < n; i++) {
        var u = t(up[i]), l = t(lo[i]);
        if (u) carry = TOPW.test(u) ? u : ''; else if (!SUBW.test(l)) carry = '';
        out.push(SUBW.test(l) && (u || carry) ? ((TOPW.test(u) ? u : carry) + ' ' + l) : (u && !l ? u : l || u));
      }
      rows[r] = out; rows.splice(r - 1, 1); break;
    }
    return rows;
  }
  /* one sheet -> which set fits (movements or a stock summary), its heading row and columns */
  function layout(rows, saved) {
    var R = T(), a = R.pick('stock', rows, saved && saved.stock), b = R.pick('stocksum', rows, saved && saved.stocksum);
    var mv = a && (('inq' in a.map) || ('outq' in a.map) || ('qty' in a.map)) && ('date' in a.map), sm = b && ('close' in b.map) && !('date' in (a && a.map || {}));
    if (a && a.remembered) return { set: 'stock', L: a };
    if (b && b.remembered) return { set: 'stocksum', L: b };
    if (mv) return { set: 'stock', L: a };
    if (sm) return { set: 'stocksum', L: b };
    return a ? { set: 'stock', L: a } : b ? { set: 'stocksum', L: b } : null;
  }
  /* the title cell above the headings (Tally's "Stock Item Vouchers" sheet names the item there) */
  function titleItem(rows, head) {
    for (var r = head - 1; r >= 0; r--) {   /* the nearest one above: company name, then item, then the period */
      var cells = (rows[r] || []).map(t).filter(Boolean);
      if (cells.length === 1 && !/^(stock item vouchers?|stock summary|item vouchers?|from |for |period|\d)/i.test(cells[0]) && !/ to \d|\d{4}/.test(cells[0]) && cells[0].length < 80) return cells[0];
    }
    return '';
  }

  /* Tally / Busy plans: their docs and items, our business name on every record; the selling rate of the latest sale of each item */
  function fromPlan(P) {
    var docs = (P.docs || []).map(function (d) { var x = Object.assign({}, d); x.seller = SELLER; return x; });
    var items = (P.items || []).map(function (m) { return Object.assign({}, m, { kind: m.kind || 'goods' }); });
    var from = '', to = '';
    docs.forEach(function (d) { if (!d.date) return; if (!from || d.date < from) from = d.date; if (!to || d.date > to) to = d.date; });
    return { docs: docs, items: items, skipped: [], mode: 'move', n: docs.length, from: from, to: to };
  }

  /* the latest selling rate of each item in the records (net of discount), a stand-in for NRV when the file has no selling price */
  function lastSales(docs, upto) {
    var L = {}, K = S();
    docs.forEach(function (d) {
      if (upto && d.date > upto) return;
      var r = K && K.stockRole ? K.stockRole(d) : (d.type === 'invoice' ? 'sale' : '');
      if (r !== 'sale') return;
      (d.items || []).forEach(function (it) {
        var nm = key(it.stk || it.desc), q = parseFloat(it.qty) || 0, rt = parseFloat(it.rate) || 0; if (!nm || !(q > 0) || !(rt > 0)) return;
        rt = r2(rt - rt * (parseFloat(it.disc) || 0) / 100);
        if (!L[nm] || d.date >= L[nm].date) L[nm] = { date: d.date, rate: rt };
      });
    });
    return L;
  }

  /* the answers. opt: { to (as on, default the last date), days (no movement for, default 90), from (period start for fast/slow),
     today (for expiry; default = to), nrv: 'file' | 'last' | 'off' (default: the file's selling price, else the latest sale) } */
  function report(docs, items, opt) {
    opt = opt || {}; var K = S();
    var to = opt.to || docs.reduce(function (a, d) { return d.date > a ? d.date : a; }, ''), days = opt.days > 0 ? opt.days : 90;
    var A = K.summary(docs, items, BIZ, '', to, '', 'avg'), F = K.summary(docs, items, BIZ, '', to, '', 'fifo'), FB = {};
    F.items.forEach(function (s) { FB[s.k] = s; });
    var M = {}; (items || []).forEach(function (m) { M[key(m.desc)] = m; });
    var LS = opt.nrv === 'off' ? {} : lastSales(docs, to), useFile = opt.nrv !== 'last' && opt.nrv !== 'off', useLast = opt.nrv !== 'file' && opt.nrv !== 'off';
    var tot = { avg: 0, fifo: 0, lowAvg: 0, lowFifo: 0, down: 0, downAvg: 0, n: 0, nrvN: 0, neg: 0 };
    var list = A.items.filter(function (s) { return s.close || (FB[s.k] && FB[s.k].close); }).map(function (s) {
      var f = FB[s.k] || s, m = M[s.k] || {}, nrv = null, nrvFrom = '';
      if (useFile && m.sale > 0) { nrv = r2(m.sale - (m.sale * (opt.sellPct || 0) / 100)); nrvFrom = 'file'; }
      else if (useLast && LS[s.k]) { nrv = r2(LS[s.k].rate - LS[s.k].rate * (opt.sellPct || 0) / 100); nrvFrom = 'last'; }
      var row = { k: s.k, name: s.name, unit: s.unit, close: s.close, avgRate: s.cost, avgValue: s.value, fifoRate: f.cost, fifoValue: f.value, nrv: nrv, nrvFrom: nrvFrom };
      row.lowFifo = nrv != null && s.close > 0 ? r2(Math.min(row.fifoValue, r2(s.close * nrv))) : row.fifoValue;
      row.lowAvg = nrv != null && s.close > 0 ? r2(Math.min(row.avgValue, r2(s.close * nrv))) : row.avgValue;
      row.down = r2(row.fifoValue - row.lowFifo); row.downAvg = r2(row.avgValue - row.lowAvg);
      if (s.close < 0) tot.neg++;
      tot.avg = r2(tot.avg + row.avgValue); tot.fifo = r2(tot.fifo + row.fifoValue); tot.lowAvg = r2(tot.lowAvg + row.lowAvg); tot.lowFifo = r2(tot.lowFifo + row.lowFifo);
      tot.down = r2(tot.down + row.down); tot.downAvg = r2(tot.downAvg + row.downAvg); tot.n++; if (nrv != null) tot.nrvN++;
      return row;
    });
    var from = opt.from || (to ? new Date(Date.parse(to + 'T00:00:00Z') - 364 * 864e5).toISOString().slice(0, 10) : '');
    var mv = K.movement(docs, items, BIZ, from, to, days);
    var today = opt.today || to, ex = K.expiring(docs, items, BIZ, today, 90), exp = { gone: [], d30: [], d60: [], d90: [] };
    ex.forEach(function (b) {
      var f = FB[b.k], rt = f && f.close > 0 ? f.cost : 0; b.value = r2(b.qty * rt);
      var dd = Math.round((Date.parse(b.end) - Date.parse(today)) / 864e5); b.days = dd;
      (b.gone ? exp.gone : dd <= 30 ? exp.d30 : dd <= 60 ? exp.d60 : exp.d90).push(b);
    });
    return { to: to, from: from, days: days, today: today, items: list, totals: tot, move: mv, exp: exp };
  }

  /* made-up sample data, clearly named: a small medical shop (batches, expiry, MRP) and a hardware shop (one signed quantity column) */
  function sample() {
    var med = [['Item Name', 'Date', 'Voucher Type', 'Party', 'Batch No', 'Expiry', 'Inward Qty', 'Outward Qty', 'Rate', 'MRP'],
      ['Paracetamol 500 Tab (10s)', '01-04-2026', 'Opening Stock', '', 'PC2601', '08/2026', '200', '', '11.50', '20'],
      ['Paracetamol 500 Tab (10s)', '12-05-2026', 'Purchase', 'Sample Pharma Distributors', 'PC2611', '03/2027', '300', '', '12.40', '20'],
      ['Paracetamol 500 Tab (10s)', '20-06-2026', 'Sales', 'Counter sale', 'PC2601', '', '', '180', '18', ''],
      ['Paracetamol 500 Tab (10s)', '02-09-2026', 'Sales', 'Counter sale', 'PC2611', '', '', '150', '18', ''],
      ['Cough Syrup 100 ml', '01-04-2026', 'Opening Stock', '', 'CS2512', '12/2026', '60', '', '48.00', '95'],
      ['Cough Syrup 100 ml', '15-07-2026', 'Purchase', 'Sample Pharma Distributors', 'CS2606', '01/2027', '40', '', '52.00', '95'],
      ['Cough Syrup 100 ml', '10-10-2026', 'Sales', 'Counter sale', 'CS2512', '', '', '30', '90', ''],
      ['Vitamin C Chewable (15s)', '01-04-2026', 'Opening Stock', '', 'VC2509', '02/2027', '80', '', '22.00', '40'],
      ['Vitamin C Chewable (15s)', '05-05-2026', 'Sales', 'Counter sale', 'VC2509', '', '', '10', '38', ''],
      ['ORS Sachet Orange', '01-04-2026', 'Opening Stock', '', 'OR2603', '11/2026', '150', '', '17.00', '21'],
      ['ORS Sachet Orange', '25-06-2026', 'Sales', 'Counter sale', 'OR2603', '', '', '40', '20', ''],
      ['ORS Sachet Orange', '03-11-2026', 'Sales', 'Counter sale', 'OR2603', '', '', '35', '20', ''],
      ['Antiseptic Liquid 500 ml', '01-04-2026', 'Opening Stock', '', 'AL2511', '10/2028', '24', '', '160.00', '150'],
      ['Antiseptic Liquid 500 ml', '18-04-2026', 'Breakage', '', 'AL2511', '', '', '2', '', ''],
      ['Antiseptic Liquid 500 ml', '22-11-2026', 'Sales', 'Counter sale', 'AL2511', '', '', '6', '148', '']];
    var hw = [['Item', 'Date', 'Vch Type', 'Vch No.', 'Quantity', 'Rate', 'Selling Price'],
      ['MS Bolt 10 mm (box)', '02/04/2026', 'Opening', 'OP', '50', '210.00', '320'],
      ['MS Bolt 10 mm (box)', '14/05/2026', 'Purchase', 'P-101', '40', '232.50', ''],
      ['MS Bolt 10 mm (box)', '30/06/2026', 'Sales', 'S-221', '-55', '310', ''],
      ['MS Bolt 10 mm (box)', '09/10/2026', 'Purchase', 'P-188', '30', '245.00', ''],
      ['MS Bolt 10 mm (box)', '18/11/2026', 'Sales', 'S-402', '-20', '315', ''],
      ['PVC Pipe 1 inch (6 m)', '02/04/2026', 'Opening', 'OP', '120', '180.00', '260'],
      ['PVC Pipe 1 inch (6 m)', '21/04/2026', 'Sales', 'S-133', '-35', '255', ''],
      ['Door Hinge 4 inch (pair)', '02/04/2026', 'Opening', 'OP', '300', '42.00', '60'],
      ['Wall Putty 20 kg', '02/04/2026', 'Opening', 'OP', '40', '640.00', '600'],
      ['Wall Putty 20 kg', '11/08/2026', 'Purchase', 'P-150', '20', '655.00', ''],
      ['Wall Putty 20 kg', '19/11/2026', 'Sales', 'S-410', '-25', '590', '']];
    return { med: med, hw: hw, asOn: '2026-11-28' };
  }

  var API = { rows: rows, joinHeads: joinHeads, layout: layout, titleItem: titleItem, fromPlan: fromPlan, report: report, lastSales: lastSales, qty: qty, expOf: expOf, kindOf: kindOf, sample: sample, BIZ: BIZ };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else G.NSStkFile = API;
})(typeof window !== 'undefined' ? window : this);
