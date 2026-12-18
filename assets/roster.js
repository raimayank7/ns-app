/* Shift roster, the screen (hr.niveshsahayak.in/shift-roster/, <section id="hrroster">; screen words NS.t('hrx.*')).
   Shifts, the employees (from NSStaff or typed), a duty grid filled by tapping (pick a shift on the bar, then tap the days) or by
   Auto-fill (weekly off, rotate shifts each week), hours per person per week. Print (A4 landscape), Excel (NS.xlsx.write), WhatsApp text.
   Saved rosters: data home meta 'hr-roster' = [{ id, name, at, roster }] (newest first, at most 50). Work in progress: localStorage ns-hrroster.
   The logic: rostercore.js (NSRoster). Printed roster and Excel are English.
   Designed & Developed by: Nivesh Sahayak (https://www.niveshsahayak.in/) */
(function () {
  'use strict';
  var NS = window.NS, R = window.NSRoster;
  if (!NS || !R) return;
  var root = document.getElementById('hrroster');
  if (!root) return;
  var $ = NS.$, esc = NS.esc;
  function T(k, v) { return NS.t('hrx.' + k, v); }
  var KEY = 'ns-hrroster';
  function today() { return NS.today ? NS.today() : new Date().toISOString().slice(0, 10); }
  function fresh() { return { title: '', mode: 'week', start: R.weekStart(today()), shifts: JSON.parse(JSON.stringify(R.SHIFTS)), emps: [], grid: {}, use: ['M', 'E', 'N'], off: 0, rotate: true, brush: 'M', sid: '' }; }
  function load() { var o = null; try { o = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {} return Object.assign(fresh(), o || {}); }
  function store(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function saveBlob(blob, name) { var a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); }
  function newId(list) { for (var i = 0; i < 26; i++) { var c = String.fromCharCode(65 + i); if (!list.some(function (s) { return s.id === c; }) && c !== 'L') return c; } return 'S' + Date.now().toString(36); }
  function dayOpts(sel, none) { return (none ? '<option value="">' + esc(none) + '</option>' : '') + R.DAYS.map(function (d, i) { return '<option value="' + i + '"' + (String(sel) === String(i) ? ' selected' : '') + '>' + d + '</option>'; }).join(''); }

  function shell() {
    return '<div class="hx-grid"><div class="hx-ctl">' +
      '<div class="card"><h3>' + esc(T('ro.period')) + '</h3><div class="fg">' +
      '<div class="f wide"><label for="ro-title">' + esc(T('ro.title')) + '</label><input id="ro-title" data-v="title" list="ro-bizs" autocomplete="off"><datalist id="ro-bizs"></datalist></div>' +
      '<div class="f"><label for="ro-mode">' + esc(T('ro.mode')) + '</label><select id="ro-mode"><option value="week">' + esc(T('ro.week')) + '</option><option value="month">' + esc(T('ro.month')) + '</option></select></div>' +
      '<div class="f"><label for="ro-start">' + esc(T('ro.start')) + '</label><input id="ro-start" type="date" data-v="start"></div></div></div>' +
      '<div class="card"><h3>' + esc(T('ro.shifts')) + '</h3><div data-ro-shifts></div><div class="hx-row"><button type="button" class="btn sm" data-ro="addshift">' + esc(T('ro.addshift')) + '</button><button type="button" class="btn sm" data-ro="resetshifts">' + esc(T('lv.reset')) + '</button></div></div>' +
      '<div class="card"><h3>' + esc(T('ro.emps')) + '</h3><p class="soft" data-ro-empmsg></p><div data-ro-emps></div>' +
      '<div class="hx-row"><button type="button" class="btn sm" data-ro="addsaved">' + esc(T('ro.addsaved')) + '</button></div>' +
      '<div class="fg"><div class="f"><label for="ro-en">' + esc(T('f.name')) + '</label><input id="ro-en" autocomplete="off" list="ro-staff"><datalist id="ro-staff"></datalist></div>' +
      '<div class="f"><label for="ro-ec">' + esc(T('f.code')) + '</label><input id="ro-ec" autocomplete="off"></div></div><button type="button" class="btn sm" data-ro="addemp">' + esc(T('ro.addemp')) + '</button></div>' +
      '<div class="card"><h3>' + esc(T('ro.auto')) + '</h3><p class="soft">' + esc(T('ro.autohelp')) + '</p><div class="hx-chks" data-ro-use></div><div class="fg">' +
      '<div class="f"><label for="ro-off">' + esc(T('ro.off')) + '</label><select id="ro-off"></select></div></div>' +
      '<label class="hx-chk"><input type="checkbox" id="ro-rotate"> ' + esc(T('ro.rotate')) + '</label>' +
      '<div class="hx-row"><button type="button" class="btn sm primary" data-ro="fillempty">' + esc(T('ro.fillempty')) + '</button><button type="button" class="btn sm" data-ro="fillall">' + esc(T('ro.fillall')) + '</button><button type="button" class="btn sm" data-ro="clear">' + esc(T('ro.clear')) + '</button></div></div>' +
      '<div class="card"><h3>' + esc(T('savedh')) + '</h3><div data-ro-saved></div></div>' +
      '</div><div class="hx-out"><div class="card"><div class="hx-acts">' +
      '<button type="button" class="btn primary" data-ro="print">' + esc(T('print')) + '</button><button type="button" class="btn" data-ro="excel">' + esc(T('ro.excel')) + '</button>' +
      '<button type="button" class="btn" data-ro="wa">' + esc(T('ro.wa')) + '</button><button type="button" class="btn" data-ro="save">' + esc(T('save')) + '</button><button type="button" class="btn" data-ro="new">' + esc(T('new')) + '</button></div>' +
      '<p class="soft" data-ro-msg role="status" aria-live="polite"></p><p class="soft">' + esc(T('ro.brushhelp')) + '</p><div class="ro-brush" data-ro-brush role="radiogroup" aria-label="' + esc(T('ro.brush')) + '"></div>' +
      '<div class="hx-tw" data-ro-grid></div><h3>' + esc(T('ro.hours')) + '</h3><div data-ro-hours></div></div></div></div>';
  }

  function wire(pane) {
    var o = load(), staff = [], saved = [];
    function say(k, v) { var m = $('[data-ro-msg]', pane); if (m) m.textContent = k ? T(k, v) : ''; }
    function ros() { return { mode: o.mode, start: o.start, shifts: o.shifts, emps: o.emps, grid: o.grid }; }
    function keep() { store(o); }
    function fill() {
      $('#ro-title', pane).value = o.title || ''; $('#ro-mode', pane).value = o.mode; $('#ro-start', pane).value = o.start;
      $('#ro-rotate', pane).checked = !!o.rotate; shifts(); emps(); grid();
    }
    function shifts() {
      $('[data-ro-shifts]', pane).innerHTML = o.shifts.map(function (s, i) {
        return '<fieldset class="hx-type"><legend><i class="ro-dot" style="background:' + esc(s.color) + '"></i>' + esc(s.name || T('ro.shift')) + ' · ' + R.hours(s) + ' h</legend><div class="fg">' +
          '<div class="f wide"><label for="ro-sn' + i + '">' + esc(T('ro.sname')) + '</label><input id="ro-sn' + i + '" data-s="' + i + '" data-k="name" value="' + esc(s.name) + '" autocomplete="off"></div>' +
          '<div class="f"><label for="ro-ss' + i + '">' + esc(T('ro.from')) + '</label><input type="time" id="ro-ss' + i + '" data-s="' + i + '" data-k="start" value="' + esc(s.start) + '"></div>' +
          '<div class="f"><label for="ro-se' + i + '">' + esc(T('ro.to')) + '</label><input type="time" id="ro-se' + i + '" data-s="' + i + '" data-k="end" value="' + esc(s.end) + '"></div>' +
          '<div class="f"><label for="ro-sb' + i + '">' + esc(T('ro.brk')) + '</label><input id="ro-sb' + i + '" inputmode="numeric" data-s="' + i + '" data-k="brk" value="' + esc(s.brk || '') + '"></div>' +
          '<div class="f"><label for="ro-sc' + i + '">' + esc(T('colour')) + '</label><input type="color" id="ro-sc' + i + '" data-s="' + i + '" data-k="color" value="' + esc(s.color || '#0E746A') + '"></div></div>' +
          '<button type="button" class="btn sm" data-delshift="' + i + '">' + esc(T('lv.del')) + '</button></fieldset>';
      }).join('');
      $('[data-ro-use]', pane).innerHTML = o.shifts.map(function (s) { return '<label class="hx-chk"><input type="checkbox" data-use="' + esc(s.id) + '"' + (o.use.indexOf(s.id) >= 0 ? ' checked' : '') + '> ' + esc(s.name) + '</label>'; }).join('');
      $('#ro-off', pane).innerHTML = dayOpts(o.off, T('ro.nooff'));
      brush();
    }
    function emps() {
      $('[data-ro-empmsg]', pane).textContent = o.emps.length ? T('ro.empcount', { n: o.emps.length }) : T('ro.noemp');
      $('[data-ro-emps]', pane).innerHTML = o.emps.length ? '<ul class="hx-list">' + o.emps.map(function (e, i) {
        return '<li><span class="ro-en">' + esc(e.name) + (e.code ? ' <small>' + esc(e.code) + '</small>' : '') + '</span><label class="ro-eoff">' + esc(T('ro.offeach')) + ' <select data-offeach="' + i + '">' + dayOpts(e.off == null ? '' : e.off, T('ro.same')) + '</select></label>' +
          '<button type="button" class="btn sm" data-delemp="' + i + '" aria-label="' + esc(T('lv.del')) + '" data-noic>✕</button></li>';
      }).join('') + '</ul>' : '';
    }
    function brush() {
      var items = o.shifts.map(function (s) { return [s.id, s.name, s.color]; }).concat([['OFF', T('ro.offw'), '#9CA3AF'], ['L', T('ro.leave'), '#DC2626'], ['', T('ro.blank'), '#ffffff']]);
      if (!items.some(function (x) { return x[0] === o.brush; })) o.brush = items[0][0];
      $('[data-ro-brush]', pane).innerHTML = items.map(function (x) { return '<button type="button" role="radio" aria-checked="' + (x[0] === o.brush) + '" class="ro-b' + (x[0] === o.brush ? ' on' : '') + '" data-brush="' + esc(x[0]) + '"><i class="ro-dot" style="background:' + esc(x[2]) + '"></i>' + esc(x[1]) + '</button>'; }).join('');
    }
    function cellLook(v) {
      if (v === 'OFF') return ['Off', '#E5E7EB', '#374151'];
      if (v === 'L') return [T('ro.leaveshort'), '#FEE2E2', '#991B1B'];
      var s = o.shifts.filter(function (x) { return x.id === v; })[0]; return s ? [s.name.slice(0, 3) || s.id, s.color, '#fff'] : ['', '', ''];
    }
    function grid() {
      var list = R.dates(o.mode, o.start), box = $('[data-ro-grid]', pane);
      if (!o.emps.length || !list.length) { box.innerHTML = '<p class="soft">' + esc(T('ro.noemp')) + '</p>'; hours(); return; }
      box.innerHTML = '<table class="ro-t"><thead><tr><th scope="col">' + esc(T('ro.emp')) + '</th>' + list.map(function (dt) { var w = R.dow(dt); return '<th scope="col" class="' + (w === 0 ? 'sun' : '') + '">' + R.DAYS[w] + '<br>' + +dt.slice(8) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        o.emps.map(function (e, i) {
          var row = o.grid[i] || {};
          return '<tr><th scope="row">' + esc(e.name) + '</th>' + list.map(function (dt) { var lk = cellLook(row[dt]); return '<td><button type="button" class="ro-c" data-cell="' + i + '|' + dt + '" style="' + (lk[1] ? 'background:' + lk[1] + ';color:' + lk[2] : '') + '" aria-label="' + esc(e.name + ', ' + R.DAYS[R.dow(dt)] + ' ' + R.fd(dt) + ': ' + (R.label(ros(), row[dt]) || T('ro.blank'))) + '">' + esc(lk[0]) + '</button></td>'; }).join('') + '</tr>';
        }).join('') + '</tbody></table>';
      hours();
    }
    function hours() {
      var H = R.weekHours(ros()), box = $('[data-ro-hours]', pane), wk = R.weeks(R.dates(o.mode, o.start));
      if (!H.length) { box.innerHTML = ''; return; }
      box.innerHTML = '<div class="hx-tw"><table class="hx-tab"><thead><tr><th>' + esc(T('ro.emp')) + '</th>' + wk.map(function (w, k) { return '<th class="n">' + esc(T('ro.wk', { n: k + 1 })) + '</th>'; }).join('') + '<th class="n">' + esc(T('lv.total')) + '</th><th class="n">' + esc(T('ro.offd')) + '</th></tr></thead><tbody>' +
        H.map(function (h) { return '<tr><th>' + esc(h.name) + '</th>' + h.weeks.map(function (x) { return '<td class="n' + (x > R.WEEK_LIMIT ? ' bad' : '') + '">' + x + '</td>'; }).join('') + '<td class="n">' + h.total + '</td><td class="n">' + h.days.OFF + '</td></tr>'; }).join('') + '</tbody></table></div>' +
        (H.some(function (h) { return h.over; }) ? '<p class="callout">' + esc(T('ro.over', { n: R.WEEK_LIMIT })) + '</p>' : '') +
        (o.mode === 'month' ? '<p class="soft">' + esc(T('ro.wknote')) + '</p>' : '');
    }
    function auto(all) {
      if (!o.emps.length) { say('ro.noemp'); return; }
      var use = o.shifts.filter(function (s) { return o.use.indexOf(s.id) >= 0; }).map(function (s) { return s.id; });
      if (!use.length) { say('ro.pickshift'); return; }
      o.grid = R.autofill(o.emps, R.dates(o.mode, o.start), { shifts: use, off: o.off === '' ? '' : o.off, offEach: o.emps.map(function (e) { return e.off == null ? '' : e.off; }), rotate: o.rotate, keep: all ? {} : o.grid });
      keep(); grid(); say('ro.filled');
    }
    function remapGrid(drop) { var g = {}; Object.keys(o.grid).forEach(function (k) { var i = +k; if (i === drop) return; g[i > drop ? i - 1 : i] = o.grid[k]; }); o.grid = g; }
    function addEmp(name, code) {
      name = String(name || '').trim(); if (!name) return false;
      if (o.emps.some(function (e) { return e.name.toLowerCase() === name.toLowerCase(); })) return false;
      o.emps.push({ name: name, code: String(code || '').trim() }); return true;
    }
    function title() { return (o.title ? o.title + ' - ' : '') + 'Duty roster'; }
    function fname(ext) { return (title() + ' ' + o.start).replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 80) + '.' + ext; }
    function printHtml() {
      var list = R.dates(o.mode, o.start), H = R.weekHours(ros()), month = o.mode === 'month';
      var cells = o.emps.map(function (e, i) {
        var row = o.grid[i] || {};
        return '<tr><th>' + esc(e.name) + (e.code ? '<br><small>' + esc(e.code) + '</small>' : '') + '</th>' + list.map(function (dt) { var v = row[dt], lk = cellLook(v), s = o.shifts.filter(function (x) { return x.id === v; })[0]; return '<td style="' + (lk[1] ? 'background:' + lk[1] + ';color:' + lk[2] : '') + '">' + esc(v === 'OFF' ? 'Off' : v === 'L' ? 'Leave' : s ? (month ? s.id : s.name) : '') + '</td>'; }).join('') + '<td class="n">' + H[i].total + '</td></tr>';
      }).join('');
      return '<!doctype html><html><head><meta charset="utf-8"><title>' + esc(title()) + '</title><style>@page{size:A4 landscape;margin:8mm}html,body{margin:0;background:#fff;color:#111;font:' + (month ? '7pt' : '9pt') + '/1.3 Arial,Helvetica,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
        'h1{font-size:13pt;margin:0 0 1mm}p{margin:0 0 3mm;color:#444}table{width:100%;border-collapse:collapse;table-layout:fixed}th,td{border:.25mm solid #999;padding:1mm .8mm;text-align:center;vertical-align:middle;overflow:hidden}thead th{background:#f0f2f4}tbody th{text-align:left;overflow-wrap:anywhere}td.n{width:12mm;font-weight:700}.lg{margin-top:3mm;display:flex;flex-wrap:wrap;gap:2mm 6mm}.lg i{display:inline-block;width:3mm;height:3mm;margin-right:1mm;vertical-align:middle}' +
        '.sg{margin-top:10mm;text-align:right}.sg span{display:inline-block;border-top:.25mm solid #555;padding-top:1mm;min-width:55mm;text-align:center}</style></head><body>' +
        '<h1>' + esc(title()) + '</h1><p>' + esc(R.fd(list[0]) + ' ' + list[0].slice(0, 4) + ' to ' + R.fd(list[list.length - 1]) + ' ' + list[list.length - 1].slice(0, 4)) + '</p>' +
        '<table><colgroup><col style="width:' + (month ? '30mm' : '42mm') + '">' + list.map(function () { return '<col>'; }).join('') + '<col style="width:12mm"></colgroup><thead><tr><th>Employee</th>' + list.map(function (dt) { return '<th>' + R.DAYS[R.dow(dt)] + '<br>' + +dt.slice(8) + '</th>'; }).join('') + '<th class="n">Hours</th></tr></thead><tbody>' + cells + '</tbody></table>' +
        '<div class="lg">' + o.shifts.map(function (s) { return '<span><i style="background:' + esc(s.color) + '"></i>' + (month ? esc(s.id) + ' = ' : '') + esc(s.name) + ' ' + esc(s.start) + ' to ' + esc(s.end) + (s.brk ? ', break ' + esc(s.brk) + ' min' : '') + '</span>'; }).join('') + '</div>' +
        '<div class="sg"><span>Authorised signatory</span></div></body></html>';
    }
    function print() {
      if (!o.emps.length) { say('ro.noemp'); return; }
      var f = document.createElement('iframe'); f.setAttribute('aria-hidden', 'true'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
      document.body.appendChild(f); var w = f.contentWindow, doc = w.document; doc.open(); doc.write(printHtml()); doc.close();
      setTimeout(function () { try { w.focus(); w.print(); } catch (e) { say('fail'); } setTimeout(function () { f.remove(); }, 60000); }, 250);
    }
    function persist() { return window.NSStore ? NSStore.meta('hr-roster', saved).catch(function () {}) : Promise.resolve(); }
    function savedList() {
      var box = $('[data-ro-saved]', pane); if (!box) return;
      box.innerHTML = saved.length ? '<ul class="hx-list">' + saved.slice(0, 50).map(function (s) {
        return '<li><button type="button" class="linkbtn" data-open="' + esc(s.id) + '">' + esc(s.name || '') + '</button> <small>' + esc(R.fd(String(s.at).slice(0, 10))) + '</small> <button type="button" class="btn sm" data-del="' + esc(s.id) + '" aria-label="' + esc(T('del')) + '" data-noic>✕</button></li>';
      }).join('') + '</ul>' : '<p class="soft">' + esc(T('nosaved')) + '</p>';
    }

    pane.addEventListener('input', function (e) {
      var t = e.target, p = t.getAttribute('data-v'), si = t.getAttribute('data-s');
      if (p === 'title') { o.title = t.value; keep(); return; }
      if (si != null) { o.shifts[+si][t.getAttribute('data-k')] = t.getAttribute('data-k') === 'brk' ? (parseInt(t.value, 10) || 0) : t.value; keep(); }
    });
    pane.addEventListener('change', function (e) {
      var t = e.target;
      if (t.id === 'ro-mode') { o.mode = t.value; if (o.mode === 'month') o.start = o.start.slice(0, 8) + '01'; else o.start = R.weekStart(o.start); keep(); fill(); }
      else if (t.id === 'ro-start') { if (/^\d{4}-\d{2}-\d{2}$/.test(t.value)) { o.start = o.mode === 'month' ? t.value.slice(0, 8) + '01' : t.value; t.value = o.start; keep(); grid(); } }
      else if (t.hasAttribute('data-s')) { shifts(); grid(); }
      else if (t.hasAttribute('data-use')) { var id = t.getAttribute('data-use'); o.use = o.use.filter(function (x) { return x !== id; }); if (t.checked) o.use.push(id); keep(); }
      else if (t.id === 'ro-off') { o.off = t.value === '' ? '' : +t.value; keep(); }
      else if (t.id === 'ro-rotate') { o.rotate = t.checked; keep(); }
      else if (t.hasAttribute('data-offeach')) { var e2 = o.emps[+t.getAttribute('data-offeach')]; if (e2) e2.off = t.value === '' ? null : +t.value; keep(); }
      else if (t.id === 'ro-en') { var s = staff.filter(function (x) { return x.name === t.value; })[0]; if (s && s.code) $('#ro-ec', pane).value = s.code; }
    });
    pane.addEventListener('click', function (e) {
      var c = e.target.closest('[data-cell]');
      if (c) { var p = c.getAttribute('data-cell').split('|'), row = o.grid[p[0]] = o.grid[p[0]] || {}; if (o.brush) row[p[1]] = o.brush; else delete row[p[1]]; keep(); var lk = cellLook(row[p[1]]); c.textContent = lk[0]; c.style.background = lk[1]; c.style.color = lk[2]; hours(); return; }
      var br = e.target.closest('[data-brush]'); if (br) { o.brush = br.getAttribute('data-brush'); keep(); brush(); return; }
      var ds = e.target.closest('[data-delshift]');
      if (ds) { var s = o.shifts.splice(+ds.getAttribute('data-delshift'), 1)[0]; Object.keys(o.grid).forEach(function (k) { Object.keys(o.grid[k]).forEach(function (d) { if (o.grid[k][d] === s.id) delete o.grid[k][d]; }); }); o.use = o.use.filter(function (x) { return x !== s.id; }); keep(); shifts(); grid(); return; }
      var de = e.target.closest('[data-delemp]'); if (de) { var i = +de.getAttribute('data-delemp'); o.emps.splice(i, 1); remapGrid(i); keep(); emps(); grid(); return; }
      var op = e.target.closest('[data-open]');
      if (op) { var sv = saved.filter(function (x) { return x.id === op.getAttribute('data-open'); })[0]; if (sv) { o = Object.assign(fresh(), JSON.parse(JSON.stringify(sv.roster)), { sid: sv.id }); keep(); fill(); say('opened'); } return; }
      var dl = e.target.closest('[data-del]');
      if (dl) { if (!confirm(T('delask'))) return; saved = saved.filter(function (x) { return x.id !== dl.getAttribute('data-del'); }); persist().then(savedList); return; }
      var b = e.target.closest('[data-ro]'); if (!b) return;
      var a = b.getAttribute('data-ro');
      if (a === 'addshift') { var id = newId(o.shifts); o.shifts.push({ id: id, name: T('ro.shift') + ' ' + id, start: '09:00', end: '17:00', brk: 0, color: '#0369A1' }); keep(); shifts(); }
      else if (a === 'resetshifts') { if (!confirm(T('ro.resetask'))) return; o.shifts = JSON.parse(JSON.stringify(R.SHIFTS)); o.use = ['M', 'E', 'N']; var ids = o.shifts.map(function (x) { return x.id; }); Object.keys(o.grid).forEach(function (k) { Object.keys(o.grid[k]).forEach(function (d) { var v = o.grid[k][d]; if (v !== 'OFF' && v !== 'L' && ids.indexOf(v) < 0) delete o.grid[k][d]; }); }); keep(); shifts(); grid(); }
      else if (a === 'addsaved') { var n = 0; var tb = String(o.title || '').trim().toLowerCase(); staff.filter(function (x) { return !x.left && (!tb || !x.biz || x.biz.toLowerCase() === tb); }).forEach(function (x) { if (addEmp(x.name, x.code)) n++; }); keep(); emps(); grid(); say(n ? 'ro.added' : 'ro.nonew', { n: n }); }
      else if (a === 'addemp') { var nm = $('#ro-en', pane), cd = $('#ro-ec', pane); if (!String(nm.value || '').trim()) { say('needemp'); nm.focus(); return; } if (!addEmp(nm.value, cd.value)) { say('ro.already'); return; } nm.value = ''; cd.value = ''; keep(); emps(); grid(); }
      else if (a === 'fillempty') auto(false);
      else if (a === 'fillall') { if (Object.keys(o.grid).length && !confirm(T('ro.fillask'))) return; auto(true); }
      else if (a === 'clear') { if (!confirm(T('ro.clearask'))) return; o.grid = {}; keep(); grid(); }
      else if (a === 'print') print();
      else if (a === 'excel') { if (!o.emps.length) { say('ro.noemp'); return; } var xl = function () { saveBlob(NS.xlsx.write([['Roster', R.rows(ros()), [26]]]), fname('xlsx')); say('done'); }; if (NS.xlsx) xl(); else if (NS.loadLazy) NS.loadLazy(['xlsx.js']).then(xl, function () { say('fail'); }); else say('fail'); }
      else if (a === 'wa') { if (!o.emps.length) { say('ro.noemp'); return; } var tx = R.text(ros(), title()); (navigator.clipboard ? navigator.clipboard.writeText(tx) : Promise.reject()).then(function () { say('ro.copied'); }, function () { say('nocopy'); }); }
      else if (a === 'new') { var keepS = { shifts: o.shifts, emps: o.emps, use: o.use, off: o.off, rotate: o.rotate, title: o.title }; o = Object.assign(fresh(), keepS); keep(); fill(); say(''); }
      else if (a === 'save') {
        if (!o.emps.length) { say('ro.noemp'); return; }
        var r = JSON.parse(JSON.stringify(o)); delete r.sid; delete r.brush;
        var rec = { id: o.sid || 'ro' + Date.now().toString(36), name: title() + ', ' + R.fd(o.start) + ' ' + o.start.slice(0, 4), at: new Date().toISOString(), roster: r };
        saved = [rec].concat(saved.filter(function (x) { return x.id !== rec.id; })).slice(0, 50); o.sid = rec.id; keep();
        persist().then(savedList); say('saved');
      }
    });

    fill(); savedList();
    var empP = window.NSStaff ? NSStaff.list().catch(function () { return []; }) : Promise.resolve([]);
    var bizP = window.NSStore ? NSStore.list('biz').catch(function () { return []; }) : Promise.resolve([]);
    var savP = window.NSStore ? NSStore.ready().then(function () { return NSStore.meta('hr-roster'); }).catch(function () { return null; }) : Promise.resolve(null);
    Promise.all([empP, bizP, savP]).then(function (r) {
      staff = r[0] || []; saved = Array.isArray(r[2]) ? r[2] : [];
      $('#ro-staff', pane).innerHTML = staff.filter(function (x) { return !x.left; }).map(function (x) { return '<option value="' + esc(x.name) + '">' + esc([x.desig, x.code].filter(Boolean).join(' · ')) + '</option>'; }).join('');
      $('#ro-bizs', pane).innerHTML = (r[1] || []).filter(function (b) { return b && b.name; }).map(function (b) { return '<option value="' + esc(b.name) + '">'; }).join('');
      $('[data-ro-empmsg]', pane).textContent = o.emps.length ? T('ro.empcount', { n: o.emps.length }) : (staff.length ? T('ro.havesaved', { n: staff.length }) : T('ro.noemp'));
      savedList();
    });
  }

  var go = function () { root.innerHTML = '<div class="hx-wrap">' + shell() + '</div>'; wire(root.firstChild); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  document.addEventListener('ns-lang', go);
})();
