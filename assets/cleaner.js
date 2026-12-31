/* Excel data cleaner, the screen (cleaner.niveshsahayak.in, <section id="cln">, screen words NS.t('cl.*')).
   Open an .xlsx or .csv file or paste cells from Excel, pick the heading row, then clean step by step: every step shows how many
   cells it changes, can be undone, and shows the cells before and after. The problems list names every cell that fails its
   column's check. Save the result as .xlsx (cells stay text, so leading zeros are kept; amount columns are real numbers) or .csv,
   with a "Cleaning report" sheet. The steps are kept in this browser per heading layout (localStorage ns-cleaner), so next month's
   file with the same headings is cleaned again in one click. The file never leaves the browser.
   Rules: cleancore.js (NSClean). Saved files are in English.
   Designed & Developed by: Nivesh Sahayak (https://www.niveshsahayak.in/) */
(function () {
  'use strict';
  var NS = window.NS, C = window.NSClean;
  if (!NS || !C) return;
  var $ = NS.$, esc = NS.esc;
  function T(k, v) { return NS.t('cl.' + k, v); }
  var KEY = 'ns-cleaner', SHOW = 200, PSHOW = 500;
  var WHY_EN = { 'gst.len': 'GSTIN is not 15 letters and digits', 'gst.chk': 'GSTIN check character does not match', 'gst.state': 'GSTIN state code is not known',
    pan: 'PAN is not 5 letters, 4 digits, 1 letter', mobile: 'Mobile number is not 10 digits', email: 'Email address does not look right', pin: 'PIN is not 6 digits',
    ifsc: 'IFSC is not 4 letters, 0 and 6 letters or digits', hsn: 'HSN is not 2, 4, 6 or 8 digits', date: 'Not a date that can be read', amount: 'Not an amount that can be read', number: 'Not a number' };
  var OPN = { trim: 'Trim and collapse spaces', clean: 'Remove non-printing characters', 'case': 'Change case', date: 'Fix dates', amount: 'Fix amounts', gstin: 'Fix GSTINs',
    pan: 'Fix PANs', mobile: 'Fix mobile numbers', email: 'Fix email addresses', pin: 'Fix PIN codes', ifsc: 'Fix IFSC codes', hsn: 'Fix HSN codes', split: 'Split a column',
    join: 'Join columns', replace: 'Find and replace', empty: 'Remove empty rows and columns', dedupe: 'Remove duplicate rows' };

  /* state for the whole page (kept when the screen language changes) */
  var S = { raw: null, name: '', hr: 0, base: null, hist: [], over: {}, tab: 'table', op: 'trim', cols: ['*'], o: {}, pfilter: '' };
  function cur() { return S.hist.length ? S.hist[S.hist.length - 1].grid : S.base; }
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function store(x) { try { localStorage.setItem(KEY, JSON.stringify(x)); } catch (e) {} }
  function savedSteps() { if (!S.base) return null; var m = load().bySig || {}; var st = m[C.sig(S.base.head)]; return st && st.length ? st : null; }
  function remember() {
    if (!S.base) return;
    var m = load(); m.bySig = m.bySig || {};
    var k = C.sig(S.base.head), st = S.hist.map(function (h) { return h.step; });
    if (st.length) m.bySig[k] = st; else delete m.bySig[k];
    var keys = Object.keys(m.bySig); if (keys.length > 30) delete m.bySig[keys[0]];
    store(m);
  }
  function types(g) { return C.types(g).map(function (t, c) { return S.over[g.head[c]] || t; }); }
  function fmtN(n) { return Number(n).toLocaleString('en-IN'); }

  function shell() {
    return '<div class="cl-wrap"><div class="cl-grid"><div class="cl-ctl">' +
      '<div class="card"><h3>' + esc(T('file')) + '</h3><div class="f"><label for="cl-file">' + esc(T('pickfile')) + '</label><input id="cl-file" type="file" accept=".xlsx,.csv,.txt,text/csv"></div>' +
      '<div class="f"><label for="cl-paste">' + esc(T('paste')) + '</label><textarea id="cl-paste" rows="3" placeholder="' + esc(T('pasteph')) + '"></textarea></div>' +
      '<div class="cl-acts"><button type="button" class="btn" data-cl="paste">' + esc(T('usepaste')) + '</button><button type="button" class="btn" data-cl="sample">' + esc(T('sample')) + '</button></div>' +
      '<p class="soft">' + esc(T('private')) + '</p></div>' +
      '<div class="card" data-cl-need hidden><h3>' + esc(T('headrow')) + '</h3><div class="f"><label for="cl-hr">' + esc(T('headpick')) + '</label><select id="cl-hr"></select></div><p class="soft" data-cl-size></p></div>' +
      '<div class="card" data-cl-need hidden><h3>' + esc(T('cols')) + '</h3><p class="soft">' + esc(T('colshelp')) + '</p><div class="cl-cols" data-cl-cols></div></div>' +
      '<div class="card" data-cl-need hidden><h3>' + esc(T('clean')) + '</h3>' +
      '<div class="cl-acts"><button type="button" class="btn primary" data-cl="usual">' + esc(T('usual')) + '</button><button type="button" class="btn" data-cl="replay" hidden>' + esc(T('replay')) + '</button></div>' +
      '<p class="soft">' + esc(T('usualhelp')) + '</p>' +
      '<div class="f"><label for="cl-op">' + esc(T('op')) + '</label><select id="cl-op">' + C.OPS.map(function (k) { return '<option value="' + k + '">' + esc(T('op.' + k)) + '</option>'; }).join('') + '</select></div>' +
      '<div data-cl-pick></div><div class="fg" data-cl-opts></div>' +
      '<p class="cl-count" data-cl-count role="status" aria-live="polite"></p>' +
      '<div class="cl-acts"><button type="button" class="btn primary" data-cl="apply">' + esc(T('apply')) + '</button><button type="button" class="btn" data-cl="undo">' + esc(T('undo')) + '</button></div></div>' +
      '<div class="card" data-cl-need hidden><h3>' + esc(T('done')) + '</h3><ol class="cl-steps" data-cl-steps></ol></div>' +
      '<div class="card" data-cl-need hidden><h3>' + esc(T('save')) + '</h3><div class="cl-acts">' +
      '<button type="button" class="btn primary" data-cl="xlsx">' + esc(T('xlsx')) + '</button><button type="button" class="btn" data-cl="csv">' + esc(T('csv')) + '</button>' +
      '<button type="button" class="btn" data-cl="bad">' + esc(T('badrows')) + '</button><button type="button" class="btn" data-cl="reset">' + esc(T('reset')) + '</button></div>' +
      '<p class="soft">' + esc(T('savehelp')) + '</p></div>' +
      '</div><div class="cl-out"><div class="card"><p class="soft" data-cl-msg role="status" aria-live="polite"></p>' +
      '<div class="cl-tabs" role="tablist"><button type="button" class="btn sm" role="tab" data-cl-tab="table">' + esc(T('t.table')) + '</button>' +
      '<button type="button" class="btn sm" role="tab" data-cl-tab="diff">' + esc(T('t.diff')) + '</button>' +
      '<button type="button" class="btn sm" role="tab" data-cl-tab="prob">' + esc(T('t.prob')) + ' <span data-cl-pn></span></button></div>' +
      '<div class="cl-view" data-cl-view><p class="soft">' + esc(T('empty')) + '</p></div></div></div></div></div>';
  }

  function wire(pane) {
    /* the listeners sit on the section itself, so they are added once; a language change only redraws (no pile of listeners) */
    if (pane._clDraw) { pane._clDraw(); return; }
    var timer = 0;
    function say(k, v, bad) { var m = $('[data-cl-msg]', pane); m.textContent = k ? T(k, v) : ''; m.className = bad ? 'cl-bad' : 'soft'; }
    function need() { [].forEach.call(pane.querySelectorAll('[data-cl-need]'), function (e) { e.hidden = !S.base; }); }

    /* ---- opening ---- */
    function guessHead(raw) {
      var w = 0, lim = Math.min(raw.length, 15);
      for (var i = 0; i < lim; i++) w = Math.max(w, raw[i].filter(function (x) { return String(x).trim(); }).length);
      for (var j = 0; j < lim; j++) if (raw[j].filter(function (x) { return String(x).trim(); }).length >= Math.max(1, w * 0.6)) return j;
      return 0;
    }
    function open(raw, name) {
      /* only the empty rows at the end are dropped, so row numbers stay those of the sheet */
      raw = (raw || []).slice();
      while (raw.length && !raw[raw.length - 1].some(function (x) { return String(x).trim(); })) raw.pop();
      if (!raw.length) { say('nothing', null, true); return; }
      S.raw = raw; S.name = name || 'cleaned'; S.hr = guessHead(raw); S.hist = []; S.over = {}; S.tab = 'table';
      S.base = C.toGrid(raw, S.hr);
      say('opened', { n: fmtN(S.base.rows.length), c: S.base.head.length });
      draw();
    }
    function headOpts() {
      var lim = Math.min(S.raw.length, 15), h = '';
      for (var i = 0; i < lim; i++) h += '<option value="' + i + '"' + (i === S.hr ? ' selected' : '') + '>' + esc(T('rowx', { n: i + 1 })) + ': ' + esc(S.raw[i].filter(Boolean).slice(0, 4).join(', ').slice(0, 60)) + '</option>';
      $('#cl-hr', pane).innerHTML = h;
    }

    /* ---- drawing ---- */
    function colPick() {
      var g = cur(), box = $('[data-cl-pick]', pane);
      if (S.op === 'empty') { box.innerHTML = ''; return; }
      if (S.op === 'split') {
        var sel = S.cols[0] && g.head.indexOf(S.cols[0]) >= 0 ? S.cols[0] : g.head[0];
        S.cols = [sel];
        box.innerHTML = '<div class="f"><label for="cl-col1">' + esc(T('col1')) + '</label><select id="cl-col1">' + g.head.map(function (h) { return '<option' + (h === sel ? ' selected' : '') + '>' + esc(h) + '</option>'; }).join('') + '</select></div>';
        return;
      }
      if (S.op === 'join' || S.op === 'dedupe') S.cols = S.cols.filter(function (c) { return c !== '*'; });
      var all = S.cols[0] === '*';
      box.innerHTML = '<fieldset class="cl-pick"><legend>' + esc(T(S.op === 'dedupe' ? 'dupcols' : S.op === 'join' ? 'joincols' : 'colsfor')) + '</legend>' +
        (S.op === 'join' || S.op === 'dedupe' ? '' : '<label><input type="checkbox" data-cl-all' + (all ? ' checked' : '') + '> <b>' + esc(T('allcols')) + '</b></label>') +
        g.head.map(function (h) { return '<label><input type="checkbox" data-cl-c="' + esc(h) + '"' + (all || S.cols.indexOf(h) >= 0 ? ' checked' : '') + (all ? ' disabled' : '') + '> ' + esc(h) + '</label>'; }).join('') + '</fieldset>';
    }
    function sel(id, k, opts) { var v = S.o[k] == null ? opts[0] : S.o[k]; return '<div class="f"><label for="' + id + '">' + esc(T('o.' + k)) + '</label><select id="' + id + '" data-cl-o="' + k + '">' + opts.map(function (x) { return '<option value="' + x + '"' + (String(v) === x ? ' selected' : '') + '>' + esc(k === 'fmt' ? C.fmtDate('2026-12-17', x) : T('o.' + k + '.' + x)) + '</option>'; }).join('') + '</select></div>'; }
    function txt(id, k) { return '<div class="f"><label for="' + id + '">' + esc(T('o.' + k)) + '</label><input id="' + id + '" data-cl-o="' + k + '" autocomplete="off" value="' + esc(S.o[k] == null ? '' : S.o[k]) + '"></div>'; }
    function chk(k) { return '<div class="f wide"><label class="cl-chk"><input type="checkbox" data-cl-o="' + k + '"' + (S.o[k] ? ' checked' : '') + '> ' + esc(T('o.' + k)) + '</label></div>'; }
    function optsHtml() {
      var op = S.op;
      if (op === 'case') return sel('cl-o1', 'to', ['proper', 'upper', 'lower']);
      if (op === 'date') return sel('cl-o1', 'order', ['auto', 'dmy', 'mdy']) + sel('cl-o2', 'fmt', ['dd/mm/yyyy', 'dd-mm-yyyy', 'dd.mm.yyyy', 'dd-mmm-yyyy', 'yyyy-mm-dd']);
      if (op === 'amount') return sel('cl-o1', 'cr', ['minus', 'plus']);
      if (op === 'gstin') return chk('fill');
      if (op === 'replace') return txt('cl-o1', 'find') + txt('cl-o2', 'with') + chk('matchCase') + chk('whole');
      if (op === 'split') return sel('cl-o1', 'how', ['first', 'last', 'char']) + (S.o.how === 'char' ? txt('cl-o2', 'ch') : '') + txt('cl-o3', 'name1') + txt('cl-o4', 'name2') + chk('drop');
      if (op === 'join') return txt('cl-o1', 'sep') + txt('cl-o2', 'name');
      return '';
    }
    function step() { var o = {}; Object.keys(S.o).forEach(function (k) { if (S.o[k] !== '' && S.o[k] != null && S.o[k] !== false) o[k] = S.o[k]; }); if (S.op === 'join' && S.o.sep == null) o.sep = ' '; return { op: S.op, cols: S.op === 'empty' ? ['*'] : S.cols.slice(), o: o }; }
    function errText(r) { return r.err === 'amb' ? T(r.how === 'mixed' ? 'e.mixed' : 'e.amb', { col: r.col }) : T('e.' + r.err); }
    function count() {
      clearTimeout(timer);
      timer = setTimeout(function () {
        var el = $('[data-cl-count]', pane); if (!S.base || !el) return;
        if (S.op !== 'empty' && !S.cols.length) { el.textContent = T('e.nocol'); return; }
        var r = C.apply(cur(), step());
        el.className = 'cl-count' + (r.err ? ' cl-bad' : '');
        el.textContent = r.err ? errText(r) : T(S.op === 'dedupe' ? 'willdup' : 'will', { n: fmtN(r.count) });
      }, 200);
    }
    function cleanCard() { $('#cl-op', pane).value = S.op; colPick(); $('[data-cl-opts]', pane).innerHTML = optsHtml(); count(); }
    function colsCard() {
      var g = cur(), ty = types(g), pr = C.problems(g, ty), bad = {};
      pr.forEach(function (p) { bad[p.c] = (bad[p.c] || 0) + 1; });
      $('[data-cl-cols]', pane).innerHTML = g.head.map(function (h, c) {
        return '<div class="cl-col"><span class="cl-cn" title="' + esc(h) + '">' + esc(h) + '</span><label class="sr" for="cl-ty' + c + '">' + esc(T('typeof', { col: h })) + '</label>' +
          '<select id="cl-ty' + c + '" data-cl-ty="' + esc(h) + '">' + C.TYPES.map(function (t) { return '<option value="' + t + '"' + (t === ty[c] ? ' selected' : '') + '>' + esc(T('ty.' + t)) + '</option>'; }).join('') + '</select>' +
          (bad[c] ? '<span class="cl-badge">' + esc(T('nbad', { n: fmtN(bad[c]) })) + '</span>' : '') + '</div>';
      }).join('');
      return pr;
    }
    function stepsCard() {
      $('[data-cl-steps]', pane).innerHTML = S.hist.length ? S.hist.map(function (h) {
        return '<li>' + esc(T('op.' + h.step.op)) + (h.step.op === 'empty' ? '' : ' <small>(' + esc(h.step.cols[0] === '*' ? T('allcols') : h.step.cols.join(', ')) + ')</small>') + ' <span class="soft">' + esc(T(h.step.op === 'dedupe' ? 'didup' : 'did', { n: fmtN(h.count) })) + '</span></li>';
      }).join('') : '<li class="soft">' + esc(T('nosteps')) + '</li>';
      $('[data-cl="replay"]', pane).hidden = !(savedSteps() && !S.hist.length);
    }
    function tableHtml(g, pr) {
      var badAt = {}; pr.forEach(function (p) { badAt[p.r + ':' + p.c] = p.why; });
      var n = Math.min(g.rows.length, SHOW);
      return '<div class="cl-scroll"><table class="cl-tbl"><thead><tr><th>' + esc(T('row')) + '</th>' + g.head.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        g.rows.slice(0, n).map(function (r, ri) { return '<tr><td class="cl-rn">' + g.src[ri] + '</td>' + r.map(function (v, c) { var w = badAt[ri + ':' + c]; return '<td' + (w ? ' class="cl-x" title="' + esc(T('why.' + w)) + '"' : '') + '>' + esc(v) + '</td>'; }).join('') + '</tr>'; }).join('') +
        '</tbody></table></div>' + (g.rows.length > n ? '<p class="soft">' + esc(T('first', { n: SHOW, all: fmtN(g.rows.length) })) + '</p>' : '');
    }
    function diffHtml() {
      var h = S.hist[S.hist.length - 1];
      if (!h) return '<p class="soft">' + esc(T('nodiff')) + '</p>';
      var before = S.hist.length > 1 ? S.hist[S.hist.length - 2].grid : S.base, ch = h.changes.slice(0, SHOW);
      if (!ch.length) return '<p class="soft">' + esc(T('nochange')) + '</p>';
      return '<p><b>' + esc(T('op.' + h.step.op)) + '</b>: ' + esc(T(h.step.op === 'dedupe' ? 'didup' : 'did', { n: fmtN(h.count) })) + '</p><div class="cl-scroll"><table class="cl-tbl"><thead><tr><th>' + esc(T('row')) + '</th><th>' + esc(T('col')) + '</th><th>' + esc(T('before')) + '</th><th>' + esc(T('after')) + '</th></tr></thead><tbody>' +
        ch.map(function (x) { return '<tr><td class="cl-rn">' + (x[0] >= 0 ? before.src[x[0]] : '') + '</td><td>' + esc(x[1] >= 0 ? (h.grid.head[x[1]] || before.head[x[1]] || '') : '') + '</td><td class="cl-old">' + esc(x[2]) + '</td><td class="cl-new">' + esc(x[3]) + '</td></tr>'; }).join('') +
        '</tbody></table></div>' + (h.changes.length > SHOW ? '<p class="soft">' + esc(T('first', { n: SHOW, all: fmtN(h.changes.length) })) + '</p>' : '');
    }
    function probHtml(pr) {
      if (!pr.length) return '<p class="soft">' + esc(T('noprob')) + '</p>';
      var cols = []; pr.forEach(function (p) { if (cols.indexOf(p.col) < 0) cols.push(p.col); });
      if (S.pfilter && cols.indexOf(S.pfilter) < 0) S.pfilter = '';
      var list = pr.filter(function (p) { return !S.pfilter || p.col === S.pfilter; });
      return '<div class="f cl-pf"><label for="cl-pf">' + esc(T('pfilter')) + '</label><select id="cl-pf"><option value="">' + esc(T('allcols')) + ' (' + fmtN(pr.length) + ')</option>' +
        cols.map(function (c) { var k = pr.filter(function (p) { return p.col === c; }).length; return '<option value="' + esc(c) + '"' + (c === S.pfilter ? ' selected' : '') + '>' + esc(c) + ' (' + fmtN(k) + ')</option>'; }).join('') + '</select></div>' +
        '<div class="cl-scroll"><table class="cl-tbl"><thead><tr><th>' + esc(T('row')) + '</th><th>' + esc(T('col')) + '</th><th>' + esc(T('value')) + '</th><th>' + esc(T('why')) + '</th></tr></thead><tbody>' +
        list.slice(0, PSHOW).map(function (p) { return '<tr><td class="cl-rn">' + p.row + '</td><td>' + esc(p.col) + '</td><td class="cl-old">' + esc(p.v) + '</td><td>' + esc(T('why.' + p.why)) + '</td></tr>'; }).join('') +
        '</tbody></table></div>' + (list.length > PSHOW ? '<p class="soft">' + esc(T('first', { n: PSHOW, all: fmtN(list.length) })) + '</p>' : '');
    }
    function view() {
      var g = cur(); if (!g) return;
      var pr = colsCard();
      $('[data-cl-pn]', pane).textContent = pr.length ? '(' + fmtN(pr.length) + ')' : '';
      [].forEach.call(pane.querySelectorAll('[data-cl-tab]'), function (b) { var on = b.getAttribute('data-cl-tab') === S.tab; b.classList.toggle('primary', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
      $('[data-cl-view]', pane).innerHTML = S.tab === 'diff' ? diffHtml() : S.tab === 'prob' ? probHtml(pr) : tableHtml(g, pr);
      $('[data-cl-size]', pane).textContent = T('size', { n: fmtN(g.rows.length), c: g.head.length });
    }
    function draw() { need(); if (!S.base) return; headOpts(); cleanCard(); stepsCard(); view(); }

    /* ---- doing ---- */
    function doStep(st, quiet) {
      var r = C.apply(cur(), st);
      if (r.err) { if (!quiet) { var m = $('[data-cl-msg]', pane); m.textContent = errText(r); m.className = 'cl-bad'; } return r; }
      S.hist.push({ step: st, grid: r.grid, changes: r.changes, count: r.count });
      return r;
    }
    function after(k, v) { remember(); S.tab = 'diff'; cleanCard(); stepsCard(); view(); if (k) say(k, v); }
    function runMany(list) {
      var done = 0, skip = 0;
      list.forEach(function (st) { var r = doStep(st, true); if (r.err) skip++; else done++; });
      after(skip ? 'ranskip' : 'ran', { n: done, s: skip });
    }

    /* ---- saving ---- */
    function cellOut(g, c, v) { return g.num.indexOf(g.head[c]) >= 0 && /^-?\d+(\.\d+)?$/.test(v) ? +v : v; }
    function report(g, pr) {
      var rows = [['Step', 'Columns', 'Cells changed']];
      S.hist.forEach(function (h, i) { rows.push([(i + 1) + '. ' + OPN[h.step.op], h.step.op === 'empty' ? '' : h.step.cols[0] === '*' ? 'All columns' : h.step.cols.join(', '), String(h.count)]); });
      if (!S.hist.length) rows.push(['No steps', '', '']);
      rows.push(['', '', ''], ['File', S.name, ''], ['Rows', String(g.rows.length), ''], ['Cells with a problem', String(pr.length), ''], ['', '', ''], ['Row', 'Column', 'Value', 'Problem']);
      pr.forEach(function (p) { rows.push([String(p.row), p.col, p.v, WHY_EN[p.why] || p.why]); });
      return rows;
    }
    function fname(ext, more) { return String(S.name || 'cleaned').replace(/\.[a-z0-9]+$/i, '').replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 60) + (more || ' cleaned') + '.' + ext; }
    function saveBlob(blob, name) { if (NS.saveFile) { try { return NS.saveFile(blob, name); } catch (e) {} } var a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); }
    function xlsx() {
      var g = cur(), pr = C.problems(g, types(g));
      var data = [g.head].concat(g.rows.map(function (r) { return r.map(function (v, c) { return cellOut(g, c, v); }); }));
      saveBlob(NS.xlsx.write([['Cleaned', data], ['Cleaning report', report(g, pr), [24, 40, 30, 40]]]), fname('xlsx'));
      say('saved');
    }
    function csvCell(v) { v = String(v == null ? '' : v); return /[",\n\r]/.test(v) || /^[=+\-@]/.test(v) && !/^-?\d/.test(v) ? '"' + (/^[=+\-@]/.test(v) && !/^-?\d/.test(v) ? "'" : '') + v.replace(/"/g, '""') + '"' : v; }
    function csv() {
      var g = cur(), text = [g.head].concat(g.rows).map(function (r) { return r.map(csvCell).join(','); }).join('\r\n');
      saveBlob(new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }), fname('csv'));
      say('saved');
    }
    function badRows() {
      var g = cur(), pr = C.problems(g, types(g)), by = {};
      if (!pr.length) { say('noprob'); return; }
      pr.forEach(function (p) { (by[p.r] = by[p.r] || []).push(p.col + ': ' + (WHY_EN[p.why] || p.why)); });
      var data = [['Sheet row'].concat(g.head, ['Problems'])];
      Object.keys(by).map(Number).sort(function (a, b) { return a - b; }).forEach(function (ri) { data.push([String(g.src[ri])].concat(g.rows[ri].map(function (v, c) { return cellOut(g, c, v); }), [by[ri].join('; ')])); });
      saveBlob(NS.xlsx.write([['Rows with problems', data]]), fname('xlsx', ' problems'));
      say('savedbad', { n: fmtN(data.length - 1) });
    }

    /* ---- events ---- */
    pane.addEventListener('change', function (e) {
      var t = e.target;
      if (t.id === 'cl-file') {
        var f = t.files && t.files[0]; if (!f) return;
        if (/\.xls$/i.test(f.name)) { say('xls', null, true); t.value = ''; return; }
        say('reading');
        NS.xlsx.read(f, { keepEmpty: true }).then(function (rows) { open(rows, f.name); }).catch(function (err) { say(String(err && err.message) === 'xls' ? 'xls' : 'readfail', null, true); });
        t.value = ''; return;
      }
      if (t.id === 'cl-hr') { S.hr = +t.value; S.base = C.toGrid(S.raw, S.hr); S.hist = []; S.over = {}; draw(); return; }
      if (t.id === 'cl-op') { S.op = t.value; S.o = {}; S.cols = S.op === 'split' ? [] : S.op === 'join' || S.op === 'dedupe' ? [] : ['*']; cleanCard(); return; }
      if (t.id === 'cl-col1') { S.cols = [t.value]; count(); return; }
      if (t.id === 'cl-pf') { S.pfilter = t.value; view(); return; }
      if (t.hasAttribute('data-cl-ty')) { S.over[t.getAttribute('data-cl-ty')] = t.value; view(); return; }
      if (t.hasAttribute('data-cl-all')) { S.cols = t.checked ? ['*'] : []; colPick(); count(); return; }
      if (t.hasAttribute('data-cl-c')) {
        S.cols = [].filter.call(pane.querySelectorAll('[data-cl-c]'), function (x) { return x.checked; }).map(function (x) { return x.getAttribute('data-cl-c'); });
        count(); return;
      }
      if (t.hasAttribute('data-cl-o')) { var k = t.getAttribute('data-cl-o'); S.o[k] = t.type === 'checkbox' ? t.checked : t.value; if (k === 'how') { $('[data-cl-opts]', pane).innerHTML = optsHtml(); } count(); }
    });
    pane.addEventListener('input', function (e) { var t = e.target; if (t.hasAttribute('data-cl-o') && t.type !== 'checkbox') { S.o[t.getAttribute('data-cl-o')] = t.value; count(); } });
    pane.addEventListener('click', function (e) {
      var tb = e.target.closest('[data-cl-tab]'); if (tb) { S.tab = tb.getAttribute('data-cl-tab'); view(); return; }
      var b = e.target.closest('[data-cl]'); if (!b) return;
      var a = b.getAttribute('data-cl');
      if (a === 'paste') { var txt = $('#cl-paste', pane).value; if (!txt.trim()) { say('nopaste', null, true); return; } open(C.parseTsv(txt), 'pasted'); return; }
      if (a === 'sample') { open(C.parseTsv(SAMPLE), 'sample party list'); return; }
      if (!S.base) return;
      if (a === 'apply') { if (S.op !== 'empty' && !S.cols.length) { say('e.nocol', null, true); return; } var r = doStep(step()); if (!r.err) after(S.op === 'dedupe' ? 'didup' : 'did', { n: fmtN(r.count) }); return; }
      if (a === 'undo') { if (!S.hist.length) { say('noundo'); return; } S.hist.pop(); remember(); cleanCard(); stepsCard(); view(); say('undone'); return; }
      if (a === 'usual') { var g = cur(); runMany(C.usual(g, types(g))); return; }
      if (a === 'replay') { var st = savedSteps(); if (st) runMany(st); return; }
      if (a === 'xlsx') return xlsx();
      if (a === 'csv') return csv();
      if (a === 'bad') return badRows();
      if (a === 'reset') { S.hist = []; remember(); draw(); say('resetdone'); }
    });
    pane._clDraw = function () { if (S.base) draw(); else need(); };
    pane._clDraw();
  }

  /* a made-up list to try the tool with (no real people or businesses) */
  var SAMPLE = 'Party list (sample)\n' +
    'Party Name\tGSTIN\tMobile\tPIN\tOpening Balance\tLast Bill Date\n' +
    '  RAM   KUMAR & SONS \t27aapfu0939f1zv\t+91 98140 12345\t141 001\t"1,25,000.00 Dr"\t15/04/2026\n' +
    'ram kumar & sons\t27AAPFU0939F1ZV\t09814012345\t141001\t(2,500)\t03/04/2026\n' +
    '\t\t\t\t\t\n' +
    'Gupta Traders\t03ABCDE1234F1Z9\t98765 4321\t14400\tRs. 8,400/-\t2026-05-07\n' +
    'shree balaji hardware\t\t91 99887 76655\t160022\t12000 Cr\t46373\n';

  var root = document.getElementById('cln');
  if (!root) return;
  var go = function () { root.innerHTML = shell(); wire(root); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  document.addEventListener('ns-lang', go);
  window.NSCleanUI = { shell: shell, wire: wire };
})();
