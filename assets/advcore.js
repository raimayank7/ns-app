/* Advocate's desk (advocate.niveshsahayak.in): pure working, no screen. Used by advocate.js and node scripts/test_advocate.js.
   - Case diary helpers: hearings due on a day / in a week, fees received and due per client, an .ics calendar file of next dates.
   - Interest on a money decree: simple interest period by period at the rates the court allows (Code of Civil Procedure s.34).
   - Motor accident compensation (fatal), the multiplier method of Sarla Verma v. DTC (2009) 6 SCC 121 (multiplier para 42, personal
     expenses para 30-32) as settled by National Insurance Co. v. Pranay Sethi (2017) 16 SCC 680 (future prospects; conventional heads
     Rs 15,000 loss of estate, Rs 40,000 loss of consortium, Rs 15,000 funeral, to be raised 10% every three years). Courts decide each case. */
(function (root) {
  'use strict';
  function n(v) { var x = parseFloat(String(v == null ? '' : v).replace(/[,₹\s]/g, '')); return isFinite(x) ? x : 0; }
  function r2(x) { return Math.round((+x + Number.EPSILON) * 100) / 100; }
  function t(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null; }
  function iso(ms) { return new Date(ms).toISOString().slice(0, 10); }
  function daysBetween(a, b) { return Math.round((t(b) - t(a)) / 864e5); }

  /* cases: [{id, title, court, no, next, stage, client, fees:[{date, amt}], agreed}] */
  function dueOn(cases, from, to) {
    return cases.filter(function (c) { return c.next && c.next >= from && c.next <= to && !c.closed; }).sort(function (a, b) { return a.next < b.next ? -1 : a.next > b.next ? 1 : String(a.court || '').localeCompare(String(b.court || '')); });
  }
  function overdue(cases, today) { return cases.filter(function (c) { return !c.closed && (!c.next || c.next < today); }); }
  function feeByClient(cases) {
    var C = {};
    cases.forEach(function (c) { var k = String(c.client || '').trim() || '-'; var x = C[k] = C[k] || { client: k, agreed: 0, got: 0, cases: 0 }; x.cases++; x.agreed += n(c.agreed); (c.fees || []).forEach(function (f) { x.got += n(f.amt); }); });
    return Object.keys(C).sort().map(function (k) { var x = C[k]; x.due = r2(x.agreed - x.got); return x; });
  }
  function ics(cases, name) {
    var esc = function (s) { return String(s || '').replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n'); }, now = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
    var ev = cases.filter(function (c) { return c.next && !c.closed; }).map(function (c) {
      var d = c.next.replace(/-/g, ''), d2 = iso(t(c.next) + 864e5).replace(/-/g, '');
      return ['BEGIN:VEVENT', 'UID:' + (c.id || d) + '-' + d + '@advocate.niveshsahayak.in', 'DTSTAMP:' + now, 'DTSTART;VALUE=DATE:' + d, 'DTEND;VALUE=DATE:' + d2,
        'SUMMARY:' + esc((c.title || 'Hearing') + (c.no ? ' (' + c.no + ')' : '')), 'DESCRIPTION:' + esc([c.court, c.stage, c.client].filter(Boolean).join(' | ')), 'BEGIN:VALARM', 'TRIGGER:-PT15H', 'ACTION:DISPLAY', 'DESCRIPTION:Hearing tomorrow', 'END:VALARM', 'END:VEVENT'].join('\r\n');
    });
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Nivesh Sahayak//Advocate desk//EN', 'X-WR-CALNAME:' + esc(name || 'Hearings')].concat(ev, ['END:VCALENDAR']).join('\r\n');
  }

  /* interest on a decree: o = {principal, periods: [{from, to, rate}], base: 365}. Simple interest on the principal for each period
     (the day the period starts is not counted, the last day is). */
  function decree(o) {
    var P = n(o.principal), rows = [], total = 0;
    (o.periods || []).forEach(function (p) {
      if (!t(p.from) || !t(p.to)) return; var d = daysBetween(p.from, p.to); if (d <= 0) return;
      var i = P * n(p.rate) / 100 * d / (n(o.base) || 365); total += i; rows.push({ from: p.from, to: p.to, days: d, rate: n(p.rate), interest: r2(i) });
    });
    return { principal: P, rows: rows, interest: r2(total), total: r2(P + total) };
  }

  /* MACT, fatal. o = {monthly (income per month after tax), age, job: 'permanent'|'self', married (bool), deps (number of dependent family
     members), conv: {estate, consortium, consortiumCount, funeral}} */
  var MULT = [[15, 25, 18], [26, 30, 17], [31, 35, 16], [36, 40, 15], [41, 45, 14], [46, 50, 13], [51, 55, 11], [56, 60, 9], [61, 65, 7], [66, 70, 5]];
  function multiplier(age) { age = n(age); for (var i = 0; i < MULT.length; i++) if (age >= MULT[i][0] && age <= MULT[i][1]) return MULT[i][2]; return age < 15 ? null : age > 70 ? 5 : null; }
  function prospects(age, job) {
    age = n(age);
    if (job === 'permanent') return age < 40 ? 50 : age <= 50 ? 30 : age <= 60 ? 15 : 0;
    return age < 40 ? 40 : age <= 50 ? 25 : age <= 60 ? 10 : 0;
  }
  function personalShare(married, deps) {
    if (!married) return { frac: 0.5, why: 'bachelor' };
    deps = n(deps);
    if (deps > 6) return { frac: 1 / 5, why: 'more than six dependants' };
    if (deps >= 4) return { frac: 1 / 4, why: 'four to six dependants' };
    return { frac: 1 / 3, why: 'two or three dependants' };
  }
  /* conventional heads of Pranay Sethi (2017), raised 10% for each full three years since the judgment (31 Oct 2017) up to the date given */
  function conventional(onDate, compound) {
    var base = { estate: 15000, consortium: 40000, funeral: 15000 }, k = 0, d = t(onDate);
    if (d) { var y0 = Date.UTC(2017, 9, 31); while (Date.UTC(2017 + 3 * (k + 1), 9, 31) <= d) k++; }
    var f = compound ? Math.pow(1.1, k) : 1 + 0.1 * k, out = { blocks: k };
    Object.keys(base).forEach(function (h) { out[h] = Math.round(base[h] * f); });
    return out;
  }
  function mact(o) {
    var m = n(o.monthly), age = n(o.age), mult = multiplier(age);
    if (!m || !age || mult == null) return { err: true };
    var fp = prospects(age, o.job), withFp = m * (1 + fp / 100), ps = personalShare(o.married, o.deps), dep = withFp * (1 - ps.frac), yearly = dep * 12;
    var loss = yearly * mult, c = o.conv || {}, cons = n(c.consortium) * (n(c.consortiumCount) || 1), convT = n(c.estate) + cons + n(c.funeral);
    return { monthly: m, fp: fp, withFp: r2(withFp), ps: ps, dep: r2(dep), yearly: r2(yearly), mult: mult, loss: r2(loss), estate: n(c.estate), consortium: r2(cons), funeral: n(c.funeral), conv: r2(convT), total: r2(loss + convT) };
  }

  var API = { n: n, r2: r2, dueOn: dueOn, overdue: overdue, feeByClient: feeByClient, ics: ics, decree: decree, MULT: MULT, multiplier: multiplier, prospects: prospects, personalShare: personalShare, conventional: conventional, mact: mact, daysBetween: daysBetween };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.NSAdv = API;
})(this);
