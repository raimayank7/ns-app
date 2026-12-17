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
  function photo(d, cls) { return '<div class="idc-ph ' + (cls || '') + '">' + (d.photo ? '<img src="' + esc(d.photo) + '" alt="">' : '<span>' + esc(initials(d.name)) + '</span>') + '</div>'; }
  function rows(d) {
    var r = [['ID', d.code], ['Dept', d.dept], ['Joined', fdate(d.doj)], ['Blood', d.blood], ['Phone', d.phone]];
    return '<table class="idc-t">' + r.filter(function (x) { return x[1]; }).map(function (x) { return '<tr><th>' + x[0] + '</th><td>' + esc(x[1]) + '</td></tr>'; }).join('') + '</table>';
  }
  function head(d) { return '<div class="idc-hd">' + (d.logo ? '<img class="idc-logo" src="' + esc(d.logo) + '" alt="">' : '') + '<b>' + esc(d.biz || 'Your business') + '</b></div>'; }
  /* o: { design, color, qr (an svg string or '') } */
  function card(biz, emp, extra, o) {
    o = o || {}; var d = data(biz, emp, extra), dz = design(o.design), col = /^#[0-9a-f]{6}$/i.test(o.color || '') ? o.color : '#0E746A';
    var s = size(dz.orient), st = 'width:' + s.w + 'mm;height:' + s.h + 'mm;--idc:' + col;
    var nm = '<div class="idc-nm">' + esc(d.name || 'Employee name') + '</div>' + (d.desig ? '<div class="idc-ds">' + esc(d.desig) + '</div>' : '');
    var qr = o.qr ? '<div class="idc-qr">' + o.qr + '</div>' : '';
    var valid = d.valid ? '<div class="idc-vd">Valid till ' + esc(fdate(d.valid)) + '</div>' : '';
    var front = '<div class="idc idc-' + dz.id + ' idc-' + dz.orient + '" style="' + st + '">' + head(d) +
      '<div class="idc-body">' + photo(d, dz.id === 'badge' ? 'round' : '') + '<div class="idc-info">' + nm + rows(d) + '</div></div>' + '<div class="idc-ft">' + valid + qr + '</div></div>';
    var back = '<div class="idc idc-back idc-' + dz.id + ' idc-' + dz.orient + '" style="' + st + '"><div class="idc-bk">' +
      (d.addr ? '<p><b>Address</b><br>' + esc(d.addr) + '</p>' : '') +
      (d.emergency ? '<p><b>In an emergency, call</b><br>' + esc(d.emergency) + '</p>' : '') +
      '<p class="idc-ret">If found, please return to ' + esc(d.biz || 'the business') + (d.bizAddr ? ', ' + esc(d.bizAddr) : '') + (d.bizPhone ? '. Phone ' + esc(d.bizPhone) : '') + '.</p>' +
      '<div class="idc-sg">' + (d.sign ? '<img src="' + esc(d.sign) + '" alt="">' : '') + '<span>Authorised signatory</span></div></div></div>';
    return { front: front, back: back, orient: dz.orient, data: d };
  }
  /* the text kept in the QR: ID and name (and the business) */
  function qrText(biz, emp) { return ['ID ' + (emp.code || '-'), emp.name || '', (biz && biz.name) || ''].filter(Boolean).join(' | '); }
  /* the card styles, put into the page and into the print window (sizes in mm, colour from --idc) */
  var CSS = '.idc{position:relative;box-sizing:border-box;overflow:hidden;background:#fff;color:#111;font:7pt/1.25 Arial,Helvetica,sans-serif;border:.25mm solid #c8ccd2;border-radius:3mm;-webkit-print-color-adjust:exact;print-color-adjust:exact;text-align:left}' +
    '.idc *{box-sizing:border-box}.idc-hd{display:flex;align-items:center;gap:1.5mm;padding:1.8mm 3mm;min-height:9mm}.idc-hd b{font-size:8pt;line-height:1.15;overflow:hidden;max-height:7mm}' +
    '.idc-logo{max-height:6mm;max-width:14mm;object-fit:contain;background:#fff;border-radius:1mm}' +
    '.idc-body{display:flex;gap:3mm;padding:2mm 3mm 0}.idc-ph{flex:none;width:19mm;height:23mm;border:.3mm solid var(--idc);border-radius:1.5mm;overflow:hidden;background:#eef1f4;display:flex;align-items:center;justify-content:center}' +
    '.idc-ph img{width:100%;height:100%;object-fit:cover}.idc-ph span{font:700 11pt Arial,sans-serif;color:var(--idc)}.idc-ph.round{border-radius:50%;width:24mm;height:24mm;border-width:.8mm}' +
    '.idc-info{min-width:0;flex:1}.idc-nm{font-weight:700;font-size:9.5pt;line-height:1.15;color:#111;overflow-wrap:anywhere}.idc-ds{color:var(--idc);font-weight:700;font-size:7pt;margin:.4mm 0 1mm}' +
    '.idc-t{border-collapse:collapse;font-size:6.5pt}.idc-t th{text-align:left;font-weight:400;color:#555;padding:0 1.5mm 0 0;white-space:nowrap}.idc-t td{padding:0;font-weight:700;overflow-wrap:anywhere}' +
    '.idc-ft{position:absolute;left:3mm;right:3mm;bottom:2mm;display:flex;align-items:flex-end;justify-content:space-between;gap:2mm}.idc-vd{font-size:6pt;color:#444}' +
    '.idc-qr{width:11mm;height:11mm;margin-left:auto}.idc-qr svg{width:100%;height:100%;display:block}' +
    '.idc-band .idc-hd,.idc-tall .idc-hd,.idc-badge .idc-hd{background:var(--idc);color:#fff}' +
    '.idc-split{border-left:9mm solid var(--idc)}.idc-split .idc-hd{color:var(--idc);border-bottom:.3mm solid var(--idc)}' +
    '.idc-plain{border:.5mm solid var(--idc)}.idc-plain .idc-hd{color:var(--idc);border-bottom:.6mm solid var(--idc)}' +
    '.idc-v .idc-hd{justify-content:center;text-align:center;flex-direction:column;gap:.6mm;min-height:12mm}' +
    '.idc-v .idc-body{flex-direction:column;align-items:center;text-align:center;gap:1.8mm;padding-top:3mm}.idc-v .idc-ph{width:23mm;height:28mm}.idc-v .idc-t{margin:0 auto}' +
    '.idc-badge .idc-hd{min-height:17mm;padding-bottom:7mm}.idc-badge .idc-body{margin-top:-8mm}.idc-badge .idc-ph.round{width:25mm;height:25mm;background:#fff}' +
    '.idc-corner{background:linear-gradient(135deg,var(--idc) 0 16%,transparent 16.2%),linear-gradient(315deg,var(--idc) 0 9%,#fff 9.2%)}.idc-corner .idc-hd{color:#111;padding-left:9mm}' +
    '.idc-back{border-top:2mm solid var(--idc);background:#fff}.idc-back.idc-split{border-left-width:.25mm}.idc-back.idc-corner{background:#fff}' +
    '.idc-bk{padding:2.5mm 3mm;font-size:6.5pt;line-height:1.3}.idc-bk p{margin:0 0 1.6mm;overflow-wrap:anywhere}.idc-bk b{color:var(--idc)}.idc-ret{color:#333}' +
    '.idc-sg{position:absolute;right:3mm;bottom:2mm;text-align:center;font-size:6pt;color:#444;min-width:24mm;border-top:.25mm solid #888;padding-top:.6mm}.idc-sg img{position:absolute;bottom:3.5mm;left:50%;transform:translateX(-50%);max-height:8mm;max-width:26mm}' +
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
