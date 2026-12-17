/* drafts.niveshsahayak.in: GST notice reply kit (byof3-noticekit, 28 Nov 2026). The visitor types the notice details (ASMT-10 scrutiny
   notice or DRC-01A intimation), drops any mismatch list (the reports of gstr2b. / gstr3b. / e-invoice vs GSTR-1, a Tally or Excel
   reconciliation, any sheet) and gets a point-by-point reply table (difference, reason, proof attached), the reply in the form's own
   layout (ASMT-11, or Part B of DRC-01A) and Annexure A with every row, to print, open in Word, download as Excel or copy.
   Logic: noticecore.js (NSNotice) + tplcore.js (SETS.notice). Everything stays in this browser: localStorage ns-gnk (notice, edits,
   payment), ns-gnk-rows (rows read, at most 6,000), ns-gnk-lay (columns chosen, by heading signature). Nothing is sent or saved to NSBiz.
   Screen words: NS.t('gnk.*'), English only for now (owner rule 28 Nov). The letters themselves are English, like every draft here. */
(function () {
  'use strict';
  var NS = window.NS, K = window.NSNotice, TP = window.NSTpl;
  var root = document.getElementById('gnk');
  if (!root && NS) { var dr = document.getElementById('dr'); if (dr) { root = document.createElement('section'); root.className = 'wrap'; root.id = 'gnk'; root.setAttribute('lang', 'en'); dr.parentNode.insertBefore(root, dr.nextSibling); } }   /* translated home pages: the kit in English after the drafts tool */
  if (!NS || !K || !TP || !root) return;
  var $ = NS.$, esc = NS.esc, XLJS = '/assets/vendor/xlsx-0.20.3.full.min.js';
  var KEY = 'ns-gnk', RKEY = 'ns-gnk-rows', LAY = 'ns-gnk-lay', SHOW = 200;
  function W(k, v) { return NS.t('gnk.' + k, v); }
  var S = load(), R = loadRows(), msg = '', cols = null;   /* cols = { sheet, rows, map } while the Columns screen is open */
  function load() { var o = {}; try { o = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {} o.N = o.N || { kind: 'asmt10' }; o.edits = o.edits || {}; o.assign = o.assign || {}; o.paid = o.paid || {}; return o; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function loadRows() { try { var x = JSON.parse(localStorage.getItem(RKEY) || 'null'); return x && x.rows ? x : null; } catch (e) { return null; } }
  function saveRows() { try { if (R) localStorage.setItem(RKEY, JSON.stringify({ files: R.files, rows: R.rows.slice(0, 6000), skipped: R.skipped.slice(0, 2000), sheets: R.sheets.map(function (x) { return { name: x.name, file: x.file, rows: x.rows, used: x.used, skip: x.skip }; }) })); else localStorage.removeItem(RKEY); } catch (e) {} }
  function layouts() { try { return JSON.parse(localStorage.getItem(LAY) || '{}'); } catch (e) { return {}; } }
  function money(x) { return (x < 0 ? '-' : '') + '₹' + K.money(Math.abs(x)); }
  function pl(n, one, many) { return n + ' ' + (n === 1 ? one : many || one + 's'); }

  /* ---------- the parts that change ---------- */
  function model() {
    var rows = R ? R.rows : [], G = K.group(rows), P = K.plan(K.points(S.N.points), G, S.assign, S.edits);
    return { G: G, P: P };
  }
  var F = [['gstin', 't'], ['name', 't'], ['address', 'a'], ['refNo', 't'], ['refDate', 'd'], ['served', 'd', 'asmt10'], ['replyBy', 'd'], ['period', 't'], ['officer', 't'], ['jurisdiction', 't', 'drc01a'],
    ['intimId', 't', 'drc01a'], ['caseId', 't', 'drc01a'], ['section', 's', 'drc01a'], ['points', 'l'], ['signer', 't'], ['desig', 't'], ['place', 't'], ['date', 'd'], ['ourRef', 't', 'drc01a']];
  function field(f) {
    var k = f[0], ty = f[1], id = 'gnk-f-' + k, v = S.N[k] == null ? '' : S.N[k], lab = '<label for="' + id + '">' + esc(W('f.' + k)) + '</label>';
    if (f[2] && f[2] !== S.N.kind) return '';
    if (ty === 'a' || ty === 'l') return '<div class="f wide">' + lab + '<textarea id="' + id + '" data-n="' + k + '" rows="' + (ty === 'l' ? 4 : 2) + '"' + (ty === 'l' ? ' placeholder="' + esc(W('ph.points')) + '"' : '') + '>' + esc(v) + '</textarea>' + (ty === 'l' ? '<p class="soft">' + esc(W('pointshelp')) + '</p>' : '') + '</div>';
    if (ty === 's') { var auto = K.sectionFor(K.fyOf(S.N.period)); return '<div class="f">' + lab + '<select id="' + id + '" data-n="' + k + '"><option value="">' + esc(W('sec.auto', { s: auto })) + '</option>' + ['73', '74', '74A'].map(function (x) { return '<option value="' + x + '"' + (v === x ? ' selected' : '') + '>' + esc(W('sec.' + x)) + '</option>'; }).join('') + '</select></div>'; }
    var bad = k === 'gstin' && v && !K.gstinOk(v);
    return '<div class="f">' + lab + '<input id="' + id + '" data-n="' + k + '" type="' + (ty === 'd' ? 'date' : 'text') + '" value="' + esc(v) + '"' + (k === 'gstin' ? ' maxlength="15" autocapitalize="characters" spellcheck="false"' : '') + '>' + (bad ? '<small class="gnk-bad">' + esc(W('badgstin')) + '</small>' : '') + '</div>';
  }
  function step1() {
    return '<div class="card gnk-card"><h3>' + esc(W('s1')) + '</h3><div class="row gnk-kind" role="radiogroup" aria-label="' + esc(W('kind')) + '">' +
      ['asmt10', 'drc01a'].map(function (k) { return '<label class="gnk-pill"><input type="radio" name="gnk-kind" value="' + k + '"' + (S.N.kind === k ? ' checked' : '') + '> ' + esc(W('k.' + k)) + '</label>'; }).join('') + '</div>' +
      '<p class="soft">' + esc(W('kh.' + S.N.kind)) + '</p><div class="fgrid">' + F.map(field).join('') + '</div></div>';
  }
  function step2() {
    var h = '<div class="card gnk-card"><h3>' + esc(W('s2')) + '</h3>' +
      '<div class="gnk-drop" data-gnk-drop><b>' + esc(W('drop')) + ' <label class="gnk-pick" for="gnk-file">' + esc(W('choose')) + '</label></b><span>' + esc(W('dropwhat')) + '</span>' +
      '<input type="file" id="gnk-file" class="sr" multiple accept=".xlsx,.xls,.csv,.txt"></div>' +
      '<div class="row"><button type="button" class="btn" data-gnk="sample">' + esc(W('sample')) + '</button><button type="button" class="btn" data-gnk="blank">' + esc(W('blank')) + '</button>' + (R ? '<button type="button" class="btn" data-gnk="clear">' + esc(W('clear')) + '</button>' : '') + '</div>' +
      '<p class="soft">' + esc(W('stays')) + '</p>';
    if (msg) h += '<p class="gnk-msg" role="status">' + esc(msg) + '</p>';
    if (R) {
      h += '<p><b>' + esc(W('readok', { n: R.rows.length, f: R.files.join(', ') })) + '</b></p><ul class="gnk-sheets">' + R.sheets.map(function (x, i) {
        var t = x.skip === 'matched' ? W('sh.matched') : x.skip === 'nocols' ? W('sh.nocols') : W('sh.used', { n: x.used, m: x.rows });
        return '<li>' + esc(x.name) + ': ' + esc(t) + (x.skip === 'nocols' && x.raw ? ' <button type="button" class="btn sm" data-cols="' + i + '">' + esc(W('cols')) + '</button>' : '') + '</li>';
      }).join('') + '</ul>';
      var warn = R.rows.filter(function (x) { return x.warn; });
      if (R.skipped.length || warn.length) h += '<details class="gnk-skip"><summary>' + esc(W('skipped', { n: R.skipped.length, w: warn.length })) + '</summary><table class="cm-tbl"><tr><th>' + esc(W('c.sheet')) + '</th><th>' + esc(W('c.row')) + '</th><th>' + esc(W('c.why')) + '</th></tr>' +
        R.skipped.slice(0, 300).map(function (x) { return '<tr><td>' + esc(x.sheet) + '</td><td>' + x.r + '</td><td>' + esc(K.SKIPWHY[x.why] || x.why) + '</td></tr>'; }).join('') +
        warn.slice(0, 300).map(function (x) { return '<tr><td>' + esc(x.sheet) + '</td><td>' + x.r + '</td><td>' + esc(W('w.gstin', { g: x.gstin })) + '</td></tr>'; }).join('') + '</table></details>';
    }
    if (cols) h += colsBox();
    return h + '</div>';
  }
  function colsBox() {
    var heads = (cols.rows[cols.row] || []), opts = heads.map(function (x, i) { return '<option value="' + i + '">' + esc(x || W('colno', { n: i + 1 })) + '</option>'; }).join('');
    return '<div class="gnk-cols"><h4>' + esc(W('colsh', { s: cols.sheet })) + '</h4><div class="f"><label for="gnk-hrow">' + esc(W('hrow')) + '</label><input id="gnk-hrow" type="number" min="1" max="40" value="' + (cols.row + 1) + '"></div><div class="fgrid">' +
      TP.SETS.notice.cols.map(function (c) { var v = cols.map[c.k]; return '<div class="f"><label for="gnk-c-' + c.k + '">' + esc(c.h) + '</label><select id="gnk-c-' + c.k + '" data-col="' + c.k + '"><option value="">' + esc(W('none')) + '</option>' + opts.replace('value="' + v + '"', 'value="' + v + '" selected') + '</select></div>'; }).join('') +
      '</div><div class="row"><button type="button" class="btn primary" data-gnk="colsuse">' + esc(W('colsuse')) + '</button><button type="button" class="btn" data-gnk="colsno">' + esc(W('cancel')) + '</button></div></div>';
  }
  function step3(M) {
    var P = M.P, G = M.G;
    if (!P.length) return '<div class="card gnk-card"><h3>' + esc(W('s3')) + '</h3><p class="soft">' + esc(W('nopoints')) + '</p></div>';
    var h = '<div class="card gnk-card"><h3>' + esc(W('s3')) + '</h3>';
    if (G.length) h += '<div class="cm-scroll"><table class="cm-tbl gnk-g"><tr><th>' + esc(W('c.kind')) + '</th><th>' + esc(W('c.items')) + '</th><th>' + esc(W('c.diff')) + '</th><th>' + esc(W('c.point')) + '</th></tr>' +
      G.map(function (g) { var cur = 0; P.forEach(function (p) { if (p.groups.some(function (gi) { return G[gi] === g; })) cur = p.no; });
        return '<tr><td>' + esc(g.topic) + '</td><td class="n">' + g.rows.length + '</td><td class="n">' + esc(money(g.diff)) + '</td><td><select data-assign="' + esc(g.key) + '" aria-label="' + esc(W('c.point')) + '">' + P.map(function (p) { return '<option value="' + p.no + '"' + (p.no === cur ? ' selected' : '') + '>' + esc(W('pointn', { n: p.no })) + '</option>'; }).join('') + '</select></td></tr>'; }).join('') + '</table></div>';
    h += P.map(function (p) {
      var e = S.edits[p.no] || {}, gap = p.amt && Math.abs(Math.abs(p.amt) - Math.abs(p.diff)) > 1 ? r2(Math.abs(p.amt) - Math.abs(p.diff)) : 0;
      return '<fieldset class="gnk-pt"><legend>' + esc(W('pointn', { n: p.no })) + ': ' + esc(p.text) + (p.amt ? ' (' + esc(money(p.amt)) + ')' : '') + '</legend>' +
        '<p class="soft">' + esc(p.rows ? W('ptdiff', { d: money(Math.abs(p.diff)), n: pl(p.rows, 'item') }) : W('ptnone')) + (gap ? ' <b class="gnk-bad">' + esc(W('gap', { g: money(gap) })) + '</b>' : '') + '</p>' +
        (p.own ? '<div class="f"><label for="gnk-t-' + p.no + '">' + esc(W('ptext')) + '</label><input id="gnk-t-' + p.no + '" data-e="text" data-p="' + p.no + '" value="' + esc(e.text != null ? e.text : p.text) + '"></div>' : '') +
        '<div class="f"><label for="gnk-r-' + p.no + '">' + esc(W('reason')) + '</label><textarea id="gnk-r-' + p.no + '" rows="3" data-e="reason" data-p="' + p.no + '">' + esc(e.reason != null && e.reason !== '' ? e.reason : p.auto.reason) + '</textarea></div>' +
        '<div class="f"><label for="gnk-p-' + p.no + '">' + esc(W('proof')) + '</label><textarea id="gnk-p-' + p.no + '" rows="2" data-e="proof" data-p="' + p.no + '">' + esc(e.proof != null && e.proof !== '' ? e.proof : p.auto.proof) + '</textarea></div>' +
        '<div class="f gnk-sm"><label for="gnk-a-' + p.no + '">' + esc(W('admit')) + '</label><input id="gnk-a-' + p.no + '" inputmode="decimal" data-e="admit" data-p="' + p.no + '" value="' + esc(e.admit || '') + '"></div></fieldset>';
    }).join('');
    h += '<details class="gnk-paid"' + (K.paidRows(S.paid).total ? ' open' : '') + '><summary>' + esc(W('paidh')) + '</summary><p class="soft">' + esc(W('paidhelp')) + '</p><div class="fgrid">' +
      [['igst', 'IGST'], ['cgst', 'CGST'], ['sgst', 'SGST / UTGST'], ['cess', 'Cess'], ['interest', W('interest')], ['others', W('others')], ['via', W('via')], ['arn', 'ARN'], ['date', W('pdate')]].map(function (x) {
        return '<div class="f"><label for="gnk-y-' + x[0] + '">' + esc(x[1]) + '</label><input id="gnk-y-' + x[0] + '" data-y="' + x[0] + '" type="' + (x[0] === 'date' ? 'date' : 'text') + '"' + (/^(igst|cgst|sgst|cess|interest|others)$/.test(x[0]) ? ' inputmode="decimal"' : '') + ' value="' + esc(S.paid[x[0]] || '') + '"' + (x[0] === 'via' ? ' placeholder="FORM GST DRC-03"' : '') + '></div>';
      }).join('') + '</div></details></div>';
    return h;
  }
  function r2(x) { return Math.round(x * 100) / 100; }
  function step4(M) {
    var d = K.due(S.N);
    return '<div class="card gnk-card"><h3>' + esc(W('s4')) + '</h3>' +
      '<p class="callout"><b>' + esc(W('due')) + ' ' + esc(d.date ? K.fdate(d.date) : W('duenone')) + '.</b> ' + esc(d.rule) + '</p>' +
      '<div class="row"><button type="button" class="btn primary" data-gnk="print">' + esc(W('print')) + '</button><button type="button" class="btn" data-gnk="word">' + esc(W('word')) + '</button><button type="button" class="btn" data-gnk="excel">' + esc(W('excel')) + '</button><button type="button" class="btn" data-gnk="copy">' + esc(W('copy')) + '</button></div>' +
      '<p class="callout">' + esc(K.DISC) + '</p>' +
      '<p class="soft">' + W('drafts') + '</p><div id="gnk-print">' + sheetHtml(M, SHOW) + '</div></div>';
  }
  function blocksHtml(blocks) {
    var safe = function (s) { return esc(s).replace(/&lt;br&gt;/g, '<br>'); };
    return blocks.map(function (b) {
      if (b[0] === 'title') return '<h2>' + esc(b[1]) + '</h2>';
      if (b[0] === 'h') return '<h3>' + esc(b[1]) + '</h3>';
      if (b[0] === 'table') return '<div class="cm-scroll"><table class="cm-tbl">' + b[1].map(function (r, i) { if (!i && r.every(function (c) { return !c; })) return ''; return '<tr>' + r.map(function (c) { return i ? '<td>' + esc(c) + '</td>' : '<th>' + esc(c) + '</th>'; }).join('') + '</tr>'; }).join('') + '</table></div>';
      if (b[0] === 'sign') return '<div class="dr-signs"><div><span class="dr-line"></span>' + b[1].map(esc).join('<br>') + '</div></div>';
      if (b[0] === 'note') return '<p class="cm-foot"><b>Note:</b> ' + esc(b[1]) + '</p>';
      return '<p>' + safe(b[1]) + '</p>';
    }).join('');
  }
  function sheetHtml(M, max) {
    var L = K.letter(S.N, M.P, M.G, S.paid), A = K.annexure(M.P, M.G), more = max && A.length - 1 > max ? A.length - 1 - max : 0;
    var ann = A.length > 1 ? '<div class="cm-sheet dr-sheet gnk-ann"><h2>Annexure A</h2><p>Items behind each point of the reply (from our records).</p><div class="cm-scroll"><table class="cm-tbl">' +
      (more ? A.slice(0, max + 1) : A).map(function (r, i) { return '<tr>' + r.map(function (c) { var v = typeof c === 'number' && i ? K.money(c) : c; return i ? '<td>' + esc(v) + '</td>' : '<th>' + esc(v) + '</th>'; }).join('') + '</tr>'; }).join('') + '</table></div>' +
      (more ? '<p class="soft gnk-more">' + esc(W('more', { n: more })) + '</p>' : '') + '</div>' : '';
    return '<div class="cm-sheet dr-sheet">' + blocksHtml(L) + '<p class="cm-disc">' + esc(K.DISC) + ' Prepared with Nivesh Sahayak Deeds and Notices (drafts.niveshsahayak.in).</p></div>' + ann;
  }
  function draw() {
    var M = model(), y = window.scrollY;
    root.innerHTML = '<h2 id="gnk-h">' + esc(W('h')) + '</h2><p class="lead">' + esc(W('lead')) + '</p><div class="gnk-steps">' + step1() + step2() + step3(M) + step4(M) + '</div>';
    window.scrollTo(0, y);
  }
  var tm = 0;
  function redrawOut() { clearTimeout(tm); tm = setTimeout(function () { var M = model(), o = $('#gnk-print', root); if (o) o.innerHTML = sheetHtml(M, SHOW); }, 150); }

  /* ---------- files ---------- */
  function decode(buf) { var b = new Uint8Array(buf); if (b[0] === 0xFF && b[1] === 0xFE) return new TextDecoder('utf-16le').decode(buf); return new TextDecoder().decode(buf); }
  function book(f) {
    return f.arrayBuffer().then(function (buf) {
      var b = new Uint8Array(buf), zip = b[0] === 0x50 && b[1] === 0x4B, xls = b[0] === 0xD0 && b[1] === 0xCF;
      return NS.loadJs(XLJS, '').then(function () {
        var X = window.XLSX, wb = zip || xls ? X.read(buf, { type: 'array' }) : X.read(decode(buf), { type: 'string', raw: true });
        return wb.SheetNames.map(function (n) { return { name: wb.SheetNames.length > 1 ? n : (zip || xls ? n : f.name.replace(/\.[^.]+$/, '')), rows: X.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false, defval: '' }).map(function (r) { return r.map(function (c) { return c == null ? '' : String(c).trim(); }); }) }; });
      }, function () {
        if (xls) throw new Error(W('xls'));
        return NS.xlsx.read(new File([buf], f.name)).then(function (rows) { return [{ name: f.name.replace(/\.[^.]+$/, ''), rows: rows }]; });
      });
    });
  }
  var RAW = [];   /* the sheets of the files read in this visit (for the Columns screen); not kept after a reload */
  function readFiles(list) {
    list = Array.prototype.slice.call(list || []); if (!list.length) return;
    msg = W('reading', { f: list.map(function (f) { return f.name; }).join(', ') }); draw();
    var all = [];
    list.reduce(function (p, f) { return p.then(function () { return book(f).then(function (bk) { bk.forEach(function (sh) { sh.file = f.name; all.push(sh); }); }); }); }, Promise.resolve())
      .then(function () { took(all, list.map(function (f) { return f.name; })); }, function (e) { msg = (e && e.message) || W('fail'); draw(); });
  }
  function took(all, names, force) {
    RAW = all;
    var res = K.read(all, layouts(), force);
    res.sheets.forEach(function (x, i) { x.file = all[i].file; x.raw = 1; });
    R = { files: names, rows: res.rows, skipped: res.skipped, sheets: res.sheets }; msg = res.rows.length ? '' : W('nothing');
    if (!res.rows.length) { var first = res.sheets.filter(function (x) { return x.skip === 'nocols'; })[0]; if (first) openCols(res.sheets.indexOf(first)); }
    saveRows(); draw();
  }
  function openCols(i) {
    var sh = RAW[i]; if (!sh) { msg = W('reload'); draw(); return; }
    var L = TP.pick('notice', sh.rows, layouts()) || { row: 0, map: {} };
    cols = { i: i, sheet: sh.name, rows: sh.rows, row: L.row || 0, map: Object.assign({}, L.map) };
  }

  /* ---------- out ---------- */
  function fname(ext) { var N = S.N; return ((N.kind === 'drc01a' ? 'DRC-01A Part B' : 'ASMT-11 reply') + (N.refNo ? ' ' + N.refNo : '')).replace(/[^\w .-]+/g, '') + '.' + ext; }
  function dl(blob, name) { var u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(u); a.remove(); }, 1500); }
  function doPrint() {
    var M = model(), o = $('#gnk-print', root); if (o) o.innerHTML = sheetHtml(M, 0);
    document.documentElement.classList.add('gnk-on');
    var done = function () { document.documentElement.classList.remove('gnk-on'); if (o) o.innerHTML = sheetHtml(model(), SHOW); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done); window.print(); setTimeout(done, 1500);
  }

  /* ---------- events ---------- */
  root.addEventListener('input', function (e) {
    var t = e.target, k = t.getAttribute('data-n');
    if (k) { S.N[k] = k === 'gstin' ? t.value.toUpperCase().trim() : t.value; save(); redrawOut(); return; }
    var ek = t.getAttribute('data-e');
    if (ek) { var no = t.getAttribute('data-p'); S.edits[no] = S.edits[no] || {}; S.edits[no][ek] = t.value; save(); redrawOut(); return; }
    var y = t.getAttribute('data-y'); if (y) { S.paid[y] = t.value; save(); redrawOut(); }
  });
  root.addEventListener('change', function (e) {
    var t = e.target;
    if (t.name === 'gnk-kind') { S.N.kind = t.value; save(); draw(); return; }
    if (/^(gstin|period|section|points)$/.test(t.getAttribute('data-n') || '')) { draw(); return; }
    if (t.hasAttribute('data-assign')) { S.assign[t.getAttribute('data-assign')] = t.value; save(); draw(); return; }
    if (t.id === 'gnk-file') { readFiles(t.files); t.value = ''; return; }
    if (t.id === 'gnk-hrow' && cols) { cols.row = Math.max(0, (+t.value || 1) - 1); var L = TP.pick('notice', cols.rows.slice(cols.row).length ? [cols.rows[cols.row]] : [], null); cols.map = L ? L.map : {}; draw(); return; }
    var c = t.getAttribute('data-col'); if (c && cols) { if (t.value === '') delete cols.map[c]; else cols.map[c] = +t.value; }
  });
  root.addEventListener('click', function (e) {
    var cb = e.target.closest('[data-cols]'); if (cb) { openCols(+cb.getAttribute('data-cols')); draw(); return; }
    var b = e.target.closest('[data-gnk]'); if (!b) return;
    var a = b.getAttribute('data-gnk');
    if (a === 'sample') { var X = K.sample(); S = { N: X.notice, edits: {}, assign: {}, paid: {} }; save(); X.book.forEach(function (sh) { sh.file = 'Sample mismatch list.xlsx'; }); took(X.book, ['Sample mismatch list.xlsx']); NS.toast(W('sampleok')); }
    else if (a === 'blank') Promise.resolve().then(function () { dl(NS.xlsx.write(K.blank()), 'Mismatch list for a GST notice reply.xlsx'); });
    else if (a === 'clear') { if (!confirm(W('clearask'))) return; R = null; RAW = []; cols = null; S.assign = {}; saveRows(); save(); draw(); }
    else if (a === 'colsno') { cols = null; draw(); }
    else if (a === 'colsuse' && cols) {
      var heads = cols.rows[cols.row] || [], sig = TP.sig(heads), L = { row: cols.row, map: cols.map, sig: sig, heads: heads }, lay = layouts(); if (sig) { lay[sig] = { map: cols.map }; try { localStorage.setItem(LAY, JSON.stringify(lay)); } catch (x) {} }
      var force = {}; force[cols.sheet] = L; cols = null; took(RAW, R ? R.files : [], force);
    }
    else if (a === 'print') doPrint();
    else if (a === 'word') { var M = model(), doc = '<html><head><meta charset="utf-8"><style>body{font:12pt "Times New Roman",serif;line-height:1.45}h2{text-align:center}table{border-collapse:collapse;width:100%}td,th{border:1px solid #000;padding:4px;vertical-align:top}</style></head><body>' + sheetHtml(M, 0) + '</body></html>'; dl(new Blob(['﻿' + doc], { type: 'application/msword' }), fname('doc')); }
    else if (a === 'excel') { var M2 = model(); Promise.resolve().then(function () { dl(NS.xlsx.write(K.sheets(S.N, M2.P, M2.G, S.paid)), fname('xlsx')); }); }
    else if (a === 'copy') { var M3 = model(), txt = K.text(K.letter(S.N, M3.P, M3.G, S.paid)); (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { NS.toast(W('copied')); }, function () { NS.toast(W('nocopy'), 'bad'); }); }
  });
  root.addEventListener('dragover', function (e) { var z = e.target.closest('[data-gnk-drop]'); if (z) { e.preventDefault(); z.classList.add('on'); } });
  root.addEventListener('dragleave', function (e) { var z = e.target.closest('[data-gnk-drop]'); if (z) z.classList.remove('on'); });
  root.addEventListener('drop', function (e) { var z = e.target.closest('[data-gnk-drop]'); if (!z) return; e.preventDefault(); z.classList.remove('on'); readFiles(e.dataTransfer && e.dataTransfer.files); });
  document.addEventListener('ns-lang', draw);
  if (/[?&]notice=sample\b/.test(location.search) && !R) { var X0 = K.sample(); S = { N: X0.notice, edits: {}, assign: {}, paid: {} }; X0.book.forEach(function (sh) { sh.file = 'Sample mismatch list.xlsx'; }); took(X0.book, ['Sample mismatch list.xlsx']); }
  else draw();
  NS.noticeKit = { took: took, state: function () { return S; }, rows: function () { return R; } };   /* for tests */
})();
