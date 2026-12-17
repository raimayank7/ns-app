/* Deeds and notices (drafts.niveshsahayak.in): pick a format, fill the boxes, read the draft, print it, copy it or download it for Word.
   Formats and wording: draftcore.js (NSDraft, node scripts/test_drafts.js). Saved drafts: data home meta 'drafts-saved' (newest first,
   at most 100). Screen words: NS.t('dr.*'); the drafts themselves are in English. Every draft is a format only. */
(function () {
  'use strict';
  var NS = window.NS, $ = NS.$, esc = NS.esc, D = window.NSDraft, root = $('#dr');
  if (!root || !D) return;
  function T(k, v) { return NS.t(k, v); }
  var cur = 'partnership', vals = {}, saved = [], name = '', sid = '';
  var GROUPS = ['deed', 'notice', 'court', 'tax'];
  function draftKey() { return 'ns-dr-' + cur; }
  function load() { try { vals = JSON.parse(localStorage.getItem(draftKey()) || '{}'); } catch (e) { vals = {}; } }
  function keep() { try { localStorage.setItem(draftKey(), JSON.stringify(vals)); localStorage.setItem('ns-dr-last', cur); } catch (e) {} }
  function field(f) {
    var k = f[0], ty = f[1], id = 'dr-f-' + k, v = vals[k] == null ? '' : vals[k], lab = '<label for="' + id + '">' + esc(T('dr.f.' + k)) + '</label>';
    if (ty === 'a' || ty === 'l') return '<div class="f wide">' + lab + '<textarea id="' + id + '" data-k="' + k + '" rows="' + (ty === 'l' ? 4 : 3) + '" placeholder="' + esc(ty === 'l' ? T('dr.ph.' + k) : '') + '">' + esc(v) + '</textarea>' + (ty === 'l' ? '<p class="soft">' + esc(T('dr.listhelp')) + '</p>' : '') + '</div>';
    return '<div class="f">' + lab + '<input id="' + id + '" data-k="' + k + '" type="' + (ty === 'd' ? 'date' : 'text') + '"' + (ty === 'n' ? ' inputmode="decimal"' : '') + ' value="' + esc(v) + '"></div>';
  }
  function shell() {
    root.innerHTML = '<div class="dr-grid"><div class="dr-in"><div class="f"><label for="dr-kind">' + esc(T('dr.kind')) + '</label><select id="dr-kind">' +
      GROUPS.map(function (g) { return '<optgroup label="' + esc(T('dr.g.' + g)) + '">' + Object.keys(D.TPL).filter(function (k) { return D.TPL[k].group === g; }).map(function (k) { return '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>' + esc(T('dr.t.' + k)) + '</option>'; }).join('') + '</optgroup>'; }).join('') + '</select></div>' +
      '<p class="soft">' + esc(T('dr.law', { law: D.TPL[cur].law })) + '</p><div class="fgrid">' + D.TPL[cur].fields.map(field).join('') + '</div>' +
      '<div class="row"><button type="button" class="btn sm" data-dr="clear">' + esc(T('dr.clear')) + '</button></div>' +
      '<h3>' + esc(T('dr.savedh')) + '</h3><div class="row"><input id="dr-name" placeholder="' + esc(T('dr.nameph')) + '" value="' + esc(name) + '" aria-label="' + esc(T('dr.nameph')) + '"><button type="button" class="btn sm" data-dr="save">' + esc(T('dr.save')) + '</button></div><div id="dr-saved">' + savedList() + '</div></div>' +
      '<div class="dr-out"><div class="row"><button type="button" class="btn primary" data-dr="print">' + esc(T('dr.print')) + '</button><button type="button" class="btn" data-dr="word">' + esc(T('dr.word')) + '</button><button type="button" class="btn" data-dr="copy">' + esc(T('dr.copy')) + '</button></div>' +
      '<p class="callout">' + esc(T('dr.warn')) + '</p><div id="dr-print"></div></div></div>';
    sheet();
  }
  function savedList() {
    var mine = saved.filter(function (s) { return s.kind === cur; });
    return mine.length ? '<ul class="dr-list">' + mine.map(function (s) { return '<li><button type="button" class="link" data-open="' + s.id + '">' + esc(s.name) + '</button> <small>' + esc(NS.fmtDate(s.at.slice(0, 10))) + '</small> <button type="button" class="btn sm" data-del="' + s.id + '" aria-label="' + esc(T('dr.del')) + '">✕</button></li>'; }).join('') + '</ul>' : '<p class="soft">' + esc(T('dr.nosaved')) + '</p>';
  }
  function html(blocks) {
    var safe = function (s) { return esc(s).replace(/&lt;br&gt;/g, '<br>'); };
    return '<div class="cm-sheet dr-sheet">' + blocks.map(function (b) {
      if (b[0] === 'title') return '<h2>' + esc(b[1]) + '</h2>';
      if (b[0] === 'h') return '<h3>' + esc(b[1]) + '</h3>';
      if (b[0] === 'ol') return '<ol>' + b[1].map(function (x) { return '<li>' + safe(x) + '</li>'; }).join('') + '</ol>';
      if (b[0] === 'table') return '<table class="cm-tbl">' + b[1].map(function (r, i) { return '<tr>' + r.map(function (c) { return i ? '<td>' + esc(c) + '</td>' : '<th>' + esc(c) + '</th>'; }).join('') + '</tr>'; }).join('') + '</table>';
      if (b[0] === 'sign') return '<div class="dr-signs">' + b[1].map(function (x) { return '<div><span class="dr-line"></span>' + esc(x) + '</div>'; }).join('') + '</div>';
      if (b[0] === 'note') return '<p class="cm-foot"><b>Note:</b> ' + esc(b[1]) + '</p>';
      return '<p>' + safe(b[1]) + '</p>';
    }).join('') + '<p class="cm-disc">Format only, prepared with Nivesh Sahayak Deeds and Notices (drafts.niveshsahayak.in). Not legal advice: read it, change it to fit the facts and the law of your state, and get it checked by an advocate before signing or sending.</p></div>';
  }
  function sheet() { var p = $('#dr-print'); if (p) p.innerHTML = html(D.render(cur, vals)); }
  root.addEventListener('input', function (e) { var k = e.target.getAttribute('data-k'); if (k) { vals[k] = e.target.value; keep(); sheet(); } if (e.target.id === 'dr-name') name = e.target.value; });
  root.addEventListener('change', function (e) { if (e.target.id === 'dr-kind') { cur = e.target.value; sid = ''; name = ''; load(); shell(); } });
  root.addEventListener('click', function (e) {
    var o = e.target.closest('[data-open]'); if (o) { var s = saved.filter(function (x) { return x.id === o.getAttribute('data-open'); })[0]; if (s) { cur = s.kind; vals = JSON.parse(JSON.stringify(s.vals)); name = s.name; sid = s.id; keep(); shell(); } return; }
    var dl0 = e.target.closest('[data-del]'); if (dl0) { if (!confirm(T('dr.delask'))) return; saved = saved.filter(function (x) { return x.id !== dl0.getAttribute('data-del'); }); persist(); $('#dr-saved').innerHTML = savedList(); return; }
    var b = e.target.closest('[data-dr]'); if (!b) return;
    var a = b.getAttribute('data-dr');
    if (a === 'clear') { if (!confirm(T('dr.clearask'))) return; vals = {}; sid = ''; name = ''; keep(); shell(); }
    else if (a === 'save') { var nm = ($('#dr-name').value || '').trim() || T('dr.t.' + cur) + ' ' + new Date().toLocaleDateString('en-IN'); var rec = { id: sid || 'd' + Date.now().toString(36), kind: cur, name: nm, at: new Date().toISOString(), vals: JSON.parse(JSON.stringify(vals)) };
      saved = [rec].concat(saved.filter(function (x) { return x.id !== rec.id; })).slice(0, 100); sid = rec.id; name = nm; persist(); $('#dr-saved').innerHTML = savedList(); NS.toast(T('dr.saved')); }
    else if (a === 'print') window.print();
    else if (a === 'copy') { (navigator.clipboard ? navigator.clipboard.writeText(D.text(D.render(cur, vals))) : Promise.reject()).then(function () { NS.toast(T('dr.copied')); }, function () { NS.toast(T('dr.nocopy')); }); }
    else if (a === 'word') { var doc = '<html><head><meta charset="utf-8"><style>body{font:12pt "Times New Roman",serif;line-height:1.5}h2{text-align:center}table{border-collapse:collapse}td,th{border:1px solid #000;padding:4px}</style></head><body>' + html(D.render(cur, vals)) + '</body></html>';
      var u = URL.createObjectURL(new Blob(['﻿' + doc], { type: 'application/msword' })), l = document.createElement('a'); l.href = u; l.download = (name || T('dr.t.' + cur)).replace(/[^\w -]+/g, '') + '.doc'; document.body.appendChild(l); l.click(); setTimeout(function () { URL.revokeObjectURL(u); l.remove(); }, 1500); }
  });
  function persist() { NSStore.meta('drafts-saved', saved).catch(function () {}); }
  try { var last = localStorage.getItem('ns-dr-last'); if (last && D.TPL[last]) cur = last; } catch (e) {}
  var q = /[?&]d=([a-z]+)/.exec(location.search); if (q && D.TPL[q[1]]) cur = q[1];
  load(); shell();
  NSStore.ready().then(function () { return NSStore.meta('drafts-saved'); }).then(function (m) { if (Array.isArray(m)) { saved = m; var s = $('#dr-saved'); if (s) s.innerHTML = savedList(); } }).catch(function () {});
  document.addEventListener('ns-lang', shell);
})();
