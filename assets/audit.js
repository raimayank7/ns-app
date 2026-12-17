/* Audit and accounts kit (audit.niveshsahayak.in): one file per client and year with the fixed asset register (Companies Act and
   income-tax depreciation, deferred tax), cash flow statement, Schedule III ratios, CARO 2020 checklist, and certificate and letter
   formats. Arithmetic: auditcore.js (NSAudit, node scripts/test_auditkit.js). Files are kept in the data home on this device (meta
   'audit-files') and in a backup file; nothing is sent anywhere. Screen words: NS.t('au.*'); printed sheets are in English. */
(function () {
  'use strict';
  var NS = window.NS, $ = NS.$, esc = NS.esc, A = window.NSAudit, root = $('#au');
  if (!root || !A) return;
  function T(k, v) { return NS.t(k, v); }
  var n = A.n, fm = function (x) { return x == null || !isFinite(x) ? '–' : Number(x).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var rt = function (x) { return x == null || !isFinite(x) ? '–' : x.toFixed(2); };
  var store = {}, cur = '', tab = 'client';
  var thisFy = new Date().getMonth() >= 3 ? new Date().getFullYear() : new Date().getFullYear() - 1;
  function fyl(y) { return y + '-' + String((y + 1) % 100).padStart(2, '0'); }
  function uid() { return 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function fresh() { return { id: uid(), at: Date.now(), name: '', entity: 'company', pan: '', fy: thisFy - 1, taxPc: '25.168', assets: [], openings: {}, cf: {}, rcy: {}, rpy: {}, caro: { type: 'private', items: {} }, cert: { kind: 'networth', f: {} } }; }
  function f() { return store[cur]; }
  var saveT;
  function save() { if (f()) f().at = Date.now(); clearTimeout(saveT); saveT = setTimeout(function () { try { localStorage.setItem('ns-audit-cur', cur); } catch (e) {} NSStore.meta('audit-files', store).catch(function () {}); }, 400); }
  function firm() { try { return JSON.parse(localStorage.getItem('ns-audit-firm') || '{}'); } catch (e) { return {}; } }

  /* CARO 2020, paragraph 3: what each clause asks (summary in plain words; the order itself has the exact wording) */
  var CARO = [
    ['i', 'Property, plant and equipment and intangibles: proper records, physical verification, title deeds held in the company\'s name, revaluation, benami proceedings'],
    ['ii', 'Inventory: physical verification and discrepancies of 10% or more; working capital above Rs 5 crore on security of current assets and whether quarterly returns agree with the books'],
    ['iii', 'Investments, guarantees, security, loans and advances given: amounts, terms not prejudicial, repayment schedule, overdue amounts, renewals and loans repayable on demand'],
    ['iv', 'Loans, investments, guarantees and security: compliance with sections 185 and 186'],
    ['v', 'Deposits and deemed deposits: compliance with RBI directions, sections 73 to 76 and the rules'],
    ['vi', 'Cost records under section 148(1), where the Central Government has specified them'],
    ['vii', 'Statutory dues (GST, PF, ESI, income tax, customs, cess and others): regular deposit, dues outstanding over six months, disputed dues not deposited'],
    ['viii', 'Income not recorded in the books but surrendered or disclosed in tax assessments'],
    ['ix', 'Loans and borrowings: default in repayment, wilful defaulter, term loans used for their purpose, short-term funds used for long-term purposes, funds for subsidiaries'],
    ['x', 'Money raised by public offer or term loans and preferential allotment or private placement of shares or debentures: used for the stated purpose, section 42 and 62'],
    ['xi', 'Fraud by or on the company, report under section 143(12), whistle-blower complaints'],
    ['xii', 'Nidhi company: net owned funds to deposits ratio, 10% unencumbered term deposits, default on interest or repayment'],
    ['xiii', 'Related party transactions: compliance with sections 177 and 188 and disclosure in the financial statements'],
    ['xiv', 'Internal audit system in line with the size and nature of business; reports considered by the auditor'],
    ['xv', 'Non-cash transactions with directors or persons connected (section 192)'],
    ['xvi', 'Registration under section 45-IA of the RBI Act; core investment company matters'],
    ['xvii', 'Cash losses in the year and the year before'],
    ['xviii', 'Resignation of the statutory auditors and issues raised by them'],
    ['xix', 'Material uncertainty about meeting liabilities due within one year of the balance sheet date'],
    ['xx', 'Corporate social responsibility: unspent amount transferred to a Schedule VII fund or the unspent CSR account in time'],
    ['xxi', 'Qualifications or adverse remarks in the CARO reports of companies included in the consolidated financial statements']
  ];
  var CF = [['op', ['pbt', 'dep', 'intExp', 'intInc', 'divInc', 'gainFA']], ['wc', ['inv0', 'inv1', 'rec0', 'rec1', 'oca0', 'oca1', 'pay0', 'pay1', 'ocl0', 'ocl1', 'taxPaid']], ['inv', ['faBought', 'faSold', 'invBought', 'invSold']], ['fin', ['borrowIn', 'borrowOut', 'capitalIn', 'intPaid', 'divPaid']], ['cash', ['cash0', 'cash1']]];
  var CERTS = {
    networth: ['name', 'pan', 'addr', 'asOn', 'purpose', 'assets', 'liabs'],
    turnover: ['name', 'pan', 'gstin', 'addr', 'purpose', 'years'],
    utilisation: ['name', 'addr', 'scheme', 'sanction', 'received', 'uses', 'period'],
    engagement: ['name', 'addr', 'entityType', 'fy', 'scope', 'fees', 'mgmt'],
    representation: ['name', 'addr', 'fy', 'mgmt', 'extra']
  };
  var FIRMF = ['firm', 'frn', 'partner', 'memno', 'place', 'date', 'udin'];
  var TABS = ['client', 'fa', 'cf', 'ratio', 'caro', 'cert'];

  function inp(path, v, attrs) { return '<input data-p="' + path + '" value="' + esc(v == null ? '' : v) + '"' + (attrs == null ? ' inputmode="decimal"' : attrs) + '>'; }
  function fld(lab, path, v, wide, attrs) { return '<div class="f' + (wide ? ' wide' : '') + '"><label>' + esc(lab) + '</label>' + inp(path, v, attrs) + '</div>'; }
  function txt(lab, path, v, ph) { return '<div class="f wide"><label>' + esc(lab) + '</label><textarea data-p="' + path + '" rows="4" placeholder="' + esc(ph || '') + '">' + esc(v || '') + '</textarea></div>'; }
  function sel(lab, path, v, opts, pre) { return '<div class="f"><label>' + esc(lab) + '</label><select data-p="' + path + '">' + opts.map(function (o) { var k = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : T((pre || 'au.o.') + o); return '<option value="' + esc(k) + '"' + (String(k) === String(v) ? ' selected' : '') + '>' + esc(l) + '</option>'; }).join('') + '</select></div>'; }

  function shell() {
    var opts = Object.keys(store).sort(function (a, b) { return store[b].at - store[a].at; }).map(function (k) { var x = store[k]; return '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>' + esc((x.name || T('au.noname')) + ' ' + fyl(+x.fy)) + '</option>'; }).join('');
    root.innerHTML = '<div class="cm-bar"><label class="cm-pick"><span>' + esc(T('au.file')) + '</span> <select id="au-file">' + opts + '</select></label>' +
      '<button type="button" class="btn sm" data-au="new">' + esc(T('au.new')) + '</button><button type="button" class="btn sm" data-au="next">' + esc(T('au.nextyr')) + '</button><button type="button" class="btn sm" data-au="del">' + esc(T('au.del')) + '</button>' +
      '<button type="button" class="btn sm" data-au="bk">' + esc(T('au.backup')) + '</button><label class="btn sm cm-file">' + esc(T('au.restore')) + '<input type="file" accept=".nsbiz,.json,application/json" id="au-open" hidden></label></div>' +
      '<div class="cm-tabs" role="tablist">' + TABS.map(function (k, i) { return '<button type="button" role="tab" class="btn sm' + (k === tab ? ' primary' : '') + '" aria-selected="' + (k === tab) + '" data-tab="' + k + '">' + (i + 1) + '. ' + esc(T('au.t.' + k)) + '</button>'; }).join('') + '</div><div id="au-body"></div>';
    body();
  }
  function body() {
    var x = f(), h = '';
    if (tab === 'client') {
      var years = []; for (var y = thisFy - 6; y <= thisFy; y++) years.push([y, fyl(y)]);
      h = '<p class="note">' + esc(T('au.h.client')) + '</p><div class="fgrid">' + fld(T('au.c.name'), 'name', x.name, 0, '') + fld(T('au.c.pan'), 'pan', x.pan, 0, ' autocapitalize="characters"') +
        sel(T('au.c.entity'), 'entity', x.entity, ['company', 'llp', 'firm', 'proprietor', 'trust']) + sel(T('au.c.fy'), 'fy', x.fy, years) + fld(T('au.c.taxpc'), 'taxPc', x.taxPc) + '</div>' +
        '<h3>' + esc(T('au.c.firmh')) + '</h3><p class="soft">' + esc(T('au.c.firmnote')) + '</p><div class="fgrid">' + FIRMF.map(function (k) { return fld(T('au.fm.' + k), 'firm.' + k, firm()[k], 0, k === 'date' ? ' type="date"' : ''); }).join('') + '</div>';
    } else if (tab === 'fa') {
      var R = A.register(x.assets, x.openings, +x.fy, x.taxPc);
      h = '<p class="note">' + esc(T('au.h.fa', { y: fyl(+x.fy) })) + '</p>' + fileBox('far', x.assets.length) + '<div class="row"><button type="button" class="btn sm" data-au="adda">' + esc(T('au.adda')) + '</button><button type="button" class="btn sm primary" data-au="print">' + esc(T('au.print')) + '</button><button type="button" class="btn sm" data-au="xl">' + esc(T('au.excel')) + '</button></div>' +
        '<div class="cm-scroll"><table class="cm-grid au-fa"><thead><tr>' + ['name', 'cls', 'life', 'cost', 'date', 'method', 'res', 'openWdv', 'taxBlock', 'saleDate', 'saleAmt', ''].map(function (k) { return '<th scope="col">' + (k ? esc(T('au.a.' + k)) : '') + '</th>'; }).join('') + '</tr></thead><tbody>' +
        x.assets.map(function (a, i) { var p = 'assets.' + i + '.';
          return '<tr><td>' + inp(p + 'name', a.name, ' aria-label="' + esc(T('au.a.name')) + '"') + '</td><td><select data-p="' + p + 'cls" aria-label="' + esc(T('au.a.cls')) + '">' + A.CLASSES.map(function (c) { return '<option value="' + c[0] + '"' + (c[0] === a.cls ? ' selected' : '') + '>' + esc(c[1] + (c[2] ? ' (' + c[2] + ')' : '')) + '</option>'; }).join('') + '</select></td>' +
            '<td>' + inp(p + 'life', a.life, ' inputmode="decimal" placeholder="' + (A.LIFE[a.cls] || '') + '" aria-label="' + esc(T('au.a.life')) + '"') + '</td><td>' + inp(p + 'cost', a.cost, ' inputmode="decimal" aria-label="' + esc(T('au.a.cost')) + '"') + '</td><td>' + inp(p + 'date', a.date, ' type="date" aria-label="' + esc(T('au.a.date')) + '"') + '</td>' +
            '<td><select data-p="' + p + 'method" aria-label="' + esc(T('au.a.method')) + '"><option value="slm"' + (a.method !== 'wdv' ? ' selected' : '') + '>SLM</option><option value="wdv"' + (a.method === 'wdv' ? ' selected' : '') + '>WDV</option></select></td>' +
            '<td>' + inp(p + 'res', a.res, ' inputmode="decimal" placeholder="5" aria-label="' + esc(T('au.a.res')) + '"') + '</td><td>' + inp(p + 'openWdv', a.openWdv, ' inputmode="decimal" aria-label="' + esc(T('au.a.openWdv')) + '"') + '</td>' +
            '<td><select data-p="' + p + 'taxBlock" aria-label="' + esc(T('au.a.taxBlock')) + '"><option value="">' + esc(T('au.blk.own')) + '</option>' + A.BLOCKS.map(function (k) { return '<option value="' + k[0] + '"' + (k[0] === a.taxBlock ? ' selected' : '') + '>' + esc(T('au.blk.' + k[0])) + ' (' + k[2] + '%)</option>'; }).join('') + '</select>' + inp(p + 'taxRate', a.taxRate, ' inputmode="decimal" list="au-rates" aria-label="' + esc(T('au.a.taxRate')) + '"') + '</td>' +
            '<td>' + inp(p + 'saleDate', a.saleDate, ' type="date" aria-label="' + esc(T('au.a.saleDate')) + '"') + '</td><td>' + inp(p + 'saleAmt', a.saleAmt, ' inputmode="decimal" aria-label="' + esc(T('au.a.saleAmt')) + '"') + '</td><td><button type="button" class="btn sm" data-au="dela" data-i="' + i + '" aria-label="' + esc(T('au.dela')) + '">✕</button></td></tr>'; }).join('') +
        '</tbody></table></div><datalist id="au-rates"><option value="5"><option value="10"><option value="15"><option value="20"><option value="30"><option value="40"><option value="45"></datalist>' +
        '<h3>' + esc(T('au.tb.h')) + '</h3><p class="soft">' + esc(T('au.tb.note')) + ' ' + esc(T('au.tb.src')) + '</p><div class="fgrid">' + R.blocks.map(function (b) { return fld(T('au.tb.open', { r: b.rate }), 'openings.' + b.rate, x.openings[b.rate]); }).join('') + fld(T('au.tb.newrate'), '_newrate', '') + '</div>' +
        '<div id="au-print">' + faSheets(x, R) + '</div>';
    } else if (tab === 'cf') {
      var c = A.cashflow(x.cf);
      h = '<p class="note">' + esc(T('au.h.cf')) + '</p>' + fileBox('tbf') + CF.map(function (g) { return '<h3>' + esc(T('au.cfg.' + g[0])) + '</h3><div class="fgrid">' + g[1].map(function (k) { return fld(T('au.cf.' + k), 'cf.' + k, x.cf[k]); }).join('') + '</div>'; }).join('') +
        '<div class="row"><button type="button" class="btn primary" data-au="print">' + esc(T('au.print')) + '</button></div><div id="au-print">' + cfSheet(x, c) + '</div>';
    } else if (tab === 'ratio') {
      h = '<p class="note">' + esc(T('au.h.ratio')) + '</p>' + fileBox('tbf') + '<div class="cm-scroll"><table class="cm-grid"><thead><tr><th scope="col"></th><th scope="col">' + esc(T('au.r.cy')) + '</th><th scope="col">' + esc(T('au.r.py')) + '</th></tr></thead><tbody>' +
        A.RK.map(function (k) { return '<tr><th scope="row">' + esc(T('au.rk.' + k)) + '</th><td>' + inp('rcy.' + k, x.rcy[k], ' inputmode="decimal" aria-label="' + esc(T('au.rk.' + k) + ', ' + T('au.r.cy')) + '"') + '</td><td>' + inp('rpy.' + k, x.rpy[k], ' inputmode="decimal" aria-label="' + esc(T('au.rk.' + k) + ', ' + T('au.r.py')) + '"') + '</td></tr>'; }).join('') +
        '</tbody></table></div><div class="row"><button type="button" class="btn primary" data-au="print">' + esc(T('au.print')) + '</button></div><div id="au-print">' + ratioSheet(x) + '</div>';
    } else if (tab === 'caro') {
      var k = x.caro, ap = A.caroApplies(k);
      h = '<p class="note">' + esc(T('au.h.caro')) + '</p><div class="fgrid">' + sel(T('au.k.type'), 'caro.type', k.type, ['public', 'private', 'small', 'opc', 'sec8', 'bank', 'insurance']) +
        sel(T('au.k.holdsub'), 'caro.holdSub', k.holdSub ? '1' : '', [['', T('au.no')], ['1', T('au.yes')]]) + fld(T('au.k.capres'), 'caro.capRes', k.capRes) + fld(T('au.k.borrow'), 'caro.borrow', k.borrow) + fld(T('au.k.rev'), 'caro.rev', k.rev) + '</div>' +
        '<p class="' + (ap.applies ? 'callout' : 'ok-note') + '">' + esc(T('au.k.' + (ap.applies ? 'yes' : 'no'), { why: T('au.kw.' + ap.why) })) + '</p>' +
        '<div class="row"><button type="button" class="btn primary" data-au="print">' + esc(T('au.print')) + '</button></div>' +
        '<div class="cm-scroll"><table class="cm-grid au-caro"><thead><tr><th scope="col">' + esc(T('au.k.cl')) + '</th><th scope="col">' + esc(T('au.k.st')) + '</th><th scope="col">' + esc(T('au.k.rem')) + '</th><th scope="col">' + esc(T('au.k.wp')) + '</th></tr></thead><tbody>' +
        CARO.map(function (c) { var it = k.items[c[0]] || {}, p = 'caro.items.' + c[0] + '.';
          return '<tr><th scope="row"><b>3(' + c[0] + ')</b> ' + esc(c[1]) + '</th><td><select data-p="' + p + 'st" aria-label="' + esc(T('au.k.st')) + ' 3(' + c[0] + ')"><option value=""></option>' + ['ok', 'issue', 'na'].map(function (s) { return '<option value="' + s + '"' + (it.st === s ? ' selected' : '') + '>' + esc(T('au.ks.' + s)) + '</option>'; }).join('') + '</select></td>' +
            '<td><textarea data-p="' + p + 'rem" rows="2" aria-label="' + esc(T('au.k.rem')) + ' 3(' + c[0] + ')">' + esc(it.rem || '') + '</textarea></td><td>' + inp(p + 'wp', it.wp, ' aria-label="' + esc(T('au.k.wp')) + ' 3(' + c[0] + ')"') + '</td></tr>'; }).join('') + '</tbody></table></div><div id="au-print" hidden>' + caroSheet(x, ap) + '</div>';
    } else {
      var ce = x.cert, ff = ce.f;
      h = '<p class="note">' + esc(T('au.h.cert')) + '</p><div class="fgrid">' + sel(T('au.ce.kind'), 'cert.kind', ce.kind, Object.keys(CERTS), 'au.ck.') + '</div><div class="fgrid">' +
        CERTS[ce.kind].map(function (k) { var lab = T('au.cf2.' + k), p = 'cert.f.' + k;
          if (['assets', 'liabs', 'years', 'uses', 'scope', 'mgmt', 'extra'].indexOf(k) >= 0) return txt(lab, p, ff[k], T('au.ph.' + k));
          return fld(lab, p, ff[k], ['addr', 'purpose', 'scheme'].indexOf(k) >= 0, k === 'asOn' ? ' type="date"' : ['sanction', 'received', 'fees'].indexOf(k) >= 0 ? ' inputmode="decimal"' : ''); }).join('') + '</div>' +
        '<div class="row"><button type="button" class="btn primary" data-au="print">' + esc(T('au.print')) + '</button><button type="button" class="btn" data-au="copy">' + esc(T('au.copy')) + '</button></div><div id="au-print">' + certSheet(x) + '</div>';
    }
    $('#au-body').innerHTML = h;
    mountFiles(x);
  }
  /* ---------- bring your own file (byof2-audit-cma, 28 Nov 2026): fixed asset list, trial balance(s) -> register, cash flow, ratios ---------- */
  var openBox = {};
  function fileBox(k, n) {
    if (!window.NSTbUi) return '';
    var open = openBox[k] != null ? openBox[k] : k === 'far' ? !n : true;
    return '<details class="tbf" data-tbbox="' + k + '"' + (open ? ' open' : '') + '><summary>' + esc(NS.t(k === 'far' ? 'tbf.au.farh' : 'tbf.au.tbh')) + '</summary><div id="au-' + k + '"></div></details>';
  }
  function mountFiles(x) {
    var U = window.NSTbUi, el;
    if (!U) return;
    if ((el = $('#au-far'))) U.assetPanel(el, { key: 'au-far', fy: +x.fy, A: A, count: x.assets.length, onFill: function (list, how) {
      list.forEach(function (a) { if (!a.taxRate && a.taxBlock) a.taxRate = String(A.BRATE[a.taxBlock]); });
      x.assets = how === 'add' ? x.assets.concat(list) : list; openBox.far = false; save(); body(); NS.toast(NS.t('tbf.au.farok', { n: list.length })); } });
    if ((el = $('#au-tbf'))) U.tbPanel(el, { key: 'au-tb', fy: +x.fy, what: NS.t('tbf.au.fill'), fillNote: NS.t('tbf.au.fillnote'),
      targets: [{ id: 'cy', label: NS.t('tbf.au.cy', { y: fyl(+x.fy) }), fy: +x.fy }, { id: 'py', label: NS.t('tbf.au.py', { y: fyl(+x.fy - 1) }), fy: +x.fy - 1 }],
      onFill: function (list) {
        var cy = list.filter(function (l) { return l.target === 'cy'; })[0], py = list.filter(function (l) { return l.target === 'py'; })[0];
        var TBR = window.NSTb, prinC = x.rcy.prin, prinP = x.rpy.prin;
        if (cy) { x.rcy = TBR.toRatios(cy.X); if (prinC) x.rcy.prin = prinC; }
        if (py) { x.rpy = TBR.toRatios(py.X); if (prinP) x.rpy.prin = prinP; }
        if (cy) { var cf = TBR.toCashflow(cy.X, py ? py.X : null); if (!py) ['inv0', 'rec0', 'oca0', 'pay0', 'ocl0', 'cash0'].forEach(function (k) { if (x.cf[k]) cf[k] = x.cf[k]; }); x.cf = cf; }
        else if (py) { var P = TBR.toCashflow(py.X, null); x.cf.inv0 = P.inv1; x.cf.rec0 = P.rec1; x.cf.oca0 = P.oca1; x.cf.pay0 = P.pay1; x.cf.ocl0 = P.ocl1; x.cf.cash0 = P.cash1; }
        openBox.tbf = false; save(); body(); NS.toast(NS.t(cy && py ? 'tbf.au.tbok2' : 'tbf.au.tbok1'));
      } });
  }

  /* ---------- printed sheets (English) ---------- */
  function head(x, title) { return '<div class="cm-sheet"><p class="cm-tag">' + esc(x.name || '') + (x.pan ? ' (PAN ' + esc(x.pan) + ')' : '') + '</p><h2>' + esc(title) + '</h2><p class="cm-sub">Year ' + fyl(+x.fy) + ' (1 April ' + x.fy + ' to 31 March ' + (+x.fy + 1) + '), amounts in Rs</p>'; }
  var DISC = '<p class="cm-disc">Prepared with Nivesh Sahayak Audit and Accounts Kit (audit.niveshsahayak.in) from figures typed by the user. A working aid, not professional advice: check every figure against the books, the law and the ICAI standards before use.</p>';
  function faSheets(x, R) {
    var cls = {}; A.CLASSES.forEach(function (c) { cls[c[0]] = c[1]; });
    var h = head(x, 'Fixed assets and depreciation under the Companies Act 2013 (Schedule II)') + '<div class="cm-scroll"><table class="cm-tbl"><tr><th>Asset</th><th>Class</th><th>Life (yrs)</th><th>Method / rate %</th><th>Opening WDV</th><th>Additions</th><th>Depreciation</th><th>Sold / WDV at sale</th><th>Closing WDV</th></tr>' +
      R.rows.map(function (r) { return '<tr><td>' + esc(r.a.name || '') + '</td><td>' + esc(cls[r.a.cls] || '') + '</td><td class="n">' + r.life + '</td><td class="n">' + (r.a.method === 'wdv' ? 'WDV ' : 'SLM ') + rt(r.rate) + '</td><td class="n">' + fm(r.open) + '</td><td class="n">' + fm(r.add) + '</td><td class="n">' + fm(r.dep) + '</td><td class="n">' + (r.sold ? fm(r.saleAmt) + ' / ' + fm(r.wdvAtSale) : '–') + '</td><td class="n">' + fm(r.close) + '</td></tr>'; }).join('') +
      '<tr class="b"><td colspan="4">Total</td><td class="n">' + fm(R.T.open) + '</td><td class="n">' + fm(R.T.add) + '</td><td class="n">' + fm(R.T.dep) + '</td><td class="n">' + fm(R.T.saleAmt) + '</td><td class="n">' + fm(R.T.close) + '</td></tr></table></div>' +
      (R.T.saleAmt ? '<p>Profit (+) or loss (-) on assets sold: <b>' + fm(R.T.gain) + '</b></p>' : '') + DISC + '</div>';
    h += head(x, 'Depreciation under the Income-tax Act (blocks of assets)') + '<div class="cm-scroll"><table class="cm-tbl"><tr><th>Rate %</th><th>Opening WDV</th><th>Added, used 180 days or more</th><th>Added, used under 180 days</th><th>Sale money received</th><th>Depreciation</th><th>Closing WDV</th></tr>' +
      R.blocks.map(function (b) { return '<tr><td class="n">' + b.rate + '</td><td class="n">' + fm(b.open) + '</td><td class="n">' + fm(b.full) + '</td><td class="n">' + fm(b.half) + '</td><td class="n">' + fm(b.sales) + '</td><td class="n">' + fm(b.dep) + '</td><td class="n">' + fm(b.close) + '</td></tr>' + (b.stcg ? '<tr><td colspan="7">Sale money is more than the block: Rs ' + fm(b.stcg) + ' is a short-term capital gain and the block has no depreciation.</td></tr>' : ''); }).join('') +
      '<tr class="b"><td>Total</td><td colspan="4"></td><td class="n">' + fm(R.TB.dep) + '</td><td class="n">' + fm(R.TB.close) + '</td></tr></table></div>' +
      '<h3>Deferred tax (AS 22)</h3><table class="cm-tbl kv"><tr><th>WDV in the books</th><td class="n">' + fm(R.T.close) + '</td></tr><tr><th>WDV for income tax</th><td class="n">' + fm(R.TB.close) + '</td></tr><tr><th>Timing difference</th><td class="n">' + fm(R.diff) + '</td></tr>' +
      '<tr><th>Tax rate used</th><td class="n">' + esc(x.taxPc) + '%</td></tr><tr class="b"><th>' + (R.kind === 'dtl' ? 'Deferred tax liability' : 'Deferred tax asset') + ' on fixed assets at the year end</th><td class="n">' + fm(Math.abs(R.deferred)) + '</td></tr></table>' +
      '<p class="cm-foot">Only the fixed asset difference is worked out here; add other timing differences (for example disallowed expenses, losses) yourself. A deferred tax asset is recognised only with reasonable certainty (AS 22).</p>' + DISC + '</div>';
    return h;
  }
  function cfSheet(x, c) {
    var v = {}; A.CFK.forEach(function (k) { v[k] = n(x.cf[k]); });
    function l(a, b, cls) { return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + esc(a) + '</td><td class="n">' + fm(b) + '</td></tr>'; }
    return head(x, 'Cash flow statement (indirect method, AS 3)') + '<table class="cm-tbl kv">' +
      '<tr class="gh"><td colspan="2">A. Cash flow from operating activities</td></tr>' + l('Net profit before tax', v.pbt) + l('Add: depreciation', v.dep) + l('Add: interest paid (finance cost)', v.intExp) + l('Less: interest received', -v.intInc) + l('Less: dividend received', -v.divInc) + l('Less: profit on sale of fixed assets', -v.gainFA) +
      l('Operating profit before working capital changes', c.opBefore, 'b') + l('(Increase) / decrease in inventories', -(v.inv1 - v.inv0)) + l('(Increase) / decrease in trade receivables', -(v.rec1 - v.rec0)) + l('(Increase) / decrease in other current assets', -(v.oca1 - v.oca0)) +
      l('Increase / (decrease) in trade payables', v.pay1 - v.pay0) + l('Increase / (decrease) in other current liabilities and provisions', v.ocl1 - v.ocl0) + l('Less: income tax paid', -v.taxPaid) + l('Net cash from operating activities (A)', c.A, 'b') +
      '<tr class="gh"><td colspan="2">B. Cash flow from investing activities</td></tr>' + l('Purchase of fixed assets', -v.faBought) + l('Sale of fixed assets', v.faSold) + l('Purchase of investments', -v.invBought) + l('Sale of investments', v.invSold) + l('Interest received', v.intInc) + l('Dividend received', v.divInc) + l('Net cash from investing activities (B)', c.B, 'b') +
      '<tr class="gh"><td colspan="2">C. Cash flow from financing activities</td></tr>' + l('Borrowings taken', v.borrowIn) + l('Borrowings repaid', -v.borrowOut) + l('Capital brought in', v.capitalIn) + l('Interest paid', -v.intPaid) + l('Dividend / drawings', -v.divPaid) + l('Net cash from financing activities (C)', c.C, 'b') +
      l('Net increase / (decrease) in cash (A + B + C)', c.net, 'b') + l('Cash and cash equivalents at the beginning', v.cash0) + l('Cash and cash equivalents at the end', v.cash1) + l('Difference (should be nil)', c.gap, c.gap ? 'b bad' : '') + '</table>' + DISC + '</div>';
  }
  function ratioSheet(x) {
    var has = A.RK.some(function (k) { return x.rpy[k] !== '' && x.rpy[k] != null; }), R = A.ratios(x.rcy, has ? x.rpy : null);
    return head(x, 'Ratios for Schedule III (Division I)') + '<div class="cm-scroll"><table class="cm-tbl"><tr><th>Ratio</th><th>How it is worked out</th><th>This year</th><th>Last year</th><th>Change %</th><th>Explain?</th></tr>' +
      R.map(function (r) { return '<tr><td>' + esc(r.name) + '</td><td>' + esc(r.formula) + '</td><td class="n">' + rt(r.cy) + '</td><td class="n">' + rt(r.py) + '</td><td class="n">' + rt(r.ch) + '</td><td>' + (r.explain ? '<b>Yes: change over 25%</b>' : '') + '</td></tr>'; }).join('') +
      '</table></div><p class="cm-foot">Schedule III asks for the reason when a ratio changes by more than 25% over the previous year. Averages use last year\'s closing and this year\'s closing figures when last year is filled.</p>' + DISC + '</div>';
  }
  function caroSheet(x, ap) {
    var k = x.caro;
    return head(x, 'CARO 2020 checklist') + '<p>' + esc(ap.applies ? 'The order applies to this company (as typed): report on each clause of paragraph 3.' : 'On the details typed, the order does not apply: ' + T('au.kw.' + ap.why)) + '</p><table class="cm-tbl"><tr><th>Clause</th><th>What it covers</th><th>Status</th><th>Remarks</th><th>Working paper</th></tr>' +
      CARO.map(function (c) { var it = k.items[c[0]] || {}; return '<tr><td>3(' + c[0] + ')</td><td>' + esc(c[1]) + '</td><td>' + esc(it.st ? { ok: 'Complied / nothing to report', issue: 'To report', na: 'Not applicable' }[it.st] : '') + '</td><td>' + esc(it.rem || '') + '</td><td>' + esc(it.wp || '') + '</td></tr>'; }).join('') +
      '</table><p class="cm-foot">Summary of paragraph 3 of the Companies (Auditor\'s Report) Order, 2020 in plain words; read the order and the ICAI Guidance Note for the exact wording.</p>' + DISC + '</div>';
  }
  function lines(s) { return String(s || '').split('\n').map(function (l) { var p = l.split('|'); return [p[0] ? p[0].trim() : '', p.slice(1).map(function (q) { return q.trim(); })]; }).filter(function (p) { return p[0]; }); }
  function sign(fi) {
    return '<div class="au-sign"><p>For <b>' + esc(fi.firm || '________________') + '</b><br>Chartered Accountants<br>Firm registration no.: ' + esc(fi.frn || '________') + '</p><p class="au-sg"><br><br>(' + esc(fi.partner || '________________') + ')<br>Partner / Proprietor<br>Membership no.: ' + esc(fi.memno || '________') + '<br>UDIN: ' + esc(fi.udin || '________________') + '</p></div><p>Place: ' + esc(fi.place || '________') + '<br>Date: ' + esc(fi.date ? NS.fmtDate(fi.date) : '________') + '</p>';
  }
  var FMT = '<p class="cm-disc">Format only: prepared with Nivesh Sahayak (audit.niveshsahayak.in). It is not legal or professional advice. The certifying accountant must verify the facts, follow the ICAI Guidance Note on Reports or Certificates for Special Purposes and the Code of Ethics, generate the UDIN on udin.icai.org, and adapt the wording to what the requesting authority asks for.</p>';
  function certSheet(x) {
    var c = x.cert, v = c.f, fi = firm(), h = '<div class="cm-sheet au-cert">';
    var on = v.asOn ? NS.fmtDate(v.asOn) : '________';
    if (c.kind === 'networth') {
      var as = lines(v.assets), li = lines(v.liabs), ta = 0, tl = 0;
      as.forEach(function (r) { ta += n(r[1][0]); }); li.forEach(function (r) { tl += n(r[1][0]); });
      h += '<h2>Certificate of net worth</h2><p class="cm-sub">To whom it may concern</p><p>We have examined the books, documents and information produced before us by <b>' + esc(v.name || '________') + '</b>' + (v.pan ? ' (PAN ' + esc(v.pan) + ')' : '') + ', ' + esc(v.addr || '________') + ', for the purpose of ' + esc(v.purpose || '________') + '. On the basis of that examination and the explanations given to us, we certify that the net worth as on ' + esc(on) + ' is as follows:</p>' +
        '<table class="cm-tbl"><tr><th>Assets</th><th>Rs</th></tr>' + as.map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td class="n">' + fm(n(r[1][0])) + '</td></tr>'; }).join('') + '<tr class="b"><td>Total assets (A)</td><td class="n">' + fm(ta) + '</td></tr>' +
        '<tr><th>Liabilities</th><th>Rs</th></tr>' + li.map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td class="n">' + fm(n(r[1][0])) + '</td></tr>'; }).join('') + '<tr class="b"><td>Total liabilities (B)</td><td class="n">' + fm(tl) + '</td></tr>' +
        '<tr class="b"><td>Net worth (A - B)</td><td class="n">' + fm(ta - tl) + '</td></tr></table><p>Net worth in words: ' + esc(NS.inWords(ta - tl)) + (ta - tl < 0 ? ' (negative)' : '') + '.</p>' +
        '<p>The values of assets are as stated in the documents produced; immovable property is taken at ' + '________ (state the basis: cost / valuation report of ________ dated ________).</p><p>This certificate is issued at the request of the person named above for the stated purpose only and should not be used for any other purpose.</p>';
    } else if (c.kind === 'turnover') {
      var ys = lines(v.years);
      h += '<h2>Certificate of turnover</h2><p class="cm-sub">To whom it may concern</p><p>We have examined the books of account, financial statements and returns of <b>' + esc(v.name || '________') + '</b>' + (v.pan ? ', PAN ' + esc(v.pan) : '') + (v.gstin ? ', GSTIN ' + esc(v.gstin) : '') + ', ' + esc(v.addr || '________') + '. On the basis of that examination, we certify that its turnover (excluding GST) for the years below was:</p>' +
        '<table class="cm-tbl"><tr><th>Financial year</th><th>Turnover (Rs)</th><th>Source</th></tr>' + ys.map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td class="n">' + fm(n(r[1][0])) + '</td><td>' + esc(r[1][1] || '') + '</td></tr>'; }).join('') + '</table>' +
        '<p>This certificate is issued for ' + esc(v.purpose || '________') + ' at the request of the entity and should not be used for any other purpose.</p>';
    } else if (c.kind === 'utilisation') {
      var us = lines(v.uses), tu = 0; us.forEach(function (r) { tu += n(r[1][0]); });
      h += '<h2>Utilisation certificate</h2><p>We certify that <b>' + esc(v.name || '________') + '</b>, ' + esc(v.addr || '________') + ', received Rs ' + fm(n(v.received)) + ' against a sanction of Rs ' + fm(n(v.sanction)) + ' under ' + esc(v.scheme || '________') + ' for the period ' + esc(v.period || '________') + ', and on the basis of the books, vouchers and information produced before us, has used it as follows:</p>' +
        '<table class="cm-tbl"><tr><th>Purpose</th><th>Amount used (Rs)</th></tr>' + us.map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td class="n">' + fm(n(r[1][0])) + '</td></tr>'; }).join('') + '<tr class="b"><td>Total used</td><td class="n">' + fm(tu) + '</td></tr><tr class="b"><td>Unused balance</td><td class="n">' + fm(n(v.received) - tu) + '</td></tr></table>' +
        '<p>The amount has been used for the purpose for which it was sanctioned, as far as we could verify from the records produced.</p>';
    } else if (c.kind === 'engagement') {
      h += '<h2>Engagement letter</h2><p>To<br>The Board of Directors / Partners / Proprietor<br><b>' + esc(v.name || '________') + '</b><br>' + esc(v.addr || '') + '</p><p>Subject: ' + esc(v.scope ? v.scope.split('\n')[0] : 'Audit') + ' for the year ' + esc(v.fy || fyl(+x.fy)) + '</p>' +
        '<p>You have asked us to carry out the engagement described below. This letter confirms our acceptance and our understanding of its terms, as Standard on Auditing (SA) 210 asks.</p><h3>1. Scope</h3><p>' + esc(v.scope || '________').replace(/\n/g, '<br>') + '</p>' +
        '<h3>2. Our responsibilities</h3><p>We will conduct the engagement in accordance with the Standards issued by the Institute of Chartered Accountants of India. Because of the inherent limitations of an audit, there is an unavoidable risk that some material misstatements may not be detected.</p>' +
        '<h3>3. Responsibilities of management</h3><p>' + esc(v.mgmt || 'Management is responsible for preparing the financial statements, for internal control, for giving us access to all records and information, and for written representations at the end of the engagement.').replace(/\n/g, '<br>') + '</p>' +
        '<h3>4. Fees</h3><p>Our fees will be Rs ' + fm(n(v.fees)) + ' plus GST and out-of-pocket expenses.</p><p>Please sign and return a copy of this letter to confirm.</p><p>Accepted on behalf of ' + esc(v.name || '________') + ': ____________________ Date: ________</p>';
    } else {
      h += '<h2>Management representation letter</h2><p>To<br><b>' + esc(fi.firm || '________') + '</b>, Chartered Accountants</p><p>This letter is given in connection with your audit of the financial statements of <b>' + esc(v.name || '________') + '</b> for the year ' + esc(v.fy || fyl(+x.fy)) + ' (Standard on Auditing 580). We confirm, to the best of our knowledge and belief:</p><ol>' +
        ['We have fulfilled our responsibility for preparing the financial statements in accordance with the applicable financial reporting framework.', 'All transactions have been recorded and are reflected in the financial statements.', 'We have given you all the books, records and information you asked for, and unrestricted access to persons in the entity.', 'There are no events after the balance sheet date that need adjustment or disclosure, other than those disclosed.', 'Related parties and transactions with them have been disclosed to you in full.', 'We are not aware of any fraud or suspected fraud affecting the entity.', 'All known actual or possible litigation and claims have been disclosed to you.']
          .concat(lines(v.extra).map(function (r) { return r[0]; })).map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol><p>For ' + esc(v.name || '________') + '</p><p><br>____________________<br>' + esc(v.mgmt || 'Director / Partner / Proprietor') + '</p>';
      return h + FMT + '</div>';
    }
    return h + (c.kind === 'engagement' ? '' : sign(fi)) + FMT + '</div>';
  }

  /* ---------- events ---------- */
  function setPath(o, path, v) { var p = path.split('.'), x = o; for (var i = 0; i < p.length - 1; i++) { if (x[p[i]] == null) x[p[i]] = {}; x = x[p[i]]; } x[p[p.length - 1]] = v; }
  function redraw() { var pr = $('#au-print'); if (!pr) return; var x = f();
    if (tab === 'fa') pr.innerHTML = faSheets(x, A.register(x.assets, x.openings, +x.fy, x.taxPc)); else if (tab === 'cf') pr.innerHTML = cfSheet(x, A.cashflow(x.cf)); else if (tab === 'ratio') pr.innerHTML = ratioSheet(x); else if (tab === 'cert') pr.innerHTML = certSheet(x); else if (tab === 'caro') pr.innerHTML = caroSheet(x, A.caroApplies(x.caro)); }
  root.addEventListener('input', function (e) {
    var p = e.target.getAttribute('data-p'); if (!p) return;
    if (p.indexOf('firm.') === 0) { var fi = firm(); fi[p.slice(5)] = e.target.value; try { localStorage.setItem('ns-audit-firm', JSON.stringify(fi)); } catch (er) {} return; }
    if (p === '_newrate') return;
    setPath(f(), p, e.target.value); save(); redraw();
  });
  root.addEventListener('change', function (e) {
    if (e.target.id === 'au-file') { cur = e.target.value; save(); shell(); return; }
    if (e.target.id === 'au-open') { var fl = e.target.files[0]; if (!fl) return; fl.text().then(function (s) { var d = JSON.parse(s); if (!d || d.kind !== 'ns-audit') throw 0; d.files.forEach(function (x) { x.id = x.id || uid(); store[x.id] = x; cur = x.id; }); save(); shell(); NS.toast(T('au.restored', { n: d.files.length })); }).catch(function () { NS.toast(T('au.badfile')); }); return; }
    var p = e.target.getAttribute('data-p'); if (!p) return;
    if (p === '_newrate') { var r = n(e.target.value); if (r) { f().openings[String(r)] = f().openings[String(r)] || '0'; save(); body(); } return; }
    var bm = /^assets\.(\d+)\.(taxBlock|cls)$/.exec(p);
    if (bm) { var as = f().assets[+bm[1]], v = e.target.value;
      /* a class change picks its usual tax block, unless the user chose another block by hand */
      if (bm[2] === 'cls') { var was = A.CLASS_BLOCK[as.cls]; as.cls = v; var dfl = A.CLASS_BLOCK[v]; if (dfl && (!as.taxBlock || as.taxBlock === was)) { as.taxBlock = dfl; as.taxRate = String(A.BRATE[dfl]); } }
      else { as.taxBlock = v; if (v) as.taxRate = String(A.BRATE[v]); }
      save(); body(); return; }
    if (e.target.tagName === 'SELECT') { setPath(f(), p, p === 'caro.holdSub' ? e.target.value === '1' : e.target.value); save(); if (p === 'name' || p === 'fy') shell(); else if (tab !== 'fa' || p.slice(-3) !== 'cls') body(); else redraw(); }
    if (p === 'name' || p === 'fy') shell();
  });
  root.addEventListener('toggle', function (e) { var d = e.target; if (d && d.getAttribute && d.getAttribute('data-tbbox')) openBox[d.getAttribute('data-tbbox')] = d.open; }, true);
  root.addEventListener('click', function (e) {
    var tb = e.target.closest('[data-tab]'); if (tb) { tab = tb.getAttribute('data-tab'); shell(); return; }
    var b = e.target.closest('[data-au]'); if (!b) return;
    var a = b.getAttribute('data-au'), x = f();
    if (a === 'new') { var z = fresh(); store[z.id] = z; cur = z.id; tab = 'client'; save(); shell(); }
    else if (a === 'next') { var y = JSON.parse(JSON.stringify(x)), R = A.register(x.assets, x.openings, +x.fy, x.taxPc); y.id = uid(); y.fy = +x.fy + 1;
      y.assets = x.assets.filter(function (q, i) { return !R.rows.some(function (r) { return r.a === q && r.sold; }); });
      y.openings = {}; R.blocks.forEach(function (bl) { y.openings[String(bl.rate)] = String(A.r2(bl.close)); }); y.rpy = JSON.parse(JSON.stringify(x.rcy)); y.rcy = {}; y.cf = { cash0: x.cf.cash1 || '' }; y.caro = { type: x.caro.type, items: {} };
      store[y.id] = y; cur = y.id; save(); shell(); NS.toast(T('au.nextdone', { y: fyl(y.fy) })); }
    else if (a === 'del') { if (!confirm(T('au.delask'))) return; delete store[cur]; cur = Object.keys(store)[0]; if (!cur) { var w = fresh(); store[w.id] = w; cur = w.id; } save(); shell(); }
    else if (a === 'bk') dl(new Blob([JSON.stringify({ kind: 'ns-audit', v: 1, at: new Date().toISOString(), files: Object.keys(store).map(function (k) { return store[k]; }) }, null, 1)], { type: 'application/json' }), 'audit-files-' + new Date().toISOString().slice(0, 10) + '.nsbiz');
    else if (a === 'adda') { x.assets.push({ name: '', cls: 'pm', life: '', cost: '', date: '', method: 'slm', res: '', openWdv: '', taxBlock: 'pm', taxRate: '15', saleDate: '', saleAmt: '' }); save(); body(); }
    else if (a === 'dela') { x.assets.splice(+b.getAttribute('data-i'), 1); save(); body(); }
    else if (a === 'print') { var pr = $('#au-print'); if (pr) pr.hidden = false; window.print(); if (tab === 'caro' && pr) pr.hidden = true; }
    else if (a === 'copy') { var tx = ($('#au-print') || {}).innerText || ''; (navigator.clipboard ? navigator.clipboard.writeText(tx) : Promise.reject()).then(function () { NS.toast(T('au.copied')); }, function () { NS.toast(T('au.nocopy')); }); }
    else if (a === 'xl' && NS.xlsx && NS.xlsx.write) { var RR = A.register(x.assets, x.openings, +x.fy, x.taxPc);
      dl(NS.xlsx.write([['Companies Act', [['Asset', 'Life', 'Method', 'Rate %', 'Opening WDV', 'Additions', 'Depreciation', 'Sale money', 'Closing WDV']].concat(RR.rows.map(function (r) { return [r.a.name || '', r.life, r.a.method || 'slm', A.r2(r.rate), A.r2(r.open), A.r2(r.add), A.r2(r.dep), r.sold ? A.r2(r.saleAmt) : 0, A.r2(r.close)]; })), [30]],
        ['Income tax blocks', [['Rate %', 'Opening WDV', 'Added 180 days or more', 'Added under 180 days', 'Sale money', 'Depreciation', 'Closing WDV']].concat(RR.blocks.map(function (bl) { return [bl.rate, A.r2(bl.open), A.r2(bl.full), A.r2(bl.half), A.r2(bl.sales), A.r2(bl.dep), A.r2(bl.close)]; }))]]), (x.name || 'client').replace(/[^\w -]+/g, '') + ' ' + fyl(+x.fy) + ' depreciation.xlsx'); }
  });
  function dl(blob, name) { var u = URL.createObjectURL(blob), l = document.createElement('a'); l.href = u; l.download = name; document.body.appendChild(l); l.click(); setTimeout(function () { URL.revokeObjectURL(u); l.remove(); }, 1500); }

  try { cur = localStorage.getItem('ns-audit-cur') || ''; } catch (e) {}
  function start(m) { store = m && typeof m === 'object' && !Array.isArray(m) ? m : {}; if (!store[cur]) cur = Object.keys(store)[0] || ''; if (!cur) { var x = fresh(); store[x.id] = x; cur = x.id; } shell(); }
  NSStore.ready().then(function () { return NSStore.meta('audit-files'); }).then(start).catch(function () { start(null); });
  document.addEventListener('ns-lang', function () { if (f()) shell(); });
})();
