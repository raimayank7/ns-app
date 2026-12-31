/* GST notice reply kit (drafts.niveshsahayak.in, byof3-noticekit 28 Nov 2026): NSNotice, pure (no page), used by noticekit.js and
   node scripts/test_noticecore.js.
   In: the notice details (ASMT-10 scrutiny notice, or DRC-01A intimation before a show cause notice) and any mismatch list: the reports of
   gstr2b. / gstr3b. / e-invoice vs GSTR-1, or the visitor's own sheet, read with NSTpl SETS.notice (tplcore.js).
   Out: one reply point per point of the notice (difference, reason, proof attached), the reply letter as blocks in the drafts. format
   (title / h / p / table / sign / note, same as draftcore.js), the annexure, and Excel sheets.
   Forms (checked 28 Nov 2026 on cbic-gst.gov.in, CGST Rules PDF; DRC-01A as substituted by Notification 49/2019-CT, "may" since
   Notification 79/2020-CT, s.74A added by Notification 20/2024-CT from 1 Nov 2024):
   - Rule 99(1): ASMT-10 asks for an explanation "within such time, not exceeding thirty days from the date of service of the notice or such
     further period as may be permitted"; Rule 99(2): accept and pay, or explain, in FORM GST ASMT-11; Rule 99(3): ASMT-12 if accepted.
     ASMT-11 = 1 GSTIN, 2 Name, 3 Details of the notice (Reference No., Date), 4 Tax Period, 5 Reply to the discrepancies (Sr. No.,
     Discrepancy, Reply), 6 Amount admitted and paid (Act, Tax, Interest, Others, Total), 7 Verification.
   - Rule 142(1A): Part A of DRC-01A (tax ascertained under s.73(5) / 74(5); s.74A from FY 2024-25); Rule 142(2A): partial payment or
     submissions against it in Part B by the date given in Part A. Part B = To the Proper Officer, Wing / Jurisdiction; Sub; Intimation ID,
     Case ID; A. discharged partially Rs ... through ... and submissions on the rest, OR B. not acceptable, with submissions; signatory.
   Help with drafting only, not legal advice: every letter ends with that line. Suggested reasons are blanks to fill, never conclusions. */
