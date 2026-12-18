/* Employee ID cards, the screen (hr.niveshsahayak.in/id-cards/, <section id="hrid">; screen words NS.t('hrx.*')).
   The business comes from the data home 'biz' (or is typed), employees from NSStaff (meta 'staff', shared with salary slips, HR letters
   and the App). What only a card needs (photo, blood group, phone, emergency contact, valid till, address) is kept per employee in the
   data home meta 'hr-idcards' = { byEmp: { <employee id or name>: {...} }, design, color }. Choices in progress: localStorage ns-hrid.
   Cards and the A4 sheets: idcardcore.js (NSIdCard). Printed cards are English.
   Designed & Developed by: Nivesh Sahayak (https://www.niveshsahayak.in/) */
(function () {
  'use strict';
  var NS = window.NS, C = window.NSIdCard;
  if (!NS || !C) return;
  var root = document.getElementById('hrid');
  if (!root) return;
  var $ = NS.$, esc = NS.esc;
  function T(k, v) { return NS.t('hrx.' + k, v); }
  var KEY = 'ns-hrid', QR = ['https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js', 'sha384-mZT2gIty7ZDdOGkxfP6joZcYdMW1Jvj9dRlfpTmaJAKKXTqzygtB22k7FLe+KZC1'];
  var COLORS = (window.NSLetterhead && NSLetterhead.COLORS) || [['#0E746A', 'Teal'], ['#1E3A8A', 'Navy'], ['#7F1D1D', 'Maroon'], ['#166534', 'Green'], ['#111827', 'Black']];
  function load() { var o = {}; try { o = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) {} return Object.assign({ biz: '', typed: {}, picked: [], cur: '', qr: false, sides: 'after', design: 'band', color: '#0E746A' }, o); }
  function store(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function css() { if (!document.getElementById('idc-css')) { var st = document.createElement('style'); st.id = 'idc-css'; st.textContent = C.CSS; document.head.appendChild(st); } }
  function stName(c) { try { return c ? (NS.stateName(c) || '') : ''; } catch (e) { return ''; } }
  function saveBlob(blob, name) { var a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); }
  function inp(id, k, lab, v, type) { return '<div class="f"><label for="' + id + '">' + esc(lab) + '</label><input id="' + id + '" data-x="' + k + '" autocomplete="off" type="' + (type || 'text') + '" value="' + esc(v || '') + '"></div>'; }

  function shell() {
    return '<div class="hx-grid"><div class="hx-ctl">' +
      '<div class="card"><h3>' + esc(T('id.biz')) + '</h3><div class="fg"><div class="f wide"><label for="id-biz">' + esc(T('bizpick')) + '</label><select id="id-biz"></select></div>' +
      '<div class="f wide" data-id-typed><label for="id-bname">' + esc(T('bname')) + '</label><input id="id-bname" data-t="name" autocomplete="off"></div>' +
      '<div class="f wide" data-id-typed><label for="id-baddr">' + esc(T('baddr')) + '</label><input id="id-baddr" data-t="addrText" autocomplete="off"></div>' +
      '<div class="f" data-id-typed><label for="id-bphone">' + esc(T('bphone')) + '</label><input id="id-bphone" data-t="phone" inputmode="tel" autocomplete="off"></div></div></div>' +
      '<div class="card"><h3>' + esc(T('id.emps')) + '</h3><p class="soft" data-id-empmsg></p>' +
      '<div class="hx-row"><button type="button" class="btn sm" data-id="all">' + esc(T('id.all')) + '</button><button type="button" class="btn sm" data-id="none">' + esc(T('id.none')) + '</button></div>' +
      '<ul class="hx-list" data-id-emps></ul>' +
      '<details class="hx-add"><summary>' + esc(T('id.add')) + '</summary><div class="fg">' + inp('id-an', 'name', T('f.name')) + inp('id-ac', 'code', T('f.code')) + inp('id-ad', 'desig', T('f.desig')) + inp('id-adp', 'dept', T('f.dept')) + inp('id-aj', 'doj', T('f.doj'), '', 'date') +
      '</div><button type="button" class="btn sm" data-id="addemp">' + esc(T('id.addbtn')) + '</button></details></div>' +
      '<div class="card" data-id-xcard><h3 data-id-xh></h3><div class="fg">' +
      '<div class="f wide"><label for="id-photo">' + esc(T('id.photo')) + '</label><input id="id-photo" type="file" accept="image/*"><button type="button" class="btn sm" data-id="nophoto">' + esc(T('id.nophoto')) + '</button></div>' +
      '<div class="f"><label for="id-blood">' + esc(T('id.blood')) + '</label><select id="id-blood" data-e="blood">' + C.BLOOD.map(function (b) { return '<option value="' + b + '">' + esc(b || T('id.noblood')) + '</option>'; }).join('') + '</select></div>' +
      inp('id-phone', 'phone', T('id.phone'), '', 'tel').replace('data-x=', 'data-e=') + inp('id-emg', 'emergency', T('id.emergency')).replace('data-x=', 'data-e=') + inp('id-valid', 'valid', T('id.valid'), '', 'date').replace('data-x=', 'data-e=') +
      '<div class="f wide"><label for="id-addr">' + esc(T('id.addr')) + '</label><textarea id="id-addr" data-e="addr" rows="2"></textarea></div></div></div>' +
      '<div class="card"><h3>' + esc(T('look')) + '</h3><div class="fg">' +
      '<div class="f"><label for="id-design">' + esc(T('id.design')) + '</label><select id="id-design">' + C.DESIGNS.map(function (d) { return '<option value="' + d.id + '">' + esc(T('id.d.' + d.id)) + '</option>'; }).join('') + '</select></div>' +
      '<div class="f"><label for="id-color">' + esc(T('colour')) + '</label><select id="id-color">' + COLORS.map(function (c) { return '<option value="' + c[0] + '">' + esc(c[1]) + '</option>'; }).join('') + '</select></div>' +
      '<div class="f wide"><label for="id-title">' + esc(T('id.title')) + '</label><input id="id-title" maxlength="40" placeholder="Employee identity card"></div>' +
      '<div class="f wide"><label for="id-sides">' + esc(T('id.sides')) + '</label><select id="id-sides"><option value="front">' + esc(T('id.s.front')) + '</option><option value="after">' + esc(T('id.s.after')) + '</option><option value="duplex">' + esc(T('id.s.duplex')) + '</option></select></div>' +
      '<label class="hx-chk"><input type="checkbox" id="id-qr"> ' + esc(T('id.qr')) + '</label></div></div>' +
      '</div><div class="hx-out"><div class="card"><div class="hx-acts">' +
      '<button type="button" class="btn primary" data-id="print">' + esc(T('print')) + '</button><button type="button" class="btn" data-id="pdf">' + esc(T('pdf')) + '</button><button type="button" class="btn" data-id="save">' + esc(T('save')) + '</button></div>' +
      '<p class="soft" data-id-msg role="status" aria-live="polite"></p><p class="soft" data-id-count></p>' +
      '<div class="idc-stage" data-id-stage></div><p class="soft">' + esc(T('id.tip')) + '</p></div></div></div>';
  }

  function wire(pane) {
    var o = load(), bizs = [], emps = [], meta = { byEmp: {} }, qrOk = false, timer = 0, ptimer = 0;
    function ekey(e) { return e.id || ('n:' + (window.NSStaff ? NSStaff.key(e.name) : String(e.name).toLowerCase())); }
    function biz() {
      var b = bizs.filter(function (x) { return x.id === o.biz; })[0];
      if (b) return { name: b.name, addr: b.addr, city: b.city, pin: b.pin, state: stName(b.state), phone: b.phone, logo: b.logo, sign: b.sign };
      return { name: o.typed.name || '', addrText: o.typed.addrText || '', phone: o.typed.phone || '' };
    }
    function mine() { var b = biz().name || ''; return emps.filter(function (e) { return !e.left && (!e.biz || !b || (window.NSStaff ? NSStaff.key(e.biz) === NSStaff.key(b) : true)); }); }
    function say(k, v) { var m = $('[data-id-msg]', pane); if (m) m.textContent = k ? T(k, v) : ''; }
    function cur() { return mine().filter(function (e) { return ekey(e) === o.cur; })[0] || mine()[0] || null; }
    function picked() { var set = {}; o.picked.forEach(function (k) { set[k] = 1; }); return mine().filter(function (e) { return set[ekey(e)]; }); }
    function qrSvg(e) { if (!o.qr || !qrOk || !window.qrcode) return ''; try { var q = window.qrcode(0, 'M'); q.addData(C.qrText(biz(), e)); q.make(); return q.createSvgTag({ cellSize: 2, margin: 0, scalable: true }); } catch (x) { return ''; } }
    function cardOf(e) { return C.card(biz(), e, meta.byEmp[ekey(e)] || {}, { design: o.design, color: o.color, qr: qrSvg(e), title: o.title }); }
    function fillBiz() {
      $('#id-biz', pane).innerHTML = bizs.map(function (b) { return '<option value="' + esc(b.id) + '"' + (b.id === o.biz ? ' selected' : '') + '>' + esc(b.name) + '</option>'; }).join('') + '<option value=""' + (o.biz ? '' : ' selected') + '>' + esc(T('typed')) + '</option>';
      [].forEach.call(pane.querySelectorAll('[data-id-typed]'), function (x) { x.hidden = !!o.biz; });
      $('#id-bname', pane).value = o.typed.name || ''; $('#id-baddr', pane).value = o.typed.addrText || ''; $('#id-bphone', pane).value = o.typed.phone || '';
      $('#id-design', pane).value = o.design; var cs = $('#id-color', pane); cs.value = o.color; if (cs.value !== o.color) { cs.value = COLORS[0][0]; o.color = cs.value; }
      $('#id-sides', pane).value = o.sides; $('#id-qr', pane).checked = !!o.qr; $('#id-title', pane).value = o.title || '';
    }
    function list() {
      var m = mine(), box = $('[data-id-emps]', pane), set = {}; o.picked.forEach(function (k) { set[k] = 1; });
      $('[data-id-empmsg]', pane).textContent = m.length ? T('id.empcount', { n: m.length }) : T('id.noemp');
      var c = cur(); if (c) o.cur = ekey(c);
      box.innerHTML = m.map(function (e) {
        var k = ekey(e);
        return '<li' + (k === o.cur ? ' class="on"' : '') + '><label><input type="checkbox" data-pick="' + esc(k) + '"' + (set[k] ? ' checked' : '') + '> <span>' + esc(e.name) + (e.code ? ' <small>' + esc(e.code) + '</small>' : '') + '</span></label>' +
          '<button type="button" class="btn sm" data-edit="' + esc(k) + '">' + esc(T('id.edit')) + '</button></li>';
      }).join('');
      extras();
    }
    function extras() {
      var e = cur(), card = $('[data-id-xcard]', pane); card.hidden = !e; if (!e) return;
      var x = meta.byEmp[ekey(e)] || {};
      $('[data-id-xh]', pane).textContent = T('id.xh', { name: e.name });
      ['blood', 'phone', 'emergency', 'valid', 'addr'].forEach(function (k) { var f = pane.querySelector('[data-e="' + k + '"]'); if (f) f.value = x[k] || ''; });
      $('[data-id="nophoto"]', pane).hidden = !x.photo;
    }
    function count() {
      var n = picked().length, f = C.fit(C.design(o.design).orient), pages = Math.ceil(n / f.per);
      $('[data-id-count]', pane).textContent = n ? T('id.count', { n: n, p: pages, per: f.per }) : T('id.pickfirst');
    }
    function preview() {
      css(); count();
      var stage = $('[data-id-stage]', pane), e = cur(); if (!stage) return;
      if (!e) { stage.innerHTML = '<p class="soft">' + esc(T('id.noemp')) + '</p>'; return; }
      var c = cardOf(e), s = C.size(c.orient), wpx = s.w * 3.7795, avail = Math.max(140, (stage.clientWidth || 340) - 4), two = avail >= wpx * 2 + 16;
      var k = Math.min(1.6, two ? (avail - 16) / 2 / wpx : avail / wpx);
      function box(h, cap) { return '<figure class="idc-pv"><div style="width:' + Math.floor(wpx * k) + 'px;height:' + Math.floor(s.h * 3.7795 * k) + 'px"><div style="transform:scale(' + k + ');transform-origin:0 0">' + h + '</div></div><figcaption>' + esc(cap) + '</figcaption></figure>'; }
      stage.innerHTML = box(c.front, T('id.front')) + box(c.back, T('id.back'));
    }
    function soon() { clearTimeout(timer); timer = setTimeout(preview, 120); }
    function keep() { store(o); soon(); }
    function persist() { clearTimeout(ptimer); ptimer = setTimeout(function () { if (window.NSStore) NSStore.meta('hr-idcards', Object.assign({}, meta, { design: o.design, color: o.color })).catch(function () {}); }, 600); }
    function pageList() { return C.pagesHtml(picked().map(cardOf), C.design(o.design).orient, o.sides); }
    function need() {
      if (!picked().length) { say('id.pickfirst'); return false; }
      if (!String(biz().name || '').trim()) { say('needbiz'); return false; }
      return true;
    }
    function withQr() { if (!o.qr || qrOk) return Promise.resolve(); return NS.loadJs(QR[0], QR[1]).then(function () { qrOk = true; }, function () { say('id.noqr'); }); }
    function print() {
      if (!need()) return;
      withQr().then(function () {
        var html = '<!doctype html><html><head><meta charset="utf-8"><title>ID cards</title><style>@page{size:A4;margin:0}html,body{margin:0;background:#fff}' + C.CSS + '</style></head><body>' + pageList().join('') + '</body></html>';
        var f = document.createElement('iframe'); f.setAttribute('aria-hidden', 'true'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
        document.body.appendChild(f);
        var w = f.contentWindow, doc = w.document; doc.open(); doc.write(html); doc.close();
        var done = false, go = function () { if (done) return; done = true; try { w.focus(); w.print(); } catch (e) { say('fail'); } setTimeout(function () { f.remove(); }, 60000); };
        var wait = [].slice.call(doc.images || []).filter(function (i) { return !i.complete; });
        if (!wait.length) setTimeout(go, 250); else { var n = wait.length; wait.forEach(function (i) { i.onload = i.onerror = function () { if (!--n) setTimeout(go, 150); }; }); setTimeout(go, 3000); }
      });
    }
    function pdf() {
      if (!need()) return;
      say('busy');
      withQr().then(function () {
        css(); var h = document.createElement('div'); h.style.cssText = 'position:fixed;left:-30000px;top:0'; h.innerHTML = pageList().join(''); document.body.appendChild(h);
        return NS.makePdf(h.querySelectorAll('.idc-page'), 'a4').then(function (blob) { h.remove(); saveBlob(blob, 'ID cards - ' + String(biz().name || 'cards').replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 60) + '.pdf'); say('done'); }, function () { h.remove(); say('fail'); });
      });
    }
    function shrink(file) {
      return new Promise(function (res, rej) {
        if (!file || !/^image\//.test(file.type)) return rej(new Error('type'));
        var r = new FileReader(); r.onerror = rej;
        r.onload = function () {
          var img = new Image(); img.onerror = rej;
          img.onload = function () {
            var k = Math.min(1, 400 / Math.max(img.width, img.height)), cv = document.createElement('canvas');
            cv.width = Math.max(1, Math.round(img.width * k)); cv.height = Math.max(1, Math.round(img.height * k));
            var cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(img, 0, 0, cv.width, cv.height);
            res(cv.toDataURL('image/jpeg', 0.85));
          };
          img.src = r.result;
        };
        r.readAsDataURL(file);
      });
    }
    function setX(k, v) { var e = cur(); if (!e) return; var x = meta.byEmp[ekey(e)] = meta.byEmp[ekey(e)] || {}; if (v) x[k] = v; else delete x[k]; persist(); soon(); }

    pane.addEventListener('input', function (e) {
      var t = e.target, tk = t.getAttribute('data-t'), xk = t.getAttribute('data-e');
      if (tk) { o.typed[tk] = t.value; keep(); return; }
      if (xk && t.tagName !== 'SELECT') setX(xk, t.value);
    });
    pane.addEventListener('change', function (e) {
      var t = e.target;
      if (t.id === 'id-biz') { o.biz = t.value; store(o); fillBiz(); list(); soon(); }
      else if (t.id === 'id-design') { o.design = t.value; keep(); persist(); }
      else if (t.id === 'id-color') { o.color = t.value; keep(); persist(); }
      else if (t.id === 'id-sides') { o.sides = t.value; store(o); }
      else if (t.id === 'id-title') { o.title = t.value.trim(); store(o); soon(); }
      else if (t.id === 'id-qr') { o.qr = t.checked; store(o); withQr().then(soon); }
      else if (t.id === 'id-blood') setX('blood', t.value);
      else if (t.id === 'id-photo') {
        var f = t.files && t.files[0]; if (!f) return;
        shrink(f).then(function (u) { setX('photo', u); extras(); say('id.photook'); }, function () { say('id.photobad'); });
        t.value = '';
      } else if (t.hasAttribute('data-pick')) {
        var k = t.getAttribute('data-pick'); o.picked = o.picked.filter(function (x) { return x !== k; }); if (t.checked) o.picked.push(k); store(o); count();
      }
    });
    pane.addEventListener('click', function (e) {
      var ed = e.target.closest('[data-edit]');
      if (ed) { o.cur = ed.getAttribute('data-edit'); store(o); list(); preview(); var x = $('[data-id-xcard]', pane); if (x && x.scrollIntoView && window.innerWidth < 1000) x.scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
      var b = e.target.closest('[data-id]'); if (!b) return;
      var a = b.getAttribute('data-id');
      if (a === 'all') { o.picked = mine().map(ekey); store(o); list(); count(); }
      else if (a === 'none') { o.picked = []; store(o); list(); count(); }
      else if (a === 'nophoto') { setX('photo', ''); extras(); }
      else if (a === 'print') print();
      else if (a === 'pdf') pdf();
      else if (a === 'save') { clearTimeout(ptimer); (window.NSStore ? NSStore.meta('hr-idcards', Object.assign({}, meta, { design: o.design, color: o.color })) : Promise.resolve()).then(function () { say('saved'); }, function () { say('fail'); }); }
      else if (a === 'addemp') {
        var v = {}; ['name', 'code', 'desig', 'dept', 'doj'].forEach(function (k) { var f = pane.querySelector('.hx-add [data-x="' + k + '"]'); v[k] = f ? String(f.value || '').trim() : ''; });
        if (!v.name) { say('needemp'); return; }
        var rec = { name: v.name, biz: biz().name || '' }; ['code', 'desig', 'dept', 'doj'].forEach(function (k) { if (v[k]) rec[k] = v[k]; });
        var done = function (x) { emps.push(x); o.cur = ekey(x); o.picked.push(o.cur); store(o); list(); preview(); [].forEach.call(pane.querySelectorAll('.hx-add input'), function (f) { f.value = ''; }); say('id.added', { name: x.name }); };
        if (window.NSStaff) NSStaff.put(rec).then(done, function () { say('id.dup'); }); else done(rec);
      }
    });
    var rz = 0; window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { if (pane.isConnected) preview(); }, 200); });

    fillBiz(); list(); preview();
    var listP = window.NSStore ? NSStore.list('biz').catch(function () { return []; }) : Promise.resolve([]);
    var defP = NS.defaultBiz ? NS.defaultBiz().catch(function () {}) : Promise.resolve();
    var empP = window.NSStaff ? NSStaff.list().catch(function () { return []; }) : Promise.resolve([]);
    var metaP = window.NSStore ? NSStore.ready().then(function () { return NSStore.meta('hr-idcards'); }).catch(function () { return null; }) : Promise.resolve(null);
    Promise.all([listP, defP, empP, metaP]).then(function (r) {
      bizs = (r[0] || []).filter(function (b) { return b && b.name; });
      var ids = bizs.map(function (b) { return b.id; });
      if (o.biz && ids.indexOf(o.biz) < 0) o.biz = '';
      else if (!o.biz && !String(o.typed.name || '').trim() && r[1] && r[1].id) o.biz = r[1].id;
      emps = r[2] || [];
      if (r[3] && typeof r[3] === 'object') { meta = { byEmp: r[3].byEmp || {} }; if (r[3].design && !localStorage.getItem(KEY)) { o.design = r[3].design; o.color = r[3].color || o.color; } }
      if (!o.design) o.design = C.DESIGNS[0].id; if (!o.color) o.color = COLORS[0][0];
      store(o); fillBiz(); list(); preview();
      if (o.qr) withQr().then(soon);
    });
  }

  /* a fresh inner box each time (language change), so the listeners are never added twice */
  var go = function () { root.innerHTML = '<div class="hx-wrap">' + shell() + '</div>'; wire(root.firstChild); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  document.addEventListener('ns-lang', go);
})();
