/* Client tax desk (itr.niveshsahayak.in): pure working, no screen. Used by itr.js and node scripts/test_itr.js.
   - parse(text): rows from text copied out of the income-tax portal (Annual Information Statement, Form 168 / old 26AS), a TRACES text
     file (^ between fields), CSV or a spreadsheet copy (tabs). The first row that looks like headings is taken as the heading row.
   - match(stmt, books, map): adds up each deductor / party on both sides and compares the amount and the tax deducted.
   - advance(o): the four advance tax instalments (15%, 45%, 75%, 100% by 15 Jun, 15 Sep, 15 Dec, 15 Mar; all by 15 Mar for presumptive income). */
(function (root) {
  'use strict';
  function n(v) { var x = parseFloat(String(v == null ? '' : v).replace(/[,₹\s]/g, '').replace(/^\((.*)\)$/, '-$1')); return isFinite(x) ? x : 0; }
  function r2(x) { return Math.round((+x + Number.EPSILON) * 100) / 100; }
  function split(line, d) {
    if (d !== ',') return line.split(d);
    var out = [], cur = '', q = false;
    for (var i = 0; i < line.length; i++) { var c = line[i]; if (c === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; } else if (c === ',' && !q) { out.push(cur); cur = ''; } else cur += c; }
    out.push(cur); return out;
  }
  function parse(text) {
    var lines = String(text || '').replace(/\r/g, '').split('\n').filter(function (l) { return l.trim(); });
    if (!lines.length) return { head: [], rows: [] };
    var cnt = function (d) { return lines.slice(0, 20).reduce(function (a, l) { return a + (l.split(d).length - 1); }, 0); };
    var d = ['\t', '^', ';', ','].sort(function (a, b) { return cnt(b) - cnt(a); })[0];
    var rows = lines.map(function (l) { return split(l, d).map(function (c) { return c.trim(); }); });
    var w = Math.max.apply(null, rows.map(function (r) { return r.length; }));
    var hi = 0; for (var i = 0; i < Math.min(rows.length, 15); i++) { var r = rows[i], txt = r.filter(function (c) { return c && !/^[\d,.\-()₹ ]+$/.test(c); }).length; if (r.length >= Math.min(3, w) && txt >= Math.min(3, r.length) * 0.8) { hi = i; break; } }
    var head = rows[hi].map(function (h, j) { return h || 'Column ' + (j + 1); });
    var body = rows.slice(hi + 1).filter(function (r) { return r.some(function (c) { return /\d/.test(c); }); });
    return { head: head, rows: body, delim: d };
  }
  /* guess which columns hold the name / TAN, the amount and the tax, from the headings */
  function guess(head) {
    var h = head.map(function (x) { return String(x).toLowerCase(); }), find = function (re, not) { for (var i = 0; i < h.length; i++) if (re.test(h[i]) && !(not && not.test(h[i]))) return i; return -1; };
    return { tan: find(/\btan\b/), name: find(/(name of deductor|deductor|collector|party|name|ledger)/), amt: find(/(amount paid|paid.*credited|amount|gross|value)/, /(tax|tds|tcs)/), tax: find(/(tax deducted|tds|tcs|tax collected|tax)/, /(deposited)/) };
  }
  var STOP = /\b(m\/s|messrs|the|pvt|private|ltd|limited|llp|co|company|and|india|corporation|corp|inc)\b/g;
  function key(name) { return String(name || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(STOP, ' ').replace(/\s+/g, ''); }   // spaces dropped: 'A B C' and 'ABC' are the same
  var TAN = /^[A-Z]{4}\d{5}[A-Z]$/;
  function group(t, m) {
    var G = {};
    t.rows.forEach(function (r) {
      var tan = m.tan >= 0 ? String(r[m.tan] || '').toUpperCase().trim() : '', nm = m.name >= 0 ? r[m.name] || '' : '';
      var k = TAN.test(tan) ? tan : 'N:' + key(nm); if (k === 'N:' || (!n(r[m.amt]) && !n(r[m.tax]))) return;
      var g = G[k] = G[k] || { key: k, tan: TAN.test(tan) ? tan : '', name: nm, amt: 0, tax: 0, rows: 0 };
      g.amt += n(r[m.amt]); g.tax += m.tax >= 0 ? n(r[m.tax]) : 0; g.rows++; if (!g.name && nm) g.name = nm;
    });
    return G;
  }
  /* two sides: A = statement (portal), B = books. The books are matched by TAN when they carry one, else by name; a name that is
     inside the other side's name (after removing words like Pvt Ltd) also matches. Tolerance in rupees (default 1). */
  function match(A, B, mA, mB, tol) {
    tol = tol == null ? 1 : +tol;
    var GA = group(A, mA), GB = group(B, mB), used = {}, out = [];
    function nameOf(k) { return k.indexOf('N:') === 0 ? k.slice(2) : ''; }
    Object.keys(GA).forEach(function (k) { if (GB[k]) used[GB[k].key] = 1; });
    Object.keys(GA).forEach(function (k) {
      var a = GA[k], b = GB[k];
      if (!b) { var kn = key(a.name); Object.keys(GB).some(function (j) { if (used[j]) return false; var bn = nameOf(j) || key(GB[j].name); if (bn && kn && (bn === kn || (bn.length > 3 && kn.indexOf(bn) >= 0) || (kn.length > 3 && bn.indexOf(kn) >= 0))) { b = GB[j]; k = j; return true; } return false; }); }
      if (b) used[b.key] = 1;
      var da = b ? a.amt - b.amt : a.amt, dt = b ? a.tax - b.tax : a.tax;
      out.push({ name: a.name || (b && b.name) || '', tan: a.tan || (b && b.tan) || '', sa: a.amt, st: a.tax, ba: b ? b.amt : null, bt: b ? b.tax : null, da: r2(da), dt: r2(dt),
        st8: !b ? 'stmt' : Math.abs(da) <= tol && Math.abs(dt) <= tol ? 'ok' : 'diff' });
    });
    Object.keys(GB).forEach(function (k) { if (used[k]) return; var b = GB[k]; out.push({ name: b.name, tan: b.tan, sa: null, st: null, ba: b.amt, bt: b.tax, da: r2(-b.amt), dt: r2(-b.tax), st8: 'books' }); });
    var T = { sa: 0, st: 0, ba: 0, bt: 0, ok: 0, diff: 0, stmt: 0, books: 0 };
    out.forEach(function (r) { T.sa += r.sa || 0; T.st += r.st || 0; T.ba += r.ba || 0; T.bt += r.bt || 0; T[r.st8]++; });
    var order = { diff: 0, stmt: 1, books: 2, ok: 3 };
    out.sort(function (x, y) { return order[x.st8] - order[y.st8] || Math.abs(y.da) - Math.abs(x.da); });
    return { rows: out, T: T };
  }
  /* advance tax instalments for a tax year starting on 1 April of y. o = {tax (estimated tax for the year after TDS/TCS), paid: [amounts paid with dates], presumptive} */
  function advance(o) {
    var y = parseInt(o.year, 10), t = n(o.tax), pres = !!o.presumptive;
    var P = pres ? [[100, y + 1, 2, 15]] : [[15, y, 5, 15], [45, y, 8, 15], [75, y, 11, 15], [100, y + 1, 2, 15]];
    var paid = (o.paid || []).filter(function (p) { return n(p.amt) && /^\d{4}-\d{2}-\d{2}$/.test(p.date || ''); });
    var rows = P.map(function (p) {
      var due = new Date(Date.UTC(p[1], p[2], p[3])).toISOString().slice(0, 10), upto = paid.filter(function (x) { return x.date <= due; }).reduce(function (s, x) { return s + n(x.amt); }, 0);
      var need = t * p[0] / 100; return { pct: p[0], date: due, need: r2(need), paid: r2(upto), short: r2(Math.max(0, need - upto)) };
    });
    var tot = paid.reduce(function (s, x) { return s + n(x.amt); }, 0);
    return { rows: rows, paid: r2(tot), left: r2(Math.max(0, t - tot)) };
  }
  var API = { n: n, r2: r2, parse: parse, guess: guess, key: key, match: match, advance: advance };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.NSItr = API;
})(this);
