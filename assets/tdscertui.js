/* tds.niveshsahayak.in: TDS certificates in bulk as working drafts (byof3-form16, 28 Nov 2026). Salary: drop a payroll / salary sheet ->
   one Form No. 130 (old Form 16) draft per employee with Part C (the tax working). Other payments: the payments checked by the part above
   (tdsdrop.js, NSTdsFile) -> one Form No. 131 (old Form 16A) draft per deductee per quarter. Out: one PDF of all, a zip with one PDF each,
   print all, an Excel register. Working: tdscert.js (NSTdsCert). Everything stays in the browser. Screen words: NS.t('tc.*') (English).
   Designed & Developed by: Nivesh Sahayak (https://www.niveshsahayak.in/) */
(function () {
  'use strict';
  var NS = window.NS, C = window.NSTdsCert, TP = window.NSTpl, T = window.NSTds;
  var root = document.getElementById('tc');
  if (!NS || !C || !TP || !T || !root) return;
  var esc = NS.esc, L = function (k, v) { return NS.t('tc.' + k, v); };
  var XLJS = '/assets/vendor/xlsx-0.20.3.full.min.js', LKEY = 'ns-tc-layouts', WKEY = 'ns-tc-who';
  var ST = { kind: '130', book: null, fileName: '', force: null, fy: '', q: 0, B: null, cols: false };
  var $ = function (s) { return root.querySelector(s); };
  function get(k, d) { try { return JSON.parse(localStorage.getItem(k) || '') || d; } catch (e) { return d; } }
  function put(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function m(v) { return NS.money ? NS.money(v) : String(v); }
  function save(blob, name) { if (NS.saveFile) NS.saveFile(blob, name); else { var a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); } NS.toast(L('saved', { f: name })); }
  function fyNow() { var d = new Date(), y = d.getFullYear(); return String(d.getMonth() >= 3 ? y : y - 1); }

  /* ---------- the deductor (shared by both forms) ---------- */
  var WHO = ['name', 'tan', 'pan', 'addr', 'resp', 'respDesig', 'place'];
  function who() {
    var w = {}; WHO.forEach(function (k) { var x = $('#tc-w-' + k); w[k] = x ? x.value.trim() : ''; });
    w.tan = w.tan.toUpperCase(); w.pan = w.pan.toUpperCase(); return w;
  }
  function fillWho() {
    var w = get(WKEY, null);
    if (!w && window.NSTdsDrop) { var d = window.NSTdsDrop.who() || {}; w = { name: d.name, tan: d.tan, pan: d.pan }; }
    w = w || {}; WHO.forEach(function (k) { var x = $('#tc-w-' + k); if (x && w[k] && !x.value) x.value = w[k]; });
  }

  /* ---------- reading the salary file ---------- */
  function readFile(f) {
    var name = f.name || 'file';
    return f.arrayBuffer().then(function (buf) {
      var b = new Uint8Array(buf), csv = /\.(csv|txt)$/i.test(name) || !(b[0] === 0x50 && b[1] === 0x4B) && !(b[0] === 0xD0 && b[1] === 0xCF);
      return NS.loadJs(XLJS, '').then(function () {
        var X = window.XLSX, wb = csv ? X.read(new TextDecoder().decode(buf), { type: 'string', raw: true }) : X.read(buf, { type: 'array', cellDates: false });
        return wb.SheetNames.map(function (n) { return { name: n, rows: X.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false, defval: '' }).map(function (r) { return r.map(function (c) { return c == null ? '' : String(c).trim(); }); }).filter(function (r) { return r.some(Boolean); }) }; });
      }, function () { return NS.loadLazy(['xlsx.js']).then(function () { return NS.xlsx.read(f); }).then(function (rows) { return [{ name: name, rows: rows }]; }); });
    });
  }
  function takeFile(f) {
    if (!f) return;
    $('#tc-r130').innerHTML = '<p class="soft" role="status">' + esc(L('reading')) + '</p>';
    readFile(f).then(function (book) { ST.book = book; ST.fileName = f.name; ST.force = null; ST.fy = ''; run130(); }, function () { $('#tc-r130').innerHTML = '<p class="callout">' + esc(L('noread')) + '</p>'; });
  }

  /* ---------- Form No. 130 ---------- */
  function run130() {
    if (!ST.book) return;
    var D = TP.readAs(ST.book, [C.SET130], { layouts: get(LKEY, {}), force: ST.force || undefined });
    ST.D = D;
    var fys = {}; D.f130.forEach(function (o) { var ym = C.month(o.month); if (ym) { var y = +ym.slice(0, 4), mm = +ym.slice(5, 7); fys[mm >= 4 ? y : y - 1] = 1; } });
    if (!ST.fy) ST.fy = Object.keys(fys).sort().pop() || String(Math.max(2026, +fyNow() - (new Date().getMonth() < 6 ? 1 : 0)));
    ST.B = C.build130(D.f130, ST.fy, who());
    draw130();
  }
  function colsBox(f) {
    var map = (ST.force && ST.force[f.name] && ST.force[f.name].map) || f.map || {};
    var opt = function (k) { return '<option value="">' + esc(L('notin')) + '</option>' + (f.heads || []).map(function (h, j) { return h ? '<option value="' + j + '"' + (map[k] === j ? ' selected' : '') + '>' + esc(h) + '</option>' : ''; }).join(''); };
    return '<div class="tc-cols g1-ctl">' + C.SET130.cols.map(function (c) { return '<div class="f"><label for="tc-c-' + c.k + '">' + esc(c.h) + (c.need ? ' *' : '') + '</label><select id="tc-c-' + c.k + '" data-tccol="' + c.k + '">' + opt(c.k) + '</select></div>'; }).join('') +
      '<div class="row"><button type="button" class="btn sm" data-tc="remember">' + esc(L('remember')) + '</button></div></div>';
  }
  function draw130() {
    var D = ST.D, B = ST.B, h = '<h3 class="tx-st"><span>2</span>' + esc(L('s2')) + '</h3>';
    var f = D.found.filter(function (x) { return x.kind === 'f130'; })[0];
    if (!f) { $('#tc-r130').innerHTML = h + '<p class="callout">' + esc(L('nohead')) + '</p>'; $('#tc-o130').innerHTML = ''; return; }
    h += '<div class="tx-src card"><b>' + esc(ST.fileName + ' · ' + f.name) + '</b> <span class="soft">' + esc(L('read', { n: f.rows, r: f.headRow + 1 })) + (f.remembered ? ' · ' + esc(L('remembered')) : '') + '</span>' +
      '<div class="tx-chips">' + C.SET130.cols.filter(function (c) { return c.k in f.map; }).map(function (c) { return '<span class="chip"><b>' + esc(c.h) + '</b> ← ' + esc(f.heads[f.map[c.k]] || '') + '</span>'; }).join('') + '</div>' +
      (f.missing.length ? '<p class="callout">' + esc(L('missing', { f: f.missing.join(', ') })) + '</p>' : '') +
      '<button type="button" class="btn sm" data-tc="cols">' + esc(L('cols')) + '</button>' + (ST.cols ? colsBox(f) : '') + '</div>';
    D.probs.forEach(function (p) { h += '<p class="callout">' + esc(p.sheet + ': ' + p.msg) + '</p>'; });
    if (B.bad.length) h += '<div class="card tx-bad"><h4>' + esc(L('skipped', { n: B.bad.length })) + '</h4><ul>' + B.bad.slice(0, 200).map(function (b) { return '<li>' + esc(L('row', { n: b.r }) + ' · ' + (b.name || '—') + ': ' + b.errs.map(function (p) { return L('p.' + p); }).join('; ')) + '</li>'; }).join('') + '</ul></div>';
    $('#tc-r130').innerHTML = h;
    $('#tc-o130').innerHTML = B.certs.length ? out(B) : '<p class="soft">' + esc(L('nothing')) + '</p>';
  }

  /* ---------- Form No. 131 ---------- */
  function run131(res) {
    res = res || (window.NSTdsDrop && window.NSTdsDrop.res());
    var box = $('#tc-o131');
    if (!res || !res.good.length) { box.innerHTML = '<p class="soft">' + esc(L('no131')) + '</p>'; ST.B131 = null; return; }
    var fys = {}; res.good.forEach(function (r) { if (r.deducted > 0) fys[T.fy(r.dedOn || r.date).from.slice(0, 4)] = 1; });
    var ys = Object.keys(fys).sort().reverse(); if (!ys.length) { box.innerHTML = '<p class="soft">' + esc(L('no131')) + '</p>'; return; }
    if (!fys[ST.fy131]) ST.fy131 = ys[0];
    ST.res = res; ST.B131 = C.build131(res, ST.fy131, ST.q, who());
    var h = '<div class="g1-ctl tc-pick"><div class="f"><label for="tc-fy131">' + esc(L('fy')) + '</label><select id="tc-fy131">' + ys.map(function (y) { return '<option value="' + y + '"' + (y === ST.fy131 ? ' selected' : '') + '>' + y + '-' + String(+y + 1).slice(2) + '</option>'; }).join('') + '</select></div>' +
      '<div class="f"><label for="tc-q131">' + esc(L('q')) + '</label><select id="tc-q131"><option value="0">' + esc(L('allq')) + '</option>' + [1, 2, 3, 4].map(function (q) { return '<option value="' + q + '"' + (q === +ST.q ? ' selected' : '') + '>' + esc(C.qName(q)) + '</option>'; }).join('') + '</select></div></div>';
    box.innerHTML = h + (ST.B131.certs.length ? out(ST.B131) : '<p class="soft">' + esc(L('noq')) + '</p>');
  }

  /* ---------- the result (both forms) ---------- */
  function out(B) {
    var X = B.totals, is130 = B.kind === '130', h = '<h3 class="tx-st"><span>3</span>' + esc(L('s3')) + '</h3>';
    if (is130 && B.old) h += '<p class="callout">' + esc(L('oldfy')) + '</p>';
    h += '<div class="g1-tiles"><div><span>' + esc(L(is130 ? 'k.emps' : 'k.certs')) + '</span><b>' + X.n + '</b></div>' +
      (is130 ? '<div><span>' + esc(L('k.gross')) + '</span><b>' + m(X.gross) + '</b></div><div class="hi"><span>' + esc(L('k.tax')) + '</span><b>' + m(X.tax) + '</b></div><div><span>' + esc(L('k.tds')) + '</span><b>' + m(X.tds) + '</b></div>'
        : '<div><span>' + esc(L('k.paid')) + '</span><b>' + m(X.paid) + '</b></div><div class="hi"><span>' + esc(L('k.tds')) + '</span><b>' + m(X.tds) + '</b></div><div><span>' + esc(L('k.dep')) + '</span><b>' + m(X.deposited) + '</b></div>') +
      '<div><span>' + esc(L('k.probs')) + '</span><b>' + X.probs + '</b></div></div>';
    var P = B.certs.filter(function (x) { return x.probs.length; });
    if (P.length) h += '<div class="card tx-probs"><h4>' + esc(L('probsh', { n: P.length })) + '</h4><ul>' + P.slice(0, 80).map(function (x) { return '<li><b>' + esc(is130 ? x.e.name : x.c.party + ' · Q' + x.q) + '</b>: ' + esc(x.probs.map(function (p) { return L('p.' + p); }).join('; ')) + '</li>'; }).join('') + '</ul></div>';
    var show = B.certs.slice(0, 300);
    h += '<div class="g1-tw"><table class="g1-t"><thead><tr>' + (is130 ? ['c.name', 'PAN', 'c.regime', 'c.gross', 'c.ti', 'c.tax', 'c.tds', 'c.bal'] : ['c.q', 'c.party', 'PAN', 'c.lines', 'c.paid', 'c.tds', 'c.dep']).map(function (k, i) { return '<th' + (i > 2 ? ' class="n"' : '') + '>' + esc(k === 'PAN' ? k : L(k)) + '</th>'; }).join('') + '<th></th></tr></thead><tbody>' +
      show.map(function (x, i) {
        var cells = is130 ? [esc(x.e.name) + (x.e.code ? ' <small class="soft">' + esc(x.e.code) + '</small>' : ''), esc(x.e.pan || '—'), esc(L(x.W.regime === 'old' ? 'old' : 'new')), m(x.e.gross + x.e.perq + x.e.profit), m(x.W.ti), m(x.W.net), m(x.e.tds), x.W.bal > 1 ? '<b>' + m(x.W.bal) + '</b>' : x.W.bal < -1 ? '−' + m(-x.W.bal) : '0']
          : ['Q' + x.q, esc(x.c.party), esc(x.c.pan || '—'), String(x.c.rows.length), m(x.c.paid), m(x.c.tds), m(x.c.deposited)];
        return '<tr' + (x.probs.length ? ' class="tx-warn"' : '') + '>' + cells.map(function (c, j) { return '<td' + (j > 2 ? ' class="n"' : '') + '>' + c + '</td>'; }).join('') + '<td><button type="button" class="btn sm" data-tcview="' + i + '">' + esc(L('view')) + '</button></td></tr>';
      }).join('') + '</tbody></table></div>' + (B.certs.length > show.length ? '<p class="soft">' + esc(L('more', { n: B.certs.length - show.length })) + '</p>' : '');
    h += '<h3 class="tx-st"><span>4</span>' + esc(L('s4')) + '</h3><p class="callout tc-warn">' + esc(L('draft')) + '</p>' +
      '<div class="g1-files"><div class="row"><button type="button" class="btn primary" data-tc="pdf" data-ic="download">' + esc(L('b.pdf')) + '</button><button type="button" class="btn" data-tc="zip" data-ic="download">' + esc(L('b.zip')) + '</button><button type="button" class="btn" data-tc="print">' + esc(L('b.print')) + '</button><button type="button" class="btn" data-tc="xl" data-ic="download">' + esc(L('b.xl')) + '</button></div></div>' +
      (B.certs.length > 300 ? '<p class="soft">' + esc(L('big')) + '</p>' : '') + '<p class="soft">' + esc(L(is130 ? 'due130' : 'due131')) + '</p><div class="tc-view" id="tc-view-' + B.kind + '"></div>';
    return h;
  }
  function cur() { return ST.kind === '130' ? ST.B : ST.B131; }
  function needWho() {
    var w = who(); if (!w.name) { NS.toast(L('needname'), 'bad'); $('#tc-w-name').focus(); return false; }
    if (w.tan && !C.TAN.test(w.tan)) NS.toast(L('badtan'), 'bad');
    put(WKEY, w); var B = cur(); if (B) B.who = w; return true;
  }
  function stage(list) {
    var hold = document.createElement('div'); hold.style.cssText = 'position:fixed;left:-12000px;top:0;width:794px'; hold.setAttribute('aria-hidden', 'true');
    hold.innerHTML = list.map(function (x) { return x.h; }).join(''); document.body.appendChild(hold); return hold;
  }
  function stamp(B) { return B.kind === '130' ? 'Form 130 drafts ' + B.fy + '-' + String(+B.fy + 1).slice(2) : 'Form 131 drafts ' + B.fy + '-' + String(+B.fy + 1).slice(2) + (B.q ? ' Q' + B.q : ''); }
  function onePdf() {
    var B = cur(); if (!B || !needWho()) return;
    var list = C.sheets(B), hold = stage(list), st = $('#tc-busy'), stop = { yes: false };
    st.hidden = false; st.innerHTML = '<span role="status"></span> <button type="button" class="btn sm">' + esc(NS.t('prog.cancel')) + '</button>';
    st.querySelector('button').onclick = function () { stop.yes = true; this.disabled = true; };
    var step = function (i, n) { if (stop.yes) throw new Error('cancel'); st.querySelector('span').textContent = L('making', { a: i + 1, n: n }); return new Promise(function (r) { setTimeout(r, 0); }); };
    NS.makePdf(hold.querySelectorAll('.sh'), 'a4', { step: step }).then(function (blob) { save(blob, stamp(B) + '.pdf'); }, function (e) { if (!/cancel/.test(e && e.message)) NS.toast(L('pdffail'), 'bad'); })
      .then(function () { hold.remove(); st.hidden = true; st.innerHTML = ''; });
  }
  function zipPdfs() {
    var B = cur(); if (!B || !needWho()) return;
    var list = C.sheets(B), files = {}, used = {};
    NS.loadLazy(['xlsx.js']).then(function () {
      return NS.eachSeq(list, function (x) {
        var hold = stage([x]);
        return NS.makePdf(hold.querySelectorAll('.sh'), 'a4').then(function (blob) { return blob.arrayBuffer(); }).then(function (buf) {
          var k = x.name, i = 2; while (used[k]) k = x.name + ' (' + (i++) + ')'; used[k] = 1; files[k + '.pdf'] = new Uint8Array(buf); hold.remove();
        }, function (e) { hold.remove(); throw e; });
      }, { label: L('makingz') });
    }).then(function (r) { if (Object.keys(files).length) save(NS.xlsx.zip(files), stamp(B) + (r && r.cancelled ? ' (part)' : '') + '.zip'); }, function () { NS.toast(L('pdffail'), 'bad'); });
  }
  function printAll() {
    var B = cur(); if (!B || !needWho()) return;
    var p = document.createElement('div'); p.id = 'tc-print'; p.innerHTML = C.sheets(B).map(function (x) { return x.h; }).join(''); document.body.appendChild(p);
    document.documentElement.classList.add('tc-printing'); var old = document.title; document.title = stamp(B);
    var done = function () { window.removeEventListener('afterprint', done); p.remove(); document.documentElement.classList.remove('tc-printing'); document.title = old; };
    window.addEventListener('afterprint', done); setTimeout(function () { window.print(); }, 80);
  }
  function excel() {
    var B = cur(); if (!B) return; B.who = who();
    NS.loadLazy(['xlsx.js']).then(function () { save(NS.xlsx.write(C.register(B)), stamp(B) + ' register.xlsx'); }, function () { NS.toast(L('noxl'), 'bad'); });
  }
  function view(i) {
    var B = cur(), x = B && B.certs[i]; if (!x) return; B.who = who();
    var v = root.querySelector('#tc-view-' + B.kind); v.innerHTML = '<div class="tc-vbar"><b>' + esc(L('preview')) + '</b> <button type="button" class="btn sm" data-tc="close">' + esc(L('close')) + '</button></div><div class="tc-vbox">' + (B.kind === '130' ? C.sheet130(x, B) : C.sheet131(x, B)) + '</div>';
    v.scrollIntoView({ block: 'start' });
  }

  /* ---------- the blank sheet (Excel) ---------- */
  function blank() {
    var h = C.SET130.cols.map(function (c) { return c.h; });
    var how = [['Column', 'Must fill', 'What to type']].concat(C.SET130.cols.map(function (c) { return [c.h, c.need ? 'Yes' : '', HOW[c.k] || '']; }));
    NS.loadLazy(['xlsx.js']).then(function () { save(NS.xlsx.write([['Salary for Form 130', [h]], ['How to fill', how, [26, 10, 90], 'wrap']]), 'Salary sheet for Form 130 - blank.xlsx'); }, function () { NS.toast(L('noxl'), 'bad'); });
  }
  var HOW = { code: 'Your own code (lines with the same ID are one employee)', name: 'Name as it should print', pan: 'PAN of the employee (10 characters)', month: 'Only if you give one line per month: Apr-2026, 04/2026 or a date', from: 'dd-mm-yyyy, if the employee joined during the year', to: 'dd-mm-yyyy, if the employee left during the year',
    gross: 'Salary paid in the year (or in the month, with a Month column), before deductions, without exempt allowances taken out', perq: 'Value of perquisites', profit: 'Profits in lieu of salary', exempt: 'Allowances exempt under the old regime (HRA, LTA and the like)', pt: 'Professional tax paid in the year (old regime only)',
    regime: 'New (default) or Old', age: 'Age in years (old regime: 60 and 80 have higher nil limits)', c80: 'Old regime: LIC, PPF, the employee\'s PF and other savings (up to Rs 1,50,000 is used)', d80: 'Old regime: health insurance premium allowed', hli: 'Old regime: interest on a home loan (up to Rs 2,00,000 is used)', oded: 'Old regime: any other deduction allowed (worked out by you)',
    nps: 'Employer\'s contribution to NPS that is allowed as a deduction', othinc: 'Other income the employee asked you to take into account', prevsal: 'Salary from an earlier employer this tax year (once per employee)', prevtds: 'TDS by that earlier employer', relief: 'Relief under section 157 (old 89) worked out for arrears',
    tds: 'TDS deducted (in the year, or in the month)', tq1: 'TDS in April to June (if you have no Month column)', tq2: 'TDS in July to September', tq3: 'TDS in October to December', tq4: 'TDS in January to March', bsr: '7-digit BSR code of the challan', chdate: 'Date the tax was deposited', chsr: 'Challan serial number (up to 5 digits)' };

  /* ---------- wiring ---------- */
  function setKind(k) {
    ST.kind = k; root.querySelectorAll('[data-tckind]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.tckind === k ? 'true' : 'false'); });
    $('#tc-p130').hidden = k !== '130'; $('#tc-p131').hidden = k !== '131';
    if (k === '131') run131();
  }
  var file = $('#tc-file'), drop = $('#tc-drop'), f131 = $('#tc-file131');
  file.addEventListener('change', function () { takeFile(file.files[0]); file.value = ''; });
  f131.addEventListener('change', function () { if (window.NSTdsDrop) window.NSTdsDrop.take(f131.files); f131.value = ''; });
  ['dragenter', 'dragover'].forEach(function (e) { drop.addEventListener(e, function (ev) { ev.preventDefault(); drop.classList.add('on'); }); });
  ['dragleave', 'drop'].forEach(function (e) { drop.addEventListener(e, function (ev) { ev.preventDefault(); drop.classList.remove('on'); if (e === 'drop' && ev.dataTransfer && ev.dataTransfer.files[0]) takeFile(ev.dataTransfer.files[0]); }); });
  root.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.tckind) return setKind(b.dataset.tckind);
    if (b.hasAttribute('data-tcview')) return view(+b.dataset.tcview);
    var a = b.dataset.tc; if (!a) return;
    if (a === 'pick') file.click();
    else if (a === 'sample') { ST.book = C.sample130().map(function (s) { return { name: s[0], rows: s[1] }; }); ST.fileName = L('samplefile'); ST.force = null; ST.fy = '2026'; if (!$('#tc-w-name').value) $('#tc-w-name').value = 'Sample Sharma Traders'; if (!$('#tc-w-tan').value) $('#tc-w-tan').value = 'DELS12345F'; run130(); }
    else if (a === 'blank') blank();
    else if (a === 'pick131') f131.click();
    else if (a === 'sample131') { if (window.NSTdsDrop) window.NSTdsDrop.sample(); }
    else if (a === 'cols') { ST.cols = !ST.cols; draw130(); }
    else if (a === 'remember') { var f = ST.D && ST.D.found.filter(function (y) { return y.kind === 'f130'; })[0]; if (!f) return; var all = get(LKEY, {}); all[f.sig] = { kind: 'f130', map: ST.force && ST.force[f.name] ? ST.force[f.name].map : f.map }; put(LKEY, all); NS.toast(L('rememberok')); }
    else if (a === 'pdf') onePdf();
    else if (a === 'zip') zipPdfs();
    else if (a === 'print') printAll();
    else if (a === 'xl') excel();
    else if (a === 'close') { var v = b.closest('.tc-view'); if (v) v.innerHTML = ''; }
  });
  root.addEventListener('change', function (e) {
    var el = e.target;
    if (el.hasAttribute('data-tccol')) {
      var f = ST.D.found.filter(function (y) { return y.kind === 'f130'; })[0], map = {};
      root.querySelectorAll('[data-tccol]').forEach(function (s) { if (s.value !== '') map[s.dataset.tccol] = +s.value; });
      ST.force = {}; ST.force[f.name] = { kind: 'f130', row: f.headRow, map: map, sig: f.sig, heads: f.heads }; run130();
    } else if (el.id === 'tc-fy131') { ST.fy131 = el.value; run131(ST.res); }
    else if (el.id === 'tc-q131') { ST.q = +el.value; run131(ST.res); }
    else if (/^tc-w-/.test(el.id)) put(WKEY, who());
  });
  document.addEventListener('tx-res', function (e) { if (ST.kind === '131' || e.detail) run131(e.detail); });
  fillWho();
  setKind('130');
})();
