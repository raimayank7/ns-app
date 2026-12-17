/* Shift roster (hr.niveshsahayak.in/shift-roster/): shifts, the duty grid, auto-fill with weekly off and rotation, hours per week.
   Used by roster.js and node scripts/test_roster.js.
   A roster: { mode 'week' | 'month', start (YYYY-MM-DD; a week starts on that day, a month on the 1st), shifts: [{ id, name, start 'HH:MM',
   end 'HH:MM', brk (minutes of break), color }], emps: [{ name, code }], grid: { <emp index>: { <date>: shift id | 'OFF' | 'L' } } }.
   Printed roster, Excel and the WhatsApp text are plain English.
   Designed & Developed by: Nivesh Sahayak (https://www.niveshsahayak.in/) */
(function (root) {
  'use strict';
  var SHIFTS = [
    { id: 'M', name: 'Morning', start: '06:00', end: '14:00', brk: 0, color: '#F59E0B' },
    { id: 'E', name: 'Evening', start: '14:00', end: '22:00', brk: 0, color: '#2563EB' },
    { id: 'N', name: 'Night', start: '22:00', end: '06:00', brk: 0, color: '#7C3AED' },
    { id: 'G', name: 'General', start: '09:00', end: '18:00', brk: 60, color: '#0E746A' }
  ];
  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], WEEK_LIMIT = 48;
  function d(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null; }
  function iso(t) { return t.toISOString().slice(0, 10); }
  function mins(hm) { var m = /^(\d{1,2}):(\d{2})$/.exec(hm || ''); return m ? (+m[1]) * 60 + (+m[2]) : null; }
  /* hours of one shift: a shift that ends at or before it starts runs past midnight */
  function hours(s) {
    if (!s) return 0; var a = mins(s.start), b = mins(s.end); if (a == null || b == null) return 0;
    var t = b - a; if (t <= 0) t += 1440;
    return Math.max(0, Math.round((t - (+s.brk || 0)) / 6) / 10);
  }
  /* the dates of a roster: 7 days from start, or the whole month that holds start */
  function dates(mode, start) {
    var a = d(start); if (!a) return [];
    var out = [];
    if (mode === 'month') { var y = a.getUTCFullYear(), m = a.getUTCMonth(), n = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); for (var i = 1; i <= n; i++) out.push(iso(new Date(Date.UTC(y, m, i)))); }
    else for (var j = 0; j < 7; j++) out.push(iso(new Date(a.getTime() + j * 864e5)));
    return out;
  }
  function dow(date) { return d(date).getUTCDay(); }
  /* weeks of a roster: groups of 7 dates from the first date */
  function weeks(list) { var out = []; for (var i = 0; i < list.length; i += 7) out.push(list.slice(i, i + 7)); return out; }
  /* auto-fill: o = { shifts: [ids to use, in order], off: weekly off day 0-6 for everyone, offEach: [day per employee] (wins),
     rotate: true -> each employee moves to the next shift every week, keep: grid to keep filled cells (only empty cells filled) }
     Employee i starts on shift i (wrapping round the list). */
  function autofill(emps, list, o) {
    o = o || {}; var ids = (o.shifts || []).filter(Boolean), grid = {}, wk = weeks(list);
    if (!ids.length) return grid;
    emps.forEach(function (e, i) {
      var row = grid[i] = {}, old = (o.keep || {})[i] || {}, off = o.offEach && o.offEach[i] != null && o.offEach[i] !== '' ? +o.offEach[i] : (o.off == null || o.off === '' ? -1 : +o.off);
      wk.forEach(function (w, wi) {
        var sh = ids[(i + (o.rotate ? wi : 0)) % ids.length];
        w.forEach(function (dt) { row[dt] = old[dt] ? old[dt] : (dow(dt) === off ? 'OFF' : sh); });
      });
    });
    return grid;
  }
  function shiftOf(R, id) { return (R.shifts || []).filter(function (s) { return s.id === id; })[0] || null; }
  /* hours each employee is on duty in each week of the roster; over WEEK_LIMIT is flagged */
  function weekHours(R) {
    var list = dates(R.mode, R.start), wk = weeks(list);
    return (R.emps || []).map(function (e, i) {
      var row = (R.grid || {})[i] || {};
      var per = wk.map(function (w) { return Math.round(w.reduce(function (s, dt) { return s + hours(shiftOf(R, row[dt])); }, 0) * 10) / 10; });
      var cnt = { OFF: 0, L: 0, duty: 0 }; list.forEach(function (dt) { var v = row[dt]; if (v === 'OFF') cnt.OFF++; else if (v === 'L') cnt.L++; else if (shiftOf(R, v)) cnt.duty++; });
      return { name: e.name, weeks: per, total: Math.round(per.reduce(function (a, b) { return a + b; }, 0) * 10) / 10, over: per.some(function (h) { return h > WEEK_LIMIT; }), days: cnt };
    });
  }
  function label(R, v) { if (v === 'OFF') return 'Off'; if (v === 'L') return 'Leave'; var s = shiftOf(R, v); return s ? s.name : ''; }
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function fd(s) { var t = d(s); return t ? t.getUTCDate() + ' ' + MON[t.getUTCMonth()] : ''; }
  /* rows for Excel: Employee, then one column per date */
  function rows(R) {
    var list = dates(R.mode, R.start), H = weekHours(R);
    var out = [['Employee'].concat(list.map(function (dt) { return DAYS[dow(dt)] + ' ' + fd(dt); })).concat(['Hours'])];
    (R.emps || []).forEach(function (e, i) { var row = (R.grid || {})[i] || {}; out.push([e.name + (e.code ? ' (' + e.code + ')' : '')].concat(list.map(function (dt) { return label(R, row[dt]); })).concat([H[i].total])); });
    out.push([]); out.push(['Shifts']);
    (R.shifts || []).forEach(function (s) { out.push([s.name, s.start + ' to ' + s.end + (s.brk ? ', break ' + s.brk + ' min' : ''), hours(s) + ' hours']); });
    return out;
  }
  /* WhatsApp text: one block per day, who is on which shift */
  function text(R, title) {
    var list = dates(R.mode, R.start), out = [(title || 'Duty roster') + ': ' + fd(list[0]) + ' to ' + fd(list[list.length - 1])];
    list.forEach(function (dt) {
      var by = {}; (R.emps || []).forEach(function (e, i) { var v = ((R.grid || {})[i] || {})[dt]; var l = label(R, v); if (l) (by[l] = by[l] || []).push(e.name); });
      var ks = Object.keys(by); if (!ks.length) return;
      out.push(''); out.push('*' + DAYS[dow(dt)] + ' ' + fd(dt) + '*');
      ks.forEach(function (k) { var s = (R.shifts || []).filter(function (x) { return x.name === k; })[0]; out.push(k + (s ? ' (' + s.start + '-' + s.end + ')' : '') + ': ' + by[k].join(', ')); });
    });
    return out.join('\n');
  }
  /* monday (or any day 0-6) on or before a date */
  function weekStart(date, first) { var t = d(date) || new Date(); first = first == null ? 1 : +first; var back = (t.getUTCDay() - first + 7) % 7; return iso(new Date(t.getTime() - back * 864e5)); }
  var API = { SHIFTS: SHIFTS, DAYS: DAYS, WEEK_LIMIT: WEEK_LIMIT, hours: hours, dates: dates, dow: dow, weeks: weeks, autofill: autofill, weekHours: weekHours, label: label, rows: rows, text: text, weekStart: weekStart, fd: fd };
  root.NSRoster = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
