/* NSAis: the income-tax portal's Annual Information Statement (AIS, Form 168) and Taxpayer Information Summary (TIS) PDFs -> tables.
   Pure working, no screen; itr.js uses it, and node scripts/test_aisread.js tests it.
   Input: the lines of each page as NSBankPdf.rows(file, { lines: true }) gives them: [{ y, items: [{ x, x2, s }] }], top to bottom.
   How the PDFs are laid out (read from real files downloaded on 18 Dec 2026, an individual's AIS and TIS):
   - every table starts with a heading row whose first cell is "SR. NO." or "SR."; the heading may wrap over a few lines;
   - every data row starts with its serial number in the first column; long cells wrap onto the next lines in the same column;
   - "Part B1-...", "Part B2-..." name the part; a line at the left edge just before a table names the category;
   - "No Transactions Present" means the part is empty; the PAN / Name / Tax Year line and "Download ID", "Page x of y" repeat on
     every page and are left out.
   tables(pages) -> [{ part, cat, head: [..], rows: [[..]] }]; ais(tables) and tis(tables) read them; aisText(a) gives the
   statement as tab-separated text for the matcher in itrcore.js. Nothing is guessed: a cell that cannot be read is left empty. */
(function (root) {
  'use strict';
  var JUNK = /^(Download ID|Generation Date|IP Address|Page \d+ of \d+|-{5,}|\(All amount values are in INR\))/i;
  function lineText(l) { return l.items.map(function (i) { return i.s; }).join(' ').replace(/\s+/g, ' ').trim(); }
  function isHead(l) { return l.items.length > 1 && /^SR\.?(\s*NO\.?)?$/i.test(l.items[0].s.trim()); }
  function tables(pages) {
    var out = [], part = '', cat = '', t = null, cols = null, row = null, pend = [], tail = [], prevPageHead = null, seq = 0;
    function colOf(x) { var k = 0; for (var i = 0; i < cols.length; i++) if (x >= cols[i] - 4) k = i; return k; }
    function add(cell, it) {
      /* numbers are right-aligned: they belong to the column their right edge is in */
      var c = /^[\d,.()\-]+$/.test(it.s) && it.x2 ? colOf(it.x2 - 2) : colOf(it.x), prev = cell[c];
      if (!prev) { cell[c] = it.s; cell._f[c] = it.s; return; }
      /* where a wrap cut a word or a code, join without a space: "Plan_Gro"+"wth", "Fund(118"+")", "Growth("+"INF754K",
         "Fund_RE"+"GULAR", "(INF2"+"47L01HL", "SECURIT"+"Y CODE)", "Growth_G"+"rowth". Other wraps join with a space: "Edelweiss"+"Mutual Fund",
         "Purchase of mutual"+"funds", "GULAR"+"PLAN", "Long"+"term". The test is on the last piece added (one word = it may have been cut). */
      var f = cell._f[c] || '', one = !/\s/.test(f), last = prev.split(' ').pop(), open = (last.match(/\(/g) || []).length > (last.match(/\)/g) || []).length;
      var cut = /^\)/.test(it.s) || /([(_\/]|\w-)$/.test(prev) || (open && /^[A-Za-z0-9]/.test(it.s)) ||
        (one && /[a-z]$/.test(f) && /^[a-z]/.test(it.s) && !/^term$/.test(it.s)) || (one && /_/.test(f) && /[A-Z]$/.test(f) && /^[A-Z]/.test(it.s)) ||
        (/^[A-Z0-9]{1,2}(\s|$)/.test(it.s) && /[A-Z]{3,}$/.test(prev)) || (/_[A-Z]$/.test(prev) && /^[a-z]/.test(it.s));
      cell[c] = prev + (cut ? '' : ' ') + it.s; cell._f[c] = it.s;
    }
    /* the heading may wrap over lines above and below the "SR. NO." line; its columns are the groups of words that overlap
       left to right (the depository share-sale table has 16 columns over five heading lines) */
    function setHead() {
      var its = [];
      t.hl.forEach(function (o, k) { o.l.items.forEach(function (it) { its.push({ x: it.x, x2: it.x2 || it.x + 4 * it.s.length, s: it.s, k: k }); }); });
      its.sort(function (a, b) { return a.x - b.x; });
      var cl = [];
      its.forEach(function (it) { var c = cl[cl.length - 1]; if (c && it.x < c.x2 - 1) { c.x2 = Math.max(c.x2, it.x2); c.its.push(it); } else cl.push({ x: it.x, x2: it.x2, its: [it] }); });
      cols = cl.map(function (c) { return c.x; });
      t.head = cl.map(function (c) { return c.its.sort(function (a, b) { return a.k - b.k || a.x - b.x; }).map(function (i) { return i.s; }).join(' '); });
    }
    function cells(lines) {
      var cell = []; cell._f = [];
      lines.sort(function (a, b) { return a.n - b.n; }).forEach(function (o) { o.l.items.forEach(function (it) { add(cell, it); }); });
      delete cell._f; return cell;
    }
    /* a row's wrapped cells: in most tables they follow the numbered line; in tables whose cells are centred on the row
       (the depository share sales) some come before it, so a line goes to the numbered line it is nearest to */
    function newRow(o) {
      if (row) {
        var mine = [];
        pend.forEach(function (p) { if (t.centred && p.pi === o.pi && Math.abs(p.l.y - o.l.y) < Math.abs(p.l.y - row.a.l.y)) mine.push(p); else row.lines.push(p); });
        t.rows.push(cells(row.lines)); row = { a: o, lines: mine.concat([o]) };
      } else { if (t.centred == null) t.centred = pend.length > 0; row = { a: o, lines: pend.concat([o]) }; }
      pend = [];
    }
    function close() { if (row) { t.rows.push(cells(row.lines.concat(pend))); } row = null; pend = []; }
    function end() { if (t) { close(); delete t.hl; out.push(t); } t = null; cols = null; row = null; pend = []; }
    (pages || []).forEach(function (lines, pi) {
      lines.forEach(function (l, li) {
        if (!l.items.length) return;
        var txt = lineText(l), first = l.items[0], o = { l: l, pi: pi, n: seq++ };
        if (JUNK.test(txt)) return;
        /* the line repeated at the top of every page after the first: PAN | Name | Tax Year (TIS: Financial Year), then its values */
        if (/^PAN\b/.test(txt) && /(Tax|Financial) Year/i.test(txt)) { prevPageHead = li + 1; return; }
        if (prevPageHead === li) { prevPageHead = null; return; }
        var pm = txt.match(/^Part\s+([A-Z]\d?)\s*-\s*(.*)$/i);
        if (pm) { end(); tail = []; part = pm[1].toUpperCase(); cat = pm[2].trim(); return; }
        if (/^No Transactions Present$/i.test(txt)) { if (t) t.empty = true; end(); tail = []; return; }
        if (isHead(l)) {
          /* heading lines just above "SR. NO." (never one starting at the left edge: that is a category) were taken as the end of the last row or as a category: take them back */
          var pre = [], y = l.y;
          for (var k = tail.length - 1; k >= 0; k--) { var q = tail[k]; if (q.pi !== pi || Math.abs(q.l.y - y) > 11 || q.l.items[0].x <= l.items[0].x + 4) break; pre.unshift(q); y = q.l.y; }
          pre.forEach(function (q) { var i = pend.indexOf(q); if (i >= 0) pend.splice(i, 1); if (q.cat != null) cat = q.cat; });
          end(); tail = [];
          t = { part: part, cat: cat, head: [], rows: [], hl: pre.concat([o]), headOpen: true, hy: l.y, hp: pi };
          setHead();
          return;
        }
        var anchor = t && cols && /^\d+$/.test(first.s) && first.x < cols[0] + (cols[1] - cols[0]) / 2;
        if (t && t.headOpen) {
          /* more heading lines, close below the last one (heading lines are 4-10 points apart; the first row starts about 14 below) */
          if (!anchor && pi === t.hp && Math.abs(l.y - t.hy) <= 11) { t.hl.push(o); t.hy = l.y; setHead(); return; }
          t.headOpen = false;
        }
        if (t && cols) {
          if (anchor) { newRow(o); tail = []; return; }
          if (first.x >= cols[0] - 4 && first.x > cols[0] + 4) { pend.push(o); tail.push(o); return; }
          end();
        }
        /* a line at the left edge outside a table: the category of the tables that follow ("Sale of securities and units of mutual fund") */
        if (!/^(Note|The information|Reported by|Processed by|Accepted by|Disclaimer|Taxpayer Information|any\))/i.test(txt) && first.x < 20 && txt.length < 120) { o.cat = cat; cat = cat && /^Information relating/i.test(cat) ? txt : (part ? txt : cat); }
        tail.push(o);
      });
    });
    end();
    out.forEach(function (x) { delete x.headOpen; delete x.hy; delete x.hp; delete x.centred; x.head = x.head.map(function (h) { return String(h || '').replace(/\s+/g, ' ').trim(); }); x.rows = x.rows.map(function (r) { var a = []; for (var i = 0; i < x.head.length; i++) a.push(String(r[i] == null ? '' : r[i]).replace(/\s+/g, ' ').trim()); return a; }); });
    return out;
  }
  function num(v) { var s = String(v == null ? '' : v).replace(/[,₹\s]/g, ''), neg = /^\(.*\)$/.test(s) || /^-/.test(s), m = s.match(/\d+(\.\d+)?/); return m ? (neg ? -1 : 1) * parseFloat(m[0]) : 0; }
  function col(head, re) { for (var i = 0; i < head.length; i++) if (re.test(head[i])) return i; return -1; }
  /* "KFin Technologies Pvt. Ltd (AAGCK6303B)" -> name + the PAN or TAN in the last brackets */
  function who(s) {
    var m = String(s || '').match(/^(.*?)\s*\(([A-Z]{4}[0-9]{5}[A-Z]|[A-Z]{5}[0-9]{4}[A-Z])\)\s*$/);
    return m ? { name: m[1].trim(), id: m[2] } : { name: String(s || '').trim(), id: '' };
  }
  /* the PAN, name and tax year from Part A / the top of page 1 */
  function header(pages) {
    var all = [].concat.apply([], (pages || []).slice(0, 1)).map(lineText), o = { pan: '', name: '', year: '', kind: '' };
    all.forEach(function (s, i) {
      if (!o.kind && /Annual Information Statement/i.test(s)) o.kind = 'ais';
      if (!o.kind && /Taxpayer Information Summary/i.test(s)) o.kind = 'tis';
      var y = s.match(/Tax Year \(T\.Y\.\)\s*(\d{4}-\d{2})/i) || s.match(/Financial Year\s*(\d{4}-\d{2})/i); if (y && !o.year) o.year = y[1];
      if (/Permanent Account Number/i.test(s) && all[i + 1]) { var m = all[i + 1].match(/\b([A-Z]{5}[0-9]{4}[A-Z])\b/); if (m) o.pan = m[1]; var nm = all[i + 1].replace(/^[A-Z]{5}[0-9]{4}[A-Z]\s*/, '').replace(/^(X{4}\s*){2}\d{4}\s*/, '').replace(/^NA\s+/, '').trim();   /* firms have no Aadhaar: the box says NA */ if (nm) o.name = nm; }
    });
    return o;
  }
  /* AIS: one summary row per information code and source (with the detail rows that follow it) */
  function ais(tbls) {
    var out = [], last = null, other = [];
    (tbls || []).forEach(function (t) {
      var ic = col(t.head, /INFORMATION CODE/i);
      if (ic >= 0) {
        var id = col(t.head, /INFORMATION DESCRIPTION/i), is = col(t.head, /INFORMATION SOURCE/i), cn = col(t.head, /^COUNT/i), am = col(t.head, /^AMOUNT/i);
        t.rows.forEach(function (r) {
          var w = who(r[is]);
          last = { part: t.part, cat: t.cat, code: r[ic] || '', what: r[id] || '', source: w.name, id: w.id, count: num(r[cn]), amount: num(r[am]), details: [] };
          out.push(last);
        });
        return;
      }
      /* a table with no summary row above it in its part (tax payments B3, demand and refund B4, others): kept as it is */
      if (!last || t.part !== last.part) { if (t.rows.length) other.push({ part: t.part, cat: t.cat, head: t.head, rows: t.rows }); return; }
      /* a detail table that runs on to the next page starts again with the same heading row: one table */
      var prev = last.details[last.details.length - 1];
      if (prev && prev.head.join('|') === t.head.join('|')) prev.rows = prev.rows.concat(t.rows); else last.details.push({ head: t.head, rows: t.rows });
    });
    /* tax deducted / collected: from a detail column named so, when the detail table has one; rows marked Inactive (a
       deductor's revised or withdrawn entry) are left out, as the portal leaves them out of its own count and amount */
    out.forEach(function (o) {
      var tax = 0, has = false;
      o.details.forEach(function (d) { var k = col(d.head, /(TAX DEDUCTED|TAX COLLECTED|TDS DEPOSITED|TCS DEPOSITED|TDS AMOUNT|TCS AMOUNT|AMOUNT OF TAX)/i); var st = col(d.head, /^STATUS$/i); if (k >= 0) { has = true; d.rows.forEach(function (r) { if (st < 0 || !/inactive/i.test(r[st])) tax += num(r[k]); }); } });
      o.tax = has ? Math.round(tax * 100) / 100 : null;
    });
    out.other = other;
    return out;
  }
  /* TIS: the category list (processed by the system, accepted by the taxpayer) and the annexure rows per source */
  function tis(tbls) {
    var cats = [], src = [], cur = '', other = [];
    (tbls || []).forEach(function (t) {
      var ic = col(t.head, /INFORMATION CATEGORY/i), pr = col(t.head, /PROCESSED BY/i), ac = col(t.head, /ACCEPTED BY/i);
      if (ic >= 0) { t.rows.forEach(function (r) { var name = r[ic]; cur = name; if (!cats.some(function (c) { return c.cat === name; })) cats.push({ cat: name, processed: num(r[pr]), accepted: num(r[ac]) }); }); return; }
      var is = col(t.head, /INFORMATION SOURCE/i);
      if (is >= 0) {
        var pt = col(t.head, /^PART/i), ds = col(t.head, /INFORMATION DESCRIPTION/i), ad = col(t.head, /AMOUNT DESCRIPTION/i), rs = col(t.head, /REPORTED BY/i);
        t.rows.forEach(function (r) { var w = who(r[is]); src.push({ cat: cur, part: r[pt] || '', what: r[ds] || '', source: w.name, id: w.id, amountIs: r[ad] || '', reported: num(r[rs]), processed: num(r[pr]), accepted: num(r[ac]) }); });
        return;
      }
      if (t.rows.length) other.push({ part: t.part, cat: t.cat, head: t.head, rows: t.rows });
    });
    return { cats: cats, sources: src, other: other };
  }
  /* the statement for the matcher (itrcore.parse reads tab-separated text with a heading row) */
  function aisText(rows) {
    var L = [['Deductor / source', 'TAN / PAN', 'Information', 'Amount', 'Tax deducted'].join('\t')];
    (rows || []).forEach(function (r) { L.push([r.source, r.id, (r.code ? r.code + ' ' : '') + r.what, r.amount.toFixed(2), r.tax == null ? '' : r.tax.toFixed(2)].join('\t')); });
    return L.join('\n');
  }
  function read(pages) {
    var h = header(pages), t = tables(pages), a = h.kind === 'tis' ? [] : ais(t);
    /* aisOther: tables with no summary row (tax payments, demand and refund, ...): never dropped */
    return { info: h, tables: t, ais: a, aisOther: a.other || [], tis: h.kind === 'tis' ? tis(t) : null };
  }
  var API = { tables: tables, ais: ais, tis: tis, header: header, aisText: aisText, read: read, who: who };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.NSAis = API;
})(typeof window !== 'undefined' ? window : this);
