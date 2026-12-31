/* NSM43: the MSME 45-day payment check of audit.niveshsahayak.in (byof3-msme43bh, 28 Nov 2026). Pure, no screen (node scripts/test_m43core.js).

   The rule (read on incometaxindia.gov.in on 28 Nov 2026, https://wm.incometaxindia.gov.in/web/guest/w/section-37-169):
   section 37(1) and 37(2)(g) of the Income-tax Act, 2025 (old section 43B(h) of the Income-tax Act, 1961): an amount payable by the
   assessee to a micro or small enterprise beyond the time limit of section 15 of the MSMED Act, 2006 is allowed as a deduction only in
   the tax year in which it is actually paid. Section 37(3), which allows sums paid by the return due date, leaves out clause (g).
   Section 15 of the MSMED Act: the day agreed in writing, never more than 45 days from the day of acceptance; with no written agreement,
   15 days. The day of acceptance is the day the goods or services are delivered unless the buyer objects in writing within 15 days: the
   bill date stands in for it when the file has no date of acceptance.

   In: what the visitor's files gave, already read into rows (m43.js reads them with NSTpl / NSTallyIn):
     bills:  [{ sup, no, date, acc (date of acceptance, optional), amt (bill value), txv (value without GST, optional), refs [], open (opening balance row) }]
             amt < 0 (a purchase return / debit note) is a settlement that is not a payment.
     pays:   [{ sup, date, amt, refs [bill numbers it settles, optional], vno, ret (1 = return, not a payment) }]
     sups:   { key: { name, size micro|small|medium|other|unknown, udyam, ag (days agreed in writing), trader (1 = trading only) } }
   check(D, { fy: '2025-26', asOn: 'yyyy-mm-dd', gst: 'incl'|'excl', rate: RBI bank rate % (optional, interest estimate) })
   Payments are set against the bill they name; the rest against the oldest open bill of that supplier first (first in, first out).
   Nothing here is advice: the screen and the Excel say "for checking; your tax auditor decides". */
