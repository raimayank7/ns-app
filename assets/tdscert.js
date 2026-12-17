/* NSTdsCert: TDS certificates in bulk as WORKING DRAFTS (tds.niveshsahayak.in, byof3-form16, 28 Nov 2026). Pure: no screen, no storage
   (node scripts/test_tdscert.js). tdscertui.js is the screen.

   Forms (checked 28 Nov 2026 on incometaxindia.gov.in: "FAQs and Guidance Notes on Forms as per Income-tax Rules, 2026", the
   "Comprehensive Note on TDS Certificates" of 7 Mar 2026 and the FAQs of Form No. 130 and 131):
     Form No. 130 (old Form 16): certificate under section 395(4)(b) of the Income-tax Act, 2025 for TDS on salary (s.392), rule 215(1)
       Table Sl. 1 of the Income-tax Rules, 2026. Part A: certificate, employer, employee. Part B: summary of amount paid / credited and
       tax deducted, details of tax deposited by challan or book adjustment, declaration. Part C Annexure-I: salary paid, the working of
       taxable income and tax. Issued by 15 June after the tax year. From the employer's quarterly statement Form No. 138 (old 24Q).
     Form No. 131 (old Form 16A): certificate under section 395(4)(a) for TDS other than salary, rule 215(1) Table Sl. 2. Part A,
       Part B (summary of payment and tax deducted), details of tax deposited, declaration. Quarter-wise, within 15 days of the due date of
       the quarterly statement (15 Aug, 15 Nov, 15 Feb, 15 June). From Form No. 140 / 144 (old 26Q / 27Q).
     Both: "The certificate is valid only if it is generated from the TRACES portal" (Comprehensive Note); a certificate "prepared by the
     employer ... through any other mode/process will not be a legal or valid TDS certificate" (FAQ 130 Q7, FAQ 131 Q5). So what this
     file makes is a WORKING DRAFT in the same parts and order: to check figures before the TRACES download, to give an employee the
     tax working (Part C) early, and to tick the TRACES certificate against. Every sheet says so.
   Tax working (Part C): NSSalTax.taxOn (saltax.js: slabs, standard deduction, rebate, surcharge, cess of Tax Year 2026-27, checked
   19 Nov 2026), the same as the App's salary TDS.
   Designed & Developed by: Nivesh Sahayak (https://www.niveshsahayak.in/) */
