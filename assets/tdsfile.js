/* NSTdsFile: a visitor's own payments file -> TDS checked row by row (tds.niveshsahayak.in, "Bring your own file", 28 Nov 2026). Pure, no
   screen; the page (tdsdrop.js) and Node (scripts/test_tdsfile.js) use it.

   In: rows of any Excel / CSV sheet (columns found by NSTpl.pick('tds', ...)) or a Tally XML day book (NSTallyIn.collect): payments or
   credits with party, PAN, section (old 194C, new 393(1) Sl. 6(i), the statement's 4-digit code 1024, or a word), date, amount, and if
   known the TDS deducted and the challan.
   Out per row: the TDS due by the rules of tdscore.js (NSTds: Income-tax Act, 2025 s.393, rates and thresholds of Tax Year 2026-27,
   checked 19 Nov 2026 in the gazetted Act and Rules; thresholds counted per party, per section, per tax year, the crossing payment takes
   the earlier ones too), the higher rate when the PAN is missing or not in the PAN pattern (s.397(2)(b)(i): 20%, 5% for purchase of
   goods), short or excess deduction, deposit due date (rule 218(2): 7th of the next month, 30 April for March), late deposit, interest
   (s.398(3)(a): 1% a month or part from the date deductible to the date deducted, 1.5% from deducted to paid; months counted as
   tdscore.js T.monthsPart, the way the App's TDS returns count them), a challan summary by month and section, and the quarterly
   statement in the department's Form No. 140 layout (T.statement, the same file as the App's "TDS and TCS returns").
   Not covered: salary (s.392, Form 138), non-residents (Form 144), TCS, exemptions; payments before 1 April 2026 fall under the 1961
   Act and are checked with the same rates only as a guide (flagged).
   Designed & Developed by: Nivesh Sahayak (https://www.niveshsahayak.in/) */