(function (G) {
  'use strict';
  var T = (typeof module !== 'undefined' && module.exports) ? require('./tplcore.js') : G.NSTpl;
  function s(v) { return String(v == null ? '' : v).trim(); }
  function key(v) { return s(v).toLowerCase().replace(/\s+/g, ' '); }
  function r2(x) { return Math.round((+x || 0) * 100) / 100; }
  function n(v) { if (typeof v === 'number') return isFinite(v) ? v : 0; return T.amt(v).v; }
  function money(x) { x = r2(x); return (x < 0 ? '-' : '') + Math.abs(x).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 }); }
  var MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function fdate(d) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ''); return m ? +m[3] + ' ' + MON[+m[2] - 1] + ' ' + m[1] : ''; }
  function addDays(d, k) { var x = new Date(d + 'T00:00:00Z'); if (isNaN(x)) return ''; x.setUTCDate(x.getUTCDate() + k); return x.toISOString().slice(0, 10); }
  var B = '__________';

  /* ---------- GSTIN check digit (same as core.js; kept here so the engine runs in node) ---------- */
  var CH = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  function gstinCheck(g) { var f = 1, sum = 0; for (var i = 0; i < 14; i++) { var p = CH.indexOf(g[i]) * f; sum += Math.floor(p / 36) + p % 36; f = f === 1 ? 2 : 1; } return CH[(36 - sum % 36) % 36]; }
  function gstinOk(g) { g = s(g).toUpperCase(); return /^\d{2}[A-Z0-9]{10}\d?[A-Z0-9]Z[A-Z0-9]$/.test(g) && /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/.test(g) && gstinCheck(g) === g[14]; }

  /* ---------- reading the mismatch list ---------- */
  var SKIPSHEET = /^(summary|how to fill|read me|readme|instructions?|matched|in both, figures match)$/i;
  var GENERIC = /^(sheet\s*\d*|mismatch( list)?|mismatches|data|report|list|export|book\d*|differences?|reconciliation)$/i;
  var TOTAL = /^(grand )?totals?\b|^sub ?total\b/i;
  /* book = [{ name, rows }]; saved = remembered layouts { sig: { map } }; force = { <sheet name>: layout } from the Columns screen.
     -> { rows: [{ sheet, r, point, topic, party, gstin, no, date, a, b, diff, reason, proof, warn }], skipped: [{ sheet, r, why }],
          sheets: [{ name, rows, used, L, missing }] } */
  function read(book, saved, force) {
    var out = { rows: [], skipped: [], sheets: [] };
    (book || []).forEach(function (sh) {
      var rows = sh.rows || [], info = { name: sh.name, rows: Math.max(0, rows.length - 1), used: 0 };
      out.sheets.push(info);
      if (SKIPSHEET.test(s(sh.name))) { info.skip = 'matched'; return; }
      var L = (force && force[sh.name]) || T.pick('notice', rows, saved);
      if (!L || !hasAmount(L.map)) { info.skip = 'nocols'; info.heads = (rows[0] || []).slice(0, 30); info.L = L; return; }
      info.L = L; info.sig = L.sig; info.heads = L.heads;
      T.objects(rows, L).forEach(function (o) {
        var x = row(o, sh.name);
        if (x.skip) { out.skipped.push({ sheet: sh.name, r: o._r, why: x.skip }); return; }
        info.used++; out.rows.push(x);
      });
    });
    return out;
  }
  function hasAmount(map) { return ['diff', 'taxa', 'taxb', 'txa', 'txb', 'tax1', 'txv1'].some(function (k) { return k in map; }); }
  function has(v) { return v != null && s(v) !== ''; }
  function row(o, sheet) {
    var first = s(o.party || o.topic || o.no);
    if (TOTAL.test(first) || TOTAL.test(s(o.point))) return { skip: 'total' };
    var a = has(o.taxa) ? n(o.taxa) : null, b = has(o.taxb) ? n(o.taxb) : null, ta = has(o.txa) ? n(o.txa) : null, tb = has(o.txb) ? n(o.txb) : null;
    var d = has(o.diff) ? n(o.diff) : null, topic = GENERIC.test(s(sheet)) ? (s(o.topic) || s(sheet)) : s(sheet), what = GENERIC.test(s(sheet)) ? '' : s(o.topic);
    /* our figure minus the other side's, whatever sign the sheet's own Difference column uses (gstr2b's report writes 2B minus books) */
    if (a != null && b != null) d = r2(a - b);
    else if (ta != null && tb != null && a == null && b == null) d = r2(ta - tb);
    else if (a != null || b != null) d = r2((a || 0) - (b || 0));
    else if (d == null && (has(o.tax1) || has(o.txv1))) {   /* one figure: a bill found on one side only */
      var one = has(o.tax1) ? n(o.tax1) : n(o.txv1), K = kindOf(topic);
      if (K && K.k === 'no2bbook') { b = one; d = -one; } else { a = one; d = one; }
    }
    if (d == null) return { skip: 'noamount' };
    if (!d && !s(o.reason)) return { skip: 'nodiff' };
    var g = s(o.gstin).toUpperCase(), x = { sheet: sheet, r: o._r, point: s(o.point).replace(/^point\s*/i, ''), topic: topic, what: what, party: s(o.party), gstin: g, no: s(o.no),
      date: T.date(o.date) || s(o.date), a: a, b: b, ta: ta, tb: tb, diff: r2(d), reason: s(o.reason), proof: s(o.proof), warn: '' };
    if (g && !gstinOk(g)) x.warn = 'gstin';
    return x;
  }
  var SKIPWHY = { total: 'A total line (left out so nothing is counted twice)', noamount: 'No amount in this row', nodiff: 'Both figures are the same (no difference)' };

  /* ---------- the notice ---------- */
  /* points typed one a line: "ITC in GSTR-3B more than GSTR-2B | 45000" (the amount is optional) */
  function points(text) {
    return s(text).split(/\r?\n/).map(function (l) { return l.replace(/^\s*(\d+[.)]|point\s*\d+[:.)]?|[-*])\s*/i, '').trim(); }).filter(Boolean).map(function (l, i) {
      var p = l.split('|').map(s), amt = p.length > 1 ? n(p[p.length - 1]) : 0;
      return { no: i + 1, text: p.length > 1 && amt ? p.slice(0, -1).join(' | ') : l, amt: amt };
    });
  }
  /* the section of DRC-01A by period: FY 2024-25 onwards s.74A (Finance Act 2024), before that s.73 (s.74 for fraud cases: the user picks) */
  function sectionFor(fyStart) { return +fyStart >= 2024 ? '74A' : '73'; }
  function fyOf(period) { var m = /(20\d\d)\s*[-–]\s*(\d\d|20\d\d)/.exec(s(period)); if (m) return +m[1]; var w = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s,.-]*(20\d\d)/i.exec(s(period)); if (w) { var mo = 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(w[1].toLowerCase()) / 3 + 1; return mo >= 4 ? +w[2] : +w[2] - 1; } var d = /(\d{1,2})[-\/](20\d\d)/.exec(s(period)); if (d) return +d[1] >= 4 ? +d[2] : +d[2] - 1; return 0; }
  /* when the reply is due: ASMT-10 = the date in the notice, at most 30 days from service unless the officer allows more (Rule 99(1));
     DRC-01A = the date given in Part A (Rule 142(2A)) */
  function due(N) {
    if (N.kind === 'drc01a') return { date: N.replyBy || '', rule: 'Part B is to be filed by the date given in Part A of the intimation (Rule 142(2A) of the CGST Rules). After that date a show cause notice may be issued.' };
    var max = N.served ? addDays(N.served, 30) : N.refDate ? addDays(N.refDate, 30) : '';
    return { date: N.replyBy || max, max: max, rule: 'Reply in ASMT-11 by the date in the notice: at most 30 days from the date the notice was served, unless the officer allows more time (Rule 99(1) of the CGST Rules).' };
  }

  /* ---------- groups of rows and points of the reply ---------- */
  function group(rows) {
    var G = {}, order = [];
    rows.forEach(function (x) { var k = key(x.topic); if (!G[k]) { G[k] = { key: k, topic: x.topic, rows: [], diff: 0, points: {} }; order.push(k); } var g = G[k]; g.rows.push(x); g.diff = r2(g.diff + x.diff); if (x.point) g.points[x.point] = 1; });
    return order.map(function (k) { return G[k]; });
  }
  /* what each kind of difference is about (from the sheet names of our tools and usual words); the reason and proof are BLANKS to fill */
  var KINDS = [
    { k: 'nobook2b', re: /(purchase bills|books|purchase register).*not in (gstr-?)?2[ab]|not in (gstr-?)?2[ab]|supplier.*not (reported|filed)|nothing in (this )?gstr-?2[ab]|bills,? not in *$|onlybooks/i, words: /2b|2a|itc|credit|input/,
      reason: 'The supplier reported these invoices in the GSTR-1 of a later period ([month and year]) / the supplier has been asked to report them. The goods or services were received and the tax was paid to the supplier.',
      proof: 'Tax invoices, proof of receipt (e-way bill / goods receipt note), proof of payment to the supplier, GSTR-2B of the later period' },
    { k: 'no2bbook', re: /(in )?gstr-?2[ab],? not in|only2b|not in (your|our) (books|purchase)/i, words: /2b|2a|itc|credit|input/,
      reason: 'These invoices [were not received / were recorded in the books of a later month / were not claimed]. No credit was taken on them in GSTR-3B.',
      proof: 'Purchase register, GSTR-3B of the months concerned' },
    { k: 'num', re: /bill number|invoice number|numdiff|number differs/i, words: /2b|itc|invoice/,
      reason: 'These are the same invoices; the invoice number was recorded as [...] in our books and as [...] by the supplier.',
      proof: 'Copies of the invoices' },
    { k: 'amt', re: /amount|date differs|figures differ|value differs|\bdiff\b/i, words: /2b|itc|value|amount/,
      reason: 'The difference is due to [a typing error / a credit note / rounding] in [our record / the supplier\'s record].',
      proof: 'Copies of the invoices and credit notes, the supplier\'s confirmation' },
    { k: 'noitc', re: /itc not available|not available|ineligible|blocked/i, words: /itc|credit|available/,
      reason: 'No credit was taken on these invoices in GSTR-3B / the credit was reversed in GSTR-3B of [month and year].',
      proof: 'GSTR-3B showing the reversal (Table 4B)' },
    { k: 'out', re: /gstr-?1|3b.{0,12}1\b|outward|liability|sales|turnover|e-?invoice|irn/i, words: /gstr-?1|outward|liability|sales|turnover|e-?invoice|tax paid|output/,
      reason: 'The difference arises because [invoices reported in GSTR-1 of one month were taxed in GSTR-3B of another month / amendments / credit notes / advances]. The tax on these supplies has been paid in GSTR-3B of [month and year].',
      proof: 'GSTR-1 and GSTR-3B of the months concerned, sales register, month-wise reconciliation statement' }
  ];
  function kindOf(topic) { for (var i = 0; i < KINDS.length; i++) if (KINDS[i].re.test(topic)) return KINDS[i]; return null; }
  var BLANK = { reason: '[Explain the reason for this difference.]', proof: '[List the documents you attach.]' };
  /* the points of the reply: the notice's points with the groups of rows put under the best-fitting one (a row's own point no. wins);
     with no points typed, one point per group. P = points(text); groups = group(rows). -> [{ no, text, amt, groups, diff, reason, proof }] */
  function plan(P, groups, assign, edits) {
    var out = P.length ? P.map(function (p) { return { no: p.no, text: p.text, amt: p.amt, groups: [] }; }) : groups.map(function (g, i) { return { no: i + 1, text: g.topic, amt: 0, groups: [], own: 1 }; });
    groups.forEach(function (g, gi) {
      var pt = Object.keys(g.points)[0], t = null;
      var as = assign && +assign[g.key];
      if (as && out[as - 1]) t = out[as - 1];
      else if (!P.length) t = out[gi];
      else if (pt && out[+pt - 1]) t = out[+pt - 1];
      else {
        var K = kindOf(g.topic), best = -Infinity;
        out.forEach(function (p, i) { var sc = (K && K.words.test(key(p.text)) ? 2 : 0) + (p.amt && Math.abs(Math.abs(p.amt) - Math.abs(g.diff)) <= 1 ? 3 : 0) - p.groups.length * 0.1; if (sc > best) { best = sc; t = p; } });
      }
      t.groups.push(gi);
    });
    out.forEach(function (p) {
      p.diff = r2(p.groups.reduce(function (a, gi) { return a + groups[gi].diff; }, 0));
      var K = p.groups.length ? kindOf(groups[p.groups[0]].topic) : null, own = p.groups.map(function (gi) { return groups[gi].rows; }).reduce(function (a, b) { return a.concat(b); }, []);
      var rs = uniq(own.map(function (x) { return x.reason; })), pf = uniq(own.map(function (x) { return x.proof; }));
      p.reason = rs.length ? rs.join('; ') : (K || BLANK).reason;
      p.proof = pf.length ? pf.join('; ') : (K || BLANK).proof;
      p.rows = own.length; p.auto = { reason: p.reason, proof: p.proof };
      var e = edits && edits[p.no];
      if (e) { if (e.reason != null && s(e.reason) !== '') p.reason = e.reason; if (e.proof != null && s(e.proof) !== '') p.proof = e.proof; if (e.text != null && s(e.text) !== '') p.text = e.text; p.admit = n(e.admit); }
    });
    return out;
  }
  function uniq(a) { var seen = {}; return a.filter(function (x) { x = s(x); if (!x || seen[key(x)]) return false; seen[key(x)] = 1; return true; }); }

  /* ---------- the reply ---------- */
  /* P = plan() with the visitor's edits ({ reason, proof, admit (amount admitted on this point), text }); groups = group(rows); N = notice;
     paid = { igst, cgst, sgst, cess, interest, others, via, arn, date } */
  function annexRef(p, groups) { return p.rows ? ' The ' + p.rows + ' item' + (p.rows === 1 ? '' : 's') + ' behind this difference ' + (p.rows === 1 ? 'is' : 'are') + ' listed in Annexure A under point ' + p.no + '.' : ''; }
  function replyText(p, groups) {
    var t = [];
    if (p.diff) t.push('Difference worked out from our records: Rs ' + money(Math.abs(p.diff)) + '.');
    if (r2(p.admit)) t.push('Rs ' + money(p.admit) + ' of this is admitted and paid (details in part 6).');
    t.push(s(p.reason) || BLANK.reason);
    var an = annexRef(p, groups); if (an) t.push(an.trim());
    t.push('Documents attached: ' + (s(p.proof) || BLANK.proof) + '.');
    return t.join(' ');
  }
  function paidRows(paid) {
    paid = paid || {};
    var rows = [['IGST', n(paid.igst)], ['CGST', n(paid.cgst)], ['SGST / UTGST', n(paid.sgst)], ['Cess', n(paid.cess)]];
    var tax = rows.reduce(function (a, r) { return a + r[1]; }, 0), int = n(paid.interest), oth = n(paid.others);
    return { rows: rows, tax: r2(tax), interest: r2(int), others: r2(oth), total: r2(tax + int + oth) };
  }
  function v(o, k) { var x = s(o && o[k]); return x || B; }
  function letter(N, P, groups, paid) {
    N = N || {}; var b = [], pr = paidRows(paid);
    var signer = ['Signature of Authorised Signatory', 'Name: ' + v(N, 'signer'), 'Designation / Status: ' + v(N, 'desig'), 'Date: ' + (fdate(N.date) || B), 'Place: ' + v(N, 'place')];
    if (N.kind === 'drc01a') {
      var sec = s(N.section) || sectionFor(fyOf(N.period));
      var secTxt = sec === '74A' ? 'section 74A' : 'section ' + sec + '(5)';
      b.push(['title', 'FORM GST DRC-01A, PART B']);
      b.push(['p', 'Reply to the communication for payment before issue of Show Cause Notice [See Rule 142 (2A)]']);
      b.push(['p', 'No.: ' + v(N, 'ourRef') + '<br>Date: ' + (fdate(N.date) || B)]);
      b.push(['p', 'To<br>The Proper Officer,<br>' + v(N, 'officer') + (s(N.jurisdiction) ? '<br>' + s(N.jurisdiction) : '<br>Wing / Jurisdiction: ' + B)]);
      b.push(['p', 'Sub.: Case Proceeding Reference No. ' + v(N, 'refNo') + ' - Payment / Submissions in response to liability intimated under ' + secTxt + ' - reg.']);
      b.push(['p', 'Please refer to Intimation ID ' + v(N, 'intimId') + ' dated ' + (fdate(N.refDate) || B) + ' in respect of Case ID ' + v(N, 'caseId') + ' vide which the liability of tax payable as ascertained under ' + secTxt + ' was intimated' + (s(N.period) ? ', for the period ' + s(N.period) : '') + '.']);
      b.push(['p', 'In this regard,']);
      if (pr.total > 0) b.push(['p', 'A. this is to inform that the said liability is discharged partially to the extent of Rs ' + money(pr.total) + ' through ' + (s(paid && paid.via) || 'FORM GST DRC-03') + (s(paid && paid.arn) ? ' (ARN ' + s(paid.arn) + (paid.date ? ', dated ' + fdate(paid.date) : '') + ')' : '') + ' and the submissions regarding the remaining liability are given below:']);
      else b.push(['p', 'B. the said liability is not acceptable and the submissions in this regard are given below:']);
      b.push(['table', [['Sr. No.', 'Point in the intimation', 'Amount in the intimation (Rs)', 'Submission']].concat(P.map(function (p) { return [String(p.no), s(p.text) || B, p.amt ? money(p.amt) : '-', replyText(p, groups)]; }))]);
      if (pr.total > 0) b.push(['table', [['Act', 'Tax (Rs)', 'Interest (Rs)', 'Others (Rs)', 'Total (Rs)']].concat(pr.rows.filter(function (r) { return r[1]; }).map(function (r) { return [r[0], money(r[1]), '', '', '']; })).concat([['Total', money(pr.tax), money(pr.interest), money(pr.others), money(pr.total)]])]);
      b.push(['p', 'We request that the intimation be dropped to the extent explained above, and that we be heard in person before any show cause notice is issued.']);
      b.push(['sign', ['Authorised Signatory', 'Name: ' + v(N, 'signer'), 'GSTIN: ' + v(N, 'gstin'), 'Address: ' + v(N, 'address')]]);
      b.push(['note', 'Part B is filed on the GST portal against the intimation, by the date given in Part A, with Annexure A and the documents. A payment made through DRC-03 before the show cause notice is shown in option A.']);
    } else {
      b.push(['title', 'FORM GST ASMT-11']);
      b.push(['p', '[See rule 99(2)]<br>Reply to the notice issued under section 61 intimating discrepancies in the return']);
      b.push(['table', [['', ''], ['1. GSTIN', v(N, 'gstin')], ['2. Name', v(N, 'name')], ['3. Details of the notice', 'Reference No. ' + v(N, 'refNo') + ', Date ' + (fdate(N.refDate) || B)], ['4. Tax Period', v(N, 'period')]]]);
      b.push(['h', '5. Reply to the discrepancies']);
      b.push(['table', [['Sr. No.', 'Discrepancy', 'Reply']].concat(P.map(function (p) { return [String(p.no), (s(p.text) || B) + (p.amt ? ' (Rs ' + money(p.amt) + ' as per the notice)' : ''), replyText(p, groups)]; }))]);
      b.push(['h', '6. Amount admitted and paid, if any']);
      b.push(['table', [['Act', 'Tax (Rs)', 'Interest (Rs)', 'Others (Rs)', 'Total (Rs)']].concat(pr.total > 0 ? pr.rows.filter(function (r) { return r[1]; }).map(function (r) { return [r[0], money(r[1]), '', '', '']; }).concat([['Total', money(pr.tax), money(pr.interest), money(pr.others), money(pr.total)]]) : [['Nil', '-', '-', '-', '-']])]);
      if (pr.total > 0 && s(paid && paid.arn)) b.push(['p', 'Paid through ' + (s(paid.via) || 'FORM GST DRC-03') + ', ARN ' + s(paid.arn) + (paid.date ? ' dated ' + fdate(paid.date) : '') + '.']);
      b.push(['h', '7. Verification']);
      b.push(['p', 'I ' + v(N, 'signer') + ' hereby solemnly affirm and declare that the information given hereinabove is true and correct to the best of my knowledge and belief and nothing has been concealed therefrom.']);
      b.push(['sign', signer]);
      b.push(['note', 'The reply in ASMT-11 is filed on the GST portal against the notice, with Annexure A and the documents. If the officer accepts it, the order is issued in ASMT-12 (Rule 99(3)).']);
    }
    return b;
  }
  /* Annexure A: every row, by point */
  function annexure(P, groups) {
    var head = ['Point', 'Discrepancy', 'Party', 'GSTIN', 'Bill no.', 'Date', 'As per our records (Rs)', 'As per the other side (Rs)', 'Difference (Rs)', 'Reason', 'Proof attached'], rows = [head];
    P.forEach(function (p) { p.groups.forEach(function (gi) { groups[gi].rows.forEach(function (x) {
      rows.push([p.no, x.topic + (x.what ? ' (' + x.what + ')' : ''), x.party, x.gstin, x.no, x.date, x.a != null ? r2(x.a) : x.ta != null ? r2(x.ta) : '', x.b != null ? r2(x.b) : x.tb != null ? r2(x.tb) : '', x.diff, x.reason, x.proof]);
    }); }); });
    return rows;
  }
  function blocksText(blocks) {
    return blocks.map(function (b) {
      if (b[0] === 'table') return b[1].map(function (r) { return r.join(' | '); }).join('\n');
      if (b[0] === 'sign') return b[1].join('\n');
      if (b[0] === 'note') return 'Note: ' + b[1];
      return String(b[1]).replace(/<br>/g, '\n');
    }).join('\n\n') + '\n\n' + DISC;
  }
  var DISC = 'Help with drafting only, not legal advice. Check the reply and the figures with a tax professional before filing.';
  /* Excel: the reply table, Annexure A, and the notice details */
  function sheets(N, P, groups, paid) {
    var rt = [['Sr. No.', 'Discrepancy', 'Amount in the notice (Rs)', 'Difference from our records (Rs)', 'Admitted and paid (Rs)', 'Reason', 'Proof attached', 'Items in Annexure A']];
    P.forEach(function (p) { rt.push([p.no, p.text, p.amt || '', p.diff, r2(p.admit) || '', p.reason, p.proof, p.rows || 0]); });
    var d = due(N || {});
    var info = [['What', 'Value'], ['Form', (N && N.kind) === 'drc01a' ? 'DRC-01A Part B' : 'ASMT-11 (reply to ASMT-10)'], ['GSTIN', s(N && N.gstin)], ['Name', s(N && N.name)], ['Notice / intimation no.', s(N && N.refNo)], ['Date of notice', fdate(N && N.refDate)], ['Tax period', s(N && N.period)], ['Reply due by', fdate(d.date)], ['Time limit', d.rule], ['', ''], ['Note', DISC]];
    return [['Reply table', rt, [8, 44, 16, 18, 16, 60, 44, 12], 'wrap'], ['Annexure A', annexure(P, groups), [7, 30, 26, 18, 14, 12, 16, 16, 14, 40, 30]], ['Notice', info, [24, 80], 'wrap']];
  }

  /* ---------- the blank list and the sample (made up; every name says Sample) ---------- */
  function blank() { return [['Mismatch list', [T.SETS.notice.cols.map(function (c) { return c.h; })], T.SETS.notice.cols.map(function (c) { return Math.max(12, c.h.length + 4); })]]; }
  function gst(st, pan) { var g = st + pan + '1Z'; return g + gstinCheck(g); }
  function sample() {
    var me = gst('03', 'AAACS1234K'), S1 = gst('03', 'AAFCS5678L'), S2 = gst('07', 'AABCP4321M'), S3 = gst('06', 'AAHFT2468P');
    var H1 = ['Supplier', 'GSTIN', 'Bill no.', 'Date', 'Taxable value', 'IGST', 'CGST', 'SGST', 'Cess', 'Tax'];
    var H2 = ['Supplier', 'GSTIN', 'Bill no (your books)', 'Bill no (2B)', 'Date (your bill)', 'Date (2B)', 'Taxable (your bill)', 'Taxable (2B)', 'Tax (your bill)', 'Tax (2B)', 'Difference', 'What differs'];
    var book = [
      { name: 'Summary', rows: [['What', 'Value'], ['Your GSTIN', me]] },
      { name: 'In your purchase bills, not in GSTR-2B', rows: [H1,
        ['Sample Steel Traders', S1, 'SST/128', '27-04-2026', '15,000', '0', '1,350', '1,350', '0', '2,700'],
        ['Sample Paints Pvt Ltd', S2, 'PP-2026-0061', '28-04-2026', '20,000.00', '3,600', '0', '0', '0', '3,600'],
        ['Total', '', '', '', '35,000', '3,600', '1,350', '1,350', '0', '6,300']] },
      { name: 'Amount or date differs', rows: [H2,
        ['Sample Steel Traders', S1, 'SST/115', 'SST/115', '18-04-2026', '18-04-2026', '22,000', '20,000', '3,960', '3,600', '-360', 'Amount']] },
      { name: '3B vs GSTR-1', rows: [['Month', 'Table', 'As per GSTR-3B', 'As per GSTR-1', 'Difference', 'Reason'],
        ['Apr-2026', 'Outward taxable supplies', '1,80,000', '1,95,000', '-15,000', ''],
        ['May-2026', 'Outward taxable supplies', '2,10,000', '2,10,000', '0', '']] }
    ];
    var notice = { kind: 'asmt10', gstin: me, name: 'Sample Trading Company', address: 'Sample Market, Ludhiana, Punjab 141001', refNo: 'ZA0304260012345', refDate: '2026-11-10', served: '2026-11-10',
      period: 'April 2026 to June 2026', officer: 'State Tax Officer, Ward 5, Ludhiana', signer: 'Sample Proprietor', desig: 'Proprietor', place: 'Ludhiana',
      points: 'ITC claimed in GSTR-3B is more than ITC in GSTR-2B | 6660\nTax on outward supplies in GSTR-3B is less than in GSTR-1 | 15000' };
    return { book: book, notice: notice, me: me };
  }

  var API = { read: read, SKIPWHY: SKIPWHY, points: points, group: group, plan: plan, kindOf: kindOf, due: due, sectionFor: sectionFor, fyOf: fyOf, letter: letter, annexure: annexure,
    replyText: replyText, paidRows: paidRows, text: blocksText, sheets: sheets, blank: blank, sample: sample, gstinOk: gstinOk, money: money, fdate: fdate, DISC: DISC };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else G.NSNotice = API;
})(typeof window !== 'undefined' ? window : this);
