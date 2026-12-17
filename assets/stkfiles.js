/* stock.niveshsahayak.in, "From your file" (byof2-stock, 28 Nov 2026): drop a stock export from Tally (Stock Item Vouchers or Stock
   Summary as Excel, or Tally XML), Busy (XML or its Excel reports) or any Excel / CSV list, and get closing stock at FIFO and at weighted
   average cost side by side, the lower of cost and net realisable value (AS 2) when there is a selling price, items with no movement,
   fast and slow items and batches expiring in 30 / 60 / 90 days, as Excel or PDF. No NSBiz business is needed and nothing is saved: the
   file is read in this browser only (NSTpl / NSTallyIn / NSBusy -> NSStkFile -> NSStock). stock.js shows it at #files, and on the home
   page when no business is saved yet.
   Designed & Developed by: Nivesh Sahayak (https://www.niveshsahayak.in/) */
(function () {
  'use strict';
  var $ = NS.$, $$ = NS.$$, esc = NS.esc, X = window.NSStkFile;
  function t(k, v) { return NS.t(k, v); }
  function money(v) { return NS.money(v, false); }
  function q3(v) { return (Math.round(v * 1000) / 1000).toLocaleString('en-IN', { maximumFractionDigits: 3 }); }
  var XL = '/assets/vendor/xlsx-0.20.3.full.min.js', LKEY = 'ns-stockfile-layouts', PAGE = 100;
  var F = fresh(), RES = null, busy = '', pane = null;
  function today() { return new Date().toISOString().slice(0, 10); }
  function fresh() { return { file: null, kind: '', rows: null, set: '', map: {}, header: 0, item: '', P: null, to: '', days: 90, nrv: 'auto', sell: 0, openDate: '', tab: 'val', pg: {}, f: '' }; }

  /* ---------- reading ---------- */
  function sheets(file) {
    return NS.loadJs(XL, '').then(function () { return file.arrayBuffer(); }).then(function (buf) {
      var wb = window.XLSX.read(buf, { type: 'array', cellDates: false, raw: false });
      return wb.SheetNames.map(function (n) { return { name: n, rows: window.XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false, defval: '' }) }; });
    });
  }
  function csvRows(text) {
    var out = [], row = [], c = '', q = false, sep = /\t/.test(text.split(/\r?\n/)[0] || '') && !/,/.test(text.split(/\r?\n/)[0] || '') ? '\t' : ',';
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; continue; }
      if (ch === '"') q = true; else if (ch === sep) { row.push(c); c = ''; } else if (ch === '\n') { row.push(c.replace(/\r$/, '')); out.push(row); row = []; c = ''; } else c += ch;
    }
    if (c || row.length) { row.push(c); out.push(row); }
    return out;
  }
  function clean(rows) { return (rows || []).filter(function (r) { return r && r.some(function (c) { return String(c == null ? '' : c).trim(); }); }); }
  function layouts() { try { return JSON.parse(localStorage.getItem(LKEY) || '{}'); } catch (e) { return {}; } }
  function remember() {
    if (F.kind !== 'sheet' || !F.rows || !F.rows[F.header]) return;
    var s = NSTpl.sig(F.rows[F.header]); if (!s) return;
    try { var L = layouts(); L[F.set] = L[F.set] || {}; L[F.set][s] = { map: F.map }; localStorage.setItem(LKEY, JSON.stringify(L)); } catch (e) {}
  }
  function read(files) {
    files = Array.prototype.slice.call(files || []); if (!files.length) return;
    var xmlish = files.filter(function (f) { return /\.(xml|dat)$/i.test(f.name); });
    setBusy(t('sx.reading', { f: files.map(function (f) { return f.name; }).join(', ') }));
    if (!xmlish.length) {
      var f = files[0];
      var get = /\.xlsx?$|\.xlsm$|\.ods$/i.test(f.name) ? sheets(f) : f.text().then(function (txt) { return [{ name: f.name, rows: csvRows(txt) }]; });
      return get.then(function (S) {
        var saved = layouts(), best = null;
        S.forEach(function (sh) {
          var rows = X.joinHeads(clean(sh.rows)), L = X.layout(rows, saved);
          var score = L ? Object.keys(L.L.map).length + (L.L.remembered ? 100 : 0) : -1;
          if (!best || score > best.score) best = { rows: rows, L: L, name: sh.name, score: score };
        });
        F = Object.assign(fresh(), { file: f.name + (S.length > 1 ? ' · ' + best.name : ''), kind: 'sheet', rows: best.rows, set: best.L ? best.L.set : 'stock', map: best.L ? best.L.L.map : {}, header: best.L ? best.L.L.row : 0 });
        F.item = 'item' in F.map ? '' : X.titleItem(F.rows, F.header);
        build();
      }).catch(function (e) { console.warn(e); setBusy(''); NS.toast(t('sx.readfail', { f: f.name }), 'bad'); });
    }
    return Promise.all(xmlish.map(function (x) { return x.slice(0, 4000).arrayBuffer(); })).then(function (heads) {
      var kinds = heads.map(function (b) { var s = NSTallyIn.decode(b); return /<BusyData/i.test(s) ? 'busy' : /<ENVELOPE|<TALLYMESSAGE|<VOUCHER/i.test(s) ? 'tally' : ''; });
      var name = xmlish.map(function (x) { return x.name; }).join(', ');
      if (kinds.indexOf('busy') >= 0) return Promise.all(xmlish.filter(function (x, i) { return kinds[i] === 'busy'; }).map(function (x) { return x.arrayBuffer(); })).then(function (bufs) {
        var B = NSBusy.combine(bufs.map(function (b) { return NSBusy.read(new Uint8Array(b)); }));
        plan(name, 'busy', NSBusy.plan(B, { co: 'busy', seller: { name: X.BIZ } }));
      });
      if (kinds.indexOf('tally') >= 0) return tally(xmlish.filter(function (x, i) { return kinds[i] === 'tally'; }), name);
      setBusy(''); NS.toast(t('sx.xmlunknown'), 'bad');
    }).catch(function (e) { console.warn(e); setBusy(''); NS.toast(t('sx.readfail', { f: xmlish[0].name }), 'bad'); });
  }
  /* Tally's day book can be hundreds of MB: read in parts, with a breath between parts */
  function tally(files, name) {
    var c = NSTallyIn.collector(), CH = 4 << 20;
    function one(fi) {
      if (fi >= files.length) return Promise.resolve();
      var f = files[fi], at = 0;
      function part() {
        if (at >= f.size) { c.end(); return one(fi + 1); }
        return f.slice(at, at + CH).arrayBuffer().then(function (b) {
          c.feed(new Uint8Array(b)); at += CH; setBusy(t('sx.readpart', { f: f.name, p: Math.min(100, Math.round(at / f.size * 100)) }));
          return new Promise(function (r) { setTimeout(r, 0); }).then(part);
        });
      }
      return part();
    }
    return one(0).then(function () { plan(name, 'tally', NSTallyIn.plan(c.M, { bizName: X.BIZ })); });
  }
  function plan(name, kind, P) {
    F = Object.assign(fresh(), { file: name, kind: kind, P: X.fromPlan(P) });
    if (!F.P.docs.some(function (d) { return (d.items || d.lines || []).length; })) { setBusy(''); NS.toast(t('sx.noitems'), 'bad'); F = fresh(); draw(); return; }
    work();
  }
  /* sheet rows -> records with the chosen columns */
  function build() {
    var L = { row: F.header, map: F.map }, objs = NSTpl.objects(F.rows, L);
    F.P = X.rows(objs, { summary: F.set === 'stocksum', item: 'item' in F.map ? '' : F.item, asOn: F.to || today(), openDate: F.openDate });
    if (F.P.mode === 'move' && !F.openDate && F.P.from) {   /* undated opening rows (Tally's "Opening Balance" line): the first date of the file */
      var nod = F.P.skipped.filter(function (s) { return s.why === 'nodate' && /open/i.test(s.text); });
      if (nod.length) { F.openDate = F.P.from; F.P = X.rows(objs, { summary: false, item: 'item' in F.map ? '' : F.item, openDate: F.openDate }); }
    }
    work();
  }
  function work() {
    var P = F.P; if (!P) return;
    setBusy(t('sx.working'));
    setTimeout(function () {
      try {
        var to = F.to || P.to || today(), y1 = new Date(Date.parse(to + 'T00:00:00Z') - 364 * 864e5).toISOString().slice(0, 10);
        RES = X.report(P.docs, P.items, { to: to, from: P.from && P.from > y1 && P.from <= to ? P.from : y1, days: F.days, nrv: F.nrv === 'auto' ? '' : F.nrv, sellPct: F.sell, today: F.to || today() });
        if (!F.to) F.to = RES.to;
      } catch (e) { console.warn(e); RES = null; NS.toast(t('sx.readfail', { f: F.file }), 'bad'); }
      setBusy(''); draw();
    }, 20);
  }

  /* ---------- screen ---------- */
  function setBusy(s) { busy = s; var b = pane && $('[data-sx-busy]', pane); if (b) { b.textContent = s; b.hidden = !s; } }
  function html() {
    return '<div class="pane-hd"><h2>' + esc(t('sx.title')) + '</h2><div class="quick"><button type="button" class="btn" data-sx-sample="med">' + esc(t('sx.samplemed')) + '</button>' +
      '<button type="button" class="btn" data-sx-sample="hw">' + esc(t('sx.samplehw')) + '</button><button type="button" class="btn" data-sx-dl>' + esc(t('sx.dlsample')) + '</button>' +
      (F.P ? '<button type="button" class="btn danger" data-sx-reset>' + esc(t('sx.reset')) + '</button>' : '') + '</div></div>' +
      '<p class="sb-note">' + esc(t('sx.privacy')) + '</p>' +
      '<p class="rf-busy" role="status" data-sx-busy' + (busy ? '' : ' hidden') + '>' + esc(busy) + '</p>' +
      dropBox() + (F.P ? checkBox() : '<ol class="rf-steps"><li>' + esc(t('sx.s1')) + '</li><li>' + esc(t('sx.s2')) + '</li><li>' + esc(t('sx.s3')) + '</li></ol>') + (RES ? result() : '');
  }
  function dropBox() {
    var body = F.P ? '<p class="rf-ok"><b>' + esc(F.file) + '</b><br>' + esc(F.P.mode === 'sum' ? t('sx.readsum', { n: F.P.n }) : t('sx.readmove', { n: F.P.n, a: NS.fmtDate(F.P.from), b: NS.fmtDate(F.P.to) })) + '</p>' : '';
    return '<section class="rf-drop sx-drop' + (body ? ' has' : '') + '" data-drop><h3>' + esc(t('sx.box')) + '</h3><p class="hint">' + esc(t('sx.boxh')) + '</p>' +
      '<p><label class="btn' + (body ? '' : ' primary') + '" for="sx-file">' + esc(t(body ? 'sx.other' : 'sx.choose')) + '</label> <span class="soft rf-or">' + esc(t('sx.ordrop')) + '</span>' +
      '<input type="file" id="sx-file" class="sr" multiple accept=".xlsx,.xls,.xlsm,.ods,.csv,.txt,.xml,.dat"></p>' + body + '</section>';
  }
  var COLS = { stock: ['item', 'date', 'vtype', 'party', 'inq', 'inval', 'outq', 'outval', 'qty', 'rate', 'unit', 'batch', 'exp', 'sale'], stocksum: ['item', 'close', 'rate', 'cval', 'unit', 'batch', 'exp', 'sale'] };
  function colName(k) { var S = NSTpl.SETS[F.set] || NSTpl.SETS.stock, c = S.cols.filter(function (x) { return x.k === k; })[0]; return c ? c.h : k; }
  function checkBox() {
    var P = F.P, sk = P.skipped, why = {};
    sk.forEach(function (s) { why[s.why] = (why[s.why] || 0) + 1; });
    var h = '<section class="sx-check"><h3>' + esc(t('sx.check')) + '</h3><div class="fg sx-opts">' +
      '<div class="f"><label for="sx-to">' + esc(t('sx.ason')) + '</label><input type="date" id="sx-to" value="' + esc(F.to || '') + '"></div>' +
      '<div class="f"><label for="sx-days">' + esc(t('sx.days')) + '</label><input type="number" min="1" max="3650" id="sx-days" value="' + F.days + '"></div>' +
      '<div class="f"><label for="sx-nrv">' + esc(t('sx.nrv')) + '</label><select id="sx-nrv">' + ['auto', 'file', 'last', 'off'].map(function (v) { return '<option value="' + v + '"' + (F.nrv === v ? ' selected' : '') + '>' + esc(t('sx.nrv_' + v)) + '</option>'; }).join('') + '</select></div>' +
      '<div class="f"><label for="sx-sell">' + esc(t('sx.sell')) + '</label><input type="number" min="0" max="90" step="0.5" id="sx-sell" value="' + F.sell + '"></div>' +
      (F.kind === 'sheet' && !('item' in F.map) ? '<div class="f"><label for="sx-item">' + esc(t('sx.itemall')) + '</label><input id="sx-item" value="' + esc(F.item) + '"></div>' : '') +
      (F.kind === 'sheet' && F.set === 'stock' ? '<div class="f"><label for="sx-open">' + esc(t('sx.opendate')) + '</label><input type="date" id="sx-open" value="' + esc(F.openDate) + '"></div>' : '') +
      '</div>';
    if (P.mode === 'sum') h += '<p class="sb-note">' + esc(t('sx.sumnote')) + '</p>';
    if (sk.length) h += '<details class="rf-skip"' + (P.n ? '' : ' open') + '><summary>' + esc(t('sx.skipped', { n: sk.length })) + ' (' + esc(Object.keys(why).map(function (w) { return t('sx.w_' + w) + ': ' + why[w]; }).join(', ')) + ')</summary><ul>' +
      sk.slice(0, 300).map(function (s) { return '<li>' + esc(t('sx.row', { r: s.row })) + ': ' + esc(t('sx.w_' + s.why)) + (s.text ? ' <span class="soft">' + esc(s.text) + '</span>' : '') + '</li>'; }).join('') + (sk.length > 300 ? '<li>…</li>' : '') + '</ul></details>';
    if (F.kind === 'sheet') {
      var n = Math.max.apply(null, [1].concat(F.rows.slice(0, 60).map(function (r) { return r.length; }))), hdr = F.rows[F.header] || [];
      var opt = function (k) { return '<option value="">—</option>' + Array.apply(null, Array(n)).map(function (_, i) { return '<option value="' + i + '"' + (F.map[k] === i ? ' selected' : '') + '>' + esc((i + 1) + (hdr[i] ? ': ' + String(hdr[i]).slice(0, 24) : '')) + '</option>'; }).join(''); };
      h += '<details class="rf-cols"' + (P.n ? '' : ' open') + '><summary>' + esc(t('sx.cols')) + '</summary><p class="hint">' + esc(t('sx.colsh')) + '</p><div class="fg br-map">' +
        '<div class="f"><label for="sx-set">' + esc(t('sx.kind')) + '</label><select id="sx-set"><option value="stock"' + (F.set === 'stock' ? ' selected' : '') + '>' + esc(t('sx.kind_move')) + '</option><option value="stocksum"' + (F.set === 'stocksum' ? ' selected' : '') + '>' + esc(t('sx.kind_sum')) + '</option></select></div>' +
        '<div class="f"><label for="sx-hdr">' + esc(t('sx.hdrrow')) + '</label><input type="number" min="1" id="sx-hdr" value="' + (F.header + 1) + '"></div>' +
        COLS[F.set].map(function (k) { return '<div class="f"><label for="sx-c-' + k + '">' + esc(colName(k)) + '</label><select id="sx-c-' + k + '" data-col="' + k + '">' + opt(k) + '</select></div>'; }).join('') + '</div></details>';
    }
    return h + '</section>';
  }
  function tabs() {
    var c = { val: RES.items.length, idle: RES.move.filter(function (a) { return a.cls === 'none'; }).length, fs: RES.move.filter(function (a) { return a.cls !== 'none'; }).length,
      exp: RES.exp.gone.length + RES.exp.d30.length + RES.exp.d60.length + RES.exp.d90.length };
    return '<div class="chips sx-tabs" role="tablist">' + ['val', 'idle', 'fs', 'exp'].map(function (k) { return '<button type="button" role="tab" class="chip" aria-selected="' + (F.tab === k) + '" data-sx-tab="' + k + '">' + esc(t('sx.tab_' + k)) + ' <span class="soft">' + c[k] + '</span></button>'; }).join('') + '</div>';
  }
  function match(name) { return !F.f || String(name).toLowerCase().indexOf(F.f.toLowerCase()) >= 0; }
  function more(k, total) { var shown = (F.pg[k] || 1) * PAGE; return total > shown ? '<p><button type="button" class="btn sm" data-more="' + k + '">' + esc(t('sx.more', { n: Math.min(PAGE, total - shown), left: total - shown })) + '</button></p>' : ''; }
  function cut(k, a) { return a.slice(0, (F.pg[k] || 1) * PAGE); }
  function result() {
    var T = RES.totals, exV = RES.exp.gone.reduce(function (a, b) { return a + b.value; }, 0);
    var h = '<section class="sx-res"><h3>' + esc(t('sx.res', { d: NS.fmtDate(RES.to) })) + '</h3><div class="tiles sx-tiles">' +
      tile(t('sx.t_fifo'), money(T.fifo)) + tile(t('sx.t_avg'), money(T.avg)) +
      (T.nrvN ? tile(t('sx.t_low'), money(T.lowFifo), T.down ? t('sx.t_down', { a: money(T.down) }) : '') : '') +
      tile(t('sx.t_items'), String(T.n), T.neg ? t('sx.t_neg', { n: T.neg }) : '') + (exV ? tile(t('sx.t_gone'), money(exV)) : '') + '</div>' +
      '<p class="hint">' + esc(t('sx.diff', { a: money(Math.abs(T.fifo - T.avg)), w: T.fifo >= T.avg ? t('sx.higher') : t('sx.lower') })) + '</p>' +
      '<div class="btns sx-dl"><button type="button" class="btn primary" data-sx-xl>' + esc(t('sx.excel')) + '</button><button type="button" class="btn" data-sx-pdf>' + esc(t('sx.pdf')) + '</button><button type="button" class="btn" data-sx-print>' + esc(t('sb.print')) + '</button></div>' +
      '<p class="hint">' + esc(t('sx.nosave')) + '</p>' + tabs() +
      '<div class="f sx-find"><label for="sx-f">' + esc(t('sx.find')) + '</label><input id="sx-f" type="search" value="' + esc(F.f) + '"></div><div data-sx-body>' + body() + '</div>';
    return h + '<div class="sb-print">' + sheet() + '</div></section>';
  }
  function tile(l, v, s) { return '<div class="tile"><span>' + esc(l) + '</span><b>' + esc(v) + '</b>' + (s ? '<small>' + esc(s) + '</small>' : '') + '</div>'; }
  function body() {
    if (F.tab === 'idle' || F.tab === 'fs') {
      var L = RES.move.filter(function (a) { return (F.tab === 'idle' ? a.cls === 'none' : a.cls !== 'none') && match(a.name); });
      if (!L.length) return '<p class="soft">' + esc(t(F.tab === 'idle' ? 'sx.noidle' : 'sx.nofs', { d: RES.days })) + '</p>';
      return '<p class="hint">' + esc(t(F.tab === 'idle' ? 'sx.idleh' : 'sx.fsh', { d: RES.days, a: NS.fmtDate(RES.from), b: NS.fmtDate(RES.to) })) + '</p><div class="sb-sheet-wrap"><table class="tbl sx-tbl"><thead><tr><th>' + esc(t('sx.c_item')) + '</th>' +
        (F.tab === 'fs' ? '<th>' + esc(t('sx.c_class')) + '</th><th class="n">' + esc(t('sx.c_sold')) + '</th><th class="n">' + esc(t('sx.c_cover')) + '</th>' : '') +
        '<th class="n">' + esc(t('sx.c_close')) + '</th><th class="n">' + esc(t('sx.c_value')) + '</th><th>' + esc(t('sx.c_last')) + '</th><th class="n">' + esc(t('sx.c_idle')) + '</th></tr></thead><tbody>' +
        cut(F.tab, L).map(function (a) {
          return '<tr><td>' + esc(a.name) + '</td>' + (F.tab === 'fs' ? '<td><span class="pill ' + (a.cls === 'fast' ? 'ok' : 'warn') + '">' + esc(t('sx.cls_' + a.cls)) + '</span></td><td class="n">' + q3(Math.max(0, a.sold)) + '</td><td class="n">' + (a.cover == null ? '—' : a.cover) + '</td>' : '') +
            '<td class="n">' + q3(a.close) + ' ' + esc(a.unit || '') + '</td><td class="n">' + money(a.value) + '</td><td>' + (a.lastMove ? NS.fmtDate(a.lastMove) : '—') + '</td><td class="n">' + (a.idle == null ? '—' : a.idle) + '</td></tr>';
        }).join('') + '</tbody></table></div>' + more(F.tab, L.length);
    }
    if (F.tab === 'exp') {
      var G = [['gone', RES.exp.gone], ['d30', RES.exp.d30], ['d60', RES.exp.d60], ['d90', RES.exp.d90]], any = G.some(function (g) { return g[1].length; });
      if (!any) return '<p class="soft">' + esc(t('sx.noexp')) + '</p>';
      return '<p class="hint">' + esc(t('sx.exph', { d: NS.fmtDate(RES.today) })) + '</p>' + G.filter(function (g) { return g[1].length; }).map(function (g) {
        var tot = g[1].reduce(function (a, b) { return a + b.value; }, 0);
        return '<h4>' + esc(t('sx.e_' + g[0])) + ' <span class="soft">(' + g[1].length + ', ' + money(tot) + ')</span></h4><div class="sb-sheet-wrap"><table class="tbl sx-tbl"><thead><tr><th>' + esc(t('sx.c_item')) + '</th><th>' + esc(t('sx.c_batch')) + '</th><th>' + esc(t('sx.c_exp')) + '</th><th class="n">' + esc(t('sx.c_qty')) + '</th><th class="n">' + esc(t('sx.c_value')) + '</th><th class="n">' + esc(t('sx.c_days')) + '</th></tr></thead><tbody>' +
          g[1].filter(function (b) { return match(b.name); }).map(function (b) { return '<tr><td>' + esc(b.name) + '</td><td>' + esc(b.batch || '—') + '</td><td>' + esc(expTxt(b.exp)) + '</td><td class="n">' + q3(b.qty) + '</td><td class="n">' + money(b.value) + '</td><td class="n">' + b.days + '</td></tr>'; }).join('') + '</tbody></table></div>';
      }).join('');
    }
    var L2 = RES.items.filter(function (i) { return match(i.name); }), nrv = RES.totals.nrvN > 0;
    return '<p class="hint">' + esc(t('sx.valh')) + '</p><div class="sb-sheet-wrap"><table class="tbl sx-tbl"><thead><tr><th>' + esc(t('sx.c_item')) + '</th><th class="n">' + esc(t('sx.c_close')) + '</th><th class="n">' + esc(t('sx.c_frate')) + '</th><th class="n">' + esc(t('sx.c_fifo')) + '</th><th class="n">' + esc(t('sx.c_arate')) + '</th><th class="n">' + esc(t('sx.c_avg')) + '</th>' +
      (nrv ? '<th class="n">' + esc(t('sx.c_nrv')) + '</th><th class="n">' + esc(t('sx.c_low')) + '</th>' : '') + '</tr></thead><tbody>' +
      cut('val', L2).map(function (i) {
        return '<tr' + (i.close < 0 ? ' class="bad"' : '') + '><td>' + esc(i.name) + '</td><td class="n">' + q3(i.close) + ' ' + esc(i.unit || '') + '</td><td class="n">' + money(i.fifoRate) + '</td><td class="n">' + money(i.fifoValue) + '</td><td class="n">' + money(i.avgRate) + '</td><td class="n">' + money(i.avgValue) + '</td>' +
          (nrv ? '<td class="n">' + (i.nrv == null ? '—' : money(i.nrv) + (i.nrvFrom === 'last' ? '<sup title="' + esc(t('sx.lastsale')) + '">*</sup>' : '')) + '</td><td class="n">' + money(i.lowFifo) + (i.down ? '<br><small class="bad">−' + money(i.down) + '</small>' : '') + '</td>' : '') + '</tr>';
      }).join('') + '</tbody><tfoot><tr><th>' + esc(t('sx.total')) + '</th><td></td><td></td><td class="n"><b>' + money(RES.totals.fifo) + '</b></td><td></td><td class="n"><b>' + money(RES.totals.avg) + '</b></td>' + (nrv ? '<td></td><td class="n"><b>' + money(RES.totals.lowFifo) + '</b></td>' : '') + '</tr></tfoot></table></div>' +
      (nrv && RES.items.some(function (i) { return i.nrvFrom === 'last'; }) ? '<p class="hint">* ' + esc(t('sx.lastsale')) + '</p>' : '') + more('val', L2.length);
  }
  function expTxt(e) { var m = /^(\d{4})-(\d{2})$/.exec(e || ''); return m ? m[2] + '/' + m[1] : e || ''; }

  /* English sheet for print and PDF */
  function sheet() {
    var T = RES.totals, nrv = T.nrvN > 0, rs = function (v) { return money(v); };
    var rows = RES.items.map(function (i) { return '<tr><td>' + esc(i.name) + '</td><td class="n">' + q3(i.close) + ' ' + esc(i.unit || '') + '</td><td class="n">' + rs(i.fifoRate) + '</td><td class="n">' + rs(i.fifoValue) + '</td><td class="n">' + rs(i.avgRate) + '</td><td class="n">' + rs(i.avgValue) + '</td>' + (nrv ? '<td class="n">' + (i.nrv == null ? '' : rs(i.nrv)) + '</td><td class="n">' + rs(i.lowFifo) + '</td>' : '') + '</tr>'; }).join('');
    var idle = RES.move.filter(function (a) { return a.cls === 'none'; }), E = RES.exp.gone.concat(RES.exp.d30, RES.exp.d60, RES.exp.d90);
    return '<div class="stsheet" data-sheet><div class="st-hd"><div><h3>Closing stock valuation</h3><div class="soft">as on ' + NS.fmtDate(RES.to) + '</div></div><div class="r soft">From: ' + esc(F.file) + '</div></div>' +
      '<table class="tbl"><thead><tr><th>Item</th><th class="n">Quantity</th><th class="n">FIFO rate</th><th class="n">FIFO value</th><th class="n">Average rate</th><th class="n">Average value</th>' + (nrv ? '<th class="n">Selling price (NRV)</th><th class="n">Lower of FIFO cost and NRV</th>' : '') + '</tr></thead><tbody>' + rows +
      '</tbody><tfoot><tr><th>Total</th><td></td><td></td><td class="n"><b>' + rs(T.fifo) + '</b></td><td></td><td class="n"><b>' + rs(T.avg) + '</b></td>' + (nrv ? '<td></td><td class="n"><b>' + rs(T.lowFifo) + '</b></td>' : '') + '</tr></tfoot></table>' +
      '<p class="soft">FIFO: the stock in hand is valued at the cost of the latest receipts. Weighted average: total cost of all receipts up to the date divided by their quantity. ' + (nrv ? 'Lower of cost and net realisable value as in AS 2 (Valuation of Inventories), paragraph 5, item by item.' : '') + '</p>' +
      (idle.length ? '<h4>No movement for ' + RES.days + ' days</h4><table class="tbl"><thead><tr><th>Item</th><th class="n">Quantity</th><th class="n">Value</th><th>Last movement</th><th class="n">Days</th></tr></thead><tbody>' +
        idle.map(function (a) { return '<tr><td>' + esc(a.name) + '</td><td class="n">' + q3(a.close) + '</td><td class="n">' + rs(a.value) + '</td><td>' + (a.lastMove ? NS.fmtDate(a.lastMove) : '') + '</td><td class="n">' + (a.idle == null ? '' : a.idle) + '</td></tr>'; }).join('') + '</tbody></table>' : '') +
      (E.length ? '<h4>Batches expired or expiring within 90 days of ' + NS.fmtDate(RES.today) + '</h4><table class="tbl"><thead><tr><th>Item</th><th>Batch</th><th>Expiry</th><th class="n">Quantity</th><th class="n">Value</th><th class="n">Days left</th></tr></thead><tbody>' +
        E.map(function (b) { return '<tr><td>' + esc(b.name) + '</td><td>' + esc(b.batch) + '</td><td>' + esc(expTxt(b.exp)) + '</td><td class="n">' + q3(b.qty) + '</td><td class="n">' + rs(b.value) + '</td><td class="n">' + b.days + '</td></tr>'; }).join('') + '</tbody></table>' : '') +
      NS.creditLine('st-ft') + '</div>';
  }
  function excel() {
    var R = RES, nrv = R.totals.nrvN > 0;
    var val = [['Item', 'Unit', 'Closing quantity', 'FIFO rate', 'FIFO value', 'Average rate', 'Average value'].concat(nrv ? ['Selling price (NRV)', 'NRV from', 'Lower of FIFO cost and NRV', 'Write-down (FIFO)', 'Lower of average cost and NRV'] : [])]
      .concat(R.items.map(function (i) { return [i.name, i.unit, i.close, i.fifoRate, i.fifoValue, i.avgRate, i.avgValue].concat(nrv ? [i.nrv == null ? '' : i.nrv, i.nrvFrom === 'last' ? 'latest sale' : i.nrvFrom === 'file' ? 'file' : '', i.lowFifo, i.down, i.lowAvg] : []); }))
      .concat([['Total', '', '', '', R.totals.fifo, '', R.totals.avg].concat(nrv ? ['', '', R.totals.lowFifo, R.totals.down, R.totals.lowAvg] : [])]);
    var mv = [['Item', 'Unit', 'Class', 'Quantity sold / used (period)', 'Value sold at cost', 'Days of stock', 'Closing quantity', 'Closing value', 'Last movement', 'Days without movement']]
      .concat(R.move.map(function (a) { return [a.name, a.unit, a.cls === 'fast' ? 'Fast' : a.cls === 'slow' ? 'Slow' : 'No movement for ' + R.days + ' days', Math.max(0, a.sold), a.soldValue, a.cover == null ? '' : a.cover, a.close, a.value, a.lastMove || '', a.idle == null ? '' : a.idle]; }));
    var ex = [['Group', 'Item', 'Batch', 'Expiry (month)', 'Usable until', 'Quantity', 'Value (FIFO rate)', 'Days left']];
    [['gone', 'Expired'], ['d30', 'Within 30 days'], ['d60', '31 to 60 days'], ['d90', '61 to 90 days']].forEach(function (g) { R.exp[g[0]].forEach(function (b) { ex.push([g[1], b.name, b.batch, expTxt(b.exp), b.end, b.qty, b.value, b.days]); }); });
    var about = [['Closing stock valuation from ' + F.file], ['As on', R.to], ['Movement period for fast / slow', R.from + ' to ' + R.to], ['No movement for', R.days + ' days'],
      ['FIFO', 'Stock in hand valued at the cost of the latest receipts'], ['Weighted average', 'Total cost of receipts up to the date / their quantity'],
      ['Lower of cost and NRV', 'AS 2 (Valuation of Inventories), paragraph 5, item by item; NRV = selling price less the costs to sell (' + F.sell + '%)'], ['Made at', 'stock.niveshsahayak.in, in your browser; nothing was saved or sent']];
    var blob = NS.xlsx.write([['Valuation', val, [36, 8, 12, 12, 14, 12, 14, 14, 12, 16, 14, 16]], ['Fast and slow', mv, [36, 8, 26, 14, 14, 10, 12, 14, 14, 12]], ['Expiry', ex, [16, 36, 12, 12, 12, 10, 14, 10]], ['About', about, [34, 70]]]);
    var a = document.createElement('a'), u = URL.createObjectURL(blob);
    a.href = u; a.download = 'stock-valuation-' + R.to + '.xlsx'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
  }

  /* ---------- samples ---------- */
  function sample(which) {
    var S = X.sample(), rows = X.joinHeads(S[which]), L = X.layout(rows);
    F = Object.assign(fresh(), { file: t(which === 'med' ? 'sx.samplemedf' : 'sx.samplehwf'), kind: 'sheet', rows: rows, set: L.set, map: L.L.map, header: L.L.row, to: S.asOn });
    build(); NS.toast(t('sx.sampleon'));
  }
  function dlSample() {
    var S = X.sample();
    [['sample-medical-stock-movements.csv', S.med], ['sample-hardware-stock-tally-style.csv', S.hw]].forEach(function (x, i) { setTimeout(function () { NSB.csv(x[0], x[1]); }, i * 600); });
  }

  /* ---------- wiring ---------- */
  function draw() { if (!pane || !pane.isConnected) return; var y = window.scrollY; pane.innerHTML = html(); wire(); window.scrollTo(0, y); }
  function redrawBody() { var b = pane && $('[data-sx-body]', pane); if (b) { b.innerHTML = body(); wireBody(); } }
  function wireBody() { $$('[data-more]', pane).forEach(function (b) { b.addEventListener('click', function () { var k = b.getAttribute('data-more'); F.pg[k] = (F.pg[k] || 1) + 1; redrawBody(); }); }); }
  function wire() {
    var P = pane, fi = $('#sx-file', P);
    if (fi) fi.addEventListener('change', function () { if (fi.files.length) read(fi.files); fi.value = ''; });
    $$('[data-drop]', P).forEach(function (z) {
      ['dragenter', 'dragover'].forEach(function (ev) { z.addEventListener(ev, function (e) { e.preventDefault(); z.classList.add('over'); }); });
      ['dragleave', 'drop'].forEach(function (ev) { z.addEventListener(ev, function () { z.classList.remove('over'); }); });
      z.addEventListener('drop', function (e) { e.preventDefault(); var fs = e.dataTransfer && e.dataTransfer.files; if (fs && fs.length) read(fs); });
    });
    $$('[data-sx-sample]', P).forEach(function (b) { b.addEventListener('click', function () { sample(b.getAttribute('data-sx-sample')); }); });
    var dl = $('[data-sx-dl]', P); if (dl) dl.addEventListener('click', dlSample);
    var rs = $('[data-sx-reset]', P); if (rs) rs.addEventListener('click', function () { F = fresh(); RES = null; draw(); });
    function on(id, fn) { var e = $(id, P); if (e) e.addEventListener('change', function () { fn(e.value); }); }
    on('#sx-to', function (v) { F.to = v; F.kind === 'sheet' && F.set === 'stocksum' ? build() : work(); });
    on('#sx-days', function (v) { var d = Math.round(+v); F.days = d > 0 ? Math.min(d, 3650) : 90; work(); });
    on('#sx-nrv', function (v) { F.nrv = v; work(); });
    on('#sx-sell', function (v) { var s = +v; F.sell = s >= 0 && s < 90 ? s : 0; work(); });
    on('#sx-item', function (v) { F.item = v.trim(); build(); });
    on('#sx-open', function (v) { F.openDate = v; build(); });
    on('#sx-set', function (v) { F.set = v; var L = NSTpl.pick(v, F.rows, (layouts()[v] || {})); F.map = L ? L.map : {}; F.header = L ? L.row : F.header; build(); });
    on('#sx-hdr', function (v) { var h = Math.max(1, Math.round(+v || 1)) - 1; if (h >= F.rows.length) return; F.header = h; var L = NSTpl.matchCols([F.rows[h]], NSTpl.SETS[F.set].cols); F.map = L ? L.map : {}; build(); });
    $$('[data-col]', P).forEach(function (s) { s.addEventListener('change', function () { var k = s.getAttribute('data-col'); if (s.value === '') delete F.map[k]; else F.map[k] = +s.value; remember(); build(); }); });
    $$('[data-sx-tab]', P).forEach(function (b) { b.addEventListener('click', function () { F.tab = b.getAttribute('data-sx-tab'); $$('[data-sx-tab]', P).forEach(function (x) { x.setAttribute('aria-selected', String(x === b)); }); redrawBody(); }); });
    var fd = $('#sx-f', P); if (fd) fd.addEventListener('input', function () { F.f = fd.value; F.pg = {}; redrawBody(); });
    var xl = $('[data-sx-xl]', P), pdf = $('[data-sx-pdf]', P), pr = $('[data-sx-print]', P);
    if (xl) xl.addEventListener('click', excel);
    if (pr) pr.addEventListener('click', function () { window.print(); });
    if (pdf) pdf.addEventListener('click', function () { NS.sharePdf([$('[data-sheet]', P)], 'stock-valuation-' + RES.to, 'a4', 'Closing stock valuation ' + RES.to, 'Closing stock valuation ' + RES.to); });
    wireBody();
  }

  window.NSStkFiles = {
    show: function (p) { pane = p; pane.innerHTML = html(); wire(); },
    has: function () { return !!F.P; }
  };
})();
