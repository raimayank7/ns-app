/* NSCg: capital gains combiner for the client tax desk (itr.niveshsahayak.in). Pure working, no screen; node scripts/test_cgcore.js.
   - fromAis(aisRows): the sale rows of the AIS detail tables (mutual funds and shares: a table with SALES CONSIDERATION and COST OF
     ACQUISITION columns), with the source's own short / long term label, cost and 31-Jan-2018 value as the AIS gives them.
   - fromSheet(rows): the same from any sheet the person brings (broker or registrar statement exported to Excel/CSV), columns found by
     their headings.
   - combine(list): totals in four groups, with the rate and section where they are checked, and the rows a person must look at.
   Law used (already checked for the capital gains calculator, ft-money.js, Income-tax Act 2025 read 25 Nov 2026): short-term = held not
   more than 12 months for listed securities and equity-oriented fund units (24 months otherwise) (s.2(101)); short-term gain on STT-paid
   equity 20% (s.196); long-term gain on STT-paid equity 12.5% above Rs 1,25,000 (s.198); other long-term gains 12.5% (s.197); other
   short-term gains at the normal slab rates.
   Read in the Act's own text on 18 Dec 2026 (Income-tax Act 2025 as amended by the Finance Act 2026, incometaxindia.gov.in PDF of
   25 Aug 2026) and worked out here:
   - s.90(7)/(8): a long-term equity share, equity-oriented fund unit or business trust unit bought before 1 February 2018 has as its cost
     the higher of its cost and the lower of its value on 31 January 2018 and the sale value (the AIS gives that value per sale);
   - s.76: a unit of a Specified Mutual Fund (more than 65% in debt and money market instruments) bought on or after 1 April 2023 is
     always short-term (slab rates), whatever the holding;
   - s.108(2): a short-term loss is set off against any other capital gain of the year, a long-term loss only against long-term gains;
     what is left is carried forward for eight tax years (s.111). The set-off here takes the gains taxed at the higher rate first
     (other short-term at slab rates, then equity short-term 20%, other long-term 12.5%, equity long-term 12.5% above Rs 1,25,000);
     the return lets the person choose another order.
   Still for a person to check: whether a fund is a Specified Mutual Fund (here: a fund unit that is not equity-oriented), and sales with
   no purchase date where the date decides. The source's own short / long term label is used as given. */
