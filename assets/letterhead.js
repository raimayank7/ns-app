/* Letterhead maker, the screen. Two homes, one code: the NSBiz App section #lh (Utilities, English only) and the free site
   letterhead.niveshsahayak.in (its page holds <section id="lh">; screen words NS.t('lh.*'), 23 languages as packs arrive).
   Business details come from the saved businesses (data home 'biz'), so nothing is typed twice; anything changed here is kept for the
   letterhead only (localStorage ns-lh: design, colour, ticks, changes per business, typed details, letter draft), never written back
   to the business. Drawing, pages, print page and the Word file: lhcore.js (NSLetterhead).
   Designed & Developed by: Nivesh Sahayak (https://www.niveshsahayak.in/) */
(function () {
  'use strict';
  var NS = window.NS, L = window.NSLetterhead;
  if (!NS || !L) return;
  var $ = NS.$, esc = NS.esc, A = window.NSApp;
  function T(k, v) { return NS.t('lh.' + k, v); }
  var KEY = 'ns-lh';
  var FIELDS = [['name', 'text', 1], ['tag', 'text', 1], ['addr', 'area', 1], ['city', 'text'], ['pin', 'num'], ['state', 'text'], ['phone', 'tel'], ['email', 'email'], ['web', 'url'],
    ['gstin', 'up'], ['pan', 'up'], ['cin', 'up'], ['udyam', 'up'], ['bank', 'text'], ['acc', 'num'], ['ifsc', 'up']];
  var SHOW = ['logo', 'addr', 'phone', 'email', 'web', 'gstin', 'pan', 'cin', 'udyam', 'bank'];
  var H2C = ['https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js', 'sha384-ZZ1pncU3bQe8y31yfZdMFdSpttDoPmOZg2wguVK9almUodir1PghgT0eY7Mrty8H'];
  function load() { var o = {}; try { o = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) {} return Object.assign({ design: 'classic', color: '#0E746A', show: { bank: false, cin: false, udyam: false }, mono: true, src: '', over: {}, typed: {}, letter: {} }, o); }
  function store(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { try { var c = Object.assign({}, o); c.over = {}; localStorage.setItem(KEY, JSON.stringify(c)); } catch (x) {} } }
  function css() { if (!document.getElementById('lh-css')) { var st = document.createElement('style'); st.id = 'lh-css'; st.textContent = L.CSS; document.head.appendChild(st); } }
  function stName(c) { try { return c ? (NS.stateName(c) || '') : ''; } catch (e) { return ''; } }
  /* the saved business as letterhead details (PAN read from a valid GSTIN) */
  function fromBiz(b) {
    if (!b) return {};
    var g = String(b.gstin || '').toUpperCase(), pan = /^\d{2}[A-Z]{5}\d{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/.test(g) ? g.slice(2, 12) : '';
    return { name: b.name || '', tag: '', addr: b.addr || '', city: b.city || '', pin: b.pin || '', state: stName(b.state), phone: b.phone || '', email: b.email || '', web: b.web || '', gstin: g, pan: b.pan || pan,
      cin: b.cin || '', udyam: b.udyam || '', bank: b.bankName || '', acc: b.bankAcc || '', ifsc: b.bankIfsc || '', logo: b.logo || '', sign: b.sign || '' };
  }
  function shrink(file) {   /* a picture made small enough to keep (max 600 px), as a data address */
    return new Promise(function (res, rej) {
      var r = new FileReader(); r.onerror = rej;
      r.onload = function () { var im = new Image(); im.onerror = rej; im.onload = function () { var s = Math.min(1, 600 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/png')); }; im.src = r.result; };
      r.readAsDataURL(file);
    });
  }
  function saveBlob(blob, name) { var a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); }
  function fname(d, ext) { return (String(d.name || 'Business').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 60) || 'Business') + ' letterhead.' + ext; }

  function shell() {
    var app = !!A;
    return '<div class="lh-wrap">' + (app ? '<div class="pane-hd"><h2>' + esc(T('title')) + '</h2></div>' : '') +
      '<p class="soft lh-intro">' + esc(T('intro')) + '</p>' +
      '<div class="lh-grid"><div class="lh-ctl">' +
      '<div class="card"><h3>' + esc(T('biz')) + '</h3><div class="f"><label for="lh-src">' + esc(T('bizpick')) + '</label><select id="lh-src"></select></div><p class="soft" data-lh-bizmsg></p>' +
      '<div class="fg lh-fields">' + FIELDS.map(function (f) {
        var id = 'lh-f-' + f[0], lab = '<label for="' + id + '">' + esc(T('f.' + f[0])) + '</label>';
        if (f[1] === 'area') return '<div class="f wide">' + lab + '<textarea id="' + id + '" data-lf="' + f[0] + '" rows="2" autocomplete="off"></textarea></div>';
        return '<div class="f' + (f[2] ? ' wide' : '') + '">' + lab + '<input id="' + id + '" data-lf="' + f[0] + '" autocomplete="off" type="' + (f[1] === 'email' ? 'email' : f[1] === 'tel' ? 'tel' : 'text') + '"' + (f[1] === 'num' || f[1] === 'tel' ? ' inputmode="numeric"' : '') + (f[1] === 'up' ? ' style="text-transform:uppercase"' : '') + '></div>';
      }).join('') + '</div>' +
      '<div class="f"><label for="lh-logo">' + esc(T('logo')) + '</label><div class="lh-logo-row"><input id="lh-logo" type="file" accept="image/*"><button type="button" class="btn sm" data-lh="nologo" data-noic>' + esc(T('logo_none')) + '</button></div><p class="soft" data-lh-logomsg></p></div>' +
      '<p class="soft">' + esc(T('edits')) + ' <button type="button" class="linkbtn" data-lh="reset">' + esc(T('reset')) + '</button></p></div>' +
      '<div class="card"><h3>' + esc(T('design')) + '</h3><div class="lh-designs" role="radiogroup" aria-label="' + esc(T('design')) + '" data-lh-designs></div>' +
      '<h3>' + esc(T('colour')) + '</h3><div class="lh-colors" data-lh-colors>' + L.COLORS.map(function (c) { return '<button type="button" class="lh-sw" data-color="' + c[0] + '" style="background:' + c[0] + '" title="' + esc(c[1]) + '" aria-label="' + esc(c[1]) + '"></button>'; }).join('') +
      '<label class="lh-own">' + esc(T('own')) + ' <input type="color" id="lh-color"></label></div>' +
      '<h3>' + esc(T('show')) + '</h3><div class="lh-chk">' + SHOW.map(function (k) { return '<label><input type="checkbox" data-ls="' + k + '"> ' + esc(T('s.' + k)) + '</label>'; }).join('') +
      '<label><input type="checkbox" id="lh-mono"> ' + esc(T('mono')) + '</label></div></div>' +
      '<details class="card lh-letter"' + (L.hasLetter(load().letter) ? ' open' : '') + '><summary><h3>' + esc(T('letter')) + '</h3></summary><p class="soft">' + esc(T('letterh')) + '</p>' +
      '<div class="fg"><div class="f"><label for="lh-l-ref">' + esc(T('l.ref')) + '</label><input id="lh-l-ref" data-ll="ref" autocomplete="off"></div><div class="f"><label for="lh-l-date">' + esc(T('l.date')) + '</label><input id="lh-l-date" data-ll="date" type="date"></div>' +
      '<div class="f wide"><label for="lh-l-to">' + esc(T('l.to')) + '</label><textarea id="lh-l-to" data-ll="to" rows="3"></textarea></div>' +
      '<div class="f wide"><label for="lh-l-subj">' + esc(T('l.subj')) + '</label><input id="lh-l-subj" data-ll="subj" autocomplete="off"></div>' +
      '<div class="f wide"><label for="lh-l-body">' + esc(T('l.body')) + '</label><textarea id="lh-l-body" data-ll="body" rows="9" placeholder="' + esc(T('l.bodyph')) + '"></textarea></div>' +
      '<div class="f"><label for="lh-l-close">' + esc(T('l.close')) + '</label><input id="lh-l-close" data-ll="close" placeholder="Yours faithfully,"></div><div class="f"><label for="lh-l-signer">' + esc(T('l.signer')) + '</label><input id="lh-l-signer" data-ll="signer"></div>' +
      '<div class="f"><label for="lh-l-desig">' + esc(T('l.desig')) + '</label><input id="lh-l-desig" data-ll="desig" placeholder="Proprietor"></div></div>' +
      '<label class="lh-one"><input type="checkbox" data-ll="sign"> ' + esc(T('l.sign')) + '</label> <button type="button" class="btn sm" data-lh="clear" data-noic>' + esc(T('l.clear')) + '</button></details>' +
      '</div><div class="lh-out"><div class="card lh-pvcard"><div class="lh-acts"><button type="button" class="btn primary" data-lh="print" data-ic="print">' + esc(T('print')) + '</button>' +
      '<button type="button" class="btn" data-lh="pdf" data-ic="pdf">' + esc(T('pdf')) + '</button><button type="button" class="btn" data-lh="word" data-ic="doc">' + esc(T('word')) + '</button></div>' +
      '<p class="soft" data-lh-msg role="status"></p><div class="lh-stage" data-lh-stage aria-label="' + esc(T('pv')) + '"></div><p class="soft" data-lh-cap></p><p class="soft">' + esc(T('wordh')) + '</p><p class="soft">' + esc(T('tip')) + '</p></div></div></div></div>';
  }

  function wire(outer) {
    /* listeners go on the screen's own wrapper, made new at every drawing, so they never pile up on a panel the App reuses */
    var pane = outer.querySelector('.lh-wrap') || outer;
    css();
    var o = load(), bizs = [], cur = {}, signImg = '', timer = 0;
    function src() { return o.src || ''; }
    function base() { var b = bizs.filter(function (x) { return x.id === src(); })[0]; return b ? fromBiz(b) : Object.assign({}, o.typed || {}); }
    function data() { var d = Object.assign({}, base(), src() ? (o.over[src()] || {}) : {}); signImg = d.sign || ''; return d; }
    function fillForm() {
      cur = data();
      FIELDS.forEach(function (f) { var e = pane.querySelector('[data-lf="' + f[0] + '"]'); if (e && document.activeElement !== e) e.value = cur[f[0]] || ''; });
      $('[data-lh-logomsg]', pane).textContent = cur.logo ? T('logo_yes') : T('logo_no');
      var msg = $('[data-lh-bizmsg]', pane); msg.textContent = bizs.length ? '' : T('nobiz');
    }
    function fillOpts() {
      $('#lh-src', pane).innerHTML = bizs.map(function (b) { return '<option value="' + esc(b.id) + '"' + (b.id === src() ? ' selected' : '') + '>' + esc(b.name || '') + '</option>'; }).join('') + '<option value=""' + (src() ? '' : ' selected') + '>' + esc(T('typed')) + '</option>';
      [].forEach.call(pane.querySelectorAll('[data-ls]'), function (c) { c.checked = o.show[c.getAttribute('data-ls')] !== false; });
      $('#lh-mono', pane).checked = o.mono !== false;
      $('#lh-color', pane).value = L.pal(o.color).c.toLowerCase();
      [].forEach.call(pane.querySelectorAll('[data-ll]'), function (e) { var v = (o.letter || {})[e.getAttribute('data-ll')]; if (e.type === 'checkbox') e.checked = !!v; else e.value = v || ''; });
    }
    function opts() { return { design: o.design, color: o.color, show: o.show, mono: o.mono !== false }; }
    function letter() { var l = Object.assign({}, o.letter || {}); l.signImg = signImg; return l; }
    function drawDesigns() {
      var box = $('[data-lh-designs]', pane), d = cur;
      box.innerHTML = L.DESIGNS.map(function (x) {
        return '<button type="button" class="lh-dz' + (x.id === o.design ? ' on' : '') + '" role="radio" aria-checked="' + (x.id === o.design) + '" data-design="' + x.id + '"><span class="lh-mini"><span class="lh-mini-in">' + L.sheet(d, Object.assign(opts(), { design: x.id }), '') + '</span></span><span class="lh-dn">' + esc(T('d.' + x.id)) + '</span></button>';
      }).join('');
      [].forEach.call(pane.querySelectorAll('.lh-sw'), function (b) { b.classList.toggle('on', b.getAttribute('data-color').toUpperCase() === L.pal(o.color).c); });
    }
    function drawPreview() {
      var stage = $('[data-lh-stage]', pane), w = Math.max(200, stage.clientWidth || 600), s = Math.min(1, w / 794), list = L.pages(cur, opts(), letter());
      stage.innerHTML = list.map(function (h) { return '<div class="lh-pv" style="width:' + Math.floor(794 * s) + 'px;height:' + Math.floor(1123 * s) + 'px"><div class="lh-pv-in" style="transform:scale(' + s + ')">' + h + '</div></div>'; }).join('');
      $('[data-lh-cap]', pane).textContent = list.length > 1 ? T('pages', { n: list.length }) : T('page1');
    }
    function drawAll() { fillForm(); drawDesigns(); drawPreview(); }
    function soon() { clearTimeout(timer); timer = setTimeout(function () { cur = data(); drawDesigns(); drawPreview(); }, 160); }
    function sheets() { css(); var holder = document.createElement('div'); holder.style.cssText = 'position:fixed;left:-30000px;top:0'; holder.innerHTML = L.pages(cur, opts(), letter()).join(''); document.body.appendChild(holder); return holder; }
    function need() { if (!String(cur.name || '').trim()) { var m = $('[data-lh-msg]', pane); m.textContent = T('needname'); var f = pane.querySelector('[data-lf="name"]'); if (f) f.focus(); return false; } return true; }
    function say(k, v) { $('[data-lh-msg]', pane).textContent = k ? T(k, v) : ''; }
    function print() {
      if (!need()) return;
      var html = L.printHtml(L.pages(cur, opts(), letter()), fname(cur, '').replace(/\.$/, ''));
      var f = document.createElement('iframe'); f.setAttribute('aria-hidden', 'true'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
      document.body.appendChild(f);
      var w = f.contentWindow, doc = w.document; doc.open(); doc.write(html); doc.close();
      var done = false, go = function () { if (done) return; done = true; try { w.focus(); w.print(); } catch (e) { say('fail'); } setTimeout(function () { f.remove(); }, 60000); };
      var imgs = [].slice.call(doc.images || []), wait = imgs.filter(function (i) { return !i.complete; });
      if (!wait.length) setTimeout(go, 250); else { var n = wait.length; wait.forEach(function (i) { i.onload = i.onerror = function () { if (!--n) setTimeout(go, 150); }; }); setTimeout(go, 3000); }
    }
    function pdf() {
      if (!need()) return;
      say('busy'); var holder = sheets();
      NS.makePdf(holder.querySelectorAll('.lh-pg'), 'a4').then(function (blob) { holder.remove(); saveBlob(blob, fname(cur, 'pdf')); say('done'); }, function () { holder.remove(); say('fail'); });
    }
    function word() {
      if (!need()) return;
      say('busy'); css();
      var holder = document.createElement('div'); holder.style.cssText = 'position:fixed;left:-30000px;top:0'; holder.innerHTML = L.sheet(cur, opts(), ''); document.body.appendChild(holder);
      NS.loadJs(H2C[0], H2C[1]).then(function () { return window.html2canvas(holder.firstChild, { scale: 3, backgroundColor: '#ffffff', logging: false }); }).then(function (cv) {
        return new Promise(function (res) { cv.toBlob(res, 'image/png'); });
      }).then(function (b) { return b.arrayBuffer(); }).then(function (buf) {
        holder.remove(); saveBlob(L.docx(cur, opts(), letter(), new Uint8Array(buf)), fname(cur, 'docx')); say('done');
      }).catch(function () { holder.remove(); say('fail'); });
    }
    pane.addEventListener('input', function (e) {
      var t = e.target, k;
      if ((k = t.getAttribute('data-lf'))) { var v = t.value; if (src()) { o.over[src()] = o.over[src()] || {}; o.over[src()][k] = v; } else { o.typed[k] = v; } store(o); soon(); return; }
      if ((k = t.getAttribute('data-ll'))) { o.letter = o.letter || {}; o.letter[k] = t.type === 'checkbox' ? t.checked : t.value; store(o); soon(); return; }
      if (t.id === 'lh-color') { o.color = t.value; store(o); soon(); }
    });
    pane.addEventListener('change', function (e) {
      var t = e.target, k;
      if (t.id === 'lh-src') { o.src = t.value; store(o); drawAll(); return; }
      if ((k = t.getAttribute('data-ls'))) { o.show[k] = t.checked; store(o); soon(); return; }
      if (t.id === 'lh-mono') { o.mono = t.checked; store(o); soon(); return; }
      if (t.getAttribute('data-ll') === 'sign') { o.letter.sign = t.checked; store(o); soon(); return; }
      if (t.id === 'lh-logo' && t.files && t.files[0]) {
        shrink(t.files[0]).then(function (u) { if (src()) { o.over[src()] = o.over[src()] || {}; o.over[src()].logo = u; } else o.typed.logo = u; store(o); t.value = ''; drawAll(); }, function () { say('badpic'); });
      }
    });
    pane.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-design],[data-color],[data-lh]'); if (!b || !pane.contains(b)) return;
      if (b.hasAttribute('data-design')) { o.design = b.getAttribute('data-design'); store(o); drawDesigns(); drawPreview(); return; }
      if (b.hasAttribute('data-color')) { o.color = b.getAttribute('data-color'); $('#lh-color', pane).value = o.color.toLowerCase(); store(o); soon(); return; }
      var a = b.getAttribute('data-lh');
      if (a === 'nologo') { if (src()) { o.over[src()] = o.over[src()] || {}; o.over[src()].logo = ''; } else o.typed.logo = ''; store(o); drawAll(); }
      else if (a === 'reset') { if (src()) delete o.over[src()]; else o.typed = {}; store(o); drawAll(); }
      else if (a === 'clear') { o.letter = {}; store(o); fillOpts(); soon(); }
      else if (a === 'print') print(); else if (a === 'pdf') pdf(); else if (a === 'word') word();
    });
    var rz = 0; window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { if (pane.isConnected) drawPreview(); }, 200); });
    /* the saved businesses (the App's own business first) */
    var listP = window.NSStore ? NSStore.list('biz').catch(function () { return []; }) : Promise.resolve([]);
    var defP = A && A.biz ? Promise.resolve(A.biz()) : (NS.defaultBiz ? NS.defaultBiz().catch(function () {}) : Promise.resolve());
    cur = data(); fillOpts(); drawAll();
    Promise.all([listP, defP]).then(function (r) {
      bizs = (r[0] || []).filter(function (b) { return b && b.name && !b.sample; }).concat((r[0] || []).filter(function (b) { return b && b.name && b.sample; }));
      var ids = bizs.map(function (b) { return b.id; });
      if (A && r[1] && r[1].id) o.src = r[1].id;   /* in the App: the business the App works in */
      else if (o.src && ids.indexOf(o.src) < 0) o.src = '';
      else if (o.src === '' && !o.typedChosen && r[1] && r[1].id && !Object.keys(o.typed || {}).length) o.src = r[1].id;
      fillOpts(); drawAll();
    });
  }

  if (A && A.addSection) {
    A.addSection('lh', shell, wire);
    (function () {   /* its line in the App's Utilities menu, like envelope.js */
      function link() { var nav = $('.hub-nav'), app = $('#app'); if (!nav || !app || app.getAttribute('data-secs') || $('[data-sec="lh"]', nav)) return; nav.appendChild(NS.el('a', { href: '#lh', 'data-sec': 'lh' }, '<span>' + esc(A.T('lh')) + '</span>')); }
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', link); else link();
    })();
  } else {
    var root = document.getElementById('lh');
    if (!root) return;
    var go = function () { root.innerHTML = shell(); wire(root); };   /* a new .lh-wrap each time: the old listeners go with it */
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
    document.addEventListener('ns-lang', go);   /* the language pack arrives after the first draw */
  }
  window.NSLetterheadUI = { shell: shell, wire: wire };
})();