(function (G) {
  'use strict';
  var M = (typeof require === 'function' && typeof module !== 'undefined') ? require('./msmecore.js') : G.NSMsme;
  var AS_OF = '2026-11-28', SRC = 'https://wm.incometaxindia.gov.in/web/guest/w/section-37-169';
  function r2(n) { return Math.round((+n + Number.EPSILON) * 100) / 100; }
  function t(s) { return String(s == null ? '' : s).trim(); }
  /* supplier name key: case, spaces, M/s, dots and the words Private / Pvt / Limited / Ltd / LLP / & Co do not matter */
  function skey(s) {
    return t(s).toLowerCase().replace(/^m\/?s\.?\s+/, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ')
      .replace(/\b(private|pvt|limited|ltd|llp|and co|co)\b/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function nkey(s) { return t(s).toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^0+/, ''); }   /* bill number key: signs, spaces and leading zeros do not matter ("ssw/1012" = "SSW-1012") */
  function size(s) {
    var v = t(s).toLowerCase();
    if (!v) return '';
    if (/micro/.test(v)) return 'micro';
    if (/small/.test(v)) return 'small';
    if (/medium/.test(v)) return 'medium';
    if (/large|other|non|not|^no$|none|n\/a|^na$/.test(v)) return 'other';
    return '';
  }
  function isTrader(s) { return /trad(e|er|ing)|wholesale|retail/i.test(t(s)) && !/manufactur|service/i.test(t(s)); }

  /* ---------- the columns this check reads, for NSTpl.matchCols (any headings; these are the names it understands) ---------- */
  var COLS = {
    bill: [
      { k: 'sup', h: 'Supplier', need: 1, a: ['supplier name', 'party', 'party name', 'particulars', 'vendor', 'vendor name', 'creditor', 'name of supplier', 'name of vendor', 'name of party', 'name of creditor', 'ledger', 'ledger name', 'account', 'account name', 'name', 'supplier / vendor', 'vendor/supplier'] },
      { k: 'no', h: 'Bill no', a: ['bill number', 'invoice no', 'invoice number', 'supplier invoice no', 'supplier bill no', 'inv no', 'ref no', 'reference', 'reference no', 'supplier ref', 'vch no', 'voucher no', 'doc no', 'document no'] },
      { k: 'date', h: 'Bill date', need: 1, a: ['date', 'invoice date', 'inv date', 'supplier invoice date', 'voucher date', 'vch date', 'doc date', 'document date', 'purchase date', 'dated', 'posting date'] },
      { k: 'acc', h: 'Date of acceptance', a: ['acceptance date', 'date of receipt', 'receipt date', 'goods received date', 'grn date', 'received on', 'date received', 'delivery date', 'date of delivery', 'accepted on'] },
      { k: 'amt', h: 'Bill amount', need: 1, a: ['amount', 'invoice amount', 'invoice value', 'bill value', 'total', 'gross total', 'total amount', 'net amount', 'value', 'credit', 'credit amount', 'grand total', 'total value', 'amount payable', 'payable'] },
      { k: 'txv', h: 'Value without GST', a: ['taxable value', 'taxable amount', 'assessable value', 'basic amount', 'value before tax', 'purchase value', 'goods value', 'net value', 'taxable'] },
      { k: 'type', h: 'Type', a: ['vch type', 'voucher type', 'type', 'entry type', 'transaction type', 'doc type', 'nature'] },
      { k: 'paid', h: 'Paid on', a: ['payment date', 'date of payment', 'paid date', 'date paid', 'paid on date', 'payment made on'] },
      { k: 'paidamt', h: 'Amount paid', a: ['paid amount', 'payment amount', 'amount paid'] }],
    pay: [
      { k: 'sup', h: 'Supplier', need: 1, a: ['supplier name', 'party', 'party name', 'particulars', 'paid to', 'payee', 'vendor', 'vendor name', 'creditor', 'ledger', 'ledger name', 'account', 'account name', 'name', 'beneficiary', 'beneficiary name'] },
      { k: 'date', h: 'Payment date', need: 1, a: ['date', 'date of payment', 'paid on', 'paid date', 'voucher date', 'vch date', 'value date', 'transaction date', 'txn date', 'cheque date', 'instrument date', 'dated'] },
      { k: 'amt', h: 'Amount paid', need: 1, a: ['amount', 'paid amount', 'payment amount', 'debit', 'debit amount', 'withdrawal', 'withdrawals', 'value', 'net amount', 'paid'] },
      { k: 'ref', h: 'Against bill', a: ['bill no', 'bill ref', 'bill reference', 'agst ref', 'against ref', 'against', 'invoice no', 'ref no', 'reference', 'bill number', 'for bill', 'adjusted against', 'against bill', 'against invoice', 'bill against'] },
      { k: 'vno', h: 'Voucher no', a: ['vch no', 'voucher number', 'payment no', 'utr', 'cheque no', 'chq no', 'instrument no'] },
      { k: 'type', h: 'Type', a: ['vch type', 'voucher type', 'type', 'mode', 'payment mode'] }],
    ledger: [
      { k: 'date', h: 'Date', need: 1, a: ['vch date', 'voucher date', 'dated', 'transaction date'] },
      { k: 'sup', h: 'Party', a: ['supplier', 'supplier name', 'party name', 'ledger', 'ledger name', 'account', 'account name'] },
      { k: 'part', h: 'Particulars', a: ['narration', 'details', 'description'] },
      { k: 'type', h: 'Vch type', a: ['voucher type', 'type', 'vtype'] },
      { k: 'no', h: 'Vch no', a: ['voucher no', 'voucher number', 'bill no', 'invoice no', 'ref no', 'reference', 'doc no'] },
      { k: 'dr', h: 'Debit', need: 1, a: ['dr', 'debit amount', 'debit rs', 'dr amount', 'withdrawal'] },
      { k: 'cr', h: 'Credit', need: 1, a: ['cr', 'credit amount', 'credit rs', 'cr amount', 'deposit'] }],
    sup: [
      { k: 'name', h: 'Supplier', need: 1, a: ['supplier name', 'party', 'party name', 'name', 'vendor', 'vendor name', 'name of supplier', 'name of vendor', 'name of party', 'ledger', 'ledger name', 'name of enterprise', 'enterprise name', 'creditor'] },
      { k: 'size', h: 'MSME type', need: 1, a: ['msme', 'msme category', 'msme type', 'type of enterprise', 'enterprise type', 'category', 'msme status', 'size', 'classification', 'udyam category', 'type of msme', 'msme classification', 'registered as'] },
      { k: 'udyam', h: 'Udyam no', a: ['udyam', 'udyam number', 'udyam registration no', 'udyam registration number', 'urn', 'udyam reg no', 'msme no', 'msme number', 'msme registration no', 'registration no'] },
      { k: 'ag', h: 'Days agreed in writing', a: ['credit days', 'credit period', 'agreed days', 'payment terms', 'payment days', 'days agreed', 'agreed credit days', 'credit days agreed', 'days agreed', 'agreed payment days', 'payment period agreed', 'credit period agreed', 'terms'] },
      { k: 'act', h: 'Activity', a: ['major activity', 'activity', 'nature of business', 'business type', 'nature of activity'] }]
  };

  /* which kind of sheet: the column set with the most matched columns wins; the sheet name and a remembered layout break ties.
     NSTpl is the shared reader (engine/tplcore.js); in Node the test passes it in. */
  function classify(rows, name, Tpl, saved) {
    var best = null, nm = t(name).toLowerCase();
    if (saved && rows) for (var r = 0; r < Math.min(rows.length, 15); r++) { var s = Tpl.sig(rows[r] || []); if (s && saved[s]) return { kind: saved[s].kind, row: r, map: saved[s].map, sig: s, heads: rows[r], remembered: true }; }
    Object.keys(COLS).forEach(function (k) {
      var L = Tpl.matchCols(rows, COLS[k]); if (!L) return;
      var cols = COLS[k], n = Object.keys(L.map).length, miss = cols.filter(function (c) { return c.need && !(c.k in L.map); }).length;
      var sc = n * 2 - miss * 5 + (k === 'sup' && 'size' in L.map ? 6 : 0) + (k === 'ledger' && 'dr' in L.map && 'cr' in L.map ? 6 : 0) +
        (k === 'bill' && /purchase|bill|invoice|register/.test(nm) ? 3 : 0) + (k === 'pay' && /pay|bank|cash|paid/.test(nm) ? 3 : 0) + (k === 'sup' && /supplier|vendor|msme|udyam|creditor/.test(nm) ? 3 : 0) +
        (k === 'bill' && ('acc' in L.map || 'txv' in L.map || 'no' in L.map) ? 1 : 0) + (k === 'pay' && 'ref' in L.map ? 1 : 0);
      if (!best || sc > best.sc) best = { kind: k, row: L.row, map: L.map, heads: L.heads, sc: sc, missing: miss };
    });
    if (best) best.sig = Tpl.sig(best.heads || []);
    return best;
  }

  /* a ledger account's title rows ("Ledger: Sharma Steels", "Sharma Steels Ledger Account") -> the supplier name, when there is no party column */
  function titleParty(rows, head) {
    for (var r = 0; r < Math.min(head, 8); r++) {
      var line = (rows[r] || []).map(t).filter(Boolean).join(' ');
      var m = line.match(/ledger\s*(account)?\s*[:\-]\s*(.+)$/i) || line.match(/^(?:account|party)\s*[:\-]\s*(.+)$/i);
      if (m) return t(m[m.length - 1]);
    }
    return '';
  }

  /* rows of one sheet -> bills / pays / sups, with skipped rows and why (row numbers as in the sheet, 1 = first row) */
  function rowsOf(rows, L, name, Tpl, out) {
    var map = L.map, get = function (r, k) { return k in map ? t(r[map[k]]) : ''; }, party = L.kind === 'ledger' && !('sup' in map) ? titleParty(rows, L.row) : '';
    if (L.kind === 'ledger' && !('sup' in map) && !party) { out.skip.push({ file: name, row: L.row + 1, why: 'No supplier column and no "Ledger: name" line above the headings: add a Party column or one supplier per sheet.' }); return; }
    for (var i = L.row + 1; i < rows.length; i++) {
      var r = rows[i] || [], line = i + 1, all = r.map(t).join(' ');
      if (!all.trim()) continue;
      if (/^(grand\s*|sub[\s-]*)?total(\s*:|\s*$|\s+(for|of|amount)\b)|closing balance|^carried over|^brought forward/i.test(get(r, 'sup') || get(r, 'part') || get(r, 'date') || r.map(t).filter(Boolean)[0] || '')) continue;
      if (L.kind === 'sup') {
        var nm = get(r, 'name'); if (!nm) { out.skip.push({ file: name, row: line, why: 'No supplier name.' }); continue; }
        var sz = size(get(r, 'size')), ud = M.udyam(get(r, 'udyam'));
        if (!sz && get(r, 'size')) out.skip.push({ file: name, row: line, why: 'MSME type "' + get(r, 'size') + '" is not Micro, Small or Medium: ' + nm + ' is left as not set.', soft: 1 });
        if (get(r, 'udyam') && !ud) out.skip.push({ file: name, row: line, why: 'Udyam number "' + get(r, 'udyam') + '" does not look like UDYAM-XX-00-0000000 (' + nm + ').', soft: 1 });
        out.sups.push({ name: nm, size: sz || (ud ? '' : ''), udyam: ud, ag: Tpl.num(get(r, 'ag')) || '', trader: isTrader(get(r, 'act')) ? 1 : 0, act: get(r, 'act') });
        continue;
      }
      var sup = L.kind === 'ledger' ? (get(r, 'sup') || party) : get(r, 'sup'), d = Tpl.date(get(r, 'date')), rawd = get(r, 'date');
      var typ = get(r, 'type'), opening = /opening/i.test(get(r, 'part') + ' ' + typ + ' ' + sup) && L.kind !== 'pay';
      if (opening && L.kind === 'ledger' && !get(r, 'sup')) sup = party;
      if (!sup) { out.skip.push({ file: name, row: line, why: 'No supplier name.' }); continue; }
      if (!d && !opening) { out.skip.push({ file: name, row: line, why: rawd ? 'Date "' + rawd + '" could not be read (use dd-mm-yyyy).' : 'No date.' }); continue; }
      if (L.kind === 'ledger') {
        var dr = Math.abs(Tpl.num(get(r, 'dr'))), cr = Math.abs(Tpl.num(get(r, 'cr'))), ty = (typ + ' ' + get(r, 'part')).toLowerCase();
        if (!dr && !cr) { out.skip.push({ file: name, row: line, why: 'No amount in Debit or Credit.' }); continue; }
        if (cr) out.bills.push({ sup: sup, no: get(r, 'no'), date: d, amt: cr, open: opening ? 1 : 0, src: name + ' row ' + line });
        if (dr) out.pays.push({ sup: sup, date: d, amt: dr, refs: [], vno: get(r, 'no'), ret: /debit\s*note|purchase\s*return|return/.test(ty) ? 1 : 0, src: name + ' row ' + line });
        continue;
      }
      var a = Tpl.num(get(r, 'amt'));
      if (!a) { out.skip.push({ file: name, row: line, why: 'No amount.' }); continue; }
      if (L.kind === 'pay') {
        var pt = typ.toLowerCase();
        out.pays.push({ sup: sup, date: d, amt: Math.abs(a), refs: get(r, 'ref') ? get(r, 'ref').split(/\s*[,;]\s*/).filter(Boolean) : [], vno: get(r, 'vno'), ret: /debit\s*note|return/.test(pt) ? 1 : 0, src: name + ' row ' + line });
        continue;
      }
      /* a purchase register; a "Type" column may mark payments and returns in the same sheet */
      var tl = typ.toLowerCase();
      if (/payment|paid|bank|cash|pymt|receipt/.test(tl)) { out.pays.push({ sup: sup, date: d, amt: Math.abs(a), refs: get(r, 'no') ? [get(r, 'no')] : [], vno: get(r, 'no'), src: name + ' row ' + line }); continue; }
      if (a < 0 || /debit\s*note|purchase\s*return|return/.test(tl)) { out.pays.push({ sup: sup, date: d, amt: Math.abs(a), refs: [], vno: get(r, 'no'), ret: 1, src: name + ' row ' + line }); continue; }
      var acc = Tpl.date(get(r, 'acc'));
      if (get(r, 'acc') && !acc) out.skip.push({ file: name, row: line, why: 'Date of acceptance "' + get(r, 'acc') + '" could not be read: the bill date is used.', soft: 1 });
      if (acc && acc < d) { out.skip.push({ file: name, row: line, why: 'Date of acceptance is before the bill date: the bill date is used.', soft: 1 }); acc = ''; }
      var b = { sup: sup, no: get(r, 'no'), date: d, acc: acc, amt: a, txv: Math.abs(Tpl.num(get(r, 'txv'))) || 0, refs: [], open: opening ? 1 : 0, src: name + ' row ' + line };
      out.bills.push(b);
      /* "Paid on" in the same row: a payment of that bill */
      var pd = Tpl.date(get(r, 'paid'));
      if (pd) out.pays.push({ sup: sup, date: pd, amt: Math.abs(Tpl.num(get(r, 'paidamt'))) || a, refs: b.no ? [b.no] : [], vno: '', src: name + ' row ' + line });
      else if (get(r, 'paid')) out.skip.push({ file: name, row: line, why: 'Paid on "' + get(r, 'paid') + '" could not be read: the bill counts as unpaid.', soft: 1 });
    }
  }
  function blank() { return { bills: [], pays: [], sups: [], skip: [], sheets: [] }; }

  /* Tally: purchases() bills, supplierPayments() payments and the suppliers' MSME details (engine/tallyin.js) */
  function fromTally(TI, inputs, out) {
    out = out || blank();
    var P = TI.purchases(inputs), Pay = TI.supplierPayments(inputs), refs = TI.purchaseRefs(inputs);
    P.bills.forEach(function (b) {
      if (b.kind === 'cn') { out.pays.push({ sup: b.name, date: b.date, amt: Math.abs(b.value), refs: [], vno: b.vno, ret: 1, src: 'Tally debit note ' + b.vno }); return; }
      var rf = refs[b.vno + '|' + b.date] || [];
      out.bills.push({ sup: b.name, no: b.no, date: b.date, amt: Math.abs(b.value), txv: Math.abs(b.txv), refs: rf, src: 'Tally ' + (b.vtype || 'Purchase') + ' ' + b.vno });
    });
    Pay.pays.forEach(function (p) { out.pays.push({ sup: p.name, date: p.date, amt: p.amt, refs: p.refs, vno: p.vno, src: 'Tally ' + (p.vtype || 'Payment') + ' ' + p.vno }); });
    Pay.sups.forEach(function (s) { if (s.msme || s.udyam) out.sups.push({ name: s.name, size: size(s.msme), udyam: M.udyam(s.udyam), ag: '', trader: isTrader(s.activity) ? 1 : 0, act: s.activity, from: 'tally' }); });
    out.company = out.company || P.company;
    out.tallyLeft = (out.tallyLeft || 0) + P.left + Pay.left;
    return out;
  }

  /* Busy: its Data export (masters ..._MSAll.DAT and vouchers ..._Vh<date>.DAT, XML), read with NSBusy (engine/busycore.js) and joined
     with NSBusy.combine(). Suppliers = accounts under Sundry Creditors (through the group tree). Purchase -> a bill (the supplier's own bill
     number PurchaseBillNo, else the voucher number; amount = the supplier line; value without GST = the other debit lines that are not a tax
     account); Purchase Return -> a return; any other voucher that DEBITS a supplier (Payment, Journal, Contra...) -> a payment, with the bill
     references Busy keeps on that line. Dr / Cr is learnt from the file itself (NSBusy.calibrate / signer), as the NSBiz import does.
     MSME details of an account are read from any field whose name says MSME or Udyam (not seen in a real Busy export yet). */
  function fromBusy(NB, B, out) {
    out = out || blank();
    var sign = NB.signer(NB.calibrate(B)), G = B.groups || {};
    function lk(s) { return String(s || '').trim().toLowerCase().replace(/\s+/g, ' '); }
    function top(g) { var seen = {}, k = lk(g); while (k && !seen[k]) { seen[k] = 1; if (k === 'sundry creditors') return 'cred'; var p = G[k]; if (!p) return k; k = lk(p.ParentGroup || p.ParentGroupName); } return k; }
    var SUP = {};
    Object.keys(B.accounts || {}).forEach(function (k) {
      var a = B.accounts[k]; if (top(a.ParentGroup || a.ParentGroupName) !== 'cred') return;
      SUP[lk(a.Name)] = a.Name;
      var ms = '', ud = '', act = '';
      Object.keys(a).forEach(function (f) { if (!/msme|udyam|udyog/i.test(f)) return; var v = t(a[f]); if (!v) return; if (!ud && /^UDYAM/i.test(v.replace(/[^A-Za-z0-9]/g, ''))) ud = v; else if (!ms && /micro|small|medium/i.test(v)) ms = size(v); else if (!act && /manufactur|service|trad/i.test(v)) act = v; });
      if (ms || ud) out.sups.push({ name: a.Name, size: ms, udyam: M.udyam(ud), ag: '', trader: isTrader(act) ? 1 : 0, act: act, from: 'busy' });
    });
    function isSup(name) { return lk(name) in SUP; }
    var read = 0;
    (B.vouchers || []).forEach(function (v) {
      if (v.as === 'sale' || v.as === 'sret') return;
      var src = 'Busy ' + v.vt + ' ' + (v.no || v.code || '');
      if (v.as === 'buy' || v.as === 'pret') {
        var pl = v.acc.filter(function (a) { return isSup(a.name); })[0] || v.acc.filter(function (a) { return lk(a.name) === lk(v.party); })[0];
        if (!pl) return;
        var amt = Math.abs(sign(pl)); if (!amt) return;
        read++;
        if (v.as === 'pret') { out.pays.push({ sup: pl.name, date: v.date, amt: amt, refs: (pl.refs || []).map(function (r) { return r.no; }).filter(Boolean), vno: v.no, ret: 1, src: src }); return; }
        var txv = r2(v.acc.filter(function (a) { return a !== pl && !/gst|cess|tax|tcs|round/i.test(a.name) && sign(a) > 0; }).reduce(function (x, a) { return x + sign(a); }, 0));
        var refs = (pl.refs || []).concat(v.refs || []).map(function (r) { return r.no; }).filter(Boolean);
        out.bills.push({ sup: pl.name, no: v.pbill || v.no, date: v.date, amt: amt, txv: txv > 0 && txv < amt ? txv : 0, refs: refs, src: src });
        return;
      }
      v.acc.forEach(function (a) {
        if (!isSup(a.name)) return; var x = sign(a); if (!(x > 0)) return;
        read++;
        out.pays.push({ sup: a.name, date: v.date, amt: r2(x), refs: (a.refs || []).map(function (r) { return r.no; }).filter(Boolean), vno: v.no, src: src });
      });
    });
    out.busyRead = (out.busyRead || 0) + read;
    return out;
  }

  /* the supplier list: what the files say, then what the visitor set on screen (edits win) */
  function suppliers(D, edits) {
    var S = {};
    function one(name) { var k = skey(name); return S[k] = S[k] || { key: k, name: name, size: 'unknown', udyam: '', ag: '', trader: 0, bills: 0, amt: 0 }; }
    D.bills.forEach(function (b) { var s = one(b.sup); s.bills++; s.amt = r2(s.amt + b.amt); });
    (D.sups || []).forEach(function (x) { var s = S[skey(x.name)]; if (!s) return; if (x.size) s.size = x.size; if (x.udyam) s.udyam = x.udyam; if (x.ag) s.ag = x.ag; if (x.trader) s.trader = 1; if (x.act) s.act = x.act; s.listed = 1; });
    Object.keys(edits || {}).forEach(function (k) { if (S[k]) Object.assign(S[k], edits[k]); });
    return S;
  }
  /* suppliers in the supplier list that never appear in the bills: often a spelling difference */
  function unmatched(D) {
    var have = {}; D.bills.forEach(function (b) { have[skey(b.sup)] = 1; });
    return (D.sups || []).filter(function (x) { return !have[skey(x.name)]; }).map(function (x) { return x.name; });
  }

  /* ---------- the check ---------- */
  function check(D, opt) {
    opt = opt || {};
    var fy = opt.fy, s = M.fyStart(fy), e = M.fyEnd(fy), asOn = opt.asOn || e, excl = opt.gst === 'excl', rate = +opt.rate || 0;
    var S = suppliers(D, opt.edits), rows = [], notes = [];
    var tot = { dis: 0, allow: 0, late: 0, watch: 0, ok: 0, unk: 0, other: 0, trader: 0, unpaidOld: 0, interest: 0, adv: 0, open: 0 };
    /* bills and settlements by supplier */
    var by = {};
    D.bills.forEach(function (b, i) { var k = skey(b.sup); (by[k] = by[k] || { b: [], p: [] }).b.push(Object.assign({ i: i, left: b.amt, pieces: [] }, b)); });
    D.pays.forEach(function (p) { var k = skey(p.sup); (by[k] = by[k] || { b: [], p: [] }).p.push(p); });
    Object.keys(by).forEach(function (k) {
      var g = by[k], sup = S[k] || { name: (g.p[0] || {}).sup, size: 'unknown' };
      g.b.sort(function (a, c) { return (a.open ? '0' : a.date) < (c.open ? '0' : c.date) ? -1 : (a.open ? '0' : a.date) > (c.open ? '0' : c.date) ? 1 : a.i - c.i; });
      g.p.sort(function (a, c) { return a.date < c.date ? -1 : a.date > c.date ? 1 : 0; });
      var idx = {}; g.b.forEach(function (b) { [b.no].concat(b.refs || []).forEach(function (n) { var x = nkey(n); if (x && !idx[x]) idx[x] = b; }); });
      g.p.forEach(function (p) {
        var left = p.amt;
        function put(b) { var take = Math.min(b.left, left); if (take <= 0.004) return; b.left = r2(b.left - take); left = r2(left - take); b.pieces.push({ amt: r2(take), date: p.date, ret: p.ret ? 1 : 0, vno: p.vno, named: 1 }); }
        (p.refs || []).forEach(function (n) { var b = idx[nkey(n)]; if (b && left > 0.004) put(b); });
        g.b.forEach(function (b) { if (left > 0.004 && (b.open || b.date <= p.date || p.ret)) { var take = Math.min(b.left, left); if (take > 0.004) { b.left = r2(b.left - take); left = r2(left - take); b.pieces.push({ amt: r2(take), date: p.date, ret: p.ret ? 1 : 0, vno: p.vno }); } } });
        if (left > 0.004) { tot.adv = r2(tot.adv + left); notes.push({ sup: sup.name, msg: 'Payment of ' + left.toFixed(2) + ' on ' + p.date + ' is more than the open bills before that day: taken as an advance and left out.' }); }
      });
      g.b.forEach(function (b) {
        if (b.left > 0.004) b.pieces.push({ amt: b.left, date: '', unpaid: 1 });
        var covered = sup.size === 'micro' || sup.size === 'small';
        var f = excl && b.txv > 0 && b.txv < b.amt ? b.txv / b.amt : 1;
        var base = { sup: sup.name, size: sup.size, udyam: sup.udyam || '', no: b.no || '', date: b.date, acc: b.acc || '', amt: b.amt, src: b.src };
        if (b.open) {   /* only what was paid in this year or is still unpaid can matter for this year */
          var oa = r2(b.pieces.filter(function (pc) { return !pc.ret && (pc.unpaid || (pc.date >= s && pc.date <= e)); }).reduce(function (x, pc) { return x + pc.amt; }, 0));
          if (covered && oa > 0.004) { tot.open = r2(tot.open + oa); rows.push(Object.assign(base, { st: 'open', piece: oa, why: 'Opening balance paid in this year or still unpaid: the bill dates are not in the file, so it cannot be checked. Add those bills (the register of last year) to check them.' })); }
          return;
        }
        if (b.date > e) return;                                  /* a bill of a later year */
        if (!covered) {
          if (b.date >= s) { var bucket = sup.size === 'unknown' ? 'unk' : 'other'; if (sup.size === 'unknown') tot.unk = r2(tot.unk + b.amt); else tot.other = r2(tot.other + b.amt); }
          return;
        }
        if (sup.trader && b.date >= s) { tot.trader = r2(tot.trader + b.amt); rows.push(Object.assign(base, { st: 'trader', piece: b.amt, why: 'Supplier marked as trading only: left out of the check. Retail and wholesale traders get Udyam registration for priority sector lending only; check with your tax auditor whether the payment limit applies.' })); return; }
        var days = M.limitDays(sup.ag), from = b.acc || b.date, dl = M.addDays(from, days);
        b.pieces.forEach(function (pc) {
          if (pc.ret) return;                                    /* a return lowers what is payable; it is not a payment */
          var paid = pc.unpaid ? '' : pc.date, late = paid ? M.gap(dl, paid) : M.gap(dl, asOn), amtx = r2(pc.amt * f);
          var R = Object.assign({}, base, { days: days, agreed: +sup.ag > 0, dl: dl, piece: pc.amt, dis: amtx, paid: paid, late: late > 0 ? late : 0 });
          var int = rate && late > 0 ? M.interest(pc.amt, dl, paid || asOn, rate) : 0; R.interest = int;
          if (b.date >= s) {
            if (paid && paid <= e) {
              if (late > 0) { R.st = 'latein'; R.why = 'Paid ' + late + ' days late, but in the same year: no change to the deduction. Interest under section 16 of the MSMED Act may be due to the supplier.'; tot.late = r2(tot.late + amtx); }
              else { R.st = 'ok'; tot.ok = r2(tot.ok + pc.amt); }
            } else if (paid) {
              if (late > 0) { R.st = 'dis'; R.allowFy = M.fyOf(paid); R.why = 'Paid on ' + paid + ', after the last day ' + dl + ' and after the year end: not allowed in ' + fy + '; allowed in ' + R.allowFy + ', the year it was paid.'; tot.dis = r2(tot.dis + amtx); }
              else { R.st = 'okafter'; R.why = 'Paid after the year end but within the time limit: allowed in ' + fy + '.'; tot.ok = r2(tot.ok + pc.amt); }
            } else if (late > 0) { R.st = 'dis'; R.allowFy = ''; R.why = 'Unpaid on ' + asOn + ', past the last day ' + dl + ': not allowed in ' + fy + '; allowed in the year it is paid.'; tot.dis = r2(tot.dis + amtx); }
            else { R.st = 'watch'; R.why = 'Unpaid on ' + asOn + '; last day to pay ' + dl + '. If it is paid later than that, it is not allowed in ' + fy + '.'; tot.watch = r2(tot.watch + amtx); }
          } else {                                                /* a bill of an earlier year */
            if (paid && paid >= s && paid <= e && late > 0) { R.st = 'allow'; R.why = 'Bill of ' + M.fyOf(b.date) + ' paid late on ' + paid + ': allowed in ' + fy + ' (it was not allowed in its own year).'; tot.allow = r2(tot.allow + amtx); }
            else if (!paid && M.gap(dl, e) > 0) { R.st = 'oldunpaid'; R.why = 'Bill of ' + M.fyOf(b.date) + ', still unpaid on ' + asOn + ': not allowed until it is paid.'; tot.unpaidOld = r2(tot.unpaidOld + amtx); }
            else return;
          }
          if (int) tot.interest = r2(tot.interest + int);
          rows.push(R);
        });
      });
    });
    var ORDER = { dis: 1, allow: 2, latein: 3, watch: 4, oldunpaid: 5, open: 6, trader: 7, okafter: 8, ok: 9 };
    rows.sort(function (a, c) { return (ORDER[a.st] - ORDER[c.st]) || (a.sup < c.sup ? -1 : a.sup > c.sup ? 1 : 0) || (a.date < c.date ? -1 : 1); });
    var supList = Object.keys(S).map(function (k) { return S[k]; }).sort(function (a, c) { return c.amt - a.amt || (a.name < c.name ? -1 : 1); });
    return { fy: fy, start: s, end: e, asOn: asOn, gst: excl ? 'excl' : 'incl', rows: rows, tot: tot, sups: supList, notes: notes,
      unknown: supList.filter(function (x) { return x.size === 'unknown'; }), unmatched: unmatched(D), counts: { bills: D.bills.length, pays: D.pays.length } };
  }

  /* the year to check: the tax year of the latest bill (most people check the year just ended) */
  function guessFy(D) { var d = ''; D.bills.forEach(function (b) { if (!b.open && b.date > d) d = b.date; }); return d ? M.fyOf(d) : M.fyOf(new Date().toISOString().slice(0, 10)); }

  /* ---------- Excel: the tax-audit style list ---------- */
  var ST = { dis: 'Not allowed this year', allow: 'Allowed this year (earlier year bill paid now)', latein: 'Paid late within the year', watch: 'Unpaid, still within time', oldunpaid: 'Earlier year bill, still unpaid',
    open: 'Opening balance, not checked', trader: 'Trader, left out', okafter: 'Paid after year end within time', ok: 'Paid in time' };
  function sheets(R, who) {
    var H = ['Supplier', 'MSME type', 'Udyam no.', 'Bill no.', 'Bill date', 'Date of acceptance', 'Days allowed', 'Written agreement', 'Last day to pay', 'Bill amount', 'Amount of this part', 'Paid on', 'Days late', 'Result', 'Amount not allowed this year / allowed this year', 'Year allowed', 'Interest estimate (s.16 MSMED Act)', 'Note', 'From'];
    var list = [H].concat(R.rows.map(function (r) {
      var amtCol = r.st === 'dis' || r.st === 'allow' || r.st === 'oldunpaid' ? r.dis : '';
      return [r.sup, r.size, r.udyam, r.no, r.date, r.acc, r.days || '', r.agreed ? 'Yes' : r.days ? 'No (15 days)' : '', r.dl || '', r.amt, r.piece, r.paid || (r.st === 'dis' || r.st === 'watch' || r.st === 'oldunpaid' ? 'Unpaid on ' + R.asOn : ''), r.late || '', ST[r.st], amtCol,
        r.st === 'dis' ? (r.allowFy || 'When paid') : r.st === 'allow' ? R.fy : '', r.interest || '', r.why || '', r.src || ''];
    }));
    var T = R.tot;
    var sum = [['MSME 45-day check: amounts payable to micro and small enterprises', ''], [who || '', ''], ['Tax year', R.fy + ' (' + R.start + ' to ' + R.end + ')'], ['Checked as on', R.asOn],
      ['Amounts taken', R.gst === 'excl' ? 'Value without GST where the file gives it (GST credit taken)' : 'Bill value with GST'], ['', ''],
      ['Not allowed in ' + R.fy + ' (paid late after the year end, or unpaid past the last day)', T.dis], ['Allowed in ' + R.fy + ' (bills of earlier years paid late in this year)', T.allow],
      ['Paid late within the same year (no change to the deduction)', T.late], ['Unpaid on ' + R.asOn + ', last day still ahead', T.watch], ['Earlier year bills still unpaid', T.unpaidOld],
      ['Bills of suppliers with no MSME type set (not checked)', T.unk], ['Opening balances of micro and small suppliers (not checked)', T.open], ['Bills of traders (left out)', T.trader],
      ['Payments taken as advances (no open bill)', T.adv]].concat(T.interest ? [['Interest estimate under section 16 of the MSMED Act', T.interest]] : []).concat([['', ''],
      ['Rule', 'Section 37(1) and 37(2)(g) of the Income-tax Act, 2025 (section 43B(h) of the Income-tax Act, 1961): a sum payable to a micro or small enterprise beyond the time limit of section 15 of the MSMED Act, 2006 is allowed only in the tax year in which it is actually paid; section 37(3) (payment by the return due date) does not apply to it. Read on ' + SRC + ' on 28 November 2026.'],
      ['Time limit', 'Section 15 of the MSMED Act: the day agreed in writing, never more than 45 days from the day of acceptance; 15 days when nothing is agreed in writing. The bill date is used where the file has no date of acceptance.'],
      ['How payments are matched', 'A payment that names a bill settles that bill; the rest settles the oldest open bill of the supplier first. Purchase returns and debit notes lower the bill and are not payments.'],
      ['Please note', 'Worked out in your browser from your own files, for checking. It is not tax advice. Your tax auditor decides what is reported and disallowed. Interest paid under section 16 of the MSMED Act is not allowed as a deduction (section 23 of that Act).']]);
    var sups = [['Supplier', 'MSME type', 'Udyam no.', 'Days agreed in writing', 'Trader', 'Bills in the file', 'Bill value']].concat(R.sups.map(function (x) { return [x.name, x.size, x.udyam || '', x.ag || '', x.trader ? 'Yes' : '', x.bills, x.amt]; }));
    return [['Summary', sum, [70, 60]], ['Bill-wise list', list, [28, 10, 22, 14, 11, 11, 8, 12, 11, 12, 12, 14, 8, 30, 16, 10, 14, 60, 24]], ['Suppliers', sups, [30, 10, 22, 10, 8, 10, 14]]];
  }

  /* ---------- sample files (made up; clearly marked SAMPLE) ---------- */
  function sample() {
    return {
      purchases: [['SAMPLE purchase register (made-up data)', '', '', '', '', ''], ['Supplier', 'Bill No', 'Bill Date', 'Date of acceptance', 'Taxable Value', 'Bill Amount'],
        ['Sharma Steel Works', 'SSW/1012', '05-01-2026', '', '100000', '118000'], ['Sharma Steel Works', 'SSW/1077', '12-03-2026', '15-03-2026', '50000', '59000'],
        ['Gupta Packaging', 'GP-88', '20-02-2026', '', '20000', '23600'], ['Gupta Packaging', 'GP-95', '25-03-2026', '', '30000', '35400'],
        ['Kaur Electricals', 'KE/451', '02-03-2026', '', '40000', '47200'], ['Big Metals Ltd', 'BML-7781', '10-03-2026', '', '200000', '236000'],
        ['Mehta Traders', 'MT/22', '15-03-2026', '', '10000', '11800'], ['Gupta Packaging', 'GP-61', '28-12-2025', '', '15000', '17700']],
      payments: [['Date', 'Party', 'Amount', 'Against Bill', 'Voucher No'],
        ['15-02-2026', 'Sharma Steel Works', '118000', 'SSW/1012', 'P-301'], ['10-03-2026', 'Gupta Packaging', '17700', 'GP-61', 'P-322'],
        ['05-04-2026', 'Gupta Packaging', '23600', 'GP-88', 'P-401'], ['20-04-2026', 'Sharma Steel Works', '59000', 'SSW/1077', 'P-409'],
        ['28-04-2026', 'Kaur Electricals', '47200', '', 'P-415'], ['05-05-2026', 'Big Metals Ltd', '236000', 'BML-7781', 'P-420']],
      suppliers: [['Supplier', 'MSME type', 'Udyam No', 'Credit days agreed', 'Major activity'],
        ['Sharma Steel Works', 'Micro', 'UDYAM-PB-08-0012345', '45', 'Manufacturing'], ['Gupta Packaging', 'Small', 'UDYAM-PB-08-0054321', '', 'Manufacturing'],
        ['Kaur Electricals', 'Micro', 'UDYAM-PB-07-0098765', '30', 'Services'], ['Big Metals Ltd', 'Medium', 'UDYAM-HR-05-0011223', '', 'Manufacturing'],
        ['Mehta Traders', 'Micro', 'UDYAM-PB-08-0076543', '', 'Trading']]
    };
  }

  var API = { AS_OF: AS_OF, SRC: SRC, COLS: COLS, ST: ST, skey: skey, nkey: nkey, size: size, classify: classify, rowsOf: rowsOf, blank: blank, fromTally: fromTally, fromBusy: fromBusy, suppliers: suppliers,
    check: check, guessFy: guessFy, sheets: sheets, sample: sample, unmatched: unmatched };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else G.NSM43 = API;
})(typeof window !== 'undefined' ? window : globalThis);
