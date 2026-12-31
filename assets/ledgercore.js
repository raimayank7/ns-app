/* NSLedTds: a party's ledger (the account of one party, printed from Tally, Busy, Marg or any software, as a PDF, Excel or CSV) -> the TDS
   that should have been deducted and the TCS that should have been collected on it, month by month or for the year
   (tds.niveshsahayak.in, "Party ledger TDS and TCS check", owner 17 Dec 2026). Pure, no screen: the page (ledgertds.js) and Node
   (scripts/test_ledgertds.js) use it.

   Reading (reused, not rebuilt):
   - Excel / CSV: the ledger reader of the bank reconciliation tool (NSReco.ledgerRows, brecocore.js): opening balance, closing balance,
     Tally's narration line under the entry, "Closing Balance", "Current Total" and "Carried Over" lines left out.
   - PDF: the words PDF.js gives, put into lines by NSBank.pdfLines (bankcore.js); pdfRows() below turns those lines into the same rows of
     cells (a ledger heading is "Date / Particulars / Vch Type / Vch No. / Debit / Credit / Balance", not a bank's). Scanned PDFs have no
     text and cannot be read.
   Working out (reused, not rebuilt): every amount that becomes taxable goes through NSTdsFile.check (tdsfile.js), so the rates, the
   thresholds per party per section per tax year, the catch-up of earlier bills, the no-PAN rate and the purchase-of-goods rule are exactly
   those of the TDS check from a payments sheet (tdscore.js, Income-tax Act, 2025 s.393 and s.397, Tax Year 2026-27).

   The rule that the same amount is never taxed twice: TDS (and TCS on the goods of s.394(1) Sl. 1 to 5) is due at the time of credit
   to the party's account or of payment, whichever is earlier. So a bill and the payment that settles it make ONE taxable amount: the
   amount that becomes taxable on a date is the rise in the larger of (bills so far) and (payments so far). A payment before the bill
   (an advance) is taxed when paid; the bill that later settles it adds nothing. A debit or credit note that reduces the bills lowers the
   bills so far, so the next bills are taxed only once they pass it again. The balance carried from last year is not taxed again.
   GST: TDS is worked out on the amount without GST when GST is shown separately on the bill (CBDT Circular 23/2017). A ledger shows bills
   with GST, so the user says the GST rate and the amounts are divided by (1 + rate). TCS is worked out on the amount with GST.

   Designed & Developed by: Nivesh Sahayak (https://www.niveshsahayak.in/) */
