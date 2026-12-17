/* Advocate's desk (advocate.niveshsahayak.in): case diary with next dates and hearing history, daily cause sheet, fees by client
   with a fee receipt, a calendar file of hearings, interest on a money decree and motor accident (MACT) compensation. Court fee,
   limitation and cheque bounce dates already live in the NSBiz free tools: linked, not copied. Case status comes from eCourts:
   the desk copies the CNR and opens the eCourts site (no login, no scraping). Working: advcore.js (NSAdv, node scripts/test_advocate.js).
   Data: data home meta 'adv-diary' + backup file. Screen words: NS.t('ad.*'); printed sheets are in English. */
(function () {
  'use strict';
  var NS = window.NS, $ = NS.$, esc = NS.esc, A = window.NSAdv, root = $('#ad');
  if (!root || !A) return;
  function T(k, v) { return NS.t(k, v); }
  var fm = function (x) { return x == null || !isFinite(x) ? '–' : Number(x).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  function today(o) { var d = new Date(); d.setDate(d.getDate() + (o || 0)); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  var D = { cases: [], me: {}, dec: { principal: '', periods: [{ from: '', to: '', rate: '' }] }, mact: { monthly: '', age: '', job: 'permanent', married: true, deps: '3', on: '', conv: { estate: '15000', consortium: '40000', consortiumCount: '1', funeral: '15000' } } };
  var tab = 'diary', open = '', q = '';
  var saveT;
  function save() { clearTimeout(saveT); saveT = setTimeout(function () { NSStore.meta('adv-diary', D).catch(function () {}); }, 400); }
  function uid() { return 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  var TABS = ['diary', 'cases', 'fees', 'decree', 'mact', 'more'];
  var CF = ['title', 'court', 'no', 'cnr', 'client', 'phone', 'side', 'opp', 'oppadv', 'filed', 'stage', 'next', 'agreed'];

  function inp(path, v, attrs) { return '<input data-p="' + path + '" value="' + esc(v == null ? '' : v) + '"' + (attrs == null ? '' : attrs) + '>'; }
  function fld(lab, path, v, wide, attrs) { return '<div class="f' + (wide ? ' wide' : '') + '"><label>' + esc(lab) + '</label>' + inp(path, v, attrs) + '</div>'; }
  function shell() {
    root.innerHTML = '<div class="cm-bar"><button type="button" class="btn sm primary" data-ad="newcase">' + esc(T('ad.newcase')) + '</button><button type="button" class="btn sm" data-ad="ics">' + esc(T('ad.ics')) + '</button>' +
      '<button type="button" class="btn sm" data-ad="bk">' + esc(T('ad.backup')) + '</button><label class="btn sm cm-file">' + esc(T('ad.restore')) + '<input type="file" accept=".nsbiz,.json,application/json" id="ad-open" hidden></label></div>' +
      '<div class="cm-tabs" role="tablist">' + TABS.map(function (k, i) { return '<button type="button" role="tab" class="btn sm' + (k === tab ? ' primary' : '') + '" aria-selected="' + (k === tab) + '" data-tab="' + k + '">' + (i + 1) + '. ' + esc(T('ad.t.' + k)) + '</button>'; }).join('') + '</div><div id="ad-body"></div>';
    body();
  }
  function caseRow(c) { return '<tr><td>' + (c.next ? NS.fmtDate(c.next) : '–') + '</td><td><button type="button" class="link" data-open="' + c.id + '">' + esc(c.title || T('ad.untitled')) + '</button><br><small>' + esc([c.no, c.court].filter(Boolean).join(', ')) + '</small></td><td>' + esc(c.stage || '') + '</td><td>' + esc(c.client || '') + '</td></tr>'; }
  function list(cs, empty) { return cs.length ? '<div class="cm-scroll"><table class="cm-grid ad-list"><thead><tr><th scope="col">' + esc(T('ad.c.next')) + '</th><th scope="col">' + esc(T('ad.c.title')) + '</th><th scope="col">' + esc(T('ad.c.stage')) + '</th><th scope="col">' + esc(T('ad.c.client')) + '</th></tr></thead><tbody>' + cs.map(caseRow).join('') + '</tbody></table></div>' : '<p class="soft">' + esc(empty) + '</p>'; }
  function body() {
    var h = '';
    if (open) return editor();
    if (tab === 'diary') {
      var t0 = today(), t1 = today(1), wk = today(7), od = A.overdue(D.cases, t0);
      h = '<p class="note">' + esc(T('ad.h.diary')) + '</p><h3>' + esc(T('ad.today')) + '</h3>' + list(A.dueOn(D.cases, t0, t0), T('ad.none')) + '<h3>' + esc(T('ad.tomorrow')) + '</h3>' + list(A.dueOn(D.cases, t1, t1), T('ad.none')) +
        '<h3>' + esc(T('ad.week')) + '</h3>' + list(A.dueOn(D.cases, today(2), wk), T('ad.none')) + (od.length ? '<h3>' + esc(T('ad.overdue')) + '</h3>' + list(od, '') : '') +
        '<div class="fgrid">' + fld(T('ad.sheetday'), '_day', t1, 0, ' type="date" id="ad-day"') + '</div><div class="row"><button type="button" class="btn primary" data-ad="sheet">' + esc(T('ad.printsheet')) + '</button></div><div id="ad-print" hidden></div>';
    } else if (tab === 'cases') {
      var cs = D.cases.filter(function (c) { return !q || JSON.stringify([c.title, c.no, c.court, c.client, c.cnr, c.opp]).toLowerCase().indexOf(q.toLowerCase()) >= 0; }).sort(function (a, b) { return (a.closed ? 1 : 0) - (b.closed ? 1 : 0) || String(a.next || '9').localeCompare(String(b.next || '9')); });
      h = '<div class="fgrid"><div class="f wide"><label for="ad-q">' + esc(T('ad.find')) + '</label><input id="ad-q" type="search" value="' + esc(q) + '"></div></div>' + list(cs, T('ad.nocases'));
    } else if (tab === 'fees') {
      var F = A.feeByClient(D.cases.filter(function (c) { return n(c.agreed) || (c.fees || []).length; }));
      h = '<p class="note">' + esc(T('ad.h.fees')) + '</p><div class="cm-scroll"><table class="cm-grid"><thead><tr><th scope="col">' + esc(T('ad.c.client')) + '</th><th scope="col">' + esc(T('ad.f.cases')) + '</th><th scope="col">' + esc(T('ad.c.agreed')) + '</th><th scope="col">' + esc(T('ad.f.got')) + '</th><th scope="col">' + esc(T('ad.f.due')) + '</th></tr></thead><tbody>' +
        F.map(function (x) { return '<tr><th scope="row">' + esc(x.client) + '</th><td>' + x.cases + '</td><td class="okc">' + fm(x.agreed) + '</td><td class="okc">' + fm(x.got) + '</td><td class="' + (x.due > 0 ? 'bad' : 'okc') + '">' + fm(x.due) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
        '<h3>' + esc(T('ad.me')) + '</h3><div class="fgrid">' + ['name', 'enrol', 'phone', 'addr'].map(function (k) { return fld(T('ad.me.' + k), 'me.' + k, D.me[k], k === 'addr'); }).join('') + '</div>';
    } else if (tab === 'decree') {
      var dc = D.dec;
      h = '<p class="note">' + esc(T('ad.h.decree')) + '</p><div class="fgrid">' + fld(T('ad.d.principal'), 'dec.principal', dc.principal, 0, ' inputmode="decimal"') + '</div><div class="cm-scroll"><table class="cm-grid"><thead><tr><th scope="col">' + esc(T('ad.d.from')) + '</th><th scope="col">' + esc(T('ad.d.to')) + '</th><th scope="col">' + esc(T('ad.d.rate')) + '</th><th></th></tr></thead><tbody>' +
        dc.periods.map(function (p, i) { return '<tr><td>' + inp('dec.periods.' + i + '.from', p.from, ' type="date" aria-label="' + esc(T('ad.d.from')) + '"') + '</td><td>' + inp('dec.periods.' + i + '.to', p.to, ' type="date" aria-label="' + esc(T('ad.d.to')) + '"') + '</td><td>' + inp('dec.periods.' + i + '.rate', p.rate, ' inputmode="decimal" aria-label="' + esc(T('ad.d.rate')) + '"') + '</td><td><button type="button" class="btn sm" data-ad="delper" data-i="' + i + '" aria-label="' + esc(T('ad.d.del')) + '">✕</button></td></tr>'; }).join('') +
        '</tbody></table></div><div class="row"><button type="button" class="btn sm" data-ad="addper">' + esc(T('ad.d.add')) + '</button><button type="button" class="btn primary" data-ad="print">' + esc(T('ad.print')) + '</button></div><div id="ad-print">' + decSheet() + '</div>';
    } else if (tab === 'mact') {
      var m = D.mact;
      h = '<p class="note">' + esc(T('ad.h.mact')) + '</p><div class="fgrid">' + fld(T('ad.m.monthly'), 'mact.monthly', m.monthly, 0, ' inputmode="decimal"') + fld(T('ad.m.age'), 'mact.age', m.age, 0, ' inputmode="numeric"') +
        '<div class="f"><label>' + esc(T('ad.m.job')) + '</label><select data-p="mact.job"><option value="permanent"' + (m.job === 'permanent' ? ' selected' : '') + '>' + esc(T('ad.m.perm')) + '</option><option value="self"' + (m.job !== 'permanent' ? ' selected' : '') + '>' + esc(T('ad.m.self')) + '</option></select></div>' +
        '<div class="f"><label class="chk"><input type="checkbox" data-p="mact.married"' + (m.married ? ' checked' : '') + '> ' + esc(T('ad.m.married')) + '</label></div>' + fld(T('ad.m.deps'), 'mact.deps', m.deps, 0, ' inputmode="numeric"') + '</div>' +
        '<h3>' + esc(T('ad.m.convh')) + '</h3><div class="fgrid">' + ['estate', 'consortium', 'consortiumCount', 'funeral'].map(function (k) { return fld(T('ad.m.' + k), 'mact.conv.' + k, m.conv[k], 0, ' inputmode="decimal"'); }).join('') + fld(T('ad.m.on'), 'mact.on', m.on, 0, ' type="date"') + '</div>' +
        '<div class="row"><button type="button" class="btn sm" data-ad="conv">' + esc(T('ad.m.convbtn')) + '</button><button type="button" class="btn primary" data-ad="print">' + esc(T('ad.print')) + '</button></div><div id="ad-print">' + mactSheet() + '</div>';
    } else {
      var L = [['https://app.niveshsahayak.in/#ftools/courtfee', 'ad.l.courtfee'], ['https://app.niveshsahayak.in/#ftools/limitation', 'ad.l.limitation'], ['https://app.niveshsahayak.in/#ftools/chequebounce', 'ad.l.cheque'], ['https://app.niveshsahayak.in/#ftools/datecalc', 'ad.l.datecalc'], ['https://drafts.niveshsahayak.in/', 'ad.l.drafts'], ['https://services.ecourts.gov.in/', 'ad.l.ecdist'], ['https://hcservices.ecourts.gov.in/', 'ad.l.echc']];
      h = '<p class="note">' + esc(T('ad.h.more')) + '</p><div class="cards">' + L.map(function (l) { return '<a href="' + l[0] + '" target="_blank" rel="noopener"><b>' + esc(T(l[1])) + '</b><span>' + esc(T(l[1] + 'd')) + '</span></a>'; }).join('') + '</div>';
    }
    $('#ad-body').innerHTML = h;
  }
  function n(v) { return A.n(v); }
  function cur() { return D.cases.filter(function (c) { return c.id === open; })[0]; }
  function editor() {
    var c = cur(); if (!c) { open = ''; return body(); }
    var h = '<div class="row"><button type="button" class="btn sm" data-ad="back">' + esc(T('ad.back')) + '</button>' + (c.cnr ? '<button type="button" class="btn sm" data-ad="ecourts">' + esc(T('ad.ecourts')) + '</button>' : '') + '<button type="button" class="btn sm" data-ad="close">' + esc(T(c.closed ? 'ad.reopen' : 'ad.closecase')) + '</button><button type="button" class="btn sm" data-ad="delcase">' + esc(T('ad.delcase')) + '</button></div>' +
      '<div class="fgrid">' + CF.map(function (k) { return fld(T('ad.c.' + k), 'case.' + k, c[k], k === 'title', k === 'next' || k === 'filed' ? ' type="date"' : k === 'agreed' ? ' inputmode="decimal"' : k === 'cnr' ? ' autocapitalize="characters" spellcheck="false"' : k === 'phone' ? ' inputmode="tel"' : ''); }).join('') + '</div>' +
      '<div class="f wide"><label>' + esc(T('ad.c.notes')) + '</label><textarea data-p="case.notes" rows="3">' + esc(c.notes || '') + '</textarea></div>' +
      '<h3>' + esc(T('ad.hear.h')) + '</h3><p class="soft">' + esc(T('ad.hear.note')) + '</p><div class="fgrid">' + fld(T('ad.hear.date'), '_hd', today(), 0, ' type="date" id="ad-hd"') + fld(T('ad.hear.what'), '_hw', '', 1, ' id="ad-hw"') + fld(T('ad.hear.next'), '_hn', '', 0, ' type="date" id="ad-hn"') + fld(T('ad.hear.stage'), '_hs', c.stage, 0, ' id="ad-hs"') + '</div>' +
      '<div class="row"><button type="button" class="btn primary" data-ad="hear">' + esc(T('ad.hear.save')) + '</button></div>' +
      ((c.hist || []).length ? '<div class="cm-scroll"><table class="cm-grid"><thead><tr><th scope="col">' + esc(T('ad.hear.date')) + '</th><th scope="col">' + esc(T('ad.hear.what')) + '</th><th scope="col">' + esc(T('ad.hear.next')) + '</th></tr></thead><tbody>' + c.hist.slice().reverse().map(function (x) { return '<tr><td>' + NS.fmtDate(x.date) + '</td><td>' + esc(x.what) + '</td><td>' + (x.next ? NS.fmtDate(x.next) : '') + '</td></tr>'; }).join('') + '</tbody></table></div>' : '') +
      '<h3>' + esc(T('ad.fee.h')) + '</h3><div class="fgrid">' + fld(T('ad.fee.date'), '_fd', today(), 0, ' type="date" id="ad-fd"') + fld(T('ad.fee.amt'), '_fa', '', 0, ' inputmode="decimal" id="ad-fa"') + fld(T('ad.fee.note'), '_fn', '', 0, ' id="ad-fn"') + '</div><div class="row"><button type="button" class="btn" data-ad="fee">' + esc(T('ad.fee.save')) + '</button></div>' +
      ((c.fees || []).length ? '<div class="cm-scroll"><table class="cm-grid"><tbody>' + c.fees.map(function (x, i) { return '<tr><td>' + NS.fmtDate(x.date) + '</td><td class="okc">' + fm(n(x.amt)) + '</td><td>' + esc(x.note || '') + '</td><td><button type="button" class="btn sm" data-ad="receipt" data-i="' + i + '">' + esc(T('ad.fee.receipt')) + '</button></td></tr>'; }).join('') + '</tbody></table></div>' : '') + '<div id="ad-print" hidden></div>';
    $('#ad-body').innerHTML = h;
  }

  /* ---------- printed (English) ---------- */
  var DISC = '<p class="cm-disc">Prepared with Nivesh Sahayak Advocate\'s Desk (advocate.niveshsahayak.in). A working aid, not legal advice: the court decides interest and compensation on the facts of each case.</p>';
  function sheetDay(day) {
    var cs = A.dueOn(D.cases, day, day), me = D.me;
    return '<div class="cm-sheet"><p class="cm-tag">' + esc(me.name || '') + '</p><h2>Cause sheet for ' + NS.fmtDate(day) + '</h2><table class="cm-tbl"><tr><th>Sl.</th><th>Court</th><th>Case</th><th>Case no. / CNR</th><th>For</th><th>Stage</th><th>Client</th></tr>' +
      cs.map(function (c, i) { return '<tr><td>' + (i + 1) + '</td><td>' + esc(c.court || '') + '</td><td>' + esc(c.title || '') + '</td><td>' + esc([c.no, c.cnr].filter(Boolean).join(' / ')) + '</td><td>' + esc(c.side || '') + '</td><td>' + esc(c.stage || '') + '</td><td>' + esc((c.client || '') + (c.phone ? ', ' + c.phone : '')) + '</td></tr>'; }).join('') + (cs.length ? '' : '<tr><td colspan="7">No case listed for this day.</td></tr>') + '</table></div>';
  }
  function receipt(c, f) {
    var me = D.me;
    return '<div class="cm-sheet"><h2>Fee receipt</h2><p class="cm-sub">' + esc(me.name || '__________') + (me.enrol ? ', Advocate (Enrolment no. ' + esc(me.enrol) + ')' : ', Advocate') + '<br>' + esc(me.addr || '') + (me.phone ? '<br>' + esc(me.phone) : '') + '</p>' +
      '<p>Received with thanks from <b>' + esc(c.client || '__________') + '</b> a sum of <b>Rs ' + fm(n(f.amt)) + '</b> (' + esc(NS.inWords(n(f.amt))) + ') on ' + NS.fmtDate(f.date) + ' towards professional fees in ' + esc(c.title || '__________') + (c.no ? ', ' + esc(c.no) : '') + (c.court ? ', ' + esc(c.court) : '') + (f.note ? ' (' + esc(f.note) + ')' : '') + '.</p>' +
      '<p style="text-align:right"><br><br>__________<br>' + esc(me.name || 'Advocate') + '</p><p class="cm-disc">Prepared with Nivesh Sahayak Advocate\'s Desk. Check whether GST applies to legal services in your case (reverse charge for business recipients).</p></div>';
  }
  function decSheet() {
    var r = A.decree(D.dec);
    return '<div class="cm-sheet"><h2>Interest on the decretal amount</h2><table class="cm-tbl kv"><tr><th>Principal sum</th><td class="n">' + fm(r.principal) + '</td></tr></table><table class="cm-tbl"><tr><th>From</th><th>To</th><th>Days</th><th>Rate % a year</th><th>Interest</th></tr>' +
      r.rows.map(function (x) { return '<tr><td>' + NS.fmtDate(x.from) + '</td><td>' + NS.fmtDate(x.to) + '</td><td class="n">' + x.days + '</td><td class="n">' + x.rate + '</td><td class="n">' + fm(x.interest) + '</td></tr>'; }).join('') +
      '<tr class="b"><td colspan="4">Total interest</td><td class="n">' + fm(r.interest) + '</td></tr><tr class="b"><td colspan="4">Principal + interest</td><td class="n">' + fm(r.total) + '</td></tr></table>' +
      '<p class="cm-foot">Simple interest on the principal at the rate for each period, on a 365-day year. Under section 34 of the Code of Civil Procedure the court fixes interest from the date of the suit to the decree, and further interest to payment not exceeding 6% a year (or up to the contractual rate, not above the rate on nationalised bank lending, where the liability arose from a commercial transaction). Use the rates in the decree.</p>' + DISC + '</div>';
  }
  function mactSheet() {
    var m = D.mact, r = A.mact(m);
    if (r.err) return '<p class="soft">' + esc(T('ad.m.empty')) + '</p>';
    return '<div class="cm-sheet"><h2>Motor accident compensation: fatal case (estimate)</h2><table class="cm-tbl kv">' +
      '<tr><th>Monthly income (after tax)</th><td class="n">' + fm(r.monthly) + '</td></tr><tr><th>Future prospects (' + (m.job === 'permanent' ? 'permanent job' : 'self-employed or fixed salary') + ', age ' + esc(m.age) + ')</th><td class="n">' + r.fp + '%</td></tr>' +
      '<tr><th>Income with future prospects</th><td class="n">' + fm(r.withFp) + '</td></tr><tr><th>Less personal and living expenses (' + esc(r.ps.why) + ')</th><td class="n">' + (r.ps.frac * 100).toFixed(2) + '%</td></tr>' +
      '<tr><th>Monthly dependency</th><td class="n">' + fm(r.dep) + '</td></tr><tr><th>Yearly dependency</th><td class="n">' + fm(r.yearly) + '</td></tr><tr><th>Multiplier for the age</th><td class="n">' + r.mult + '</td></tr>' +
      '<tr class="b"><th>Loss of dependency</th><td class="n">' + fm(r.loss) + '</td></tr><tr><th>Loss of estate</th><td class="n">' + fm(r.estate) + '</td></tr><tr><th>Loss of consortium (' + esc(m.conv.consortiumCount || 1) + ')</th><td class="n">' + fm(r.consortium) + '</td></tr><tr><th>Funeral expenses</th><td class="n">' + fm(r.funeral) + '</td></tr>' +
      '<tr class="b"><th>Total compensation (before interest)</th><td class="n">' + fm(r.total) + '</td></tr></table>' +
      '<p class="cm-foot">Method of Sarla Verma v. Delhi Transport Corporation (2009) 6 SCC 121 (multiplier table; personal expenses one-third for 2 to 3 dependants, one-fourth for 4 to 6, one-fifth above 6, half for a bachelor) and National Insurance Co. v. Pranay Sethi (2017) 16 SCC 680 (future prospects; loss of estate Rs 15,000, consortium Rs 40,000, funeral Rs 15,000, raised 10% every three years). Courts apply these with judgment on the facts; later rulings award consortium to each claimant entitled to it. Interest is added as the Tribunal orders.</p>' + DISC + '</div>';
  }

  function setPath(o, path, v) { var p = path.split('.'), x = o; for (var i = 0; i < p.length - 1; i++) { if (x[p[i]] == null) x[p[i]] = {}; x = x[p[i]]; } x[p[p.length - 1]] = v; }
  function redraw() { var pr = $('#ad-print'); if (!pr) return; if (tab === 'decree' && !open) pr.innerHTML = decSheet(); else if (tab === 'mact' && !open) pr.innerHTML = mactSheet(); }
  root.addEventListener('input', function (e) {
    var t = e.target; if (t.id === 'ad-q') { q = t.value; var pos = t.selectionStart; body(); var nq = $('#ad-q'); if (nq) { nq.focus(); nq.setSelectionRange(pos, pos); } return; }
    var p = t.getAttribute('data-p'); if (!p || p.charAt(0) === '_' || t.type === 'checkbox') return;
    if (p.indexOf('case.') === 0) { var c = cur(); if (c) c[p.slice(5)] = t.value; } else setPath(D, p, t.value);
    save(); redraw();
  });
  root.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'ad-open') { var fl = t.files[0]; if (!fl) return; fl.text().then(function (s) { var d = JSON.parse(s); if (!d || d.kind !== 'ns-advocate') throw 0; var have = {}; D.cases.forEach(function (c) { have[c.id] = 1; }); d.data.cases.forEach(function (c) { if (!have[c.id]) D.cases.push(c); }); if (!D.me.name) D.me = d.data.me || {}; save(); shell(); NS.toast(T('ad.restored', { n: d.data.cases.length })); }).catch(function () { NS.toast(T('ad.badfile')); }); return; }
    var p = t.getAttribute('data-p'); if (!p || p.charAt(0) === '_') return;
    if (t.type === 'checkbox') { setPath(D, p, t.checked); save(); redraw(); return; }
    if (t.tagName === 'SELECT') { setPath(D, p, t.value); save(); redraw(); }
  });
  root.addEventListener('click', function (e) {
    var tb = e.target.closest('[data-tab]'); if (tb) { tab = tb.getAttribute('data-tab'); open = ''; shell(); return; }
    var o = e.target.closest('[data-open]'); if (o) { open = o.getAttribute('data-open'); body(); window.scrollTo(0, root.offsetTop - 80); return; }
    var b = e.target.closest('[data-ad]'); if (!b) return;
    var a = b.getAttribute('data-ad'), c = cur();
    if (a === 'newcase') { var nc = { id: uid(), title: '', hist: [], fees: [], at: Date.now() }; D.cases.push(nc); open = nc.id; save(); body(); }
    else if (a === 'back') { open = ''; body(); }
    else if (a === 'close' && c) { c.closed = !c.closed; save(); editor(); }
    else if (a === 'delcase' && c) { if (!confirm(T('ad.delask'))) return; D.cases = D.cases.filter(function (x) { return x !== c; }); open = ''; save(); body(); }
    else if (a === 'hear' && c) { var hd = $('#ad-hd').value, hw = $('#ad-hw').value.trim(), hn = $('#ad-hn').value, hs = $('#ad-hs').value.trim(); if (!hd) return; (c.hist = c.hist || []).push({ date: hd, what: hw, next: hn }); if (hn) c.next = hn; if (hs) c.stage = hs; save(); editor(); NS.toast(T('ad.hear.done')); }
    else if (a === 'fee' && c) { var fa = A.n($('#ad-fa').value); if (!fa) return; (c.fees = c.fees || []).push({ date: $('#ad-fd').value || today(), amt: fa, note: $('#ad-fn').value.trim() }); save(); editor(); }
    else if (a === 'receipt' && c) { var pr = $('#ad-print'); pr.innerHTML = receipt(c, c.fees[+b.getAttribute('data-i')]); pr.hidden = false; window.print(); pr.hidden = true; }
    else if (a === 'ecourts' && c) { (navigator.clipboard ? navigator.clipboard.writeText(c.cnr) : Promise.reject()).catch(function () {}).then(function () { NS.toast(T('ad.cnrcopied')); }); window.open('https://services.ecourts.gov.in/', '_blank', 'noopener'); }
    else if (a === 'sheet') { var p2 = $('#ad-print'); p2.innerHTML = sheetDay($('#ad-day').value || today(1)); p2.hidden = false; window.print(); p2.hidden = true; }
    else if (a === 'print') window.print();
    else if (a === 'addper') { var last = D.dec.periods[D.dec.periods.length - 1] || {}; D.dec.periods.push({ from: last.to || '', to: '', rate: '' }); save(); body(); }
    else if (a === 'delper') { D.dec.periods.splice(+b.getAttribute('data-i'), 1); if (!D.dec.periods.length) D.dec.periods.push({ from: '', to: '', rate: '' }); save(); body(); }
    else if (a === 'conv') { var cv = A.conventional(D.mact.on || today()); D.mact.conv.estate = String(cv.estate); D.mact.conv.consortium = String(cv.consortium); D.mact.conv.funeral = String(cv.funeral); save(); body(); NS.toast(T('ad.m.convdone', { n: cv.blocks })); }
    else if (a === 'ics') dl(new Blob([A.ics(D.cases, (D.me.name || 'My') + ' hearings')], { type: 'text/calendar' }), 'hearings.ics');
    else if (a === 'bk') dl(new Blob([JSON.stringify({ kind: 'ns-advocate', v: 1, at: new Date().toISOString(), data: D }, null, 1)], { type: 'application/json' }), 'advocate-diary-' + today() + '.nsbiz');
  });
  function dl(blob, name) { var u = URL.createObjectURL(blob), l = document.createElement('a'); l.href = u; l.download = name; document.body.appendChild(l); l.click(); setTimeout(function () { URL.revokeObjectURL(u); l.remove(); }, 1500); }
  function start(m) { if (m && Array.isArray(m.cases)) { D.cases = m.cases; D.me = m.me || {}; if (m.dec) D.dec = m.dec; if (m.mact) D.mact = m.mact; } shell(); }
  NSStore.ready().then(function () { return NSStore.meta('adv-diary'); }).then(start).catch(function () { start(null); });
  document.addEventListener('ns-lang', function () { shell(); });
})();
