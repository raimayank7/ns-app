/* marketplace.niveshsahayak.in, "bring your own file" (byof2-marketplace, 28 Nov 2026): drop Amazon / Flipkart / Meesho tax reports and
   payout reports (several months, several marketplaces at once) -> what was read and every row to check -> GSTR-1 figures (B2B, B2C Large,
   B2C Small, credit notes, HSN B2B / B2C), the TCS check by month, GSTR-1 Table 14(a), and the payout match (orders against settlements:
   fees, TCS, TDS, net received, unmatched lists). Excel of everything, and a sales register the GSTR-1 tool reads as it is.
   No business and no NSBiz needed: the files are read in this browser only, nothing is saved or sent (there is no "Save to NSBiz" here on
   purpose: marketplace reports have no customer or item masters; the existing payout check below still adds a payout to NSBiz).
   Uses NSMkt (mktcore.js), NSMktG (mktgst.js), NSMarket (mpcore.js) for other payout layouts, SheetJS from /assets/vendor. */
(function () {
  'use strict';
  var $ = NS.$, $$ = NS.$$, esc = NS.esc, t = NS.t, money = NS.money, G = window.NSMktG, MK = window.NSMkt;
  var box = $('#mkf'); if (!box || !G || !MK) return;
  var XLJS = '/assets/vendor/xlsx-0.20.3.full.min.js';
  var ST = { files: [], own: '', ownTyped: false, eco: load('ns-mkf-eco', {}), month: 'all', tab: 'g1', pf: 'all', lim: {}, busy: false };
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function ml(m) { return MON[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4); }
  function load(k, d) { try { return JSON.parse(localStorage.getItem(k) || 'null') || d; } catch (e) { return d; } }
  function keep(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function m2(v) { return money(v, false); }
  function fd(d) { return d ? NS.fmtDate(d) : ''; }

  (function css() {
    var c = document.createElement('style');
    c.textContent = '.mkf{margin:18px auto 26px}.mkf .mkf-drop{border:2px dashed var(--line,#cbd5e1);border-radius:14px;padding:18px;text-align:center}.mkf .mkf-drop.on{border-color:var(--brand,#0e746a);background:color-mix(in srgb,var(--brand,#0e746a) 8%,transparent)}' +
      '.mkf .mkf-steps{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin:0 0 14px;padding:0;list-style:none;counter-reset:s}.mkf .mkf-steps li{counter-increment:s;padding:10px 12px;border:1px solid var(--line,#e2e8f0);border-radius:12px}.mkf .mkf-steps li::before{content:counter(s);display:inline-grid;place-items:center;width:24px;height:24px;border-radius:50%;background:var(--brand,#0e746a);color:#fff;font-weight:700;margin-right:8px}' +
      '.mkf .mkf-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:14px 0}.mkf .mkf-tabs .btn[aria-pressed=true]{background:var(--brand,#0e746a);color:#fff;border-color:transparent}.mkf .mkf-sev{font-weight:700}.mkf .mkf-sev.err{color:#b42318}.mkf .mkf-sev.warn{color:#b54708}.mkf .mkf-sev.info{opacity:.75}' +
      '.mkf .mkf-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.mkf .tbl td,.mkf .tbl th{white-space:nowrap}.mkf .tbl.mkf-wrap td{white-space:normal;min-width:70px}.mkf .mkf-note{font-size:.92em;opacity:.85}.mkf .fg{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px}.mkf .f label{display:block;font-weight:600;margin-bottom:4px}.mkf .f input,.mkf .f select{width:100%;box-sizing:border-box}';
    document.head.appendChild(c);
  })();

  /* ---------- reading ---------- */
  /* SheetJS parses a big Excel file in one go (about 1 s for 6,000 rows): done in a small worker so the page never freezes;
     where a worker cannot start, on the page itself as before */
  var WK = null;
  function inWorker(f, buf) {
    return new Promise(function (res, rej) {
      if (!window.Worker || !window.Blob) return rej(new Error('no worker'));
      if (!WK) {
        var code = 'importScripts(' + JSON.stringify(location.origin + XLJS) + ');onmessage=function(e){try{var d=e.data,X=self.XLSX,wb=d.csv?X.read(new TextDecoder().decode(d.buf),{type:"string",raw:true}):X.read(d.buf,{type:"array",cellDates:false});' +
          'postMessage({id:d.id,sheets:wb.SheetNames.map(function(n){return{name:d.csv?"":n,rows:X.utils.sheet_to_json(wb.Sheets[n],{header:1,raw:true,defval:""})};})});}catch(x){postMessage({id:e.data.id,err:String(x&&x.message||x)});}};';
        try { WK = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))); } catch (e) { WK = false; }
      }
      if (!WK) return rej(new Error('no worker'));
      var id = Math.random().toString(36).slice(2), done = false;
      var tm = setTimeout(function () { if (!done) { done = true; rej(new Error('worker timeout')); } }, 120000);
      function on(e) { if (e.data.id !== id) return; done = true; clearTimeout(tm); WK.removeEventListener('message', on); if (e.data.err) rej(Object.assign(new Error(e.data.err), { fromFile: 1 })); else res(e.data.sheets.filter(function (s) { return s.rows.length; })); }
      WK.addEventListener('message', on);
      WK.addEventListener('error', function () { if (!done) { done = true; clearTimeout(tm); WK = false; rej(new Error('worker failed')); } }, { once: true });
      WK.postMessage({ id: id, buf: buf, csv: /\.(csv|txt|tsv)$/i.test(f.name) });
    });
  }
  function sheetsOf(f, buf) {
    return inWorker(f, buf.slice(0)).catch(function (e) { if (e && e.fromFile) throw e; return onPage(f, buf); });
  }
  function onPage(f, buf) {
    return NS.loadJs(XLJS, '').then(function () {
      var X = window.XLSX, csv = /\.(csv|txt|tsv)$/i.test(f.name);
      var wb = csv ? X.read(new TextDecoder().decode(buf), { type: 'string', raw: true }) : X.read(buf, { type: 'array', cellDates: false });
      return wb.SheetNames.map(function (n) { return { name: csv ? '' : n, rows: X.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' }) }; }).filter(function (s) { return s.rows.length; });
    });
  }
  function classify(F) {
    F.sheets.forEach(function (sh) {
      var k = MK.kind(sh.rows);
      if (k && k.type === 'sales') { sh.k = k; sh.type = 'sales'; return; }
      var pk = G.payKind(sh.rows);
      if (pk) { sh.k = pk; sh.type = 'pay'; return; }
      sh.type = k && k.type === 'pay' ? 'gateway' : 'none'; sh.k = k;
    });
  }
  function add(files) {
    files = [].slice.call(files || []);
    var zips = files.filter(function (f) { return /\.zip$/i.test(f.name); });
    if (zips.length) NS.toast(t('mkf.zip'), 'bad');
    files = files.filter(function (f) { return /\.(xlsx|xlsm|xls|csv|txt|tsv)$/i.test(f.name); });
    if (!files.length) { if (!zips.length) NS.toast(t('mkf.kinds'), 'bad'); return; }
    if (ST.files.some(function (F) { return F.sample; })) ST.files = [];
    ST.busy = true; draw();
    return NS.eachSeq(files, function (f) {
      if (ST.files.some(function (F) { return F.name === f.name && F.size === f.size; })) { NS.toast(t('mkf.twice', { f: f.name }), 'bad'); return; }
      return f.arrayBuffer().then(function (buf) { return sheetsOf(f, buf); }).then(function (sh) {
        var F = { name: f.name, size: f.size, sheets: sh }; classify(F); ST.files.push(F);
      }).catch(function (e) { ST.files.push({ name: f.name, size: f.size, sheets: [], bad: /password|encrypt/i.test(String(e && e.message)) ? t('mkf.locked') : String(e && e.message || e) }); });
    }, { label: t('mkf.reading') }).then(function () { ST.busy = false; work(); });
  }
  function sample() {
    ST.files = G.sample().map(function (f) { var F = { name: f.name, size: 0, sample: true, sheets: [{ name: '', rows: f.rows }] }; classify(F); return F; });
    ST.ownTyped = false; ST.own = ''; ST.eco = Object.assign({}, ST.eco); if (!ST.eco.amazon) ST.eco.amazon = G.withCheck('03AAACE0001E1Z');
    work();
  }

  /* ---------- the work ---------- */
  var R = null;
  function sheetsBy(type) { var o = []; ST.files.forEach(function (F) { F.sheets.forEach(function (sh) { if (sh.type === type) o.push({ F: F, sh: sh }); }); }); return o; }
  function work() {
    var S = sheetsBy('sales'), found = G.sellers(S.map(function (x) { return { rows: x.sh.rows, k: x.sh.k }; }));
    if (!ST.ownTyped) ST.own = found[0] || ST.own;
    var g = String(ST.own || '').toUpperCase(), own = G.gstinOk(g) ? g.slice(0, 2) : '';
    var lines = [], why = [];
    S.forEach(function (x) {
      var r = G.readSales(x.sh.rows, x.sh.k, { gstin: G.gstinOk(g) ? g : '', state: own, file: x.F.name, sheet: x.sh.name, isReturn: x.sh.k.src === 'meesho' && /return/i.test(x.F.name + ' ' + x.sh.name) });
      x.sh.n = r.lines.length; x.sh.out = r.why.filter(function (w) { return !w.kept; }).length; lines = lines.concat(r.lines); why = why.concat(r.why);
    });
    var d = G.dupes(lines); lines = d.keep;
    var months = G.months(lines);
    if (ST.month !== 'all' && months.indexOf(ST.month) < 0) ST.month = 'all';
    var pick = ST.month === 'all' ? null : [ST.month];
    var P = G.problems(lines, own);
    d.dup.forEach(function (L) { P.push({ sev: 'warn', k: 'dup', file: L.file, sheet: L.sheet, row: L._r, inv: L.inv, src: L.src }); });
    why.forEach(function (w) { P.push({ sev: w.kept ? 'warn' : 'info', k: 'w.' + w.why, v: w.v || '', file: w.file, sheet: w.sheet, row: w.row, inv: '', src: w.src }); });
    var pays = [], transfers = [], account = { fee: 0, other: 0, n: 0 };
    sheetsBy('pay').forEach(function (x) { var p = G.payRead(x.sh.rows, x.sh.k); x.sh.n = p.lines.length; pays = pays.concat(p.lines.map(function (L) { L.file = x.F.name; return L; })); transfers = transfers.concat(p.transfers); account.fee += p.account.fee; account.other += p.account.other; account.n += p.account.n; });
    if (!own && ST.files.length && S.length) P.unshift({ sev: 'err', k: 'noown', file: '', row: '', inv: '' });
    P = P.filter(function (p, i) { return p.k !== 'noown' || i === P.findIndex(function (q) { return q.k === 'noown'; }); });
    var pl = pick ? lines.filter(function (L) { return L.date.slice(0, 7) === ST.month; }) : lines;
    var srcs = {}; lines.forEach(function (L) { srcs[L.src] = 1; });
    R = { lines: lines, found: found, own: own, months: months, probs: P, why: why, g1: G.gstr1(lines, { own: own, months: pick, eco: ST.eco }), tcs: G.tcs(pl), t14: G.t14(pl, ST.eco),
      pays: pays, transfers: transfers, account: account, pm: pays.length ? G.payMatch(lines, pays) : null, srcs: Object.keys(srcs).sort() };
    draw();
  }

  /* ---------- the screen ---------- */
  var MSG = {
    noown: 'mkf.e.noown', nopos: 'mkf.e.nopos', rate: 'mkf.e.rate', taxmis: 'mkf.e.taxmis', splitc: 'mkf.e.splitc', spliti: 'mkf.e.spliti', nohsn: 'mkf.e.nohsn', noorig: 'mkf.e.noorig', dup: 'mkf.e.dup',
    'w.cancel': 'mkf.w.cancel', 'w.other': 'mkf.w.other', 'w.noinv': 'mkf.w.noinv', 'w.nodate': 'mkf.w.nodate', 'w.novalue': 'mkf.w.novalue', 'w.badgstin': 'mkf.w.badgstin'
  };
  function pmsg(p) { var v = p.v; if (p.k === 'taxmis') return t(MSG[p.k], { a: m2(v.tax), b: m2(v.want) }); return t(MSG[p.k] || p.k, { v: v }); }
  function sevTxt(s) { return t('mkf.sev.' + s); }
  function th(a) { return '<thead><tr>' + a.map(function (x) { var n = x.charAt(0) === '#'; return '<th' + (n ? ' class="n"' : ' class="l"') + '>' + esc(n ? x.slice(1) : x) + '</th>'; }).join('') + '</tr></thead>'; }
  function table(id, head, rows, cells) {
    var lim = ST.lim[id] || 200, out = '<div class="tbl-wrap"><table class="tbl">' + th(head) + '<tbody>' + rows.slice(0, lim).map(function (r) { return '<tr>' + cells(r).map(function (c) { return typeof c === 'number' ? '<td class="n">' + m2(c) + '</td>' : '<td class="l">' + esc(c == null ? '' : c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
    if (rows.length > lim) out += '<p><button type="button" class="btn sm" data-more="' + id + '">' + esc(t('mkf.more', { n: rows.length - lim })) + '</button></p>';
    if (!rows.length) out = '<p class="mkf-note">' + esc(t('mkf.none')) + '</p>';
    return out;
  }
  function tile(lbl, v, cls) { return '<div class="tile' + (cls ? ' ' + cls : '') + '"><span>' + esc(lbl) + '</span><b>' + (typeof v === 'number' ? money(v) : esc(v)) + '</b></div>'; }
  function draw() {
    var h = '<h2 id="mkf-h">' + esc(t('mkf.h')) + '</h2><p>' + esc(t('mkf.p')) + '</p><ol class="mkf-steps"><li>' + esc(t('mkf.st1')) + '</li><li>' + esc(t('mkf.st2')) + '</li><li>' + esc(t('mkf.st3')) + '</li></ol>';
    h += '<div class="card mkf-drop" data-drop><p><b>' + esc(t('mkf.drop')) + '</b></p><p class="mkf-note">' + esc(t('mkf.droph')) + '</p><div class="mkf-row" style="justify-content:center"><label class="btn primary" for="mkf-file">' + esc(t(ST.files.length ? 'mkf.addmore' : 'mkf.choose')) + '</label>' +
      '<input type="file" id="mkf-file" class="sr" multiple accept=".csv,.txt,.tsv,.xls,.xlsx,.xlsm,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"><button type="button" class="btn" data-sample>' + esc(t('mkf.sample')) + '</button>' +
      (ST.files.length ? '<button type="button" class="btn" data-clear>' + esc(t('mkf.clear')) + '</button>' : '') + '</div><p class="mkf-note">' + esc(t('mkf.private')) + '</p></div>';
    if (ST.busy) { box.innerHTML = h + '<p class="mkf-note" role="status">' + esc(t('mkf.reading')) + '</p>'; wire(); return; }
    if (!ST.files.length || !R) { box.innerHTML = h; wire(); return; }
    /* step 2: what was read */
    var rows = []; ST.files.forEach(function (F) { if (F.bad) rows.push([F.name, t('mkf.k.bad', { e: F.bad }), '', '']); F.sheets.forEach(function (sh) { rows.push([F.name + (sh.name ? ' · ' + sh.name : '') + (F.sample ? ' ' + t('mkf.issample') : ''), kindTxt(sh), sh.n == null ? '' : String(sh.n), sh.out ? String(sh.out) : '']); }); });
    h += '<h3>' + esc(t('mkf.read')) + '</h3><div class="tbl-wrap"><table class="tbl">' + th([t('mkf.c.file'), t('mkf.c.kind'), '#' + t('mkf.c.lines'), '#' + t('mkf.c.out')]) + '<tbody>' +
      rows.map(function (r) { return '<tr><td class="l">' + esc(r[0]) + '</td><td class="l">' + esc(r[1]) + '</td><td class="n">' + esc(r[2]) + '</td><td class="n">' + esc(r[3]) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    var ecoBox = R.srcs.filter(function (x) { return x !== 'meesho'; }).map(function (src) {
      var v = ST.eco[src] || '', bad = v && !G.gstinOk(v);
      return '<div class="f"><label for="mkf-eco-' + src + '">' + esc(t('mkf.eco', { m: G.srcName(src) })) + '</label><input id="mkf-eco-' + src + '" data-eco="' + src + '" maxlength="15" autocomplete="off" spellcheck="false" value="' + esc(v) + '" placeholder="' + esc(t('mkf.ecoph')) + '">' + (bad ? '<small class="mkf-sev err">' + esc(t('mkf.badg')) + '</small>' : '') + '</div>';
    }).join('');
    h += '<div class="card"><div class="fg"><div class="f"><label for="mkf-own">' + esc(t('mkf.own')) + '</label><input id="mkf-own" maxlength="15" autocomplete="off" spellcheck="false" list="mkf-owns" value="' + esc(ST.own) + '"><datalist id="mkf-owns">' + R.found.map(function (g) { return '<option value="' + esc(g) + '">'; }).join('') + '</datalist>' +
      '<small class="hint">' + esc(R.found.length > 1 ? t('mkf.ownmany', { n: R.found.length }) : t('mkf.ownh')) + '</small></div>' + ecoBox +
      '<div class="f"><label for="mkf-month">' + esc(t('mkf.month')) + '</label><select id="mkf-month"><option value="all">' + esc(t('mkf.allm')) + '</option>' + R.months.map(function (m) { return '<option value="' + m + '"' + (ST.month === m ? ' selected' : '') + '>' + esc(ml(m)) + '</option>'; }).join('') + '</select></div></div>' +
      (R.srcs.length ? '<p class="mkf-note">' + esc(t('mkf.ecoh')) + '</p>' : '') + '</div>';
    var P = R.probs, ne = P.filter(function (p) { return p.sev === 'err'; }).length, nw = P.filter(function (p) { return p.sev === 'warn'; }).length, ni = P.length - ne - nw;
    h += '<h3>' + esc(t('mkf.probs')) + '</h3><p>' + esc(P.length ? t('mkf.probn', { e: ne, w: nw, i: ni }) : t('mkf.probok')) + '</p>';
    if (P.length) h += '<details' + (ne ? ' open' : '') + '><summary>' + esc(t('mkf.probshow')) + '</summary>' + table('probs', [t('mkf.c.sev'), t('mkf.c.file'), '#' + t('mkf.c.row'), t('mkf.c.inv'), t('mkf.c.what')], P, function (p) { return [sevTxt(p.sev), (p.file || '') + (p.sheet ? ' · ' + p.sheet : ''), p.row ? String(p.row) : '', p.inv || '', pmsg(p)]; }) + '</details>';
    /* step 3: results */
    var tabs = [['g1', 'mkf.tab.g1'], ['tcs', 'mkf.tab.tcs'], ['pay', 'mkf.tab.pay']];
    h += '<h3>' + esc(t('mkf.result')) + (ST.month !== 'all' ? ': ' + esc(ml(ST.month)) : '') + '</h3><div class="mkf-tabs" role="group" aria-label="' + esc(t('mkf.result')) + '">' + tabs.map(function (x) { return '<button type="button" class="btn sm" data-tab="' + x[0] + '" aria-pressed="' + (ST.tab === x[0]) + '">' + esc(t(x[1])) + '</button>'; }).join('') + '</div>';
    h += ST.tab === 'tcs' ? tcsHtml() : ST.tab === 'pay' ? payHtml() : g1Html();
    h += '<div class="mkf-row" style="margin-top:14px"><button type="button" class="btn primary" data-xl>' + esc(t('mkf.xl')) + '</button><button type="button" class="btn" data-reg>' + esc(t('mkf.reg')) + '</button><a class="btn" href="https://gstr1.niveshsahayak.in/" target="_blank" rel="noopener">' + esc(t('mkf.go1')) + '</a></div><p class="mkf-note">' + esc(t('mkf.regh')) + '</p>';
    box.innerHTML = h; wire();
  }
  function kindTxt(sh) {
    if (sh.type === 'sales') return sh.k.name;
    if (sh.type === 'pay') return sh.k.name;
    if (sh.type === 'gateway') return t('mkf.k.gate');
    return sh.k && sh.k.type === 'none' ? sh.k.name : t('mkf.k.none');
  }
  function g1Html() {
    var g = R.g1, T = g.totals, rows = function (x) { return x; };
    var h = '<div class="tiles">' + tile(t('mkf.t.taxable'), T.taxable) + tile('IGST', T.igst) + tile('CGST', T.cgst) + tile('SGST', T.sgst) + tile(t('mkf.t.inv'), String(T.invoices)) + tile(t('mkf.t.notes'), String(T.notes)) + '</div>';
    h += '<h4>' + esc(t('mkf.b2b')) + ' (' + g.b2b.length + ')</h4>' + table('b2b', [t('mkf.c.gstin'), t('mkf.c.buyer'), t('mkf.c.inv'), t('mkf.c.date'), '#' + t('mkf.c.val'), t('mkf.c.pos'), '#' + t('mkf.c.rate'), '#' + t('mkf.c.taxable'), '#IGST', '#CGST', '#SGST', t('mkf.c.eco')], g.b2b,
      function (x) { return [x.gstin, x.buyer, x.no, fd(x.date), x.val, G.posLabel(x.pos), x.rate, x.taxable, x.igst, x.cgst, x.sgst, x.eco]; });
    if (g.b2cl.length) h += '<h4>' + esc(t('mkf.b2cl')) + ' (' + g.b2cl.length + ')</h4>' + table('b2cl', [t('mkf.c.inv'), t('mkf.c.date'), '#' + t('mkf.c.val'), t('mkf.c.pos'), '#' + t('mkf.c.rate'), '#' + t('mkf.c.taxable'), '#IGST', t('mkf.c.eco')], g.b2cl, function (x) { return [x.no, fd(x.date), x.val, G.posLabel(x.pos), x.rate, x.taxable, x.igst, x.eco]; });
    h += '<h4>' + esc(t('mkf.b2cs')) + ' (' + g.b2cs.length + ')</h4><p class="mkf-note">' + esc(t('mkf.b2csh')) + '</p>' + table('b2cs', [t('mkf.c.type'), t('mkf.c.pos'), '#' + t('mkf.c.rate'), '#' + t('mkf.c.taxable'), '#IGST', '#CGST', '#SGST', t('mkf.c.eco')], g.b2cs,
      function (x) { return [x.type, G.posLabel(x.pos), x.rate, x.taxable, x.igst, x.cgst, x.sgst, x.eco]; });
    h += '<h4>' + esc(t('mkf.cdnr')) + ' (' + g.cdnr.length + ')</h4>' + table('cdnr', [t('mkf.c.gstin'), t('mkf.c.note'), t('mkf.c.date'), t('mkf.c.orig'), '#' + t('mkf.c.val'), t('mkf.c.pos'), '#' + t('mkf.c.rate'), '#' + t('mkf.c.taxable'), '#IGST', '#CGST', '#SGST'], g.cdnr,
      function (x) { return [x.gstin, x.no, fd(x.date), x.orig, x.val, G.posLabel(x.pos), x.rate, x.taxable, x.igst, x.cgst, x.sgst]; });
    var hc = function (x) { return [x.hsn || t('mkf.nohsn'), 'NOS', String(x.qty), x.rate, x.val, x.taxable, x.igst, x.cgst, x.sgst]; }, hh = [t('mkf.c.hsn'), t('mkf.c.uqc'), '#' + t('mkf.c.qty'), '#' + t('mkf.c.rate'), '#' + t('mkf.c.val'), '#' + t('mkf.c.taxable'), '#IGST', '#CGST', '#SGST'];
    h += '<h4>' + esc(t('mkf.hsnb')) + '</h4>' + table('hb', hh, g.hsnB2b, hc) + '<h4>' + esc(t('mkf.hsnc')) + '</h4>' + table('hc', hh, g.hsnB2c, hc) + '<p class="mkf-note">' + esc(t('mkf.g1note')) + '</p>';
    return h;
  }
  function tcsHtml() {
    var h = '<p class="mkf-note">' + esc(t('mkf.tcsh')) + '</p>' + table('tcs', [t('mkf.c.mkt'), t('mkf.c.month'), '#' + t('mkf.c.sales'), '#' + t('mkf.c.returns'), '#' + t('mkf.c.net'), '#' + t('mkf.c.tcsrep'), '#' + t('mkf.c.tcswant'), '#' + t('mkf.c.diff')], R.tcs,
      function (x) { return [G.srcName(x.src), ml(x.month), x.sales, x.returns, x.net, x.missing ? t('mkf.notin') : x.tcs, x.expected, x.missing ? t('mkf.notin') : x.diff]; });
    h += '<h4>' + esc(t('mkf.t14')) + '</h4><p class="mkf-note">' + esc(t('mkf.t14h')) + '</p>' + table('t14', [t('mkf.c.mkt'), t('mkf.c.month'), t('mkf.c.eco'), '#' + t('mkf.c.netval'), '#IGST', '#CGST', '#SGST'], R.t14,
      function (x) { return [G.srcName(x.src), ml(x.month), x.eco || t('mkf.ecomiss'), x.taxable, x.igst, x.cgst, x.sgst]; });
    return h;
  }
  function payHtml() {
    var M = R.pm;
    if (!M) return '<div class="card"><p>' + esc(t('mkf.nopay')) + '</p><ul><li>' + esc(t('mkf.pay.a')) + '</li><li>' + esc(t('mkf.pay.f')) + '</li><li>' + esc(t('mkf.pay.m')) + '</li></ul></div>';
    var T = M.totals, nNo = M.rows.filter(function (r) { return r.flag === 'nosale'; }).length, nDf = M.rows.filter(function (r) { return r.flag === 'diff'; }).length, nUx = M.rows.filter(function (r) { return Math.abs(r.p.unexpl) > 0.5; }).length;
    var h = '<div class="tiles">' + tile(t('mkf.p.orders'), String(T.orders)) + tile(t('mkf.p.matched'), String(T.matched)) + tile(t('mkf.p.sale'), T.sale) + tile(t('mkf.p.ret'), T.ret, T.ret ? 'warn' : '') + tile(t('mkf.p.fees'), r2(T.fee + T.gstfee)) +
      tile('TCS', T.tcs) + tile('TDS', T.tds) + tile(t('mkf.p.net'), T.net, 'ok') + '</div>';
    var tr = R.transfers.reduce(function (a, x) { return a + x.amount; }, 0);
    h += '<div class="tbl-wrap"><table class="tbl mkf-wrap"><tbody>' +
      '<tr><td class="l">' + esc(t('mkf.p.tcsk')) + '</td><td class="n">' + m2(T.tcs) + '</td><td class="l">' + esc(t('mkf.p.want', { r: G.TCS_RATE, v: m2(T.taxable) })) + '</td><td class="n">' + m2(T.tcsWant) + '</td></tr>' +
      '<tr><td class="l">' + esc(t('mkf.p.tdsk')) + '</td><td class="n">' + m2(T.tds) + '</td><td class="l">' + esc(t('mkf.p.want', { r: G.TDS_RATE, v: m2(T.taxable) })) + '</td><td class="n">' + m2(T.tdsWant) + '</td></tr>' +
      (R.account.n ? '<tr><td class="l">' + esc(t('mkf.p.acct', { n: R.account.n })) + '</td><td class="n">' + m2(R.account.fee) + '</td><td></td><td></td></tr>' : '') +
      (R.transfers.length ? '<tr><td class="l">' + esc(t('mkf.p.bank', { n: R.transfers.length })) + '</td><td class="n">' + m2(tr) + '</td><td class="l">' + esc(t('mkf.p.bankw')) + '</td><td class="n">' + m2(r2(T.net - R.account.fee + R.account.other)) + '</td></tr>' : '') +
      '</tbody></table></div><p class="mkf-note">' + esc(t('mkf.p.taxnote')) + '</p>';
    var chips = [['all', 'mkf.f.all', M.rows.length], ['nosale', 'mkf.f.nosale', nNo], ['diff', 'mkf.f.diff', nDf], ['unexpl', 'mkf.f.unexpl', nUx], ['unpaid', 'mkf.f.unpaid', M.unpaid.length]];
    h += '<div class="mkf-tabs">' + chips.map(function (c) { return '<button type="button" class="btn sm" data-pf="' + c[0] + '" aria-pressed="' + (ST.pf === c[0]) + '">' + esc(t(c[1])) + ' (' + c[2] + ')</button>'; }).join('') + '</div>';
    if (ST.pf === 'unpaid') return h + '<p class="mkf-note">' + esc(t('mkf.unpaidh')) + '</p>' + table('unpaid', [t('mkf.c.mkt'), t('mkf.c.order'), t('mkf.c.date'), t('mkf.c.inv'), '#' + t('mkf.c.val')], M.unpaid, function (x) { return [G.srcName(x.src), x.order, fd(x.date), x.inv.join(', '), x.value]; });
    var list = M.rows.filter(function (r) { return ST.pf === 'nosale' ? r.flag === 'nosale' : ST.pf === 'diff' ? r.flag === 'diff' : ST.pf === 'unexpl' ? Math.abs(r.p.unexpl) > 0.5 : true; });
    return h + table('pay', [t('mkf.c.mkt'), t('mkf.c.order'), t('mkf.c.date'), t('mkf.c.ref'), '#' + t('mkf.c.repval'), '#' + t('mkf.p.sale'), '#' + t('mkf.p.ret'), '#' + t('mkf.p.fees'), '#TCS', '#TDS', '#' + t('mkf.p.net'), '#' + t('mkf.c.unexpl'), t('mkf.c.what')], list,
      function (r) { var x = r.p; return [G.srcName(x.src), x.order, fd(x.date), x.refs.join(', '), r.s ? r.s.value : t('mkf.notin'), x.sale, x.ret, r2(x.fee + x.gstfee), x.tcs, x.tds, x.hasNet ? x.net : x.computed, x.unexpl, r.flag === 'nosale' ? t('mkf.f.nosale') : r.flag === 'diff' ? t('mkf.p.diffv', { v: m2(r.saleDiff) }) : '']; });
  }
  function r2(n) { return NS.r2(n); }

  /* ---------- downloads ---------- */
  function xl() {
    var g = R.g1, M = R.pm, sheets = [];
    var who = ST.own || '', per = ST.month === 'all' ? R.months.map(ml).join(', ') : ml(ST.month);
    sheets.push(['Read me', [['Marketplace reports: GSTR-1 figures, TCS and payout check'], ['Your GSTIN', who], ['Months', per], ['Files', ST.files.map(function (F) { return F.name; }).join(', ')], ['Made on', NS.today ? NS.today() : ''],
      ['Read in your browser at marketplace.niveshsahayak.in. Check every figure against the marketplace\'s own report before filing. Not advice.']]]);
    sheets.push(['Check these rows', [['Severity', 'File', 'Sheet', 'Row', 'Invoice', 'What']].concat(R.probs.map(function (p) { return [sevTxt(p.sev), p.file || '', p.sheet || '', p.row || '', p.inv || '', pmsg(p)]; }))]);
    sheets.push(['b2b', [['GSTIN of recipient', 'Receiver name', 'Invoice number', 'Invoice date', 'Invoice value', 'Place of supply', 'Reverse charge', 'Invoice type', 'E-commerce GSTIN', 'Rate', 'Taxable value', 'IGST', 'CGST', 'SGST', 'Marketplace']].concat(g.b2b.map(function (x) { return [x.gstin, x.buyer, x.no, fd(x.date), x.val, G.posLabel(x.pos), 'N', 'Regular B2B', x.eco, x.rate, x.taxable, x.igst, x.cgst, x.sgst, G.srcName(x.src)]; }))]);
    sheets.push(['b2cl', [['Invoice number', 'Invoice date', 'Invoice value', 'Place of supply', 'Rate', 'Taxable value', 'IGST', 'E-commerce GSTIN', 'Marketplace']].concat(g.b2cl.map(function (x) { return [x.no, fd(x.date), x.val, G.posLabel(x.pos), x.rate, x.taxable, x.igst, x.eco, G.srcName(x.src)]; }))]);
    sheets.push(['b2cs', [['Type', 'Place of supply', 'Rate', 'Taxable value', 'IGST', 'CGST', 'SGST', 'E-commerce GSTIN']].concat(g.b2cs.map(function (x) { return [x.type, G.posLabel(x.pos), x.rate, x.taxable, x.igst, x.cgst, x.sgst, x.eco]; }))]);
    sheets.push(['cdnr', [['GSTIN of recipient', 'Receiver name', 'Note number', 'Note date', 'Note type', 'Original invoice', 'Original invoice date', 'Place of supply', 'Note value', 'Rate', 'Taxable value', 'IGST', 'CGST', 'SGST', 'Marketplace']].concat(g.cdnr.map(function (x) { return [x.gstin, x.buyer, x.no, fd(x.date), 'C', x.orig, fd(x.origDate), G.posLabel(x.pos), x.val, x.rate, x.taxable, x.igst, x.cgst, x.sgst, G.srcName(x.src)]; }))]);
    var hr = function (x) { return [x.hsn, 'NOS-NUMBERS', x.qty, x.rate, x.val, x.taxable, x.igst, x.cgst, x.sgst]; }, hh = ['HSN', 'UQC', 'Total quantity', 'Rate', 'Total value', 'Taxable value', 'IGST', 'CGST', 'SGST'];
    sheets.push(['hsn(b2b)', [hh].concat(g.hsnB2b.map(hr))]); sheets.push(['hsn(b2c)', [hh].concat(g.hsnB2c.map(hr))]);
    sheets.push(['TCS check', [['Marketplace', 'Month', 'Sales (taxable)', 'Returns (taxable)', 'Net taxable', 'TCS in the report', 'TCS at ' + G.TCS_RATE + '%', 'Difference']].concat(R.tcs.map(function (x) { return [G.srcName(x.src), ml(x.month), x.sales, x.returns, x.net, x.missing ? 'not in the file' : x.tcs, x.expected, x.missing ? '' : x.diff]; }))]);
    sheets.push(['Table 14(a)', [['Marketplace', 'Month', 'E-commerce operator GSTIN', 'Net value of supplies', 'IGST', 'CGST', 'SGST']].concat(R.t14.map(function (x) { return [G.srcName(x.src), ml(x.month), x.eco, x.taxable, x.igst, x.cgst, x.sgst]; }))]);
    if (M) {
      sheets.push(['Payout by order', [['Marketplace', 'Order', 'Date', 'Settlement', 'Value in the tax report', 'Sale paid', 'Returns', 'Fees', 'GST on fees', 'TCS', 'TDS', 'Other', 'Net received', 'Not explained', 'Invoices', 'Note']].concat(M.rows.map(function (r) { var x = r.p; return [G.srcName(x.src), x.order, fd(x.date), x.refs.join(', '), r.s ? r.s.value : '', x.sale, x.ret, x.fee, x.gstfee, x.tcs, x.tds, x.other, x.hasNet ? x.net : x.computed, x.unexpl, r.s ? r.s.inv.join(', ') : '', r.flag === 'nosale' ? 'Not in any tax report' : r.flag === 'diff' ? 'Value differs by ' + r.saleDiff : '']; }))]);
      sheets.push(['Sold, not in payout', [['Marketplace', 'Order', 'Date', 'Invoices', 'Value']].concat(M.unpaid.map(function (x) { return [G.srcName(x.src), x.order, fd(x.date), x.inv.join(', '), x.value]; }))]);
      sheets.push(['Bank transfers', [['Settlement', 'Date', 'Amount']].concat(R.transfers.map(function (x) { return [x.ref, fd(x.date), x.amount]; }))]);
    }
    sheets.push(['Sales register', G.register(R.lines, { months: ST.month === 'all' ? null : [ST.month] })]);
    NS.xlsx('marketplace-gstr1-' + (ST.month === 'all' ? (R.months[R.months.length - 1] || 'all') : ST.month) + '.xlsx', sheets.map(function (s) { return { name: s[0], rows: s[1] }; }));
  }
  function regCsv() {
    var rows = G.register(R.lines, { months: ST.month === 'all' ? null : [ST.month] });
    var txt = rows.map(function (r) { return r.map(function (c) { c = c == null ? '' : String(c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\r\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + txt], { type: 'text/csv' })); a.download = 'sales-register-for-gstr1.csv'; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    NS.toast(t('mkf.regdone'));
  }

  /* ---------- wiring ---------- */
  function wire() {
    var fi = $('#mkf-file', box); if (fi) fi.addEventListener('change', function () { var f = fi.files; add(f); fi.value = ''; });
    var dz = $('[data-drop]', box);
    if (dz) {
      ['dragenter', 'dragover'].forEach(function (e) { dz.addEventListener(e, function (ev) { ev.preventDefault(); dz.classList.add('on'); }); });
      ['dragleave', 'drop'].forEach(function (e) { dz.addEventListener(e, function (ev) { ev.preventDefault(); dz.classList.remove('on'); }); });
      dz.addEventListener('drop', function (ev) { if (ev.dataTransfer && ev.dataTransfer.files.length) add(ev.dataTransfer.files); });
    }
    var sm = $('[data-sample]', box); if (sm) sm.addEventListener('click', sample);
    var cl = $('[data-clear]', box); if (cl) cl.addEventListener('click', function () { ST.files = []; R = null; ST.ownTyped = false; ST.own = ''; ST.lim = {}; draw(); });
    var ow = $('#mkf-own', box); if (ow) ow.addEventListener('change', function () { ST.own = ow.value.toUpperCase().replace(/\s+/g, ''); ST.ownTyped = !!ST.own; work(); });
    $$('[data-eco]', box).forEach(function (e) { e.addEventListener('change', function () { ST.eco[e.getAttribute('data-eco')] = e.value.toUpperCase().replace(/\s+/g, ''); keep('ns-mkf-eco', ST.eco); work(); }); });
    var mo = $('#mkf-month', box); if (mo) mo.addEventListener('change', function () { ST.month = mo.value; work(); });
    $$('[data-tab]', box).forEach(function (b) { b.addEventListener('click', function () { ST.tab = b.getAttribute('data-tab'); draw(); var x = $('[data-tab="' + ST.tab + '"]', box); if (x) x.focus(); }); });
    $$('[data-pf]', box).forEach(function (b) { b.addEventListener('click', function () { ST.pf = b.getAttribute('data-pf'); draw(); var x = $('[data-pf="' + ST.pf + '"]', box); if (x) x.focus(); }); });
    $$('[data-more]', box).forEach(function (b) { b.addEventListener('click', function () { var k = b.getAttribute('data-more'); ST.lim[k] = (ST.lim[k] || 200) + 500; draw(); }); });
    var x = $('[data-xl]', box); if (x) x.addEventListener('click', xl);
    var rg = $('[data-reg]', box); if (rg) rg.addEventListener('click', regCsv);
  }
  document.addEventListener('ns-lang', function () { if (R) draw(); else draw(); });
  draw();
  if (/[?&]sample=1(&|$)/.test(location.search)) sample();   /* a link that opens the page with the sample files read */
  window.NSMktFile = { add: add, sample: sample, state: function () { return { ST: ST, R: R }; } };
})();
