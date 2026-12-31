/* Leave balance calculator (hr.niveshsahayak.in/leave-balance/): one employee, one leave year. Used by leave.js and node
   scripts/test_leave.js. Not the App's attendance (payrollcore.js leaveBal reads daily marks); here the user types the numbers.
   Leave types build up in three ways, the same meanings as the App's leave rules (payrollcore.js, accrue 'y' | 'm' | 'w20'):
     'y'   all at the start of the leave year (a joiner gets the share for the days left in the year),
     'm'   perYear / 12 for each full month worked in the year so far,
     'w20' 1 day for every 20 days worked (days worked are typed); an optional minimum of days worked before any is given.
   calc(input) -> { from, to, asOf, lines: [{ name, open, earned, taken, bal, carry, lapse, encash, encashAmt }], totals, warnings }.
   input: { start (first day of the leave year, YYYY-MM-DD), asOf, doj, worked, leaving (true: work out encashment), dayPay,
            types: [{ name, perYear, accrue, min, carryMax ('' = no limit), encash (true / false), open }],
            taken: [{ type (index), from, to, days (half days allowed; empty = count from..to), skipSun }] }.
   Designed & Developed by: Nivesh Sahayak (https://www.niveshsahayak.in/) */
(function (root) {
  'use strict';
  function n(v) { var x = parseFloat(String(v == null ? '' : v).replace(/[,₹\s]|Rs\.?/gi, '')); return isFinite(x) ? x : 0; }
  function blank(v) { return v == null || String(v).trim() === ''; }
  function r2(x) { return Math.round(x * 100) / 100; }
  function half(x) { return Math.round(x * 2) / 2; }
  function d(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null; }
  function iso(t) { return t.toISOString().slice(0, 10); }
  function days(a, b) { return Math.round((b - a) / 864e5) + 1; }   /* both days counted */
  function addYear(s) { var t = d(s); t.setUTCFullYear(t.getUTCFullYear() + 1); t.setUTCDate(t.getUTCDate() - 1); return iso(t); }
  var TYPES = [
    { name: 'Casual leave', perYear: 7, accrue: 'y', min: '', carryMax: '0', encash: false, open: '' },
    { name: 'Sick leave', perYear: 7, accrue: 'y', min: '', carryMax: '0', encash: false, open: '' },
    { name: 'Earned leave', perYear: '', accrue: 'w20', min: '', carryMax: '30', encash: true, open: '' }
  ];
  /* days of leave in one taken line: typed days win, else from..to (Sundays left out when asked) */
  function takenDays(t) {
    if (!blank(t.days)) return Math.max(0, half(n(t.days)));
    var a = d(t.from), b = d(t.to || t.from); if (!a || !b || b < a) return 0;
    var c = 0; for (var x = new Date(a); x <= b; x.setUTCDate(x.getUTCDate() + 1)) if (!(t.skipSun && x.getUTCDay() === 0)) c++;
    return c;
  }
  /* full months between two dates: a month counts when the same day of the next month has been reached */
  function fullMonths(a, b) {
    if (!a || !b || b < a) return 0;
    function plus(k) {   /* a + k months, the day kept or the month's last day */
      var y = a.getUTCFullYear(), m = a.getUTCMonth() + k, last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
      return new Date(Date.UTC(y, m, Math.min(a.getUTCDate(), last)));
    }
    var k = 0; while (k < 12 && plus(k + 1) - 864e5 <= b) k++;   /* worked up to the day before the same date next month */
    return k;
  }
  function earned(t, I, from, to, asOf, join) {
    var per = n(t.perYear), start = join && join > from ? join : from;
    if (t.accrue === 'w20') {
      var w = n(I.worked); if (!blank(t.min) && w < n(t.min)) return 0;
      return Math.floor(w / 20);
    }
    if (join && join > to) return 0;
    if (t.accrue === 'm') { var end = asOf < to ? asOf : to; return r2(per / 12 * fullMonths(start, end)); }
    return half(per * days(start, to) / days(from, to));
  }
  function calc(I) {
    I = I || {};
    var from = I.start || '', to = from && d(from) ? addYear(from) : '', A = d(from), B = d(to), asOf = d(I.asOf) || B, join = d(I.doj), warn = [];
    if (!A) return { from: '', to: '', lines: [], totals: {}, warnings: ['start'] };
    if (asOf < A) asOf = A;
    if (join && join > B) warn.push('joinlate');
    /* a leave taken names its type by the place in the full list, so blank types are skipped without renumbering */
    var types = (I.types || TYPES).map(function (t, at) { return { t: t, at: at }; }).filter(function (x) { return x.t && String(x.t.name || '').trim(); });
    var lines = types.map(function (x0, i) {
      var t = x0.t;
      var open = r2(n(t.open)), e = earned(t, I, A, B, asOf, join), tk = (I.taken || []).filter(function (x) { return +x.type === x0.at; }).reduce(function (s, x) { return s + takenDays(x); }, 0);
      var bal = r2(open + e - tk), pos = Math.max(0, bal);
      var carry = blank(t.carryMax) ? pos : Math.min(pos, Math.max(0, n(t.carryMax)));
      var enc = I.leaving && t.encash ? pos : 0;
      if (bal < 0) warn.push('neg:' + i);
      return { name: String(t.name).trim(), accrue: t.accrue, open: open, earned: e, taken: r2(tk), bal: bal, carry: I.leaving ? 0 : r2(carry), lapse: I.leaving ? r2(pos - enc) : r2(pos - carry), encash: r2(enc), encashAmt: r2(enc * n(I.dayPay)) };
    });
    var tot = {}; ['open', 'earned', 'taken', 'bal', 'carry', 'lapse', 'encash', 'encashAmt'].forEach(function (k) { tot[k] = r2(lines.reduce(function (s, l) { return s + l[k]; }, 0)); });
    return { from: from, to: to, asOf: iso(asOf), lines: lines, totals: tot, warnings: warn };
  }
  /* leave year that holds a date, starting in month 'month' (1 = January, 4 = April) */
  function yearStart(date, month) {
    var t = d(date) || new Date(), m = +month || 1, y = t.getUTCFullYear(); if (t.getUTCMonth() + 1 < m) y--;
    return y + '-' + String(m).padStart(2, '0') + '-01';
  }
  var API = { TYPES: TYPES, calc: calc, takenDays: takenDays, fullMonths: function (a, b) { return fullMonths(d(a), d(b)); }, yearStart: yearStart, addYear: addYear, n: n };
  root.NSLeave = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