(function (G) {
  'use strict';
  var T = G.NSTds || (typeof require === 'function' ? require('./tdscore.js') : null);
  var TP = G.NSTpl || (typeof require === 'function' ? require('./tplcore.js') : null);
  function key(s) { return String(s || '').trim().toLowerCase().replace(/\s+/g, ' '); }
  function r2(n) { return Math.round((+n + Number.EPSILON) * 100) / 100; }
  function t(s) { return String(s == null ? '' : s).trim(); }
  var F = {};
  F.PAN = /^[A-Z]{5}\d{4}[A-Z]$/;
  F.TAN = /^[A-Z]{4}\d{5}[A-Z]$/;
  /* 4th letter of a PAN: the holder's status (incometaxindia.gov.in, "PAN" FAQs) */
  F.PANKIND = { P: 'Individual', H: 'HUF', F: 'Firm or LLP', C: 'Company', A: 'Association of persons', T: 'Trust', B: 'Body of individuals', L: 'Local authority', J: 'Artificial juridical person', G: 'Government' };

  /* ---------- the section, however it is written ---------- */
  /* statement codes of Form No. 140, Note 15 (tdscore.js T.CODES) read back to the section */
  var BYCODE = { '1023': 'c', '1024': 'c', '1026': 'jt', '1027': 'jp', '1028': 'jd', '1006': 'h', '1008': 'im', '1009': 'il', '1022': 'a', '1031': 'q', '1067': 'tp' };
  var WORDS = [
    [/partner/, 'tp'], [/director/, 'jd'], [/technical|call ?cent|royalty/, 'jt'], [/profession|legal|audit|consult|\bca\b|doctor|architect|fees?\b/, 'jp'],
    [/commission|brokerage|broker/, 'h'], [/rent/, 'rent'], [/interest/, 'a'], [/purchase of goods|goods purchase|194 ?q/, 'q'],
    [/contract|job ?work|labour|transport|freight|carriage|advertis|catering|repair|maintenance|works?\b/, 'c']];
  /* -> { id, how: 'old' | 'new' | 'code' | 'word' | 'id', check (true = guessed: ask the user to look), salary } or { id: '' } */
  F.sec = function (txt) {
    var s = t(txt); if (!s) return { id: '' };
    var l = s.toLowerCase(), u = s.toUpperCase();
    if (/\b(192|392)\b/.test(l) && !/\b393\b/.test(l) || /salary/.test(l) && !/partner/.test(l)) return { id: '', salary: true };
    if (T.sec(l) && l.length <= 2) return { id: l, how: 'id' };
    var c4 = /\b(10\d\d)\b/.exec(s); if (c4 && BYCODE[c4[1]]) return { id: BYCODE[c4[1]], how: 'code' };
    if (/194/.test(u)) { var o = T.secOf(s); if (o) return { id: o, how: 'old' }; }
    var m = /393\s*\(?\s*([13])\s*\)?[^0-9]*?(?:SL|SERIAL|S\.?\s*NO|ITEM)?\.?\s*(\d)\s*\(?\s*(i{1,3}|iv|v)?\s*\)?/i.exec(s);
    if (m) {
      var sub = m[1], n = m[2], r = (m[3] || '').toLowerCase(), w = wordsOf(l), id = '';
      if (sub === '3' && n === '7') id = 'tp';
      else if (n === '6' && r === 'i') id = 'c';
      else if (n === '6' && r === 'ii') id = 'm';
      else if (n === '6' && r === 'iii') return { id: w === 'jt' || w === 'jd' ? w : 'jp', how: 'new', check: !(w === 'jt' || w === 'jd' || w === 'jp') };
      else if (n === '1' && r === 'ii') id = 'h';
      else if (n === '2' && r === 'ii') return { id: /machin|plant|equipment/.test(l) ? 'im' : 'il', how: 'new', check: !/machin|plant|equipment|land|building|furniture|premises|office/.test(l) };
      else if (n === '2' && r === 'i') id = 'ib';
      else if (n === '5' && r === 'iii') id = 'a';
      else if (n === '8' && r === 'ii') id = 'q';
      if (id) return { id: id, how: 'new' };
    }
    var g = wordsOf(l); if (g) return { id: g, how: 'word', check: true };
    return { id: '' };
  };
  function wordsOf(l) {
    for (var i = 0; i < WORDS.length; i++) if (WORDS[i][0].test(l)) { var id = WORDS[i][1]; if (id === 'rent') return /machin|plant|equipment/.test(l) ? 'im' : 'il'; return id; }
    return '';
  }
  /* deductee type typed in the file -> 'ind' (individual or HUF: the lower rate for contractors) / 'oth' / '' (not given) */
  F.who = function (txt) {
    var l = key(txt); if (!l) return '';
    if (/association of persons|body of individuals|artificial|juridical|\baop\b|\bboi\b|\bajp\b/.test(l)) return 'oth';
    if (/individual|huf|proprietor|person|^p$|^h$/.test(l)) return 'ind';
    if (/company|firm|llp|partnership|trust|society|aop|boi|government|co-?op|local|others?|^c$|^f$/.test(l)) return 'oth';
    return '';
  };

  /* ---------- the sheet's rows -> plain rows ---------- */
  /* L = NSTpl.pick('tds', rows, saved) (or a layout chosen on the Columns screen). Returns { rows, layout } */
  F.fromSheet = function (rows, L, sheetName) {
    var objs = TP.objects(rows, L), out = [];
    objs.forEach(function (o) {
      var a = TP.amt(o.amt), td = TP.amt(o.tds);
      out.push({ r: o._r, sheet: sheetName || '', party: t(o.party), pan: t(o.pan).toUpperCase().replace(/\s+/g, ''), secTxt: t(o.sec), dtype: t(o.dtype),
        dateTxt: t(o.date), date: TP.date(o.date), amt: Math.abs(a.v), amtTxt: t(o.amt), tds: t(o.tds) === '' ? null : Math.abs(td.v), rate: t(o.rate) === '' ? null : TP.amt(o.rate).v,
        ded: TP.date(o.ded), dedTxt: t(o.ded), bsr: t(o.bsr).replace(/\D/g, ''), chsr: t(o.chsr).replace(/\D/g, ''), chdate: TP.date(o.chdate), chdateTxt: t(o.chdate), ldc: t(o.ldc), ref: t(o.ref) });
    });
    return out;
  };

  /* ---------- a Tally day book -> plain rows ----------
     M = NSTallyIn.collect(files). A TDS ledger = a ledger whose name says TDS (not TCS, not TDS receivable / TDS deducted by others).
     A deduction = a voucher that credits a TDS ledger: the party is its Sundry Creditors / Debtors line (else the voucher's party), the
     amount is what was debited to expense / purchase ledgers (not GST or other taxes, not bank or cash), else the party's debit (TDS cut
     while paying). The section comes from the TDS ledger's name ("TDS on Contract 194C"). A voucher that debits a TDS ledger and credits
     bank or cash = TDS paid: it becomes the challan date of the deductions of that ledger, oldest first. */
  F.fromTally = function (M) {
    var groups = M.groups || {}, L = M.ledgers || {};
    function top(g) { var seen = {}, k = key(g); while (k && !seen[k]) { seen[k] = 1; var p = groups[k]; if (!p || !p.parent || key(p.parent) === 'primary') return k; k = key(p.parent); } return k; }
    function kind(name) {
      var k = key(name), l = L[k], g = l ? top(l.parent) : '';
      if (/\btds\b/i.test(name) && !/\btcs\b/i.test(name) && !/receivable|recoverable|deducted by|tds on (sale|receipt|income)|advance tax/i.test(name)) return 'tds';
      if (/sundry (creditors|debtors)/.test(g)) return 'party';
      if (/bank/.test(g) || !g && /\bbank\b|a\/c ?no/i.test(name)) return 'bank';
      if (/cash/.test(g) || !g && /^cash\b/i.test(name)) return 'bank';
      if (/duties & taxes/.test(g) || /\b(c|s|i|u)gst\b|\bgst\b|cess|round ?off/i.test(name)) return 'tax';
      if (/expenses|purchase|fixed assets/.test(g)) return 'exp';
      if (!g) return 'other';
      return g === 'current liabilities' || g === 'loans (liability)' ? 'party' : 'other';
    }
    var rows = [], pays = {}, n = 0, skipped = 0;
    (M.vouchers || []).forEach(function (v, vi) {
      var f = v.f || {};
      if (/yes/i.test(f.ISCANCELLED || '') || /yes/i.test(f.ISOPTIONAL || '') || /yes/i.test(f.ISDELETED || '')) { skipped++; return; }
      var date = /^\d{8}$/.test(f.DATE || '') ? f.DATE.slice(0, 4) + '-' + f.DATE.slice(4, 6) + '-' + f.DATE.slice(6) : '';
      var lines = (v.lines || []).map(function (l) { return { name: l.name, amt: l.amt, k: kind(l.name) }; });   /* amt: + debit, - credit */
      var tdsCr = lines.filter(function (l) { return l.k === 'tds' && l.amt < 0; }), tdsDr = lines.filter(function (l) { return l.k === 'tds' && l.amt > 0; });
      if (tdsDr.length && lines.some(function (l) { return l.k === 'bank' && l.amt < 0; }) && !tdsCr.length) {
        tdsDr.forEach(function (l) { (pays[key(l.name)] = pays[key(l.name)] || []).push({ date: date, amt: r2(l.amt), left: r2(l.amt), no: f.VOUCHERNUMBER || '' }); });
        return;
      }
      if (!tdsCr.length) return;
      var tds = r2(tdsCr.reduce(function (a, l) { return a - l.amt; }, 0)), led = tdsCr[0].name;
      var party = lines.filter(function (l) { return l.k === 'party'; }).sort(function (a, b) { return a.amt - b.amt; })[0];
      var pname = party ? party.name : f.PARTYLEDGERNAME || '';
      if (!pname) { var oth = lines.filter(function (l) { return l.k === 'other' && l.amt < 0; })[0]; pname = oth ? oth.name : ''; }
      var base = r2(lines.filter(function (l) { return (l.k === 'exp' || l.k === 'other') && l.amt > 0; }).reduce(function (a, l) { return a + l.amt; }, 0));
      if (!base && party && party.amt > 0) base = r2(party.amt);
      var pl = L[key(pname)] || {};
      n++;
      rows.push({ r: n, sheet: 'Tally', vch: (f.VOUCHERTYPENAME || '') + ' ' + (f.VOUCHERNUMBER || ''), party: pname, pan: t(pl.pan).toUpperCase(), secTxt: led, dtype: pl.tdsType || '',
        dateTxt: date, date: date, amt: base, amtTxt: String(base), tds: tds, rate: null, ded: date, dedTxt: '', bsr: '', chsr: '', chdate: '', chdateTxt: '', ldc: '', ref: f.VOUCHERNUMBER || '', _led: key(led) });
    });
    /* challan dates: each TDS ledger's payments, oldest first, to its deductions oldest first */
    rows.slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }).forEach(function (r) {
      var P = (pays[r._led] || []).filter(function (p) { return p.date >= r.date && p.left >= r.tds - 0.5; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; })[0];
      if (P) { r.chdate = P.date; r.chdateTxt = P.date; r.chsr = ''; P.left = r2(P.left - r.tds); r.fromTally = 1; }
    });
    var paid = Object.keys(pays).reduce(function (a, k) { return a + pays[k].length; }, 0);
    return { rows: rows, payments: paid, skipped: skipped, company: M.company || '' };
  };

  /* ---------- the check ---------- */
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  /* rows from fromSheet / fromTally -> every row with its result, and the totals. o.today = date for "interest if paid today" */
  F.check = function (rows, o) {
    o = o || {};
    var now = o.today || today(), out = [];
    rows.forEach(function (x, i) {
      var r = Object.assign({}, x, { i: i, errs: [], warns: [] }), s = F.sec(x.secTxt);
      r.sec = s.id; r.secHow = s.how || ''; r.secCheck = !!s.check;
      if (!r.party) r.errs.push('party');
      if (!r.date) r.errs.push(r.dateTxt ? 'baddate' : 'nodate');
      if (!(r.amt > 0)) r.errs.push('noamt');
      if (s.salary) r.errs.push('salary'); else if (!s.id) r.errs.push(r.secTxt ? 'badsec' : 'nosec');
      if (r.pan && !F.PAN.test(r.pan)) r.warns.push('badpan'); else if (!r.pan) r.warns.push('nopan');
      var wf = F.who(r.dtype); r.who = wf || T.who(F.PAN.test(r.pan) ? r.pan : '', '');
      if (wf && F.PAN.test(r.pan) && wf !== T.who(r.pan, '')) r.warns.push('pantype');
      if (r.secCheck) r.warns.push('seccheck');
      if (r.date && r.date < '2026-04-01') r.warns.push('oldact');
      if (r.sec === 'ib' || r.sec === 'm') r.warns.push('form141');
      out.push(r);
    });
    /* thresholds: per party (PAN when valid, else name), section and tax year, in date order */
    var st = {};
    out.filter(function (r) { return !r.errs.length; }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : a.i - b.i; }).forEach(function (r) {
      var fy = T.fy(r.date), pk = F.PAN.test(r.pan) ? r.pan : 'n:' + key(r.party), k = pk + '|' + r.sec + '|' + fy.label, S = st[k] || (st[k] = { ytd: 0, free: 0, month: {} });
      var ym = r.date.slice(0, 7);
      var d = T.due({ sec: r.sec, pan: F.PAN.test(r.pan) ? r.pan : '', deductee: r.who, amt: r.amt, ytd: S.ytd, free: S.free, monthTotal: S.month[ym] || 0, date: r.date });
      r.fy = fy.label; r.q = T.quarterOf(r.date); r.ytdBefore = S.ytd;
      r.due = d.tds; r.dueRate = d.rate; r.dueBase = d.base; r.catchup = !!d.catchup; r.why = d.why || ''; r.nopan = !!d.nopan;
      /* 'free' = earlier payments of the year on which no TDS was due yet. Contractors (old 194C): a single bill over Rs 30,000 takes TDS on
         that bill alone; the smaller bills before it are still taken when the year's total goes over Rs 1,00,000 (the aggregate limit),
         so for them 'free' is cleared only once the year limit is crossed. */
      var crossed = r.sec !== 'c' || S.ytd + r.amt > 100000;
      S.ytd = r2(S.ytd + r.amt); S.month[ym] = r2((S.month[ym] || 0) + r.amt);
      if (d.tds > 0) { if (crossed) S.free = 0; } else S.free = r2(S.free + r.amt);
      /* what was deducted: the file's figure; none in the file = taken as the TDS due (marked) */
      r.known = r.tds != null; r.deducted = r.known ? r2(r.tds) : r.due;
      r.diff = r2(r.deducted - r.due);
      if (r.ldc) { r.warns.push('ldc'); }
      else if (r.diff < -1) r.warns.push('short'); else if (r.diff > 1) r.warns.push('excess');
      if (r.rate != null && r.deducted > 0 && r.dueRate && Math.abs(r.rate - r.dueRate) > 0.001 && !r.ldc) r.warns.push('rate');
      r.dedOn = r.ded || r.date;
      if (r.ded && r.ded > r.date && r.deducted > 0) r.warns.push('lateded');
      r.depDue = r.deducted > 0 ? T.depositDue(r.dedOn, r.sec) : '';
      r.intDed = r.ded && r.ded > r.date && r.deducted > 0 ? T.interest(Math.min(r.deducted, r.due || r.deducted), r.date, r.ded, 1) : 0;
      r.intShort = r.diff < -1 && !r.ldc ? T.interest(-r.diff, r.date, now, 1) : 0;
      if (r.deducted > 0) {
        if (!r.chdate) { r.warns.push(r.chdateTxt ? 'badchdate' : 'notpaid'); r.intDep = now > r.depDue ? T.interest(r.deducted, r.dedOn, now, 1.5) : 0; r.intDepToday = r.intDep > 0; }
        else { r.late = r.chdate > r.depDue; if (r.late) r.warns.push('latedep'); if (r.chdate < r.dedOn) r.warns.push('chbefore'); r.intDep = r.late ? T.interest(r.deducted, r.dedOn, r.chdate, 1.5) : 0; }
        if (r.chdate && (!/^\d{7}$/.test(r.bsr) || !/^\d{1,5}$/.test(r.chsr))) r.warns.push('nochallan');
      } else r.intDep = 0;
      r.interest = r2(r.intDed + r.intShort + r.intDep);
    });
    var ok = out.filter(function (r) { return !r.errs.length; }), sum = function (L, k) { return r2(L.reduce(function (a, r) { return a + (+r[k] || 0); }, 0)); };
    return { rows: out, good: ok, bad: out.filter(function (r) { return r.errs.length; }), today: now,
      totals: { rows: out.length, good: ok.length, amt: sum(ok, 'amt'), due: sum(ok, 'due'), deducted: sum(ok, 'deducted'), short: r2(ok.reduce(function (a, r) { return a + (r.diff < -1 && !r.ldc ? -r.diff : 0); }, 0)), interest: sum(ok, 'interest'),
        problems: ok.filter(function (r) { return r.warns.some(function (w) { return w !== 'oldact'; }); }).length, unknownTds: ok.filter(function (r) { return !r.known && r.due > 0; }).length } };
  };

  /* ---------- challan summary: one line per month of deduction and section ---------- */
  F.challans = function (res) {
    var by = {};
    res.good.forEach(function (r) {
      if (!(r.deducted > 0 || r.due > 0)) return;
      var ym = (r.deducted > 0 ? r.dedOn : r.date).slice(0, 7), k = ym + '|' + r.sec, b = by[k] || (by[k] = { ym: ym, sec: r.sec, n: 0, due: 0, deducted: 0, paid: 0, unpaid: 0, late: 0, interest: 0, depDue: T.depositDue(ym + '-01', r.sec), ch: {} });
      b.n++; b.due = r2(b.due + r.due); b.deducted = r2(b.deducted + r.deducted); b.interest = r2(b.interest + r.interest);
      if (r.chdate) { b.paid = r2(b.paid + r.deducted); var ck = (r.bsr || '') + '/' + (r.chsr || '') + '/' + r.chdate; b.ch[ck] = { bsr: r.bsr, serial: r.chsr, date: r.chdate }; if (r.late) b.late++; }
      else if (r.deducted > 0) b.unpaid = r2(b.unpaid + r.deducted);
    });
    return Object.keys(by).sort().map(function (k) { var b = by[k]; b.list = Object.keys(b.ch).map(function (c) { return b.ch[c]; }); delete b.ch; return b; });
  };

  /* ---------- the quarterly statement (Form No. 140, old 26Q) ----------
     fy = '2026' (start year), q = 1..4, who = { name, tan, pan, addr }. Rows with errors, salary and rows where nothing was deducted are left
     out (listed on the Problems sheet). Returns the sheets for NS.xlsx.write: About, Problems, Part B Challans, Annexure Deductees. */
  F.statement = function (res, fy, q, who) {
    who = who || {};
    var qr = T.quarter(fy, q), inQ = function (r) { return r.dedOn >= qr.from && r.dedOn <= qr.to; };
    var rows = res.good.filter(function (r) { return r.deducted > 0 && inQ(r); }).sort(function (a, b) { return a.dedOn < b.dedOn ? -1 : a.dedOn > b.dedOn ? 1 : a.i - b.i; });
    var chs = {}, srows = rows.map(function (r) {
      var ch = null;
      if (r.chdate) { var id = (r.bsr || '-') + '|' + (r.chsr || '-') + '|' + r.chdate; ch = chs[id] || (chs[id] = { id: id, bsr: r.bsr, serial: r.chsr, date: r.chdate, minor: '200', tax: 0 }); ch.tax = r2(ch.tax + r.deducted); }
      var rate = r.dueRate && Math.abs(r.dueBase * r.dueRate / 100 - r.deducted) < 1 ? r.dueRate : r.amt ? r2(r.deducted / r.amt * 100) : 0;
      return { party: r.party, pan: F.PAN.test(r.pan) ? r.pan : '', who: r.who, sec: r.sec, base: r.amt, tds: r.deducted, rate: rate, date: r.dedOn, ch: ch, form: '140', ldc: r.ldc };
    });
    var intBy = {}; rows.forEach(function (r) { if (r.chdate) { var id = (r.bsr || '-') + '|' + (r.chsr || '-') + '|' + r.chdate; intBy[id] = r2((intBy[id] || 0) + r.intDep); } });
    var st = T.statement({ rows: srows, tcs: false, chExtra: function () { return {}; } });
    var probs = [['Sheet', 'Row', 'Party', 'Date', 'Problem']];
    res.rows.forEach(function (r) { var d = r.dedOn || r.date; if (d && !(d >= qr.from && d <= qr.to)) return; r.errs.concat(r.warns.filter(function (w) { return w !== 'oldact'; })).forEach(function (w) { probs.push([r.sheet, r.r, r.party, r.dateTxt, F.EN[w] || w]); }); });
    var noCh = srows.filter(function (r) { return !r.ch; }).length, noPan = srows.filter(function (r) { return !r.pan; }).length, noCode = srows.filter(function (r) { return !T.code(r); }).length;
    var tot = r2(srows.reduce(function (a, r) { return a + r.tds; }, 0)), intTot = r2(Object.keys(intBy).reduce(function (a, k) { return a + intBy[k]; }, 0));
    var about = [['Form', 'Form No. 140 (old 26Q): TDS other than salary, payees resident in India'], ['Tax year', fy + '-' + String(+fy + 1).slice(2)], ['Quarter', 'Q' + q + ' (quarter ended ' + T.ddmm(qr.to) + ')'],
      ['Deductor', who.name || ''], ['TAN', who.tan ? who.tan + (F.TAN.test(who.tan) ? '' : ' (not in the TAN pattern AAAA99999A: check it)') : '(type your TAN)'], ['PAN', who.pan || ''], ['Address', who.addr || ''], ['Statement due by', T.ddmm(qr.due)],
      ['Deductee rows', srows.length], ['Total tax deducted', tot], ['Challans', st.chRows.length], ['Interest worked out for late payment (not added to the challans)', intTot], [],
      ['Before filing', [noCh ? noCh + ' row(s) not yet paid (no challan date): pay first, then fill BSR code, date and challan serial.' : '', noPan ? noPan + ' row(s) with no valid PAN (PANNOTAVBL): the higher rate applies, remark C.' : '', noCode ? noCode + ' row(s) of rent by individuals not under audit (old 194-IB) or old 194M: these go in Form No. 141, not here.' : '', probs.length > 1 ? (probs.length - 1) + ' problem(s) listed on the Problems sheet.' : ''].filter(Boolean).join(' ') || 'Nothing missing.'],
      ['Codes', 'Section codes of Form No. 140, Note 15 (1023/1024 contractors, 1026 technical fees, 1027 professional fees, 1028 director, 1006 commission, 1008 rent of machinery, 1009 rent of land or building, 1022 interest, 1031 purchase of goods, 1067 partner). Remark A = lower or no deduction certificate; C = no PAN.'],
      ['Interest on the challan', 'Column C of Part B is left empty: type the interest you actually paid on each challan (the working is on the TDS check sheet).'],
      ['Source', 'Income-tax Act, 2025 s.393, s.397, s.398(3); Income-tax Rules, 2026 (G.S.R. 198(E), 20 March 2026) rules 218 and 219, Form No. 140 and its Notes. Rates and thresholds of Tax Year 2026-27 as checked by NSBiz on 19 November 2026.'],
      ['How to file', 'Type or paste these rows into the department\'s Return Preparation Utility for Form No. 140, validate with the File Validation Utility (FVU), then upload on the income-tax portal or at a TIN facilitation centre.'],
      ['Made from your file', 'on tds.niveshsahayak.in, in your browser. Designed & Developed by: Nivesh Sahayak.']];
    return { rows: srows, sheets: [['About', about, [34, 110], 'wrap'], ['Problems', probs, [16, 8, 30, 14, 90]], ['Part B Challans', [st.chHead].concat(st.chRows)], ['Annexure Deductees', [st.head].concat(st.ann)]], count: srows.length, tds: tot };
  };

  /* the checked rows as a sheet (for "Download the check") */
  F.sheet = function (res) {
    var head = ['Sheet', 'Row', 'Party', 'PAN', 'Section (2025 Act)', 'Old section', 'Date', 'Amount', 'Earlier this year', 'TDS due', 'Rate %', 'TDS deducted', 'Difference', 'Deposit by', 'Challan date', 'Interest', 'Problems'];
    return [head].concat(res.rows.map(function (r) {
      var s = T.sec(r.sec);
      return [r.sheet, r.r, r.party, r.pan, s ? s[6] : r.secTxt, s ? s[1] : '', r.date || r.dateTxt, r.amt || 0, r.ytdBefore || 0, r.due || 0, r.dueRate || 0, r.deducted || 0, r.diff || 0, r.depDue || '', r.chdate || '', r.interest || 0,
        r.errs.concat(r.warns).map(function (w) { return F.EN[w] || w; }).join('; ')];
    }));
  };
  /* problem words (English, for the downloaded files; the screen uses NS.t('tx.p.<code>')) */
  F.EN = { party: 'No party name', nodate: 'No date', baddate: 'Date not understood', noamt: 'No amount', nosec: 'No section', badsec: 'Section not understood', salary: 'Salary (section 392): not checked here',
    badpan: 'PAN not in the pattern AAAAA9999A: higher rate', nopan: 'No PAN: higher rate', pantype: 'Deductee type differs from the PAN\'s 4th letter', seccheck: 'Section guessed from the words: check it',
    oldact: 'Before 1 April 2026: 1961 Act (old sections), checked with the same rates only as a guide', form141: 'Goes in Form No. 141, not Form No. 140', ldc: 'Lower deduction certificate: rate not checked',
    short: 'Less TDS deducted than due', excess: 'More TDS deducted than due', rate: 'Rate differs from the rate for the section', lateded: 'Deducted after the date of payment or credit: 1% interest',
    notpaid: 'Not paid yet (no challan date)', badchdate: 'Challan date not understood', latedep: 'Paid after the due date: 1.5% interest', chbefore: 'Challan date before the deduction date', nochallan: 'BSR code or challan serial missing' };

  /* a blank sheet with the headings (to fill by hand) */
  F.blank = function () { return [['TDS payments', [TP.SETS.tds.cols.map(function (c) { return c.h; })]], ['How to fill', [['Column', 'Must fill', 'What to type', 'Example']].concat(TP.SETS.tds.cols.map(function (c) { return [c.h, c.need ? 'Yes' : '', c.w, c.ex]; })), [28, 10, 80, 20], 'wrap']]; };

  if (typeof module !== 'undefined' && module.exports) module.exports = F; else G.NSTdsFile = F;
})(typeof window !== 'undefined' ? window : this);
