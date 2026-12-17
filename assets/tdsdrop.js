/* tds.niveshsahayak.in, "Bring your own file" (28 Nov 2026): drop a payments sheet (Excel / CSV, any headings) or a Tally XML day book and
   get, without typing: the TDS due on every row (rate for the section and the date, higher rate for a missing or wrong PAN, thresholds per
   party per year), what was short or late, interest, a challan summary by month and section, and the quarterly statement (Form No. 140,
   old 26Q) in the department's layout. Everything stays in the browser. Working: tdsfile.js (NSTdsFile) on the rules of tdscore.js
   (NSTds); reading: tplcore.js (NSTpl.pick 'tds'), tallyin.js, SheetJS (engine/vendor, offline). Screen words: NS.t('tx.*').
   Designed & Developed by: Nivesh Sahayak (https://www.niveshsahayak.in/) */
(function () {
  'use strict';
  var NS = window.NS, F = window.NSTdsFile, T = window.NSTds, TP = window.NSTpl, TI = window.NSTallyIn;
  var root = document.getElementById('tx');
  if (!NS || !F || !T || !TP || !root) return;
  var esc = NS.esc, t = function (k, v) { return NS.t('tx.' + k, v); };
  var XLJS = '/assets/vendor/xlsx-0.20.3.full.min.js';
  var ST = { srcs: [], res: null, page: 0, only: 'all', cols: -1 }, PER = 100;
  var LKEY = 'ns-tdsf-layouts', WKEY = 'ns-tdsf-who';
  function saved() { try { return JSON.parse(localStorage.getItem(LKEY) || '{}'); } catch (e) { return {}; } }
  function remember(sig, map) { try { var L = saved(); L[sig] = { map: map, at: Date.now() }; var k = Object.keys(L); if (k.length > 40) delete L[k.sort(function (a, b) { return L[a].at - L[b].at; })[0]]; localStorage.setItem(LKEY, JSON.stringify(L)); } catch (e) {} }
  function m(v) { return NS.money ? NS.money(v, false) : String(v); }
  function d(s) { return s ? (NS.fmtDate ? NS.fmtDate(s) : s) : ''; }
  var out = root.querySelector('#tx-out'), file = root.querySelector('#tx-file'), drop = root.querySelector('.tx-drop');

  /* ---------- reading the files ---------- */
  function readOne(f) {
    var name = f.name || 'file';
    return f.arrayBuffer().then(function (buf) {
      var b = new Uint8Array(buf);
      var head = new TextDecoder(b[0] === 0xFF && b[1] === 0xFE ? 'utf-16le' : 'utf-8').decode(b.subarray(0, 4000));
      if (/\.xml$/i.test(name) || /<ENVELOPE|<TALLYMESSAGE/i.test(head)) {
        if (!TI) throw new Error('tally');
        var M = TI.collect([b]), r = F.fromTally(M);
        return [{ name: name, kind: 'tally', rows: r.rows, info: r }];
      }
      var csv = /\.(csv|txt)$/i.test(name) || !(b[0] === 0x50 && b[1] === 0x4B) && !(b[0] === 0xD0 && b[1] === 0xCF);
      return NS.loadJs(XLJS, '').then(function () {
        var X = window.XLSX, wb = csv ? X.read(new TextDecoder().decode(buf), { type: 'string', raw: true }) : X.read(buf, { type: 'array', cellDates: false });
        return wb.SheetNames.map(function (n) {
          var rows = X.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' }).map(function (r) { return r.map(function (c) { return c == null ? '' : String(c).trim(); }); }).filter(function (r) { return r.some(Boolean); });
          return { name: csv ? name : name + ' · ' + n, kind: 'sheet', raw: rows };
        });
      }, function () {   /* no SheetJS (offline before the first visit): the small reader for .xlsx and .csv */
        return NS.loadLazy(['xlsx.js']).then(function () { return NS.xlsx.read(f); }).then(function (rows) { return [{ name: name, kind: 'sheet', raw: rows }]; });
      });
    });
  }
  function take(files) {
    files = [].slice.call(files || []); if (!files.length) return;
    out.innerHTML = '<p class="soft" role="status">' + esc(t('reading')) + '</p>';
    var all = [];
    files.reduce(function (p, f) { return p.then(function () { return readOne(f).then(function (list) { all = all.concat(list); }, function (e) { all.push({ name: f.name, kind: 'bad', why: e && e.message === 'xls' ? t('noxls') : t('noread') }); }); }); }, Promise.resolve())
      .then(function () { ST.srcs = all.map(prep); ST.page = 0; ST.cols = -1; run(); });
  }
  function prep(s) {
    if (s.kind !== 'sheet') return s;
    s.L = TP.pick('tds', s.raw, saved());
    if (!s.L || s.raw.length < 2) { s.kind = 'unused'; return s; }
    return s;
  }
  function rowsOf(s) { return s.kind === 'tally' ? s.rows : s.kind === 'sheet' && !s.L.missing.length ? F.fromSheet(s.raw, s.L, s.name) : []; }
  function run() {
    var rows = []; ST.srcs.forEach(function (s) { rows = rows.concat(rowsOf(s)); });
    ST.res = rows.length ? F.check(rows) : null;
    draw();
    /* byof3-form16: the TDS certificates part (tdscertui.js) makes Form No. 131 drafts from this check */
    try { document.dispatchEvent(new CustomEvent('tx-res', { detail: ST.res })); } catch (e) {}
  }

  /* ---------- drawing ---------- */
  function secName(id) { var s = T.sec(id); return s ? s[6] + ' (old ' + s[1] + ')' : ''; }
  function probs(r) { return r.errs.concat(r.warns).filter(function (w) { return w !== 'oldact' || r.errs.length; }); }
  function draw() {
    var h = '<h3 class="tx-st"><span>2</span>' + esc(t('s2')) + '</h3>';
    ST.srcs.forEach(function (s, i) {
      h += '<div class="tx-src card"><b>' + esc(s.name) + '</b> ';
      if (s.kind === 'bad') h += '<span class="pill warn">' + esc(s.why) + '</span>';
      else if (s.kind === 'unused') h += '<span class="soft">' + esc(t('unused')) + '</span>';
      else if (s.kind === 'tally') h += '<span class="soft">' + esc(t('fromtally', { n: s.rows.length, p: s.info.payments })) + '</span>' + (s.rows.length ? '' : '<p class="callout">' + esc(t('notdsled')) + '</p>');
      else {
        var miss = s.L.missing;
        h += '<span class="soft">' + esc(t('read', { n: s.raw.length - s.L.row - 1, r: s.L.row + 1 })) + (s.L.remembered ? ' · ' + esc(t('remembered')) : '') + '</span>' +
          '<div class="tx-chips">' + TP.SETS.tds.cols.filter(function (c) { return c.k in s.L.map; }).map(function (c) { return '<span class="chip"><b>' + esc(t('f.' + c.k)) + '</b> ← ' + esc(s.L.heads[s.L.map[c.k]] || '') + '</span>'; }).join('') + '</div>' +
          (miss.length ? '<p class="callout">' + esc(t('missing', { f: miss.map(function (k) { return t('f.' + k); }).join(', ') })) + '</p>' : '') +
          '<button type="button" class="btn sm" data-txcols="' + i + '">' + esc(t('cols')) + '</button>' + (ST.cols === i ? colsBox(s, i) : '');
      }
      h += '</div>';
    });
    var R = ST.res;
    if (!R) { out.innerHTML = h + '<p class="soft">' + esc(t('nothing')) + '</p>'; return; }
    if (R.bad.length) h += '<div class="card tx-bad"><h4>' + esc(t('skipped', { n: R.bad.length })) + '</h4><ul>' + R.bad.slice(0, 200).map(function (r) { return '<li>' + esc(r.sheet + ' · ' + t('row', { n: r.r }) + ' · ' + (r.party || '—') + ': ' + r.errs.map(function (w) { return t('p.' + w); }).join('; ')) + '</li>'; }).join('') + '</ul>' + (R.bad.length > 200 ? '<p class="soft">' + esc(t('more', { n: R.bad.length - 200 })) + '</p>' : '') + '</div>';
    var X = R.totals;
    h += '<h3 class="tx-st"><span>3</span>' + esc(t('s3')) + '</h3>' +
      '<div class="g1-tiles"><div><span>' + esc(t('k.rows')) + '</span><b>' + X.good + '</b></div><div class="hi"><span>' + esc(t('k.due')) + '</span><b>' + m(X.due) + '</b></div>' +
      '<div><span>' + esc(t('k.ded')) + '</span><b>' + m(X.deducted) + '</b></div><div><span>' + esc(t('k.short')) + '</span><b>' + m(X.short) + '</b></div><div><span>' + esc(t('k.int')) + '</span><b>' + m(X.interest) + '</b></div><div><span>' + esc(t('k.probs')) + '</span><b>' + X.problems + '</b></div></div>' +
      (X.unknownTds ? '<p class="callout">' + esc(t('notds', { n: X.unknownTds })) + '</p>' : '');
    /* problems first */
    var P = R.good.filter(function (r) { return probs(r).length; });
    if (P.length) h += '<div class="card tx-probs"><h4>' + esc(t('probsh', { n: P.length })) + '</h4><ul>' + P.slice(0, 60).map(function (r) { return '<li><b>' + esc(r.party) + '</b> · ' + esc(d(r.date)) + ' · ' + m(r.amt) + ': ' + esc(probs(r).map(function (w) { return t('p.' + w); }).join('; ')) + '</li>'; }).join('') + '</ul>' + (P.length > 60 ? '<p class="soft">' + esc(t('morebelow', { n: P.length - 60 })) + '</p>' : '') + '</div>';
    /* every row, a page at a time */
    var L = ST.only === 'bad' ? P : R.good, pages = Math.max(1, Math.ceil(L.length / PER)); if (ST.page >= pages) ST.page = pages - 1;
    var pg = L.slice(ST.page * PER, ST.page * PER + PER);
    h += '<div class="g1-sh"><h4>' + esc(t('rowsh')) + '</h4><label>' + esc(t('show')) + ' <select id="tx-only"><option value="all"' + (ST.only === 'all' ? ' selected' : '') + '>' + esc(t('all')) + '</option><option value="bad"' + (ST.only === 'bad' ? ' selected' : '') + '>' + esc(t('onlybad')) + '</option></select></label></div>' +
      '<div class="g1-tw"><table class="g1-t"><thead><tr><th>' + esc(t('c.row')) + '</th><th>' + esc(t('f.party')) + '</th><th>PAN</th><th>' + esc(t('f.sec')) + '</th><th>' + esc(t('c.date')) + '</th><th class="n">' + esc(t('c.amt')) + '</th><th class="n">' + esc(t('c.due')) + '</th><th class="n">' + esc(t('c.rate')) + '</th><th class="n">' + esc(t('c.ded')) + '</th><th>' + esc(t('c.dep')) + '</th><th>' + esc(t('c.paid')) + '</th><th class="n">' + esc(t('c.int')) + '</th></tr></thead><tbody>' +
      pg.map(function (r) { var bad = probs(r).length; return '<tr' + (bad ? ' class="tx-warn"' : '') + '><td>' + esc(String(r.r)) + '</td><th scope="row">' + esc(r.party) + (r.catchup ? ' <small class="soft">' + esc(t('catch')) + '</small>' : '') + '</th><td dir="ltr">' + esc(r.pan || '—') + '</td><td>' + esc(secName(r.sec)) + '</td><td>' + esc(d(r.date)) + '</td><td class="n">' + m(r.amt) + '</td><td class="n"><b>' + m(r.due) + '</b></td><td class="n">' + (r.dueRate ? r.dueRate + '%' : '—') + '</td><td class="n">' + (r.known ? m(r.deducted) : r.due > 0 ? '<span class="soft">' + esc(t('nottold')) + '</span>' : '—') + '</td><td>' + esc(d(r.depDue)) + '</td><td>' + (r.chdate ? '<span class="pill' + (r.late ? ' warn' : ' ok') + '">' + esc(d(r.chdate)) + '</span>' : r.deducted > 0 ? '<span class="pill warn">' + esc(t('unpaid')) + '</span>' : '') + '</td><td class="n">' + (r.interest ? m(r.interest) : '') + '</td></tr>'; }).join('') +
      '</tbody></table></div>' + (pages > 1 ? '<p class="tx-pager"><button type="button" class="btn sm" data-txpg="-1"' + (ST.page ? '' : ' disabled') + '>‹</button> ' + esc(t('page', { a: ST.page + 1, n: pages })) + ' <button type="button" class="btn sm" data-txpg="1"' + (ST.page < pages - 1 ? '' : ' disabled') + '>›</button></p>' : '');
    /* challans */
    var C = F.challans(R);
    h += '<h4>' + esc(t('chh')) + '</h4><p class="soft">' + esc(t('chlead')) + '</p><div class="g1-tw"><table class="g1-t"><thead><tr><th>' + esc(t('c.mon')) + '</th><th>' + esc(t('f.sec')) + '</th><th class="n">' + esc(t('c.n')) + '</th><th class="n">' + esc(t('c.due')) + '</th><th class="n">' + esc(t('c.ded')) + '</th><th>' + esc(t('c.dep')) + '</th><th class="n">' + esc(t('c.paidamt')) + '</th><th class="n">' + esc(t('c.unpaid')) + '</th><th>' + esc(t('c.ch')) + '</th></tr></thead><tbody>' +
      C.map(function (c) { return '<tr' + (c.unpaid || c.late ? ' class="tx-warn"' : '') + '><td>' + esc(mon(c.ym)) + '</td><td>' + esc(secName(c.sec)) + '</td><td class="n">' + c.n + '</td><td class="n">' + m(c.due) + '</td><td class="n">' + m(c.deducted) + '</td><td>' + esc(d(c.depDue)) + '</td><td class="n">' + m(c.paid) + '</td><td class="n">' + (c.unpaid ? '<b>' + m(c.unpaid) + '</b>' : '') + '</td><td>' + esc(c.list.map(function (x) { return [x.bsr, x.serial, d(x.date)].filter(Boolean).join(' / '); }).join(', ')) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    /* the statement */
    var fys = {}; R.good.forEach(function (r) { if (r.deducted > 0) fys[T.fy(r.dedOn).from.slice(0, 4)] = 1; });
    var ys = Object.keys(fys).sort().reverse(), W = who(), qs = {}; R.good.forEach(function (r) { if (r.deducted > 0) qs[T.fy(r.dedOn).from.slice(0, 4) + 'q' + T.quarterOf(r.dedOn)] = 1; });
    var fy0 = ST.fy && fys[ST.fy] ? ST.fy : ys[0] || '', q0 = ST.q || (function () { for (var q = 4; q >= 1; q--) if (qs[fy0 + 'q' + q]) return q; return 1; })();
    ST.fy = fy0; ST.q = q0;
    h += '<h3 class="tx-st"><span>4</span>' + esc(t('s4')) + '</h3><div class="g1-ctl tx-who">' +
      '<div class="f"><label for="tx-fy">' + esc(t('fy')) + '</label><select id="tx-fy">' + ys.map(function (y) { return '<option value="' + y + '"' + (y === fy0 ? ' selected' : '') + '>' + y + '-' + String(+y + 1).slice(2) + '</option>'; }).join('') + '</select></div>' +
      '<div class="f"><label for="tx-q">' + esc(t('q')) + '</label><select id="tx-q">' + [1, 2, 3, 4].map(function (q) { return '<option value="' + q + '"' + (q === +q0 ? ' selected' : '') + '>Q' + q + (qs[fy0 + 'q' + q] ? '' : ' (' + esc(t('empty')) + ')') + '</option>'; }).join('') + '</select></div>' +
      '<div class="f"><label for="tx-name">' + esc(t('dname')) + '</label><input id="tx-name" value="' + esc(W.name || '') + '" autocomplete="organization"></div>' +
      '<div class="f"><label for="tx-tan">TAN</label><input id="tx-tan" dir="ltr" maxlength="10" value="' + esc(W.tan || '') + '" placeholder="DELS12345F"></div>' +
      '<div class="f"><label for="tx-pan">' + esc(t('dpan')) + '</label><input id="tx-pan" dir="ltr" maxlength="10" value="' + esc(W.pan || '') + '"></div></div>' +
      '<p class="soft">' + esc(t('stlead')) + '</p><div class="g1-files"><div class="row"><button type="button" class="btn primary" data-tx="stmt" data-ic="download">' + esc(t('dl.stmt')) + '</button><button type="button" class="btn" data-tx="check" data-ic="download">' + esc(t('dl.check')) + '</button><button type="button" class="btn" data-tx="csv">' + esc(t('dl.csv')) + '</button></div></div>' +
      '<p class="soft">' + esc(t('rules')) + '</p>';
    out.innerHTML = h;
  }
  function mon(ym) { var x = new Date(ym + '-01T00:00:00'); return x.toLocaleString('en-IN', { month: 'short', year: 'numeric' }); }
  function who() { try { return JSON.parse(localStorage.getItem(WKEY) || '{}'); } catch (e) { return {}; } }
  function colsBox(s, i) {
    var opts = function (k) { return '<option value="">' + esc(t('notin')) + '</option>' + s.L.heads.map(function (hd, j) { return hd ? '<option value="' + j + '"' + (s.L.map[k] === j ? ' selected' : '') + '>' + esc(hd) + '</option>' : ''; }).join(''); };
    var hr = '<option value="">—</option>'; for (var r = 0; r < Math.min(15, s.raw.length); r++) hr += '<option value="' + r + '"' + (r === s.L.row ? ' selected' : '') + '>' + esc(t('row', { n: r + 1 }) + ': ' + s.raw[r].slice(0, 4).join(' | ')) + '</option>';
    return '<div class="tx-cols g1-ctl" data-txbox="' + i + '"><div class="f"><label for="tx-hr">' + esc(t('hrow')) + '</label><select id="tx-hr" data-txhr="' + i + '">' + hr + '</select></div>' +
      TP.SETS.tds.cols.map(function (c) { return '<div class="f"><label for="tx-c-' + c.k + '">' + esc(t('f.' + c.k)) + (c.need ? ' *' : '') + '</label><select id="tx-c-' + c.k + '" data-txf="' + c.k + '">' + opts(c.k) + '</select></div>'; }).join('') +
      '<div class="row"><button type="button" class="btn primary sm" data-txuse="' + i + '">' + esc(t('use')) + '</button></div></div>';
  }

  /* ---------- downloads ---------- */
  function saveWho() { var w = { name: (root.querySelector('#tx-name') || {}).value || '', tan: ((root.querySelector('#tx-tan') || {}).value || '').toUpperCase().trim(), pan: ((root.querySelector('#tx-pan') || {}).value || '').toUpperCase().trim() }; try { localStorage.setItem(WKEY, JSON.stringify(w)); } catch (e) {} return w; }
  function xl(sheets, fn) { NS.loadLazy(['xlsx.js']).then(function () { NS.saveFile(NS.xlsx.write(sheets), fn); NS.toast(t('saved', { f: fn })); }, function () { NS.toast(t('noxl'), 'bad'); }); }
  function dl(what) {
    var R = ST.res; if (!R) return;
    if (what === 'check') return xl([['TDS check', F.sheet(R)], ['Challans by month', [['Month', 'Section', 'Rows', 'TDS due', 'TDS deducted', 'Deposit by', 'Paid', 'Not paid', 'Challans']].concat(F.challans(R).map(function (c) { return [c.ym, secName(c.sec), c.n, c.due, c.deducted, c.depDue, c.paid, c.unpaid, c.list.map(function (x) { return [x.bsr, x.serial, x.date].filter(Boolean).join(' / '); }).join(', ')]; }))]], 'TDS check.xlsx');
    if (what === 'csv') { var rows = F.sheet(R), text = rows.map(function (r) { return r.map(function (c) { c = String(c == null ? '' : c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\r\n'); NS.saveFile(new Blob(['﻿' + text], { type: 'text/csv' }), 'TDS check.csv'); return; }
    var w = saveWho(), st = F.statement(R, ST.fy, +ST.q, w);
    if (!st.count) { NS.toast(t('noq'), 'bad'); return; }
    if (w.tan && !F.TAN.test(w.tan)) NS.toast(t('badtan'), 'bad');
    xl(st.sheets, 'TDS Form 140 ' + ST.fy + '-' + String(+ST.fy + 1).slice(2) + ' Q' + ST.q + '.xlsx');
  }

  /* ---------- sample files (made up) ---------- */
  var SAMPLE = 'Sample: Sharma Traders TDS working 2026-27,,,,,,,,\n,,,,,,,,\nName of Deductee,PAN No.,Nature of Payment,Date of Payment,Amount Paid,TDS Amt,BSR,Challan No,Date of Deposit\n' +
    'Sample Ravi Builders,ABCPR1234K,194C,10-04-2026,"25,000",,,,\nSample Ravi Builders,ABCPR1234K,194C,15-06-2026,"40,000",400,0510308,00011,07-07-2026\nSample Ravi Builders,ABCPR1234K,194C,20-07-2026,"50,000",500,0510308,00012,15-08-2026\n' +
    'Sample Mehta and Co (CA),AAFFM5678L,Professional fees 194J,05-05-2026,"60,000","6,000",0510308,00010,07-06-2026\nSample Gupta Estates,,Rent 194I,01-08-2026,"60,000","6,000",,,\n' +
    'Sample Kapoor Transport,AAFFK2222B,393(1) Sl. 6(i),12-08-2026,"1,20,000","2,400",0510308,00014,05-09-2026\nSample Big Supplies Ltd,AAACB9999Q,194Q,30-09-2026,"60,00,000","1,000",0510308,00015,05-10-2026\n' +
    'Sample Neha Sharma (partner),ABCPN1111M,194T,30-09-2026,"25,000","2,500",0510308,00015,05-10-2026\nSample Arora Commission Agents,ABCPA2222H,194H,18-09-2026,"30,000",600,0510308,00015,05-10-2026\nSample bad row,ABCPX0000Z,194C,31-02-2026,"5,000",,,,\n';
  var SAMPLEX = '<ENVELOPE><BODY><IMPORTDATA><REQUESTDATA><TALLYMESSAGE><GROUP NAME="Sundry Creditors"><PARENT>Primary</PARENT></GROUP></TALLYMESSAGE>' +
    '<TALLYMESSAGE><LEDGER NAME="Sample Singh Repairs"><PARENT>Sundry Creditors</PARENT><INCOMETAXNUMBER>ABCPS3333J</INCOMETAXNUMBER></LEDGER></TALLYMESSAGE><TALLYMESSAGE><LEDGER NAME="Repairs and Maintenance"><PARENT>Indirect Expenses</PARENT></LEDGER></TALLYMESSAGE>' +
    '<TALLYMESSAGE><LEDGER NAME="TDS on Contract 194C"><PARENT>Duties &amp; Taxes</PARENT></LEDGER></TALLYMESSAGE><TALLYMESSAGE><LEDGER NAME="HDFC Bank"><PARENT>Bank Accounts</PARENT></LEDGER></TALLYMESSAGE>' +
    '<TALLYMESSAGE><VOUCHER><DATE>20260710</DATE><VOUCHERTYPENAME>Journal</VOUCHERTYPENAME><VOUCHERNUMBER>12</VOUCHERNUMBER><ALLLEDGERENTRIES.LIST><LEDGERNAME>Repairs and Maintenance</LEDGERNAME><AMOUNT>-45000.00</AMOUNT></ALLLEDGERENTRIES.LIST><ALLLEDGERENTRIES.LIST><LEDGERNAME>Sample Singh Repairs</LEDGERNAME><AMOUNT>44550.00</AMOUNT></ALLLEDGERENTRIES.LIST><ALLLEDGERENTRIES.LIST><LEDGERNAME>TDS on Contract 194C</LEDGERNAME><AMOUNT>450.00</AMOUNT></ALLLEDGERENTRIES.LIST></VOUCHER></TALLYMESSAGE>' +
    '<TALLYMESSAGE><VOUCHER><DATE>20260806</DATE><VOUCHERTYPENAME>Payment</VOUCHERTYPENAME><VOUCHERNUMBER>31</VOUCHERNUMBER><ALLLEDGERENTRIES.LIST><LEDGERNAME>TDS on Contract 194C</LEDGERNAME><AMOUNT>-450.00</AMOUNT></ALLLEDGERENTRIES.LIST><ALLLEDGERENTRIES.LIST><LEDGERNAME>HDFC Bank</LEDGERNAME><AMOUNT>450.00</AMOUNT></ALLLEDGERENTRIES.LIST></VOUCHER></TALLYMESSAGE>' +
    '</REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>';
  function sample() {
    var enc = new TextEncoder();
    take([new File([enc.encode(SAMPLE)], 'Sample payments (made up).csv', { type: 'text/csv' }), new File([enc.encode(SAMPLEX)], 'Sample Tally day book (made up).xml', { type: 'text/xml' })]);
  }

  window.NSTdsDrop = { res: function () { return ST.res; }, take: function (f) { take(f); }, sample: function () { sample(); }, who: who };   /* byof3-form16 */

  /* ---------- wiring ---------- */
  file.addEventListener('change', function () { take(file.files); file.value = ''; });
  ['dragenter', 'dragover'].forEach(function (e) { drop.addEventListener(e, function (ev) { ev.preventDefault(); drop.classList.add('on'); }); });
  ['dragleave', 'drop'].forEach(function (e) { drop.addEventListener(e, function (ev) { ev.preventDefault(); drop.classList.remove('on'); if (e === 'drop' && ev.dataTransfer) take(ev.dataTransfer.files); }); });
  root.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.tx === 'sample') return sample();
    if (b.dataset.tx === 'pick') return file.click();
    if (b.dataset.tx === 'blank') return xl(F.blank(), 'TDS payments sheet.xlsx');
    if (b.dataset.tx) return dl(b.dataset.tx);
    if (b.hasAttribute('data-txcols')) { var i = +b.dataset.txcols; ST.cols = ST.cols === i ? -1 : i; draw(); var x = out.querySelector('[data-txbox]'); if (x) x.scrollIntoView({ block: 'nearest' }); return; }
    if (b.hasAttribute('data-txpg')) { ST.page += +b.dataset.txpg; draw(); var tb = out.querySelector('.g1-tw'); if (tb) tb.scrollIntoView({ block: 'start' }); return; }
    if (b.hasAttribute('data-txuse')) {
      var s = ST.srcs[+b.dataset.txuse], box = out.querySelector('[data-txbox]'), map = {};
      [].forEach.call(box.querySelectorAll('[data-txf]'), function (sel) { if (sel.value !== '') map[sel.dataset.txf] = +sel.value; });
      s.L = Object.assign({}, s.L, { map: map, missing: TP.SETS.tds.cols.filter(function (c) { return c.need && !(c.k in map); }).map(function (c) { return c.k; }), remembered: false });
      if (!s.L.missing.length) remember(s.L.sig, map);
      ST.cols = -1; run();
    }
  });
  root.addEventListener('change', function (e) {
    var el = e.target;
    if (el.id === 'tx-only') { ST.only = el.value; ST.page = 0; draw(); }
    else if (el.id === 'tx-fy') { ST.fy = el.value; ST.q = 0; draw(); }
    else if (el.id === 'tx-q') { ST.q = +el.value; }
    else if (el.hasAttribute('data-txhr')) { var s = ST.srcs[+el.dataset.txhr], r = +el.value; if (el.value === '') return; var heads = s.raw[r] || []; s.L = { row: r, heads: heads, sig: TP.sig(heads), map: {}, missing: [] }; heads.forEach(function (h, j) { var f = TP.fieldIn(TP.SETS.tds.cols, h); if (f && !(f in s.L.map)) s.L.map[f] = j; }); s.L.missing = TP.SETS.tds.cols.filter(function (c) { return c.need && !(c.k in s.L.map); }).map(function (c) { return c.k; }); draw(); }
    else if (/^tx-(name|tan|pan)$/.test(el.id)) saveWho();
  });
  document.addEventListener('ns-lang', function () { if (ST.srcs.length) draw(); });
})();
