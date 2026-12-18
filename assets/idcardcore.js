/* Employee ID cards (hr.niveshsahayak.in/id-cards/): the card data, the designs and the A4 sheet layout. Used by idcard.js and
   node scripts/test_idcard.js. A card is CR80 size, 85.6 x 54 mm (the size of a bank card), held flat (h) or standing (v).
   card(biz, emp, extra, o) -> { front, back } HTML strings; sizes in mm so the same cards print at true size.
   fit(orient) -> how many cards fit on one A4 page with cut marks; sheets(n, orient) -> the pages; backOrder() mirrors each row so
   the back of a card lands behind its front when the pages are printed on both sides (flipped on the long edge).
   Printed cards are plain English.
   Designed & Developed by: Nivesh Sahayak (https://www.niveshsahayak.in/) */
(function (root) {
  'use strict';
  var CARD = { w: 85.6, h: 54 }, A4 = { w: 210, h: 297 }, MARGIN = 10, GAP = 6;
  var DESIGNS = [
    { id: 'band', orient: 'h', name: 'Colour band' },
    { id: 'split', orient: 'h', name: 'Side panel' },
    { id: 'plain', orient: 'h', name: 'Simple' },
    { id: 'tall', orient: 'v', name: 'Standing, top band' },
    { id: 'badge', orient: 'v', name: 'Standing, round photo' },
    { id: 'corner', orient: 'v', name: 'Standing, corner shape' }
  ];
  var BLOOD = ['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function fdate(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? +m[3] + ' ' + MON[+m[2] - 1] + ' ' + m[1] : String(s || ''); }
  function design(id) { return DESIGNS.filter(function (d) { return d.id === id; })[0] || DESIGNS[0]; }
  function size(orient) { return orient === 'v' ? { w: CARD.h, h: CARD.w } : { w: CARD.w, h: CARD.h }; }
  /* cards across and down on A4 portrait, with MARGIN round the page and GAP between cards for the cut marks */
  function fit(orient, page) {
    var s = size(orient), p = page || A4;
    var cols = Math.max(1, Math.floor((p.w - 2 * MARGIN + GAP) / (s.w + GAP))), rows = Math.max(1, Math.floor((p.h - 2 * MARGIN + GAP) / (s.h + GAP)));
    var usedW = cols * s.w + (cols - 1) * GAP, usedH = rows * s.h + (rows - 1) * GAP;
    var x0 = (p.w - usedW) / 2, y0 = (p.h - usedH) / 2, pos = [];
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) pos.push({ x: +(x0 + c * (s.w + GAP)).toFixed(2), y: +(y0 + r * (s.h + GAP)).toFixed(2), col: c, row: r });
    return { cols: cols, rows: rows, per: cols * rows, w: s.w, h: s.h, pos: pos };
  }
  /* n cards -> pages of card numbers; each page is [index or null] in slot order */
  function sheets(n, orient) {
    var f = fit(orient), out = [];
    for (var i = 0; i < n; i += f.per) { var pg = []; for (var j = 0; j < f.per; j++) pg.push(i + j < n ? i + j : null); out.push(pg); }
    return out;
  }
  /* the same page, each row read right to left: the back page for printing on both sides (long-edge flip) */
  function backOrder(page, cols) {
    var out = [];
    for (var i = 0; i < page.length; i += cols) out = out.concat(page.slice(i, i + cols).reverse());
    return out;
  }
  function addr(b) { return [b.addr, [b.city, b.pin].filter(Boolean).join(' '), b.state].filter(Boolean).join(', '); }
  /* the details shown on a card, cleaned */
  function data(biz, emp, extra) {
    biz = biz || {}; emp = emp || {}; extra = extra || {};
    return {
      biz: String(biz.name || '').trim(), bizAddr: addr(biz) || String(biz.addrText || '').trim(), bizPhone: String(biz.phone || '').trim(), logo: biz.logo || '',
      name: String(emp.name || '').trim(), code: String(emp.code || '').trim(), desig: String(emp.desig || '').trim(), dept: String(emp.dept || '').trim(), doj: emp.doj || '',
      photo: extra.photo || '', blood: String(extra.blood || '').trim(), phone: String(extra.phone || '').trim(), emergency: String(extra.emergency || '').trim(),
      valid: extra.valid || '', addr: String(extra.addr || '').trim(), sign: biz.sign || ''
    };
  }
  function initials(s) { return String(s || '').split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase() || '?'; }
  /* a darker shade of the card colour (for gradients and the bottom strip) */
  function shade(hex, f) {
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    function m(c) { return Math.max(0, Math.min(255, Math.round(f < 0 ? c * (1 + f) : c + (255 - c) * f))); }
    return '#' + ((1 << 24) + (m(r) << 16) + (m(g) << 8) + m(b)).toString(16).slice(1);
  }
  function photo(d, cls) { return '<div class="idc-ph ' + (cls || '') + '">' + (d.photo ? '<img src="' + esc(d.photo) + '" alt="">' : '<span>' + esc(initials(d.name)) + '</span>') + '</div>'; }
  /* the business mark: its logo, or its initials in a round badge */
  function mark(d) { return d.logo ? '<img class="idc-logo" src="' + esc(d.logo) + '" alt="">' : '<span class="idc-mono">' + esc(initials(d.biz || 'NS')) + '</span>'; }
  function head(d, title) { return '<div class="idc-hd">' + mark(d) + '<div class="idc-hdt"><b>' + esc(d.biz || 'Your business') + '</b><small>' + esc(title) + '</small></div></div>'; }
  /* small labelled facts; the employee ID is shown on its own, larger */
  function facts(d) {
    var r = [['Department', d.dept], ['Joined', fdate(d.doj)], ['Phone', d.phone]];
    return '<div class="idc-fx">' + r.filter(function (x) { return x[1]; }).map(function (x) { return '<div><i>' + x[0] + '</i><b>' + esc(x[1]) + '</b></div>'; }).join('') + '</div>';
  }
  function idno(d) { return d.code ? '<div class="idc-id"><i>Employee ID</i><b>' + esc(d.code) + '</b></div>' : ''; }
  function blood(d) { return d.blood ? '<div class="idc-bl" title="Blood group"><svg viewBox="0 0 10 12"><path d="M5 0C5 0 0 5.6 0 8a5 5 0 0 0 10 0C10 5.6 5 0 5 0z"/></svg><b>' + esc(d.blood) + '</b></div>' : ''; }
  /* shapes drawn behind the card, in the card colour (inline SVG so they print at true size) */
  function deco(id, orient, col, dark) {
    var W = orient === 'v' ? 54 : 85.6, H = orient === 'v' ? 85.6 : 54, sv = function (inner) { return '<svg class="idc-deco" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none">' + inner + '</svg>'; };
    var g = '<defs><linearGradient id="g' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + col + '"/><stop offset="1" stop-color="' + dark + '"/></linearGradient></defs>', f = 'url(#g' + id + ')';
    if (id === 'band') return sv(g + '<path d="M0 0H85.6V12.5C70 17.5 50 9 30 13.5S6 15 0 13Z" fill="' + f + '"/><path d="M0 14.6C8 16.4 20 15 32 15.6S68 19.4 85.6 14V15.2C68 20.4 48 17 32 16.8S10 17.6 0 15.8Z" fill="' + col + '" opacity=".35"/><rect y="48.5" width="85.6" height="5.5" fill="' + dark + '"/><circle cx="78" cy="2" r="9" fill="#fff" opacity=".08"/><circle cx="70" cy="9" r="5" fill="#fff" opacity=".07"/>');
    if (id === 'split') return sv(g + '<rect width="27" height="54" fill="' + f + '"/><path d="M27 0L33 0 27 10Z" fill="' + dark + '"/><circle cx="4" cy="50" r="10" fill="#fff" opacity=".08"/><circle cx="24" cy="4" r="6" fill="#fff" opacity=".08"/><rect x="27" y="51" width="58.6" height="3" fill="' + col + '"/>');
    if (id === 'plain') return sv('<rect x="1.4" y="1.4" width="82.8" height="51.2" rx="2.2" fill="none" stroke="' + col + '" stroke-width=".45"/><rect x="2.6" y="2.6" width="80.4" height="48.8" rx="1.6" fill="none" stroke="' + col + '" stroke-width=".18" opacity=".6"/><rect x="2.6" y="44.8" width="80.4" height="6.6" fill="' + col + '" opacity=".1"/>');
    if (id === 'tall') return sv(g + '<path d="M0 0H54V24C40 30 22 20 0 27Z" fill="' + f + '"/><path d="M0 28.4C20 22 38 31 54 25.4V26.6C38 32.6 20 23.6 0 29.6Z" fill="' + col + '" opacity=".35"/><circle cx="48" cy="4" r="8" fill="#fff" opacity=".08"/><rect y="80.6" width="54" height="5" fill="' + dark + '"/>');
    if (id === 'badge') return sv(g + '<path d="M0 0H54V30Q27 42 0 30Z" fill="' + f + '"/><circle cx="6" cy="6" r="10" fill="#fff" opacity=".07"/><circle cx="50" cy="22" r="7" fill="#fff" opacity=".07"/><path d="M0 80.6Q27 76 54 80.6V85.6H0Z" fill="' + dark + '"/>');
    if (id === 'corner') return sv(g + '<path d="M54 0V19L35 0Z" fill="' + f + '"/><path d="M54 0V9L45 0Z" fill="' + dark + '"/><path d="M0 85.6V63L22.6 85.6Z" fill="' + f + '"/><path d="M0 85.6V74L11.6 85.6Z" fill="' + dark + '"/>');
    return '';
  }
  /* o: { design, color, qr (an svg string or ''), title } */
  function card(biz, emp, extra, o) {
    o = o || {}; var d = data(biz, emp, extra), dz = design(o.design), col = /^#[0-9a-f]{6}$/i.test(o.color || '') ? o.color : '#0E746A';
    var dark = shade(col, -0.38), tint = shade(col, 0.88), title = String(o.title || 'Employee identity card').trim().slice(0, 40);
    var s = size(dz.orient), st = 'width:' + s.w + 'mm;height:' + s.h + 'mm;--idc:' + col + ';--idd:' + dark + ';--idt:' + tint;
    var nm = '<div class="idc-nm">' + esc(d.name || 'Employee name') + '</div>' + (d.desig ? '<div class="idc-ds">' + esc(d.desig) + '</div>' : '');
    var qr = o.qr ? '<div class="idc-qr">' + o.qr + '</div>' : '';
    var valid = d.valid ? '<div class="idc-vd">Valid till <b>' + esc(fdate(d.valid)) + '</b></div>' : '<div class="idc-vd"></div>';
    var body = dz.id === 'split'
      ? '<div class="idc-lp">' + photo(d) + idno(d) + '</div><div class="idc-rp">' + head(d, title) + '<div class="idc-info">' + nm + facts(d) + '</div>' + blood(d) + qr + '</div>'
      : head(d, title) + '<div class="idc-body">' + photo(d, dz.id === 'badge' ? 'round' : '') + '<div class="idc-info">' + nm + idno(d) + facts(d) + '</div></div>' + blood(d) + qr;
    var front = '<div class="idc idc-' + dz.id + ' idc-' + dz.orient + '" style="' + st + '">' + deco(dz.id, dz.orient, col, dark) + body + '<div class="idc-ft">' + valid + '</div></div>';
    var rules = 'This card is the property of ' + esc(d.biz || 'the business') + '. Carry it at work and show it when asked. It cannot be lent to anyone and must be returned when you leave.';
    var back = '<div class="idc idc-back idc-' + dz.id + ' idc-' + dz.orient + '" style="' + st + '"><div class="idc-bh">' + mark(d) + '<b>' + esc(d.biz || 'Your business') + '</b></div><div class="idc-bk">' +
      '<div class="idc-bn">' + esc(d.name || 'Employee name') + (d.code ? ' <span>' + esc(d.code) + '</span>' : '') + '</div>' +
      (d.addr ? '<p><i>Address</i>' + esc(d.addr) + '</p>' : '') +
      (d.emergency || d.blood ? '<div class="idc-em"><i>In an emergency</i>' + (d.emergency ? '<b>' + esc(d.emergency) + '</b>' : '') + (d.blood ? '<span>Blood group <b>' + esc(d.blood) + '</b></span>' : '') + '</div>' : '') +
      '<p class="idc-ru">' + rules + '</p>' +
      '<p class="idc-ret">If found, please return to ' + esc(d.biz || 'the business') + (d.bizAddr ? ', ' + esc(d.bizAddr) : '') + (d.bizPhone ? '. Phone ' + esc(d.bizPhone) : '') + '.</p>' +
      '</div><div class="idc-sg">' + (d.sign ? '<img src="' + esc(d.sign) + '" alt="">' : '') + '<span>Authorised signatory</span></div></div>';
    return { front: front, back: back, orient: dz.orient, data: d };
  }
  /* the text kept in the QR: ID and name (and the business) */
  function qrText(biz, emp) { return ['ID ' + (emp.code || '-'), emp.name || '', (biz && biz.name) || ''].filter(Boolean).join(' | '); }
  /* the card styles, put into the page and into the print window (sizes in mm, colours from --idc, --idd dark, --idt light) */
  var CSS = '.idc{position:relative;box-sizing:border-box;overflow:hidden;background:#fff;color:#16181d;font:6.6pt/1.25 Arial,Helvetica,sans-serif;border:.25mm solid #c8ccd2;border-radius:3mm;-webkit-print-color-adjust:exact;print-color-adjust:exact;text-align:left}' +
    '.idc *{box-sizing:border-box}.idc>*{position:relative;z-index:1}.idc>.idc-deco{position:absolute;inset:0;width:100%;height:100%;z-index:0}' +
    '.idc-hd{display:flex;align-items:center;gap:1.8mm;padding:2mm 3mm;color:#fff}.idc-hdt{min-width:0;display:flex;flex-direction:column}.idc-hdt b{font-size:8pt;line-height:1.1;overflow:hidden;max-height:6.6mm;letter-spacing:.1mm}' +
    '.idc-hdt small{font-size:4.9pt;letter-spacing:.35mm;text-transform:uppercase;opacity:.92;margin-top:.5mm;white-space:nowrap}' +
    '.idc-logo{max-height:7mm;max-width:14mm;object-fit:contain;background:#fff;border-radius:1.2mm;padding:.4mm}' +
    '.idc-mono{flex:none;width:7mm;height:7mm;border-radius:50%;background:#fff;color:var(--idc);font:700 6.5pt/7mm Arial,sans-serif;text-align:center;box-shadow:0 0 0 .5mm rgba(255,255,255,.35)}' +
    '.idc-body{display:flex;gap:3mm;padding:2.2mm 3mm 0}.idc-ph{flex:none;width:19mm;height:23.5mm;border:.6mm solid #fff;outline:.35mm solid var(--idc);border-radius:1.6mm;overflow:hidden;background:var(--idt);display:flex;align-items:center;justify-content:center}' +
    '.idc-ph img{width:100%;height:100%;object-fit:cover}.idc-ph span{font:700 12pt Arial,sans-serif;color:var(--idc)}.idc-ph.round{border-radius:50%;width:25mm;height:25mm;border-width:.9mm;outline-width:.5mm}' +
    '.idc-info{min-width:0;flex:1}.idc-nm{font-weight:700;font-size:9.6pt;line-height:1.1;color:#111;overflow-wrap:anywhere}' +
    '.idc-ds{display:inline-block;background:var(--idc);color:#fff;font-weight:700;font-size:5.6pt;letter-spacing:.15mm;text-transform:uppercase;padding:.45mm 1.6mm;border-radius:1mm;margin:.8mm 0 1.2mm}' +
    '.idc-id{display:flex;align-items:baseline;gap:1.2mm;margin:0 0 1mm}.idc-id i{font-style:normal;font-size:4.8pt;text-transform:uppercase;letter-spacing:.2mm;color:#666}.idc-id b{font:700 8.2pt "Courier New",monospace;color:var(--idd);letter-spacing:.2mm}' +
    '.idc-fx{display:grid;grid-template-columns:auto 1fr;gap:.35mm 1.6mm;font-size:6.1pt}.idc-fx>div{display:contents}.idc-fx i{font-style:normal;color:#6a6f78;font-size:5pt;text-transform:uppercase;letter-spacing:.15mm;align-self:center}.idc-fx b{font-weight:700;overflow-wrap:anywhere}' +
    '.idc-bl{position:absolute;display:flex;align-items:center;gap:.6mm;background:#fff;border:.3mm solid #c62828;color:#c62828;border-radius:3mm;padding:.35mm 1.3mm .35mm .9mm;font-size:6pt}.idc-bl svg{width:2.1mm;height:2.6mm;fill:#c62828}' +
    '.idc-qr{position:absolute;width:11mm;height:11mm;background:#fff;padding:.6mm;border-radius:.8mm}.idc-qr svg{width:100%;height:100%;display:block}' +
    '.idc-ft{position:absolute;left:0;right:0;bottom:0;height:5.5mm;padding:0 3mm;display:flex;align-items:center;justify-content:space-between;color:#fff;font-size:5.6pt}.idc-vd b{font-weight:700}' +
    /* flat designs */
    '.idc-h .idc-bl{right:3mm;top:16mm}.idc-h .idc-qr{right:3mm;bottom:7mm}.idc-band .idc-body{padding-top:4.2mm}.idc-band .idc-info{padding-top:2mm}.idc-band .idc-bl{top:18mm}' +
    '.idc-split .idc-lp{position:absolute;left:0;top:0;bottom:0;width:27mm;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1.6mm;padding:2mm}' +
    '.idc-split .idc-lp .idc-ph{width:19mm;height:23mm;outline-color:rgba(255,255,255,.55)}.idc-split .idc-lp .idc-id{flex-direction:column;align-items:center;gap:0;margin:0;color:#fff}.idc-split .idc-lp .idc-id i{color:rgba(255,255,255,.8)}.idc-split .idc-lp .idc-id b{color:#fff;font-size:7.4pt}' +
    '.idc-split .idc-rp{position:absolute;left:27mm;right:0;top:0;bottom:0}.idc-split .idc-hd{color:var(--idc);padding:2.4mm 3mm 1.6mm;border-bottom:.25mm solid var(--idt)}.idc-split .idc-mono{background:var(--idc);color:#fff;box-shadow:none}' +
    '.idc-split .idc-info{padding:1.8mm 3mm}.idc-split .idc-bl{left:3mm;right:auto;top:auto;bottom:5mm}.idc-split .idc-qr{right:2.5mm;bottom:5mm}.idc-split .idc-ft{display:none}' +
    '.idc-plain .idc-hd{color:var(--idc);justify-content:center;text-align:center;padding:2.8mm 3mm 1.6mm;margin:0 4mm;border-bottom:.3mm solid var(--idc)}.idc-plain .idc-hdt{align-items:center}.idc-plain .idc-mono{background:var(--idc);color:#fff;box-shadow:none}' +
    '.idc-plain .idc-body{padding-top:2mm;padding-left:5mm}.idc-plain .idc-ft{color:var(--idd);bottom:2.6mm;height:6.6mm;padding:0 5mm}.idc-plain .idc-bl{right:5mm;top:15mm}.idc-plain .idc-qr{right:5mm;bottom:10mm}' +
    /* standing designs */
    '.idc-v .idc-hd{justify-content:center;text-align:center;flex-direction:column;gap:.8mm;padding-top:2.6mm}.idc-v .idc-hdt{align-items:center}' +
    '.idc-v .idc-body{flex-direction:column;align-items:center;text-align:center;gap:1.2mm;padding:1.2mm 3mm 0}.idc-v .idc-ph{width:20mm;height:23.5mm}.idc-v .idc-info{width:100%}.idc-v .idc-nm{font-size:9pt}.idc-v .idc-ds{margin:.6mm 0 .8mm}' +
    '.idc-v .idc-id{justify-content:center;margin-bottom:.6mm}.idc-v .idc-fx{grid-template-columns:auto auto;justify-content:center;text-align:left;font-size:5.8pt}.idc-v .idc-bl{left:3mm;bottom:7.2mm}.idc-v .idc-qr{right:3mm;bottom:6.6mm;width:9mm;height:9mm;padding:.4mm}.idc-v .idc-ft{justify-content:center}' +
    '.idc-badge .idc-hd{padding-top:2mm}.idc-badge .idc-body{padding-top:0}.idc-badge .idc-ph.round{width:22mm;height:22mm}' +
    '.idc-corner .idc-hd{color:var(--idc);flex-direction:row;justify-content:flex-start;text-align:left;padding:3.2mm 13.5mm 1.4mm 3mm}.idc-corner .idc-hdt{align-items:flex-start}.idc-corner .idc-hdt small{letter-spacing:.2mm}.idc-corner .idc-mono{background:var(--idc);color:#fff;box-shadow:none}.idc-corner .idc-ft{color:var(--idd);justify-content:flex-end}.idc-corner .idc-qr{right:3mm;left:auto;bottom:6.4mm}.idc-corner .idc-bl{left:auto;right:13.4mm;bottom:7.2mm}' +
    /* backs */
    '.idc-back{background:#fff}.idc-bh{display:flex;align-items:center;gap:1.6mm;background:linear-gradient(90deg,var(--idc),var(--idd));color:#fff;padding:1.6mm 3mm;font-size:7pt}.idc-bh .idc-mono{width:5.6mm;height:5.6mm;line-height:5.6mm;font-size:5.4pt}.idc-bh .idc-logo{max-height:5.6mm}' +
    '.idc-bk{padding:2mm 3mm;font-size:5.9pt;line-height:1.3}.idc-bk p{margin:0 0 1.3mm;overflow-wrap:anywhere}.idc-bk i{display:block;font-style:normal;font-size:4.8pt;text-transform:uppercase;letter-spacing:.2mm;color:var(--idc);font-weight:700}' +
    '.idc-bn{font-weight:700;font-size:7.4pt;margin-bottom:1.3mm}.idc-bn span{font:700 6.4pt "Courier New",monospace;color:var(--idd);margin-left:1mm}' +
    '.idc-em{border:.3mm solid #c62828;background:#fff5f5;border-radius:1.2mm;padding:1mm 1.6mm;margin:0 0 1.4mm}.idc-em i{color:#c62828}.idc-em>b{display:block}.idc-em span{display:block;margin-top:.3mm}.idc-em span b{color:#c62828}' +
    '.idc-ru{color:#444;font-size:5.4pt}.idc-ret{color:#333;font-size:5.4pt}' +
    '.idc-sg{position:absolute;right:3mm;bottom:2.4mm;text-align:center;font-size:5.4pt;color:#444;min-width:22mm;border-top:.25mm solid #888;padding-top:.5mm}.idc-sg img{position:absolute;bottom:3.4mm;left:50%;transform:translateX(-50%);max-height:7mm;max-width:24mm}' +
    '.idc-v.idc-back .idc-sg{left:50%;right:auto;transform:translateX(-50%)}' +
    '.idc-page{position:relative;width:210mm;height:297mm;background:#fff;overflow:hidden;page-break-after:always;break-after:page}.idc-page:last-child{page-break-after:auto;break-after:auto}' +
    '.idc-slot{position:absolute}.idc-slot>.idc{border-radius:3mm}.idc-cm{position:absolute;background:#777}' +
    '.idc-pnote{position:absolute;left:10mm;bottom:3mm;font:7pt Arial,sans-serif;color:#888}';
  /* the four corner cut marks of a card at (x, y) of size w x h, in mm: short lines just outside each corner */
  function marks(w, h) {
    var o = 0.6, L = 2.2, t = 0.2, out = [];
    [[0, 0], [w, 0], [0, h], [w, h]].forEach(function (c) {
      var sx = c[0] ? 1 : -1, sy = c[1] ? 1 : -1;
      out.push('<i class="idc-cm" style="left:' + (sx > 0 ? c[0] + o : c[0] - o - L).toFixed(2) + 'mm;top:' + (c[1] - t / 2).toFixed(2) + 'mm;width:' + L + 'mm;height:' + t + 'mm"></i>');
      out.push('<i class="idc-cm" style="left:' + (c[0] - t / 2).toFixed(2) + 'mm;top:' + (sy > 0 ? c[1] + o : c[1] - o - L).toFixed(2) + 'mm;width:' + t + 'mm;height:' + L + 'mm"></i>');
    });
    return out.join('');
  }
  /* A4 pages of cards: list = [{ front, back }]. sides 'front' = fronts only; 'after' = all fronts, then all backs (print the fronts,
     put the paper back in, print the backs); 'duplex' = front 1, back 1, front 2 ... for a printer that prints both sides itself.
     Back pages have each row mirrored so a back lands behind its own front (paper turned on the long edge). */
  function pagesHtml(list, orient, sides) {
    var both = sides === 'after' || sides === 'duplex' || sides === true;
    var f = fit(orient), pg = sheets(list.length, orient), out = [];
    function page(order, side, k) {
      return '<div class="idc-page">' + order.map(function (ix, slot) {
        if (ix == null) return ''; var p = f.pos[slot];
        return '<div class="idc-slot" style="left:' + p.x + 'mm;top:' + p.y + 'mm;width:' + f.w + 'mm;height:' + f.h + 'mm">' + list[ix][side] + marks(f.w, f.h) + '</div>';
      }).join('') + '<div class="idc-pnote">' + (side === 'front' ? 'Front' : 'Back') + ', page ' + (k + 1) + ' of ' + pg.length + '</div></div>';
    }
    if (sides === 'duplex') pg.forEach(function (o, k) { out.push(page(o, 'front', k)); out.push(page(backOrder(o, f.cols), 'back', k)); });
    else { pg.forEach(function (o, k) { out.push(page(o, 'front', k)); }); if (both) pg.forEach(function (o, k) { out.push(page(backOrder(o, f.cols), 'back', k)); }); }
    return out;
  }
  var API = { CSS: CSS, marks: marks, pagesHtml: pagesHtml, CARD: CARD, A4: A4, MARGIN: MARGIN, GAP: GAP, DESIGNS: DESIGNS, BLOOD: BLOOD, design: design, size: size, fit: fit, sheets: sheets, backOrder: backOrder, data: data, card: card, qrText: qrText, fdate: fdate, esc: esc };
  root.NSIdCard = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