(function (G) {
  'use strict';
  var ST = G.NSSalTax || (typeof require === 'function' ? require('./saltax.js') : null);
  var TP = G.NSTpl || (typeof require === 'function' ? require('./tplcore.js') : null);
  var T = G.NSTds || (typeof require === 'function' ? require('./tdscore.js') : null);
  var C = {};
  function t(s) { return String(s == null ? '' : s).trim(); }
  function key(s) { return t(s).toLowerCase().replace(/\s+/g, ' '); }
  function r2(n) { return Math.round((+n + Number.EPSILON) * 100) / 100; }
  function rup(n) { return Math.round(+n + 1e-9); }
  function num(v) { if (v == null || v === '') return 0; if (typeof v === 'number') return v; var a = TP.amt(v); return isFinite(a.v) ? a.v : 0; }
  function has(v) { return t(v) !== ''; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  C.PAN = /^[A-Z]{5}\d{4}[A-Z]$/; C.TAN = /^[A-Z]{4}\d{5}[A-Z]$/;
  C.SOURCE = 'Income-tax Act, 2025 s.395(4); Income-tax Rules, 2026 rule 215; Form No. 130 / 131 parts as in the Income Tax Department\'s note of 7 March 2026 and the FAQs on incometaxindia.gov.in (read 28 November 2026).';
  C.DRAFT = 'WORKING DRAFT: not a TDS certificate. A valid Form No. 130 / 131 is only the one downloaded from TRACES (Income Tax Department, FAQ on Form No. 130 Q7 and Form No. 131 Q5).';

  /* ---------- the salary sheet (Form No. 130): one line per employee for the year, or one line per employee per month ---------- */
  var A = function (h, k, a, o) { return Object.assign({ k: k, h: h, a: a || [] }, o || {}); };
  C.SET130 = { k: 'f130', name: 'Salary for Form 130', words: /salary|payroll|employee|form ?16|form ?130|tds on salary|24q|138/, cols: [
    A('Employee ID', 'code', ['emp id', 'emp code', 'employee code', 'code', 'staff id', 'emp no', 'employee no', 'payroll no', 'empid', 'empcode']),
    A('Name', 'name', ['employee name', 'emp name', 'name of employee', 'employee', 'staff name', 'full name', 'name of the employee'], { need: 1 }),
    A('PAN', 'pan', ['pan no', 'pan number', 'pan of employee', 'employee pan', 'pan of the employee']),
    A('Designation', 'desig', ['post', 'job title', 'designation of employee']),
    A('Month', 'month', ['pay month', 'salary month', 'month of salary', 'month year', 'period', 'salary for', 'paid for month']),
    A('Employed from', 'from', ['period from', 'from', 'date of joining', 'doj', 'joining date', 'from date']),
    A('Employed to', 'to', ['period to', 'to', 'date of leaving', 'dol', 'leaving date', 'to date']),
    A('Gross salary', 'gross', ['gross', 'salary', 'total salary', 'gross pay', 'gross earnings', 'total earnings', 'earned gross', 'gross wages', 'gross amount', 'amount paid', 'salary paid', 'gross salary paid', 'taxable salary', 'amount of salary'], { need: 1 }),
    A('Perquisites', 'perq', ['value of perquisites', 'perquisite', 'perqs', 'perks']),
    A('Profits in lieu of salary', 'profit', ['profit in lieu of salary', 'profits in lieu']),
    A('Exempt allowances', 'exempt', ['exemptions', 'allowances exempt', 'exempt allowance', 'hra exempt', 'hra exemption', 'exemption u/s 10', 'exempt']),
    A('Professional tax', 'pt', ['prof tax', 'p tax', 'ptax', 'pt', 'tax on employment']),
    A('Tax regime', 'regime', ['regime', 'income tax regime', 'tax option', 'new or old']),
    A('Age', 'age', ['age of employee', 'age years']),
    A('Savings deductions', 'c80', ['80c', 'deduction 80c', 'section 80c', 'lic', 'ppf', 'savings', 'investments', '80c 80ccc 80ccd(1)']),
    A('Health insurance', 'd80', ['80d', 'mediclaim', 'medical insurance', 'deduction 80d', 'health insurance premium']),
    A('Home loan interest', 'hli', ['24b', 'housing loan interest', 'interest on housing loan', 'home loan', 'interest on home loan', 'loss from house property']),
    A('Other deductions', 'oded', ['other deduction', 'chapter vi-a', 'chapter via', 'deductions', '80g', '80e', '80tta', 'other chapter vi-a']),
    A('Employer NPS', 'nps', ['employer nps', 'nps employer', '80ccd(2)', 'employer contribution to nps', 'nps']),
    A('Other income declared', 'othinc', ['other income', 'income from other sources', 'other income reported']),
    A('Earlier employer salary', 'prevsal', ['previous employer salary', 'salary from previous employer', 'prev salary', 'salary from earlier employer']),
    A('Earlier employer TDS', 'prevtds', ['previous employer tds', 'tds by previous employer', 'prev tds', 'tds by earlier employer']),
    A('Relief section 157', 'relief', ['relief', 'relief 89', 'relief u/s 89', 'relief section 89', 'relief u/s 157']),
    A('TDS', 'tds', ['tds deducted', 'tax deducted', 'income tax', 'tds amount', 'it deducted', 'tds on salary', 'tax deducted at source', 'i tax']),
    A('TDS Q1', 'tq1', ['tds q1', 'q1 tds', 'tds apr-jun', 'tds quarter 1', 'q1']),
    A('TDS Q2', 'tq2', ['tds q2', 'q2 tds', 'tds jul-sep', 'tds quarter 2', 'q2']),
    A('TDS Q3', 'tq3', ['tds q3', 'q3 tds', 'tds oct-dec', 'tds quarter 3', 'q3']),
    A('TDS Q4', 'tq4', ['tds q4', 'q4 tds', 'tds jan-mar', 'tds quarter 4', 'q4']),
    A('BSR code', 'bsr', ['bsr', 'bsr code of bank', 'bank bsr']),
    A('Challan date', 'chdate', ['date of deposit', 'deposit date', 'challan deposit date', 'date of challan', 'tax deposit date']),
    A('Challan serial', 'chsr', ['challan no', 'challan number', 'challan serial no', 'challan sr no', 'cin serial'])] };

  /* the quarter of a month 'yyyy-mm' in the tax year */
  function qOfYm(ym) { var m = +ym.slice(5, 7); return m >= 4 && m <= 6 ? 1 : m >= 7 && m <= 9 ? 2 : m >= 10 ? 3 : 4; }
  function fyOfYm(ym) { var y = +ym.slice(0, 4), m = +ym.slice(5, 7); return String(m >= 4 ? y : y - 1); }
  var MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  /* 'Apr-2026', 'April 2026', '04/2026', '2026-04', a date -> 'yyyy-mm' ('' when not understood) */
  C.month = function (v) {
    var s = t(v); if (!s) return '';
    var m = /^(\d{4})[-\/.](\d{1,2})$/.exec(s); if (m) return m[1] + '-' + ('0' + m[2]).slice(-2);
    m = /^(\d{1,2})[-\/.](\d{4})$/.exec(s); if (m && +m[1] >= 1 && +m[1] <= 12) return m[2] + '-' + ('0' + m[1]).slice(-2);
    m = /^([a-z]{3})[a-z]*[\s\-\/.,']*(\d{2}|\d{4})$/i.exec(s); if (m && MON[m[1].toLowerCase()]) { var y = m[2].length === 2 ? '20' + m[2] : m[2]; return y + '-' + ('0' + MON[m[1].toLowerCase()]).slice(-2); }
    var d2 = TP.date(s); return d2 ? d2.slice(0, 7) : '';
  };
  function regimeOf(v) { var s = key(v); if (/old|115bac.*opt.?out|^o$/.test(s)) return 'old'; return 'new'; }

  /* objs = rows of the sheet (NSTpl.readAs(...).f130) -> employees: one per Employee ID / PAN / name, monthly lines summed.
     Returns { emps, bad } (bad = rows that cannot be used, with reasons) */
  C.employees = function (objs) {
    var by = {}, order = [], bad = [];
    (objs || []).forEach(function (o) {
      var name = t(o.name), pan = t(o.pan).toUpperCase().replace(/\s+/g, ''), gross = num(o.gross), ym = has(o.month) ? C.month(o.month) : '';
      var row = { sheet: o._s || '', r: o._r || 0 };
      if (!name && !pan) return;
      if (/^(total|grand total|sub ?total)\b/i.test(name)) return;
      var errs = [];
      if (!name) errs.push('noname');
      if (!has(o.gross)) errs.push('nogross'); else if (!/\d/.test(t(o.gross)) || !(gross >= 0)) errs.push('badgross');
      if (has(o.month) && !ym) errs.push('badmonth');
      if (errs.length) { bad.push(Object.assign(row, { name: name || pan, errs: errs })); return; }
      var k = t(o.code) ? 'c:' + key(o.code) : C.PAN.test(pan) ? 'p:' + pan : 'n:' + key(name);
      var e = by[k];
      if (!e) {
        e = by[k] = { key: k, code: t(o.code), name: name, pan: pan, desig: t(o.desig), from: TP.date(o.from) || '', to: TP.date(o.to) || '', regime: '', age: 0, rows: [], months: {},
          gross: 0, perq: 0, profit: 0, exempt: 0, pt: 0, c80: 0, d80: 0, hli: 0, oded: 0, nps: 0, othinc: 0, prevsal: 0, prevtds: 0, relief: 0, tds: 0, tq: [0, 0, 0, 0], tqKnown: false, monthly: false, challans: [], fys: {} };
        order.push(k);
      }
      e.rows.push(row);
      if (!e.pan && pan) e.pan = pan; if (!e.desig && t(o.desig)) e.desig = t(o.desig); if (!e.code && t(o.code)) e.code = t(o.code);
      if (has(o.regime)) e.regime = regimeOf(o.regime); if (has(o.age)) e.age = num(o.age);
      var f = TP.date(o.from), to = TP.date(o.to); if (f && (!e.from || f < e.from)) e.from = f; if (to && (!e.to || to > e.to)) e.to = to;
      ['gross', 'perq', 'profit', 'exempt', 'pt', 'c80', 'd80', 'hli', 'oded', 'nps', 'othinc', 'relief'].forEach(function (x) { e[x] = r2(e[x] + num(o[x])); });
      /* the earlier employer's salary and TDS are one figure for the year: taken once (the largest typed), never summed over months */
      e.prevsal = Math.max(e.prevsal, num(o.prevsal)); e.prevtds = Math.max(e.prevtds, num(o.prevtds));
      var tds = num(o.tds), qs = [num(o.tq1), num(o.tq2), num(o.tq3), num(o.tq4)];
      if (ym) {
        e.monthly = true; e.months[ym] = r2((e.months[ym] || 0) + gross); e.fys[fyOfYm(ym)] = 1;
        var q = qOfYm(ym); e.tq[q - 1] = r2(e.tq[q - 1] + tds); e.tqKnown = true; e.tds = r2(e.tds + tds);
        if (!e.qpaid) e.qpaid = [0, 0, 0, 0]; e.qpaid[q - 1] = r2(e.qpaid[q - 1] + gross + num(o.perq) + num(o.profit));
      } else if (qs.some(function (x) { return x; })) {
        e.tqKnown = true; qs.forEach(function (x, i) { e.tq[i] = r2(e.tq[i] + x); }); e.tds = r2(e.tds + qs.reduce(function (a, b) { return a + b; }, 0));
        if (tds && Math.abs(tds - qs.reduce(function (a, b) { return a + b; }, 0)) > 1) e.qmismatch = true;
      } else e.tds = r2(e.tds + tds);
      if (has(o.chdate) || has(o.bsr) || has(o.chsr)) e.challans.push({ bsr: t(o.bsr).replace(/\D/g, ''), date: TP.date(o.chdate) || '', dateTxt: t(o.chdate), serial: t(o.chsr).replace(/\D/g, ''), amt: tds || r2(qs.reduce(function (x, y) { return x + y; }, 0)), ym: ym });
    });
    return { emps: order.map(function (k) { return by[k]; }), bad: bad };
  };

  /* the Part C working for one employee. fy = '2026' (start year of the tax year) */
  C.work130 = function (e, fy) {
    var r = e.regime || 'new', age = e.age || 0, L = [], W = {};
    var own = r2(e.gross + e.perq + e.profit), total = r2(own + e.prevsal);
    var exempt = r === 'old' ? e.exempt : 0;   /* typed by the employer; not used under the new regime (most allowances are not exempt there): warned below */
    var R = r === 'old' ? ST.RULES.OLD : ST.RULES.NEW, sd = Math.min(R.sd, Math.max(0, total - exempt)), pt = r === 'old' ? e.pt : 0;
    var salHead = Math.max(0, r2(total - exempt - sd - pt));
    var hp = r === 'old' ? -Math.min(e.hli, ST.RULES.OLD.hli) : 0;
    var gti = Math.max(0, r2(salHead + hp + e.othinc));
    var c80 = r === 'old' ? Math.min(ST.RULES.OLD.c80, e.c80) : 0, d80 = r === 'old' ? e.d80 : 0, oded = r === 'old' ? e.oded : 0, nps = e.nps;
    var via = r2(c80 + d80 + oded + nps);
    var ti = Math.max(0, r2(gti - via)), tx = ST.taxOn(ti, r, age);
    var relief = Math.min(e.relief, tx.total), net = Math.max(0, tx.total - relief);
    var done = r2(e.tds + e.prevtds), bal = r2(net - done);
    L.push(['1', 'Gross salary', '', 'h'],
      ['1(a)', 'Salary (as in your file)', e.gross], ['1(b)', 'Value of perquisites', e.perq], ['1(c)', 'Profits in lieu of salary', e.profit], ['1(d)', 'Total from this employer', own, 'b']);
    if (e.prevsal) L.push(['1(e)', 'Salary from earlier employer(s) this tax year', e.prevsal], ['1(f)', 'Total', total, 'b']);
    L.push(['2', 'Less: allowances exempt (as typed)', -exempt], ['3', 'Less: standard deduction', -sd]);
    if (r === 'old') L.push(['4', 'Less: tax on employment (professional tax)', -pt]);
    L.push(['5', 'Income chargeable under the head "Salaries"', salHead, 'b']);
    if (hp) L.push(['6', 'Add: loss from house property (home loan interest, up to Rs 2,00,000)', hp]);
    if (e.othinc) L.push(['7', 'Add: other income reported by the employee', e.othinc]);
    L.push(['8', 'Gross total income', gti, 'b'], ['9', 'Deductions', '', 'h']);
    if (r === 'old') L.push(['9(a)', 'Savings (old 80C type, incl. employee\'s PF; up to Rs 1,50,000)', c80], ['9(b)', 'Health insurance (old 80D type)', d80], ['9(c)', 'Other deductions (as typed)', oded]);
    L.push(['9(d)', 'Employer\'s contribution to NPS (as typed)', nps], ['10', 'Total deductions', via, 'b'],
      ['11', 'Total income (rounded down to the nearest ten rupees)', tx.ti, 'b'], ['12', 'Tax on total income', tx.base], ['13', 'Rebate', -tx.rebate], ['14', 'Surcharge', tx.sur], ['15', 'Health and education cess (4%)', tx.cess],
      ['16', 'Tax payable', tx.total, 'b'], ['17', 'Less: relief under section 157 (old section 89)', -relief], ['18', 'Net tax payable', net, 'b'],
      ['19', 'TDS by this employer (Part B)', e.tds]);
    if (e.prevtds) L.push(['20', 'TDS by earlier employer(s)', e.prevtds]);
    L.push(['21', bal >= 0 ? 'Tax still due (net tax payable less TDS)' : 'TDS more than the tax payable', Math.abs(bal), 'b']);
    W.lines = L; W.regime = r; W.ti = tx.ti; W.tax = tx; W.net = net; W.done = done; W.bal = bal; W.total = total; W.sd = sd; W.relief = relief;
    return W;
  };

  /* problems of one employee (codes; the screen shows NS.t('tc.p.<code>'), files use C.EN) */
  C.check130 = function (e, fy, W) {
    var p = [];
    if (!e.pan) p.push('nopan'); else if (!C.PAN.test(e.pan)) p.push('badpan');
    if (!(e.gross > 0)) p.push('zerosal');
    if (e.regime === '' ) p.push('noregime');
    if (W.regime === 'new' && e.exempt > 0) p.push('newexempt');
    if (W.regime === 'new' && (e.c80 || e.d80 || e.hli || e.oded)) p.push('newded');
    if (e.c80 > ST.RULES.OLD.c80 && W.regime === 'old') p.push('c80cap');
    if (!e.tqKnown && e.tds) p.push('noquarter');
    if (e.qmismatch) p.push('qmismatch');
    if (Math.abs(W.bal) > 1) p.push(W.bal > 0 ? 'taxdue' : 'taxexcess');
    if (e.tds > 0 && !e.challans.length) p.push('nochallan');
    var fys = Object.keys(e.fys); if (fys.length > 1) p.push('manyfy'); else if (fys.length && fys[0] !== String(fy)) p.push('otherfy');
    return p;
  };

  /* everything for the Form No. 130 drafts: fy = start year; who = deductor details */
  C.build130 = function (objs, fy, who) {
    var E = C.employees(objs), list = E.emps.map(function (e) { var W = C.work130(e, fy); return { e: e, W: W, probs: C.check130(e, fy, W) }; });
    var fyN = +fy, tot = function (k) { return r2(list.reduce(function (a, x) { return a + (k === 'tax' ? x.W.net : x.e[k]); }, 0)); };
    return { kind: '130', fy: String(fy), who: who || {}, certs: list, bad: E.bad, old: fyN < 2026,
      totals: { n: list.length, gross: tot('gross'), tds: tot('tds'), tax: tot('tax'), probs: list.filter(function (x) { return x.probs.length; }).length } };
  };

  /* ---------- Form No. 131: from the TDS check of tds. (NSTdsFile.check) ----------
     res = NSTdsFile.check(rows); fy = '2026'; q = 1..4 or 0 (every quarter: one certificate per deductee per quarter, as the FAQ says each
     deductor issues them quarter-wise). Rows with errors or nothing deducted are left out. */
  C.build131 = function (res, fy, q, who) {
    var by = {}, order = [];
    (res && res.good || []).forEach(function (r) {
      if (!(r.deducted > 0)) return;
      var d = r.dedOn || r.date, f = T.fy(d); if (f.from.slice(0, 4) !== String(fy)) return;
      var qq = T.quarterOf(d); if (q && qq !== +q) return;
      var pk = C.PAN.test(r.pan) ? r.pan : 'n:' + key(r.party), k = pk + '|' + qq, c = by[k];
      if (!c) { c = by[k] = { key: k, q: qq, party: r.party, pan: C.PAN.test(r.pan) ? r.pan : '', panTxt: r.pan, rows: [], paid: 0, tds: 0, deposited: 0, ch: {} }; order.push(k); }
      c.rows.push(r); c.paid = r2(c.paid + r.amt); c.tds = r2(c.tds + r.deducted);
      if (r.chdate) { c.deposited = r2(c.deposited + r.deducted); var ck = (r.bsr || '-') + '|' + (r.chsr || '-') + '|' + r.chdate, x = c.ch[ck] || (c.ch[ck] = { bsr: r.bsr, serial: r.chsr, date: r.chdate, amt: 0, late: false }); x.amt = r2(x.amt + r.deducted); if (r.late) x.late = true; }
    });
    var certs = order.sort(function (a, b) { var A = by[a], B = by[b]; return A.q - B.q || key(A.party).localeCompare(key(B.party)); }).map(function (k) {
      var c = by[k], p = [];
      c.challans = Object.keys(c.ch).sort().map(function (x) { return c.ch[x]; }); delete c.ch;
      if (!c.pan) p.push(c.panTxt ? 'badpan' : 'nopan');
      if (c.deposited < c.tds - 0.5) p.push('notpaid');
      if (c.challans.some(function (x) { return !/^\d{7}$/.test(x.bsr || '') || !/^\d{1,5}$/.test(x.serial || ''); })) p.push('nobsr');
      if (c.challans.some(function (x) { return x.late; })) p.push('latedep');
      if (c.rows.some(function (r) { return r.diff < -1 && !r.ldc; })) p.push('short');
      if (c.rows.some(function (r) { return !r.known; })) p.push('assumed');
      var qd = T.quarter(fy, c.q);
      return { c: c, probs: p, q: c.q, from: qd.from, to: qd.to, due: C.due131(fy, c.q) };
    });
    var sum = function (k) { return r2(certs.reduce(function (a, x) { return a + x.c[k]; }, 0)); };
    return { kind: '131', fy: String(fy), q: +q || 0, who: who || {}, certs: certs, totals: { n: certs.length, paid: sum('paid'), tds: sum('tds'), deposited: sum('deposited'), probs: certs.filter(function (x) { return x.probs.length; }).length } };
  };
  /* due dates of issue (FAQ on Form No. 131 Q6; Form No. 130 Q8) */
  C.due131 = function (fy, q) { var y = +fy; return [y + '-08-15', y + '-11-15', (y + 1) + '-02-15', (y + 1) + '-06-15'][q - 1]; };
  C.due130 = function (fy) { return (+fy + 1) + '-06-15'; };
  C.qName = function (q) { return ['', 'Q1 (April to June)', 'Q2 (July to September)', 'Q3 (October to December)', 'Q4 (January to March)'][q] || ''; };

  /* ---------- the sheets (A4, the parts in the order of the form) ---------- */
  function dd(s) { if (!s) return ''; var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); return m ? m[3] + '-' + m[2] + '-' + m[1] : s; }
  function mo(v) { var n = r2(v); return (n < 0 ? '-' : '') + Math.abs(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function fyL(fy) { return fy + '-' + String(+fy + 1).slice(2); }
  function words(n) { try { return G.NS && G.NS.inWords ? G.NS.inWords(n) : ''; } catch (e) { return ''; } }
  function head(form, old, title, sub) {
    return '<div class="tc-wm" aria-hidden="true">DRAFT</div><div class="tc-top"><b>FORM NO. ' + form + '</b> <span>(old Form ' + old + ')</span><span class="tc-dr">Working draft: not valid as a certificate</span></div>' +
      '<p class="tc-ti">' + esc(title) + '</p><p class="tc-su">' + esc(sub) + '</p>';
  }
  function kv(rows) { return '<table class="tc-kv"><tbody>' + rows.map(function (r) { return '<tr><th>' + esc(r[0]) + '</th><td>' + (r[2] ? r[1] : esc(r[1] == null || r[1] === '' ? '—' : r[1])) + '</td></tr>'; }).join('') + '</tbody></table>'; }
  function tbl(hd, rows, cls) { return '<table class="tc-t' + (cls ? ' ' + cls : '') + '"><thead><tr>' + hd.map(function (h, i) { return '<th' + (typeof h === 'object' ? ' class="n"' : '') + '>' + esc(typeof h === 'object' ? h[0] : h) + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody></table>'; }
  function party(w) { return [['Name', w.name], ['Address', w.addr], ['TAN', w.tan], ['PAN', w.pan]]; }
  function foot() { return '<p class="tc-ft">' + esc(C.DRAFT) + ' Made on tds.niveshsahayak.in from your own file, in your browser. ' + esc(C.SOURCE) + '</p>'; }
  function decl(w, amt, dep) {
    return '<h4>Declaration (to be signed on the certificate downloaded from TRACES)</h4><p class="tc-dc">I, <u>' + esc(w.resp || '______________________') + '</u>' + (w.respDesig ? ', ' + esc(w.respDesig) : '') + ', for ' + esc(w.name || 'the deductor') +
      ', state that tax of Rs ' + mo(amt) + (words(amt) ? ' (' + esc(words(amt)) + ')' : '') + ' has been deducted and Rs ' + mo(dep) + ' has been deposited to the credit of the Central Government, and that the figures above are taken from the books of account, TDS statements and challans.</p>' +
      '<div class="tc-sg"><span>Place: ' + esc(w.place || '__________') + '</span><span>Date: __________</span><span>Signature of the person responsible for deduction of tax</span></div>';
  }
  C.sheet130 = function (x, B) {
    var e = x.e, W = x.W, w = B.who, fy = B.fy, q = e.tq, qp = e.qpaid || null, dep = r2(e.challans.reduce(function (a, c) { return a + c.amt; }, 0));
    var partA = kv([['Certificate number', 'given by TRACES'], ['Tax year', fyL(fy)], ['Period with this employer', (dd(e.from) || dd(fy + '-04-01')) + ' to ' + (dd(e.to) || dd((+fy + 1) + '-03-31'))],
      ['Employer', [w.name, w.addr].filter(Boolean).join(', ')], ['TAN of the employer', w.tan], ['PAN of the employer', w.pan], ['Employee', e.name + (e.code ? ' (' + e.code + ')' : '')], ['PAN of the employee', e.pan || 'not given'], ['Designation', e.desig], ['Tax regime used for the working', W.regime === 'old' ? 'Old regime (the employee opted out of the new regime)' : 'New regime (default)']]);
    var qrows = [1, 2, 3, 4].map(function (n) { return '<tr><td>Q' + n + '</td><td>from TRACES</td><td class="n">' + (qp ? mo(qp[n - 1]) : '') + '</td><td class="n">' + (e.tqKnown ? mo(q[n - 1]) : '') + '</td><td class="n">' + (e.tqKnown && dep ? mo(q[n - 1]) : '') + '</td></tr>'; });
    qrows.push('<tr class="b"><td>Total</td><td></td><td class="n">' + mo(e.gross + e.perq + e.profit) + '</td><td class="n">' + mo(e.tds) + '</td><td class="n">' + mo(dep) + '</td></tr>');
    var chs = e.challans.length ? e.challans.map(function (c, i) { return '<tr><td>' + (i + 1) + '</td><td class="n">' + mo(c.amt) + '</td><td>' + esc(c.bsr || '') + '</td><td>' + esc(dd(c.date) || c.dateTxt) + '</td><td>' + esc(c.serial || '') + '</td></tr>'; }) : ['<tr><td colspan="5">No challan in your file: fill from your challans (BSR code, date, serial).</td></tr>'];
    var pc = W.lines.map(function (l) { return '<tr' + (l[3] ? ' class="' + l[3] + '"' : '') + '><td>' + esc(l[0]) + '</td><td>' + esc(l[1]) + '</td><td class="n">' + (l[2] === '' ? '' : mo(l[2])) + '</td></tr>'; });
    return '<div class="sh tc-sh">' + head('130', '16', 'Certificate under section 395(4)(b) of the Income-tax Act, 2025 for tax deducted at source on salary paid to an employee under section 392', 'Rule 215 of the Income-tax Rules, 2026 · Tax year ' + fyL(fy)) +
      '<h3>Part A: certificate, employer and employee</h3>' + partA +
      '<h3>Part B: summary of amount paid or credited and tax deducted</h3>' + tbl(['Quarter', 'Receipt no. of the quarterly statement (Form No. 138)', ['Amount paid or credited'], ['Tax deducted'], ['Tax deposited / remitted']], qrows) +
      (e.tqKnown ? '' : '<p class="tc-nt">Your file has no month or quarter, so the tax is shown only as a total.</p>') +
      '<h4>Tax deposited through challan</h4>' + tbl(['Sl.', ['Tax deposited (Rs)'], 'BSR code', 'Date of deposit', 'Challan serial'], chs) +
      decl(w, e.tds, dep) +
      '<h3 class="tc-pb">Part C (Annexure-I): salary paid and the working of tax</h3>' + tbl(['No.', 'Item', ['Rs']], pc, 'tc-pc') +
      (x.probs.length ? '<p class="tc-nt"><b>Check before issuing:</b> ' + esc(x.probs.map(function (p) { return C.EN[p] || p; }).join('; ')) + '</p>' : '') + foot() + '</div>';
  };
  C.sheet131 = function (x, B) {
    var c = x.c, w = B.who, fy = B.fy;
    var partA = kv([['Certificate number', 'given by TRACES'], ['Tax year', fyL(fy)], ['Quarter', C.qName(c.q) + ', ' + dd(x.from) + ' to ' + dd(x.to)], ['Deductor', [w.name, w.addr].filter(Boolean).join(', ')], ['TAN of the deductor', w.tan], ['PAN of the deductor', w.pan],
      ['Deductee', c.party], ['PAN of the deductee', c.pan || (c.panTxt ? c.panTxt + ' (not a valid PAN)' : 'not given')]]);
    var rows = c.rows.map(function (r) { var s = T.sec(r.sec); return '<tr><td>' + esc(s ? s[6] + ' (old ' + s[1] + ')' : r.secTxt) + '</td><td>' + esc(dd(r.date)) + '</td><td class="n">' + mo(r.amt) + '</td><td class="n">' + (r.dueRate ? r.dueRate + '%' : '') + '</td><td class="n">' + mo(r.deducted) + '</td><td>' + esc(dd(r.dedOn)) + '</td></tr>'; });
    rows.push('<tr class="b"><td>Total</td><td></td><td class="n">' + mo(c.paid) + '</td><td></td><td class="n">' + mo(c.tds) + '</td><td></td></tr>');
    var chs = c.challans.length ? c.challans.map(function (h, i) { return '<tr><td>' + (i + 1) + '</td><td class="n">' + mo(h.amt) + '</td><td>' + esc(h.bsr || '') + '</td><td>' + esc(dd(h.date)) + '</td><td>' + esc(h.serial || '') + '</td></tr>'; }) : ['<tr><td colspan="5">Not deposited yet (no challan date in your file).</td></tr>'];
    return '<div class="sh tc-sh">' + head('131', '16A', 'Certificate under section 395(4)(a) of the Income-tax Act, 2025 for tax deducted at source other than on salary', 'Rule 215 of the Income-tax Rules, 2026 · Tax year ' + fyL(fy) + ' · ' + C.qName(c.q)) +
      '<h3>Part A: certificate, deductor and deductee</h3>' + partA +
      '<h3>Part B: summary of payment and tax deducted</h3>' + tbl(['Section (2025 Act)', 'Date of payment or credit', ['Amount paid or credited'], ['Rate'], ['Tax deducted'], 'Date of deduction'], rows) +
      '<p class="tc-nt">Receipt number of the quarterly statement (Form No. 140): from TRACES.</p>' +
      '<h4>Tax deposited through challan</h4>' + tbl(['Sl.', ['Tax deposited for this deductee (Rs)'], 'BSR code', 'Date of deposit', 'Challan serial'], chs) +
      decl(w, c.tds, c.deposited) +
      (x.probs.length ? '<p class="tc-nt"><b>Check before issuing:</b> ' + esc(x.probs.map(function (p) { return C.EN[p] || p; }).join('; ')) + '</p>' : '') + foot() + '</div>';
  };
  C.sheets = function (B) { return B.certs.map(function (x) { return { x: x, name: C.fileName(x, B), h: B.kind === '130' ? C.sheet130(x, B) : C.sheet131(x, B) }; }); };
  C.fileName = function (x, B) {
    var n = B.kind === '130' ? 'Form 130 draft ' + fyL(B.fy) + ' ' + (x.e.code ? x.e.code + ' ' : '') + x.e.name : 'Form 131 draft ' + fyL(B.fy) + ' Q' + x.q + ' ' + x.c.party;
    return n.replace(/[\\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 100);
  };

  /* the register of all drafts (Excel) */
  C.register = function (B) {
    var about = [['What this is', C.DRAFT], ['Tax year', fyL(B.fy)], ['Deductor', B.who.name || ''], ['TAN', B.who.tan || ''], ['Certificates', B.certs.length],
      ['Due date of issue', B.kind === '130' ? dd(C.due130(B.fy)) + ' (15 June after the tax year)' : '15 days after the due date of the quarterly statement: 15 Aug (Q1), 15 Nov (Q2), 15 Feb (Q3), 15 June (Q4)'], ['Source', C.SOURCE]];
    if (B.kind === '130') {
      var h = ['Employee ID', 'Name', 'PAN', 'Regime', 'Salary', 'Perquisites', 'Earlier employer salary', 'Standard deduction', 'Total income', 'Tax payable', 'Relief', 'Net tax', 'TDS Q1', 'TDS Q2', 'TDS Q3', 'TDS Q4', 'TDS total', 'Earlier employer TDS', 'Tax due (+) / excess (-)', 'Check'];
      return [['About', about, [26, 110], 'wrap'], ['Form 130 drafts', [h].concat(B.certs.map(function (x) { var e = x.e, W = x.W; return [e.code, e.name, e.pan, W.regime, e.gross, e.perq, e.prevsal, W.sd, W.ti, W.tax.total, W.relief, W.net, e.tq[0], e.tq[1], e.tq[2], e.tq[3], e.tds, e.prevtds, W.bal, x.probs.map(function (p) { return C.EN[p] || p; }).join('; ')]; }))],
        ['Rows not used', [['Sheet', 'Row', 'Name', 'Problem']].concat(B.bad.map(function (b) { return [b.sheet, b.r, b.name, b.errs.map(function (p) { return C.EN[p] || p; }).join('; ')]; }))]];
    }
    var h2 = ['Quarter', 'Deductee', 'PAN', 'Lines', 'Amount paid or credited', 'Tax deducted', 'Tax deposited', 'Challans', 'Due date of issue', 'Check'];
    return [['About', about, [26, 110], 'wrap'], ['Form 131 drafts', [h2].concat(B.certs.map(function (x) { var c = x.c; return ['Q' + c.q, c.party, c.pan, c.rows.length, c.paid, c.tds, c.deposited, c.challans.map(function (h) { return [h.bsr, h.serial, dd(h.date)].filter(Boolean).join(' / '); }).join(', '), dd(x.due), x.probs.map(function (p) { return C.EN[p] || p; }).join('; ')]; }))]];
  };

  /* problem words for the files and the sheets (the screen uses NS.t('tc.p.<code>')) */
  C.EN = { noname: 'No name', nogross: 'No gross salary', badgross: 'Gross salary not a number', badmonth: 'Month not understood',
    nopan: 'No PAN (TRACES needs a valid PAN; without it the higher rate applies)', badpan: 'PAN not in the pattern AAAAA9999A', zerosal: 'No salary', noregime: 'No tax regime in the file: the new regime (the default) was used',
    newexempt: 'Exempt allowances typed under the new regime: not used (most allowances are not exempt there)', newded: 'Old-regime deductions typed but the regime is new: they were not used',
    c80cap: 'Savings above Rs 1,50,000: only Rs 1,50,000 used', noquarter: 'No month or quarter: tax shown only as a total in Part B', qmismatch: 'TDS total differs from the four quarters',
    taxdue: 'Tax payable is more than the TDS deducted', taxexcess: 'TDS deducted is more than the tax payable', nochallan: 'No challan details in the file', manyfy: 'Months of more than one tax year in the file', otherfy: 'Months of another tax year in the file',
    notpaid: 'Part of the tax is not deposited yet', nobsr: 'BSR code or challan serial missing', latedep: 'Deposited after the due date', short: 'Less tax deducted than due on some lines', assumed: 'TDS not in the file on some lines: taken as the TDS due' };

  /* ---------- sample files (made up) ---------- */
  C.sample130 = function () {
    return [['Sample salary for Form 130 (made up)', [
      ['Sample: Sharma Traders salary register 2026-27 (made up)'], [],
      ['Emp Code', 'Name of Employee', 'PAN No.', 'Designation', 'Regime', 'Gross Salary Paid', 'Prof Tax', 'HRA Exempt', '80C', '80D', 'Housing loan interest', 'TDS Apr-Jun', 'TDS Jul-Sep', 'TDS Oct-Dec', 'TDS Jan-Mar', 'BSR Code', 'Date of Deposit', 'Challan No'],
      ['E001', 'Sample Ramesh Kumar', 'ABCPK1234F', 'Accountant', 'New', '9,60,000', '2,400', '', '', '', '', '0', '0', '0', '0', '', '', ''],
      ['E002', 'Sample Anita Verma', 'ABCPV5678K', 'Sales manager', 'New', '18,00,000', '2,400', '', '', '', '', '37,700', '37,700', '37,700', '37,700', '0510308', '07-04-2027', '00041'],
      ['E003', 'Sample Suresh Gupta', 'ABCPG2468M', 'Store in-charge', 'Old', '7,20,000', '2,400', '96,000', '1,50,000', '25,000', '1,20,000', '0', '0', '0', '0', '', '', ''],
      ['E004', 'Sample Priya Nair', '', 'Designer', 'New', '13,20,000', '', '', '', '', '', '3,900', '3,900', '3,900', '3,900', '0510308', '07-04-2027', '00041'],
      ['E005', 'Sample bad row', 'ABCPX1111Z', 'Helper', 'New', 'six lakh', '', '', '', '', '', '', '', '', '', '', '', ''],
      ['', 'Total', '', '', '', '48,00,000', '', '', '', '', '', '', '', '', '', '', '', '']]]];
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = C; else G.NSTdsCert = C;
})(typeof window !== 'undefined' ? window : this);
