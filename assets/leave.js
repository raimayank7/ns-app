/* Leave balance calculator, the screen (hr.niveshsahayak.in/leave-balance/, <section id="hrleave">; screen words NS.t('hrx.*')).
   One employee, one leave year: leave types and how they build up, the opening balance, days worked, leave taken -> the balance,
   what carries forward, what lapses and what is paid out on leaving. A printable leave statement (A4, English).
   Saved statements: data home meta 'hr-leave' = [{ id, name, at, input }] (newest first, at most 200). Typing in progress: localStorage
   ns-hrleave. Employees from NSStaff (shared list). The sums: leavecore.js (NSLeave).
   Designed & Developed by: Nivesh Sahayak (https://www.niveshsahayak.in/) */
(function () {
  'use strict';
  var NS = window.NS, LV = window.NSLeave;
  if (!NS || !LV) return;
  var root = document.getElementById('hrleave');
  if (!root) return;
  var $ = NS.$, esc = NS.esc;
  function T(k, v) { return NS.t('hrx.' + k, v); }
  var KEY = 'ns-hrleave', MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function today() { return NS.today ? NS.today() : new Date().toISOString().slice(0, 10); }
  function fresh() { return { emp: { name: '', code: '', desig: '' }, bizName: '', month: 4, start: LV.yearStart(today(), 4), asOf: today(), doj: '', worked: '', leaving: false, dayPay: '', types: JSON.parse(JSON.stringify(LV.TYPES)), taken: [], sid: '' }; }
  function load() { var o = null; try { o = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {} return Object.assign(fresh(), o || {}); }
  function store(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function num(x) { return Number(x || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 }); }
  var MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function fd(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? +m[3] + ' ' + MO[+m[2] - 1] + ' ' + m[1] : ''; }
  function saveBlob(blob, name) { var a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); }
  var ACC = ['y', 'm', 'w20'];

  function shell() {
    var yr = +today().slice(0, 4), years = []; for (var y = yr + 1; y >= yr - 5; y--) years.push(y);
    return '<div class="hx-grid"><div class="hx-ctl">' +
      '<div class="card"><h3>' + esc(T('lv.emp')) + '</h3><datalist id="lv-emps"></datalist><div class="fg">' +
      '<div class="f wide"><label for="lv-name">' + esc(T('f.name')) + '</label><input id="lv-name" data-v="emp.name" list="lv-emps" autocomplete="off"></div>' +
      '<div class="f"><label for="lv-code">' + esc(T('f.code')) + '</label><input id="lv-code" data-v="emp.code" autocomplete="off"></div>' +
      '<div class="f"><label for="lv-desig">' + esc(T('f.desig')) + '</label><input id="lv-desig" data-v="emp.desig" autocomplete="off"></div>' +
      '<div class="f wide"><label for="lv-biz">' + esc(T('bname')) + '</label><input id="lv-biz" data-v="bizName" list="lv-bizs" autocomplete="off"><datalist id="lv-bizs"></datalist></div></div></div>' +
      '<div class="card"><h3>' + esc(T('lv.year')) + '</h3><div class="fg">' +
      '<div class="f"><label for="lv-month">' + esc(T('lv.startm')) + '</label><select id="lv-month">' + MON.map(function (m, i) { return '<option value="' + (i + 1) + '">' + m + '</option>'; }).join('') + '</select></div>' +
      '<div class="f"><label for="lv-yr">' + esc(T('lv.starty')) + '</label><select id="lv-yr">' + years.map(function (y) { return '<option value="' + y + '">' + y + '</option>'; }).join('') + '</select></div>' +
      '<div class="f"><label for="lv-asof">' + esc(T('lv.asof')) + '</label><input id="lv-asof" type="date" data-v="asOf"></div>' +
      '<div class="f"><label for="lv-doj">' + esc(T('f.doj')) + '</label><input id="lv-doj" type="date" data-v="doj"></div>' +
      '<div class="f"><label for="lv-worked">' + esc(T('lv.worked')) + '</label><input id="lv-worked" inputmode="decimal" data-v="worked"></div></div>' +
      '<label class="hx-chk"><input type="checkbox" id="lv-leaving"> ' + esc(T('lv.leaving')) + '</label>' +
      '<div class="fg" data-lv-pay><div class="f"><label for="lv-pay">' + esc(T('lv.daypay')) + '</label><input id="lv-pay" inputmode="decimal" data-v="dayPay"></div></div></div>' +
      '<div class="card"><h3>' + esc(T('lv.types')) + '</h3><p class="soft">' + esc(T('lv.typeshelp')) + '</p><div data-lv-types></div>' +
      '<div class="hx-row"><button type="button" class="btn sm" data-lv="addtype">' + esc(T('lv.addtype')) + '</button><button type="button" class="btn sm" data-lv="resettypes">' + esc(T('lv.reset')) + '</button></div></div>' +
      '<div class="card"><h3>' + esc(T('lv.taken')) + '</h3><div data-lv-taken></div><button type="button" class="btn sm" data-lv="addtaken">' + esc(T('lv.addtaken')) + '</button></div>' +
      '<div class="card"><h3>' + esc(T('savedh')) + '</h3><div data-lv-saved></div></div>' +
      '</div><div class="hx-out"><div class="card"><div class="hx-acts">' +
      '<button type="button" class="btn primary" data-lv="print">' + esc(T('print')) + '</button><button type="button" class="btn" data-lv="pdf">' + esc(T('pdf')) + '</button>' +
      '<button type="button" class="btn" data-lv="save">' + esc(T('save')) + '</button><button type="button" class="btn" data-lv="new">' + esc(T('new')) + '</button></div>' +
      '<p class="soft" data-lv-msg role="status" aria-live="polite"></p><div data-lv-out></div></div></div></div>';
  }

  function wire(pane) {
    var o = load(), emps = [], saved = [], timer = 0;
    function say(k, v) { var m = $('[data-lv-msg]', pane); if (m) m.textContent = k ? T(k, v) : ''; }
    function get(path) { return path.split('.').reduce(function (a, k) { return a == null ? '' : a[k]; }, o); }
    function set(path, v) { var p = path.split('.'), t = o; for (var i = 0; i < p.length - 1; i++) t = t[p[i]] = t[p[i]] || {}; t[p[p.length - 1]] = v; }
    function result() { return LV.calc({ start: o.start, asOf: o.asOf, doj: o.doj, worked: o.worked, leaving: o.leaving, dayPay: o.dayPay, types: o.types, taken: o.taken }); }
    function fill() {
      [].forEach.call(pane.querySelectorAll('[data-v]'), function (f) { f.value = get(f.getAttribute('data-v')) || ''; });
      $('#lv-month', pane).value = String(+o.start.slice(5, 7) || 4);
      var ys = $('#lv-yr', pane), y = o.start.slice(0, 4); if (![].some.call(ys.options, function (x) { return x.value === y; })) ys.insertAdjacentHTML('beforeend', '<option value="' + esc(y) + '">' + esc(y) + '</option>'); ys.value = y;
      $('#lv-leaving', pane).checked = !!o.leaving; $('[data-lv-pay]', pane).hidden = !o.leaving;
      types(); taken();
    }
    function types() {
      $('[data-lv-types]', pane).innerHTML = o.types.map(function (t, i) {
        return '<fieldset class="hx-type"><legend>' + esc(T('lv.type', { n: i + 1 })) + '</legend><div class="fg">' +
          '<div class="f wide"><label for="lv-tn' + i + '">' + esc(T('lv.tname')) + '</label><input id="lv-tn' + i + '" data-t="' + i + '" data-k="name" value="' + esc(t.name || '') + '" autocomplete="off"></div>' +
          '<div class="f"><label for="lv-ta' + i + '">' + esc(T('lv.accrue')) + '</label><select id="lv-ta' + i + '" data-t="' + i + '" data-k="accrue">' + ACC.map(function (a) { return '<option value="' + a + '"' + (t.accrue === a ? ' selected' : '') + '>' + esc(T('lv.a.' + a)) + '</option>'; }).join('') + '</select></div>' +
          (t.accrue === 'w20' ? '<div class="f"><label for="lv-tm' + i + '">' + esc(T('lv.min')) + '</label><input id="lv-tm' + i + '" inputmode="numeric" data-t="' + i + '" data-k="min" value="' + esc(t.min || '') + '"></div>'
            : '<div class="f"><label for="lv-tp' + i + '">' + esc(T('lv.peryear')) + '</label><input id="lv-tp' + i + '" inputmode="decimal" data-t="' + i + '" data-k="perYear" value="' + esc(t.perYear || '') + '"></div>') +
          '<div class="f"><label for="lv-to' + i + '">' + esc(T('lv.open')) + '</label><input id="lv-to' + i + '" inputmode="decimal" data-t="' + i + '" data-k="open" value="' + esc(t.open || '') + '"></div>' +
          '<div class="f"><label for="lv-tc' + i + '">' + esc(T('lv.carry')) + '</label><input id="lv-tc' + i + '" inputmode="decimal" placeholder="' + esc(T('lv.nolimit')) + '" data-t="' + i + '" data-k="carryMax" value="' + esc(t.carryMax == null ? '' : t.carryMax) + '"></div>' +
          '<label class="hx-chk"><input type="checkbox" data-t="' + i + '" data-k="encash"' + (t.encash ? ' checked' : '') + '> ' + esc(T('lv.encash')) + '</label></div>' +
          '<button type="button" class="btn sm" data-deltype="' + i + '">' + esc(T('lv.del')) + '</button></fieldset>';
      }).join('');
    }
    function taken() {
      var box = $('[data-lv-taken]', pane);
      box.innerHTML = o.taken.length ? o.taken.map(function (t, i) {
        return '<fieldset class="hx-type"><legend>' + esc(T('lv.entry', { n: i + 1 })) + '</legend><div class="fg">' +
          '<div class="f"><label for="lv-kt' + i + '">' + esc(T('lv.which')) + '</label><select id="lv-kt' + i + '" data-k2="type" data-i="' + i + '">' + o.types.map(function (x, j) { return '<option value="' + j + '"' + (+t.type === j ? ' selected' : '') + '>' + esc(x.name || T('lv.type', { n: j + 1 })) + '</option>'; }).join('') + '</select></div>' +
          '<div class="f"><label for="lv-kf' + i + '">' + esc(T('lv.from')) + '</label><input type="date" id="lv-kf' + i + '" data-k2="from" data-i="' + i + '" value="' + esc(t.from || '') + '"></div>' +
          '<div class="f"><label for="lv-ko' + i + '">' + esc(T('lv.to')) + '</label><input type="date" id="lv-ko' + i + '" data-k2="to" data-i="' + i + '" value="' + esc(t.to || '') + '"></div>' +
          '<div class="f"><label for="lv-kd' + i + '">' + esc(T('lv.days')) + '</label><input id="lv-kd' + i + '" inputmode="decimal" placeholder="' + esc(T('lv.dayscount')) + '" data-k2="days" data-i="' + i + '" value="' + esc(t.days || '') + '"></div>' +
          '<label class="hx-chk"><input type="checkbox" data-k2="skipSun" data-i="' + i + '"' + (t.skipSun ? ' checked' : '') + '> ' + esc(T('lv.skipsun')) + '</label></div>' +
          '<button type="button" class="btn sm" data-deltaken="' + i + '">' + esc(T('lv.del')) + '</button></fieldset>';
      }).join('') : '<p class="soft">' + esc(T('lv.notaken')) + '</p>';
    }
    function out() {
      var r = result(), box = $('[data-lv-out]', pane); if (!box) return;
      if (!r.lines.length) { box.innerHTML = '<p class="soft">' + esc(T('lv.notypes')) + '</p>'; return; }
      var w = r.warnings.filter(function (x) { return /^neg:/.test(x); }).map(function (x) { return T('lv.w.neg', { name: r.lines[+x.slice(4)].name }); });
      if (r.warnings.indexOf('joinlate') >= 0) w.push(T('lv.w.join'));
      if (o.types.some(function (t) { return t.accrue === 'w20'; }) && !String(o.worked || '').trim()) w.push(T('lv.w.worked'));
      var cols = ['open', 'earned', 'taken', 'bal'].concat(o.leaving ? ['encash', 'lapse'] : ['carry', 'lapse']);
      box.innerHTML = '<p class="soft">' + esc(T('lv.period', { from: fd(r.from), to: fd(r.to), asof: fd(r.asOf) })) + '</p>' +
        '<div class="hx-tw"><table class="hx-tab"><thead><tr><th>' + esc(T('lv.tname')) + '</th>' + cols.map(function (c) { return '<th class="n">' + esc(T('lv.c.' + c)) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        r.lines.map(function (l) { return '<tr><th>' + esc(l.name) + '</th>' + cols.map(function (c) { return '<td class="n' + (c === 'bal' && l.bal < 0 ? ' bad' : '') + '">' + num(l[c]) + '</td>'; }).join('') + '</tr>'; }).join('') +
        '</tbody><tfoot><tr><th>' + esc(T('lv.total')) + '</th>' + cols.map(function (c) { return '<td class="n">' + num(r.totals[c]) + '</td>'; }).join('') + '</tr></tfoot></table></div>' +
        (o.leaving && r.totals.encashAmt ? '<p><b>' + esc(T('lv.encamt', { amt: 'Rs ' + num(r.totals.encashAmt) })) + '</b></p>' : '') +
        w.map(function (x) { return '<p class="callout">' + esc(x) + '</p>'; }).join('') + '<p class="soft">' + esc(T('lv.note')) + '</p>';
    }
    function soon() { clearTimeout(timer); timer = setTimeout(out, 120); }
    function keep() { store(o); soon(); }
    /* the A4 leave statement (English) */
    function sheet() {
      var r = result(), e = o.emp || {}, lv = o.leaving, cols = lv ? [['open', 'Opening'], ['earned', 'Earned'], ['taken', 'Taken'], ['bal', 'Balance'], ['encash', 'Paid out'], ['lapse', 'Lapses']] : [['open', 'Opening'], ['earned', 'Earned'], ['taken', 'Taken'], ['bal', 'Balance'], ['carry', 'Carried forward'], ['lapse', 'Lapses']];
      var how = { y: 'At the start of the year', m: 'Each full month worked', w20: '1 day for every 20 days worked' };
      var rows = [];
      o.taken.forEach(function (t) { var ty = o.types[+t.type]; if (!ty) return; rows.push('<tr><td>' + esc(ty.name) + '</td><td>' + esc(fd(t.from)) + '</td><td>' + esc(fd(t.to || t.from)) + '</td><td class="n">' + num(LV.takenDays(t)) + '</td></tr>'); });
      return '<div class="lv-sheet"><h1>' + esc(o.bizName || '') + '</h1><h2>Leave statement</h2>' +
        '<table class="lv-kv"><tr><th>Employee</th><td>' + esc(e.name || '') + (e.code ? ' (' + esc(e.code) + ')' : '') + '</td></tr>' + (e.desig ? '<tr><th>Designation</th><td>' + esc(e.desig) + '</td></tr>' : '') +
        (o.doj ? '<tr><th>Date of joining</th><td>' + esc(fd(o.doj)) + '</td></tr>' : '') + '<tr><th>Leave year</th><td>' + esc(fd(r.from)) + ' to ' + esc(fd(r.to)) + '</td></tr><tr><th>Balance as on</th><td>' + esc(fd(r.asOf)) + '</td></tr>' +
        (String(o.worked || '').trim() ? '<tr><th>Days worked</th><td>' + num(LV.n(o.worked)) + '</td></tr>' : '') + '</table>' +
        '<table class="lv-t"><thead><tr><th>Leave</th><th>How it is earned</th>' + cols.map(function (c) { return '<th class="n">' + c[1] + '</th>'; }).join('') + '</tr></thead><tbody>' +
        r.lines.map(function (l) { return '<tr><td>' + esc(l.name) + '</td><td>' + how[l.accrue] + '</td>' + cols.map(function (c) { return '<td class="n">' + num(l[c[0]]) + '</td>'; }).join('') + '</tr>'; }).join('') +
        '</tbody><tfoot><tr><td colspan="2">Total</td>' + cols.map(function (c) { return '<td class="n">' + num(r.totals[c[0]]) + '</td>'; }).join('') + '</tr></tfoot></table>' +
        (lv && r.totals.encashAmt ? '<p>Leave paid out on leaving: ' + num(r.totals.encash) + ' days at Rs ' + num(LV.n(o.dayPay)) + ' a day = <b>Rs ' + num(r.totals.encashAmt) + '</b>.</p>' : '') +
        (rows.length ? '<h3>Leave taken</h3><table class="lv-t"><thead><tr><th>Leave</th><th>From</th><th>To</th><th class="n">Days</th></tr></thead><tbody>' + rows.join('') + '</tbody></table>' : '') +
        '<div class="lv-sg"><span>Employee</span><span>Authorised signatory</span></div><p class="lv-ft">Prepared on ' + esc(fd(today())) + '</p></div>';
    }
    var SCSS = '.lv-sheet{box-sizing:border-box;width:210mm;min-height:297mm;padding:16mm 16mm;background:#fff;color:#111;font:10pt/1.45 Arial,Helvetica,sans-serif}.lv-sheet h1{font-size:15pt;margin:0}.lv-sheet h2{font-size:12pt;margin:2mm 0 5mm;text-transform:uppercase;letter-spacing:.06em;color:#333}.lv-sheet h3{font-size:10.5pt;margin:6mm 0 2mm}' +
      '.lv-kv{border-collapse:collapse;margin-bottom:5mm}.lv-kv th{text-align:left;font-weight:400;color:#555;padding:1mm 6mm 1mm 0}.lv-kv td{font-weight:700}' +
      '.lv-t{width:100%;border-collapse:collapse}.lv-t th,.lv-t td{border:.25mm solid #999;padding:1.5mm 2mm;text-align:left;vertical-align:top}.lv-t thead th{background:#f0f2f4}.lv-t .n{text-align:right;white-space:nowrap}.lv-t tfoot td{font-weight:700}' +
      '.lv-sg{display:flex;justify-content:space-between;margin-top:22mm}.lv-sg span{border-top:.25mm solid #555;padding-top:1mm;min-width:55mm;text-align:center}.lv-ft{color:#777;font-size:8pt;margin-top:8mm}';
    function need() { if (!String(o.emp.name || '').trim()) { say('needemp'); var f = $('#lv-name', pane); if (f) f.focus(); return false; } if (!result().lines.length) { say('lv.notypes'); return false; } return true; }
    function fname(ext) { return ('Leave statement - ' + (o.emp.name || '')).replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 80) + '.' + ext; }
    function print() {
      if (!need()) return;
      var html = '<!doctype html><html><head><meta charset="utf-8"><title>' + esc(fname('').replace(/\.$/, '')) + '</title><style>@page{size:A4;margin:0}html,body{margin:0}' + SCSS + '</style></head><body>' + sheet() + '</body></html>';
      var f = document.createElement('iframe'); f.setAttribute('aria-hidden', 'true'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
      document.body.appendChild(f); var w = f.contentWindow, doc = w.document; doc.open(); doc.write(html); doc.close();
      setTimeout(function () { try { w.focus(); w.print(); } catch (e) { say('fail'); } setTimeout(function () { f.remove(); }, 60000); }, 250);
    }
    function pdf() {
      if (!need()) return;
      say('busy');
      if (!document.getElementById('lv-css')) { var st = document.createElement('style'); st.id = 'lv-css'; st.textContent = SCSS; document.head.appendChild(st); }
      var h = document.createElement('div'); h.style.cssText = 'position:fixed;left:-30000px;top:0'; h.innerHTML = sheet(); document.body.appendChild(h);
      NS.makePdf(h.querySelectorAll('.lv-sheet'), 'a4').then(function (b) { h.remove(); saveBlob(b, fname('pdf')); say('done'); }, function () { h.remove(); say('fail'); });
    }
    function persist() { return window.NSStore ? NSStore.meta('hr-leave', saved).catch(function () {}) : Promise.resolve(); }
    function savedList() {
      var box = $('[data-lv-saved]', pane); if (!box) return;
      box.innerHTML = saved.length ? '<ul class="hx-list">' + saved.slice(0, 50).map(function (s) {
        return '<li><button type="button" class="linkbtn" data-open="' + esc(s.id) + '">' + esc(s.name || '') + '</button> <small>' + esc(fd(String(s.at).slice(0, 10))) + '</small> <button type="button" class="btn sm" data-del="' + esc(s.id) + '" aria-label="' + esc(T('del')) + '" data-noic>✕</button></li>';
      }).join('') + '</ul>' : '<p class="soft">' + esc(T('nosaved')) + '</p>';
    }
    function pickEmp(nm) {
      if (!window.NSStaff) return; var e = emps.filter(function (x) { return NSStaff.key(x.name) === NSStaff.key(nm); })[0]; if (!e) return;
      o.emp.code = e.code || o.emp.code; o.emp.desig = e.desig || o.emp.desig; if (e.doj) o.doj = e.doj; if (e.biz && !o.bizName) o.bizName = e.biz;
      if (e.left) { o.leaving = true; o.asOf = e.left; }
      fill(); keep(); say('filled', { name: e.name });
    }

    pane.addEventListener('input', function (e) {
      var t = e.target, p = t.getAttribute('data-v'), ti = t.getAttribute('data-t'), ki = t.getAttribute('data-i');
      if (p) { set(p, t.value); keep(); return; }
      if (ti != null && t.type !== 'checkbox' && t.tagName !== 'SELECT') { o.types[+ti][t.getAttribute('data-k')] = t.value; keep(); return; }
      if (ki != null && t.type !== 'checkbox' && t.tagName !== 'SELECT') { o.taken[+ki][t.getAttribute('data-k2')] = t.value; keep(); }
    });
    pane.addEventListener('change', function (e) {
      var t = e.target, ti = t.getAttribute('data-t'), ki = t.getAttribute('data-i');
      if (t.id === 'lv-month' || t.id === 'lv-yr') { o.start = $('#lv-yr', pane).value + '-' + String($('#lv-month', pane).value).padStart(2, '0') + '-01'; keep(); }
      else if (t.id === 'lv-leaving') { o.leaving = t.checked; $('[data-lv-pay]', pane).hidden = !o.leaving; keep(); }
      else if (t.id === 'lv-name') pickEmp(t.value);
      else if (ti != null && (t.type === 'checkbox' || t.tagName === 'SELECT')) { var k = t.getAttribute('data-k'); o.types[+ti][k] = t.type === 'checkbox' ? t.checked : t.value; if (k === 'accrue') types(); else if (k === 'name') taken(); keep(); }
      else if (ki != null && (t.type === 'checkbox' || t.tagName === 'SELECT')) { o.taken[+ki][t.getAttribute('data-k2')] = t.type === 'checkbox' ? t.checked : t.value; keep(); }
      else if (ti != null && t.getAttribute('data-k') === 'name') { taken(); }
    });
    pane.addEventListener('click', function (e) {
      var dt = e.target.closest('[data-deltype]');
      if (dt) { var i = +dt.getAttribute('data-deltype'); o.types.splice(i, 1); o.taken = o.taken.filter(function (x) { return +x.type !== i; }).map(function (x) { if (+x.type > i) x.type = +x.type - 1; return x; }); fill(); keep(); return; }
      var dk = e.target.closest('[data-deltaken]'); if (dk) { o.taken.splice(+dk.getAttribute('data-deltaken'), 1); taken(); keep(); return; }
      var op = e.target.closest('[data-open]');
      if (op) { var s = saved.filter(function (x) { return x.id === op.getAttribute('data-open'); })[0]; if (s) { o = Object.assign(fresh(), JSON.parse(JSON.stringify(s.input)), { sid: s.id }); store(o); fill(); out(); say('opened'); } return; }
      var dl = e.target.closest('[data-del]');
      if (dl) { if (!confirm(T('delask'))) return; saved = saved.filter(function (x) { return x.id !== dl.getAttribute('data-del'); }); persist().then(savedList); return; }
      var b = e.target.closest('[data-lv]'); if (!b) return;
      var a = b.getAttribute('data-lv');
      if (a === 'addtype') { o.types.push({ name: '', perYear: '', accrue: 'y', min: '', carryMax: '', encash: false, open: '' }); types(); taken(); keep(); }
      else if (a === 'resettypes') { if (!confirm(T('lv.resetask'))) return; o.types = JSON.parse(JSON.stringify(LV.TYPES)); o.taken = o.taken.filter(function (x) { return +x.type < o.types.length; }); fill(); keep(); }
      else if (a === 'addtaken') { if (!o.types.length) { say('lv.notypes'); return; } o.taken.push({ type: 0, from: '', to: '', days: '', skipSun: false }); taken(); keep(); }
      else if (a === 'print') print();
      else if (a === 'pdf') pdf();
      else if (a === 'new') { var keepT = o.types.map(function (t) { return Object.assign({}, t, { open: '' }); }); o = fresh(); o.types = keepT; store(o); fill(); out(); say(''); }
      else if (a === 'save') {
        if (!need()) return;
        var input = JSON.parse(JSON.stringify(o)); delete input.sid;
        var rec = { id: o.sid || 'lv' + Date.now().toString(36), name: String(o.emp.name).trim() + ' ' + o.start.slice(0, 4), at: new Date().toISOString(), input: input };
        saved = [rec].concat(saved.filter(function (x) { return x.id !== rec.id; })).slice(0, 200); o.sid = rec.id; store(o);
        persist().then(savedList); say('saved');
      }
    });

    fill(); out(); savedList();
    var empP = window.NSStaff ? NSStaff.list().catch(function () { return []; }) : Promise.resolve([]);
    var bizP = window.NSStore ? NSStore.list('biz').catch(function () { return []; }) : Promise.resolve([]);
    var savP = window.NSStore ? NSStore.ready().then(function () { return NSStore.meta('hr-leave'); }).catch(function () { return null; }) : Promise.resolve(null);
    Promise.all([empP, bizP, savP]).then(function (r) {
      emps = r[0] || []; saved = Array.isArray(r[2]) ? r[2] : [];
      $('#lv-emps', pane).innerHTML = emps.map(function (e) { return '<option value="' + esc(e.name) + '">' + esc([e.desig, e.code].filter(Boolean).join(' · ')) + '</option>'; }).join('');
      $('#lv-bizs', pane).innerHTML = (r[1] || []).filter(function (b) { return b && b.name; }).map(function (b) { return '<option value="' + esc(b.name) + '">'; }).join('');
      if (!o.bizName && r[1] && r[1][0] && r[1][0].name && !r[1][0].sample) { o.bizName = r[1][0].name; $('#lv-biz', pane).value = o.bizName; store(o); }
      savedList();
    });
  }

  var go = function () { root.innerHTML = '<div class="hx-wrap">' + shell() + '</div>'; wire(root.firstChild); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  document.addEventListener('ns-lang', go);
})();
