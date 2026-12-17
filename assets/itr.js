/* Client tax desk (itr.niveshsahayak.in): for tax practitioners with many clients. One file per client and tax year:
   statement vs books matching (Annual Information Statement / Form 168, old 26AS), advance tax instalments with interest under
   sections 424 and 425 (old 234B, 234C) worked by the App's checked calculator NSMoneyCalc (ft-money.js), late return interest
   (section 423, old 234A), and the documents list to send to the client. Files: data home meta 'itr-files' + backup file.
   Working: itrcore.js (NSItr, node scripts/test_itr.js). Screen words: NS.t('ix.*'). */
(function () {
  'use strict';
  var NS = window.NS, $ = NS.$, esc = NS.esc, I = window.NSItr, M = window.NSMoneyCalc, root = $('#ix');
  if (!root || !I) return;
  function T(k, v) { return NS.t(k, v); }
  var fm = function (x) { return x == null || !isFinite(x) ? '–' : Number(x).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var store = {}, cur = '', tab = 'client';
  var thisY = new Date().getMonth() >= 3 ? new Date().getFullYear() : new Date().getFullYear() - 1;
  function yl(y) { return y + '-' + String((+y + 1) % 100).padStart(2, '0'); }
  function uid() { return 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function fresh() { return { id: uid(), at: Date.now(), name: '', pan: '', year: thisY, phone: '', notes: '', A: '', B: '', mA: null, mB: null, tol: '1', adv: { tax: '', presumptive: false, paid: [] }, int: { assessed: '', upto: '', due: '', filed: '', tax423: '' }, docs: {} }; }
  function f() { return store[cur]; }
  var saveT;
  function save() { if (f()) f().at = Date.now(); clearTimeout(saveT); saveT = setTimeout(function () { try { localStorage.setItem('ns-itr-cur', cur); } catch (e) {} var keep = {}; Object.keys(store).forEach(function (k) { if (!blankFile(store[k])) keep[k] = store[k]; }); NSStore.meta('itr-files', keep).catch(function () {}); }, 400); }
  /* audit 3 Dec: an untouched new client is not written to the data home (opening the page no longer leaves an empty file) */
  function blankFile(x) { return !x || !(x.name || x.pan || x.A || x.B || x.phone || x.notes || (x.adv && (x.adv.tax || (x.adv.paid || []).length)) || (x.int && (x.int.assessed || x.int.due))); }
  var TABS = ['client', 'match', 'adv', 'int', 'docs'];
  var DOCS = [['all', ['pan', 'aadhaar', 'bank', 'ais', 'lastitr']], ['sal', ['f130', 'payslips', 'rent', 'lta']], ['hp', ['rentrec', 'homeloan', 'munitax']], ['cg', ['brokercg', 'mfcg', 'saledeed', 'costproof']],
    ['bus', ['books', 'gstr', 'bankall', 'loans', 'fa']], ['ded', ['lic', 'ppf', 'elss', 'mediclaim', 'donation', 'nps', 'edu']], ['oth', ['fd', 'div', 'foreign', 'crypto']]];

  function fid(path) { return 'f-' + String(path).replace(/[^A-Za-z0-9]+/g, '-'); }
  function inp(path, v, attrs) { return '<input id="' + fid(path) + '" data-p="' + path + '" value="' + esc(v == null ? '' : v) + '"' + (attrs == null ? ' inputmode="decimal"' : attrs) + '>'; }
  function fld(lab, path, v, wide, attrs) { return '<div class="f' + (wide ? ' wide' : '') + '"><label for="' + fid(path) + '">' + esc(lab) + '</label>' + inp(path, v, attrs) + '</div>'; }
  function shell() {
    var opts = Object.keys(store).sort(function (a, b) { return store[b].at - store[a].at; }).map(function (k) { var x = store[k]; return '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>' + esc((x.name || T('ix.noname')) + ' ' + yl(x.year)) + '</option>'; }).join('');
    root.innerHTML = '<div class="cm-bar"><label class="cm-pick"><span>' + esc(T('ix.file')) + '</span> <select id="ix-file">' + opts + '</select></label>' +
      '<button type="button" class="btn sm" data-ix="new">' + esc(T('ix.new')) + '</button><button type="button" class="btn sm" data-ix="del">' + esc(T('ix.del')) + '</button>' +
      '<button type="button" class="btn sm" data-ix="bk">' + esc(T('ix.backup')) + '</button><label class="btn sm cm-file">' + esc(T('ix.restore')) + '<input type="file" accept=".nsbiz,.json,application/json" id="ix-open" hidden></label></div>' +
      '<div class="cm-tabs" role="tablist">' + TABS.map(function (k, i) { return '<button type="button" role="tab" class="btn sm' + (k === tab ? ' primary' : '') + '" aria-selected="' + (k === tab) + '" data-tab="' + k + '">' + (i + 1) + '. ' + esc(T('ix.t.' + k)) + '</button>'; }).join('') + '</div><div id="ix-body"></div>';
    body();
  }
  function colSel(side, t, m, k) { return '<div class="f"><label>' + esc(T('ix.col.' + k)) + '</label><select data-col="' + side + '.' + k + '"><option value="-1">' + esc(T('ix.col.none')) + '</option>' + t.head.map(function (h, i) { return '<option value="' + i + '"' + (m[k] === i ? ' selected' : '') + '>' + esc(h) + '</option>'; }).join('') + '</select></div>'; }
  function body() {
    var x = f(), h = '';
    if (tab === 'client') {
      var ys = []; for (var y = thisY - 4; y <= thisY + 1; y++) ys.push(y);
      h = '<p class="note">' + esc(T('ix.h.client')) + '</p><div class="fgrid">' + fld(T('ix.c.name'), 'name', x.name, 0, '') + fld(T('ix.c.pan'), 'pan', x.pan, 0, ' autocapitalize="characters" spellcheck="false"') + fld(T('ix.c.phone'), 'phone', x.phone, 0, ' inputmode="tel"') +
        '<div class="f"><label>' + esc(T('ix.c.year')) + '</label><select data-p="year">' + ys.map(function (y) { return '<option value="' + y + '"' + (+x.year === y ? ' selected' : '') + '>' + yl(y) + '</option>'; }).join('') + '</select></div></div>' +
        '<div class="f wide"><label>' + esc(T('ix.c.notes')) + '</label><textarea data-p="notes" rows="4">' + esc(x.notes) + '</textarea></div>';
    } else if (tab === 'match') {
      var A = I.parse(x.A), B = I.parse(x.B), mA = x.mA || I.guess(A.head), mB = x.mB || I.guess(B.head);
      h = '<p class="note">' + esc(T('ix.h.match')) + '</p><div class="cm-two"><div><h3>' + esc(T('ix.m.stmt')) + '</h3><textarea data-p="A" rows="7" class="ix-paste" placeholder="' + esc(T('ix.m.ph')) + '">' + esc(x.A) + '</textarea><label class="btn sm cm-file">' + esc(T('ix.m.file')) + '<input type="file" data-load="A" accept=".xlsx,.csv,.txt" hidden></label>' +
        (A.head.length ? '<p class="soft">' + esc(T('ix.m.rows', { n: A.rows.length })) + '</p><div class="fgrid">' + ['name', 'tan', 'amt', 'tax'].map(function (k) { return colSel('A', A, mA, k); }).join('') + '</div>' : '') + '</div>' +
        '<div><h3>' + esc(T('ix.m.books')) + '</h3><textarea data-p="B" rows="7" class="ix-paste" placeholder="' + esc(T('ix.m.ph2')) + '">' + esc(x.B) + '</textarea><label class="btn sm cm-file">' + esc(T('ix.m.file')) + '<input type="file" data-load="B" accept=".xlsx,.csv,.txt" hidden></label>' +
        (B.head.length ? '<p class="soft">' + esc(T('ix.m.rows', { n: B.rows.length })) + '</p><div class="fgrid">' + ['name', 'tan', 'amt', 'tax'].map(function (k) { return colSel('B', B, mB, k); }).join('') + '</div>' : '') + '</div></div>' +
        '<div class="fgrid">' + fld(T('ix.m.tol'), 'tol', x.tol) + '</div><div class="row"><button type="button" class="btn primary" data-ix="print">' + esc(T('ix.print')) + '</button><button type="button" class="btn" data-ix="xl">' + esc(T('ix.excel')) + '</button></div><div id="ix-print">' + matchSheet(x) + '</div>';
    } else if (tab === 'adv') {
      var ad = x.adv;
      h = '<p class="note">' + esc(T('ix.h.adv')) + '</p><div class="fgrid">' + fld(T('ix.a.tax'), 'adv.tax', ad.tax) + '<div class="f"><label class="chk"><input type="checkbox" data-p="adv.presumptive"' + (ad.presumptive ? ' checked' : '') + '> ' + esc(T('ix.a.pres')) + '</label></div></div>' +
        '<h3>' + esc(T('ix.a.paidh')) + '</h3><div class="cm-scroll"><table class="cm-grid"><thead><tr><th scope="col">' + esc(T('ix.a.date')) + '</th><th scope="col">' + esc(T('ix.a.amt')) + '</th><th scope="col">' + esc(T('ix.a.challan')) + '</th><th></th></tr></thead><tbody>' +
        ad.paid.map(function (p, i) { return '<tr><td>' + inp('adv.paid.' + i + '.date', p.date, ' type="date" aria-label="' + esc(T('ix.a.date')) + '"') + '</td><td>' + inp('adv.paid.' + i + '.amt', p.amt, ' inputmode="decimal" aria-label="' + esc(T('ix.a.amt')) + '"') + '</td><td>' + inp('adv.paid.' + i + '.ch', p.ch, ' aria-label="' + esc(T('ix.a.challan')) + '"') + '</td><td><button type="button" class="btn sm" data-ix="delp" data-i="' + i + '" aria-label="' + esc(T('ix.a.del')) + '">✕</button></td></tr>'; }).join('') +
        '</tbody></table></div><div class="row"><button type="button" class="btn sm" data-ix="addp">' + esc(T('ix.a.add')) + '</button><button type="button" class="btn primary" data-ix="print">' + esc(T('ix.print')) + '</button></div><div id="ix-print">' + advSheet(x) + '</div>';
    } else if (tab === 'int') {
      var it = x.int;
      h = '<p class="note">' + esc(T('ix.h.int')) + '</p><h3>' + esc(T('ix.i.h424')) + '</h3><div class="fgrid">' + fld(T('ix.i.assessed'), 'int.assessed', it.assessed) + fld(T('ix.i.upto'), 'int.upto', it.upto, 0, ' type="date"') + '</div>' +
        '<h3>' + esc(T('ix.i.h423')) + '</h3><div class="fgrid">' + fld(T('ix.i.tax423'), 'int.tax423', it.tax423) + fld(T('ix.i.due'), 'int.due', it.due, 0, ' type="date"') + fld(T('ix.i.filed'), 'int.filed', it.filed, 0, ' type="date"') + '</div>' +
        '<div class="row"><button type="button" class="btn primary" data-ix="print">' + esc(T('ix.print')) + '</button></div><div id="ix-print">' + intSheet(x) + '</div>';
    } else {
      h = '<p class="note">' + esc(T('ix.h.docs')) + '</p>' + DOCS.map(function (g) { return '<h3>' + esc(T('ix.dg.' + g[0])) + '</h3><div class="ix-docs">' + g[1].map(function (k) { return '<label class="chk"><input type="checkbox" data-doc="' + k + '"' + (x.docs[k] ? ' checked' : '') + '> ' + esc(T('ix.d.' + k)) + '</label>'; }).join('') + '</div>'; }).join('') +
        '<div class="row"><button type="button" class="btn primary" data-ix="wa">' + esc(T('ix.wa')) + '</button><button type="button" class="btn" data-ix="copy">' + esc(T('ix.copy')) + '</button></div>';
    }
    $('#ix-body').innerHTML = h;
  }
  function head(x, title) { return '<div class="cm-sheet"><p class="cm-tag">' + esc(x.name || '') + (x.pan ? ' (PAN ' + esc(x.pan) + ')' : '') + '</p><h2>' + esc(title) + '</h2><p class="cm-sub">Tax year ' + yl(x.year) + '</p>'; }
  var DISC = '<p class="cm-disc">Prepared with Nivesh Sahayak Client Tax Desk (itr.niveshsahayak.in) from figures typed or pasted by the user. A working aid, not tax advice: check against the income-tax portal and the law before filing or paying.</p>';
  function maps(x) { var A = I.parse(x.A), B = I.parse(x.B); return { A: A, B: B, mA: x.mA || I.guess(A.head), mB: x.mB || I.guess(B.head) }; }
  function matchSheet(x) {
    var m = maps(x); if (!m.A.rows.length || !m.B.rows.length) return '<p class="soft">' + esc(T('ix.m.empty')) + '</p>';
    if (m.mA.amt < 0 || m.mB.amt < 0 || (m.mA.name < 0 && m.mA.tan < 0) || (m.mB.name < 0 && m.mB.tan < 0)) return '<p class="callout">' + esc(T('ix.m.cols')) + '</p>';
    var R = I.match(m.A, m.B, m.mA, m.mB, I.n(x.tol)), L = { ok: 'Agrees', diff: 'Differs', stmt: 'Only in the statement', books: 'Only in the books' };
    return head(x, 'Statement (AIS / Form 168) compared with the books') + '<p>' + R.T.ok + ' agree, ' + R.T.diff + ' differ, ' + R.T.stmt + ' only in the statement, ' + R.T.books + ' only in the books.</p>' +
      '<div class="cm-scroll"><table class="cm-tbl"><tr><th>Deductor / party</th><th>TAN</th><th>Statement: amount</th><th>Statement: tax</th><th>Books: amount</th><th>Books: tax</th><th>Difference: amount</th><th>Difference: tax</th><th>Result</th></tr>' +
      R.rows.map(function (r) { return '<tr' + (r.st8 !== 'ok' ? ' class="b"' : '') + '><td>' + esc(r.name) + '</td><td>' + esc(r.tan) + '</td><td class="n">' + fm(r.sa) + '</td><td class="n">' + fm(r.st) + '</td><td class="n">' + fm(r.ba) + '</td><td class="n">' + fm(r.bt) + '</td><td class="n">' + fm(r.da) + '</td><td class="n">' + fm(r.dt) + '</td><td>' + L[r.st8] + '</td></tr>'; }).join('') +
      '<tr class="b"><td colspan="2">Total</td><td class="n">' + fm(R.T.sa) + '</td><td class="n">' + fm(R.T.st) + '</td><td class="n">' + fm(R.T.ba) + '</td><td class="n">' + fm(R.T.bt) + '</td><td class="n">' + fm(R.T.sa - R.T.ba) + '</td><td class="n">' + fm(R.T.st - R.T.bt) + '</td><td></td></tr></table></div>' +
      '<p class="cm-foot">Rows are added up by TAN where the books carry one, otherwise by name (words like Pvt Ltd are ignored). Tax missing in the statement may mean the deductor has not filed or has quoted a wrong PAN: ask the deductor to correct its statement.</p>' + DISC + '</div>';
  }
  function advSheet(x) {
    var ad = x.adv, A = I.advance({ year: x.year, tax: ad.tax, presumptive: ad.presumptive, paid: ad.paid });
    var h = head(x, 'Advance tax instalments') + '<table class="cm-tbl"><tr><th>Due by</th><th>Share of tax</th><th>To be paid by then</th><th>Paid by then</th><th>Short</th></tr>' +
      A.rows.map(function (r) { return '<tr><td>' + NS.fmtDate(r.date) + '</td><td class="n">' + r.pct + '%</td><td class="n">' + fm(r.need) + '</td><td class="n">' + fm(r.paid) + '</td><td class="n">' + fm(r.short) + '</td></tr>'; }).join('') +
      '</table><p>Paid so far ' + fm(A.paid) + '; still to pay ' + fm(A.left) + '.</p>';
    if (M && M.it425 && I.n(ad.tax) > 0) {
      var p = A.rows.map(function (r) { return r.paid; }), o = ad.presumptive ? { tax: ad.tax, p4: p[0], presumptive: true } : { tax: ad.tax, p1: p[0], p2: p[1], p3: p[2], p4: p[3] }, r = M.it425(o);
      if (!r.err) h += '<h3>Interest for short instalments (section 425, old 234C)</h3><table class="cm-tbl"><tr><th>Instalment</th><th>Short</th><th>Rate</th><th>Interest</th></tr>' + r.rows.map(function (q) { return '<tr><td>' + q.when + (q.safe ? ' (12% / 36% paid: no interest)' : '') + '</td><td class="n">' + fm(q.short) + '</td><td class="n">' + q.rate + '%</td><td class="n">' + fm(q.interest) + '</td></tr>'; }).join('') + '<tr class="b"><td colspan="3">Total</td><td class="n">' + fm(r.total) + '</td></tr></table>' +
        '<p class="cm-foot">Worked on the tax you typed as the estimate. Section 425 does not charge interest on a shortfall from capital gains, dividends, winnings or the first year of business income paid in a later instalment: take those out yourself.</p>';
    }
    return h + DISC + '</div>';
  }
  function intSheet(x) {
    var it = x.int, h = head(x, 'Interest on income tax'), any = false;
    if (M && M.it424 && I.n(it.assessed) > 0 && it.upto) { any = true; var adv = (x.adv.paid || []).filter(function (p) { return p.date && p.date <= (+x.year + 1) + '-03-31'; }).reduce(function (s, p) { return s + I.n(p.amt); }, 0), r = M.it424({ assessed: it.assessed, adv: adv, year: x.year, upto: it.upto });
      h += '<h3>Advance tax less than 90% (section 424, old 234B)</h3>' + (r.err ? '<p>' + esc(r.err) + '</p>' : r.none ? '<p>' + esc(r.note) + '</p>' : '<table class="cm-tbl kv"><tr><th>Assessed tax</th><td class="n">' + fm(I.n(it.assessed)) + '</td></tr><tr><th>Advance tax paid by 31 March</th><td class="n">' + fm(adv) + '</td></tr><tr><th>Shortfall</th><td class="n">' + fm(r.base) + '</td></tr><tr><th>Months (from 1 April after the tax year)</th><td class="n">' + r.months + '</td></tr><tr class="b"><th>Interest at 1% a month</th><td class="n">' + fm(r.interest) + '</td></tr></table>'); }
    if (M && M.it423 && it.due && it.filed) { any = true; var s = M.it423({ tax: it.tax423, due: it.due, filed: it.filed });
      h += '<h3>Return filed after the due date (section 423, old 234A)</h3>' + (s.err ? '<p>' + esc(s.err) + '</p>' : '<table class="cm-tbl kv"><tr><th>Tax unpaid</th><td class="n">' + fm(s.base) + '</td></tr><tr><th>Months late</th><td class="n">' + s.months + '</td></tr><tr class="b"><th>Interest at 1% a month</th><td class="n">' + fm(s.interest) + '</td></tr></table>'); }
    if (!any) h += '<p class="soft">' + esc(T('ix.i.empty')) + '</p>';
    return h + '<p class="cm-foot">Interest under the Income-tax Act 2025 (sections 423 and 424) as read on incometaxindia.gov.in on 25 November 2026 for the Nivesh Sahayak late interest calculator; a part of a month counts as a full month. An estimate, not an assessment.</p>' + DISC + '</div>';
  }
  function docText(x) {
    var L = []; DOCS.forEach(function (g) { var items = g[1].filter(function (k) { return x.docs[k]; }); if (items.length) { L.push(T('ix.dg.' + g[0]) + ':'); items.forEach(function (k) { L.push('- ' + T('ix.d.' + k)); }); } });
    return T('ix.d.intro', { name: x.name || '', y: yl(x.year) }) + '\n\n' + L.join('\n');
  }

  function setPath(o, path, v) { var p = path.split('.'), q = o; for (var i = 0; i < p.length - 1; i++) { if (q[p[i]] == null) q[p[i]] = {}; q = q[p[i]]; } q[p[p.length - 1]] = v; }
  function redraw() { var pr = $('#ix-print'); if (!pr) return; var x = f(); pr.innerHTML = tab === 'match' ? matchSheet(x) : tab === 'adv' ? advSheet(x) : tab === 'int' ? intSheet(x) : ''; }
  var reT;
  root.addEventListener('input', function (e) {
    var p = e.target.getAttribute('data-p'); if (!p || e.target.type === 'checkbox') return;
    setPath(f(), p, e.target.value); if (p === 'A') f().mA = null; if (p === 'B') f().mB = null; save();
    clearTimeout(reT); reT = setTimeout(function () { if (p === 'A' || p === 'B') body(); else redraw(); }, p === 'A' || p === 'B' ? 700 : 0);
  });
  root.addEventListener('change', function (e) {
    var x = f(), t = e.target;
    if (t.id === 'ix-file') { cur = t.value; save(); shell(); return; }
    if (t.id === 'ix-open') { var fl = t.files[0]; if (!fl) return; fl.text().then(function (s) { var d = JSON.parse(s); if (!d || d.kind !== 'ns-itr') throw 0; d.files.forEach(function (q) { q.id = q.id || uid(); store[q.id] = q; cur = q.id; }); save(); shell(); NS.toast(T('ix.restored', { n: d.files.length })); }).catch(function () { NS.toast(T('ix.badfile')); }); return; }
    var ld = t.getAttribute('data-load');
    if (ld) { var fl2 = t.files[0]; if (!fl2 || !NS.xlsx) return; NS.xlsx.read(fl2).then(function (rows) { x[ld] = rows.map(function (r) { return r.join('\t'); }).join('\n'); x['m' + ld] = null; save(); body(); }).catch(function () { NS.toast(T('ix.m.bad')); }); return; }
    var col = t.getAttribute('data-col');
    if (col) { var sd = col.split('.'), mm = maps(x); x['m' + sd[0]] = x['m' + sd[0]] || mm['m' + sd[0]]; x['m' + sd[0]][sd[1]] = +t.value; save(); redraw(); return; }
    var dk = t.getAttribute('data-doc'); if (dk) { x.docs[dk] = t.checked; save(); return; }
    var p = t.getAttribute('data-p'); if (!p) return;
    if (t.type === 'checkbox') { setPath(x, p, t.checked); save(); redraw(); return; }
    if (t.tagName === 'SELECT') { setPath(x, p, t.value); save(); shell(); }
    if (p === 'name') shell();
  });
  root.addEventListener('click', function (e) {
    var tb = e.target.closest('[data-tab]'); if (tb) { tab = tb.getAttribute('data-tab'); shell(); return; }
    var b = e.target.closest('[data-ix]'); if (!b) return;
    var a = b.getAttribute('data-ix'), x = f();
    if (a === 'new') { var z = fresh(); store[z.id] = z; cur = z.id; tab = 'client'; save(); shell(); }
    else if (a === 'del') { if (!confirm(T('ix.delask'))) return; delete store[cur]; cur = Object.keys(store)[0]; if (!cur) { var w = fresh(); store[w.id] = w; cur = w.id; } save(); shell(); }
    else if (a === 'bk') dl(new Blob([JSON.stringify({ kind: 'ns-itr', v: 1, at: new Date().toISOString(), files: Object.keys(store).map(function (k) { return store[k]; }) }, null, 1)], { type: 'application/json' }), 'client-tax-files-' + new Date().toISOString().slice(0, 10) + '.nsbiz');
    else if (a === 'addp') { x.adv.paid.push({ date: '', amt: '', ch: '' }); save(); body(); }
    else if (a === 'delp') { x.adv.paid.splice(+b.getAttribute('data-i'), 1); save(); body(); }
    else if (a === 'print') window.print();
    else if (a === 'wa') { var ph = String(x.phone || '').replace(/\D/g, ''); if (ph.length === 10) ph = '91' + ph; window.open('https://wa.me/' + (ph || '') + '?text=' + encodeURIComponent(docText(x)), '_blank', 'noopener'); }
    else if (a === 'copy') { (navigator.clipboard ? navigator.clipboard.writeText(docText(x)) : Promise.reject()).then(function () { NS.toast(T('ix.copied')); }, function () { NS.toast(T('ix.nocopy')); }); }
    else if (a === 'xl' && NS.xlsx && NS.xlsx.write) { var m = maps(x), R = I.match(m.A, m.B, m.mA, m.mB, I.n(x.tol));
      dl(NS.xlsx.write([['Comparison', [['Deductor / party', 'TAN', 'Statement amount', 'Statement tax', 'Books amount', 'Books tax', 'Difference amount', 'Difference tax', 'Result']].concat(R.rows.map(function (r) { return [r.name, r.tan, r.sa == null ? '' : r.sa, r.st == null ? '' : r.st, r.ba == null ? '' : r.ba, r.bt == null ? '' : r.bt, r.da, r.dt, r.st8]; })), [34]]]), (x.name || 'client').replace(/[^\w -]+/g, '') + ' ' + yl(x.year) + ' statement vs books.xlsx'); }
  });
  function dl(blob, name) { var u = URL.createObjectURL(blob), l = document.createElement('a'); l.href = u; l.download = name; document.body.appendChild(l); l.click(); setTimeout(function () { URL.revokeObjectURL(u); l.remove(); }, 1500); }
  try { cur = localStorage.getItem('ns-itr-cur') || ''; } catch (e) {}
  function start(m) { store = m && typeof m === 'object' && !Array.isArray(m) ? m : {}; if (!store[cur]) cur = Object.keys(store)[0] || ''; if (!cur) { var z = fresh(); store[z.id] = z; cur = z.id; } shell(); }
  NSStore.ready().then(function () { return NSStore.meta('itr-files'); }).then(start).catch(function () { start(null); });
  document.addEventListener('ns-lang', function () { if (f()) shell(); });
})();
