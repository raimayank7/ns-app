/* audit.niveshsahayak.in, "MSME 45-day payment check" (byof3-msme43bh, 28 Nov 2026): drop a purchase register, the payments and a
   supplier list with the MSME type (Excel / CSV from Tally, Busy or any software, or Tally XML) and get the late payments to micro and
   small suppliers, the amount not allowed this year and the amount allowed this year under section 37(2)(g) of the Income-tax Act, 2025
   (old section 43B(h)), and a bill-wise list as Excel. Files are read in this browser only: nothing is uploaded or saved to NSBiz.
   Arithmetic: m43core.js (NSM43, node scripts/test_m43core.js). Screen words: NS.t('m43.*'), English only for now (owner, 28 Nov).
   Designed & Developed by: Nivesh Sahayak (https://www.niveshsahayak.in/) */
(function () {
  'use strict';
  var NS = window.NS, X = window.NSM43, Tpl = window.NSTpl, TI = window.NSTallyIn, NB = window.NSBusy;
  if (!NS || !X || !Tpl) return;
  var $ = NS.$, esc = NS.esc, XLJS = '/assets/vendor/xlsx-0.20.3.full.min.js', LKEY = 'ns-m43-lay', SKEY = 'ns-m43-sup', PAGE = 100;
  function T(k, v) { return NS.t('m43.' + k, v); }
  function money(v) { return Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function dmy(iso) { return iso ? iso.slice(8, 10) + '-' + iso.slice(5, 7) + '-' + iso.slice(0, 4) : ''; }
  function store(k, d) { try { return JSON.parse(localStorage.getItem(k) || '') || d; } catch (e) { return d; } }
  function keep(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function today() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

  var root = $('#m43');
  if (!root) {   /* translated home pages have only the kit: put the check after it */
    var au = $('#au'); if (!au) return;
    root = document.createElement('section'); root.className = 'wrap'; root.id = 'm43'; root.setAttribute('aria-label', 'MSME 45-day payment check');
    au.parentNode.insertBefore(root, au.nextSibling);
  }
  var S = { src: [], D: null, R: null, fy: '', asOn: today(), gst: 'excl', rate: (window.NSRbi && NSRbi.bankOn(today()) != null ? String(NSRbi.bankOn(today())) : ''), tab: 'dis', pg: 0, f: '', busy: '', sample: false };
  var EDIT = store(SKEY, {});

  /* ---------- reading the files ---------- */
  function readOne(f) {
    var name = f.name || 'file';
    return f.arrayBuffer().then(function (buf) {
      var b = new Uint8Array(buf), head = new TextDecoder(b[0] === 0xFF && b[1] === 0xFE ? 'utf-16le' : 'utf-8').decode(b.subarray(0, 4000));
      if (/<BusyData/i.test(head)) {   /* Busy's Data export: masters ..._MSAll.DAT and vouchers ..._Vh<date>.DAT, read together in build() */
        if (!NB) throw new Error('busy');
        return [{ name: name, kind: 'busy', B: NB.read(b) }];
      }
      if (/\.xml$/i.test(name) || /<ENVELOPE|<TALLYMESSAGE/i.test(head)) {
        if (!TI) throw new Error('tally');
        return tallyParts(f).then(function (M) { return [{ name: name, kind: 'tally', M: M }]; });
      }
      var csv = /\.(csv|txt)$/i.test(name) || !(b[0] === 0x50 && b[1] === 0x4B) && !(b[0] === 0xD0 && b[1] === 0xCF);
      return NS.loadJs(XLJS, '').then(function () {
        var XL = window.XLSX, wb = csv ? XL.read(new TextDecoder().decode(buf), { type: 'string', raw: true }) : XL.read(buf, { type: 'array', cellDates: false });
        return wb.SheetNames.map(function (sn) {
          var rows = XL.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: false, defval: '' }).map(function (r) { return r.map(function (c) { return c == null ? '' : String(c).trim(); }); }).filter(function (r) { return r.some(Boolean); });
          return { name: csv || wb.SheetNames.length === 1 ? name : name + ' · ' + sn, sheet: sn, kind: 'sheet', rows: rows };
        });
      }, function () {   /* offline before the first visit: the small reader (.xlsx first sheet, .csv) */
        return NS.loadLazy(['xlsx.js']).then(function () { return NS.xlsx.read(f); }).then(function (rows) { return [{ name: name, kind: 'sheet', rows: rows }]; });
      });
    });
  }
  /* Tally's day book can be hundreds of MB: read in parts of 4 MB with a breath between them */
  function tallyParts(f) {
    var c = TI.collector(), CH = 4 << 20, at = 0;
    return new Promise(function (ok, bad) {
      function part() {
        if (at >= f.size) { c.end(); ok(c.M); return; }
        f.slice(at, at + CH).arrayBuffer().then(function (b) { c.feed(new Uint8Array(b)); at += CH; busy(T('readingpct', { p: Math.min(99, Math.round(100 * at / f.size)) })); setTimeout(part, 0); }, bad);
      }
      part();
    });
  }
  function files(list) {
    list = [].slice.call(list || []); if (!list.length) return;
    busy(T('reading'));
    var out = [];
    list.reduce(function (p, f) { return p.then(function () { return readOne(f).then(function (l) { out = out.concat(l); }, function (e) { out.push({ name: f.name, kind: 'bad', why: e && (e.message === 'tally' || e.message === 'busy') ? T('notally') : T('noread') }); }); }); }, Promise.resolve())
      .then(function () { var wasSample = S.sample; S.sample = false; add(out, wasSample); });   /* your own files replace the sample files */
  }
  function add(list, replace) {
    if (replace) S.src = [];
    var lay = store(LKEY, {});
    list.forEach(function (s) {
      if (s.kind === 'sheet') { s.L = X.classify(s.rows, s.sheet || s.name, Tpl, lay); if (!s.L || !s.rows.length) { s.kind = 'bad'; s.why = T('nohead'); } }
      S.src = S.src.filter(function (o) { return o.name !== s.name; });   /* the same file dropped again replaces its first copy */
      S.src.push(s);
    });
    build();
  }
  function build() {
    var D = X.blank();
    var bz = S.src.filter(function (s) { return s.kind === 'busy'; });
    if (bz.length) {   /* all Busy files as one export: the vouchers file needs the masters file to know which accounts are suppliers */
      var n0 = D.bills.length + D.pays.length + D.sups.length;
      X.fromBusy(NB, NB.combine(bz.map(function (s) { return s.B; })), D);
      bz.forEach(function (s, i) { s.got = i ? '' : D.bills.length + D.pays.length + D.sups.length - n0; });
      if (!bz.some(function (s) { return /_MSAll\.DAT$/i.test(s.name) || (s.B.accounts || []).length > 3; })) D.skip.push({ file: bz[0].name, row: 0, why: T('busymasters'), soft: 1 });
    }
    S.src.forEach(function (s) {
      if (s.kind === 'tally') { var n0 = D.bills.length + D.pays.length; X.fromTally(TI, s.M, D); s.got = D.bills.length + D.pays.length - n0; return; }
      if (s.kind !== 'sheet' || !s.L) return;
      var b = D.bills.length, p = D.pays.length, u = D.sups.length;
      X.rowsOf(s.rows, s.L, s.name, Tpl, D);
      s.got = (D.bills.length - b) + (D.pays.length - p) + (D.sups.length - u);
      s.miss = X.COLS[s.L.kind].filter(function (c) { return c.need && !(c.k in s.L.map); }).map(function (c) { return c.h; });
    });
    S.D = D;
    if (!S.fy || !D.bills.some(function (b) { return window.NSMsme.fyOf(b.date || '2000-01-01') === S.fy; })) S.fy = X.guessFy(D);
    run();
  }
  function run() {
    busy('');
    if (!S.D) { draw(); return; }
    S.R = X.check(S.D, { fy: S.fy, asOn: S.asOn, gst: S.gst, rate: S.rate, edits: EDIT });
    S.pg = 0; draw();
  }
  function busy(m) { S.busy = m; var b = $('.m43-busy', root); if (b) { b.textContent = m; b.hidden = !m; } }

  /* ---------- drawing ---------- */
  var KINDS = ['bill', 'pay', 'ledger', 'sup'];
  function shell() {
    return '<h2>' + esc(T('h')) + '</h2><p class="lead">' + esc(T('lead')) + '</p>' +
      '<h3 class="tbf-st"><span>1</span>' + esc(T('s1')) + '</h3>' +
      '<div class="tbf-drop m43-drop"><p>' + esc(T('drop')) + '</p><div class="row"><label class="btn primary">' + esc(T('choose')) + '<input type="file" multiple accept=".xlsx,.xls,.xlsm,.csv,.txt,.xml,.dat" data-m43="file" hidden></label>' +
      '<button type="button" class="btn" data-m43="sample">' + esc(T('sample')) + '</button><button type="button" class="btn" data-m43="samplexl">' + esc(T('samplexl')) + '</button></div>' +
      '<p class="soft">' + esc(T('private')) + '</p><p class="soft">' + esc(T('which')) + '</p></div><p class="m43-busy soft" role="status" hidden></p><div class="m43-out"></div>';
  }
  function draw() {
    var o = $('.m43-out', root); if (!o) return;
    if (!S.src.length) { o.innerHTML = ''; return; }
    var D = S.D, R = S.R, h = '';
    /* step 2: what was read */
    h += '<h3 class="tbf-st"><span>2</span>' + esc(T('s2')) + '</h3>' + (S.sample ? '<p class="note">' + esc(T('samplenote')) + '</p>' : '') +
      '<div class="tbl-wrap"><table class="tbl m43-files"><thead><tr><th>' + esc(T('c_file')) + '</th><th>' + esc(T('c_kind')) + '</th><th class="n">' + esc(T('c_rows')) + '</th><th></th></tr></thead><tbody>' +
      S.src.map(function (s, i) {
        var kind = s.kind === 'tally' ? T('k_tally') : s.kind === 'busy' ? T('k_busy') : s.kind === 'bad' ? '<span class="pill bad">' + esc(s.why) + '</span>' :
          '<select data-m43k="' + i + '" aria-label="' + esc(T('c_kind') + ': ' + s.name) + '">' + KINDS.map(function (k) { return '<option value="' + k + '"' + (s.L.kind === k ? ' selected' : '') + '>' + esc(T('k_' + k)) + '</option>'; }).join('') + '</select>' +
          (s.miss && s.miss.length ? '<br><span class="pill bad">' + esc(T('missing', { c: s.miss.join(', ') })) + '</span>' : '');
        return '<tr><th scope="row">' + esc(s.name) + '</th><td>' + (s.kind === 'bad' ? kind : s.kind === 'tally' || s.kind === 'busy' ? esc(kind) : kind) + '</td><td class="n">' + (s.got === '' ? '' : s.got || 0) + '</td><td>' +
          (s.kind === 'sheet' ? '<button type="button" class="btn sm" data-m43c="' + i + '">' + esc(T('cols')) + '</button>' : '') + ' <button type="button" class="btn sm" data-m43x="' + i + '" aria-label="' + esc(T('remove') + ': ' + s.name) + '">✕</button></td></tr>' +
          (s.colOpen ? '<tr><td colspan="4">' + colsBox(s, i) + '</td></tr>' : '');
      }).join('') + '</tbody></table></div>' +
      '<p class="soft">' + esc(T('readsum', { b: D.bills.length, p: D.pays.length, s: D.sups.length })) + '</p>';
    var hard = D.skip.filter(function (x) { return !x.soft; }), soft = D.skip.filter(function (x) { return x.soft; });
    if (D.skip.length) h += '<details class="tbf m43-skip"' + (hard.length ? ' open' : '') + '><summary>' + esc(T('skipped', { n: hard.length, w: soft.length })) + '</summary><ul class="tbf-probs">' +
      D.skip.slice(0, 300).map(function (x) { return '<li>' + esc(x.file + ', row ' + x.row + ': ' + x.why) + '</li>'; }).join('') + (D.skip.length > 300 ? '<li>' + esc(T('more', { n: D.skip.length - 300 })) + '</li>' : '') + '</ul></details>';
    if (!D.bills.length) { o.innerHTML = h + '<p class="note">' + esc(T('nobills')) + '</p>'; return; }
    /* suppliers */
    var U = R.sups, f = S.f.toLowerCase(), shown = U.filter(function (x) { return !f || x.name.toLowerCase().indexOf(f) >= 0; }).slice(0, 150);
    h += '<details class="tbf m43-sups"' + (R.unknown.length ? ' open' : '') + '><summary>' + esc(T('sups', { n: U.length, u: R.unknown.length })) + '</summary><p class="soft">' + esc(T('sups_p')) + '</p>' +
      (R.unmatched.length ? '<p class="note">' + esc(T('unmatched', { l: R.unmatched.slice(0, 8).join(', ') + (R.unmatched.length > 8 ? '…' : '') })) + '</p>' : '') +
      '<p><label>' + esc(T('find')) + ' <input type="search" data-m43="find" value="' + esc(S.f) + '"></label></p><div class="tbl-wrap"><table class="tbl m43-supt"><thead><tr><th>' + esc(T('c_sup')) + '</th><th>' + esc(T('c_size')) + '</th><th>' + esc(T('c_ud')) + '</th><th>' + esc(T('c_ag')) + '</th><th>' + esc(T('c_trader')) + '</th></tr></thead><tbody>' +
      shown.map(function (x) {
        var k = esc(x.key), lab = esc(x.name);
        return '<tr><th scope="row">' + lab + '<br><span class="soft">' + esc(T('supline', { n: x.bills, a: money(x.amt) })) + '</span></th>' +
          '<td data-l="' + esc(T('c_size')) + '"><select data-m43s="' + k + '" data-f="size" aria-label="' + esc(T('c_size')) + ' ' + lab + '">' + ['unknown', 'micro', 'small', 'medium', 'other'].map(function (z) { return '<option value="' + z + '"' + (x.size === z ? ' selected' : '') + '>' + esc(T('z_' + z)) + '</option>'; }).join('') + '</select></td>' +
          '<td data-l="' + esc(T('c_ud')) + '"><input dir="ltr" maxlength="22" data-m43s="' + k + '" data-f="udyam" value="' + esc(x.udyam || '') + '" placeholder="UDYAM-XX-00-0000000" aria-label="' + esc(T('c_ud')) + ' ' + lab + '"></td>' +
          '<td data-l="' + esc(T('c_ag')) + '"><input type="number" inputmode="numeric" min="0" max="45" data-m43s="' + k + '" data-f="ag" value="' + esc(x.ag || '') + '" placeholder="15" aria-label="' + esc(T('c_ag')) + ' ' + lab + '"></td>' +
          '<td data-l="' + esc(T('c_trader')) + '"><input type="checkbox" data-m43s="' + k + '" data-f="trader"' + (x.trader ? ' checked' : '') + ' aria-label="' + esc(T('c_trader')) + ' ' + lab + '"></td></tr>';
      }).join('') + '</tbody></table></div>' + (U.length > shown.length ? '<p class="soft">' + esc(T('supmore', { n: U.length - shown.length })) + '</p>' : '') +
      '<p class="soft">' + esc(T('ag_h')) + '</p><p><button type="button" class="btn sm" data-m43="clearsup">' + esc(T('clearsup')) + '</button></p></details>';
    /* step 3: the result */
    var fys = {}; D.bills.forEach(function (b) { if (b.date) fys[window.NSMsme.fyOf(b.date)] = 1; }); fys[S.fy] = 1;
    var t = R.tot;
    h += '<h3 class="tbf-st"><span>3</span>' + esc(T('s3')) + '</h3><div class="m43-set">' +
      '<label>' + esc(T('fy')) + ' <select data-m43="fy">' + Object.keys(fys).sort().reverse().map(function (y) { return '<option' + (y === S.fy ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select></label>' +
      '<label>' + esc(T('ason')) + ' <input type="date" data-m43="ason" value="' + esc(S.asOn) + '"></label>' +
      '<label>' + esc(T('amts')) + ' <select data-m43="gst"><option value="excl"' + (S.gst === 'excl' ? ' selected' : '') + '>' + esc(T('g_excl')) + '</option><option value="incl"' + (S.gst === 'incl' ? ' selected' : '') + '>' + esc(T('g_incl')) + '</option></select></label>' +
      '<label>' + esc(T('rate')) + ' <input type="number" inputmode="decimal" min="0" max="30" step="0.01" data-m43="rate" value="' + esc(S.rate) + '" placeholder="5.50"></label></div>' +
      '<p class="soft">' + esc(T('ason_p')) + '</p>' +
      '<div class="m43-tiles">' + tile('dis', t.dis, T('t_dis', { y: R.fy }), 'bad') + tile('allow', t.allow, T('t_allow', { y: R.fy }), 'ok') + tile('latein', t.late, T('t_late'), 'warn') + tile('watch', t.watch, T('t_watch', { d: dmy(R.asOn) }), '') +
        (t.unk ? tile('unk', t.unk, T('t_unk'), 'warn') : '') + (t.interest ? tile('int', t.interest, T('t_int'), '') : '') + '</div>' +
      (t.open || t.unpaidOld || t.trader || t.adv ? '<p class="soft">' + esc([t.open ? T('n_open', { a: money(t.open) }) : '', t.unpaidOld ? T('n_old', { a: money(t.unpaidOld) }) : '', t.trader ? T('n_trader', { a: money(t.trader) }) : '', t.adv ? T('n_adv', { a: money(t.adv) }) : ''].filter(Boolean).join(' ')) + '</p>' : '') +
      '<div class="row no-print"><button type="button" class="btn primary" data-m43="xl">' + esc(T('xl')) + '</button><button type="button" class="btn" data-m43="print">' + esc(T('print')) + '</button></div>';
    var tabs = ['dis', 'allow', 'latein', 'watch', 'oldunpaid', 'open', 'trader', 'okafter', 'ok', 'all'], cnt = {};
    R.rows.forEach(function (r) { cnt[r.st] = (cnt[r.st] || 0) + 1; }); cnt.all = R.rows.length;
    h += '<div class="m43-tabs no-print" role="tablist">' + tabs.filter(function (k) { return cnt[k]; }).map(function (k) { return '<button type="button" role="tab" class="btn sm' + (S.tab === k ? ' primary' : '') + '" aria-selected="' + (S.tab === k) + '" data-m43t="' + k + '">' + esc(T('st_' + k)) + ' (' + cnt[k] + ')</button>'; }).join('') + '</div>';
    var list = R.rows.filter(function (r) { return S.tab === 'all' || r.st === S.tab; });
    if (!list.length && R.rows.length && S.tab !== 'all') { S.tab = tabs.filter(function (k) { return cnt[k]; })[0]; list = R.rows.filter(function (r) { return S.tab === 'all' || r.st === S.tab; }); }
    var pages = Math.max(1, Math.ceil(list.length / PAGE)); if (S.pg >= pages) S.pg = pages - 1;
    h += '<div id="m43-print"><div class="m43-ph"><b>' + esc(T('p_h', { y: R.fy })) + '</b> ' + esc(T('p_sub', { d: dmy(R.asOn), g: S.gst === 'excl' ? T('g_excl') : T('g_incl') })) + '</div>' +
      (list.length ? '<div class="tbl-wrap"><table class="tbl m43-res"><thead><tr><th>' + esc(T('c_sup')) + '</th><th>' + esc(T('c_bill')) + '</th><th>' + esc(T('c_last')) + '</th><th>' + esc(T('c_paid')) + '</th><th class="n">' + esc(T('c_amt')) + '</th><th>' + esc(T('c_res')) + '</th></tr></thead><tbody>' +
        list.slice(S.pg * PAGE, S.pg * PAGE + PAGE).map(function (r) {
          var amt = r.st === 'dis' || r.st === 'allow' || r.st === 'oldunpaid' ? r.dis : r.piece;
          return '<tr class="st-' + r.st + '"><th scope="row">' + esc(r.sup) + '<br><span class="soft">' + esc(T('z_' + r.size)) + (r.udyam ? ' · ' + esc(r.udyam) : '') + '</span></th>' +
            '<td data-l="' + esc(T('c_bill')) + '">' + esc(r.no || '–') + '<br><span class="soft">' + esc(dmy(r.date)) + (r.acc ? ' · ' + esc(T('acc', { d: dmy(r.acc) })) : '') + '</span></td>' +
            '<td data-l="' + esc(T('c_last')) + '">' + (r.dl ? esc(dmy(r.dl)) + '<br><span class="soft">' + esc(r.agreed ? T('days_ag', { n: r.days }) : T('days_15')) + '</span>' : '–') + '</td>' +
            '<td data-l="' + esc(T('c_paid')) + '">' + (r.paid ? esc(dmy(r.paid)) : esc(T('unpaid'))) + (r.late ? '<br><span class="pill ' + (r.st === 'dis' ? 'bad' : 'warn') + '">' + esc(T('late', { n: r.late })) + '</span>' : '') + '</td>' +
            '<td class="n" data-l="' + esc(T('c_amt')) + '"><b>' + money(amt) + '</b>' + (r.interest ? '<br><span class="soft">' + esc(T('int', { a: money(r.interest) })) + '</span>' : '') + '</td>' +
            '<td data-l="' + esc(T('c_res')) + '">' + esc(r.why || T('st_' + r.st)) + '</td></tr>';
        }).join('') + '</tbody></table></div>' : '<p>' + esc(T('none')) + '</p>') +
      (pages > 1 ? '<p class="row no-print"><button type="button" class="btn sm" data-m43p="-1"' + (S.pg ? '' : ' disabled') + '>' + esc(T('prev')) + '</button> <span>' + esc(T('page', { a: S.pg + 1, b: pages })) + '</span> <button type="button" class="btn sm" data-m43p="1"' + (S.pg < pages - 1 ? '' : ' disabled') + '>' + esc(T('next')) + '</button></p>' : '') +
      '<p class="soft">' + esc(T('rule')) + '</p></div>' +
      (R.notes.length ? '<details class="tbf"><summary>' + esc(T('notes', { n: R.notes.length })) + '</summary><ul class="tbf-probs">' + R.notes.slice(0, 100).map(function (n) { return '<li>' + esc(n.sup + ': ' + n.msg) + '</li>'; }).join('') + '</ul></details>' : '') +
      '<p class="sb-note">' + esc(T('disc')) + '</p>';
    o.innerHTML = h;
    function tile(k, v, lab, cls) { return '<button type="button" class="m43-tile ' + cls + '" data-m43t="' + (k === 'unk' || k === 'int' ? 'all' : k) + '"><span>' + esc(lab) + '</span><b>₹ ' + money(v) + '</b></button>'; }
  }
  /* the Columns box: which column holds which field, for a sheet whose headings were not understood */
  function colsBox(s, i) {
    var L = s.L, heads = s.rows[L.row] || [];
    return '<div class="m43-cols"><p class="soft">' + esc(T('cols_p')) + '</p><label>' + esc(T('headrow')) + ' <input type="number" min="1" max="40" data-m43hr="' + i + '" value="' + (L.row + 1) + '"></label><div class="m43-colgrid">' +
      X.COLS[L.kind].map(function (c) {
        return '<label>' + esc(c.h) + (c.need ? ' *' : '') + ' <select data-m43f="' + i + '" data-k="' + c.k + '"><option value="">' + esc(T('nocol')) + '</option>' +
          heads.map(function (hh, j) { return '<option value="' + j + '"' + (L.map[c.k] === j ? ' selected' : '') + '>' + esc((hh || T('colno', { n: j + 1 })).slice(0, 40)) + '</option>'; }).join('') + '</select></label>';
      }).join('') + '</div><p><button type="button" class="btn sm primary" data-m43ap="' + i + '">' + esc(T('apply')) + '</button></p></div>';
  }

  /* ---------- Excel and the sample files ---------- */
  function dl(blob, name) { var u = URL.createObjectURL(blob), l = document.createElement('a'); l.href = u; l.download = name; document.body.appendChild(l); l.click(); setTimeout(function () { URL.revokeObjectURL(u); l.remove(); }, 1500); }
  function xl(sheets, name) { return NS.loadLazy(['xlsx.js']).then(function () { dl(NS.xlsx.write(sheets), name); }); }
  function sampleSrc() { var s = X.sample(); return [{ name: 'Sample purchase register', kind: 'sheet', rows: s.purchases }, { name: 'Sample payments', kind: 'sheet', rows: s.payments }, { name: 'Sample MSME supplier list', kind: 'sheet', rows: s.suppliers }]; }

  /* ---------- wiring ---------- */
  root.innerHTML = shell();
  var drop = $('.m43-drop', root);
  ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('on'); }); });
  ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('on'); if (ev === 'drop' && e.dataTransfer && e.dataTransfer.files.length) files(e.dataTransfer.files); }); });
  root.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || !root.contains(b)) return;
    var a = b.getAttribute('data-m43');
    if (a === 'sample') { S.sample = true; S.fy = '2025-26'; S.asOn = today() < '2026-06-01' ? '2026-04-30' : today(); add(sampleSrc(), true); }
    else if (a === 'samplexl') { var s = X.sample(); xl([['Purchase register', s.purchases, [24, 12, 12, 16, 14, 14]], ['Payments', s.payments, [12, 24, 12, 14, 12]], ['MSME suppliers', s.suppliers, [24, 12, 24, 16, 16]]], 'sample-msme-check-files.xlsx'); }
    else if (a === 'xl' && S.R) { var co = (S.D.company || ''); xl(X.sheets(S.R, co).map(function (sh) { return sh; }), 'msme-45-day-check-' + S.R.fy + '.xlsx'); }
    else if (a === 'print') { var H = document.documentElement; H.classList.add('m43-printing'); window.addEventListener('afterprint', function off() { H.classList.remove('m43-printing'); window.removeEventListener('afterprint', off); }); window.print(); }
    else if (a === 'clearsup') { EDIT = {}; keep(SKEY, EDIT); run(); }
    else if (b.hasAttribute('data-m43t')) { S.tab = b.getAttribute('data-m43t'); S.pg = 0; draw(); }
    else if (b.hasAttribute('data-m43p')) { S.pg += +b.getAttribute('data-m43p'); draw(); }
    else if (b.hasAttribute('data-m43x')) { S.src.splice(+b.getAttribute('data-m43x'), 1); if (S.src.length) build(); else { S.D = S.R = null; draw(); } }
    else if (b.hasAttribute('data-m43c')) { var src = S.src[+b.getAttribute('data-m43c')]; src.colOpen = !src.colOpen; draw(); }
    else if (b.hasAttribute('data-m43ap')) {
      var i = +b.getAttribute('data-m43ap'), sc = S.src[i], map = {};
      root.querySelectorAll('[data-m43f="' + i + '"]').forEach(function (sel) { if (sel.value !== '') map[sel.getAttribute('data-k')] = +sel.value; });
      sc.L = { kind: sc.L.kind, row: sc.L.row, map: map, heads: sc.rows[sc.L.row] || [] }; sc.L.sig = Tpl.sig(sc.L.heads); sc.colOpen = false;
      var lay = store(LKEY, {}); if (sc.L.sig) { lay[sc.L.sig] = { kind: sc.L.kind, map: map }; keep(LKEY, lay); }
      build();
    }
  });
  root.addEventListener('change', function (e) {
    var el = e.target, a = el.getAttribute('data-m43');
    if (a === 'file') { files(el.files); el.value = ''; return; }
    if (a === 'fy') { S.fy = el.value; run(); return; }
    if (a === 'ason') { if (el.value) { S.asOn = el.value; run(); } return; }
    if (a === 'gst') { S.gst = el.value; run(); return; }
    if (a === 'rate') { S.rate = el.value; run(); return; }
    if (el.hasAttribute('data-m43k')) {
      var sc = S.src[+el.getAttribute('data-m43k')], L = Tpl.matchCols(sc.rows, X.COLS[el.value]) || { row: sc.L.row, map: {}, heads: sc.rows[sc.L.row] || [] };
      sc.L = { kind: el.value, row: L.row, map: L.map, heads: L.heads, sig: Tpl.sig(L.heads || []) }; if (!Object.keys(L.map).length) sc.colOpen = true; build(); return;
    }
    if (el.hasAttribute('data-m43hr')) {
      var s2 = S.src[+el.getAttribute('data-m43hr')], r = Math.max(0, Math.min(s2.rows.length - 1, (+el.value || 1) - 1)), m2 = Tpl.matchCols(s2.rows.slice(r, r + 1), X.COLS[s2.L.kind]);
      s2.L = { kind: s2.L.kind, row: r, map: m2 ? m2.map : {}, heads: s2.rows[r] || [] }; draw(); return;
    }
    if (el.hasAttribute('data-m43s')) {
      var k = el.getAttribute('data-m43s'), f = el.getAttribute('data-f'), v = f === 'trader' ? (el.checked ? 1 : 0) : el.value.trim();
      if (f === 'udyam' && v && !window.NSMsme.udyam(v)) { NS.toast && NS.toast(T('udbad'), 'bad'); return; }
      if (f === 'udyam') v = window.NSMsme.udyam(v);
      if (f === 'ag') v = v === '' ? '' : Math.max(0, Math.min(45, Math.floor(+v || 0)));
      EDIT[k] = EDIT[k] || {}; EDIT[k][f] = v; keep(SKEY, EDIT); run();
    }
  });
  root.addEventListener('input', function (e) {
    if (e.target.getAttribute('data-m43') === 'find') { S.f = e.target.value; clearTimeout(S.ft); S.ft = setTimeout(function () { var pos = e.target.selectionStart; draw(); var n = $('[data-m43="find"]', root); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) {} } }, 250); }
  });
})();
