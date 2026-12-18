/* Licence and document expiry tracker (expiry.niveshsahayak.in): the pure part. Used by expiry.js and node scripts/test_expiry.js.
   An item = { id, biz, type, name, no, by, start, exp, before, cost, notes, file: {name, type, data}, hist: [{start, exp, cost, on}], at, upd }
   (dates YYYY-MM-DD; exp '' = no expiry date). Kept in the data home as meta 'expiry' = { items: [...] }.
   Status buckets: expired (date passed), due (30 days or less), later, none (no expiry date).
   The "remind days before" numbers are only this tool's starting suggestions, not rules: the user changes them.
   Designed & Developed by: Nivesh Sahayak (https://www.niveshsahayak.in/) */
(function (root) {
  'use strict';
  /* [id, printed name, remind days before (suggestion), has a note (ex.tn.<id>)] */
  /* the notes (keys ex.tn.*) say only what was read on these pages, 17 Dec 2026:
     fssai: FSS (Licensing and Registration of Food Businesses) Regulations 2011, reg. 2.1.7(1), "valid ... for a period of 1 to 5 years as chosen
       by the Food Business Operator". source: https://foscos.fssai.gov.in/public/assets/docs/2.1.7.pdf, read 17 Dec 2026 (renewal timing and late
       fees were changed by later orders that could not be read in full, so the note does not state them)
     dsc: CCA Office Order dated 08 Dec 2026, para 3.5, "fresh end-user Digital Signature Certificates (DSCs) with a maximum validity period of one year
       only". source: https://cca.gov.in/sites/files/pdf/news/CCA_%20Key_Strength.pdf, read 17 Dec 2026
     iec: Foreign Trade Policy 2023, para 2.05(d) and (e): update every year during April-June, confirm online if nothing changed, de-activated if not
       updated. source: https://content.dgft.gov.in/Website/Chapter_2_Revised_FTP_v1.2.2.pdf, read 17 Dec 2026
     puc: validity by emission norm and vehicle age (CMVR amendment, Nov 2026). source: https://newsonair.gov.in/govt-revises-puc-certificate-validity-extends-renewal-intervals-for-bs-vi-vehicles-for-six-months/, read 17 Dec 2026 */
  var TYPES = [
    ['gst', 'GST registration', 30, 0],
    ['fssai', 'FSSAI licence or registration', 60, 1],
    ['shop', 'Shop and establishment registration', 30, 0],
    ['trade', 'Trade licence', 30, 0],
    ['fire', 'Fire NOC', 45, 0],
    ['pcb', 'Pollution consent (CTE / CTO)', 60, 0],
    ['factory', 'Factory licence', 45, 0],
    ['drug', 'Drug licence', 45, 0],
    ['dsc', 'Digital signature certificate (DSC)', 15, 1],
    ['tm', 'Trademark', 90, 0],
    ['udyam', 'Udyam registration', 30, 0],
    ['pt', 'Professional tax enrolment', 30, 0],
    ['iec', 'Import export code (IEC) yearly update', 30, 1],
    ['vins', 'Vehicle insurance', 15, 0],
    ['puc', 'PUC certificate', 7, 1],
    ['vfit', 'Vehicle fitness or permit', 30, 0],
    ['rc', 'Vehicle registration (RC)', 30, 0],
    ['dl', 'Driving licence', 30, 0],
    ['ins', 'Health, fire or shop insurance', 15, 0],
    ['domain', 'Domain and hosting', 30, 0],
    ['soft', 'Software subscription', 15, 0],
    ['rent', 'Rent agreement', 45, 0],
    ['amc', 'AMC (maintenance contract)', 30, 0],
    ['passport', 'Passport', 180, 0],
    ['other', 'Other', 30, 0]
  ];
  var BY = {}; TYPES.forEach(function (t) { BY[t[0]] = { id: t[0], name: t[1], before: t[2], note: !!t[3] }; });
  function type(id) { return BY[id] || BY.other; }
  var DUE_DAYS = 30;
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function isDate(s) { return /^\d{4}-\d{2}-\d{2}$/.test(s || '') && new Date(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10))).toISOString().slice(0, 10) === s; }
  function utc(s) { return Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)); }
  function iso(ms) { return new Date(ms).toISOString().slice(0, 10); }
  function addDays(s, n) { return iso(utc(s) + n * 864e5); }
  function days(from, to) { return Math.round((utc(to) - utc(from)) / 864e5); }
  function fdate(s) { return isDate(s) ? s.slice(8, 10) + '-' + MON[+s.slice(5, 7) - 1] + '-' + s.slice(0, 4) : ''; }
  function num(v) { var x = parseFloat(String(v == null ? '' : v).replace(/[,₹\s]|Rs\.?/gi, '')); return isFinite(x) ? x : 0; }
  function money(v) { return 'Rs ' + num(v).toLocaleString('en-IN', { maximumFractionDigits: 2 }); }
  function before(it) { var b = parseInt(it && it.before, 10); return isFinite(b) && b >= 0 ? Math.min(b, 3650) : type(it && it.type).before; }

  /* days left (negative = days since it expired); null when there is no expiry date */
  function left(it, today) { return isDate(it && it.exp) ? days(today, it.exp) : null; }
  function status(it, today) {
    var d = left(it, today);
    if (d === null) return 'none';
    if (d < 0) return 'expired';
    if (d <= DUE_DAYS) return 'due';
    return 'later';
  }
  /* the day to start the renewal: expiry date less "remind days before" */
  function remindOn(it) { return isDate(it && it.exp) ? addDays(it.exp, -before(it)) : ''; }
  /* next day a reminder should show: the remind day if still ahead, today if it has come and the item is not yet expired,
     the expiry date itself on that day; '' once expired or with no date */
  function nextReminder(it, today) {
    if (!isDate(it && it.exp) || it.exp < today) return '';
    var r = remindOn(it);
    return r > today ? r : today;
  }
  /* should a "renew now" reminder show today (remind day reached, not yet expired) */
  function remindNow(it, today) { var r = remindOn(it); return !!r && r <= today && it.exp >= today; }

  var ORDER = { expired: 0, due: 1, later: 2, none: 3 };
  function sort(items, today) {
    return items.slice().sort(function (a, b) {
      var sa = ORDER[status(a, today)], sb = ORDER[status(b, today)];
      if (sa !== sb) return sa - sb;
      if (a.exp && b.exp && a.exp !== b.exp) return a.exp < b.exp ? -1 : 1;
      return String(a.name || type(a.type).name).localeCompare(String(b.name || type(b.type).name));
    });
  }
  function counts(items, today) {
    var c = { expired: 0, due: 0, later: 0, none: 0, all: items.length };
    items.forEach(function (it) { c[status(it, today)]++; });
    return c;
  }
  /* filter: { biz: '' all | id, type: '' | id, q: text, st: '' | bucket } */
  function filter(items, f, today) {
    f = f || {};
    var q = String(f.q || '').toLowerCase().trim();
    return items.filter(function (it) {
      if (f.biz && (it.biz || '-') !== f.biz) return false;
      if (f.type && it.type !== f.type) return false;
      if (f.st && status(it, today) !== f.st) return false;
      if (q) { var hay = [it.name, it.no, it.by, it.notes, type(it.type).name].join(' ').toLowerCase(); if (hay.indexOf(q) < 0) return false; }
      return true;
    });
  }
  function title(it) { return String(it.name || '').trim() || type(it.type).name; }

  /* renewed: the period that ended goes into the history, the new one starts (start = the day after the old expiry unless given) */
  function renew(it, newExp, opt) {
    opt = opt || {};
    if (!isDate(newExp)) throw new Error('date');
    if (isDate(it.exp) && newExp <= it.exp) throw new Error('earlier');
    var out = JSON.parse(JSON.stringify(it));
    out.hist = (out.hist || []).concat([{ start: it.start || '', exp: it.exp || '', cost: it.cost || '', on: opt.on || '' }]);
    out.start = isDate(opt.start) ? opt.start : (isDate(it.exp) ? addDays(it.exp, 1) : '');
    out.exp = newExp;
    if (opt.cost != null && opt.cost !== '') out.cost = opt.cost;
    out.upd = opt.on || out.upd;
    return out;
  }
  function undoRenew(it) {
    if (!it.hist || !it.hist.length) return it;
    var out = JSON.parse(JSON.stringify(it)), last = out.hist.pop();
    out.start = last.start; out.exp = last.exp; out.cost = last.cost;
    return out;
  }

  /* ---------- calendar file (.ics, RFC 5545): one all-day event on the expiry date with an alarm before it ---------- */
  function icsText(s) { return String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n'); }
  /* lines longer than 75 octets are folded: CRLF + one space (counted in UTF-8 bytes, never splitting a character) */
  function fold(line) {
    var out = [], cur = '', n = 0;
    for (var i = 0; i < line.length; i++) {
      var ch = line[i], cp = line.codePointAt(i);
      if (cp > 0xffff) { ch = line.slice(i, i + 2); i++; }
      var b = cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
      if (n + b > (out.length ? 74 : 75)) { out.push(cur); cur = ''; n = 0; }
      cur += ch; n += b;
    }
    out.push(cur);
    return out.join('\r\n ');
  }
  function stamp(d) { return d.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''); }
  /* opt: { now: Date, bizName: function(item) -> text } */
  function ics(items, opt) {
    opt = opt || {};
    var now = stamp(opt.now || new Date()), L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Nivesh Sahayak//Expiry Tracker//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
    items.filter(function (it) { return isDate(it.exp); }).forEach(function (it) {
      var d = it.exp.replace(/-/g, ''), nb = before(it), who = opt.bizName ? opt.bizName(it) : '';
      var desc = [type(it.type).name, it.no ? 'Number: ' + it.no : '', it.by ? 'Issued by: ' + it.by : '', who ? 'For: ' + who : '', 'Expires: ' + fdate(it.exp), it.notes || ''].filter(Boolean).join('\n');
      L.push('BEGIN:VEVENT', 'UID:' + String(it.id || '').replace(/[^\w-]/g, '') + '-' + d + '@expiry.niveshsahayak.in', 'DTSTAMP:' + now,
        'DTSTART;VALUE=DATE:' + d, 'DTEND;VALUE=DATE:' + addDays(it.exp, 1).replace(/-/g, ''),
        'SUMMARY:' + icsText('Expires: ' + title(it) + (who ? ' (' + who + ')' : '')), 'DESCRIPTION:' + icsText(desc), 'TRANSP:TRANSPARENT',
        'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsText('Renew ' + title(it) + ': expires ' + fdate(it.exp)), 'TRIGGER:-P' + nb + 'D', 'END:VALARM');
      if (nb > 1) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsText(title(it) + ' expires today'), 'TRIGGER:PT9H', 'END:VALARM');
      L.push('END:VEVENT');
    });
    L.push('END:VCALENDAR');
    return L.map(fold).join('\r\n') + '\r\n';
  }

  /* WhatsApp / plain text of the items that need action */
  function dueText(items, today, opt) {
    opt = opt || {};
    var list = sort(items, today).filter(function (it) { var s = status(it, today); return s === 'expired' || s === 'due'; });
    if (!list.length) return 'Nothing expires in the next ' + DUE_DAYS + ' days.';
    return ['Licences and documents to renew (' + fdate(today) + '):'].concat(list.map(function (it) {
      var d = left(it, today), who = opt.bizName ? opt.bizName(it) : '';
      return '- ' + title(it) + (who ? ' (' + who + ')' : '') + ': ' + (d < 0 ? 'expired on ' + fdate(it.exp) + ', ' + (-d) + ' day' + (d === -1 ? '' : 's') + ' ago' : d === 0 ? 'expires today' : 'expires on ' + fdate(it.exp) + ', in ' + d + ' day' + (d === 1 ? '' : 's'));
    })).join('\n');
  }
  /* rows for Excel / print: first row = headings */
  function rows(items, today, opt) {
    opt = opt || {};
    var head = ['Status', 'Document', 'Type', 'Number', 'Issued by', 'For', 'Start', 'Expires', 'Days left', 'Remind from', 'Cost (Rs)', 'Renewals', 'Notes'];
    var LAB = { expired: 'Expired', due: 'Due soon', later: 'Later', none: 'No expiry date' };
    return [head].concat(sort(items, today).map(function (it) {
      var d = left(it, today);
      return [LAB[status(it, today)], title(it), type(it.type).name, it.no || '', it.by || '', opt.bizName ? opt.bizName(it) : '', fdate(it.start), fdate(it.exp), d === null ? '' : d, fdate(remindOn(it)), it.cost === '' || it.cost == null ? '' : num(it.cost), (it.hist || []).length, it.notes || ''];
    }));
  }
  function newId() { return 'ex' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36); }

  var API = { TYPES: TYPES, type: type, DUE_DAYS: DUE_DAYS, isDate: isDate, addDays: addDays, days: days, fdate: fdate, money: money, num: num,
    before: before, left: left, status: status, remindOn: remindOn, nextReminder: nextReminder, remindNow: remindNow, sort: sort, counts: counts,
    filter: filter, title: title, renew: renew, undoRenew: undoRenew, ics: ics, icsText: icsText, fold: fold, dueText: dueText, rows: rows, newId: newId };
  root.NSExp = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
