/* Letterhead maker, the drawing part (NSLetterhead): 12 ready-made letterhead designs for a business, drawn as one A4 sheet in millimetres.
   Used by letterhead.js (the screen: App section #lh and letterhead.niveshsahayak.in), by Print (a hidden frame, @page margin 0 so no browser
   header or footer), by PDF (NS.makePdf) and by the Word file (word/header1.xml holds the whole design as one picture behind the text, the
   body margins leave room for it). Printed words are English (like every printed document). No credit line is printed on the letterhead.
   Data d: { name, tag, addr, city, pin, state (name), phone, email, web, gstin, pan, cin, udyam, logo (data URL), bank, acc, ifsc }
   Options o: { design, color, show: { addr, phone, email, web, gstin, pan, cin, udyam, bank, logo }, mono (initials when there is no logo) }
   Designed & Developed by: Nivesh Sahayak (https://www.niveshsahayak.in/) */
(function (root) {
  'use strict';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  /* ---------- colours ---------- */
  var COLORS = [['#0E746A', 'Teal'], ['#1E3A8A', 'Navy'], ['#7F1D1D', 'Maroon'], ['#166534', 'Green'], ['#A16207', 'Gold'], ['#6B21A8', 'Purple'], ['#111827', 'Black'], ['#C2410C', 'Orange'], ['#0369A1', 'Sky blue'], ['#BE185D', 'Rose']];
  function hex(c) { c = String(c || '').trim(); return /^#[0-9a-f]{6}$/i.test(c) ? c.toUpperCase() : '#0E746A'; }
  function rgb(c) { c = hex(c); return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; }
  function mix(c, w, t) { var a = rgb(c), b = rgb(w); return '#' + a.map(function (x, i) { var v = Math.round(x + (b[i] - x) * t); return ('0' + v.toString(16)).slice(-2); }).join('').toUpperCase(); }
  function lum(c) { var a = rgb(c).map(function (x) { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; }
  function pal(c) { c = hex(c); return { c: c, deep: mix(c, '#000000', 0.35), tint: mix(c, '#FFFFFF', 0.9), soft: mix(c, '#FFFFFF', 0.65), on: lum(c) > 0.45 ? '#111111' : '#FFFFFF' }; }

  /* ---------- pieces every design uses ---------- */
  function on(o, k) { return !o.show || o.show[k] !== false; }
  function addrText(d, o) {
    if (!on(o, 'addr')) return '';
    var a = String(d.addr || '').split(/\n+/).map(function (x) { return x.trim().replace(/,$/, ''); }).filter(Boolean).join(', ');
    var cp = [d.city, d.pin].filter(Boolean).join(' - ');
    if (cp && a.indexOf(d.pin || '~~') < 0) a = [a, cp].filter(Boolean).join(', ');
    if (d.state && a.toLowerCase().indexOf(String(d.state).toLowerCase()) < 0) a = [a, d.state].filter(Boolean).join(', ');
    return a;
  }
  function contacts(d, o) {
    var out = [];
    if (d.phone && on(o, 'phone')) out.push(['Phone', d.phone]);
    if (d.email && on(o, 'email')) out.push(['Email', d.email]);
    if (d.web && on(o, 'web')) out.push(['Web', String(d.web).replace(/^https?:\/\//i, '').replace(/\/$/, '')]);
    return out;
  }
  function regs(d, o) {
    var out = [];
    if (d.gstin && on(o, 'gstin')) out.push(['GSTIN', String(d.gstin).toUpperCase()]);
    if (d.pan && on(o, 'pan')) out.push(['PAN', String(d.pan).toUpperCase()]);
    if (d.cin && on(o, 'cin')) out.push([/^[A-Z]{3}-\d{4}$/i.test(d.cin) ? 'LLPIN' : 'CIN', String(d.cin).toUpperCase()]);
    if (d.udyam && on(o, 'udyam')) out.push(['Udyam', String(d.udyam).toUpperCase()]);
    return out;
  }
  function bankText(d, o) {
    if (!on(o, 'bank') || !(d.bank || d.acc)) return '';
    return ['Bank: ' + (d.bank || ''), d.acc ? 'A/c ' + d.acc : '', d.ifsc ? 'IFSC ' + String(d.ifsc).toUpperCase() : ''].filter(function (x) { return x && x !== 'Bank: '; }).join('  ·  ');
  }
  function pairs(list, sep) { return list.map(function (p) { return '<span class="lh-k">' + esc(p[0]) + ':</span> ' + esc(p[1]); }).join(sep || '  ·  '); }
  function lines(list) { return list.map(function (p) { return '<div><span class="lh-k">' + esc(p[0]) + ':</span> ' + esc(p[1]) + '</div>'; }).join(''); }
  function initials(n) { var w = String(n || '').replace(/[^A-Za-z0-9ऀ-෿ ]+/g, ' ').trim().split(/\s+/).filter(function (x) { return !/^(and|of|the|&)$/i.test(x); }); return ((w[0] || 'B').charAt(0) + (w[1] ? w[1].charAt(0) : '')).toUpperCase(); }
  /* the logo (or initials in a round badge) h mm tall; nothing when the logo is switched off */
  function logo(d, o, h, P, light) {
    if (!on(o, 'logo')) return '';
    if (d.logo) return '<img class="lh-logo" src="' + esc(d.logo) + '" alt="" style="height:' + h + 'mm;max-width:' + Math.round(h * 2.6) + 'mm">';
    if (o.mono === false) return '';
    var bg = light ? '#FFFFFF' : P.c, fg = light ? P.c : P.on;
    return '<div class="lh-mono" style="width:' + h + 'mm;height:' + h + 'mm;background:' + bg + ';color:' + fg + ';font-size:' + (h * 1.25).toFixed(1) + 'pt">' + esc(initials(d.name)) + '</div>';
  }
  /* the name shrinks for long names so it never runs off the page */
  function fit(name, pt, room) { var n = String(name || '').length || 1; return Math.max(pt * 0.5, Math.min(pt, pt * room / n)).toFixed(1); }
  function nm(d, pt, room, style) { return '<div class="lh-name" style="font-size:' + fit(d.name, pt, room) + 'pt;' + (style || '') + '">' + esc(d.name || 'Your business name') + '</div>'; }
  function tg(d, style) { return d.tag ? '<div class="lh-tag" style="' + (style || '') + '">' + esc(d.tag) + '</div>' : ''; }
  function box(x, y, w, h, style, inner) { return '<div class="a" style="left:' + x + 'mm;top:' + y + 'mm;' + (w != null ? 'width:' + w + 'mm;' : '') + (h != null ? 'height:' + h + 'mm;' : '') + (style || '') + '">' + (inner || '') + '</div>'; }
  function boxB(x, b, w, h, style, inner) { return '<div class="a" style="left:' + x + 'mm;bottom:' + b + 'mm;' + (w != null ? 'width:' + w + 'mm;' : '') + (h != null ? 'height:' + h + 'mm;' : '') + (style || '') + '">' + (inner || '') + '</div>'; }

  /* ---------- the 12 designs: m = writing area [top, right, bottom, left] in mm (also the Word margins) ---------- */
  var DESIGNS = [
    { id: 'classic', name: 'Classic', font: 'serif', m: [50, 20, 28, 20], draw: function (d, o, P) {
      var c = contacts(d, o);
      return box(20, 13, 170, 28, 'display:flex;align-items:center;gap:5mm', logo(d, o, 20, P) +
          '<div style="flex:1;min-width:0">' + nm(d, 22, 30, 'color:' + P.c + ';font-weight:700') + tg(d, 'font-style:italic;font-size:10pt;color:#4b5563;margin-top:1mm') + '</div>' +
          (c.length ? '<div style="text-align:right;font-size:8.5pt;line-height:1.55;color:#374151;max-width:72mm">' + lines(c) + '</div>' : '')) +
        box(20, 42, 170, 0.7, 'background:' + P.c) + box(20, 43.6, 170, 0.25, 'background:' + P.c) +
        boxB(20, 9, 170, null, 'border-top:0.25mm solid ' + P.soft + ';padding-top:2mm;text-align:center;font-size:8pt;color:#4b5563;line-height:1.5',
          '<div>' + esc(addrText(d, o)) + '</div>' + (regs(d, o).length ? '<div>' + pairs(regs(d, o)) + '</div>' : '') + (bankText(d, o) ? '<div>' + esc(bankText(d, o)) + '</div>' : ''));
    } },
    { id: 'band', name: 'Top band', font: 'sans', m: [48, 18, 26, 18], draw: function (d, o, P) {
      var c = contacts(d, o);
      return box(0, 0, 210, 34, 'background:' + P.c) + box(0, 34, 210, 3, 'background:' + P.soft) +
        box(18, 7, 174, 22, 'display:flex;align-items:center;gap:5mm;color:' + P.on, (on(o, 'logo') && d.logo ? '<div style="background:#fff;border-radius:2mm;padding:1.5mm">' + logo(d, o, 15, P) + '</div>' : logo(d, o, 17, P, true)) +
          '<div style="flex:1;min-width:0">' + nm(d, 23, 26, 'font-weight:700;letter-spacing:.2pt') + tg(d, 'font-size:9.5pt;opacity:.85;margin-top:1mm') + '</div>' +
          (c.length ? '<div style="text-align:right;font-size:8.5pt;line-height:1.6;max-width:70mm">' + lines(c) + '</div>' : '')) +
        boxB(0, 0, 210, 16, 'background:' + P.c + ';color:' + P.on + ';display:flex;flex-direction:column;justify-content:center;align-items:center;font-size:7.8pt;line-height:1.45;padding:0 18mm;text-align:center',
          '<div>' + esc(addrText(d, o)) + '</div>' + (regs(d, o).length || bankText(d, o) ? '<div>' + [pairs(regs(d, o)), esc(bankText(d, o))].filter(Boolean).join('  ·  ') + '</div>' : ''));
    } },
    { id: 'strip', name: 'Side strip', font: 'sans', m: [44, 16, 26, 26], draw: function (d, o, P) {
      var c = contacts(d, o);
      return box(0, 0, 11, 297, 'background:' + P.c) + box(11, 0, 1.6, 297, 'background:' + P.soft) +
        box(26, 14, 168, 24, 'display:flex;align-items:center;gap:4mm', logo(d, o, 18, P) + '<div style="flex:1;min-width:0">' + nm(d, 22, 28, 'color:' + P.c + ';font-weight:700') + tg(d, 'font-size:9.5pt;color:#4b5563;margin-top:.8mm') + '</div>' +
          (c.length ? '<div style="font-size:8.5pt;line-height:1.6;color:#374151;text-align:right;max-width:66mm">' + lines(c) + '</div>' : '')) +
        box(26, 39, 168, 0.4, 'background:' + P.soft) +
        boxB(26, 9, 168, null, 'font-size:7.8pt;color:#4b5563;line-height:1.5;border-left:1mm solid ' + P.c + ';padding-left:3mm',
          '<div>' + esc(addrText(d, o)) + '</div>' + (regs(d, o).length ? '<div>' + pairs(regs(d, o)) + '</div>' : '') + (bankText(d, o) ? '<div>' + esc(bankText(d, o)) + '</div>' : ''));
    } },
    { id: 'centred', name: 'Centred logo', font: 'serif', m: [56, 22, 30, 22], draw: function (d, o, P) {
      var c = contacts(d, o);
      return box(20, 9, 170, 22, 'display:flex;justify-content:center;align-items:center', logo(d, o, 20, P)) +
        box(15, 32, 180, null, 'text-align:center', nm(d, 21, 28, 'color:' + P.c + ';font-weight:700;text-transform:uppercase;letter-spacing:1.2pt') + tg(d, 'font-style:italic;font-size:10pt;color:#4b5563;margin-top:1mm') + '<div style="width:30mm;height:0.6mm;background:' + P.c + ';margin:2.5mm auto 0"></div>') +
        boxB(22, 8, 166, null, 'text-align:center;font-size:8pt;color:#4b5563;line-height:1.55;border-top:0.3mm solid ' + P.soft + ';padding-top:2mm',
          (c.length ? '<div>' + pairs(c) + '</div>' : '') + '<div>' + esc(addrText(d, o)) + '</div>' + (regs(d, o).length ? '<div>' + pairs(regs(d, o)) + '</div>' : '') + (bankText(d, o) ? '<div>' + esc(bankText(d, o)) + '</div>' : ''));
    } },
    { id: 'minimal', name: 'Minimal', font: 'sans', m: [42, 22, 22, 22], draw: function (d, o, P) {
      var c = contacts(d, o);
      return box(22, 13, 12, 1, 'background:' + P.c) +
        box(22, 16, 100, null, '', nm(d, 15, 34, 'font-weight:700;color:#111827;letter-spacing:.3pt') + tg(d, 'font-size:8.5pt;color:#6b7280;margin-top:.8mm')) +
        box(120, 15, 68, null, 'text-align:right;font-size:7.8pt;line-height:1.6;color:#4b5563', lines(c) + (addrText(d, o) ? '<div>' + esc(addrText(d, o)) + '</div>' : '')) +
        box(22, 33, 166, 0.2, 'background:#9ca3af') +
        boxB(22, 9, 166, null, 'text-align:right;font-size:7pt;color:#6b7280;line-height:1.5', (regs(d, o).length ? '<div>' + pairs(regs(d, o)) + '</div>' : '') + (bankText(d, o) ? '<div>' + esc(bankText(d, o)) + '</div>' : ''));
    } },
    { id: 'corporate', name: 'Corporate', font: 'sans', m: [40, 18, 38, 18], draw: function (d, o, P) {
      var c = contacts(d, o), r = regs(d, o), col = function (h, body) { return '<div style="flex:1;min-width:0;padding:0 3mm"><div style="font-weight:700;color:' + P.c + ';font-size:7.5pt;text-transform:uppercase;letter-spacing:.6pt;margin-bottom:1mm">' + h + '</div>' + body + '</div>'; };
      return box(0, 0, 210, 26, 'background:' + P.deep) + box(0, 26, 210, 1.6, 'background:' + P.c) +
        box(18, 4, 174, 18, 'display:flex;align-items:center;gap:5mm;color:#fff', '<div style="flex:1;min-width:0">' + nm(d, 21, 30, 'font-weight:700') + tg(d, 'font-size:9pt;opacity:.8;margin-top:.8mm') + '</div>' +
          (on(o, 'logo') && d.logo ? '<div style="background:#fff;border-radius:1.5mm;padding:1.5mm">' + logo(d, o, 13, P) + '</div>' : logo(d, o, 15, P, true))) +
        boxB(18, 8, 174, 22, 'border-top:0.8mm solid ' + P.c + ';padding-top:2.5mm;display:flex;font-size:7.6pt;color:#374151;line-height:1.5',
          col('Address', esc(addrText(d, o))) + (c.length ? '<div style="width:.2mm;background:' + P.soft + '"></div>' + col('Contact', lines(c)) : '') + (r.length || bankText(d, o) ? '<div style="width:.2mm;background:' + P.soft + '"></div>' + col('Registration', lines(r) + (bankText(d, o) ? '<div>' + esc(bankText(d, o)) + '</div>' : '')) : ''));
    } },
    { id: 'ribbon', name: 'Ribbon', font: 'sans', m: [50, 20, 26, 20], draw: function (d, o, P) {
      var c = contacts(d, o);
      return box(160, -4, 80, 13, 'background:' + P.c + ';transform:rotate(35deg);transform-origin:0 0') + box(178, -12, 70, 6, 'background:' + P.soft + ';transform:rotate(35deg);transform-origin:0 0') +
        box(20, 14, 128, null, 'display:flex;align-items:center;gap:4mm', logo(d, o, 17, P) + '<div style="min-width:0">' + nm(d, 22, 26, 'font-weight:700;color:#111827') + tg(d, 'font-size:9.5pt;color:' + P.c + ';font-weight:600;margin-top:.8mm') + '</div>') +
        box(20, 37, 140, null, 'font-size:8.3pt;color:#374151', pairs(c)) + box(20, 43, 40, 1.2, 'background:' + P.c) +
        box(-30, 278, 90, 9, 'background:' + P.c + ';transform:rotate(-25deg);transform-origin:0 0') +
        boxB(70, 9, 120, null, 'text-align:right;font-size:7.8pt;color:#4b5563;line-height:1.5', '<div>' + esc(addrText(d, o)) + '</div>' + (regs(d, o).length ? '<div>' + pairs(regs(d, o)) + '</div>' : '') + (bankText(d, o) ? '<div>' + esc(bankText(d, o)) + '</div>' : ''));
    } },
    { id: 'elegant', name: 'Elegant', font: 'serif', m: [54, 24, 32, 24], draw: function (d, o, P) {
      var c = contacts(d, o);
      return box(20, 8, 170, 16, 'display:flex;justify-content:center', logo(d, o, 15, P)) +
        box(15, 25, 180, null, 'text-align:center', nm(d, 23, 30, 'color:' + P.deep + ';font-variant:small-caps;letter-spacing:1.5pt;font-weight:400') + tg(d, 'font-style:italic;font-size:10pt;color:' + P.c + ';margin-top:1mm') + orn(P, 90, 3)) +
        boxB(24, 8, 162, null, 'text-align:center;font-style:italic;font-size:8pt;color:#4b5563;line-height:1.55',
          orn(P, 60, 0) + '<div style="margin-top:2mm">' + esc(addrText(d, o)) + '</div>' + (c.length ? '<div>' + pairs(c) + '</div>' : '') + (regs(d, o).length ? '<div>' + pairs(regs(d, o)) + '</div>' : '') + (bankText(d, o) ? '<div>' + esc(bankText(d, o)) + '</div>' : ''));
    } },
    { id: 'block', name: 'Colour block', font: 'sans', m: [54, 20, 24, 20], draw: function (d, o, P) {
      var c = contacts(d, o);
      return box(0, 0, 92, 44, 'background:' + P.c) +
        box(12, 9, 74, 30, 'color:' + P.on + ';display:flex;flex-direction:column;justify-content:center;gap:2mm', (on(o, 'logo') ? '<div>' + (d.logo ? '<span style="display:inline-block;background:#fff;border-radius:1.5mm;padding:1mm">' + logo(d, o, 10, P) + '</span>' : logo(d, o, 11, P, true)) + '</div>' : '') + nm(d, 17, 20, 'font-weight:800;line-height:1.1')) +
        box(100, 10, 90, null, 'text-align:right;font-size:8.3pt;line-height:1.6;color:#374151', tg(d, 'font-size:10pt;font-weight:700;color:' + P.c + ';margin-bottom:1.5mm') + lines(c) + (addrText(d, o) ? '<div>' + esc(addrText(d, o)) + '</div>' : '')) +
        box(100, 46, 90, 0.5, 'background:' + P.soft) +
        boxB(20, 9, 6, 6, 'background:' + P.c) +
        boxB(30, 9, 160, null, 'font-size:7.6pt;color:#4b5563;line-height:1.5', (regs(d, o).length ? '<div>' + pairs(regs(d, o)) + '</div>' : '') + (bankText(d, o) ? '<div>' + esc(bankText(d, o)) + '</div>' : ''));
    } },
    { id: 'footer', name: 'Details in footer', font: 'sans', m: [36, 20, 50, 20], draw: function (d, o, P) {
      var c = contacts(d, o), r = regs(d, o), col = function (h, body) { return body ? '<div style="flex:1;min-width:0"><div style="font-weight:700;color:' + P.c + ';font-size:7.5pt;text-transform:uppercase;letter-spacing:.6pt;margin-bottom:1mm">' + h + '</div>' + body + '</div>' : ''; };
      return box(20, 12, 170, 16, 'display:flex;align-items:center;gap:4mm', logo(d, o, 15, P) + '<div style="flex:1;min-width:0">' + nm(d, 20, 30, 'font-weight:700;color:' + P.deep) + '</div>' + tg(d, 'font-size:9pt;color:#4b5563;text-align:right;max-width:70mm')) +
        box(20, 29.5, 170, 0.8, 'background:' + P.c) +
        boxB(0, 0, 210, 40, 'background:' + P.tint + ';border-top:1.2mm solid ' + P.c) +
        boxB(20, 7, 170, 28, 'display:flex;gap:6mm;font-size:7.8pt;color:#1f2937;line-height:1.55', col('Address', esc(addrText(d, o))) + col('Contact', lines(c)) + col('Registration and bank', lines(r) + (bankText(d, o) ? '<div>' + esc(bankText(d, o)) + '</div>' : '')));
    } },
    { id: 'curve', name: 'Curve', font: 'sans', m: [52, 20, 26, 20], draw: function (d, o, P) {
      var c = contacts(d, o);
      return box(118, -118, 170, 170, 'background:' + P.soft + ';border-radius:50%') + box(140, -105, 150, 150, 'background:' + P.c + ';border-radius:50%') +
        box(-40, 262, 80, 80, 'background:' + P.tint + ';border-radius:50%') +
        box(20, 14, 112, null, '', '<div style="display:flex;align-items:center;gap:4mm">' + logo(d, o, 16, P) + '<div style="min-width:0">' + nm(d, 22, 22, 'font-weight:800;color:' + P.deep) + tg(d, 'font-size:9.5pt;color:#4b5563;margin-top:.8mm') + '</div></div>') +
        box(20, 37, 120, null, 'font-size:8.3pt;color:#374151;line-height:1.5', pairs(c)) +
        boxB(30, 9, 160, null, 'text-align:center;font-size:7.8pt;color:#4b5563;line-height:1.5', '<div>' + esc(addrText(d, o)) + '</div>' + (regs(d, o).length ? '<div>' + pairs(regs(d, o)) + '</div>' : '') + (bankText(d, o) ? '<div>' + esc(bankText(d, o)) + '</div>' : ''));
    } },
    { id: 'frame', name: 'Frame', font: 'serif', m: [52, 24, 32, 24], draw: function (d, o, P) {
      var c = contacts(d, o);
      return box(8, 8, 194, 281, 'border:0.6mm solid ' + P.c) + box(10, 10, 190, 277, 'border:0.2mm solid ' + P.soft) +
        box(16, 15, 178, null, 'text-align:center', '<div style="display:flex;justify-content:center;margin-bottom:1.5mm">' + logo(d, o, 13, P) + '</div>' + nm(d, 19, 34, 'color:' + P.c + ';text-transform:uppercase;letter-spacing:1.5pt;font-weight:700') + tg(d, 'font-size:9.5pt;color:#4b5563;font-style:italic;margin-top:.8mm') +
          (c.length ? '<div style="font-size:8pt;color:#374151;margin-top:1.5mm">' + pairs(c) + '</div>' : '')) +
        box(24, 47, 162, 0.3, 'background:' + P.c) +
        boxB(24, 13, 162, null, 'text-align:center;font-size:7.8pt;color:#4b5563;line-height:1.5;border-top:0.3mm solid ' + P.soft + ';padding-top:1.5mm',
          '<div>' + esc(addrText(d, o)) + '</div>' + (regs(d, o).length ? '<div>' + pairs(regs(d, o)) + '</div>' : '') + (bankText(d, o) ? '<div>' + esc(bankText(d, o)) + '</div>' : ''));
    } }
  ];
  function orn(P, w, gap) { return '<div style="display:flex;align-items:center;justify-content:center;gap:2mm;margin:' + (gap || 0) + 'mm auto 0;width:' + w + 'mm"><span style="flex:1;height:0.3mm;background:' + P.c + '"></span><span style="width:2.6mm;height:2.6mm;border:0.35mm solid ' + P.c + ';transform:rotate(45deg);flex:none"></span><span style="flex:1;height:0.3mm;background:' + P.c + '"></span></div>'; }
  function design(id) { return DESIGNS.filter(function (x) { return x.id === id; })[0] || DESIGNS[0]; }
  var FONT = { serif: "Georgia,'Times New Roman',Times,serif", sans: 'Arial,Helvetica,sans-serif' };
  var CSS = '.lh-pg{position:relative;width:210mm;height:297mm;overflow:hidden;background:#fff;color:#1f2937;box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact;text-align:left;direction:ltr}' +
    '.lh-pg *{box-sizing:border-box}.lh-pg .a{position:absolute}.lh-pg .lh-name{line-height:1.12;overflow-wrap:anywhere}.lh-pg .lh-k{font-weight:700}' +
    '.lh-pg img.lh-logo{display:block;object-fit:contain;width:auto}.lh-pg .lh-mono{display:flex;align-items:center;justify-content:center;border-radius:50%;font-weight:700;font-family:Arial,Helvetica,sans-serif;flex:none}' +
    '.lh-body{position:absolute;font-size:11pt;line-height:1.5;color:#111;overflow:hidden}.lh-body p{margin:0 0 3.2mm}.lh-body .lh-row{display:flex;justify-content:space-between;gap:6mm;margin-bottom:5mm}' +
    '.lh-body .lh-subj{font-weight:700}.lh-body .lh-sign{margin-top:6mm;break-inside:avoid}.lh-body .lh-sign img{display:block;max-height:16mm;max-width:50mm;margin:1mm 0}.lh-body .lh-sign p{margin:0 0 1mm}';
  /* one A4 sheet: the design, and (optional) the letter part html inside the writing area */
  /* the writing area: the design's, or on paper with the letterhead already printed (o.blank) the room left below its top part */
  function marg(o) { return o && o.blank ? [Math.max(20, Math.min(100, +o.top || 45)), 20, 22, 20] : design(o && o.design).m; }
  function sheet(d, o, body) {
    var D = design(o.design), P = pal(o.color), m = marg(o);
    return '<div class="lh-pg" data-design="' + (o.blank ? 'blank' : D.id) + '" style="font-family:' + FONT[D.font] + '">' + (o.blank ? '' : D.draw(d || {}, o || {}, P)) +
      (body ? '<div class="lh-body" style="top:' + m[0] + 'mm;right:' + m[1] + 'mm;bottom:' + m[2] + 'mm;left:' + m[3] + 'mm">' + body + '</div>' : '') + '</div>';
  }

  /* ---------- the letter: blocks, cut into pages by measuring them in a hidden writing area ---------- */
  var MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function fmtDate(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); return m ? (+m[3]) + ' ' + MON[+m[2] - 1] + ' ' + m[1] : String(s || ''); }
  function br(s) { return esc(s).replace(/\n/g, '<br>'); }
  function hasLetter(L) { return !!(L && (String(L.body || '').trim() || String(L.subj || '').trim() || String(L.to || '').trim())); }
  function blocks(d, L) {
    if (!hasLetter(L)) return [];
    var out = [];
    if (L.ref || L.date) out.push({ h: '<div class="lh-row"><span>' + (L.ref ? 'Ref: ' + esc(L.ref) : '') + '</span><span>' + (L.date ? 'Date: ' + esc(fmtDate(L.date)) : '') + '</span></div>' });
    if (String(L.to || '').trim()) out.push({ h: '<p>To,<br>' + br(String(L.to).trim()) + '</p>' });
    if (String(L.subj || '').trim()) out.push({ h: '<p class="lh-subj">Subject: ' + esc(String(L.subj).trim()) + '</p>' });
    String(L.body || '').replace(/\r/g, '').split(/\n\s*\n/).forEach(function (p) { p = p.replace(/^\n+|\n+$/g, ''); if (p.trim()) out.push({ h: '<p>' + br(p) + '</p>', t: p }); });
    var who = [L.signer, L.desig].filter(Boolean).map(esc).join('<br>');
    out.push({ h: '<div class="lh-sign">' + (L.close === false ? '' : '<p>' + esc(L.close || 'Yours faithfully,') + '</p>') + '<p>For <b>' + esc(d.name || '') + '</b></p>' + (L.sign && L.signImg ? '<img src="' + esc(L.signImg) + '" alt="">' : '<div style="height:14mm"></div>') + (who ? '<p>' + who + '</p>' : '<p>Authorised signatory</p>') + '</div>' });
    (L.after || []).forEach(function (t, i) { out.push({ h: '<p' + (i ? '' : ' style="margin-top:8mm;padding-top:3mm;border-top:0.3mm dashed #9ca3af"') + '>' + br(t) + '</p>' }); });   /* below the signature: the employee\'s acceptance or receipt */
    return out;
  }
  /* pages(d, o, L) -> array of sheet html; needs a document (it measures). A paragraph longer than the room left is cut between words. */
  function pages(d, o, L) {
    var bl = blocks(d, L);
    if (!bl.length || typeof document === 'undefined') return [sheet(d, o, '')];
    var D = design(o.design), m = marg(o), host = document.createElement('div');
    host.className = 'lh-body'; host.style.cssText = 'position:fixed;left:-30000px;top:0;width:' + (210 - m[1] - m[3]) + 'mm;height:' + (297 - m[0] - m[2]) + 'mm;font-family:' + FONT[D.font];
    if (!document.getElementById('lh-css')) { var st = document.createElement('style'); st.id = 'lh-css'; st.textContent = CSS; document.head.appendChild(st); }
    document.body.appendChild(host);
    var out = [], cur = '', guard = 0;
    function over() { return host.scrollHeight > host.clientHeight + 1; }
    function flush() { out.push(cur); cur = ''; host.innerHTML = ''; }
    var q = bl.slice();
    while (q.length && guard++ < 5000) {
      var b = q.shift();
      host.innerHTML = cur + b.h;
      if (!over()) { cur += b.h; continue; }
      if (b.t) {   /* cut the paragraph: as many words as fit here, the rest goes on */
        var w = b.t.split(/(\s+)/), lo = 0, hi = w.length, best = 0;
        while (lo <= hi) { var mid = (lo + hi) >> 1; host.innerHTML = cur + '<p>' + br(w.slice(0, mid).join('')) + '</p>'; if (over()) hi = mid - 1; else { best = mid; lo = mid + 1; } }
        if (best > 0) { cur += '<p>' + br(w.slice(0, best).join('').replace(/\s+$/, '')) + '</p>'; var rest = w.slice(best).join('').replace(/^\s+/, ''); flush(); if (rest) q.unshift({ h: '<p>' + br(rest) + '</p>', t: rest }); continue; }
      }
      if (cur) { flush(); q.unshift(b); } else { cur = b.h; flush(); }   /* a block taller than a page goes alone */
    }
    if (cur || !out.length) out.push(cur);
    host.remove();
    return out.map(function (body) { return sheet(d, o, body); });
  }
  /* the whole print page (a hidden frame prints it): margin 0, so the browser prints no title, address, date or page number */
  function printHtml(list, title) {
    return '<!doctype html><html><head><meta charset="utf-8"><title>' + esc(title || 'Letterhead') + '</title><style>@page{size:A4;margin:0}html,body{margin:0;padding:0;background:#fff}' + CSS +
      '.lh-pg{page-break-after:always;break-after:page}.lh-pg:last-child{page-break-after:auto;break-after:auto}</style></head><body>' + list.join('') + '</body></html>';
  }

  /* ---------- Word (.docx): the design as one A4 picture behind the text in the header (so every page carries it), margins = the writing area ---------- */
  var CRC = (function () { var t = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(files) {   /* stored (no compression): Word opens it like any other .docx */
    var enc = new TextEncoder(), parts = [], central = [], off = 0;
    function h(n, v) { var a = []; for (var i = 0; i < n; i++) a.push((v >>> (8 * i)) & 255); return a; }
    Object.keys(files).forEach(function (name) {
      var nmB = enc.encode(name), data = files[name] instanceof Uint8Array ? files[name] : enc.encode(files[name]), crc = crc32(data);
      var head = [].concat(h(4, 0x04034b50), h(2, 20), h(2, 0x0800), h(2, 0), h(2, 0), h(2, 0x21), h(4, crc), h(4, data.length), h(4, data.length), h(2, nmB.length), h(2, 0));
      parts.push(new Uint8Array(head), nmB, data);
      central.push(new Uint8Array([].concat(h(4, 0x02014b50), h(2, 20), h(2, 20), h(2, 0x0800), h(2, 0), h(2, 0), h(2, 0x21), h(4, crc), h(4, data.length), h(4, data.length), h(2, nmB.length), h(2, 0), h(2, 0), h(2, 0), h(2, 0), h(4, 0), h(4, off))), nmB);
      off += head.length + nmB.length + data.length;
    });
    var cs = central.reduce(function (s, x) { return s + x.length; }, 0);
    var end = new Uint8Array([].concat(h(4, 0x06054b50), h(2, 0), h(2, 0), h(2, Object.keys(files).length), h(2, Object.keys(files).length), h(4, cs), h(4, off), h(2, 0)));
    return new Blob(parts.concat(central, [end]), { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }
  function xe(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''); }
  function tw(mm) { return Math.round(mm * 56.6929); }
  var NSW = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
  function wPara(text, o) {
    o = o || {};
    var runs = String(text).split('\n').map(function (l, i) { return (i ? '<w:r><w:br/></w:r>' : '') + '<w:r>' + (o.b ? '<w:rPr><w:b/></w:rPr>' : '') + '<w:t xml:space="preserve">' + xe(l) + '</w:t></w:r>'; }).join('');
    return '<w:p>' + (o.jc || o.tab ? '<w:pPr>' + (o.tab ? '<w:tabs><w:tab w:val="right" w:pos="' + o.tab + '"/></w:tabs>' : '') + (o.jc ? '<w:jc w:val="' + o.jc + '"/>' : '') + '</w:pPr>' : '') + runs + '</w:p>';
  }
  /* docx(d, o, L, png bytes of the blank design) -> Blob */
  function docx(d, o, L, png) {
    var D = design(o.design), m = marg(o), font = D.font === 'serif' ? 'Georgia' : 'Arial', bodyW = tw(210 - m[1] - m[3]), body = '';
    if (hasLetter(L)) {
      if (L.ref || L.date) body += '<w:p><w:pPr><w:tabs><w:tab w:val="right" w:pos="' + bodyW + '"/></w:tabs></w:pPr><w:r><w:t xml:space="preserve">' + xe(L.ref ? 'Ref: ' + L.ref : '') + '</w:t></w:r><w:r><w:tab/><w:t xml:space="preserve">' + xe(L.date ? 'Date: ' + fmtDate(L.date) : '') + '</w:t></w:r></w:p>';
      if (String(L.to || '').trim()) body += wPara('To,\n' + String(L.to).trim());
      if (String(L.subj || '').trim()) body += wPara('Subject: ' + String(L.subj).trim(), { b: 1 });
      String(L.body || '').replace(/\r/g, '').split(/\n\s*\n/).forEach(function (p) { p = p.replace(/^\n+|\n+$/g, ''); if (p.trim()) body += wPara(p); });
      body += (L.close === false ? '' : wPara(L.close || 'Yours faithfully,')) + wPara('For ' + (d.name || ''), { b: 1 }) + wPara('\n\n') + wPara([L.signer, L.desig].filter(Boolean).join('\n') || 'Authorised signatory');
      (L.after || []).forEach(function (t) { body += wPara(t); });
    } else body = '<w:p/>';
    var EMU_W = 7560000, EMU_H = 10692000;
    var anchor = '<w:p><w:pPr><w:spacing w:after="0"/></w:pPr><w:r><w:drawing><wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="0" behindDoc="1" locked="1" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/>' +
      '<wp:positionH relativeFrom="page"><wp:posOffset>0</wp:posOffset></wp:positionH><wp:positionV relativeFrom="page"><wp:posOffset>0</wp:posOffset></wp:positionV><wp:extent cx="' + EMU_W + '" cy="' + EMU_H + '"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/>' +
      '<wp:docPr id="1" name="Letterhead"/><wp:cNvGraphicFramePr/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="1" name="letterhead.png"/><pic:cNvPicPr/></pic:nvPicPr>' +
      '<pic:blipFill><a:blip r:embed="rIdLH"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + EMU_W + '" cy="' + EMU_H + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:anchor></w:drawing></w:r></w:p>';
    var now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    var files = {
      '[Content_Types].xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>' +
        '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
        '<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>',
      '_rels/.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>',
      'docProps/core.xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>' + xe((d.name || 'Business') + ' letterhead') + '</dc:title><dc:creator>Nivesh Sahayak</dc:creator><cp:lastModifiedBy>Nivesh Sahayak</cp:lastModifiedBy><dc:description>Designed &amp; Developed by: Nivesh Sahayak (https://www.niveshsahayak.in/)</dc:description><dcterms:created xsi:type="dcterms:W3CDTF">' + now + '</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">' + now + '</dcterms:modified></cp:coreProperties>',
      'docProps/app.xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>NSBiz Letterhead maker</Application><Company>Nivesh Sahayak</Company><HyperlinkBase>https://www.niveshsahayak.in/</HyperlinkBase></Properties>',
      'word/_rels/document.xml.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdS" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rIdH1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/></Relationships>',
      'word/_rels/header1.xml.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdLH" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/letterhead.png"/></Relationships>',
      'word/styles.xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ' + NSW + '><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="' + font + '" w:hAnsi="' + font + '" w:cs="' + font + '" w:eastAsia="' + font + '"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="en-IN"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="160" w:line="300" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style></w:styles>',
      'word/header1.xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr ' + NSW + '>' + anchor + '</w:hdr>',
      'word/document.xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ' + NSW + '><w:body>' + body +
        '<w:sectPr><w:headerReference w:type="default" r:id="rIdH1"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="' + tw(m[0]) + '" w:right="' + tw(m[1]) + '" w:bottom="' + tw(m[2]) + '" w:left="' + tw(m[3]) + '" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>',
      'word/media/letterhead.png': png
    };
    return zip(files);
  }
  var API = { DESIGNS: DESIGNS, COLORS: COLORS, CSS: CSS, design: design, pal: pal, sheet: sheet, pages: pages, blocks: blocks, hasLetter: hasLetter, printHtml: printHtml, docx: docx, fmtDate: fmtDate, addrText: addrText, initials: initials, zip: zip };
  root.NSLetterhead = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