(function (G) {
  'use strict';
  var T = G.NSTds || (typeof require === 'function' ? require('./tdscore.js') : null);
  var F = G.NSTdsFile || (typeof require === 'function' ? require('./tdsfile.js') : null);
  var R = G.NSReco || (typeof require === 'function' ? require('./brecocore.js') : null);
  var TP = G.NSTpl || (typeof require === 'function' ? require('./tplcore.js') : null);
  function r2(n) { return Math.round((+n + Number.EPSILON) * 100) / 100; }
  function s(v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); }
  function key(v) { return s(v).toLowerCase(); }
  var L = {};

  /* ---------- TCS: the s.394(1) Table goods and services a ledger can show (same table as the bill makers, docs.js TCS_NATURE) ----------
     [id, label, rate %, Sl. No., words that suggest it]. Rates: Income-tax Act 2025 s.394(1) Table as amended by the Finance Act 2026.
     Sl. 1 to 5: collected at the time of debiting the buyer or of receipt, whichever is earlier; none when the buyer gives the s.394(2)
     declaration (Form No. 127: goods for manufacturing, processing or producing, not trading). Sl. 6(a): a motor vehicle of value over
     Rs 10 lakh, on that sale. There is no TCS on the sale of other goods in the 2025 Act (old 206C(1H) went on 1 April 2025). */
  L.TCS = [
    ['liq', 'Alcoholic liquor for human consumption', 2, '1', /liquor|whisky|whiskey|\brum\b|vodka|\bgin\b|brandy|\bbeer\b|\bwine\b/],
    ['tendu', 'Tendu leaves', 2, '2', /tendu/],
    ['timber', 'Timber or other forest produce', 2, '3', /timber|forest produce/],
    ['scrap', 'Scrap', 2, '4', /scrap/],
    ['coal', 'Coal, lignite or iron ore', 2, '5', /\bcoal\b|lignite|iron ore/],
    ['mv', 'Motor vehicle over Rs 10 lakh', 1, '6(a)', /motor vehicle|\bcar\b|\bvehicle\b/],
    ['lease', 'Parking lot, toll plaza, mine or quarry (licence or lease)', 2, '9', /parking|toll plaza|toll|quarry|\bmine\b/]];
  L.tcs = function (id) { return L.TCS.filter(function (x) { return x[0] === id; })[0] || null; };
  /* the TCS rate when the buyer has no valid PAN: twice the rate or 5%, whichever is higher, at most 20% (s.397(2)) (as books.js tcsRate) */
  L.tcsRate = function (id, pan) { var x = L.tcs(id); if (!x) return 0; return F.PAN.test(pan || '') ? x[2] : Math.min(20, Math.max(2 * x[2], 5)); };

  /* ---------- the section a line's words suggest (only a suggestion: the user confirms) ---------- */
  var SECW = [
    [/partner/, 'tp'], [/director/, 'jd'], [/technical|call ?cent|royalty|software|\bit services?\b/, 'jt'],
    [/profession|legal|audit|consult|\bca\b|retainer|doctor|architect|advocate|lawyer/, 'jp'],
    [/commission|brokerage|broker/, 'h'], [/\brent|lease rent|\blease\b/, 'rent'], [/interest/, 'a'],
    [/contract|job ?work|labour|labor|transport|freight|carriage|cartage|advertis|catering|repair|maintenance|fabricat|security|housekeep|manpower|civil|works?\b|printing/, 'c'],
    [/purchase|goods|material|stock|raw|steel|cement|sale|sales/, 'goods']];
  L.secOf = function (txt) {
    var l = key(txt);
    for (var i = 0; i < SECW.length; i++) if (SECW[i][0].test(l)) { var id = SECW[i][1]; if (id === 'rent') return /machin|plant|equipment|crane|jcb|vehicle|truck/.test(l) ? 'im' : 'il'; return id; }
    var o = T.secOf(txt); return o || '';
  };
  L.tcsOf = function (txt) { var l = key(txt); for (var i = 0; i < L.TCS.length; i++) if (L.TCS[i][4].test(l)) return L.TCS[i][0]; return ''; };

  /* ---------- PDF lines -> rows of cells ----------
     pages: [ NSBank.pdfLines(page items) , ... ] (each line { y, h, items: [{ x, x2, s }] }, top first).
     Returns { rows: [[heading names], [cells] ...], title: [text lines above the first heading] } or { rows: [], title } when no heading. */
  var MONEY = /^\(?-?[\d,]+\.\d{1,2}\)?\s*(dr|cr)?\.?$/i, DR = /^(dr|cr)\.?$/i;
  var HW = /^(date|dated|particulars|account|description|details|narration|vch|vou|voucher|type|ref|bill|debit|credit|dr\b|cr\b|balance|amount|chq|cheque|no\b|sl|s\.? ?no)/i;
  function looksHead(items) {
    var t = items.map(function (i) { return i.s; }).join(' | ').toLowerCase(), n = 0;
    items.forEach(function (i) { if (HW.test(i.s)) n++; });
    return /\bdate\b|\bdated\b/.test(t) && /(debit|credit|\bdr\b|\bcr\b|amount|balance)/.test(t) && n >= 3 && !items.some(function (i) { return MONEY.test(i.s); });
  }
  var JUNK = /^(page\s*\d|continued|contd|\(contd|cont\.?d|printed on|print date|software by|.*page \d+ of \d+)/i;
  L.pdfRows = function (pages) {
    var refc = 0, all = [], title = [], cols = null, out = [], cur = null, lastPage = -1, inBody = false;
    (pages || []).forEach(function (ls, p) { ls.forEach(function (l) { l.page = p; all.push(l); }); });
    /* the heading may run over two lines ("Vch" / "Type", "Debit" / "(Rs.)"): the next line close under it, with no amounts and no date */
    function headCols(i) {
      var ls = [all[i]];
      if (all[i + 1] && all[i + 1].page === all[i].page && all[i].y - all[i + 1].y <= Math.max(12, all[i].h * 1.8) && !all[i + 1].items.some(function (it) { return MONEY.test(it.s) || TP.date(it.s); })) ls.push(all[i + 1]);
      var c = all[i].items.map(function (it) { return { x: it.x, x2: it.x2, s: it.s }; });
      if (ls[1]) ls[1].items.forEach(function (it) {
        var m = (it.x + it.x2) / 2, best = null, d = 1e9;
        c.forEach(function (k) { var dd = Math.abs(m - (k.x + k.x2) / 2); if (dd < d) { d = dd; best = k; } });
        if (best && d < 40) { best.s += ' ' + it.s; best.x = Math.min(best.x, it.x); best.x2 = Math.max(best.x2, it.x2); }
        else c.push({ x: it.x, x2: it.x2, s: it.s });
      });
      c.sort(function (a, b) { return a.x - b.x; });
      /* a typewriter-style PDF (Busy, Courier) gives every heading word apart: "Debit" "(Rs.)", "Vch/Bill" "No". Words a space apart belong
         to one column unless the next one starts a column of its own */
      var START = /^(date|dated|particulars|account|description|details|narration|debit|credit|balance|amount|type|vch|vou|voucher|dr\b|cr\b)/i, h = all[i].h || 9, m2 = [];
      c.forEach(function (k) { var p = m2[m2.length - 1]; if (p && k.x - p.x2 < Math.max(4, h * 0.8) && (!START.test(k.s) || /\b(vch|vou|voucher)\.?$/i.test(p.s))) { p.s += ' ' + k.s; p.x2 = Math.max(p.x2, k.x2); } else m2.push(k); });
      return { cols: m2, n: ls.length };
    }
    function pcol() { var pc = cols.findIndex(function (k) { return /particular|account|description|details|narration/i.test(k.s); }); return pc < 0 ? 1 : pc; }
    function numCol(k) { return /debit|credit|\bdr\b|\bcr\b|amount|balance|\brs\b/i.test(k.s); }
    function place(items) {
      var row = cols.map(function () { return ''; }); row.push('');
      items.forEach(function (it) {
        var j = -1;
        if (MONEY.test(it.s)) {   /* amounts are right-aligned: the money column whose right edge is nearest */
          var d = 1e9; cols.forEach(function (k, n) { if (!numCol(k)) return; var dd = Math.abs(it.x2 - k.x2); if (dd < d) { d = dd; j = n; } });
        } else if (DR.test(it.s)) {   /* a lone "Dr" / "Cr" next to the balance */
          var e = 1e9; cols.forEach(function (k, n) { if (!numCol(k)) return; var dd = Math.abs(it.x - k.x2); if (dd < e) { e = dd; j = n; } });
        }
        if (j < 0 && /^(to|by)$/i.test(it.s)) j = pcol();
        if (j < 0) {   /* text: the column whose span (from its heading to the next heading) holds most of the piece */
          var best = -1, ov = -1;
          cols.forEach(function (k, n) { var a = n ? k.x - 2 : -1e9, b = n < cols.length - 1 ? cols[n + 1].x - 2 : 1e9, o2 = Math.min(it.x2, b) - Math.max(it.x, a); if (o2 > ov) { ov = o2; best = n; } });
          j = best < 0 ? 0 : best;
        }
        row[j] = row[j] ? row[j] + ' ' + it.s : it.s;
      });
      return row;
    }
    for (var i = 0; i < all.length; i++) {
      var l = all[i], txt = l.items.map(function (x) { return x.s; }).join(' ');
      if (l.page !== lastPage) { lastPage = l.page; inBody = false; }
      if (looksHead(l.items)) {
        var hc = headCols(i);
        if (!cols) { cols = hc.cols; refc = cols.length; out.push(cols.map(function (k) { return k.s; }).concat(['Bill ref'])); }
        i += hc.n - 1; inBody = true; cur = null; continue;
      }
      if (!cols) { if (txt) title.push(txt); continue; }
      if (!inBody) {   /* a later page: the title printed again above its heading; a page with no heading starts its body at once */
        var hasHead = false; for (var j = i; j < all.length && all[j].page === l.page; j++) if (looksHead(all[j].items)) { hasHead = true; break; }
        if (hasHead) continue; inBody = true;
      }
      if (JUNK.test(txt)) continue;
      /* Tally's bill-wise lines under an entry ("New Ref GST-00441 45 Days 62,580.00 Cr", "Agst Ref ..."): not entries; their bill numbers
         go into the entry's Ref cell (the Agst Ref of a TDS journal is the bill it was cut on) */
      var bw = /^(new ref|agst ref|against ref|advance|on account)\b\s*(.*)$/i.exec(txt);
      if (bw && cur) { var no = (/^([^|\s]+)/.exec(bw[2].replace(/^[:\s]+/, '')) || [])[1] || ''; if (!/^(advance|on account)$/i.test(bw[1]) && no && !/^\d[\d,]*\.\d{2}$/.test(no)) cur[refc] = cur[refc] ? cur[refc] + ', ' + no : no; continue; }
      var row = place(l.items), hasAmt = l.items.some(function (x) { return MONEY.test(x.s); }), hasDate = !!TP.date(row[0]) || l.items.some(function (x, n) { return n === 0 && !!TP.date(x.s); });
      if (hasDate || hasAmt || /opening|closing|total|carried|brought/i.test(txt) || !cur) { cur = row; out.push(row); }
      else {   /* text alone under an entry: its narration (Tally prints it on the line below); the ledger reader joins it to the entry */
        var pc = cols.findIndex(function (k) { return /particular|account|description|details|narration/i.test(k.s); }); if (pc < 0) pc = 1;
        var nr = cols.map(function () { return ''; }); nr.push(''); nr[pc] = txt; out.push(nr);
      }
    }
    return { rows: cols ? out : [], title: title };
  };

  /* ---------- the heading of a ledger sheet ---------- */
  var HMAP = [['date', /^(date|dated|vch date|voucher date|doc date|bill date|txn date|entry date|dt)\b/],
    ['party', /^(particulars|account|account name|ledger|description|details|name|party)\b/],
    ['vtype', /^(vch|vou|voucher|v\.?)\s*\.?\s*type|^type\b|^vch\/bill type/], ['vno', /^(vch|vou|voucher|v\.?)\s*\.?\s*no|^bill no|^vch\/bill no|^doc no|^ref no|^inv(oice)? no/],
    ['narr', /^(narration|remarks|notes)/], ['ref', /^(bill ref|agst ref|against ref|bill no|ref no|reference)\b/], ['drcr', /^(dr\s*\/\s*cr|cr\s*\/\s*dr|side)$/], ['dr', /^(debit|dr\b|dr\.|debit amount|debit \(?rs)/], ['cr', /^(credit|cr\b|cr\.|credit amount|credit \(?rs)/],
    ['amt', /^amount/], ['bal', /^(balance|running balance|closing)/]];
  L.mapHead = function (cells) {
    var m = {}, n = 0;
    (cells || []).forEach(function (c, i) { var t = key(c).replace(/[()₹]/g, '').replace(/\brs\.?\s*/g, '').trim(); if (!t) return; for (var j = 0; j < HMAP.length; j++) if (HMAP[j][1].test(t) && !(HMAP[j][0] in m)) { m[HMAP[j][0]] = i; n++; break; } });
    if (!('date' in m) || !('dr' in m || 'cr' in m || 'amt' in m)) return null;
    m._n = n; return m;
  };
  L.findHead = function (rows) {
    for (var r = 0; r < Math.min((rows || []).length, 60); r++) { var m = L.mapHead(rows[r]); if (m && m._n >= 3) { delete m._n; return { row: r, map: m }; } }
    return null;
  };

  /* ---------- the party, PAN and period from the lines above the heading ---------- */
  L.titleInfo = function (lines) {
    /* party = the account the ledger is of (the line before "Ledger Account", or "Ledger Account of X"); company = the books' owner (the
       first line). A PAN or GSTIN printed above the party's line belongs to the company, on or under it to the party. */
    var o = { party: '', pan: '', partyPan: '', companyPan: '', from: '', to: '', company: '' }, t = (lines || []).map(s).filter(Boolean), pl = -1;
    t.forEach(function (x, i) {
      var m;
      if (!o.from && (m = /(\d{1,2}[-\/. ][A-Za-z0-9]{1,9}[-\/. ]\d{2,4})\s*(?:to|-|–)\s*(\d{1,2}[-\/. ][A-Za-z0-9]{1,9}[-\/. ]\d{2,4})/i.exec(x))) { o.from = TP.date(m[1]); o.to = TP.date(m[2]); }
      if (pl < 0 && /^(ledger account|ledger|account ledger|ledger vouchers|party ledger|statement of account)$/i.test(x) && i > 0) { o.party = t[i - 1]; pl = i - 1; }
      if (pl < 0 && (m = /^(?:ledger account|ledger|account|a\/c|party|statement of account|ledger vouchers)\s*(?:of|for|:|-|–)\s*(.+?)(?:\s+(?:from|for the period|period)\b.*)?$/i.exec(x))) { o.party = m[1]; pl = i; }
    });
    t.forEach(function (x, i) {
      var m = /\b([A-Z]{5}\d{4}[A-Z])\b/.exec(x), g = /\b\d{2}([A-Z]{5}\d{4}[A-Z])[0-9A-Z]{3}\b/.exec(x), p = g ? g[1] : m && /pan|gst/i.test(x) ? m[1] : '';
      if (!p) return;
      if (pl >= 0 && i >= pl) { if (!o.partyPan) o.partyPan = p; } else if (!o.companyPan) o.companyPan = p;
    });
    o.pan = o.partyPan;
    if (t.length) o.company = s((t[0] === o.party ? '' : t[0]).replace(/\s*[(\[]?\s*\b(pan|gstin)\b.*$/i, ''));
    o.party = s(o.party.replace(/\s*[(\[]?\s*\b(pan|gstin)\b.*$/i, '').replace(/[:\-–(]+$/, ''));
    return o;
  };

  /* ---------- the ledger itself ----------
     rows: rows of cells (sheet or pdfRows), title: lines above the heading. Returns { lines, opening, closing, info, head, skipped, bad }
     lines: [{ id, row, date, party (particulars), vtype, vno, narr, dr, cr, bal, carried (date taken from the line above) }] */
  L.read = function (rows, title) {
    var H = L.findHead(rows);
    if (!H) return { lines: [], bad: 'nohead', info: L.titleInfo(title || []) };
    var tl = (title || []).concat(rows.slice(0, H.row).map(function (r) { return (r || []).map(s).filter(Boolean).join(' '); }));
    /* a line with amounts but no date takes the date of the line above (some software prints the date once a day) */
    var rr = rows.map(function (r) { return (r || []).slice(); }), last = '', lastRow = null;
    for (var i = H.row + 1; i < rr.length; i++) {
      var r = rr[i], dc = r[H.map.date], d = TP.date(dc), txt = (r || []).map(s).join(' ');
      /* Tally's bill-wise line in a sheet ("New Ref SAM-00109 45 Days 3,26,000.00 Cr"): its bill number to the entry above, the line dropped */
      var bw = !d && /^(new ref|agst ref|against ref)\s+(\S+)/i.exec(s(r[H.map.party != null ? H.map.party : 1]));
      if (bw && lastRow && !['dr', 'cr', 'amt'].some(function (k) { return H.map[k] != null && TP.amt(r[H.map[k]]).v; })) { lastRow._ref = lastRow._ref ? lastRow._ref + ', ' + bw[2] : bw[2]; rr[i] = []; continue; }
      if (d || ['dr', 'cr', 'amt'].some(function (k) { return H.map[k] != null && TP.amt(r[H.map[k]]).v; })) lastRow = r;
      if (d) { last = dc; continue; }
      var hasAmt = ['dr', 'cr', 'amt'].some(function (k) { return H.map[k] != null && TP.amt(r[H.map[k]]).v; });
      if (hasAmt && last && !/opening|closing|total|carried|brought|c\/f|b\/f/i.test(txt)) { r[H.map.date] = last; r._carried = 1; }
    }
    var x = R.ledgerRows(rr, { row: H.row, map: H.map });
    var lines = x.lines.map(function (l) { var src = rr[l.row - 1] || {}; return { id: l.id, row: l.row, date: l.date, party: l.party, vtype: l.vtype, vno: l.vno, narr: l.narr, ref: l.ref || src._ref || '', dr: l.inn, cr: l.out, bal: l.bal, carried: !!src._carried }; });
    return { lines: lines, opening: x.opening, closing: x.closing, skipped: x.skipped, head: H, info: L.titleInfo(tl) };
  };

  /* does the running balance add up? opening + debits - credits line by line against the Balance column, and the closing balance */
  L.balanceCheck = function (led) {
    var o = { ok: true, wrong: [], closingOk: null, computed: 0, hasBal: false }, b = led.opening || 0;
    var signed = (led.lines || []).some(function (l) { return l.bal != null && l.bal < 0; });
    (led.lines || []).forEach(function (l) {
      b = r2(b + l.dr - l.cr);
      if (l.bal != null) { o.hasBal = true; if (Math.abs(Math.abs(l.bal) - Math.abs(b)) > 0.5 || (Math.abs(b) > 0.5 && Math.abs(l.bal) > 0.5 && Math.sign(l.bal) !== Math.sign(b) && (signed || /dr|cr/i.test(String(l.bal))) )) { o.wrong.push({ row: l.row, date: l.date, shown: l.bal, worked: b }); b = l.bal; } }
    });
    o.computed = b;
    if (led.closing != null) o.closingOk = Math.abs(Math.abs(led.closing) - Math.abs(b)) <= 0.5;
    o.ok = !o.wrong.length && o.closingOk !== false;
    return o;
  };

  /* ---------- what each line is ----------
     opts.billSide: 'cr' when the owner of these books is the one who pays (the party's bills are credited to the party), 'dr' when the
     owner of the books sells (bills are debited). Kinds: bill (adds to the bills), note (a debit or credit note that reduces them),
     pay (a payment, which with TDS settles the bills), refund (money given back), tds (TDS deducted), tcs (TCS collected), skip. */
  var PAY = /payment|receipt|pymt|rcpt|contra|\bbank\b|\bcash\b|neft|rtgs|imps|\bupi\b|cheque|\bchq\b|transfer|\bhdfc\b|\bicici\b|\bsbi\b|\baxis\b|\bkotak\b|\bpnb\b/;
  var NOTE = /debit note|credit note|\bd\.?n\.?\b|\bc\.?n\.?\b|return|rate diff|discount|short supply|rebate/;
  /* a TDS or TCS entry: the word, or the section the books name the ledger after: "393(1)-8(ii)", "TDS 194Q", "194C", "206C(1)", "394(1)" */
  var TDSW = /\btds\b|tax deducted|\b393\s*\(|\b392\s*\(|\b19[2-4](?:-?[a-z]{1,2})?\b/;
  /* the Particulars (the other ledger) names a TDS entry; a narration only when it starts as one: "Paid after deducting TDS" or
     "invoice no 194" further along is not a deduction */
  var TDSN = /^(being\s+)?(amount\s+(of\s+)?)?(tds\b|tax deducted\b|39[23]\s*\(|19[2-4](?:-?[a-z]{1,2})?\b)/;
  function isTds(l) { return TDSW.test(key(l.party)) || TDSN.test(key(l.narr)); }
  var TCSW = /\btcs\b|tax collected|\b394\s*\(|\b206\s*-?c/;
  var GSTW = /\b(cgst|sgst|igst|utgst)\b|\b(input|output)\s+(c|s|i)?gst\b|\bgst\s+(input|output|payable|receivable)\b/;
  L.kindOf = function (l, billSide) {
    var t = key([l.party, l.vtype, l.narr].join(' ')), side = l.cr > 0 ? 'cr' : 'dr';
    var pt = key(l.party + ' ' + l.narr);
    if (TCSW.test(pt)) return 'tcs';
    if (isTds(l)) return 'tds';
    if (/opening balance|closing balance|round ?off only/.test(t)) return 'skip';
    /* a GST line of its own (Tally / Busy / Marg print the CGST, SGST or IGST of a bill on its own line when the party's account carries it) */
    if (GSTW.test(key(l.party || l.narr)) && !/purchase|sale/.test(key(l.party))) return 'gst';
    if (side === billSide) return PAY.test(t) && !/purchase|sale|invoice|bill/.test(key(l.vtype)) ? 'refund' : 'bill';
    return NOTE.test(t) ? 'note' : 'pay';
  };
  /* ---------- the TDS and TCS already deducted (owner 17 Dec 2026: "what is deducted already has to be worked out by hand") ----------
     Every entry of the ledger that is a TDS or TCS deduction, as the books name it, with no question asked: date, voucher, the section as
     written, the bill it was cut against (Tally's Agst Ref), amount. A deduction reversed (on the other side to most of them) counts minus.
     Totals by month, by quarter (Apr-Jun, Jul-Sep, Oct-Dec, Jan-Mar: the periods of the TDS statements and Form 168 / 26AS), by section, in all. */
  L.deducted = function (led) {
    var rows = (led.lines || []).map(function (l) { var t = key(l.party + ' ' + l.narr); return TCSW.test(t) ? Object.assign({ kind: 'TCS' }, l) : isTds(l) ? Object.assign({ kind: 'TDS' }, l) : null; }).filter(Boolean);
    var side = {}; rows.forEach(function (r) { var k = r.kind + (r.cr ? 'cr' : 'dr'); side[k] = (side[k] || 0) + 1; });
    rows.forEach(function (r) { var mine = r.cr ? 'cr' : 'dr', other = mine === 'cr' ? 'dr' : 'cr'; r.amt = r2(r.cr || r.dr); r.sign = (side[r.kind + mine] || 0) >= (side[r.kind + other] || 0) ? 1 : -1; r.net = r2(r.amt * r.sign);
      r.section = s(String(r.party || '').replace(/^(to|by)\s+/i, '')); r.q = T.fy(r.date).label + ' Q' + T.quarterOf(r.date); });
    function tot(f) { var by = {}; rows.forEach(function (r) { var k = f(r); var b = by[k] || (by[k] = { k: k, kind: r.kind, n: 0, amt: 0 }); b.n++; b.amt = r2(b.amt + r.net); }); return Object.keys(by).sort().map(function (k) { return by[k]; }); }
    var QN = { 1: 'Apr-Jun', 2: 'Jul-Sep', 3: 'Oct-Dec', 4: 'Jan-Mar' };
    return { rows: rows, byMonth: tot(function (r) { return r.kind + '|' + r.date.slice(0, 7); }), byQuarter: tot(function (r) { return r.kind + '|' + r.q; }).map(function (b) { b.label = QN[b.k.slice(-1)] + ' ' + b.k.split('|')[1].slice(0, 7); return b; }),
      bySection: tot(function (r) { return r.kind + '|' + r.section; }), tds: r2(rows.filter(function (r) { return r.kind === 'TDS'; }).reduce(function (a, r) { return a + r.net; }, 0)),
      tcs: r2(rows.filter(function (r) { return r.kind === 'TCS'; }).reduce(function (a, r) { return a + r.net; }, 0)) };
  };
  L.deductedSheet = function (D) {
    var rows = [['Kind', 'Date', 'Voucher type', 'Voucher no.', 'Section as written', 'Against bill', 'Amount']].concat(D.rows.map(function (r) { return [r.kind, r.date, r.vtype, r.vno, r.section, r.ref || '', r.net]; }))
      .concat([[], ['Total TDS', '', '', '', '', '', D.tds], ['Total TCS', '', '', '', '', '', D.tcs]]);
    var by = function (L2, h) { return [[h, 'Kind', 'Entries', 'Amount']].concat(L2.map(function (b) { return [b.label || b.k.split('|')[1], b.kind, b.n, b.amt]; })); };
    return [['Deducted', rows], ['By month', by(D.byMonth, 'Month')], ['By quarter', by(D.byQuarter, 'Quarter')], ['By section', by(D.bySection, 'Section as written')]];
  };
  /* who owns the books, from the voucher types: purchase bills credited to the party = the owner buys (bills on the credit side) */
  L.guessSide = function (led) {
    var cr = 0, dr = 0;
    (led.lines || []).forEach(function (l) { var t = key(l.vtype + ' ' + l.party); if (/purchase|\bpur\b|job work|expense/.test(t)) { if (l.cr) cr += l.cr; else dr += l.dr; } else if (/sale|\bsales\b|\binv\b|invoice/.test(t)) { if (l.dr) dr += l.dr; else cr += l.cr; } });
    if (cr || dr) return cr >= dr ? 'cr' : 'dr';
    /* no telling voucher types: bills are usually the larger side's many small lines; payments the round ones */
    var round = function (v) { return v % 100 === 0; }, a = { cr: 0, dr: 0 };
    (led.lines || []).forEach(function (l) { if (l.cr && !round(l.cr)) a.cr++; if (l.dr && !round(l.dr)) a.dr++; });
    return a.cr >= a.dr ? 'cr' : 'dr';
  };
  /* a key that groups lines of the same kind of entry (the other ledger named in Particulars) */
  L.groupOf = function (l) {
    var p = key(l.party).replace(/^(to|by)\s+/, '').replace(/\d[\d,./-]*/g, '').replace(/\s+/g, ' ').trim();
    return (p || key(l.vtype) || '(no particulars)').slice(0, 48);
  };

  /* ---------- GST evidence: invoice numbers matched forgivingly ----------
     no symbols or spaces, no leading zeros, a financial-year part (2026-27, 26-27, 2627, 2026) left out; the last run of digits matches
     too when the amounts agree within Re 1. Numbers looked for: the voucher number, the bill references (Tally's New Ref / Agst Ref) and
     numbers in the narration. */
  L.SRC = { ledger: "the ledger's own GST lines", '2b': 'GSTR-2B / 2A', g1: 'your GSTR-1 / sales register', nsbiz: 'your bill in NSBiz', you: 'your entry', none: 'no GST evidence: whole amount' };
  function nk(no) { return String(no || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/([A-Z])0+(?=\d)/g, '$1').replace(/^0+/, ''); }
  /* the invoice number without its financial-year part ("2026-27", "26-27", "26/27", "2627", "2026"): split into parts at symbols and
     spaces; two number parts in a row that are a year and the next year go, and so does a lone "2627" or "2026" part when other
     numbers are left (an invoice numbered just 1213 keeps its number) */
  function nky(no) {
    var P = String(no || '').toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean), yy = function (v) { return v.length === 4 ? +v.slice(2) : +v; };
    var isY = function (v) { return /^\d\d$|^20\d\d$/.test(v); }, next = function (a, b) { return isY(a) && isY(b) && yy(b) === (yy(a) + 1) % 100; };
    var out = [];
    for (var k = 0; k < P.length; k++) {
      if (k + 1 < P.length && next(P[k], P[k + 1])) { k++; continue; }
      out.push(P[k]);
    }
    var nums = function (a) { return a.filter(function (v) { return /\d/.test(v); }).length; };
    out = out.filter(function (v) { var lone = /^20\d\d$/.test(v) || /^\d{4}$/.test(v) && next(v.slice(0, 2), v.slice(2)); return !(lone && nums(out) > 1); });
    return nk(out.join('')).replace(/^0+/, '');
  }

  function lastNum(no) { var m = String(no || '').match(/(\d+)(?!.*\d)/); return m ? m[1].replace(/^0+/, '') : ''; }
  L.nky = nky;
  L.matchEvidence = function (lines, ev) {
    if (!ev || !ev.length) return;
    var byK = {}, byN = {}; ev.forEach(function (e) { var a = nky(e.no), b = lastNum(e.no); if (a) (byK[a] = byK[a] || []).push(e); if (b) (byN[b] = byN[b] || []).push(e); });
    /* a bill matches an invoice of the file, a debit or credit note a note (a rejection note carries its bill's number as Agst Ref) */
    var fits = function (e, l) { return !e.kind || (l.kind === 'note') === (e.kind !== 'inv'); };
    lines.forEach(function (l) {
      var nos = [l.vno].concat(String(l.ref || '').split(/\s*,\s*/)).concat(String(l.narr || '').match(/[A-Z0-9\/-]*\d[A-Z0-9\/-]*/gi) || []).filter(Boolean), hit = null;
      nos.some(function (n) { var c = byK[nky(n)]; if (c && nky(n).length >= 2) { hit = c.filter(function (e) { return !e.used && fits(e, l); })[0] || c.filter(function (e) { return fits(e, l); })[0] || null; } return !!hit; });
      if (!hit) nos.some(function (n) { var c = byN[lastNum(n)]; if (c && lastNum(n)) hit = c.filter(function (e) { return !e.used && fits(e, l) && Math.abs(e.total - l.amt) <= 1; })[0] || null; return !!hit; });
      if (hit) { hit.used = 1; l.ev = hit; }
    });
  };

  /* ---------- the ledger against the GST return (owner 17 Dec 2026) ----------
     src '2b': we buy, the file is our GSTR-2B / 2A (the supplier's invoices as the supplier filed them);
     src 'g1': we sell, the file is our own GSTR-1 or sales register (our invoices as we filed them).
     After L.work (which matched every bill to the file by invoice number, forgiving: symbols, spaces, leading zeros, year parts like 26-27/)
     the three lists the user asked for: bills in the ledger not in the file, invoices in the file not in the ledger (inside the ledger's
     dates, the same GSTIN), and matched bills whose amounts differ by more than Re 1. */
  L.reconcile = function (W, ev, src, info) {
    info = info || {};
    var rows = (ev || []).filter(function (e) { return e.src === src; }), from = info.from || '', to = info.to || '';
    var docs = W.lines.filter(function (l) { return l.kind === 'bill' || l.kind === 'note'; });
    var hit = docs.filter(function (l) { return l.ev && l.ev.src === src; }), used = {};
    hit.forEach(function (l) { used[rows.indexOf(l.ev)] = 1; });
    var diff = hit.map(function (l) { var tot = Math.abs(l.ev.total), d2 = r2(Math.abs(l.amt) - tot); return { line: l, ev: l.ev, ledger: l.amt, file: tot, diff: d2 }; }).filter(function (x) { return Math.abs(x.diff) > 1; });
    var notFile = docs.filter(function (l) { return !(l.ev && l.ev.src === src); });
    var notLedger = rows.filter(function (e, i) { return !used[i] && (!from || !e.date || e.date >= from) && (!to || !e.date || e.date <= to); });
    return { src: src, n: rows.length, matched: hit.length, diff: diff, notFile: notFile, notLedger: notLedger,
      amtNotFile: r2(notFile.reduce(function (a, l) { return a + l.amt; }, 0)), amtNotLedger: r2(notLedger.reduce(function (a, e) { return a + Math.abs(e.total); }, 0)) };
  };
  /* bill records from the sales register reader (NSG1File.toDocs) -> rows like the 2B reader's, for the evidence */
  L.fromDocs = function (docs) {
    return (docs || []).filter(function (d) { return !d.cancelled; }).map(function (d) {
      var tx = 0, tax = 0; (d.items || []).forEach(function (i) { var x = i._tx || {}; tx += +x.txv || 0; tax += (+x.igst || 0) + (+x.cgst || 0) + (+x.sgst || 0) + (+x.cess || 0); });
      return { gstin: String((d.buyer || {}).gstin || '').toUpperCase(), name: (d.buyer || {}).name || '', kind: d.type === 'note' ? 'cn' : 'inv', no: d.no, date: d.date, txv: r2(tx), value: d._val || r2(tx + tax), igst: 0, cgst: 0, sgst: r2(tax), cess: 0 };
    });
  };
  L.reconSheet = function (R) {
    var name = R.src === '2b' ? 'GSTR-2B' : 'GSTR-1';
    return [[name + ' check', [['Bills matched by invoice number', R.matched], ['In the ledger, not in the ' + name, R.notFile.length, R.amtNotFile], ['In the ' + name + ', not in the ledger', R.notLedger.length, R.amtNotLedger], ['Amounts differ by more than Re 1', R.diff.length], [],
      ['List', 'Date', 'Invoice / voucher', 'Amount in the ledger', 'Amount in the ' + name, 'Difference']]
      .concat(R.notFile.map(function (l) { return ['In the ledger only', l.date, (l.vno || '') + (l.ref ? ' (' + l.ref + ')' : ''), l.amt, '', '']; }))
      .concat(R.notLedger.map(function (e) { return ['In the ' + name + ' only', e.date, e.no, '', Math.abs(e.total), '']; }))
      .concat(R.diff.map(function (x) { return ['Amount differs', x.line.date, x.ev.no, x.ledger, x.file, x.diff]; }))]];
  };

  /* ---------- the working ----------
     led from read(); o = { party, pan, who ('ind' | 'oth' | ''), billSide, payer ('me' | 'party'),
     GST comes from evidence, never from a guess (owner 17 Dec 2026: "that is just assumption"), in this order, and every bill says which:
       1 'ledger'  the bill's own CGST / SGST / IGST lines in the ledger (exact);
       2 '2b'      the GSTR-2B / 2A file the user added (o.evidence rows with src '2b'), matched by invoice number;
       3 'nsbiz'   the same party's bills saved in NSBiz (o.evidence rows with src 'nsbiz'), matched the same way;
       4 'none'    no evidence: TDS on the WHOLE amount (CBDT Circular 23/2017 lets TDS leave GST out only when the invoice shows it separately);
       'you'       the user's own entry for a bill or a kind of bill (o.gstOver { lineId | 'g:' + groupKey: 'none' | rate }), shown as "your entry"
                   and never remembered as a default.
     o.evidence: [{ src, no, date, taxable, total }], o.ratesFor (date -> GST rates in use then: NS.gstRatesFor = docs.js RATE_SETS),
     sec ({ groupKey: section id | 'none' | 'goods' }), tcs ({ groupKey: tcs id | '' }), advSec (section for advances), big (payer's turnover
     over Rs 10 crore: purchase of goods is TDS under old 194Q), decl (buyer gave Form No. 127: no TCS on Sl. 1 to 5), kinds ({ lineId: kind }),
     lineSec ({ lineId: section }), asOf (date for interest on what is still short) }.
     Returns { lines (each with kind, group, sec, tcsId, base, tdsDue, tcsDue ...), tds: { due, matched }, tcs: {...}, months, years, totals, problems } */
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  L.work = function (led, o) {
    o = o || {};
    var billSide = o.billSide || 'cr', over = o.gstOver || {}, asOf = o.asOf || today(), pan = F.PAN.test(o.pan || '') ? o.pan : '';
    var secOf = function (l) { var x = (o.lineSec || {})[l.id]; if (x != null && x !== '') return x; x = (o.sec || {})[l.group]; return x == null ? '' : x; };
    var lines = (led.lines || []).map(function (l, i) {
      var k = (o.kinds || {})[l.id] || L.kindOf(l, billSide);
      return Object.assign({}, l, { i: i, kind: k, side: l.cr > 0 ? 'cr' : 'dr', amt: r2(l.cr || l.dr), group: L.groupOf(l) });
    });
    /* a payer who is an individual or HUF not under audit (not a "specified person", s.402(37)) does not deduct on contract work, fees,
       commission, rent or interest under the usual items; contract work, fees and commission together go under s.393(1) Sl. 6(ii)
       (old 194M, 2% above Rs 50 lakh a year) and rent under Sl. 2(i) (old 194-IB, 2%, above Rs 50,000 a month) */
    var SMALL = { c: 'm', jp: 'm', jt: 'm', jd: 'm', h: 'm', il: 'ib', im: 'ib', a: 'none' };
    function fit(x) { if (x === 'goods') return o.big ? 'q' : 'none'; if (o.small && SMALL[x]) return SMALL[x]; return x; }
    lines.forEach(function (l) { l.sec = fit(secOf(l)); l.tcsId = (o.tcs || {})[l.group] || ''; });
    /* GST lines of the ledger belong to the bill with the same voucher number, else to the bill just above them on the same date */
    var lastBill = null;
    lines.forEach(function (l) {
      if (l.kind === 'bill') { lastBill = l; return; }
      if (l.kind !== 'gst') return;
      var b = l.vno ? lines.filter(function (x) { return x.kind === 'bill' && x.vno === l.vno && x.date === l.date; })[0] : null;
      if (!b && lastBill && lastBill.date === l.date) b = lastBill;
      if (b) { b.gstShown = true; b.gstAmt = r2((b.gstAmt || 0) + (l.side === b.side ? l.amt : -l.amt)); l.of = b.id; }
    });
    L.matchEvidence(lines.filter(function (l) { return l.kind === 'bill' || l.kind === 'note'; }), o.evidence || []);
    /* where the GST of each bill comes from, and the factor that takes it out of the bill's amount */
    lines.forEach(function (l) {
      if (l.kind !== 'bill' && l.kind !== 'note') return;
      var v = over[l.id] != null && over[l.id] !== '' ? over[l.id] : over['g:' + l.group];
      if (v != null && v !== '') { l.gstSrc = 'you'; l.gstF = v === 'none' ? 1 : 1 + (+v) / 100; l.gstRate = v; if (v !== 'none' && o.ratesFor && o.ratesFor(l.date).indexOf(+v) < 0) l.gstOff = true; }
      else if (l.gstShown) { l.gstSrc = 'ledger'; l.gstF = 1; }
      else if (l.ev && l.ev.taxable > 0 && l.ev.total > 0) { l.gstSrc = l.ev.src; l.gstF = l.ev.total / l.ev.taxable; }
      else { l.gstSrc = 'none'; l.gstF = 1; }
    });
    function factor(l) { return l.gstF || 1; }
    var bigG = null, amtG = {}; lines.forEach(function (l) { if (l.kind === 'bill') amtG[l.group] = (amtG[l.group] || 0) + l.amt; });
    Object.keys(amtG).forEach(function (k) { if (!bigG || amtG[k] > amtG[bigG]) bigG = k; });
    var order = lines.slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : a.i - b.i; });
    /* opening balance on the bill side = bills of last year still to be paid (already taxed); on the other side = an advance already taxed */
    var op = led.opening || 0, opBill = billSide === 'cr' ? Math.max(0, -op) : Math.max(0, op), opPaid = billSide === 'cr' ? Math.max(0, op) : Math.max(0, -op);
    var cumB = opBill, cumP = opPaid, top = Math.max(cumB, cumP), rows = [], adv = fit(o.advSec || '');
    order.forEach(function (l) {
      l.base = 0;
      if (l.kind === 'bill') cumB = r2(cumB + l.amt);
      else if (l.kind === 'note') cumB = r2(cumB - l.amt);
      else if (l.kind === 'pay') cumP = r2(cumP + l.amt);
      else if (l.kind === 'refund') cumP = r2(cumP - l.amt);
      else if (l.kind === 'tds' || l.kind === 'tcs' || l.kind === 'gst') { if (l.side === billSide) cumB = r2(cumB + l.amt); else cumP = r2(cumP + l.amt); }   /* TCS or GST charged on a bill is owed with it; TDS cut settles it */
      else return;
      var nt = Math.max(cumB, cumP), inc = r2(nt - top);
      if (inc > 0.004 && (l.kind === 'tds' || l.kind === 'tcs' || l.kind === 'gst')) { top = nt; return; }
      if (inc > 0.004) {
        top = nt;
        l.taxed = inc; l.advance = l.kind !== 'bill';
        var sec = l.kind === 'bill' ? l.sec : adv;
        if (l.kind !== 'bill') l.sec = sec;
        var f = l.kind === 'bill' ? factor(l) : 1;   /* an advance: on the whole amount paid (no invoice yet shows GST separately) */
        if (sec && sec !== 'none' && T.sec(sec)) { l.base = r2(inc / f); rows.push({ r: l.row, sheet: 'Ledger', party: o.party || 'Party', pan: pan, secTxt: sec, dtype: o.who || '', dateTxt: l.date, date: l.date, amt: l.base, amtTxt: String(l.base), tds: null, rate: null, ded: '', bsr: '', chsr: '', chdate: '', chdateTxt: '', ldc: '', ref: l.vno, _id: l.id }); }
      }
    });
    /* TDS due: the same check as a payments sheet */
    var res = rows.length ? F.check(rows, { today: asOf }) : { rows: [], good: [] }, byId = {};
    res.rows.forEach(function (r) { byId[r._id] = r; });
    lines.forEach(function (l) { var r = byId[l.id]; if (!r) { l.tdsDue = 0; return; } l.tdsDue = r.due || 0; l.tdsRate = r.dueRate || 0; l.tdsBase = r.dueBase || 0; l.catchup = !!r.catchup; l.below = r.why || ''; l.oldAct = r.date < '2026-04-01'; l.nopan = !!r.nopan; });
    /* TCS due: on the goods and services of the s.394(1) Table, on the bill amount with GST */
    lines.forEach(function (l) {
      l.tcsDue = 0; if (!l.tcsId || l.kind !== 'bill') return;
      var x = L.tcs(l.tcsId); if (!x) return;
      if (o.decl && /^[1-5]$/.test(x[3])) { l.tcsWhy = 'decl'; return; }
      if (l.tcsId === 'mv' && l.amt <= 1000000) { l.tcsWhy = 'below'; return; }
      l.tcsRate = L.tcsRate(l.tcsId, pan); l.tcsDue = Math.round((l.amt + (l.gstAmt || 0)) * l.tcsRate / 100 + 1e-9);
    });
    /* notes after a TCS bill: TCS on the net amount (a return of scrap takes its TCS back) */
    order.forEach(function (l) { if (l.kind === 'note' && l.tcsId && L.tcs(l.tcsId) && !(o.decl && /^[1-5]$/.test(L.tcs(l.tcsId)[3]))) { l.tcsRate = L.tcsRate(l.tcsId, pan); l.tcsDue = -Math.round(l.amt * l.tcsRate / 100 + 1e-9); } });

    /* a reversed deduction (a TDS line on the bills' side, a TCS line on the other side) takes the earlier entry back: the one of the same
       amount first, else the latest ones; what was entered again later keeps its own date */
    function netted(kind, plus) {
      var got = [], back = [];
      order.forEach(function (l) { if (l.kind === kind) ((l.side === billSide) === plus ? got : back).push({ id: l.id, date: l.date, amt: l.amt, i: l.i }); });
      back.forEach(function (b) {
        var before = got.filter(function (g) { return g.amt > 0.004 && g.date <= b.date; }).reverse();
        var same = before.filter(function (g) { return Math.abs(g.amt - b.amt) <= 0.004; })[0], left = b.amt;
        (same ? [same] : before.concat(got.filter(function (g) { return g.date > b.date; }))).forEach(function (g) { var t = Math.min(g.amt, left); g.amt = r2(g.amt - t); left = r2(left - t); });
      });
      return got.filter(function (g) { return g.amt > 0.004; }).map(function (g) { return { id: g.id, date: g.date, amt: g.amt }; });
    }
    var tds = L.match(order.filter(function (l) { return l.tdsDue > 0; }).map(function (l) { return { id: l.id, date: l.date, amt: l.tdsDue, sec: l.sec }; }),
      netted('tds', false), asOf, 1);
    var tcs = L.match(order.filter(function (l) { return l.tcsDue > 0; }).map(function (l) { return { id: l.id, date: l.date, amt: l.tcsDue, sec: l.tcsId }; }),
      netted('tcs', true).concat(order.filter(function (l) { return l.tcsDue < 0; }).map(function (l) { return { id: l.id, date: l.date, amt: -l.tcsDue, note: 1 }; })), asOf, 1);
    var out = { lines: lines, order: order, tds: tds, tcs: tcs, asOf: asOf, billSide: billSide, payer: o.payer || (billSide === 'cr' ? 'owner' : 'party') };
    out.totals = {
      taxed: r2(order.reduce(function (a, l) { return a + (l.taxed || 0); }, 0)), base: r2(order.reduce(function (a, l) { return a + (l.base || 0); }, 0)),
      tdsDue: tds.due, tdsIn: tds.got, tdsShort: tds.short, tdsExcess: tds.excess, tdsInt: tds.int,
      tcsDue: tcs.due, tcsIn: tcs.got, tcsShort: tcs.short, tcsExcess: tcs.excess, tcsInt: tcs.int,
      bills: r2(lines.filter(function (l) { return l.kind === 'bill'; }).reduce(function (a, l) { return a + l.amt; }, 0)),
      paid: r2(lines.filter(function (l) { return l.kind === 'pay'; }).reduce(function (a, l) { return a + l.amt; }, 0)) };
    out.problems = L.problems(out, o);
    return out;
  };

  /* what was due against what the ledger shows, oldest first. due: [{ id, date, amt, sec }], got: [{ id, date, amt }].
     Interest (s.398(3)(a), for TDS and TCS alike: 1% a month or part of a month from the date it was deductible or collectible to the
     date it was deducted or collected; read in the Act's text on incometaxindia.gov.in, 17 Dec 2026): late = the part that shows in the ledger after its date, short = the part that never
     shows, to opts asOf. Returns { rows: [{ dueId, gotId, date, on, amt, months, int, sec }], short, excess, due, got, int } */
  L.match = function (due, got, asOf, pct) {
    var D = due.map(function (d) { return Object.assign({ left: d.amt }, d); }), rows = [], ex = 0;
    function pay(d, g, take) { var mo = g.date > d.date ? T.monthsPart(d.date, g.date) : 0; d.left = r2(d.left - take); rows.push({ dueId: d.id, gotId: g.id, date: d.date, on: g.date, amt: take, months: mo, int: g.note ? 0 : Math.round(take * pct / 100 * mo + 1e-9), sec: d.sec, note: !!g.note }); }
    /* first: a TDS line of the same amount as one bill's TDS (within Re 1), the latest such bill on or before it */
    got = got.map(function (g) { return Object.assign({}, g); });
    got.forEach(function (g) {
      var best = null; D.forEach(function (d) { if (Math.abs(d.left - g.amt) <= 1 && d.left === d.amt && d.date <= g.date && (!best || d.date > best.date)) best = d; });
      if (best) { pay(best, g, best.left); g.done = 1; }
    });
    got.filter(function (g) { return !g.done; }).slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }).forEach(function (g) {
      var left = g.amt;
      for (var i = 0; i < D.length && left > 0.004; i++) {
        var d = D[i]; if (d.left <= 0.004) continue;
        var take = r2(Math.min(d.left, left)); left = r2(left - take); pay(d, g, take);
      }
      if (left > 0.004) ex = r2(ex + left);
    });
    D.forEach(function (d) { if (d.left > 0.004) { var mo = asOf > d.date ? T.monthsPart(d.date, asOf) : 0; rows.push({ dueId: d.id, gotId: '', date: d.date, on: '', amt: d.left, months: mo, int: Math.round(d.left * pct / 100 * mo + 1e-9), sec: d.sec, short: true }); } });
    var sum = function (f) { return r2(rows.filter(f).reduce(function (a, r) { return a + r.amt; }, 0)); };
    return { rows: rows, due: r2(due.reduce(function (a, d) { return a + d.amt; }, 0)), got: r2(got.filter(function (g) { return !g.note; }).reduce(function (a, g) { return a + g.amt; }, 0)),
      short: sum(function (r) { return r.short; }), excess: ex, int: r2(rows.reduce(function (a, r) { return a + r.int; }, 0)) };
  };

  /* ---------- month by month, or year by year ---------- */
  L.byPeriod = function (W, mode) {
    var by = {}, per = function (d) { return mode === 'year' ? T.fy(d).label : d.slice(0, 7); };
    function B(p) { return by[p] || (by[p] = { p: p, taxed: 0, base: 0, tdsDue: 0, tdsIn: 0, tdsLate: 0, tdsShort: 0, tdsInt: 0, tcsBase: 0, tcsDue: 0, tcsIn: 0, tcsShort: 0, tcsInt: 0, secs: {} }); }
    W.order.forEach(function (l) {
      var b = B(per(l.date));
      if (l.taxed) b.taxed = r2(b.taxed + l.taxed); if (l.base) b.base = r2(b.base + l.base);
      if (l.tdsDue) { b.tdsDue = r2(b.tdsDue + l.tdsDue); var k = l.sec; var x = b.secs[k] || (b.secs[k] = { base: 0, due: 0 }); x.base = r2(x.base + (l.tdsBase || l.base)); x.due = r2(x.due + l.tdsDue); }
      if (l.kind === 'tds') b.tdsIn = r2(b.tdsIn + (l.side === W.billSide ? -l.amt : l.amt));
      if (l.kind === 'tcs') b.tcsIn = r2(b.tcsIn + (l.side === W.billSide ? l.amt : -l.amt));
      if (l.tcsDue) { b.tcsDue = r2(b.tcsDue + l.tcsDue); b.tcsBase = r2(b.tcsBase + (l.tcsDue > 0 ? l.amt : -l.amt)); }
    });
    W.tds.rows.forEach(function (r) { var b = B(per(r.date)); if (r.short) b.tdsShort = r2(b.tdsShort + r.amt); else if (r.months) b.tdsLate = r2(b.tdsLate + r.amt); b.tdsInt = r2(b.tdsInt + r.int); });
    W.tcs.rows.forEach(function (r) { var b = B(per(r.date)); if (r.short) b.tcsShort = r2(b.tcsShort + r.amt); b.tcsInt = r2(b.tcsInt + r.int); });
    return Object.keys(by).sort().map(function (k) { return by[k]; });
  };
  /* totals per section (TDS) and per TCS item */
  L.bySection = function (W) {
    var t = {}, c = {};
    W.order.forEach(function (l) {
      if (l.tdsDue || l.base && l.sec && l.sec !== 'none') { var x = t[l.sec] || (t[l.sec] = { sec: l.sec, base: 0, due: 0, n: 0, rate: {} }); x.base = r2(x.base + (l.base || 0)); x.due = r2(x.due + (l.tdsDue || 0)); x.n++; if (l.tdsRate) x.rate[l.tdsRate] = 1; }
      if (l.tcsDue) { var y = c[l.tcsId] || (c[l.tcsId] = { id: l.tcsId, base: 0, due: 0, n: 0, rate: {} }); y.base = r2(y.base + (l.tcsDue > 0 ? l.amt : -l.amt)); y.due = r2(y.due + l.tcsDue); y.n++; y.rate[l.tcsRate] = 1; }
    });
    W.tds.rows.forEach(function (r) { var x = t[r.sec]; if (!x) return; x.got = r2((x.got || 0) + (r.short ? 0 : r.amt)); x.short = r2((x.short || 0) + (r.short ? r.amt : 0)); x.int = r2((x.int || 0) + r.int); });
    W.tcs.rows.forEach(function (r) { var y = c[r.sec]; if (!y || r.note) return; y.got = r2((y.got || 0) + (r.short ? 0 : r.amt)); y.short = r2((y.short || 0) + (r.short ? r.amt : 0)); y.int = r2((y.int || 0) + r.int); });
    return { tds: Object.keys(t).map(function (k) { return t[k]; }), tcs: Object.keys(c).map(function (k) { return c[k]; }) };
  };

  /* ---------- things to look at ---------- */
  L.problems = function (W, o) {
    var p = [];
    if (!F.PAN.test(o.pan || '')) p.push({ k: 'nopan' });
    if (W.lines.some(function (l) { return l.kind === 'bill' && !l.sec && !l.tcsId; })) p.push({ k: 'nosec', n: W.lines.filter(function (l) { return l.kind === 'bill' && !l.sec && !l.tcsId; }).length });
    var adv = W.order.filter(function (l) { return l.advance && l.taxed; }); if (adv.length) p.push({ k: 'advance', n: adv.length });
    if (W.order.some(function (l) { return l.catchup; })) p.push({ k: 'catchup' });
    if (W.order.some(function (l) { return l.oldAct && l.tdsDue; })) p.push({ k: 'oldact' });
    var late = W.tds.rows.filter(function (r) { return !r.short && r.months > 0; }); if (late.length) p.push({ k: 'late', n: late.length });
    if (W.tds.short > 0.5) p.push({ k: 'short', v: W.tds.short });
    if (W.tds.excess > 0.5) p.push({ k: 'excess', v: W.tds.excess });   /* not while bills wait for the GST answer */
    if (W.tcs.short > 0.5) p.push({ k: 'tcsshort', v: W.tcs.short });
    if (W.lines.some(function (l) { return l.sec === 'q'; })) p.push({ k: 'goods' });
    if (W.lines.some(function (l) { return l.carried; })) p.push({ k: 'carried' });
    var bills = W.lines.filter(function (l) { return l.kind === 'bill' && l.sec && l.sec !== 'none'; }), cnt = function (k) { return bills.filter(function (l) { return l.gstSrc === k; }).length; };
    if (cnt('none')) p.unshift({ k: 'gstnone', n: cnt('none') });
    if (bills.length) p.push({ k: 'gstsrc', n: bills.length, a: cnt('ledger'), b: cnt('2b') + cnt('g1'), c: cnt('nsbiz'), d: cnt('you'), e: cnt('none') });
    var off = W.lines.filter(function (l) { return l.gstOff; }); if (off.length) p.push({ k: 'gstdate', n: off.length });
    if (W.lines.some(function (l) { return l.sec === 'ib'; })) p.push({ k: 'ib' });
    if (W.lines.some(function (l) { return l.sec === 'tp'; })) p.push({ k: 'tp' });
    return p;
  };

  /* ---------- the Excel workbook (sheets for NS.xlsx.write) ---------- */
  L.sheets = function (W, led, o, mode) {
    o = o || {};
    var secName = function (id) { var x = T.sec(id); return x ? x[6] + ' (old ' + x[1] + ') ' + x[7] : id === 'none' ? 'No TDS' : ''; };
    var tcsName = function (id) { var x = L.tcs(id); return x ? 's.394(1) Sl. ' + x[3] + ' ' + x[1] : ''; };
    var P = L.byPeriod(W, mode), S = L.bySection(W), X = W.totals;
    var about = [['Party', o.party || ''], ['PAN', o.pan || '(not given: the higher rate)'], ['Period of the ledger', (led.info && led.info.from ? led.info.from + ' to ' + led.info.to : '')],
      ['Whose books', W.billSide === 'cr' ? 'Bills are on the credit side (the books of the one who pays)' : 'Bills are on the debit side (the books of the one who sells)'],
      ['Who pays', o.payer === 'party' ? 'The party pays: the party deducts TDS; you collect TCS' : 'You pay: you deduct TDS; the party collects TCS'],
      ['GST taken out of the bills', ['ledger', '2b', 'g1', 'nsbiz', 'you', 'none'].map(function (k) { var n = W.lines.filter(function (l) { return l.kind === 'bill' && l.gstSrc === k; }).length; return n ? n + ' ' + L.SRC[k] : ''; }).filter(Boolean).join('; ')], ['Interest worked out up to', W.asOf], [],
      ['TDS due', X.tdsDue], ['TDS in the ledger', X.tdsIn], ['TDS short', X.tdsShort], ['TDS more than due', X.tdsExcess], ['Interest on TDS (1% a month or part)', X.tdsInt], [],
      ['TCS due', X.tcsDue], ['TCS in the ledger', X.tcsIn], ['TCS short', X.tcsShort], ['Interest on TCS (1% a month or part)', X.tcsInt], [],
      ['How it is worked out', 'TDS and TCS are due when the amount is credited to the party or paid, whichever is earlier, so a bill and the payment that settles it are taxed once: the amount taxed on a date is the rise in the larger of the bills so far and the payments so far. TDS on the amount without GST; TCS on the amount with GST. Rates and limits of Tax Year 2026-27 (Income-tax Act, 2025 s.393, s.394, s.397, s.398) as used by the TDS check of tds.niveshsahayak.in.'],
      ['Check before you rely on it', 'This is a working to check, not advice. Section and rates come from your choices on the screen. Ask your accountant before you deposit or file.'],
      ['Made on', 'tds.niveshsahayak.in, in your browser. Designed & Developed by: Nivesh Sahayak.']];
    var per = [[mode === 'year' ? 'Tax year' : 'Month', 'Amount taxed (without GST)', 'TDS due', 'TDS in the ledger', 'TDS short', 'TDS late', 'Interest on TDS', 'TCS base', 'TCS due', 'TCS in the ledger', 'TCS short', 'Interest on TCS']]
      .concat(P.map(function (b) { return [b.p, b.base, b.tdsDue, b.tdsIn, b.tdsShort, b.tdsLate, b.tdsInt, b.tcsBase, b.tcsDue, b.tcsIn, b.tcsShort, b.tcsInt]; }));
    var sec = [['Section', 'Lines', 'Amount (without GST)', 'Rate %', 'TDS due', 'Shown in the ledger', 'Short', 'Interest']].concat(S.tds.map(function (x) { return [secName(x.sec), x.n, x.base, Object.keys(x.rate).join(', '), x.due, x.got || 0, x.short || 0, x.int || 0]; }))
      .concat([[]]).concat([['TCS item', 'Lines', 'Amount (with GST)', 'Rate %', 'TCS due', 'Shown in the ledger', 'Short', 'Interest']]).concat(S.tcs.map(function (x) { return [tcsName(x.id), x.n, x.base, Object.keys(x.rate).join(', '), x.due, x.got || 0, x.short || 0, x.int || 0]; }));
    var lines = [['Row', 'Date', 'Particulars', 'Vch type', 'Vch no.', 'Debit', 'Credit', 'Taken as', 'GST from', 'TDS section', 'Amount taxed now', 'Without GST', 'TDS rate %', 'TDS due', 'TCS item', 'TCS due', 'Note']]
      .concat(W.lines.map(function (l) { return [l.row, l.date, l.party, l.vtype, l.vno, l.dr || '', l.cr || '', l.kind, l.gstSrc ? L.SRC[l.gstSrc] + (l.gstSrc === 'you' ? ' (' + (l.gstRate === 'none' ? 'no GST' : l.gstRate + '%') + ')' : l.ev ? ' (' + l.ev.no + ')' : '') : '', secName(l.sec), l.taxed || '', l.base || '', l.tdsRate || '', l.tdsDue || '', tcsName(l.tcsId), l.tcsDue || '', [l.catchup ? 'takes the earlier bills too (limit crossed)' : '', l.advance && l.taxed ? 'paid before the bill: taxed when paid' : '', l.below ? 'below the limit' : '', l.carried ? 'date taken from the line above' : '', l.oldAct ? 'before 1 April 2026: 1961 Act' : ''].filter(Boolean).join('; ')]; }));
    var dm = [['Kind', 'Due date', 'Amount', 'Shown in the ledger on', 'Months or part', 'Interest', 'Section or item']].concat(W.tds.rows.map(function (r) { return ['TDS', r.date, r.amt, r.short ? 'not shown' : r.on, r.months, r.int, secName(r.sec)]; }))
      .concat(W.tcs.rows.filter(function (r) { return !r.note; }).map(function (r) { return ['TCS', r.date, r.amt, r.short ? 'not shown' : r.on, r.months, r.int, tcsName(r.sec)]; }));
    return [['About', about, [34, 110], 'wrap'], [mode === 'year' ? 'By year' : 'By month', per], ['By section', sec], ['Due and shown', dm], ['Ledger lines', lines]];
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = L; else G.NSLedTds = L;
})(typeof window !== 'undefined' ? window : this);
