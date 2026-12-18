/* NSReport: "Print on my letterhead" for any result screen of the professional tools (Client Desk board, client tax desk sheets, ...).
   NSReport.open(el, title): a small box (business, paper: my letterhead / paper with a printed letterhead / plain paper, design, colour)
   then Print or PDF. The result in el is copied (buttons and inputs left out, folded parts opened), cut into A4 pages inside the
   letterhead's writing area (lhcore.js; a table taller than the room left is split between rows with its heading row repeated), and a
   quiet "Made with NSBiz" line goes at the foot of each page. Choices are kept in the data home (meta 'rpack') so every site uses them.
   Printing goes through a hidden frame with @page margin 0: the browser adds no title, address, date or page number.
   Designed & Developed by: Nivesh Sahayak (https://www.niveshsahayak.in/) */
(function () {
  'use strict';
  var NS = window.NS, L = window.NSLetterhead;
  if (!NS || !L) return;
  var W = { title: 'Print on my letterhead', biz: 'Business', paper: 'Paper', lh: 'My letterhead (drawn by NSBiz)', pre: 'Paper with my letterhead already printed', plain: 'Plain paper', design: 'Design', color: 'Colour', top: 'Gap at the top (mm)',
    print: 'Print', pdf: 'Save as PDF', close: 'Close', none: 'Type your details in My data to show them on the letterhead.', busy: 'Making the pages…', fail: 'Could not make the PDF. Use Print and choose Save as PDF.' };
  function T(k) { var v = NS.t ? NS.t('rp.' + k) : ''; return v && v !== 'rp.' + k ? v : W[k]; }
  var esc = NS.esc;
  var RCSS = '.lh-body{font-size:9.5pt;line-height:1.35;font-family:"Segoe UI",Arial,Helvetica,sans-serif}.lh-body h2{font-size:13pt;margin:0 0 1.5mm}.lh-body h3{font-size:11pt;margin:4mm 0 1.5mm}.lh-body h4{font-size:10pt;margin:3mm 0 1mm}' +
    '.lh-body p{margin:0 0 2mm}.lh-body table{width:100%;border-collapse:collapse;margin:0 0 3mm;font-size:8.5pt}.lh-body th,.lh-body td{border:0.2mm solid #cbd5e1;padding:1mm 1.4mm;text-align:left;vertical-align:top;word-break:break-word}' +
    '.lh-body th{background:#f1f5f9;font-weight:600}.lh-body .n,.lh-body td.n,.lh-body th.n{text-align:right;white-space:nowrap}.lh-body small{color:#475569}.lh-body ul{margin:0 0 2mm;padding-left:5mm}' +
    '.lh-body .cm-tag,.lh-body .cm-sub{color:#475569;margin:0 0 1mm}.lh-body .cm-disc,.lh-body .cm-foot,.lh-body .soft{color:#475569;font-size:8pt}.lh-body .cm-warn{color:#991b1b}' +
    '.rp-cr{position:absolute;left:0;right:0;bottom:0;font-size:7pt;color:#94a3b8;text-align:right}';
  var O = { biz: '', paper: 'lh', design: 'classic', color: '#0E746A', top: 45 }, bizs = [];
  function stName(c) { try { return c ? (NS.stateName(c) || '') : ''; } catch (e) { return ''; } }
  function fromBiz(b) { b = b || {}; return { name: b.name || '', addr: b.addr || '', city: b.city || '', pin: b.pin || '', state: stName(b.state), phone: b.phone || '', email: b.email || '', web: b.web || '', gstin: String(b.gstin || '').toUpperCase(), pan: b.pan || '', cin: b.cin || '', udyam: b.udyam || '', logo: b.logo || '' }; }
  function biz() { return fromBiz(bizs.filter(function (b) { return b.id === O.biz; })[0] || bizs[0]); }
  function opts() { return { design: O.design, color: O.color, show: { bank: false, cin: false, udyam: false }, mono: true, blank: O.paper !== 'lh', top: O.paper === 'plain' ? 20 : O.top }; }
  /* the result as blocks of html: the source's own top-level parts, folded parts opened, controls left out */
  function blocksOf(el) {
    var c = el.cloneNode(true);
    c.querySelectorAll('button,input,select,textarea,label.btn,.row,script,[hidden]').forEach(function (x) { x.remove(); });
    c.querySelectorAll('details').forEach(function (d) { var s = d.querySelector('summary'), h = document.createElement('div'); if (s) { var t = document.createElement('h4'); t.textContent = s.textContent; h.appendChild(t); s.remove(); } while (d.firstChild) h.appendChild(d.firstChild); d.replaceWith(h); });
    var out = [];
    (function walk(n) {
      Array.prototype.forEach.call(n.children, function (k) {
        /* wrappers (a sheet div, a scroll box) are opened up so tables and paragraphs become their own blocks */
        if (/^(DIV|SECTION|ARTICLE)$/.test(k.tagName) && k.children.length) { walk(k); return; }
        out.push(k);
      });
    })(c);
    return out;
  }
  /* cut the blocks into pages that fit the writing area; tables split between rows, heading row repeated */
  function paginate(blocks, o) {
    var D = L.design(o.design), m = o.blank ? [Math.max(20, Math.min(100, +o.top || 45)), 20, 22, 20] : D.m, host = document.createElement('div');
    host.className = 'lh-body'; host.style.cssText = 'position:fixed;left:-30000px;top:0;width:' + (210 - m[1] - m[3]) + 'mm;height:' + (297 - m[0] - m[2] - 6) + 'mm;overflow:hidden';
    document.body.appendChild(host);
    var pages = [], cur = '';
    function over() { return host.scrollHeight > host.clientHeight + 1; }
    function flush() { pages.push(cur); cur = ''; host.innerHTML = ''; }
    blocks.forEach(function (b) {
      var h = b.outerHTML; host.innerHTML = cur + h;
      if (!over()) { cur += h; return; }
      if (b.tagName === 'TABLE' && b.tBodies.length) {
        var head = b.tHead ? b.tHead.outerHTML : '', rows = Array.prototype.slice.call(b.tBodies[0].rows), open = '<table class="' + esc(b.className) + '">' + head + '<tbody>';
        var chunk = '';
        rows.forEach(function (r) {
          host.innerHTML = cur + open + chunk + r.outerHTML + '</tbody></table>';
          if (over()) { if (chunk) { cur += open + chunk + '</tbody></table>'; flush(); chunk = ''; } else if (cur) { flush(); } }
          chunk += r.outerHTML;
        });
        if (chunk) { host.innerHTML = cur + open + chunk + '</tbody></table>'; cur += open + chunk + '</tbody></table>'; }
        return;
      }
      if (cur) { flush(); host.innerHTML = h; }
      cur += h; if (over()) flush();
    });
    if (cur || !pages.length) pages.push(cur);
    host.remove();
    var credit = '<div class="rp-cr">' + esc(NS.creditText || 'Made with NSBiz') + '</div>';
    return pages.map(function (body) { return L.sheet(biz(), o, '<div style="position:relative;height:100%">' + body + credit + '</div>'); });
  }
  function css() { if (document.getElementById('rp-css')) return; var s = document.createElement('style'); s.id = 'rp-css'; s.textContent = L.CSS + RCSS; document.head.appendChild(s); }
  function keep() { try { localStorage.setItem('ns-rpack', JSON.stringify(O)); } catch (e) {} if (window.NSStore) NSStore.meta('rpack', O).catch(function () {}); }
  function printPages(list, title) {
    var f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0'; document.body.appendChild(f);
    var html = L.printHtml(list, title).replace('</style>', RCSS + '</style>');
    f.srcdoc = html;
    f.onload = function () { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) {} setTimeout(function () { f.remove(); }, 60000); };
  }
  function open(el, title) {
    if (!el) return;
    css();
    try { Object.assign(O, JSON.parse(localStorage.getItem('ns-rpack') || '{}')); } catch (e) {}
    var d = NS.el('dialog', { 'class': 'b2-dlg rp-dlg' });
    document.body.appendChild(d);
    function draw() {
      var b = biz();
      d.innerHTML = '<form method="dialog"><h3>' + esc(T('title')) + '</h3>' +
        (bizs.length > 1 ? '<div class="f"><label for="rp-biz">' + esc(T('biz')) + '</label><select id="rp-biz">' + bizs.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === (O.biz || bizs[0].id) ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select></div>' : '') +
        (b.name ? '' : '<p class="soft">' + esc(T('none')) + '</p>') +
        '<fieldset class="f"><legend>' + esc(T('paper')) + '</legend>' + ['lh', 'pre', 'plain'].map(function (k) { return '<label class="chk"><input type="radio" name="rp-paper" value="' + k + '"' + (O.paper === k ? ' checked' : '') + '> ' + esc(T(k)) + '</label>'; }).join('<br>') + '</fieldset>' +
        (O.paper === 'lh' ? '<div class="f"><label for="rp-d">' + esc(T('design')) + '</label><select id="rp-d">' + L.DESIGNS.map(function (x) { return '<option value="' + x.id + '"' + (x.id === O.design ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select></div>' +
          '<div class="f"><label for="rp-c">' + esc(T('color')) + '</label><select id="rp-c">' + L.COLORS.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === O.color ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join('') + '</select></div>' : '') +
        (O.paper === 'pre' ? '<div class="f"><label for="rp-top">' + esc(T('top')) + '</label><input id="rp-top" type="number" min="20" max="100" value="' + (+O.top || 45) + '" inputmode="numeric"></div>' : '') +
        '<p class="soft rp-say" aria-live="polite"></p><div class="row" style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap"><button type="button" class="btn" data-rp="x">' + esc(T('close')) + '</button><button type="button" class="btn" data-rp="pdf">' + esc(T('pdf')) + '</button><button type="button" class="btn primary" data-rp="print">' + esc(T('print')) + '</button></div></form>';
    }
    d.addEventListener('change', function (e) {
      var t = e.target;
      if (t.name === 'rp-paper') O.paper = t.value; else if (t.id === 'rp-biz') O.biz = t.value; else if (t.id === 'rp-d') O.design = t.value; else if (t.id === 'rp-c') O.color = t.value; else if (t.id === 'rp-top') O.top = Math.max(20, Math.min(100, +t.value || 45));
      keep(); draw();
    });
    d.addEventListener('click', function (e) {
      var b = e.target.closest('[data-rp]'); if (!b) return;
      var a = b.getAttribute('data-rp');
      if (a === 'x') { d.close(); d.remove(); return; }
      var say = d.querySelector('.rp-say'); say.textContent = T('busy');
      setTimeout(function () {
        var list = paginate(blocksOf(el), opts());
        if (a === 'print') { printPages(list, title); say.textContent = ''; return; }
        var h = document.createElement('div'); h.style.cssText = 'position:fixed;left:-30000px;top:0'; h.innerHTML = list.join(''); document.body.appendChild(h);
        NS.makePdf(h.querySelectorAll('.lh-pg'), 'a4').then(function (blob) {
          h.remove(); say.textContent = '';
          var u = URL.createObjectURL(blob), l = document.createElement('a'); l.href = u; l.download = String(title || 'Report').replace(/[^\w .-]+/g, '') + '.pdf'; document.body.appendChild(l); l.click(); setTimeout(function () { URL.revokeObjectURL(u); l.remove(); }, 1500);
        }, function () { h.remove(); say.textContent = T('fail'); });
      }, 30);
    });
    d.addEventListener('close', function () { d.remove(); });
    draw(); d.showModal();
    /* businesses and the choices kept in the data home arrive a moment later */
    Promise.all([window.NSStore ? NSStore.list('biz').catch(function () { return []; }) : [], window.NSStore ? NSStore.meta('rpack').catch(function () { return null; }) : null]).then(function (r) {
      bizs = (r[0] || []).filter(function (b) { return b && b.name && !b.sample; }).concat((r[0] || []).filter(function (b) { return b && b.name && b.sample; }));
      if (r[1] && typeof r[1] === 'object') Object.assign(O, r[1]);
      if (d.open) draw();
    });
  }
  window.NSReport = { open: open, paginate: paginate, blocksOf: blocksOf };
})();
