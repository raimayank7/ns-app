/* Licence and document expiry tracker, the screen (expiry.niveshsahayak.in, <section id="exp">; screen words NS.t('ex.*')).
   Left: the form to add or change an item. Right: counts, filters and the list (expired red, due in 30 days amber, later).
   Data: data home meta 'expiry' = { items: [...] } (see expcore.js). Businesses from the data home 'biz'; '-' = My personal.
   A scanned copy (picture or PDF, at most 2 MB; pictures are made smaller first) is kept inside the item as a data address.
   Reminders: a calendar file (.ics with alarms) that phones and Outlook keep after the page is closed, and browser notifications
   while this page is open, asked for only when the person taps "Remind me". Nothing is sent anywhere.
   Printed list, Excel and calendar text are English. Logic: expcore.js (NSExp).
   Designed & Developed by: Nivesh Sahayak (https://www.niveshsahayak.in/) */
(function () {
  'use strict';
  var NS = window.NS, E = window.NSExp;
  if (!NS || !E) return;
  var $ = NS.$, esc = NS.esc;
  function T(k, v) { return NS.t('ex.' + k, v); }
  var KEY = 'ns-exp', TOLD = 'ns-exp-told', MAXF = 2 * 1024 * 1024;
  function today() { return NS.today ? NS.today() : new Date().toISOString().slice(0, 10); }
  function pref() { var o = {}; try { o = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) {} return Object.assign({ biz: '', type: '', st: '', q: '', lastBiz: '-', notify: false }, o); }
  function keepPref(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function saveBlob(blob, name) { if (NS.saveFile) return NS.saveFile(blob, name); var a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); }
  function typeOpts(sel, blank) {
    return (blank ? '<option value="">' + esc(blank) + '</option>' : '') + E.TYPES.map(function (t) { return '<option value="' + t[0] + '"' + (t[0] === sel ? ' selected' : '') + '>' + esc(T('t.' + t[0])) + '</option>'; }).join('');
  }

  function shell() {
    return '<div class="ex-wrap"><div class="ex-grid"><div class="ex-ctl">' +
      '<form class="card" data-ex-form novalidate><h3 data-ex-formh>' + esc(T('add')) + '</h3><div class="fg">' +
      '<div class="f wide"><label for="ex-type">' + esc(T('f.type')) + '</label><select id="ex-type" name="type">' + typeOpts('fssai') + '</select></div>' +
      '<p class="soft wide ex-tnote" data-ex-tnote hidden></p>' +
      '<div class="f wide"><label for="ex-name">' + esc(T('f.name')) + '</label><input id="ex-name" name="name" autocomplete="off" placeholder="' + esc(T('ph.name')) + '"></div>' +
      '<div class="f"><label for="ex-biz">' + esc(T('f.biz')) + '</label><select id="ex-biz" name="biz"></select></div>' +
      '<div class="f"><label for="ex-no">' + esc(T('f.no')) + '</label><input id="ex-no" name="no" autocomplete="off"></div>' +
      '<div class="f wide"><label for="ex-by">' + esc(T('f.by')) + '</label><input id="ex-by" name="by" autocomplete="off" placeholder="' + esc(T('ph.by')) + '"></div>' +
      '<div class="f"><label for="ex-start">' + esc(T('f.start')) + '</label><input id="ex-start" name="start" type="date"></div>' +
      '<div class="f"><label for="ex-exp">' + esc(T('f.exp')) + '</label><input id="ex-exp" name="exp" type="date"></div>' +
      '<div class="f"><label for="ex-before">' + esc(T('f.before')) + '</label><input id="ex-before" name="before" type="number" min="0" max="3650" step="1" inputmode="numeric"></div>' +
      '<div class="f"><label for="ex-cost">' + esc(T('f.cost')) + '</label><input id="ex-cost" name="cost" inputmode="decimal" autocomplete="off"></div>' +
      '<div class="f wide"><label for="ex-notes">' + esc(T('f.notes')) + '</label><textarea id="ex-notes" name="notes" rows="2"></textarea></div>' +
      '<div class="f wide"><label for="ex-file">' + esc(T('f.file')) + '</label><input id="ex-file" type="file" accept="image/*,application/pdf"><p class="soft" data-ex-filemsg></p></div>' +
      '</div><p class="soft">' + esc(T('nodate')) + '</p><div class="ex-acts"><button type="submit" class="btn primary" data-ex-submit>' + esc(T('save')) + '</button>' +
      '<button type="button" class="btn" data-ex="clear">' + esc(T('clear')) + '</button></div><p class="soft" data-ex-msg role="status" aria-live="polite"></p></form>' +
      '<div class="card"><h3>' + esc(T('remh')) + '</h3><p class="soft">' + esc(T('remtext')) + '</p><div class="ex-acts">' +
      '<button type="button" class="btn" data-ex="icsall">' + esc(T('icsall')) + '</button><button type="button" class="btn" data-ex="notify">' + esc(T('notify')) + '</button></div>' +
      '<p class="soft" data-ex-notemsg></p></div>' +
      '</div><div class="ex-out">' +
      '<div class="card"><div class="ex-tiles" data-ex-tiles></div>' +
      '<div class="ex-filt"><div class="f"><label for="ex-fbiz">' + esc(T('fl.biz')) + '</label><select id="ex-fbiz"></select></div>' +
      '<div class="f"><label for="ex-ftype">' + esc(T('fl.type')) + '</label><select id="ex-ftype">' + typeOpts('', T('fl.all')) + '</select></div>' +
      '<div class="f"><label for="ex-q">' + esc(T('fl.q')) + '</label><input id="ex-q" type="search" autocomplete="off" placeholder="' + esc(T('ph.q')) + '"></div></div>' +
      '<div class="ex-acts"><button type="button" class="btn" data-ex="wa">' + esc(T('wa')) + '</button><button type="button" class="btn" data-ex="xlsx">' + esc(T('xlsx')) + '</button>' +
      '<button type="button" class="btn" data-ex="print">' + esc(T('print')) + '</button></div>' +
      '<p class="soft" data-ex-shown></p><div data-ex-list></div></div></div></div></div>';
  }

  function wire(pane) {
    var o = pref(), items = [], bizs = [], editId = '', file = null, ready = false;
    function say(k, v, where) { var m = $(where || '[data-ex-msg]', pane); if (m) m.textContent = k ? T(k, v) : ''; }
    function bizName(it) { var id = it.biz || '-'; if (id === '-') return T('personal'); var b = bizs.filter(function (x) { return x.id === id; })[0]; return b ? b.name : T('oldbiz'); }
    function bizPlain(it) { var id = it.biz || '-'; if (id === '-') return 'Personal'; var b = bizs.filter(function (x) { return x.id === id; })[0]; return b ? b.name : ''; }
    function bizOpts(sel, all) {
      return (all ? '<option value="">' + esc(T('fl.allbiz')) + '</option>' : '') + bizs.map(function (b) { return '<option value="' + esc(b.id) + '"' + (b.id === sel ? ' selected' : '') + '>' + esc(b.name) + '</option>'; }).join('') +
        '<option value="-"' + (sel === '-' ? ' selected' : '') + '>' + esc(T('personal')) + '</option>';
    }
    function persist() { return window.NSStore ? NSStore.meta('expiry', { items: items }).catch(function () { say('nosave'); }) : Promise.resolve(); }
    function form() { return $('[data-ex-form]', pane); }
    function typeNote() {
      var t = E.type($('#ex-type', pane).value), n = $('[data-ex-tnote]', pane);
      n.hidden = !t.note; n.textContent = t.note ? T('tn.' + t.id) : '';
      var b = $('#ex-before', pane); if (!b.dataset.typed) b.value = t.before;
    }
    function fileMsg() { var m = $('[data-ex-filemsg]', pane); m.innerHTML = file ? esc(T('filekept', { name: file.name })) + ' <button type="button" class="linkbtn" data-ex="dropfile">' + esc(T('dropfile')) + '</button>' : ''; }
    function fill(it) {
      var f = form();
      ['type', 'name', 'no', 'by', 'start', 'exp', 'before', 'cost', 'notes'].forEach(function (k) { if (f.elements[k]) f.elements[k].value = it[k] == null ? '' : it[k]; });
      $('#ex-biz', pane).innerHTML = bizOpts(it.biz || o.lastBiz || '-');
      $('#ex-before', pane).dataset.typed = it.before != null && it.before !== '' ? '1' : '';
      if (!f.elements.before.value) f.elements.before.value = E.type(it.type).before;
      file = it.file || null; fileMsg();
      $('#ex-file', pane).value = '';
      $('[data-ex-formh]', pane).textContent = editId ? T('edit') : T('add');
      var t = E.type(f.elements.type.value), n = $('[data-ex-tnote]', pane); n.hidden = !t.note; n.textContent = t.note ? T('tn.' + t.id) : '';
    }
    function blank() { editId = ''; fill({ type: 'fssai', biz: o.lastBiz || '-' }); say(''); }

    function tiles() {
      var tdy = today(), c = E.counts(E.filter(items, { biz: o.biz }, tdy), tdy);
      $('[data-ex-tiles]', pane).innerHTML = ['expired', 'due', 'later', 'none'].map(function (s) {
        return '<button type="button" class="ex-tile ex-' + s + (o.st === s ? ' on' : '') + '" data-st="' + s + '" aria-pressed="' + (o.st === s) + '"><b>' + c[s] + '</b><span>' + esc(T('st.' + s)) + '</span></button>';
      }).join('');
    }
    function line(it, tdy) {
      var s = E.status(it, tdy), d = E.left(it, tdy), when;
      if (d === null) when = T('nodue');
      else if (d < 0) when = T('was', { date: E.fdate(it.exp), n: -d });
      else if (d === 0) when = T('today');
      else when = T('in', { date: E.fdate(it.exp), n: d });
      var meta = [esc(T('t.' + (E.type(it.type).id))), it.no ? esc(it.no) : '', esc(bizName(it))].filter(Boolean).join(' · ');
      var rem = E.remindNow(it, tdy) && s !== 'expired' ? '<span class="ex-badge">' + esc(T('renewnow')) + '</span>' : '';
      var hist = (it.hist || []).length ? '<details class="ex-hist"><summary>' + esc(T('hist', { n: it.hist.length })) + '</summary><ul>' + it.hist.slice().reverse().map(function (h) {
        return '<li>' + esc((E.fdate(h.start) || '?') + ' – ' + (E.fdate(h.exp) || '?')) + (h.cost ? ' · ' + esc(E.money(h.cost)) : '') + '</li>'; }).join('') + '</ul></details>' : '';
      return '<li class="ex-item ex-' + s + '" data-id="' + esc(it.id) + '"><div class="ex-main"><b>' + esc(E.title(it)) + '</b> ' + rem + '<div class="soft">' + meta + '</div>' +
        '<div class="ex-when">' + esc(when) + (it.cost ? ' · ' + esc(E.money(it.cost)) : '') + '</div>' + hist + '<div data-ex-renewbox></div></div>' +
        '<div class="ex-row-acts">' + (E.isDate(it.exp) ? '<button type="button" class="btn sm" data-ex="renew">' + esc(T('renew')) + '</button><button type="button" class="btn sm" data-ex="ics1">' + esc(T('ics1')) + '</button>' : '') +
        (it.file ? '<button type="button" class="btn sm" data-ex="view">' + esc(T('view')) + '</button>' : '') +
        '<button type="button" class="btn sm" data-ex="edit">' + esc(T('editb')) + '</button><button type="button" class="btn sm" data-ex="del" aria-label="' + esc(T('del')) + '" data-noic>✕</button></div></li>';
    }
    function shown() { return E.sort(E.filter(items, o, today()), today()); }
    function list() {
      var tdy = today(), L = shown(), box = $('[data-ex-list]', pane);
      $('[data-ex-shown]', pane).textContent = items.length ? T('shown', { n: L.length, all: items.length }) : '';
      box.innerHTML = !ready ? '<div class="shim" style="height:120px"></div>' : !items.length ? '<p class="soft">' + esc(T('empty')) + '</p>' : !L.length ? '<p class="soft">' + esc(T('nomatch')) + '</p>' :
        '<ul class="ex-list">' + L.map(function (it) { return line(it, tdy); }).join('') + '</ul>';
    }
    function draw() { tiles(); list(); }
    function filters() { $('#ex-fbiz', pane).innerHTML = bizOpts(o.biz, true); $('#ex-ftype', pane).value = o.type; $('#ex-q', pane).value = o.q; }
    function byId(id) { return items.filter(function (x) { return x.id === id; })[0]; }
    function put(it) { items = [it].concat(items.filter(function (x) { return x.id !== it.id; })); return persist().then(draw); }

    /* a picture is made smaller (longest side 1600 px, JPEG) before it is kept; a PDF is kept as it is if it fits */
    function readFile(f) {
      return new Promise(function (res, rej) {
        if (/^image\//.test(f.type)) {
          var u = URL.createObjectURL(f), img = new Image();
          img.onload = function () {
            var k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
            c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
            var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
            var q = 0.82, d = c.toDataURL('image/jpeg', q); while (d.length * 0.75 > MAXF && q > 0.4) { q -= 0.15; d = c.toDataURL('image/jpeg', q); }
            if (d.length * 0.75 > MAXF) return rej(new Error('big'));
            res({ name: f.name.replace(/\.[^.]+$/, '') + '.jpg', type: 'image/jpeg', data: d });
          };
          img.onerror = function () { URL.revokeObjectURL(u); rej(new Error('read')); };
          img.src = u;
        } else if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) {
          if (f.size > MAXF) return rej(new Error('big'));
          var r = new FileReader(); r.onload = function () { res({ name: f.name, type: 'application/pdf', data: r.result }); }; r.onerror = function () { rej(new Error('read')); }; r.readAsDataURL(f);
        } else rej(new Error('kind'));
      });
    }
    function viewFile(it) {
      var d = it.file.data, bin = atob(d.split(',')[1] || ''), a = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
      var u = URL.createObjectURL(new Blob([a], { type: it.file.type })), w = window.open(u, '_blank', 'noopener');
      if (!w) saveBlob(new Blob([a], { type: it.file.type }), it.file.name);
      setTimeout(function () { URL.revokeObjectURL(u); }, 60000);
    }
    function icsSave(arr, name) {
      if (!arr.some(function (x) { return E.isDate(x.exp); })) { say('noics'); return; }
      saveBlob(new Blob([E.ics(arr, { bizName: bizPlain })], { type: 'text/calendar;charset=utf-8' }), name);
      say('icsdone');
    }
    function printList() {
      var tdy = today(), rw = E.rows(shown(), tdy, { bizName: bizPlain }), keep = [0, 1, 2, 3, 5, 7, 8, 10];
      var html = '<!doctype html><html><head><meta charset="utf-8"><title>Licence and document expiry list</title><style>@page{size:A4 landscape;margin:12mm}body{font:11pt Arial,sans-serif;color:#000}h1{font-size:15pt;margin:0 0 4px}p{margin:0 0 10px;font-size:9.5pt}table{width:100%;border-collapse:collapse}th,td{border:1px solid #999;padding:4px 6px;text-align:left;vertical-align:top;font-size:9.5pt}th{background:#eee}td.n{text-align:right}tr.x td:first-child{font-weight:bold}</style></head><body>' +
        '<h1>Licence and document expiry list</h1><p>As on ' + esc(E.fdate(tdy)) + '. ' + (rw.length - 1) + ' item' + (rw.length === 2 ? '' : 's') + '.</p><table><thead><tr>' + keep.map(function (i) { return '<th>' + esc(rw[0][i]) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        rw.slice(1).map(function (r) { return '<tr' + (r[0] === 'Expired' || r[0] === 'Due soon' ? ' class="x"' : '') + '>' + keep.map(function (i) { return '<td' + (i === 8 || i === 10 ? ' class="n"' : '') + '>' + esc(i === 10 && r[i] !== '' ? Number(r[i]).toLocaleString('en-IN') : r[i]) + '</td>'; }).join('') + '</tr>'; }).join('') +
        '</tbody></table></body></html>';
      var f = document.createElement('iframe'); f.setAttribute('aria-hidden', 'true'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
      document.body.appendChild(f); var w = f.contentWindow; w.document.open(); w.document.write(html); w.document.close();
      setTimeout(function () { try { w.focus(); w.print(); } catch (e) { say('fail'); } setTimeout(function () { f.remove(); }, 60000); }, 250);
    }
    /* browser notifications while this page is open: once a day for each item whose remind day has come */
    function told() { try { return JSON.parse(localStorage.getItem(TOLD) || '{}') || {}; } catch (e) { return {}; } }
    function remindCheck() {
      if (!o.notify || !('Notification' in window) || Notification.permission !== 'granted') return;
      var tdy = today(), t = told(), n = 0;
      E.sort(items, tdy).forEach(function (it) {
        if (!E.remindNow(it, tdy) || t[it.id] === tdy || n >= 5) return;
        var d = E.left(it, tdy);
        try { new Notification(T('nt.title'), { body: E.title(it) + ': ' + (d === 0 ? T('today') : T('in', { date: E.fdate(it.exp), n: d })), tag: 'ns-exp-' + it.id }); } catch (e) { return; }
        t[it.id] = tdy; n++;
      });
      try { localStorage.setItem(TOLD, JSON.stringify(t)); } catch (e) {}
    }
    function notifyMsg() {
      var m = $('[data-ex-notemsg]', pane);
      if (!('Notification' in window)) { m.textContent = T('nt.none'); return; }
      m.textContent = o.notify && Notification.permission === 'granted' ? T('nt.on') : Notification.permission === 'denied' ? T('nt.denied') : '';
    }

    form().addEventListener('submit', function (e) {
      e.preventDefault();
      var f = form(), v = {};
      ['type', 'name', 'no', 'by', 'start', 'exp', 'before', 'cost', 'notes'].forEach(function (k) { v[k] = String(f.elements[k].value || '').trim(); });
      v.biz = $('#ex-biz', pane).value || '-';
      if (v.exp && !E.isDate(v.exp)) { say('baddate'); f.elements.exp.focus(); return; }
      if (v.start && v.exp && v.start > v.exp) { say('order'); f.elements.start.focus(); return; }
      if (v.cost && !isFinite(E.num(v.cost))) v.cost = '';
      if (!v.name && !v.no && !v.exp) { say('needsome'); f.elements.name.focus(); return; }
      var old = editId ? byId(editId) : null, now = new Date().toISOString();
      var it = Object.assign({}, old || { id: E.newId(), at: now, hist: [] }, v, { file: file, upd: now });
      o.lastBiz = v.biz; keepPref(o);
      put(it).then(function () { say(old ? 'updated' : 'added', { name: E.title(it) }); });
      editId = ''; fill({ type: v.type, biz: v.biz }); $('#ex-name', pane).focus();
    });
    pane.addEventListener('input', function (e) {
      var t = e.target;
      if (t.id === 'ex-q') { o.q = t.value; keepPref(o); list(); }
      else if (t.id === 'ex-before') t.dataset.typed = t.value ? '1' : '';
    });
    pane.addEventListener('change', function (e) {
      var t = e.target;
      if (t.id === 'ex-type') typeNote();
      else if (t.id === 'ex-fbiz') { o.biz = t.value; keepPref(o); draw(); }
      else if (t.id === 'ex-ftype') { o.type = t.value; keepPref(o); draw(); }
      else if (t.id === 'ex-file' && t.files && t.files[0]) {
        say('reading');
        readFile(t.files[0]).then(function (x) { file = x; fileMsg(); say(''); }, function (err) { t.value = ''; say(err.message === 'big' ? 'filebig' : err.message === 'kind' ? 'filekind' : 'fail'); });
      }
    });
    pane.addEventListener('click', function (e) {
      var tile = e.target.closest('[data-st]');
      if (tile) { var s = tile.getAttribute('data-st'); o.st = o.st === s ? '' : s; keepPref(o); draw(); return; }
      var b = e.target.closest('[data-ex]'); if (!b) return;
      var a = b.getAttribute('data-ex'), row = b.closest('[data-id]'), it = row ? byId(row.getAttribute('data-id')) : null;
      if (a === 'clear') blank();
      else if (a === 'dropfile') { file = null; fileMsg(); }
      else if (a === 'edit' && it) { editId = it.id; fill(it); say('editing', { name: E.title(it) }); form().scrollIntoView({ block: 'start', behavior: 'smooth' }); $('#ex-name', pane).focus({ preventScroll: true }); }
      else if (a === 'del' && it) { if (!confirm(T('delask', { name: E.title(it) }))) return; items = items.filter(function (x) { return x.id !== it.id; }); if (editId === it.id) blank(); persist().then(draw); }
      else if (a === 'view' && it) viewFile(it);
      else if (a === 'ics1' && it) icsSave([it], E.title(it).replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 60) + ' - expiry reminder.ics');
      else if (a === 'icsall') icsSave(items, 'Expiry reminders - all.ics');
      else if (a === 'renew' && it) {
        var box = $('[data-ex-renewbox]', row);
        if (box.innerHTML) { box.innerHTML = ''; return; }
        var guess = E.addDays(it.exp, 365);
        box.innerHTML = '<div class="ex-renew"><div class="f"><label for="ex-rn-' + esc(it.id) + '">' + esc(T('newexp')) + '</label><input id="ex-rn-' + esc(it.id) + '" type="date" data-rn-exp value="' + guess + '"></div>' +
          '<div class="f"><label for="ex-rc-' + esc(it.id) + '">' + esc(T('f.cost')) + '</label><input id="ex-rc-' + esc(it.id) + '" data-rn-cost inputmode="decimal" value="' + esc(it.cost || '') + '"></div>' +
          '<button type="button" class="btn primary sm" data-ex="renewok">' + esc(T('renewok')) + '</button></div>';
        $('[data-rn-exp]', box).focus();
      }
      else if (a === 'renewok' && it) {
        var bx = $('[data-ex-renewbox]', row), ne = $('[data-rn-exp]', bx).value, nc = $('[data-rn-cost]', bx).value;
        var r; try { r = E.renew(it, ne, { cost: nc, on: today() }); } catch (err) { say(err.message === 'earlier' ? 'rn.earlier' : 'baddate'); return; }
        put(r).then(function () { say('renewed', { name: E.title(r), date: E.fdate(r.exp) }); });
      }
      else if (a === 'wa') { var txt = E.dueText(E.filter(items, { biz: o.biz }, today()), today(), { bizName: bizPlain }); window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank', 'noopener'); }
      else if (a === 'xlsx') {
        if (!NS.xlsx) { say('fail'); return; }
        if (!items.length) { say('empty'); return; }
        saveBlob(NS.xlsx.write([['Expiry list', E.rows(shown(), today(), { bizName: bizPlain }), [12, 34, 30, 22, 22, 22, 12, 12, 10, 12, 12, 10, 40]]]), 'Licence and document expiry list.xlsx'); say('done');
      }
      else if (a === 'print') { if (!shown().length) { say('nomatch'); return; } printList(); }
      else if (a === 'notify') {
        if (!('Notification' in window)) { notifyMsg(); return; }
        Notification.requestPermission().then(function (p) { o.notify = p === 'granted'; keepPref(o); notifyMsg(); if (o.notify) { remindCheck(); } });
      }
    });

    blank(); filters(); draw(); notifyMsg();
    var bizP = window.NSStore ? NSStore.list('biz').catch(function () { return []; }) : Promise.resolve([]);
    var dataP = window.NSStore ? NSStore.ready().then(function () { return NSStore.meta('expiry'); }).catch(function () { return null; }) : Promise.resolve(null);
    Promise.all([bizP, dataP]).then(function (r) {
      bizs = (r[0] || []).filter(function (b) { return b && b.name && !b.sample; });
      items = r[1] && Array.isArray(r[1].items) ? r[1].items : [];
      if (o.biz && o.biz !== '-' && !bizs.some(function (b) { return b.id === o.biz; })) o.biz = '';
      if (o.lastBiz !== '-' && !bizs.some(function (b) { return b.id === o.lastBiz; })) o.lastBiz = bizs[0] ? bizs[0].id : '-';
      ready = true; $('#ex-biz', pane).innerHTML = bizOpts(o.lastBiz); filters(); draw(); remindCheck();
    });
    var tick = setInterval(function () { if (!pane.isConnected) { clearInterval(tick); return; } draw(); remindCheck(); }, 3600 * 1000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden && pane.isConnected && ready) { draw(); remindCheck(); } });
  }

  var root = document.getElementById('exp');
  if (!root) return;
  var go = function () { root.innerHTML = shell(); wire(root); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  document.addEventListener('ns-lang', go);
  window.NSExpUI = { shell: shell, wire: wire };
})();
