/* HR letters, the screen. Two homes, one code: the free site hr.niveshsahayak.in (<section id="hrl">, screen words NS.t('hr.*'))
   and the NSBiz App section #hrl (Utilities, English only). Pick a letter, the business and the employee; the letter is drawn on
   the business letterhead (lhcore.js designs) or on paper that already has a printed letterhead (top left blank).
   Nothing is typed twice: businesses come from the data home 'biz', employees from NSStaff (meta 'staff', the same list as salary
   slips and the App's Staff screen); a new employee is added to that list when the letter is saved. Saved letters: data home meta
   'hr-letters' (newest first, at most 200). Typing in progress: localStorage ns-hr (letter, values, look).
   Wording and the formats: hrcore.js (NSHr). Printed letters are English.
   Designed & Developed by: Nivesh Sahayak (https://www.niveshsahayak.in/) */
(function () {
  'use strict';
  var NS = window.NS, H = window.NSHr, L = window.NSLetterhead;
  if (!NS || !H || !L) return;
  var $ = NS.$, esc = NS.esc, A = window.NSApp;
  function T(k, v) { return NS.t('hr.' + k, v); }
  var KEY = 'ns-hr', H2C = ['https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js', 'sha384-ZZ1pncU3bQe8y31yfZdMFdSpttDoPmOZg2wguVK9almUodir1PghgT0eY7Mrty8H'];
  function load() { var o = {}; try { o = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) {} return Object.assign({ kind: 'offer', v: {}, biz: '', typed: {}, design: 'classic', color: '#0E746A', paper: 'lh', top: 45, sid: '' }, o); }
  function store(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function css() { if (!document.getElementById('lh-css')) { var st = document.createElement('style'); st.id = 'lh-css'; st.textContent = L.CSS; document.head.appendChild(st); } }
  function stName(c) { try { return c ? (NS.stateName(c) || '') : ''; } catch (e) { return ''; } }
  function fromBiz(b) {
    if (!b) return {};
    var g = String(b.gstin || '').toUpperCase();
    return { name: b.name || '', addr: b.addr || '', city: b.city || '', pin: b.pin || '', state: stName(b.state), phone: b.phone || '', email: b.email || '', web: b.web || '', gstin: g, pan: b.pan || '', cin: b.cin || '', udyam: b.udyam || '', logo: b.logo || '', sign: b.sign || '' };
  }
  function saveBlob(blob, name) { var a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); }
  function fieldHtml(f, v) {
    var k = f[0], ty = f[1], id = 'hr-f-' + k, val = v[k] == null ? '' : v[k], lab = '<label for="' + id + '">' + esc(T('f.' + k)) + '</label>';
    if (ty === 's') return '<div class="f">' + lab + '<select id="' + id + '" data-hv="' + k + '">' + f[2].map(function (x) { return '<option value="' + x + '"' + (String(val) === x ? ' selected' : '') + '>' + esc(T('o.' + k + '.' + (x || 'none'))) + '</option>'; }).join('') + '</select></div>';
    if (ty === 'a' || ty === 'l') return '<div class="f wide">' + lab + '<textarea id="' + id + '" data-hv="' + k + '" rows="' + (ty === 'l' ? 4 : 2) + '"' + (ty === 'l' ? ' placeholder="' + esc(T('ph.' + k)) + '"' : '') + '>' + esc(val) + '</textarea>' + (ty === 'l' ? '<p class="soft">' + esc(T('listhelp')) + '</p>' : '') + '</div>';
    return '<div class="f">' + lab + '<input id="' + id + '" data-hv="' + k + '" autocomplete="off" type="' + (ty === 'd' ? 'date' : 'text') + '"' + (ty === 'n' ? ' inputmode="decimal"' : '') + ' value="' + esc(val) + '"' + (k === 'name' ? ' list="hr-emps"' : '') + '></div>';
  }

  function shell() {
    var app = !!A;
    return '<div class="hr-wrap">' + (app ? '<div class="pane-hd"><h2>' + esc(T('title')) + '</h2></div>' : '') +
      '<div class="hr-grid"><div class="hr-ctl">' +
      '<div class="card"><h3>' + esc(T('pick')) + '</h3><div class="f"><label for="hr-kind">' + esc(T('kind')) + '</label><select id="hr-kind"></select></div></div>' +
      '<div class="card"><h3>' + esc(T('biz')) + '</h3><div class="fg"><div class="f wide"><label for="hr-biz">' + esc(T('bizpick')) + '</label><select id="hr-biz"></select></div>' +
      '<div class="f wide" data-hr-typed><label for="hr-bname">' + esc(T('bname')) + '</label><input id="hr-bname" data-ht="name" autocomplete="off"></div>' +
      '<div class="f wide" data-hr-typed><label for="hr-baddr">' + esc(T('baddr')) + '</label><textarea id="hr-baddr" data-ht="addr" rows="2"></textarea></div>' +
      '<div class="f"><label for="hr-signer">' + esc(T('f.signer')) + '</label><input id="hr-signer" data-hv="signer" autocomplete="off"></div>' +
      '<div class="f"><label for="hr-sdesig">' + esc(T('f.signDesig')) + '</label><input id="hr-sdesig" data-hv="signDesig" autocomplete="off"></div></div></div>' +
      '<div class="card"><h3>' + esc(T('emp')) + '</h3><p class="soft" data-hr-empmsg></p><datalist id="hr-emps"></datalist><div class="fg" data-hr-emp></div></div>' +
      '<div class="card"><h3>' + esc(T('details')) + '</h3><div class="fg"><div class="f"><label for="hr-ref">' + esc(T('f.ref')) + '</label><input id="hr-ref" data-hv="ref" autocomplete="off"></div>' +
      '<div class="f"><label for="hr-date">' + esc(T('f.date')) + '</label><input id="hr-date" data-hv="date" type="date"></div></div><div class="fg" data-hr-fields></div></div>' +
      '<div class="card"><h3>' + esc(T('look')) + '</h3><div class="hr-paper" role="radiogroup" aria-label="' + esc(T('look')) + '">' +
      '<label><input type="radio" name="hr-paper" value="lh"> ' + esc(T('paper.lh')) + '</label><label><input type="radio" name="hr-paper" value="blank"> ' + esc(T('paper.blank')) + '</label></div>' +
      '<div class="fg" data-hr-lh><div class="f"><label for="hr-design">' + esc(T('design')) + '</label><select id="hr-design">' + L.DESIGNS.map(function (d) { return '<option value="' + d.id + '">' + esc(NS.t('lh.d.' + d.id)) + '</option>'; }).join('') + '</select></div>' +
      '<div class="f"><label for="hr-color">' + esc(T('colour')) + '</label><select id="hr-color">' + L.COLORS.map(function (c) { return '<option value="' + c[0] + '">' + esc(c[1]) + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="fg" data-hr-blank><div class="f"><label for="hr-top">' + esc(T('top')) + '</label><input id="hr-top" type="number" min="20" max="100" step="1" inputmode="numeric"></div></div>' +
      '<p class="soft">' + T('lhlink') + '</p></div>' +
      '<div class="card"><h3>' + esc(T('savedh')) + '</h3><div data-hr-saved></div></div>' +
      '</div><div class="hr-out"><div class="card"><div class="hr-acts">' +
      '<button type="button" class="btn primary" data-hr="print">' + esc(T('print')) + '</button><button type="button" class="btn" data-hr="pdf">' + esc(T('pdf')) + '</button>' +
      '<button type="button" class="btn" data-hr="word">' + esc(T('word')) + '</button><button type="button" class="btn" data-hr="copy">' + esc(T('copy')) + '</button>' +
      '<button type="button" class="btn" data-hr="save">' + esc(T('save')) + '</button><button type="button" class="btn" data-hr="new">' + esc(T('new')) + '</button></div>' +
      '<p class="soft" data-hr-msg role="status" aria-live="polite"></p><p class="callout" data-hr-note hidden></p><p class="soft">' + esc(T('warn')) + '</p>' +
      '<p class="soft hr-cap" data-hr-cap></p><div class="lh-stage" data-hr-stage></div></div></div></div></div>';
  }

  function wire(pane) {
    var o = load(), bizs = [], emps = [], saved = [], timer = 0;
    function biz() { var b = bizs.filter(function (x) { return x.id === o.biz; })[0]; return b ? fromBiz(b) : Object.assign({}, o.typed); }
    function opts() { return { design: o.design, color: o.color, show: { bank: false, cin: false, udyam: false }, mono: true, blank: o.paper === 'blank', top: o.top }; }
    function letter() { var l = H.letter(o.kind, o.v, biz()); l.signImg = biz().sign || ''; return l; }
    function say(k, v) { var m = $('[data-hr-msg]', pane); if (m) m.textContent = k ? T(k, v) : ''; }
    function kinds() {
      $('#hr-kind', pane).innerHTML = H.GROUPS.map(function (g) { return '<optgroup label="' + esc(T('g.' + g)) + '">' + Object.keys(H.TPL).filter(function (k) { return H.TPL[k].group === g; }).map(function (k) { return '<option value="' + k + '"' + (k === o.kind ? ' selected' : '') + '>' + esc(T('t.' + k)) + '</option>'; }).join('') + '</optgroup>'; }).join('');
    }
    function fields() {
      var have = {}, emp = H.EMP.filter(function (f) { have[f[0]] = 1; return true; });
      $('[data-hr-emp]', pane).innerHTML = emp.map(function (f) { return fieldHtml(f, o.v); }).join('');
      $('[data-hr-fields]', pane).innerHTML = H.TPL[o.kind].fields.filter(function (f) { return !have[f[0]]; }).map(function (f) { return fieldHtml(f, o.v); }).join('');
      var nt = $('[data-hr-note]', pane), t = H.NOTE[o.kind]; nt.hidden = !t; nt.textContent = t ? T('n.' + o.kind) : '';
    }
    function fillOpts() {
      $('#hr-biz', pane).innerHTML = bizs.map(function (b) { return '<option value="' + esc(b.id) + '"' + (b.id === o.biz ? ' selected' : '') + '>' + esc(b.name) + '</option>'; }).join('') + '<option value=""' + (o.biz ? '' : ' selected') + '>' + esc(T('typed')) + '</option>';
      [].forEach.call(pane.querySelectorAll('[data-hr-typed]'), function (e) { e.hidden = !!o.biz; });
      $('#hr-bname', pane).value = o.typed.name || ''; $('#hr-baddr', pane).value = o.typed.addr || '';
      $('#hr-signer', pane).value = o.v.signer || ''; $('#hr-sdesig', pane).value = o.v.signDesig || '';
      $('#hr-ref', pane).value = o.v.ref || ''; $('#hr-date', pane).value = o.v.date || '';
      [].forEach.call(pane.querySelectorAll('[name="hr-paper"]'), function (r) { r.checked = r.value === o.paper; });
      $('[data-hr-lh]', pane).hidden = o.paper === 'blank'; $('[data-hr-blank]', pane).hidden = o.paper !== 'blank';
      $('#hr-design', pane).value = o.design; var cs = $('#hr-color', pane); cs.value = o.color; if (cs.value !== o.color) cs.value = L.COLORS[0][0];
      $('#hr-top', pane).value = o.top;
    }
    function empList() {
      var b = biz().name || '', mine = emps.filter(function (e) { return !e.biz || !b || NSStaff.key(e.biz) === NSStaff.key(b); });
      $('#hr-emps', pane).innerHTML = mine.map(function (e) { return '<option value="' + esc(e.name) + '">' + esc([e.desig, e.code].filter(Boolean).join(' · ')) + '</option>'; }).join('');
      $('[data-hr-empmsg]', pane).textContent = mine.length ? T('emphelp', { n: mine.length }) : T('empnone');
      return mine;
    }
    function preview() {
      css();
      var stage = $('[data-hr-stage]', pane); if (!stage) return;
      var w = Math.max(200, stage.clientWidth || 600), s = Math.min(1, w / 794), list = L.pages(biz(), opts(), letter());
      stage.innerHTML = list.map(function (h) { return '<div class="lh-pv" style="width:' + Math.floor(794 * s) + 'px;height:' + Math.floor(1123 * s) + 'px"><div class="lh-pv-in" style="transform:scale(' + s + ')">' + h + '</div></div>'; }).join('');
      $('[data-hr-cap]', pane).textContent = list.length > 1 ? T('pages', { n: list.length }) : '';
    }
    function soon() { clearTimeout(timer); timer = setTimeout(preview, 160); }
    function keep() { store(o); soon(); }
    function fname(ext) { return (T('t.' + o.kind) + ' - ' + (o.v.name || '')).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+-\s*$/, '').trim().slice(0, 80) + '.' + ext; }
    function need() {
      if (!String(o.v.name || '').trim()) { say('needemp'); var f = pane.querySelector('[data-hv="name"]'); if (f) f.focus(); return false; }
      if (!String(biz().name || '').trim()) { say('needbiz'); var g = $('#hr-bname', pane); if (g && !o.biz) g.focus(); return false; }
      return true;
    }
    function holder(list) { css(); var h = document.createElement('div'); h.style.cssText = 'position:fixed;left:-30000px;top:0'; h.innerHTML = list.join(''); document.body.appendChild(h); return h; }
    function print() {
      if (!need()) return;
      var html = L.printHtml(L.pages(biz(), opts(), letter()), fname('').replace(/\.$/, ''));
      var f = document.createElement('iframe'); f.setAttribute('aria-hidden', 'true'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
      document.body.appendChild(f);
      var w = f.contentWindow, doc = w.document; doc.open(); doc.write(html); doc.close();
      var done = false, go = function () { if (done) return; done = true; try { w.focus(); w.print(); } catch (e) { say('fail'); } setTimeout(function () { f.remove(); }, 60000); };
      var wait = [].slice.call(doc.images || []).filter(function (i) { return !i.complete; });
      if (!wait.length) setTimeout(go, 250); else { var n = wait.length; wait.forEach(function (i) { i.onload = i.onerror = function () { if (!--n) setTimeout(go, 150); }; }); setTimeout(go, 3000); }
    }
    function pdf() {
      if (!need()) return;
      say('busy'); var h = holder(L.pages(biz(), opts(), letter()));
      NS.makePdf(h.querySelectorAll('.lh-pg'), 'a4').then(function (blob) { h.remove(); saveBlob(blob, fname('pdf')); say('done'); }, function () { h.remove(); say('fail'); });
    }
    function word() {
      if (!need()) return;
      say('busy'); var h = holder([L.sheet(biz(), opts(), '')]);   /* the letterhead alone (blank paper: a white page) goes behind the text */
      NS.loadJs(H2C[0], H2C[1]).then(function () { return window.html2canvas(h.firstChild, { scale: 3, backgroundColor: '#ffffff', logging: false }); })
        .then(function (cv) { return new Promise(function (res) { cv.toBlob(res, 'image/png'); }); })
        .then(function (b) { return b.arrayBuffer(); })
        .then(function (buf) { h.remove(); saveBlob(L.docx(biz(), opts(), letter(), new Uint8Array(buf)), fname('docx')); say('done'); })
        .catch(function () { h.remove(); say('fail'); });
    }
    function savedList() {
      var box = $('[data-hr-saved]', pane); if (!box) return;
      box.innerHTML = saved.length ? '<ul class="hr-list">' + saved.slice(0, 50).map(function (s) {
        return '<li><button type="button" class="linkbtn" data-open="' + esc(s.id) + '">' + esc(T('t.' + s.kind)) + ': ' + esc(s.name || '') + '</button> <small>' + esc(s.ref || '') + (s.ref ? ' · ' : '') + esc(NS.fmtDate ? NS.fmtDate(String(s.at).slice(0, 10)) : String(s.at).slice(0, 10)) + '</small> <button type="button" class="btn sm" data-del="' + esc(s.id) + '" aria-label="' + esc(T('del')) + '" data-noic>✕</button></li>';
      }).join('') + '</ul>' : '<p class="soft">' + esc(T('nosaved')) + '</p>';
    }
    function refs() { return saved.map(function (s) { return s.ref; }); }
    function freshRef() { if (!String(o.v.ref || '').trim()) { o.v.ref = H.nextRef(refs(), NS.fy(o.v.date || '')); var r = $('#hr-ref', pane); if (r) r.value = o.v.ref; } }
    function persist() { return window.NSStore ? NSStore.meta('hr-letters', saved).catch(function () {}) : Promise.resolve(); }
    function save() {
      if (!need()) return;
      var rec = { id: o.sid || 'hr' + Date.now().toString(36), kind: o.kind, name: String(o.v.name || '').trim(), ref: o.v.ref || '', biz: o.biz || '', at: new Date().toISOString(), v: JSON.parse(JSON.stringify(o.v)) };
      saved = [rec].concat(saved.filter(function (x) { return x.id !== rec.id; })).slice(0, 200); o.sid = rec.id; store(o);
      persist().then(savedList);
      /* a new employee joins the shared list (salary slips, the App's Staff screen); one already there is left as it is */
      if (window.NSStaff && !NSStaff.find(rec.name, biz().name)) {
        var e = { name: rec.name, biz: biz().name || '' }; ['code', 'desig', 'dept', 'doj'].forEach(function (k) { if (o.v[k]) e[k] = o.v[k]; });
        NSStaff.put(e).then(function (x) { emps.push(x); empList(); }, function () {});
      }
      say('saved');
    }
    function pickEmp(nm) {
      var e = emps.filter(function (x) { return NSStaff.key(x.name) === NSStaff.key(nm); })[0]; if (!e) return;
      ['code', 'desig', 'dept', 'doj'].forEach(function (k) { if (e[k]) o.v[k] = e[k]; });
      if (e.left && !o.v.lastDay) o.v.lastDay = e.left;
      fields(); keep(); say('filled', { name: e.name });
    }

    pane.addEventListener('input', function (e) {
      var t = e.target, k = t.getAttribute('data-hv'), tk = t.getAttribute('data-ht');
      if (k) { o.v[k] = t.value; keep(); return; }
      if (tk) { o.typed[tk] = t.value; keep(); empList(); return; }
      if (t.id === 'hr-top') { o.top = Math.max(20, Math.min(100, +t.value || 45)); keep(); }
    });
    pane.addEventListener('change', function (e) {
      var t = e.target;
      if (t.id === 'hr-kind') { o.kind = t.value; o.sid = ''; fields(); keep(); say(''); }
      else if (t.id === 'hr-biz') { o.biz = t.value; store(o); fillOpts(); empList(); soon(); }
      else if (t.name === 'hr-paper') { o.paper = t.value; store(o); fillOpts(); soon(); }
      else if (t.id === 'hr-design') { o.design = t.value; keep(); }
      else if (t.id === 'hr-color') { o.color = t.value; keep(); }
      else if (t.getAttribute('data-hv') === 'name') pickEmp(t.value);
      else if (t.getAttribute('data-hv') === 'date' && /^HR\//.test(o.v.ref || '') && o.sid === '') { o.v.ref = ''; freshRef(); keep(); }
    });
    pane.addEventListener('click', function (e) {
      var op = e.target.closest('[data-open]');
      if (op) { var s = saved.filter(function (x) { return x.id === op.getAttribute('data-open'); })[0]; if (s) { o.kind = s.kind; o.v = JSON.parse(JSON.stringify(s.v)); o.sid = s.id; if (s.biz && bizs.some(function (b) { return b.id === s.biz; })) o.biz = s.biz; store(o); kinds(); fillOpts(); fields(); empList(); preview(); say('opened'); window.scrollTo(0, pane.getBoundingClientRect().top + window.scrollY - 70); } return; }
      var dl = e.target.closest('[data-del]');
      if (dl) { if (!confirm(T('delask'))) return; saved = saved.filter(function (x) { return x.id !== dl.getAttribute('data-del'); }); persist().then(savedList); return; }
      var b = e.target.closest('[data-hr]'); if (!b) return;
      var a = b.getAttribute('data-hr');
      if (a === 'print') print(); else if (a === 'pdf') pdf(); else if (a === 'word') word(); else if (a === 'save') save();
      else if (a === 'copy') { (navigator.clipboard ? navigator.clipboard.writeText(H.text(letter(), biz())) : Promise.reject()).then(function () { say('copied'); }, function () { say('nocopy'); }); }
      else if (a === 'new') { var keepBiz = { signer: o.v.signer, signDesig: o.v.signDesig }; o.v = Object.assign({ date: new Date().toISOString().slice(0, 10) }, keepBiz); o.sid = ''; freshRef(); store(o); fillOpts(); fields(); preview(); say(''); }
    });
    var rz = 0; window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { if (pane.isConnected) preview(); }, 200); });

    if (!o.v.date) o.v.date = new Date().toISOString().slice(0, 10);
    kinds(); fillOpts(); fields(); empList(); preview();
    var listP = window.NSStore ? NSStore.list('biz').catch(function () { return []; }) : Promise.resolve([]);
    var defP = A && A.biz ? Promise.resolve(A.biz()) : (NS.defaultBiz ? NS.defaultBiz().catch(function () {}) : Promise.resolve());
    var empP = window.NSStaff ? NSStaff.list().catch(function () { return []; }) : Promise.resolve([]);
    var savP = window.NSStore ? NSStore.ready().then(function () { return NSStore.meta('hr-letters'); }).catch(function () { return null; }) : Promise.resolve(null);
    Promise.all([listP, defP, empP, savP]).then(function (r) {
      bizs = (r[0] || []).filter(function (b) { return b && b.name && !b.sample; }).concat((r[0] || []).filter(function (b) { return b && b.name && b.sample; }));
      var ids = bizs.map(function (b) { return b.id; });
      if (A && r[1] && r[1].id) o.biz = r[1].id;
      else if (o.biz && ids.indexOf(o.biz) < 0) o.biz = '';
      else if (!o.biz && !String(o.typed.name || '').trim() && r[1] && r[1].id) o.biz = r[1].id;
      emps = r[2] || []; saved = Array.isArray(r[3]) ? r[3] : [];
      freshRef(); store(o); fillOpts(); empList(); savedList(); preview();
    });
  }

  if (A && A.addSection) {
    A.addSection('hrl', shell, wire);
    (function () {   /* its line in the App's Utilities menu, like the letterhead maker */
      function link() { var nav = $('.hub-nav'), app = $('#app'); if (!nav || !app || app.getAttribute('data-secs') || $('[data-sec="hrl"]', nav)) return; nav.appendChild(NS.el('a', { href: '#hrl', 'data-sec': 'hrl' }, '<span>' + esc(T('title')) + '</span>')); }
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', link); else link();
    })();
  } else {
    var root = document.getElementById('hrl');
    if (!root) return;
    var go = function () { root.innerHTML = shell(); wire(root); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
    document.addEventListener('ns-lang', go);
  }
  window.NSHrUI = { shell: shell, wire: wire };
})();
