/* Excel data cleaner (cleaner.niveshsahayak.in): the cleaning rules, with no screen. Used by cleaner.js and node scripts/test_cleaner.js.
   A table is a grid: { head: [column names], rows: [[cell text]], src: [sheet row number of each row] }. Every cell stays text, so
   leading zeros (PIN, HSN, codes) are never lost. A step is { op, cols: [column names] or ['*'], o: { options } }; apply(grid, step)
   returns a NEW grid plus the cells it changed, so the screen can undo, show before and after, and replay the same steps next month.
   Nothing here talks to the network or the page.
   Designed & Developed by: Nivesh Sahayak (https://www.niveshsahayak.in/) */
(function (root) {
  'use strict';

  /* GST state codes: the same list as NS.STATES in engine/core.js */
  var STATES = { '01': 'Jammu and Kashmir', '02': 'Himachal Pradesh', '03': 'Punjab', '04': 'Chandigarh', '05': 'Uttarakhand', '06': 'Haryana', '07': 'Delhi',
    '08': 'Rajasthan', '09': 'Uttar Pradesh', '10': 'Bihar', '11': 'Sikkim', '12': 'Arunachal Pradesh', '13': 'Nagaland', '14': 'Manipur', '15': 'Mizoram',
    '16': 'Tripura', '17': 'Meghalaya', '18': 'Assam', '19': 'West Bengal', '20': 'Jharkhand', '21': 'Odisha', '22': 'Chhattisgarh', '23': 'Madhya Pradesh',
    '24': 'Gujarat', '26': 'Dadra and Nagar Haveli and Daman and Diu', '27': 'Maharashtra', '29': 'Karnataka', '30': 'Goa', '31': 'Lakshadweep', '32': 'Kerala',
    '33': 'Tamil Nadu', '34': 'Puducherry', '35': 'Andaman and Nicobar Islands', '36': 'Telangana', '37': 'Andhra Pradesh', '38': 'Ladakh', '97': 'Other Territory' };
  var MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
  var MNAME = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var TYPES = ['text', 'number', 'amount', 'date', 'gstin', 'pan', 'mobile', 'email', 'pin', 'ifsc', 'hsn'];

  function s(v) { return v == null ? '' : String(v); }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function low(v) { return s(v).toLowerCase(); }

  /* ---------- reading pasted Excel cells (tab separated; Excel puts quotes round cells with line breaks) ---------- */
  function parseTsv(text) {
    text = s(text).replace(/^﻿/, '');
    var sep = text.indexOf('\t') >= 0 ? '\t' : ',', rows = [], row = [], cell = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
      else if (ch === '"' && cell === '') q = true;
      else if (ch === sep) { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += ch;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }

  /* raw rows (from a file or a paste) -> grid, heading row hr (0 based). Blank or repeated headings get a name. */
  function toGrid(raw, hr) {
    hr = hr || 0;
    var w = 0; raw.forEach(function (r) { if (r.length > w) w = r.length; });
    var head = [], seen = {};
    for (var c = 0; c < w; c++) {
      var h = s((raw[hr] || [])[c]).replace(/\s+/g, ' ').trim() || 'Column ' + (c + 1), base = h, k = 2;
      while (seen[low(h)]) h = base + ' (' + k++ + ')';
      seen[low(h)] = 1; head.push(h);
    }
    var rows = [], src = [];
    for (var r = hr + 1; r < raw.length; r++) {
      var row = []; for (var j = 0; j < w; j++) row.push(s((raw[r] || [])[j]));
      rows.push(row); src.push(r + 1);
    }
    return { head: head, rows: rows, src: src };
  }
  function copy(g) { return { head: g.head.slice(), rows: g.rows.map(function (r) { return r.slice(); }), src: g.src.slice(), num: (g.num || []).slice() }; }
  function sig(head) { return head.map(function (h) { return low(h).replace(/[^a-z0-9]+/g, ''); }).join('|'); }

  /* ---------- the checks ---------- */
  /* GSTIN check character: the same mod 36 rule as NS.gstinCheck in engine/core.js */
  function gstinChar(g) {
    var C = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', sum = 0;
    for (var i = 0; i < 14; i++) { var v = C.indexOf(g[i]) * (i % 2 ? 2 : 1); sum += Math.floor(v / 36) + (v % 36); }
    return C[(36 - (sum % 36)) % 36];
  }
  function gstin(v) {
    var g = s(v).toUpperCase().replace(/[\s.\-]/g, '');
    if (!g) return { v: '', ok: true };
    if (!/^[0-9]{2}[A-Z0-9]{13}$/.test(g)) return { v: g, ok: false, why: 'gst.len' };
    if (gstinChar(g) !== g[14]) return { v: g, ok: false, why: 'gst.chk' };
    var st = g.slice(0, 2);
    if (!STATES[st]) return { v: g, ok: false, why: 'gst.state' };
    return { v: g, ok: true, state: STATES[st], code: st, pan: g.slice(2, 12) };
  }
  function pan(v) { var x = s(v).toUpperCase().replace(/\s/g, ''); return { v: x, ok: !x || /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(x), why: 'pan' }; }
  function mobile(v) {
    var x = s(v).trim(); if (!x) return { v: '', ok: true };
    var d = x.replace(/[\s\-().]/g, '');
    if (/^\+?91\d{10}$/.test(d)) d = d.replace(/^\+?91/, '');
    else if (/^0\d{10}$/.test(d)) d = d.slice(1);
    return /^\d{10}$/.test(d) ? { v: d, ok: true } : { v: x, ok: false, why: 'mobile' };
  }
  function email(v) { var x = s(v).trim().toLowerCase().replace(/\s/g, ''); return { v: x, ok: !x || /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(x), why: 'email' }; }
  function pin(v) { var x = s(v).replace(/\s/g, ''); return { v: x, ok: !x || /^\d{6}$/.test(x), why: 'pin' }; }
  /* IFSC: 11 characters, 4 letters for the bank, then 0, then 6 for the branch.
     source: https://www.rbi.org.in/Scripts/FAQView.aspx?Id=60 (NEFT FAQ, question 4), read 17 Dec 2026 */
  function ifsc(v) { var x = s(v).toUpperCase().replace(/\s/g, ''); return { v: x, ok: !x || /^[A-Z]{4}0[A-Z0-9]{6}$/.test(x), why: 'ifsc' }; }
  function hsn(v) { var raw = s(v).trim(), x = raw.replace(/[\s.]/g, ''); return { v: x, ok: !x || (/^\d+$/.test(x) && [2, 4, 6, 8].indexOf(x.length) >= 0), why: 'hsn' }; }

  /* ---------- amounts: Rs 1,200.50, (1,200), 1200-, 1,200 Dr / Cr, 1,200/- ----------
     o.cr: 'minus' (Cr becomes minus, Dr plus; the default) or 'plus' (Dr becomes minus). */
  function amount(v, o) {
    var x = s(v).trim(); if (!x) return { v: '', ok: true };
    var t = x.replace(/₹|\bINR\b|\bRs\.?|\/-$/gi, '').replace(/[\s,]/g, ''), neg = false, side = '';
    var m = /(Dr|Cr)\.?$/i.exec(t); if (m) { side = m[1].toLowerCase(); t = t.slice(0, m.index); }
    if (/^\(.*\)$/.test(t)) { neg = true; t = t.slice(1, -1); }
    if (/-$/.test(t)) { neg = !neg; t = t.slice(0, -1); }
    if (/^-/.test(t)) { neg = !neg; t = t.slice(1); }
    if (/^\+/.test(t)) t = t.slice(1);
    if (!/^(\d+\.?\d*|\.\d+)$/.test(t)) return { v: x, ok: false, why: 'amount' };
    var n = parseFloat(t);
    if (side && side === ((o && o.cr) === 'plus' ? 'dr' : 'cr')) neg = !neg;
    if (neg && n) n = -n;
    return { v: n.toFixed(2), ok: true, n: n };
  }

  /* ---------- dates ----------
     parseDate(text, order) -> { iso, amb } or null. order 'dmy' (day first, as in India), 'mdy', or 'auto' (03/04/2026 then comes back
     with amb: true and no iso). Excel day numbers (20000 to 80000, 1954 to 2119) are read when o.serial is not false. */
  function valid(y, m, d) { if (m < 1 || m > 12 || d < 1) return false; var dt = new Date(Date.UTC(y, m - 1, d)); return dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d; }
  function iso(y, m, d) { return valid(y, m, d) ? y + '-' + p2(m) + '-' + p2(d) : null; }
  function year(y) { y = +y; return y < 100 ? (y < 70 ? 2000 + y : 1900 + y) : y; }
  function serial(n) { var dt = new Date(Date.UTC(1899, 11, 30) + Math.round(+n) * 864e5); return dt.toISOString().slice(0, 10); }
  function parseDate(v, order, o) {
    var x = s(v).trim().replace(/\s+/g, ' '); if (!x) return null;
    order = order || 'auto';
    var m;
    if (/^\d{5}(\.\d+)?$/.test(x) && (!o || o.serial !== false)) { var n = +x; if (n >= 20000 && n <= 80000) return { iso: serial(n), serial: true }; }
    if ((m = /^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})(?:[ T].*)?$/.exec(x))) { var i0 = iso(+m[1], +m[2], +m[3]); return i0 ? { iso: i0 } : null; }
    if ((m = /^(\d{1,2})[\/\-. ]([A-Za-z]{3,9})[\/\-., ]+(\d{2,4})$/.exec(x)) && MON[low(m[2]).slice(0, 3)]) { var i1 = iso(year(m[3]), MON[low(m[2]).slice(0, 3)], +m[1]); return i1 ? { iso: i1 } : null; }
    if ((m = /^([A-Za-z]{3,9})[ \-.]+(\d{1,2}),?[ \-.]+(\d{2,4})$/.exec(x)) && MON[low(m[1]).slice(0, 3)]) { var i2 = iso(year(m[3]), MON[low(m[1]).slice(0, 3)], +m[2]); return i2 ? { iso: i2 } : null; }
    if ((m = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2}|\d{4})(?: .*)?$/.exec(x))) {
      var a = +m[1], b = +m[2], y = year(m[3]);
      var dm = iso(y, b, a), md = iso(y, a, b);
      if (order === 'dmy') return dm ? { iso: dm } : null;
      if (order === 'mdy') return md ? { iso: md } : null;
      if (dm && md && a !== b) return { amb: true, dmy: dm, mdy: md };
      return (dm || md) ? { iso: dm || md } : null;
    }
    if ((m = /^(\d{2})(\d{2})(\d{4})$/.exec(x)) && order !== 'mdy') { var i3 = iso(+m[3], +m[2], +m[1]); return i3 ? { iso: i3 } : null; }
    return null;
  }
  /* which way round a column's dates are: 'dmy', 'mdy', 'amb' (every one could be either way) or 'mixed' (some are only day first, some only month first) */
  function dateOrder(values) {
    var dmy = 0, mdy = 0, amb = 0;
    values.forEach(function (v) {
      var m = /^\s*(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2}|\d{4})\b/.exec(s(v)); if (!m) return;
      var a = +m[1], b = +m[2]; if (a > 12 && b <= 12) dmy++; else if (b > 12 && a <= 12) mdy++; else if (a !== b) amb++;
    });
    if (dmy && mdy) return 'mixed';
    if (dmy) return 'dmy'; if (mdy) return 'mdy'; return amb ? 'amb' : 'dmy';
  }
  function fmtDate(i, f) {
    if (!i) return '';
    var y = i.slice(0, 4), m = i.slice(5, 7), d = i.slice(8, 10);
    if (f === 'yyyy-mm-dd') return i;
    if (f === 'dd-mm-yyyy') return d + '-' + m + '-' + y;
    if (f === 'dd-mmm-yyyy') return d + '-' + MNAME[+m - 1] + '-' + y;
    if (f === 'dd.mm.yyyy') return d + '.' + m + '.' + y;
    return d + '/' + m + '/' + y;
  }

  /* ---------- text ---------- */
  var KEEP = { gst: 'GST', gstin: 'GSTIN', pan: 'PAN', huf: 'HUF', llp: 'LLP', 'm/s': 'M/s', ii: 'II', iii: 'III', iv: 'IV', hsn: 'HSN', ifsc: 'IFSC', pvt: 'Pvt', ltd: 'Ltd' };
  function proper(v) {
    return s(v).toLowerCase().replace(/[^\s(\-]+/g, function (w) {
      if (KEEP[w]) return KEEP[w];
      if (/\d/.test(w) && /[a-z]/.test(w) && w.length <= 4) return w.toUpperCase();   /* 1st, B2B, 4G */
      return w.replace(/[a-z]/, function (c) { return c.toUpperCase(); });
    });
  }
  function nonPrint(v) { return s(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F­​-‍⁠﻿]/g, '').replace(/[   ]/g, ' '); }
  function spaces(v) { return s(v).replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').trim(); }
  function normKey(v) { return spaces(nonPrint(v)).toLowerCase(); }

  /* ---------- type of a column: from its heading and its values ---------- */
  var HINT = [[/gst/, 'gstin'], [/ifsc/, 'ifsc'], [/\bpan\b|pan ?(no|number)/, 'pan'], [/e-?mail/, 'email'], [/mobile|phone|contact|whatsapp|cell/, 'mobile'],
    [/\bpin\b|pin ?code|postal|zip/, 'pin'], [/hsn|sac/, 'hsn'], [/date|\bdt\b|\bdob\b/, 'date'],
    [/amount|amt|balance|value|debit|credit|total|rate|price|salary|\bdr\b|\bcr\b|opening|closing/, 'amount']];
  var CHECK = { gstin: gstin, ifsc: ifsc, pan: pan, email: email, mobile: mobile, pin: pin, hsn: hsn,
    date: function (v) { var d = parseDate(v); return { ok: !!d }; }, amount: function (v) { return amount(v); },
    number: function (v) { return { ok: /^-?\d+(\.\d+)?$/.test(s(v).trim()) }; } };
  function share(vals, t) { if (!vals.length) return 0; var n = 0; vals.forEach(function (v) { if (CHECK[t](v).ok) n++; }); return n / vals.length; }
  function detect(head, values) {
    var vals = values.map(function (v) { return s(v).trim(); }).filter(Boolean).slice(0, 300), h = low(head);
    for (var i = 0; i < HINT.length; i++) if (HINT[i][0].test(h)) { if (!vals.length || share(vals, HINT[i][1]) >= 0.3) return HINT[i][1]; break; }
    if (!vals.length) return 'text';
    var order = ['gstin', 'ifsc', 'pan', 'email', 'date', 'mobile', 'pin'];
    for (var j = 0; j < order.length; j++) if (share(vals, order[j]) >= 0.8) return order[j];
    if (share(vals, 'number') >= 0.9) return vals.some(function (v) { return /\.\d\d$/.test(v); }) ? 'amount' : 'number';
    if (share(vals, 'amount') >= 0.8) return 'amount';
    return 'text';
  }
  function types(g) { return g.head.map(function (h, c) { return detect(h, g.rows.map(function (r) { return r[c]; })); }); }

  /* ---------- problems: every cell that fails its column's check ---------- */
  var WHY = { gstin: 'gst.len', ifsc: 'ifsc', pan: 'pan', email: 'email', mobile: 'mobile', pin: 'pin', hsn: 'hsn', date: 'date', amount: 'amount', number: 'number' };
  function problems(g, tys) {
    var out = [];
    g.rows.forEach(function (r, ri) {
      tys.forEach(function (t, c) {
        if (!CHECK[t]) return;
        var v = s(r[c]).trim(); if (!v) return;
        var res = CHECK[t](v);
        if (!res.ok) out.push({ r: ri, row: g.src[ri], c: c, col: g.head[c], v: v, why: res.why || WHY[t] });
      });
    });
    return out;
  }

  /* ---------- steps ---------- */
  var OPS = ['trim', 'clean', 'case', 'date', 'amount', 'gstin', 'pan', 'mobile', 'email', 'pin', 'ifsc', 'hsn', 'split', 'join', 'replace', 'empty', 'dedupe'];
  function colIdx(g, cols) {
    if (!cols || !cols.length || cols[0] === '*') return g.head.map(function (h, i) { return i; });
    var out = []; cols.forEach(function (n) { var i = g.head.indexOf(n); if (i >= 0) out.push(i); });
    return out;
  }
  function missing(g, cols) { return (cols || []).filter(function (n) { return n !== '*' && g.head.indexOf(n) < 0; }); }
  /* run fn(text) on every cell of the chosen columns; fn returns the new text */
  function cells(g, cols, fn) {
    var out = copy(g), ch = [], idx = colIdx(g, cols);
    out.rows.forEach(function (r, ri) { idx.forEach(function (c) { var a = s(r[c]), b = fn(a, c); if (b !== a) { r[c] = b; ch.push([ri, c, a, b]); } }); });
    return { grid: out, changes: ch };
  }
  function insertCol(g, at, name, vals) {
    var n = name, k = 2; while (g.head.indexOf(n) >= 0) n = name + ' (' + k++ + ')';
    g.head.splice(at, 0, n); g.rows.forEach(function (r, i) { r.splice(at, 0, vals[i] == null ? '' : vals[i]); });
    return n;
  }

  function apply(g, step) {
    var o = step.o || {}, cols = step.cols || ['*'], res, idx;
    var lack = missing(g, cols);
    if (lack.length && !colIdx(g, cols).length) return { grid: copy(g), changes: [], count: 0, err: 'nocol', lack: lack };
    switch (step.op) {
      case 'trim': res = cells(g, cols, spaces); break;
      case 'clean': res = cells(g, cols, nonPrint); break;
      case 'case': res = cells(g, cols, function (v) { return o.to === 'upper' ? v.toUpperCase() : o.to === 'lower' ? v.toLowerCase() : proper(v); }); break;
      case 'date': {
        var order = o.order || 'auto';
        if (order === 'auto') {
          idx = colIdx(g, cols);
          for (var q = 0; q < idx.length; q++) {
            var dor = dateOrder(g.rows.map(function (r) { return r[idx[q]]; }));
            if (dor === 'amb' || dor === 'mixed') return { grid: copy(g), changes: [], count: 0, err: 'amb', col: g.head[idx[q]], how: dor };
          }
        }
        res = cells(g, cols, function (v, c) {
          if (!v.trim()) return v;
          var od = order === 'auto' ? dateOrder(g.rows.map(function (r) { return r[c]; })) : order;
          var d = parseDate(v, od); return d && d.iso ? fmtDate(d.iso, o.fmt || 'dd/mm/yyyy') : v;
        });
        break;
      }
      case 'amount': res = cells(g, cols, function (v) { var a = amount(v, o); return a.ok ? a.v : v; });
        colIdx(g, cols).forEach(function (c) { var n = g.head[c]; if (res.grid.num.indexOf(n) < 0) res.grid.num.push(n); });
        break;
      case 'gstin': {
        res = cells(g, cols, function (v) { return v.trim() ? gstin(v).v : v; });
        if (o.fill) {
          idx = colIdx(g, cols).sort(function (a, b) { return b - a; });
          idx.forEach(function (c) {
            var st = [], pn = [];
            res.grid.rows.forEach(function (r) { var x = gstin(r[c]); st.push(x.ok && x.state ? x.state : ''); pn.push(x.ok && x.pan ? x.pan : ''); });
            var hn = res.grid.head[c];
            insertCol(res.grid, c + 1, hn + ' state', st); insertCol(res.grid, c + 2, hn + ' PAN', pn);
            res.added = (res.added || 0) + 2;
            st.forEach(function (v, ri) { if (v) res.changes.push([ri, c + 1, '', v]); });
          });
        }
        break;
      }
      case 'pan': case 'mobile': case 'email': case 'pin': case 'ifsc': case 'hsn': {
        var fnc = { pan: pan, mobile: mobile, email: email, pin: pin, ifsc: ifsc, hsn: hsn }[step.op];
        res = cells(g, cols, function (v) { return v.trim() ? fnc(v).v : v; }); break;
      }
      case 'replace': {
        var f = s(o.find), w = s(o.with);
        if (!f) return { grid: copy(g), changes: [], count: 0, err: 'nofind' };
        res = cells(g, cols, function (v) {
          if (o.whole) return (o.matchCase ? v === f : low(v) === low(f)) ? w : v;
          if (o.matchCase) return v.split(f).join(w);
          var re = new RegExp(f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'); return v.replace(re, function () { return w; });
        });
        break;
      }
      case 'split': {
        idx = colIdx(g, cols); if (!idx.length) return { grid: copy(g), changes: [], count: 0, err: 'nocol' };
        var c0 = idx[0], out = copy(g), a1 = [], a2 = [], ch = [];
        out.rows.forEach(function (r, ri) {
          var v = s(r[c0]).trim(), k = -1, len = 1;
          if (o.how === 'last') k = v.lastIndexOf(' ');
          else if (o.how === 'char' && o.ch) { k = v.indexOf(o.ch); len = o.ch.length; }
          else k = v.indexOf(' ');
          var x = k < 0 ? v : v.slice(0, k).trim(), y = k < 0 ? '' : v.slice(k + len).trim();
          a1.push(x); a2.push(y); if (v) ch.push([ri, c0, v, x + ' | ' + y]);
        });
        var hn = out.head[c0], at = c0 + 1;
        if (o.drop) { out.head.splice(c0, 1); out.rows.forEach(function (r) { r.splice(c0, 1); }); at = c0; }
        insertCol(out, at, o.name1 || hn + ' 1', a1); insertCol(out, at + 1, o.name2 || hn + ' 2', a2);
        res = { grid: out, changes: ch, added: 2 }; break;
      }
      case 'join': {
        idx = colIdx(g, cols); if (idx.length < 2) return { grid: copy(g), changes: [], count: 0, err: 'two' };
        var outj = copy(g), vals = [], chj = [], sep = o.sep == null ? ' ' : s(o.sep);
        outj.rows.forEach(function (r, ri) { var v = idx.map(function (c) { return s(r[c]).trim(); }).filter(Boolean).join(sep); vals.push(v); if (v) chj.push([ri, -1, '', v]); });
        insertCol(outj, Math.max.apply(null, idx) + 1, o.name || idx.map(function (c) { return g.head[c]; }).join(' + '), vals);
        res = { grid: outj, changes: chj, added: 1 }; break;
      }
      case 'empty': {
        var oute = copy(g), che = [], keepR = [], keepS = [];
        oute.rows.forEach(function (r, ri) { if (r.some(function (v) { return s(v).trim(); })) { keepR.push(r); keepS.push(oute.src[ri]); } else che.push([ri, -1, 'row ' + oute.src[ri], '']); });
        oute.rows = keepR; oute.src = keepS;
        for (var cc = oute.head.length - 1; cc >= 0; cc--) {
          if (!oute.rows.some(function (r) { return s(r[cc]).trim(); })) { che.push([-1, cc, oute.head[cc], '']); oute.head.splice(cc, 1); oute.rows.forEach(function (r) { r.splice(cc, 1); }); }
        }
        res = { grid: oute, changes: che }; break;
      }
      case 'dedupe': {
        idx = colIdx(g, cols);
        var outd = copy(g), seen = {}, rows = [], src = [], gone = [];
        outd.rows.forEach(function (r, ri) {
          var k = idx.map(function (c) { return normKey(r[c]); }).join('\u0001');
          if (!k.replace(/\u0001/g, '')) { rows.push(r); src.push(outd.src[ri]); return; }   /* a row empty in the key columns is never treated as a copy */
          if (seen[k] != null) gone.push({ row: outd.src[ri], kept: seen[k], v: idx.map(function (c) { return s(r[c]); }).join(' | ') });
          else { seen[k] = outd.src[ri]; rows.push(r); src.push(outd.src[ri]); }
        });
        outd.rows = rows; outd.src = src;
        res = { grid: outd, changes: gone.map(function (x) { return [-1, -1, 'row ' + x.row + ': ' + x.v, 'same as row ' + x.kept]; }), gone: gone }; break;
      }
      default: return { grid: copy(g), changes: [], count: 0, err: 'op' };
    }
    res.count = res.changes.length;
    if (lack.length) res.lack = lack;
    return res;
  }
  /* run saved steps again on a new file with the same headings: { grid, log: [{ step, count, err }] } */
  function run(g, steps) {
    var log = [];
    (steps || []).forEach(function (st) { var r = apply(g, st); log.push({ step: st, count: r.count, err: r.err, lack: r.lack }); if (!r.err) g = r.grid; });
    return { grid: g, log: log };
  }
  /* the usual tidy-up for a table: spaces and odd characters everywhere, then each column fixed by its type (dates only when the
     order is clear) */
  function usual(g, tys) {
    var st = [{ op: 'clean', cols: ['*'] }, { op: 'trim', cols: ['*'] }];
    var by = {};
    tys.forEach(function (t, c) { (by[t] = by[t] || []).push(g.head[c]); });
    ['gstin', 'pan', 'mobile', 'email', 'pin', 'ifsc', 'hsn', 'amount'].forEach(function (t) { if (by[t]) st.push({ op: t, cols: by[t] }); });
    (by.date || []).forEach(function (h) { var o = dateOrder(g.rows.map(function (r) { return r[g.head.indexOf(h)]; })); if (o === 'dmy' || o === 'mdy') st.push({ op: 'date', cols: [h], o: { order: o, fmt: 'dd/mm/yyyy' } }); });
    return st;
  }

  var API = { STATES: STATES, TYPES: TYPES, OPS: OPS, parseTsv: parseTsv, toGrid: toGrid, copy: copy, sig: sig, gstin: gstin, gstinChar: gstinChar, pan: pan, mobile: mobile, email: email,
    pin: pin, ifsc: ifsc, hsn: hsn, amount: amount, parseDate: parseDate, dateOrder: dateOrder, fmtDate: fmtDate, serial: serial, proper: proper, nonPrint: nonPrint,
    spaces: spaces, detect: detect, types: types, problems: problems, apply: apply, run: run, usual: usual, missing: missing };
  root.NSClean = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
