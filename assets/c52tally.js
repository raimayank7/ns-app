/* audit.niveshsahayak.in, "Tax audit clause 52 from Tally" (18 Dec 2026): a client's Tally export (Masters + Day Book XML, read
   together) -> Form No. 26 clause 52 "Schedule - GST": 52(a) the GSTINs typed by the auditor, 52(b) the year's expenditure split into
   registered / not registered / exempt by NSTallyIn.expenditure (rules written at that function in tallyin.js), costs with no
   supplier kept apart. Files are read in this browser only: nothing is uploaded or saved. Drawn by c52view.js (shared with the App).
   Screen words: English. Designed & Developed by: Nivesh Sahayak (https://www.niveshsahayak.in/) */
(function () {
  'use strict';
  var NS = window.NS, TI = window.NSTallyIn, V = window.NSC52V;
  if (!NS || !TI || !V) return;
  var $ = NS.$, esc = NS.esc, GKEY = 'ns-c52-gstin';
  var root = $('#c52');
  if (!root) {   /* every home page (also translated ones): after the MSME check, else after the kit */
    var after = $('#m43') || $('#au'); if (!after) return;
    root = document.createElement('section'); root.className = 'wrap'; root.id = 'c52'; root.setAttribute('aria-label', 'Tax audit clause 52 from Tally');
    after.parentNode.insertBefore(root, after.nextSibling);
  }
  var S = { files: [], M: null, fy: '', name: '', regs: '', busy: '', err: '', open: {} };
  function saved() { try { return JSON.parse(localStorage.getItem(GKEY) || '{}'); } catch (e) { return {}; } }
  function fyOf(d) { var y = +d.slice(0, 4), mo = +d.slice(5, 7), s = mo >= 4 ? y : y - 1; return s + '-' + String(s + 1).slice(2); }
  function range(fy) { var s = +fy.slice(0, 4); return [s + '-04-01', (s + 1) + '-03-31']; }
  function years(M) {
    var n = {}; M.vouchers.forEach(function (v) { var d = v.f.DATE || ''; if (/^\d{8}$/.test(d)) { var f = fyOf(d.slice(0, 4) + '-' + d.slice(4, 6) + '-' + d.slice(6)); n[f] = (n[f] || 0) + 1; } });
    return Object.keys(n).sort().reverse().map(function (f) { return { fy: f, n: n[f] }; });
  }
  function regList() {
    return String(S.regs || '').toUpperCase().split(/[\s,;]+/).filter(Boolean).map(function (g) { var c = NS.gstinCheck ? NS.gstinCheck(g) : { ok: true }; return { type: 'GSTIN', no: g, bad: !c.ok }; });
  }

  /* all the files go into one reader, in parts of 4 MB with a breath between them (a day book can be hundreds of MB) */
  function readAll(files) {
    var c = TI.collector(), CH = 4 << 20, total = files.reduce(function (s, f) { return s + f.size; }, 0), done = 0, i = 0;
    return new Promise(function (ok, bad) {
      function next() {
        if (i >= files.length) { ok(c.M); return; }
        var f = files[i], at = 0;
        (function part() {
          if (at >= f.size) { c.end(); i++; next(); return; }
          f.slice(at, at + CH).arrayBuffer().then(function (b) {
            c.feed(new Uint8Array(b)); done += b.byteLength; at += CH;
            S.busy = 'Reading ' + f.name + ': ' + Math.min(99, Math.round(100 * Math.min(done, total) / total)) + '%'; draw(); setTimeout(part, 0);
          }, bad);
        })();
      }
      next();
    });
  }
  function take(list) {
    var files = [].slice.call(list || []).filter(function (f) { return /\.xml$/i.test(f.name); });
    if (!files.length) { S.err = 'Choose the XML files Tally exported (Masters and Day Book).'; draw(); return; }
    S.files = files.map(function (f) { return f.name + ' (' + (f.size / 1048576).toFixed(1) + ' MB)'; }); S.err = ''; S.M = null;
    readAll(files).then(function (M) {
      S.busy = ''; S.M = M;
      if (!M.vouchers.length) { S.err = 'No vouchers found. Export the Day Book (Display More Reports > Day Book, the full year, then Export as XML) together with the Masters.'; draw(); return; }
      var ys = years(M); S.fy = ys[0].fy; S.name = M.company || S.name;
      var g = saved()[S.name.toLowerCase()]; if (g && !S.regs) S.regs = g;
      draw();
    }, function () { S.busy = ''; S.err = 'This file could not be read. Export it again from Tally as XML.'; draw(); });
  }
  function result() {
    var r = range(S.fy), R = TI.expenditure(S.M, r[0], r[1]);
    R.fy = S.fy; R.name = S.name || 'Business'; R.regs = regList().filter(function (x) { return !x.bad; }).map(function (x) { return { type: x.type, no: x.no }; });
    return R;
  }
  function draw() {
    var h = '<h2>Tax audit clause 52 from a Tally file</h2>' +
      '<p>The GST part of the tax audit report (Form No. 26, clause 52, which replaced clause 44 of the old Form 3CD) for a client whose books are in Tally. ' +
      'In Tally export the <b>Masters</b> and the year\'s <b>Day Book</b> as XML and choose both here. The files are read in this browser only; nothing is uploaded or saved.</p>' +
      '<div class="tbf-drop c52-drop" data-c52drop><p>Drop the Tally XML files here</p><div class="row"><label class="btn primary">Choose files<input type="file" multiple accept=".xml" data-c52file hidden></label></div>' +
      '<p class="soft">Also works with "Export to Tally" files from Marg, Vyapar, myBillBook, Swipe, Zoho Invoice and others.</p></div>';
    if (S.files.length) h += '<p class="soft">' + S.files.map(esc).join(', ') + '</p>';
    if (S.busy) h += '<p class="note" role="status">' + esc(S.busy) + '</p>';
    if (S.err) h += '<p class="note" role="alert">' + esc(S.err) + '</p>';
    if (S.M && !S.busy && S.fy) {
      var ys = years(S.M), regs = regList(), R = result();
      h += '<div class="row no-print c52-set"><label>Tax year <select data-c52fy>' + ys.map(function (y) { return '<option value="' + y.fy + '"' + (y.fy === S.fy ? ' selected' : '') + '>' + esc(y.fy) + ' (' + y.n + ' vouchers)</option>'; }).join('') + '</select></label>' +
        '<label>Business name <input data-c52name value="' + esc(S.name) + '"></label>' +
        '<label>GSTIN(s) for 52(a) <input data-c52regs value="' + esc(S.regs) + '" placeholder="03ABCDE1234F1Z5" autocomplete="off"></label>' +
        '<button type="button" class="btn" data-c52xl>Excel</button> <button type="button" class="btn" data-c52print>Print / PDF</button></div>';
      var bad = regs.filter(function (x) { return x.bad; }); if (bad.length) h += '<p class="note">Not a valid GSTIN: ' + bad.map(function (x) { return esc(x.no); }).join(', ') + '</p>';
      h += '<p class="soft no-print">' + R.read + ' vouchers of the year touch a purchase, expense or fixed asset ledger' + (R.left ? '; ' + R.left + ' cancelled or optional ones are left out' : '') + '.</p>';
      h += V.sheet(R, { open: S.open, regsNote: 'Type the GSTIN of this business (and its other registrations under the same PAN) above.', whoSays: 'A supplier counts as registered when its ledger in Tally has GST registration type Regular or Composition, or a GSTIN; exempt is what Tally marks Exempt or Nil Rated on the stock item or expense ledger.' });
    }
    root.innerHTML = h;
  }
  root.addEventListener('change', function (e) {
    var t = e.target;
    if (t.matches('[data-c52file]')) take(t.files);
    else if (t.matches('[data-c52fy]')) { S.fy = t.value; draw(); }
    else if (t.matches('[data-c52name], [data-c52regs]')) {
      if (t.matches('[data-c52name]')) S.name = t.value.trim(); else S.regs = t.value;
      var all = saved(); if (S.name) { all[S.name.toLowerCase()] = S.regs; try { localStorage.setItem(GKEY, JSON.stringify(all)); } catch (x) {} }
      draw();
    }
  });
  root.addEventListener('toggle', function (e) { var d = e.target; if (d.matches && d.matches('[data-c52g]')) S.open[d.getAttribute('data-c52g')] = d.open; }, true);
  root.addEventListener('click', function (e) {
    var t = e.target.closest('button'); if (!t) return;
    if (t.matches('[data-c52print]')) window.print();
    else if (t.matches('[data-c52xl]')) {
      var R = result(), sh = V.excelRows(R).map(function (s) { return [s.name, s.rows]; });
      NS.loadLazy(['xlsx.js']).then(function () {
        var b = NS.xlsx.write(sh), u = URL.createObjectURL(b), l = document.createElement('a'); l.href = u; l.download = V.fileName(R); document.body.appendChild(l); l.click();
        setTimeout(function () { URL.revokeObjectURL(u); l.remove(); }, 1500);
      });
    }
  });
  root.addEventListener('dragover', function (e) { if (e.target.closest('[data-c52drop]')) { e.preventDefault(); e.target.closest('[data-c52drop]').classList.add('on'); } });
  root.addEventListener('dragleave', function (e) { var d = e.target.closest('[data-c52drop]'); if (d) d.classList.remove('on'); });
  root.addEventListener('drop', function (e) { if (e.target.closest('[data-c52drop]')) { e.preventDefault(); take(e.dataTransfer.files); } });
  draw();
  window.NSC52Tally = { take: take, state: S };   /* for tests */
})();