(function (root) {
  'use strict';
  function num(v) { var s = String(v == null ? '' : v).replace(/[,₹\s]/g, ''), neg = /^\(.*\)$/.test(s) || /^-/.test(s), m = s.match(/\d+(\.\d+)?/); return m ? (neg ? -1 : 1) * parseFloat(m[0]) : 0; }
  function r2(x) { return Math.round((+x + Number.EPSILON) * 100) / 100; }
  function col(head, re) { for (var i = 0; i < head.length; i++) if (re.test(head[i])) return i; return -1; }
  function iso(d) { var m = String(d || '').match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/); return m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : (/^\d{4}-\d{2}-\d{2}$/.test(d) ? d : ''); }
  /* kind: 'eq' equity share or equity-oriented fund unit, 'debt' other fund unit, 'oth' anything else */
  function kindOf(cls, name) {
    var s = (String(cls || '') + ' ' + String(name || '')).toLowerCase();
    if (/equity oriented|equity share|equity fund|^shares?\b|listed equity/.test(s)) return 'eq';
    if (/mutual fund|fund unit|unit of/.test(s)) return 'debt';
    return 'oth';
  }
  function termOf(v) { var s = String(v || '').toLowerCase(); return /long/.test(s) ? 'long' : /short/.test(s) ? 'short' : ''; }
  /* an Indian ISIN: IN, E (company) or F (fund) or a digit, 8 letters/digits, a check digit; the one in brackets first
     ("COAL INDIA LIMITED - EQUITY SHARES(INE522F01014)": a loose search would find "INDIALIMITED") */
  function isin(s) { var t = String(s || '').replace(/\s+/g, ''), m = t.match(/\((IN[EF0-9][A-Z0-9]{8}\d)\)/) || t.match(/(IN[EF][A-Z0-9]{8}\d)/); return m ? m[1] : ''; }
  /* one sale table (heading + rows) -> sale rows */
  function fromTable(head, rows, source) {
    var c = {
      date: col(head, /DATE OF SALE|SALE DATE|DATE OF TRANSFER|REDEMPTION DATE|SELL DATE/i),
      bdate: col(head, /DATE OF (PURCHASE|ACQUISITION)|PURCHASE DATE|BUY DATE|ACQUISITION DATE/i),
      cls: col(head, /SECURITY CLASS|ASSET CLASS|SCHEME TYPE|CATEGORY/i),
      name: col(head, /SECURITY NAME|SCHEME NAME|SCRIP|SYMBOL|^NAME/i),
      qty: col(head, /QUANTITY|UNITS/i),
      sale: col(head, /SALES? CONSIDERATION|SALE VALUE|REDEMPTION AMOUNT|SELL VALUE|FULL VALUE/i),
      cost: col(head, /COST OF ACQUISITION|PURCHASE VALUE|BUY VALUE|^COST/i),
      fmv: col(head, /^FAIR MARKET VALUE|^(TOTAL )?FMV( AS ON| ON 31|$)/i),
      fmvu: col(head, /UNIT FMV|FMV PER UNIT|FMV.*\bPER\b/i),
      term: col(head, /ASSET TYPE|TERM|SHORT.*LONG|STCG.*LTCG/i),
      stt: col(head, /^STT/i),
      status: col(head, /^STATUS/i)
    };
    if (c.sale < 0 || c.cost < 0) return [];
    return rows.filter(function (r) { return c.status < 0 || !/inactive|cancel|delet/i.test(r[c.status] || ''); }).map(function (r) {
      var nm = c.name >= 0 ? r[c.name] : '', cl = c.cls >= 0 ? r[c.cls] : '';
      return { source: source || '', date: iso(c.date >= 0 ? r[c.date] : ''), bought: iso(c.bdate >= 0 ? r[c.bdate] : ''), name: nm, isin: isin(nm), cls: cl, kind: kindOf(cl, nm),
        qty: c.qty >= 0 ? num(r[c.qty]) : 0, sale: num(r[c.sale]), cost: num(r[c.cost]), fmv: c.fmv >= 0 ? num(r[c.fmv]) : (c.fmvu >= 0 && c.qty >= 0 ? r2(num(r[c.fmvu]) * num(r[c.qty])) : 0), stt: c.stt >= 0 ? num(r[c.stt]) : 0,
        term: termOf(c.term >= 0 ? r[c.term] : '') };
    });
  }
  function fromAis(aisRows) {
    var out = [];
    (aisRows || []).forEach(function (a) { (a.details || []).forEach(function (d) { out = out.concat(fromTable(d.head, d.rows, a.source)); }); });
    return out;
  }
  /* a sheet: the first row that looks like headings (has a sale and a cost column) starts the table */
  function fromSheet(rows, source) {
    rows = (rows || []).map(function (r) { return (r || []).map(function (c) { return String(c == null ? '' : c).trim(); }); });
    for (var i = 0; i < Math.min(rows.length, 30); i++) {
      var h = rows[i]; if (col(h, /SALE|REDEMPTION|SELL/i) >= 0 && col(h, /COST|PURCHASE|BUY/i) >= 0) return fromTable(h, rows.slice(i + 1).filter(function (r) { return r.some(function (c) { return /\d/.test(c); }); }), source);
    }
    return [];
  }
  /* term when the source gives none: from the dates, 12 months for equity and listed, else 24 (s.2(101)) */
  function termFromDates(s) {
    if (!s.bought || !s.date) return '';
    var b = new Date(s.bought + 'T00:00:00Z'), lim = new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth() + (s.kind === 'eq' ? 12 : 24), b.getUTCDate()));
    return new Date(s.date + 'T00:00:00Z') > lim ? 'long' : 'short';
  }
  function combine(list) {
    var G = { eqS: z('Equity, short-term', '196 (old 111A)', 20), eqL: z('Equity, long-term', '198 (old 112A)', 12.5), othS: z('Other, short-term', 'normal slab rates', null), othL: z('Other, long-term', '197 (old 112)', 12.5) };
    function z(t, sec, rate) { return { title: t, sec: sec, rate: rate, sale: 0, cost: 0, gain: 0, n: 0 }; }
    var check = [], rows = (list || []).map(function (s) {
      var term = s.term || termFromDates(s), cost = s.cost, why = [], note = [];
      if (s.kind === 'debt') {
        if (s.bought && s.bought >= '2023-04-01') { term = 'short'; note.push('s.76: a debt fund unit bought on or after 1 April 2023 is short-term'); }
        else if (!s.bought) why.push('a fund that is not equity-oriented: if it is a Specified Mutual Fund (more than 65% in debt) bought on or after 1 April 2023, it is short-term at slab rates (s.76); check the purchase date');
      }
      if (!term) why.push('no short / long term given: check the purchase date');
      if (s.kind === 'eq' && term === 'long' && s.fmv > 0 && (!s.bought || s.bought < '2018-02-01')) {
        var up = Math.max(s.cost, Math.min(s.fmv, s.sale));
        if (up > s.cost) { cost = r2(up); note.push('s.90(7): cost raised from ' + s.cost + ' to ' + cost + ' (value on 31 January 2018 ' + s.fmv + ')'); }
      }
      var gain = r2(s.sale - cost), g = s.kind === 'eq' ? (term === 'long' ? 'eqL' : 'eqS') : (term === 'long' ? 'othL' : 'othS');
      var o = { sale: s, term: term, cost: cost, gain: gain, group: g, why: why, note: note };
      G[g].sale += s.sale; G[g].cost += cost; G[g].gain += gain; G[g].n++;
      if (why.length) check.push(o);
      return o;
    });
    Object.keys(G).forEach(function (k) { ['sale', 'cost', 'gain'].forEach(function (f) { G[k][f] = r2(G[k][f]); }); G[k].net = G[k].gain; });
    /* s.108(2): losses of the year against gains of the year; higher-taxed gains first */
    var setoff = [];
    function use(from, tos) {
      tos.forEach(function (t) {
        if (G[from].net >= 0 || G[t].net <= 0) return;
        var a = r2(Math.min(-G[from].net, G[t].net)); G[from].net = r2(G[from].net + a); G[t].net = r2(G[t].net - a); setoff.push({ from: from, to: t, amt: a });
      });
    }
    use('othS', ['eqS', 'othL', 'eqL']); use('eqS', ['othS', 'othL', 'eqL']);
    use('othL', ['eqL']); use('eqL', ['othL']);
    var carry = { st: r2(-Math.min(0, G.eqS.net) - Math.min(0, G.othS.net)), lt: r2(-Math.min(0, G.eqL.net) - Math.min(0, G.othL.net)) };
    /* s.198: the long-term equity gain above Rs 1,25,000 in the year is taxed */
    G.eqL.exempt = Math.min(Math.max(0, G.eqL.net), 125000); G.eqL.taxable = r2(Math.max(0, G.eqL.net - 125000)); G.eqL.tax = r2(G.eqL.taxable * 0.125);
    G.eqS.tax = r2(Math.max(0, G.eqS.net) * 0.20);
    G.othL.tax = r2(Math.max(0, G.othL.net) * 0.125);
    return { rows: rows, groups: G, check: check, setoff: setoff, carry: carry };
  }
  var API = { fromAis: fromAis, fromSheet: fromSheet, fromTable: fromTable, combine: combine, kindOf: kindOf, termFromDates: termFromDates };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.NSCg = API;
})(typeof window !== 'undefined' ? window : this);
