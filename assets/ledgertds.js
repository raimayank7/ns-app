/* tds.niveshsahayak.in, "Party ledger: TDS and TCS check" (owner 17 Dec 2026: "a party sends me a ledger of 12 pages and I have to work out
   TDS and TCS by hand"). Drop the party's ledger (PDF printed from Tally, Busy, Marg or any software; Excel; CSV) and get, after a quick
   look at the sections, the TDS that should have been deducted and the TCS that should have been collected, month by month or for the
   year, what the ledger shows, what is short or late, and the interest. Everything stays in the browser.
   Working: ledgercore.js (NSLedTds) on tdsfile.js / tdscore.js; reading: bankpdf.js + bankcore.js (PDF), SheetJS or xlsx.js (Excel),
   brecocore.js (the ledger reader). Screen words: NS.t('lt.*'). The choices for a party are kept in this browser (localStorage
   'ns-ltds-party') and used again the next time a ledger of the same party is dropped.
   Designed & Developed by: Nivesh Sahayak (https://www.niveshsahayak.in/) */
(function () {
  'use strict';
  var NS = window.NS, L = window.NSLedTds, T = window.NSTds, B = window.NSBank;
  var root = document.getElementById('lt');
  if (!NS || !L || !T || !root) return;
  var esc = NS.esc, t = function (k, v) { return NS.t('lt.' + k, v); };
  var XLJS = '/assets/vendor/xlsx-0.20.3.full.min.js', PKEY = 'ns-ltds-party', PER = 100;
  var ST = { name: '', led: null, chk: null, o: null, W: null, mode: 'month', page: 0, only: 'all' };
  var out = root.querySelector('#lt-out'), file = root.querySelector('#lt-file'), drop = root.querySelector('.lt-drop');
  function m(v) { return NS.money ? NS.money(v, false) : String(v); }
  function d(s) { return s ? (NS.fmtDate ? NS.fmtDate(s) : s) : ''; }
  function today() { var x = new Date(); return x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2) + '-' + ('0' + x.getDate()).slice(-2); }
  function pkey(n) { return String(n || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
  function mem() { try { return JSON.parse(localStorage.getItem(PKEY) || '{}'); } catch (e) { return {}; } }
  /* the user's own names (their businesses in the data home, and the names they confirmed by picking whose books a ledger is from):
     a ledger whose title names one of them as the company is from the user's books; one that names it as the account is the party's */
  var MKEY = 'ns-ltds-me', ME = {};
  try { (JSON.parse(localStorage.getItem(MKEY) || '[]')).forEach(function (n) { ME[n] = 1; }); } catch (e) {}
  try { window.NSStore && NSStore.list('biz').then(function (L) { (L || []).forEach(function (b) { [b.name, b.legal, b.gst && b.gst.legal, b.gst && b.gst.trade].forEach(function (n) { if (n) ME[pkey(n)] = 1; }); }); }, function () {}); } catch (e) {}
  function meAdd(n) { n = pkey(n); if (!n || ME[n]) return; ME[n] = 1; try { localStorage.setItem(MKEY, JSON.stringify(Object.keys(ME).slice(-30))); } catch (e) {} }
  function keep() {
    if (!ST.o || !ST.o.party) return;
    try { var M = mem(), o = ST.o; M[pkey(o.party)] = { pan: o.pan, who: o.who, role: o.role, gstin: o.gstin, sec: o.sec, tcs: o.tcs, advSec: o.advSec, big: o.big, small: o.small, decl: o.decl, at: Date.now() };
      var k = Object.keys(M); if (k.length > 200) delete M[k.sort(function (a, b) { return M[a].at - M[b].at; })[0]]; localStorage.setItem(PKEY, JSON.stringify(M)); } catch (e) {}
  }

  /* ---------- reading ---------- */
  function busy(msg) { out.innerHTML = '<p class="soft" role="status">' + esc(msg) + '</p>'; }
  function readOne(f) {
    var name = f.name || 'file';
    if (/\.pdf$/i.test(name) || f.type === 'application/pdf') {
      if (!window.NSBankPdf) return Promise.reject(new Error('pdf'));
      return window.NSBankPdf.rows(f, { lines: true, page: function (n, tot) { busy(t('page', { a: n, b: tot })); } }).then(function (pages) {
        var words = pages.reduce(function (a, p) { return a + p.length; }, 0);
        if (!words) throw new Error('scan');
        var P = L.pdfRows(pages);
        return { rows: P.rows, title: P.title, kind: 'pdf', pages: pages.length };
      });
    }
    return f.arrayBuffer().then(function (buf) {
      var b = new Uint8Array(buf), csv = /\.(csv|txt)$/i.test(name) || !(b[0] === 0x50 && b[1] === 0x4B) && !(b[0] === 0xD0 && b[1] === 0xCF);
      if (csv) { var text = new TextDecoder(b[0] === 0xFF && b[1] === 0xFE ? 'utf-16le' : 'utf-8').decode(b); return { rows: B.csvRows(text), title: [], kind: 'csv' }; }
      return NS.loadJs(XLJS, '').then(function () {
        var X = window.XLSX, wb = X.read(buf, { type: 'array', cellDates: false }), best = null;
        wb.SheetNames.forEach(function (n) {
          if (best) return;
          var rows = X.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false, defval: '' }).map(function (r) { return r.map(function (c) { return c == null ? '' : String(c).trim(); }); });
          if (L.findHead(rows)) best = rows;
        });
        return { rows: best || [], title: [], kind: 'xlsx' };
      }, function () { return NS.loadLazy(['xlsx.js']).then(function () { return NS.xlsx.read(f); }).then(function (rows) { return { rows: rows, title: [], kind: 'xlsx' }; }); });
    });
  }
  function take(files) {
    var f = [].slice.call(files || [])[0]; if (!f) return;
    busy(t('reading'));
    readOne(f).then(function (x) {
      var led = L.read(x.rows, x.title);
      if (!led.lines.length) { show(f.name, null, led.bad === 'nohead' ? 'nohead' : 'nolines'); return; }
      start(f.name, led, x);
    }, function (e) { show(f.name, null, e && e.message === 'scan' ? 'scan' : e && e.message === 'cancel' ? 'cancel' : 'noread'); });
  }
  function start(name, led, x) {
    ST.name = name; ST.led = led; ST.src = x; ST.chk = L.balanceCheck(led); ST.page = 0; ST.view = 'ded';
    var info = led.info || {}, side = L.guessSide(led);
    var mine = ME[pkey(info.company)] ? 1 : ME[pkey(info.party)] ? 0 : -1;
    var o = { role: mine === 1 ? (side === 'cr' ? 'mine-pay' : 'mine-get') : (side === 'dr' ? 'their-pay' : 'their-get'), edited: {}, asOf: today(), kinds: {}, lineSec: {} };
    who(o);
    var saved = mem()[pkey(o.party)] || {};
    if (saved.role && saved.role !== o.role) { o.role = saved.role; who(o); }
    o.pan = saved.pan || o.pan; o.who = saved.who || ''; o.gstin = saved.gstin || ''; o.gstOver = {}; o.evidence = [];   /* GST from evidence only (owner 17 Dec 2026); the user's own entries are never kept as a default */ o.big = !!saved.big; o.small = !!saved.small; o.decl = !!saved.decl;
    o.sec = {}; o.tcs = {};
    var amt = {};
    led.lines.forEach(function (l) {
      var k = L.kindOf(l, roleSide(o.role)); if (k !== 'bill' && k !== 'note') return;
      var g = L.groupOf(l); amt[g] = (amt[g] || 0) + (l.cr || l.dr);
      if (!(g in o.sec)) o.sec[g] = saved.sec && g in saved.sec ? saved.sec[g] : L.secOf(l.party + ' ' + l.narr + ' ' + l.vtype) || '';
      if (!(g in o.tcs)) o.tcs[g] = saved.tcs && g in saved.tcs ? saved.tcs[g] : L.tcsOf(l.party + ' ' + l.narr);
    });
    /* advances: the section of the biggest kind of bill */
    var top = Object.keys(amt).sort(function (a, b) { return amt[b] - amt[a]; })[0];
    o.advSec = saved.advSec != null ? saved.advSec : top ? o.sec[top] : '';
    ST.o = o; ST.ev2b = ST.ev2b || null; run(); nsbizBills();
  }
  /* ---------- GST evidence ----------
     2B / 2A: the portal's file (JSON or Excel) read by the GSTR-2B matcher's reader (NSG2.read2b / read2bSheets); only the party's GSTIN,
     or, when no GSTIN is typed, the GSTIN whose invoice numbers match most bills of the ledger.
     NSBiz: the party's purchase bills and sale invoices saved in the data home (my.niveshsahayak.in), taxable value = qty x rate less
     discount of each line and total = with GST, the way NSBooks.itemTotals adds a bill. */
  function g15(g) { return String(g || '').toUpperCase().replace(/\s+/g, ''); }
  function evidence() {
    var o = ST.o, ev = [], R = ST.ev2b ? ST.ev2b.rows : [];
    if (R.length) {
      var gst = g15(o.gstin);
      if (!/^\d{2}[A-Z]{5}\d{4}[A-Z]/.test(gst)) {   /* the GSTIN with most invoice numbers in common with the ledger */
        var refs = {}; ST.led.lines.forEach(function (l) { [l.vno].concat(String(l.ref || '').split(/\s*,\s*/)).forEach(function (n) { if (n) refs[L.nky(n)] = 1; }); });
        var c = {}; R.forEach(function (r) { if (refs[L.nky(r.no)]) c[r.gstin] = (c[r.gstin] || 0) + 1; });
        gst = Object.keys(c).sort(function (a, b) { return c[b] - c[a]; })[0] || ''; ST.gstGuess = gst;
      } else ST.gstGuess = '';
      var src = fsrc();
      R.forEach(function (r) { if (r.gstin !== gst) return; var tax = (r.igst || 0) + (r.cgst || 0) + (r.sgst || 0) + (r.cess || 0), tx = r.txv || 0; ev.push({ src: src, kind: r.kind, gstin: r.gstin, no: r.no, date: r.date, taxable: tx, total: r.value || tx + tax }); });
    }
    (ST.evNs || []).forEach(function (e) { ev.push(e); });
    o.evidence = ev.map(function (e) { return Object.assign({}, e); });
  }
  /* which return the file is: we pay the party (we buy) = our GSTR-2B / 2A; the party pays us (we sell) = our GSTR-1 or sales register */
  function fsrc() { return payerOf(ST.o.role) === 'me' ? '2b' : 'g1'; }
  function nsbizBills() {
    if (!window.NSStore) return;
    try { NSStore.list('doc').then(function (D) {
      var o = ST.o, pk = pkey(o.party), gst = g15(o.gstin), out = [];
      (D || []).forEach(function (d) {
        if (d.deleted || d.cancelled || !/^(pbill|invoice|cashmemo|expinv|note)$/.test(d.type)) return;
        var b = d.buyer || {}; if (!(gst && g15(b.gstin) === gst || pk && pkey(b.name) === pk)) return;
        var tx = 0, tax = 0;
        (d.items || []).forEach(function (it) { var q = it.qty === '' || it.qty == null ? 1 : +String(it.qty).replace(/,/g, '') || 0, r = +String(it.rate).replace(/,/g, '') || 0, v = q * r - q * r * (+it.disc || 0) / 100; tx += v; tax += v * (+it.gst || 0) / 100; });
        if (tx > 0) out.push({ src: 'nsbiz', kind: d.type === 'note' ? 'cn' : 'inv', no: d.no || '', date: d.date || '', taxable: Math.round(tx * 100) / 100, total: Math.round((d.type === 'pbill' && d.noGst ? tx : tx + tax) * 100) / 100 });
      });
      ST.evNs = out; if (out.length || ST.o.evidence.length) run();
    }, function () {}); } catch (e) {}
  }
  /* (the reader of a sales register gives bill records; L.fromDocs turns them into rows like the 2B reader's) */
  function read2b(files) {
    var all = [];
    return [].slice.call(files || []).reduce(function (p, f) { return p.then(function () {
      return f.arrayBuffer().then(function (buf) {
        var b = new Uint8Array(buf);
        if (/\.json$/i.test(f.name) || b[0] === 0x7B) { var r = NSG2.read2b(JSON.parse(new TextDecoder().decode(b))); all = all.concat(r.rows); return; }
        return NS.loadJs(XLJS, '').then(function () { var X = window.XLSX, wb = X.read(buf, { type: 'array' });
          var book = wb.SheetNames.map(function (n) { return { name: n, rows: X.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' }) }; });
          var r = NSG2.read2bSheets(book); if (r.rows.length) { all = all.concat(r.rows); return; }
          /* a sales register (Tally, Busy, Marg, Vyapar, own sheet) read the way the GSTR-1 maker reads it */
          if (window.NSG1File) all = all.concat(L.fromDocs(NSG1File.toDocs(NSG1File.read(book).lines).docs || []));
          if (!all.length) throw new Error('2b'); });
      });
    }); }, Promise.resolve()).then(function () { ST.ev2b = { rows: all, files: files.length }; run(); }, function () { NS.toast(t('e2b'), 'bad'); });
  }
  /* the other party: in the party's own books the ledger's account is you, so the other party is the company at the top */
  function who(o) {
    var inf = (ST.led && ST.led.info) || {}, their = /^their/.test(o.role);
    if (!o.edited.party) o.party = (their ? inf.company : inf.party) || inf.party || inf.company || '';
    if (!o.edited.pan) o.pan = (their ? inf.companyPan : inf.partyPan) || '';
  }
  function roleSide(r) { return r === 'mine-pay' || r === 'their-get' ? 'cr' : 'dr'; }
  function payerOf(r) { return r === 'mine-pay' || r === 'their-pay' ? 'me' : 'party'; }
  function run() {
    var o = ST.o; o.billSide = roleSide(o.role); o.payer = payerOf(o.role);
    if (!o.who && /^[A-Z]{5}\d{4}[A-Z]$/.test(o.pan)) o.who = T.who(o.pan, '');
    o.ratesFor = NS.gstRatesFor; evidence();
    ST.D = L.deducted(ST.led);
    ST.W = L.work(ST.led, o); show(ST.name, ST.W);
    try { document.dispatchEvent(new CustomEvent('lt-res', { detail: ST.W })); } catch (e) {}
  }

  /* ---------- drawing ---------- */
  function secName(id) { var s = T.sec(id); return s ? s[6] + ' (old ' + s[1] + ') · ' + s[7] : id === 'none' ? t('nosecn') : ''; }
  function secOpts(v, blank) {
    var h = '<option value=""' + (v === '' ? ' selected' : '') + '>' + esc(blank || t('pick2')) + '</option><option value="none"' + (v === 'none' ? ' selected' : '') + '>' + esc(t('nosecn')) + '</option>';
    h += '<option value="goods"' + (v === 'goods' ? ' selected' : '') + '>' + esc(t('goods')) + '</option>';
    T.SEC.forEach(function (s) { h += '<option value="' + s[0] + '"' + (v === s[0] ? ' selected' : '') + '>' + esc(s[6] + ' (old ' + s[1] + ') ' + s[7]) + '</option>'; });
    return h;
  }
  function tcsOpts(v) { return '<option value="">' + esc(t('notcs')) + '</option>' + L.TCS.map(function (x) { return '<option value="' + x[0] + '"' + (v === x[0] ? ' selected' : '') + '>' + esc('394(1) Sl. ' + x[3] + ': ' + x[1] + ' (' + x[2] + '%)') + '</option>'; }).join(''); }
  function tcsName(id) { var x = L.tcs(id); return x ? 'Sl. ' + x[3] + ': ' + x[1] : ''; }
  function mon(p) { var x = new Date(p + '-01T00:00:00'); return x.toLocaleString('en-IN', { month: 'short', year: 'numeric' }); }
  function per(p) { if (ST.mode === 'year' || !/^\d{4}-\d{2}$/.test(p)) return p; var x = new Date(p + '-01T00:00:00'); return x.toLocaleString('en-IN', { month: 'short', year: 'numeric' }); }
  function show(name, W, err) {
    var h = '<h3 class="tx-st"><span>2</span><b>' + esc(t('s2')) + '</b></h3>';
    if (err) { out.innerHTML = h + '<div class="card lt-err"><b>' + esc(name) + '</b><p class="callout">' + esc(t('e.' + err)) + '</p></div>'; return; }
    var led = ST.led, o = ST.o, info = led.info || {}, C = ST.chk;
    h += '<div class="card lt-read"><p><b>' + esc(name) + '</b> · ' + esc(t('readn', { n: led.lines.length })) + (ST.src && ST.src.pages ? ' · ' + esc(t('pages', { n: ST.src.pages })) : '') + (info.from ? ' · ' + esc(d(info.from) + ' – ' + d(info.to)) : '') + '</p>' +
      '<p>' + (C.ok ? '<span class="pill ok">' + esc(t(C.hasBal ? 'balok' : C.closingOk ? 'closeok' : 'nobal')) + '</span>' : '<span class="pill warn">' + esc(t('balbad', { n: C.wrong.length })) + '</span>') +
      (led.opening ? ' · ' + esc(t('opening')) + ' ' + m(Math.abs(led.opening)) + ' ' + (led.opening > 0 ? 'Dr' : 'Cr') : '') + ' · ' + esc(t('closing')) + ' ' + m(Math.abs(C.computed)) + ' ' + (C.computed >= 0 ? 'Dr' : 'Cr') + '</p>' +
      (C.wrong.length ? '<ul class="lt-ul">' + C.wrong.slice(0, 8).map(function (w) { return '<li>' + esc(t('balrow', { r: w.row, d: d(w.date), a: m(Math.abs(w.shown)), b: m(Math.abs(w.worked)) })) + '</li>'; }).join('') + '</ul>' : '') +
      (C.closingOk === false ? '<p class="callout">' + esc(t('closebad', { a: m(Math.abs(led.closing)), b: m(Math.abs(C.computed)) })) + '</p>' : '') +
      (led.skipped && led.skipped.length ? '<p class="soft">' + esc(t('skipped', { n: led.skipped.length })) + '</p>' : '') + '</div>';
    var PG = ['ded', 'gst', 'due'], cur = PG.indexOf(ST.view) < 0 ? 'ded' : ST.view;
    function tabs() { return '<div class="lt-tabs" role="tablist" aria-label="' + esc(t('pgs')) + '">' + PG.map(function (p, i) { return '<button type="button" role="tab" class="btn sm" id="lt-tab-' + p + '" aria-controls="lt-pg-' + p + '" aria-selected="' + (p === cur) + '" data-ltview="' + p + '">' + esc(t('pg.' + p)) + '</button>'; }).join('') + '</div>'; }
    function pgOpen(p) { return '<div class="lt-pg" role="tabpanel" id="lt-pg-' + p + '" aria-labelledby="lt-tab-' + p + '"' + (p === cur ? '' : ' hidden') + '>'; }
    function pgClose(p) { var i = PG.indexOf(p); return '<div class="lt-nav">' + (i > 0 ? '<button type="button" class="btn" data-ltview="' + PG[i - 1] + '">‹ ' + esc(t('pg.' + PG[i - 1])) + '</button>' : '<span></span>') + (i < PG.length - 1 ? '<button type="button" class="btn primary" data-ltview="' + PG[i + 1] + '">' + esc(t('pg.' + PG[i + 1])) + ' ›</button>' : '') + '</div></div>'; }
    h += tabs() + pgOpen('ded') + dedHtml(ST.D) + pgClose('ded');
    var ev2 = ST.ev2b, nsN = (ST.evNs || []).length;
    h += pgOpen('gst') + '<fieldset class="lt-ev"><legend>' + esc(t(fsrc() === '2b' ? 'evh2b' : 'evhg1')) + '</legend><p class="soft">' + esc(t(fsrc() === '2b' ? 'evl2b' : 'evlg1')) + '</p>' +
      '<div class="g1-ctl"><div class="f"><label for="lt-gstin">' + esc(t('gstin')) + '</label><input id="lt-gstin" dir="ltr" maxlength="15" value="' + esc(o.gstin || '') + '" placeholder="' + esc(ST.gstGuess || '03AAAAA9999A1Z5') + '"></div></div>' +
      '<div class="row lt-evrow"><input type="file" id="lt-2b" accept=".json,.xlsx,.xls,application/json" multiple hidden><button type="button" class="btn sm" data-lt="2b" data-ic="upload">' + esc(t(fsrc() === '2b' ? 'add2b' : 'addg1')) + '</button> <span class="soft">' + esc(ev2 ? t(fsrc() === '2b' ? 'got2b' : 'gotg1', { n: ev2.rows.length, m: o.evidence.filter(function (e) { return e.src === fsrc(); }).length, g: g15(o.gstin) || ST.gstGuess || '—' }) : t(fsrc() === '2b' ? 'no2b' : 'nog1')) + '</span></div>' +
      '<p class="soft">' + esc(nsN ? t('gotns', { n: nsN }) : t('nons')) + '</p>' + reconHtml() + '</fieldset>' + pgClose('gst');

    /* step 3: about the party and the sections */
    h += pgOpen('due') + '<h3 class="tx-st"><span>3</span><b>' + esc(t('s3')) + '</b></h3><div class="g1-ctl lt-who">' +
      '<div class="f"><label for="lt-party">' + esc(t('party')) + '</label><input id="lt-party" value="' + esc(o.party) + '"></div>' +
      '<div class="f"><label for="lt-pan">PAN</label><input id="lt-pan" dir="ltr" maxlength="10" value="' + esc(o.pan) + '" placeholder="AAAAA9999A"></div>' +
      '<div class="f"><label for="lt-whotype">' + esc(t('whotype')) + '</label><select id="lt-whotype"><option value="">' + esc(t('frompan')) + '</option><option value="ind"' + (o.who === 'ind' ? ' selected' : '') + '>' + esc(t('ind')) + '</option><option value="oth"' + (o.who === 'oth' ? ' selected' : '') + '>' + esc(t('oth')) + '</option></select></div>' +
      '<div class="f"><label for="lt-asof">' + esc(t('asof')) + '</label><input id="lt-asof" type="date" value="' + esc(o.asOf) + '"></div></div>' +
      '<fieldset class="lt-role"><legend>' + esc(t('role')) + '</legend>' + ['their-pay', 'their-get', 'mine-pay', 'mine-get'].map(function (r) { return '<label><input type="radio" name="lt-role" value="' + r + '"' + (o.role === r ? ' checked' : '') + '> ' + esc(t('r.' + r)) + '</label>'; }).join('') + '<p class="soft">' + esc(t('roleh')) + '</p></fieldset>' +
      '<div class="lt-ticks"><label><input type="checkbox" id="lt-big"' + (o.big ? ' checked' : '') + '> ' + esc(t('big')) + '</label><label><input type="checkbox" id="lt-small"' + (o.small ? ' checked' : '') + '> ' + esc(t('small')) + '</label><label><input type="checkbox" id="lt-decl"' + (o.decl ? ' checked' : '') + '> ' + esc(t('decl')) + '</label></div>';
    /* the kinds of bills, one section each */
    var G = {}; W.lines.forEach(function (l) { if (l.kind !== 'bill' && l.kind !== 'note') return; var g = G[l.group] || (G[l.group] = { n: 0, amt: 0, eg: l.party, dates: {}, own: 0, bills: 0 }); g.n++; g.amt += l.kind === 'note' ? -l.amt : l.amt; g.dates[l.date] = 1; if (l.kind === 'bill') { g.bills++; if (l.gstShown) g.own++; } });
    var gk = Object.keys(G).sort(function (a, b) { return G[b].amt - G[a].amt; });
    /* GST: where it comes from, per kind of bill (the evidence), and the user's own entry when they want one */
    function rates(dates) { var u = {}; dates.forEach(function (x) { (NS.gstRatesFor ? NS.gstRatesFor(x) : []).forEach(function (r) { if (r > 0) u[r] = 1; }); }); return Object.keys(u).map(Number).sort(function (a, b) { return a - b; }); }
    function gstOpts(v, rs, blank) { return '<option value=""' + (v ? '' : ' selected') + '>' + esc(blank) + '</option><option value="none"' + (v === 'none' ? ' selected' : '') + '>' + esc(t('you0')) + '</option>' + rs.map(function (r) { return '<option value="' + r + '"' + (String(v) === String(r) ? ' selected' : '') + '>' + esc(t('your', { r: r })) + '</option>'; }).join(''); }
    ST.gstOpts = gstOpts; ST.rates = rates;
    var SRC = {}; W.lines.forEach(function (l) { if (l.kind !== 'bill') return; var x = SRC[l.group] || (SRC[l.group] = {}); x[l.gstSrc] = (x[l.gstSrc] || 0) + 1; });
    h += '<p class="soft">' + esc(t('evl')) + '</p><p>' + esc(t('secs')) + '</p><div class="g1-tw"><table class="g1-t lt-groups"><thead><tr><th>' + esc(t('c.kind')) + '</th><th class="n">' + esc(t('c.lines')) + '</th><th class="n">' + esc(t('c.amt')) + '</th><th>' + esc(t('c.gstfrom')) + '</th><th>' + esc(t('c.yours')) + '</th><th>' + esc(t('c.tds')) + '</th><th>' + esc(t('c.tcs')) + '</th></tr></thead><tbody>' +
      gk.map(function (k, i) { var v = o.sec[k] || '', x = SRC[k] || {}, gv = o.gstOver['g:' + k] || '';
        var from = ['ledger', '2b', 'g1', 'nsbiz', 'you', 'none'].filter(function (q) { return x[q]; }).map(function (q) { return x[q] + ' ' + t('src.' + q); }).join(', ');
        return '<tr' + ((!v && !o.tcs[k]) || x.none ? ' class="tx-warn"' : '') + '><th scope="row">' + esc(G[k].eg) + '</th><td class="n">' + G[k].n + '</td><td class="n">' + m(G[k].amt) + '</td><td>' + esc(from) + '</td>' +
          '<td><select data-ltgst="' + i + '" aria-label="' + esc(t('c.yours') + ': ' + G[k].eg) + '">' + gstOpts(gv, rates(Object.keys(G[k].dates)), t('useev')) + '</select></td>' +
          '<td><select data-ltg="' + i + '" aria-label="' + esc(t('c.tds') + ': ' + G[k].eg) + '">' + secOpts(v) + '</select></td><td><select data-ltc="' + i + '" aria-label="' + esc(t('c.tcs') + ': ' + G[k].eg) + '">' + tcsOpts(o.tcs[k] || '') + '</select></td></tr>'; }).join('') +
      '</tbody></table></div><div class="g1-ctl"><div class="f"><label for="lt-adv">' + esc(t('adv')) + '</label><select id="lt-adv">' + secOpts(o.advSec || '', t('advnone')) + '</select></div></div>';
    ST.gk = gk;
    /* step 4: the result */
    var X = W.totals, me = W.payer === 'me' || o.payer === 'me';
    h += '<h3 class="tx-st"><span>4</span><b>' + esc(t('s4')) + '</b></h3>' +
      '<p class="lt-who2">' + esc(me ? t('mepay') : t('theypay')) + '</p>' +
      '<div class="lt-sw" role="group" aria-label="' + esc(t('view')) + '"><button type="button" class="btn sm" data-ltm="month" aria-pressed="' + (ST.mode === 'month') + '">' + esc(t('monthly')) + '</button><button type="button" class="btn sm" data-ltm="year" aria-pressed="' + (ST.mode === 'year') + '">' + esc(t('yearly')) + '</button></div>' +
      '<div class="g1-tiles"><div class="hi"><span>' + esc(t('k.tdsdue')) + '</span><b>' + m(X.tdsDue) + '</b></div><div><span>' + esc(t('k.tdsin')) + '</span><b>' + m(X.tdsIn) + '</b></div><div><span>' + esc(t('k.short')) + '</span><b>' + m(X.tdsShort) + '</b></div><div><span>' + esc(t('k.int')) + '</span><b>' + m(X.tdsInt) + '</b></div>' +
      (X.tcsDue || X.tcsIn ? '<div class="hi"><span>' + esc(t('k.tcsdue')) + '</span><b>' + m(X.tcsDue) + '</b></div><div><span>' + esc(t('k.tcsin')) + '</span><b>' + m(X.tcsIn) + '</b></div><div><span>' + esc(t('k.tcsshort')) + '</span><b>' + m(X.tcsShort) + '</b></div><div><span>' + esc(t('k.tcsint')) + '</span><b>' + m(X.tcsInt) + '</b></div>' : '') + '</div>';
    if (W.problems.length) h += '<div class="card tx-probs"><h4>' + esc(t('look')) + '</h4><ul>' + W.problems.map(function (p) { return '<li>' + esc(t('p.' + p.k, { n: p.n || '', v: p.v == null ? '' : m(p.v), a: p.a, b: p.b, c: p.c, d: p.d, e: p.e })) + '</li>'; }).join('') + '</ul></div>';
    h += '<div class="lt-sheet" data-sheet>' + sheet(W) + '</div>';
    h += '<div class="g1-files"><div class="row"><button type="button" class="btn primary" data-lt="xl" data-ic="download">' + esc(t('dl.xl')) + '</button><button type="button" class="btn" data-lt="print">' + esc(t('print')) + '</button><button type="button" class="btn" data-lt="pdf" data-ic="download">' + esc(t('pdf')) + '</button></div></div>';
    /* every line, a page at a time, with what it was taken as */
    var Ls = ST.only === 'tax' ? W.lines.filter(function (l) { return l.tdsDue || l.tcsDue || l.kind === 'tds' || l.kind === 'tcs'; }) : W.lines, pages = Math.max(1, Math.ceil(Ls.length / PER)); if (ST.page >= pages) ST.page = pages - 1;
    var pg = Ls.slice(ST.page * PER, ST.page * PER + PER);
    h += '<details class="lt-lines"' + (ST.openLines ? ' open' : '') + '><summary>' + esc(t('linesh', { n: W.lines.length })) + '</summary><p class="soft">' + esc(t('linesl')) + '</p>' +
      '<label class="lt-only">' + esc(t('show')) + ' <select id="lt-only"><option value="all"' + (ST.only === 'all' ? ' selected' : '') + '>' + esc(t('all')) + '</option><option value="tax"' + (ST.only === 'tax' ? ' selected' : '') + '>' + esc(t('onlytax')) + '</option></select></label>' +
      '<div class="g1-tw"><table class="g1-t"><thead><tr><th>' + esc(t('c.date')) + '</th><th>' + esc(t('c.part')) + '</th><th class="n">' + esc(t('c.dr')) + '</th><th class="n">' + esc(t('c.cr')) + '</th><th>' + esc(t('c.as')) + '</th><th>' + esc(t('c.gstfrom')) + '</th><th>' + esc(t('c.tds')) + '</th><th class="n">' + esc(t('c.taxed')) + '</th><th class="n">' + esc(t('c.tdsdue')) + '</th><th class="n">' + esc(t('c.tcsdue')) + '</th></tr></thead><tbody>' +
      pg.map(function (l) {
        var note = [l.catchup ? t('n.catch') : '', l.advance && l.taxed ? t('n.adv') : '', l.below ? t('n.below') : '', l.carried ? t('n.carried') : ''].filter(Boolean).join(' · ');
        return '<tr' + (l.tdsDue || l.tcsDue ? ' class="lt-tax"' : '') + '><td>' + esc(d(l.date)) + '</td><th scope="row">' + esc(l.party) + (l.vno ? ' <small class="soft">' + esc(l.vtype + ' ' + l.vno) + '</small>' : '') + (note ? '<br><small class="soft">' + esc(note) + '</small>' : '') + '</th><td class="n">' + (l.dr ? m(l.dr) : '') + '</td><td class="n">' + (l.cr ? m(l.cr) : '') + '</td>' +
          '<td><select data-ltk="' + esc(l.id) + '" aria-label="' + esc(t('c.as')) + '">' + ['bill', 'pay', 'note', 'refund', 'gst', 'tds', 'tcs', 'skip'].map(function (k) { return '<option value="' + k + '"' + (l.kind === k ? ' selected' : '') + '>' + esc(t('k_' + k)) + '</option>'; }).join('') + '</select></td>' +
          '<td>' + (l.kind === 'bill' ? '<small>' + esc(t('src.' + l.gstSrc) + (l.gstSrc === 'you' ? ' ' + (l.gstRate === 'none' ? t('you0') : l.gstRate + '%') : l.ev ? ' (' + l.ev.no + ')' : '')) + '</small><br><select data-ltov="' + esc(l.id) + '" aria-label="' + esc(t('c.yours')) + '">' + ST.gstOpts(o.gstOver[l.id] || '', ST.rates([l.date]), t('asfound')) + '</select>' : '') + '</td>' +
          '<td>' + (l.kind === 'bill' ? '<select data-lts="' + esc(l.id) + '" aria-label="' + esc(t('c.tds')) + '">' + secOpts(o.lineSec[l.id] || '', t('asgroup')) + '</select>' : esc(l.taxed && l.sec ? secName(l.sec) : '')) + '</td>' +
          '<td class="n">' + (l.base ? m(l.base) : '') + '</td><td class="n">' + (l.tdsDue ? '<b>' + m(l.tdsDue) + '</b> <small>' + l.tdsRate + '%</small>' : '') + '</td><td class="n">' + (l.tcsDue ? m(l.tcsDue) : '') + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      (pages > 1 ? '<p class="tx-pager"><button type="button" class="btn sm" data-ltpg="-1"' + (ST.page ? '' : ' disabled') + '>‹</button> ' + esc(t('pg', { a: ST.page + 1, n: pages })) + ' <button type="button" class="btn sm" data-ltpg="1"' + (ST.page < pages - 1 ? '' : ' disabled') + '>›</button></p>' : '') + '</details>' +
      '<p class="soft">' + esc(t('rules')) + '</p>' + pgClose('due');
    out.innerHTML = h;
  }
  /* ---------- the TDS and TCS already deducted: shown at once, no question asked ---------- */
  function dedHtml(D) {
    var QN = function (b) { return b.label; }, h = '<section class="lt-ded" data-sheet><h3 class="tx-st"><span>✓</span><b>' + esc(t('dedh')) + '</b></h3>';
    if (!D.rows.length) return h + '<p class="callout">' + esc(t('dednone')) + '</p></section>';
    h += '<p class="soft">' + esc(t('dedl')) + '</p><div class="g1-tiles">' + (D.tds || !D.tcs ? '<div class="hi"><span>' + esc(t('dedtds')) + '</span><b>' + m(D.tds) + '</b></div>' : '') + (D.tcs ? '<div class="hi"><span>' + esc(t('dedtcs')) + '</span><b>' + m(D.tcs) + '</b></div>' : '') + '<div><span>' + esc(t('dedn')) + '</span><b>' + D.rows.length + '</b></div></div>' +
      '<div class="g1-tw"><table class="g1-t"><thead><tr><th>' + esc(t('c.date')) + '</th><th>' + esc(t('c.vch')) + '</th><th>' + esc(t('c.secw')) + '</th><th>' + esc(t('c.agst')) + '</th><th class="n">' + esc(t('c.amt')) + '</th></tr></thead><tbody>' +
      D.rows.map(function (r) { return '<tr><td>' + esc(d(r.date)) + '</td><td>' + esc((r.vtype + ' ' + r.vno).trim()) + '</td><th scope="row">' + esc(r.kind + ' · ' + r.section) + '</th><td>' + esc(r.ref || '') + '</td><td class="n">' + m(r.net) + '</td></tr>'; }).join('') +
      '</tbody><tfoot><tr><th scope="row" colspan="4">' + esc(t('total')) + '</th><td class="n">' + m(r2(D.tds + D.tcs)) + '</td></tr></tfoot></table></div>';
    function by(L2, head, lab) { return '<div class="g1-tw"><table class="g1-t lt-by"><thead><tr><th>' + esc(head) + '</th><th class="n">' + esc(t('c.lines')) + '</th><th class="n">' + esc(t('c.amt')) + '</th></tr></thead><tbody>' + L2.map(function (b) { return '<tr><th scope="row">' + esc(b.kind + ' · ' + lab(b)) + '</th><td class="n">' + b.n + '</td><td class="n">' + m(b.amt) + '</td></tr>'; }).join('') + '</tbody></table></div>'; }
    h += '<div class="lt-bys"><div><h4>' + esc(t('bymonth')) + '</h4>' + by(D.byMonth, t('c.month'), function (b) { return mon(b.k.split('|')[1]); }) + '</div><div><h4>' + esc(t('byq')) + '</h4>' + by(D.byQuarter, t('c.q'), QN) + '</div><div><h4>' + esc(t('bysec')) + '</h4>' + by(D.bySection, t('c.secw'), function (b) { return b.k.split('|')[1]; }) + '</div></div>';
    return h + '<div class="g1-files"><div class="row"><button type="button" class="btn primary" data-lt="dxl" data-ic="download">' + esc(t('dl.xl')) + '</button><button type="button" class="btn" data-lt="dcopy">' + esc(t('copy')) + '</button><button type="button" class="btn" data-lt="dprint">' + esc(t('print')) + '</button></div></div></section>';
  }
  function reconHtml() {
    if (!ST.ev2b) return '';
    var R = ST.R = L.reconcile(ST.W, ST.o.evidence, fsrc(), ST.led.info), nm = fsrc() === '2b' ? 'GSTR-2B' : 'GSTR-1';
    var h = '<div class="g1-tiles"><div><span>' + esc(t('rc.ok')) + '</span><b>' + R.matched + '</b></div><div' + (R.notFile.length ? ' class="hi"' : '') + '><span>' + esc(t(fsrc() === '2b' ? 'rc.nf2b' : 'rc.nfg1')) + '</span><b>' + R.notFile.length + '</b></div><div><span>' + esc(t('rc.nl', { f: nm })) + '</span><b>' + R.notLedger.length + '</b></div><div><span>' + esc(t('rc.diff')) + '</span><b>' + R.diff.length + '</b></div></div>';
    function tb(rows, head) { return rows.length ? '<div class="g1-tw"><table class="g1-t"><thead><tr>' + head.map(function (x, i) { return '<th' + (i > 1 ? ' class="n"' : '') + '>' + esc(x) + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>' : ''; }
    if (R.notFile.length) h += '<h4>' + esc(t(fsrc() === '2b' ? 'rc.nf2bh' : 'rc.nfg1h')) + '</h4>' + tb(R.notFile.map(function (l) { return '<tr><td>' + esc(d(l.date)) + '</td><td>' + esc((l.vtype + ' ' + l.vno).trim() + (l.ref ? ' · ' + l.ref : '')) + '</td><td class="n">' + m(l.amt) + '</td></tr>'; }), [t('c.date'), t('c.vch'), t('c.amt')]);
    if (R.notLedger.length) h += '<h4>' + esc(t('rc.nlh', { f: nm })) + '</h4>' + tb(R.notLedger.map(function (e) { return '<tr><td>' + esc(d(e.date)) + '</td><td>' + esc(e.no) + '</td><td class="n">' + m(Math.abs(e.total)) + '</td></tr>'; }), [t('c.date'), t('c.inv'), t('c.amt')]);
    if (R.diff.length) h += '<h4>' + esc(t('rc.diffh')) + '</h4>' + tb(R.diff.map(function (x) { return '<tr><td>' + esc(d(x.line.date)) + '</td><td>' + esc(x.ev.no) + '</td><td class="n">' + m(x.ledger) + '</td><td class="n">' + m(x.file) + '</td><td class="n">' + m(x.diff) + '</td></tr>'; }), [t('c.date'), t('c.inv'), t('rc.inled'), t('rc.infile', { f: nm }), t('rc.d')]);
    return h + '<div class="row"><button type="button" class="btn" data-lt="rxl" data-ic="download">' + esc(t('dl.xl')) + '</button></div>';
  }
  function r2(n) { return Math.round((+n + Number.EPSILON) * 100) / 100; }
  /* the printable part: who, the period table, sections, and what is short */
  function sheet(W) {
    var o = ST.o, P = L.byPeriod(W, ST.mode), S = L.bySection(W), tcsOn = W.totals.tcsDue || W.totals.tcsIn, led = ST.led, info = led.info || {};
    var h = '<div class="lt-ph"><b>' + esc(t('sheet', { p: o.party || '—' })) + '</b><span>' + esc((o.pan ? 'PAN ' + o.pan + ' · ' : '') + (info.from ? d(info.from) + ' – ' + d(info.to) + ' · ' : '') + t('r.' + o.role)) + '</span><span class="soft">' + esc(t('intto', { d: d(W.asOf) })) + '</span></div>';
    h += '<div class="g1-tw"><table class="g1-t"><thead><tr><th>' + esc(ST.mode === 'year' ? t('c.year') : t('c.month')) + '</th><th class="n">' + esc(t('c.taxed')) + '</th><th class="n">' + esc(t('c.tdsdue')) + '</th><th class="n">' + esc(t('c.tdsin')) + '</th><th class="n">' + esc(t('c.short')) + '</th><th class="n">' + esc(t('c.late')) + '</th><th class="n">' + esc(t('c.int')) + '</th>' +
      (tcsOn ? '<th class="n">' + esc(t('c.tcsdue')) + '</th><th class="n">' + esc(t('c.tcsin')) + '</th><th class="n">' + esc(t('c.tcsshort')) + '</th>' : '') + '</tr></thead><tbody>' +
      P.map(function (b) { return '<tr' + (b.tdsShort || b.tcsShort ? ' class="tx-warn"' : '') + '><th scope="row">' + esc(per(b.p)) + '</th><td class="n">' + m(b.base) + '</td><td class="n">' + m(b.tdsDue) + '</td><td class="n">' + m(b.tdsIn) + '</td><td class="n">' + (b.tdsShort ? '<b>' + m(b.tdsShort) + '</b>' : '') + '</td><td class="n">' + (b.tdsLate ? m(b.tdsLate) : '') + '</td><td class="n">' + (b.tdsInt ? m(b.tdsInt) : '') + '</td>' +
        (tcsOn ? '<td class="n">' + m(b.tcsDue) + '</td><td class="n">' + m(b.tcsIn) + '</td><td class="n">' + (b.tcsShort ? '<b>' + m(b.tcsShort) + '</b>' : '') + '</td>' : '') + '</tr>'; }).join('') +
      '</tbody><tfoot><tr><th scope="row">' + esc(t('total')) + '</th><td class="n">' + m(W.totals.base) + '</td><td class="n">' + m(W.totals.tdsDue) + '</td><td class="n">' + m(W.totals.tdsIn) + '</td><td class="n">' + m(W.totals.tdsShort) + '</td><td></td><td class="n">' + m(W.totals.tdsInt) + '</td>' +
      (tcsOn ? '<td class="n">' + m(W.totals.tcsDue) + '</td><td class="n">' + m(W.totals.tcsIn) + '</td><td class="n">' + m(W.totals.tcsShort) + '</td>' : '') + '</tr></tfoot></table></div>';
    if (S.tds.length || S.tcs.length) h += '<h4>' + esc(t('bysec')) + '</h4><div class="g1-tw"><table class="g1-t"><thead><tr><th>' + esc(t('c.sec')) + '</th><th class="n">' + esc(t('c.lines')) + '</th><th class="n">' + esc(t('c.amt2')) + '</th><th class="n">' + esc(t('c.rate')) + '</th><th class="n">' + esc(t('c.due')) + '</th><th class="n">' + esc(t('c.in')) + '</th><th class="n">' + esc(t('c.short')) + '</th><th class="n">' + esc(t('c.int')) + '</th></tr></thead><tbody>' +
      S.tds.map(function (x) { return '<tr><th scope="row">' + esc(secName(x.sec)) + '</th><td class="n">' + x.n + '</td><td class="n">' + m(x.base) + '</td><td class="n">' + esc(Object.keys(x.rate).join(', ')) + '%</td><td class="n">' + m(x.due) + '</td><td class="n">' + m(x.got || 0) + '</td><td class="n">' + m(x.short || 0) + '</td><td class="n">' + m(x.int || 0) + '</td></tr>'; }).join('') +
      S.tcs.map(function (x) { return '<tr><th scope="row">TCS ' + esc(tcsName(x.id)) + '</th><td class="n">' + x.n + '</td><td class="n">' + m(x.base) + '</td><td class="n">' + esc(Object.keys(x.rate).join(', ')) + '%</td><td class="n">' + m(x.due) + '</td><td class="n">' + m(x.got || 0) + '</td><td class="n">' + m(x.short || 0) + '</td><td class="n">' + m(x.int || 0) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    var sh = W.tds.rows.filter(function (r) { return r.short || r.months; }).concat(W.tcs.rows.filter(function (r) { return (r.short || r.months) && !r.note; }).map(function (r) { return Object.assign({ tcs: 1 }, r); }));
    if (sh.length) h += '<h4>' + esc(t('lateh')) + '</h4><div class="g1-tw"><table class="g1-t"><thead><tr><th>' + esc(t('c.what')) + '</th><th>' + esc(t('c.duedate')) + '</th><th class="n">' + esc(t('c.amt')) + '</th><th>' + esc(t('c.shown')) + '</th><th class="n">' + esc(t('c.months')) + '</th><th class="n">' + esc(t('c.int')) + '</th></tr></thead><tbody>' +
      sh.map(function (r) { return '<tr><th scope="row">' + esc((r.tcs ? 'TCS ' + tcsName(r.sec) : 'TDS ' + secName(r.sec))) + '</th><td>' + esc(d(r.date)) + '</td><td class="n">' + m(r.amt) + '</td><td>' + (r.short ? '<span class="pill warn">' + esc(t('notshown')) + '</span>' : esc(d(r.on))) + '</td><td class="n">' + r.months + '</td><td class="n">' + m(r.int) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    h += '<p class="soft lt-foot">' + esc(t('foot')) + '</p>';
    return h;
  }

  /* ---------- downloads and print ---------- */
  function fname() { return 'TDS TCS check ' + (ST.o.party || 'party').replace(/[\\\/:*?"<>|]+/g, ' ').slice(0, 60); }
  function dl(what) {
    if (!ST.W) return;
    if (what === 'xl') return NS.loadLazy(['xlsx.js']).then(function () { NS.saveFile(NS.xlsx.write(L.sheets(ST.W, ST.led, ST.o, ST.mode)), fname() + '.xlsx'); NS.toast(t('saved')); }, function () { NS.toast(t('noxl'), 'bad'); });
    if (what === 'dxl') return NS.loadLazy(['xlsx.js']).then(function () { NS.saveFile(NS.xlsx.write(L.deductedSheet(ST.D)), 'TDS TCS deducted ' + (ST.o.party || 'party').replace(/[\\\/:*?"<>|]+/g, ' ').slice(0, 60) + '.xlsx'); NS.toast(t('saved')); }, function () { NS.toast(t('noxl'), 'bad'); });
    if (what === 'dcopy') { var txt = L.deductedSheet(ST.D)[0][1].map(function (r) { return r.join('\t'); }).join('\n'); (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { NS.toast(t('copied')); }, function () { NS.toast(t('nocopy'), 'bad'); }); return; }
    if (what === 'dprint') { document.documentElement.classList.add('lt-prd'); var offd = function () { document.documentElement.classList.remove('lt-prd'); window.removeEventListener('afterprint', offd); }; window.addEventListener('afterprint', offd); window.print(); setTimeout(offd, 1500); return; }
    if (what === 'rxl') return NS.loadLazy(['xlsx.js']).then(function () { NS.saveFile(NS.xlsx.write(L.reconSheet(ST.R)), (fsrc() === '2b' ? 'GSTR-2B' : 'GSTR-1') + ' check ' + (ST.o.party || 'party').replace(/[\\\/:*?"<>|]+/g, ' ').slice(0, 60) + '.xlsx'); NS.toast(t('saved')); }, function () { NS.toast(t('noxl'), 'bad'); });
    if (what === '2b') return root.querySelector('#lt-2b').click();
    var sh = root.querySelector('.lt-sheet');
    if (what === 'pdf') return NS.sharePdf([sh], fname(), 'a4', fname(), fname());
    document.documentElement.classList.add('lt-pr');
    var off = function () { document.documentElement.classList.remove('lt-pr'); window.removeEventListener('afterprint', off); };
    window.addEventListener('afterprint', off); window.print(); setTimeout(off, 1500);
  }

  /* ---------- the made-up samples ---------- */
  function sample(n) {
    busy(t('reading'));
    /* the samples are files of tds.niveshsahayak.in; the App's copy (/do/tds/) fetches them from there (GitHub Pages allows it) */
    var base = !(window.NS_CFG || {}).inApp ? '/samples/' : /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 'http://localhost:8896/samples/' : 'https://tds.niveshsahayak.in/samples/';
    fetch(base + n).then(function (r) { if (!r.ok) throw new Error('x'); return r.blob(); }).then(function (b) { take([new File([b], n, { type: b.type })]); }, function () { show(n, null, 'noread'); });
  }

  /* ---------- wiring ---------- */
  file.addEventListener('change', function () { take(file.files); file.value = ''; });
  ['dragenter', 'dragover'].forEach(function (e) { drop.addEventListener(e, function (ev) { ev.preventDefault(); drop.classList.add('on'); }); });
  ['dragleave', 'drop'].forEach(function (e) { drop.addEventListener(e, function (ev) { ev.preventDefault(); drop.classList.remove('on'); if (e === 'drop' && ev.dataTransfer) take(ev.dataTransfer.files); }); });
  root.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.lt === 'pick') return file.click();
    if (b.dataset.ltsample) return sample(b.dataset.ltsample);
    if (b.dataset.lt) return dl(b.dataset.lt);
    if (b.dataset.ltview) { ST.view = b.dataset.ltview; out.querySelectorAll('.lt-pg').forEach(function (p) { p.hidden = p.id !== 'lt-pg-' + ST.view; }); out.querySelectorAll('.lt-tabs [data-ltview]').forEach(function (x) { x.setAttribute('aria-selected', x.dataset.ltview === ST.view); }); var tb = out.querySelector('.lt-tabs'); if (tb && tb.getBoundingClientRect().top < 0) tb.scrollIntoView({ block: 'start' }); var ft = out.querySelector('#lt-tab-' + ST.view); if (ft && !b.closest('.lt-tabs')) ft.focus({ preventScroll: true }); return; }
    if (b.dataset.ltm) { ST.mode = b.dataset.ltm; show(ST.name, ST.W); return; }
    if (b.hasAttribute('data-ltpg')) { ST.page += +b.dataset.ltpg; ST.openLines = true; show(ST.name, ST.W); var x = out.querySelector('.lt-lines'); if (x) x.scrollIntoView({ block: 'start' }); }
  });
  root.addEventListener('toggle', function (e) { if (e.target.classList && e.target.classList.contains('lt-lines')) ST.openLines = e.target.open; }, true);
  root.addEventListener('change', function (e) {
    var el = e.target, o = ST.o; if (!o) return;
    if (el.id === 'lt-only') { ST.only = el.value; ST.page = 0; ST.openLines = true; show(ST.name, ST.W); return; }
    if (el.id === 'lt-party') { o.party = el.value.trim(); o.edited.party = 1; }
    else if (el.id === 'lt-pan') { o.pan = el.value.toUpperCase().replace(/\s+/g, ''); o.edited.pan = 1; }
    else if (el.id === 'lt-whotype') o.who = el.value;
    else if (el.hasAttribute('data-ltgst')) { if (el.value) o.gstOver['g:' + ST.gk[+el.dataset.ltgst]] = el.value; else delete o.gstOver['g:' + ST.gk[+el.dataset.ltgst]]; }
    else if (el.hasAttribute('data-ltov')) { if (el.value) o.gstOver[el.dataset.ltov] = el.value; else delete o.gstOver[el.dataset.ltov]; ST.openLines = true; }
    else if (el.id === 'lt-gstin') { o.gstin = el.value.toUpperCase().replace(/\s+/g, ''); nsbizBills(); }
    else if (el.id === 'lt-2b') { read2b(el.files); el.value = ''; return; }
    else if (el.id === 'lt-asof') o.asOf = el.value || today();
    else if (el.name === 'lt-role') { o.role = el.value; var inf = ST.led.info || {}; meAdd(/^mine/.test(o.role) ? inf.company : inf.party); who(o); }
    else if (el.id === 'lt-big') o.big = el.checked;
    else if (el.id === 'lt-small') o.small = el.checked;
    else if (el.id === 'lt-decl') o.decl = el.checked;
    else if (el.id === 'lt-adv') o.advSec = el.value;
    else if (el.hasAttribute('data-ltg')) o.sec[ST.gk[+el.dataset.ltg]] = el.value;
    else if (el.hasAttribute('data-ltc')) o.tcs[ST.gk[+el.dataset.ltc]] = el.value;
    else if (el.hasAttribute('data-ltk')) { o.kinds[el.dataset.ltk] = el.value; ST.openLines = true; }
    else if (el.hasAttribute('data-lts')) { if (el.value) o.lineSec[el.dataset.lts] = el.value; else delete o.lineSec[el.dataset.lts]; ST.openLines = true; }
    else return;
    var y = window.scrollY; keep(); run(); window.scrollTo(0, y);
  });
  document.addEventListener('ns-lang', function () { if (ST.W) show(ST.name, ST.W); });
  window.NSLedTdsUI = { take: take, state: function () { return ST; } };
})();
