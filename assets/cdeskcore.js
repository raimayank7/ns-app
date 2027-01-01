/* Client Desk (clients.niveshsahayak.in, and inside the App): the working rules, with no screen, so node can test them.
   Data (one record in the data home, meta 'cdesk'):
     { v: 1, staff: ['Ravi', ...],
       clients: [{ id, name, pan, gstin, state, mobile, email, gst: 'monthly'|'qrmp'|'comp'|'none', tds, adv, annual, g7, g8,
                   custom: [{ id, name, every: 'month'|'quarter'|'year', day, month }], owner, docs: ['Sales bills', ...],
                   fee: { amt, every: 'month'|'quarter'|'year' }, notes, off }],
       st:   { '<client id>|<item key>': { s: 'wait'|'ready'|'filed', arn, at, by } },
       got:  { '<client id>|<yyyy-mm>': { '<document name>': '<date received>' } },
       fees: [{ id, cid, date, kind: 'bill'|'paid', amt, note, per }] }
   Due dates come from the GST calendar's own rules (gstcal.js dueIn), so the board and the calendar never disagree.
   Designed & Developed by: Nivesh Sahayak (https://www.niveshsahayak.in/) */
(function (root) {
  'use strict';
  var DOCS = ['Sales bills', 'Purchase bills', 'Bank statement', 'Expense bills'];
  var STEPS = ['', 'wait', 'ready', 'filed'];
  function blank() { return { v: 1, staff: [], clients: [], st: {}, got: {}, fees: [], notices: [], dsc: [] }; }
  function uid(p) { return (p || 'c') + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function pad(n) { return String(n).padStart(2, '0'); }
  function ym(y, m) { var d = new Date(y, m, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); }
  function lastDay(y, m) { return new Date(y, m + 1, 0).getDate(); }
  function iso(y, m, d) { var x = new Date(y, m, d); return x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate()); }
  function profile(c) { return { gst: c.gst || 'none', state: (c.state || (c.gstin || '').slice(0, 2) || '03'), tds: !!c.tds, adv: !!c.adv, annual: c.annual !== false, g7: !!c.g7, g8: !!c.g8 }; }
  /* a client's own repeating jobs (ITR, ROC filing, anything) due in calendar month (y, m) */
  function customIn(c, y, m) {
    var mo = new Date(y, m, 1).getMonth(), out = [];
    (c.custom || []).forEach(function (t) {
      var day = Math.max(1, Math.min(+t.day || 1, lastDay(y, m)));
      var on = t.every === 'month' || (t.every === 'quarter' && (mo - ((+t.month || 1) - 1) + 12) % 3 === 0) || (t.every === 'year' && mo === (+t.month || 1) - 1);
      if (on) out.push({ date: iso(y, m, day), code: 'x-' + t.id, title: t.name, per: t.every === 'month' ? ym(y, m) : t.every === 'quarter' ? 'Q ' + ym(y, m) : String(new Date(y, m, 1).getFullYear()), custom: true });
    });
    return out;
  }
  /* every item due for client c in month (y, m): GST/TDS/advance tax from dueIn, then the client's own jobs; each with a key
     that names the client, the item and its period, so a status never moves to another month */
  function dueFor(c, y, m, dueIn) {
    if (c.off) return [];
    var list = (dueIn ? dueIn(profile(c), y, m) : []).concat(customIn(c, y, m));
    return list.map(function (e) { return Object.assign({}, e, { key: c.id + '|' + e.code + '|' + e.per }); })
      .sort(function (a, b) { return a.date.localeCompare(b.date); });
  }
  function status(D, key) { var s = D.st[key]; return s && s.s || ''; }
  /* the next step of a status (a tap on the board): not started, waiting for client, ready, filed, back to not started */
  function step(D, key, by) {
    var cur = status(D, key), nx = STEPS[(STEPS.indexOf(cur) + 1) % STEPS.length];
    if (!nx) delete D.st[key]; else D.st[key] = Object.assign({}, D.st[key] || {}, { s: nx, at: new Date().toISOString(), by: by || '' });
    return nx;
  }
  function overdue(D, e, today) { return status(D, e.key) !== 'filed' && e.date < today; }
  /* totals for the board: due, filed, waiting, ready, not started, overdue */
  function counts(D, items, today) {
    var c = { due: items.length, filed: 0, wait: 0, ready: 0, todo: 0, late: 0 };
    items.forEach(function (e) { var s = status(D, e.key); if (s === 'filed') c.filed++; else if (s === 'wait') c.wait++; else if (s === 'ready') c.ready++; else c.todo++; if (overdue(D, e, today)) c.late++; });
    return c;
  }
  /* documents of a client for month key ('2026-11'): the list, what came, what is missing */
  function docsOf(D, c, mk) {
    var want = (c.docs && c.docs.length ? c.docs : DOCS), got = D.got[c.id + '|' + mk] || {};
    return { want: want, got: got, missing: want.filter(function (d) { return !got[d]; }) };
  }
  function tick(D, cid, mk, doc, on) {
    var k = cid + '|' + mk; D.got[k] = D.got[k] || {};
    if (on) D.got[k][doc] = new Date().toISOString().slice(0, 10); else delete D.got[k][doc];
    if (!Object.keys(D.got[k]).length) delete D.got[k];
  }
  /* fees of one client: billed, received, due (below 0 = paid ahead), last entry */
  function feeOf(D, cid) {
    var b = 0, p = 0, last = '';
    D.fees.forEach(function (f) { if (f.cid !== cid) return; if (f.kind === 'bill') b += +f.amt || 0; else p += +f.amt || 0; if (f.date > last) last = f.date; });
    b = Math.round(b * 100) / 100; p = Math.round(p * 100) / 100;
    return { billed: b, paid: p, due: Math.round((b - p) * 100) / 100, last: last };
  }
  /* the fee period a client is billed for in month (y, m), or '' when their fee is not due that month */
  function feePeriod(c, y, m) {
    var f = c.fee || {}; if (!(+f.amt > 0) || c.off) return '';
    var mo = new Date(y, m, 1).getMonth();
    if (f.every === 'quarter') return mo % 3 === 0 ? 'Q' + ym(y, m) : '';
    if (f.every === 'year') return mo === 3 ? 'FY' + new Date(y, m, 1).getFullYear() : '';
    return ym(y, m);
  }
  /* bill this period's fee to every client who has one and was not billed for it yet; returns how many */
  function billAll(D, y, m, date) {
    var n = 0;
    D.clients.forEach(function (c) {
      var per = feePeriod(c, y, m); if (!per) return;
      if (D.fees.some(function (f) { return f.cid === c.id && f.kind === 'bill' && f.per === per; })) return;
      D.fees.push({ id: uid('f'), cid: c.id, date: date, kind: 'bill', amt: +c.fee.amt, per: per, note: 'Fees ' + per });
      n++;
    });
    return n;
  }
  /* an Indian mobile in the form WhatsApp links want: 91 + 10 digits, or '' */
  function waNo(s) { var d = String(s || '').replace(/\D/g, ''); if (d.length === 10) d = '91' + d; if (d.length === 12 && d.slice(0, 2) === '91') return d; if (d.length === 11 && d[0] === '0') return '91' + d.slice(1); return ''; }
  function waUrl(mobile, text) { var n = waNo(mobile); return n ? 'https://wa.me/' + n + '?text=' + encodeURIComponent(text) : ''; }
  var TEXT = {
    docs: function (c, mon, missing, me) { return 'Dear ' + c.name + ',\nFor ' + mon + ' we still need:\n' + missing.map(function (d) { return '- ' + d; }).join('\n') + '\nPlease send them so we can file on time.' + (me ? '\n' + me : ''); },
    otp: function (c, what, me) { return 'Dear ' + c.name + ',\nI am logging in to your ' + (what || 'GST') + ' account in the next 10 minutes. You will get an OTP on your registered mobile or email. Please send it to me as soon as it comes.' + (me ? '\n' + me : ''); },
    fee: function (c, due, me) { return 'Dear ' + c.name + ',\nOur fees of Rs ' + due.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' are pending. Please pay when convenient. Thank you.' + (me ? '\n' + me : ''); }
  };
  /* one client from a row of an Excel/CSV list: columns found by their heading */
  function fromRows(rows) {
    if (!rows.length) return [];
    var h = rows[0].map(function (x) { return String(x).toLowerCase(); }), find = function (words) { for (var i = 0; i < h.length; i++) for (var j = 0; j < words.length; j++) if (h[i].indexOf(words[j]) >= 0) return i; return -1; };
    var ci = { name: find(['name', 'client', 'party']), gstin: find(['gstin', 'gst no', 'gst number']), pan: find(['pan']), mobile: find(['mobile', 'phone', 'whatsapp', 'contact']), email: find(['mail']) };
    if (ci.name < 0) return [];
    return rows.slice(1).filter(function (r) { return String(r[ci.name] || '').trim(); }).map(function (r) {
      var g = ci.gstin >= 0 ? String(r[ci.gstin] || '').toUpperCase().replace(/\s/g, '') : '';
      return { id: uid(), name: String(r[ci.name]).trim(), gstin: g, state: g.slice(0, 2), pan: ci.pan >= 0 ? String(r[ci.pan] || '').toUpperCase().trim() : g.slice(2, 12),
               mobile: ci.mobile >= 0 ? String(r[ci.mobile] || '').trim() : '', email: ci.email >= 0 ? String(r[ci.email] || '').trim() : '',
               gst: g ? 'monthly' : 'none', tds: false, adv: false, annual: true, custom: [], docs: [], fee: { amt: 0, every: 'month' }, owner: '', notes: '' };
    });
  }
  /* add clients from a list, skipping names (or GSTINs) already there; returns how many were added */
  function addMany(D, list) {
    var seen = {}; D.clients.forEach(function (c) { seen[c.name.toLowerCase()] = 1; if (c.gstin) seen[c.gstin] = 1; });
    var n = 0; list.forEach(function (c) { if (seen[c.name.toLowerCase()] || (c.gstin && seen[c.gstin])) return; seen[c.name.toLowerCase()] = 1; if (c.gstin) seen[c.gstin] = 1; D.clients.push(c); n++; });
    return n;
  }
  /* deleting a client takes its statuses, documents and fees with it */
  function removeClient(D, cid) {
    D.clients = D.clients.filter(function (c) { return c.id !== cid; });
    Object.keys(D.st).forEach(function (k) { if (k.indexOf(cid + '|') === 0) delete D.st[k]; });
    Object.keys(D.got).forEach(function (k) { if (k.indexOf(cid + '|') === 0) delete D.got[k]; });
    D.fees = D.fees.filter(function (f) { return f.cid !== cid; });
    D.notices = (D.notices || []).filter(function (n) { return n.cid !== cid; });
    D.dsc = (D.dsc || []).filter(function (x) { return x.cid !== cid; });
  }
  /* notices from the portals: n { id, cid, portal, ref, about, issued, due (reply by), status 'open'|'replied'|'closed', replied, note } */
  var PORTALS = ['GST', 'Income-tax', 'TDS / TRACES', 'MCA', 'EPFO', 'ESIC', 'Other'];
  function days(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5); }
  /* 'done' (replied or closed), 'late' (reply date passed), 'soon' (reply due within 7 days), 'open' */
  function noticeState(n, today) {
    if (n.status === 'replied' || n.status === 'closed') return 'done';
    if (!n.due) return 'open';
    var d = days(today, n.due);
    return d < 0 ? 'late' : d <= 7 ? 'soon' : 'open';
  }
  /* DSC x { id, cid, holder, kind, till, kept }: 'gone' (expired), 'soon' (within 30 days), 'ok' */
  function dscState(x, today) {
    if (!x.till) return 'ok';
    var d = days(today, x.till);
    return d < 0 ? 'gone' : d <= 30 ? 'soon' : 'ok';
  }
  function alerts(D, today) {
    var o = { nLate: 0, nSoon: 0, dGone: 0, dSoon: 0 };
    (D.notices || []).forEach(function (n) { var s = noticeState(n, today); if (s === 'late') o.nLate++; else if (s === 'soon') o.nSoon++; });
    (D.dsc || []).forEach(function (x) { var s = dscState(x, today); if (s === 'gone') o.dGone++; else if (s === 'soon') o.dSoon++; });
    return o;
  }
  /* ---------- the NSBiz Helper portal reader: a reading r { url, portal, title, at, proof, ids {gstin,pan,tan}, filings [{form, per, fy,
     p {y, m (1-12), q, fy}, date, status, arn, filed}], notices [{ref, about, issued, due}], ledgers [{kind, bal {igst,cgst,sgst,cess,total}}] } ---------- */
  /* the client a reading is about: same GSTIN, else same PAN (also the PAN inside a client's GSTIN), else same TAN */
  function matchClient(D, ids) {
    ids = ids || {}; var g = ids.gstin || [], p = ids.pan || [], t = ids.tan || [], live = D.clients.filter(function (c) { return !c.off; });
    for (var i = 0; i < g.length; i++) for (var j = 0; j < live.length; j++) if (live[j].gstin && live[j].gstin.toUpperCase() === g[i]) return live[j];
    for (i = 0; i < p.length; i++) for (j = 0; j < live.length; j++) { var c = live[j]; if ((c.pan && c.pan.toUpperCase() === p[i]) || (c.gstin && c.gstin.toUpperCase().slice(2, 12) === p[i])) return c; }
    for (i = 0; i < t.length; i++) for (j = 0; j < live.length; j++) if (live[j].tan && live[j].tan.toUpperCase() === t[i]) return live[j];
    return null;
  }
  /* which board items a return filed on the portal stands for (codes of gstcal.js) */
  var FORMCODE = { 'GSTR-1': ['gstr1', 'gstr1q', 'iff'], 'IFF': ['iff', 'gstr1q'], 'GSTR-3B': ['gstr3b', 'gstr3bq'], 'CMP-08': ['cmp08'], 'GSTR-7': ['gstr7'], 'GSTR-8': ['gstr8'],
                   'GSTR-9': ['gstr9'], 'GSTR-4': ['gstr4'], 'PMT-06': ['pmt06'] };
  /* the calendar month (y, m 0-11) in which that return was due: the month after its period; GSTR-9 in December and GSTR-4 in
     June after the financial year */
  function dueMonth(f) {
    var p = f.p; if (!p || !p.y) return null;
    var fy = p.fy || (p.m <= 3 ? p.y - 1 : p.y);
    if (f.form === 'GSTR-9') return { y: fy + 1, m: 11 };
    if (f.form === 'GSTR-4') return { y: fy + 1, m: 5 };
    return { y: p.y, m: p.m };   /* p.m is 1-12, so as a 0-11 month it is already the month after */
  }
  /* what adding reading r to client c would do (nothing is changed here): returns marked filed, notices new to Client Desk,
     ledger balances, and the returns that are not on c's board (another kind of return, or not set up for c) */
  function portalPlan(D, c, r, dueIn) {
    var out = { filed: [], already: [], other: [], notices: [], known: [], ledgers: (r.ledgers || []).slice() };
    (r.filings || []).forEach(function (f) {
      if (!f.filed) { out.other.push({ f: f, why: 'notfiled' }); return; }
      var codes = FORMCODE[f.form], dm = dueMonth(f);
      if (!codes || !dm) { out.other.push({ f: f, why: 'notboard' }); return; }
      var hit = dueFor(c, dm.y, dm.m, dueIn).filter(function (e) { return codes.indexOf(e.code) >= 0; })[0];
      if (!hit) { out.other.push({ f: f, why: 'notboard' }); return; }
      var cur = D.st[hit.key];
      if (cur && cur.s === 'filed' && (cur.arn || '') === (f.arn || '')) out.already.push({ key: hit.key, item: hit, f: f });
      else out.filed.push({ key: hit.key, item: hit, f: f });
    });
    var have = {}; (D.notices || []).forEach(function (n) { if (n.cid === c.id) have[String(n.ref).toUpperCase()] = n; });
    (r.notices || []).forEach(function (n) { if (have[String(n.ref).toUpperCase()]) out.known.push(n); else out.notices.push(n); });
    return out;
  }
  /* do it: board items filed (with ARN and date), new notices in the register, ledger balances and the reading kept on the client */
  function portalApply(D, c, r, plan, today) {
    plan.filed.forEach(function (x) { D.st[x.key] = { s: 'filed', arn: x.f.arn || '', at: x.f.date || today, by: 'portal' }; });
    D.notices = D.notices || [];
    plan.notices.forEach(function (n) {
      D.notices.push({ id: uid('n'), cid: c.id, portal: PORTALS.indexOf(r.portal) >= 0 ? r.portal : 'Other', ref: n.ref, about: n.about || '', issued: n.issued || '', due: n.due || '', status: 'open', replied: '', note: 'Read from the portal on ' + today, from: 'portal' });
    });
    if (plan.ledgers.length) { c.ledgers = c.ledgers || {}; plan.ledgers.forEach(function (l) { c.ledgers[l.kind] = Object.assign({}, l.bal, { at: today }); }); }
    c.reads = (c.reads || []).concat([{ at: today, portal: r.portal || '', title: r.title || '', url: r.url || '', proof: r.proof || '', filed: plan.filed.length, notices: plan.notices.length, ledgers: plan.ledgers.length }]).slice(-30);
    return { filed: plan.filed.length, notices: plan.notices.length, ledgers: plan.ledgers.length };
  }
  var API = { DOCS: DOCS, blank: blank, uid: uid, ym: ym, profile: profile, customIn: customIn, dueFor: dueFor, status: status, step: step, overdue: overdue,
              counts: counts, docsOf: docsOf, tick: tick, feeOf: feeOf, feePeriod: feePeriod, billAll: billAll, waNo: waNo, waUrl: waUrl, TEXT: TEXT,
              fromRows: fromRows, addMany: addMany, removeClient: removeClient, PORTALS: PORTALS, noticeState: noticeState, dscState: dscState, alerts: alerts, days: days,
              matchClient: matchClient, FORMCODE: FORMCODE, dueMonth: dueMonth, portalPlan: portalPlan, portalApply: portalApply };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.NSDesk = API;
})(typeof window !== 'undefined' ? window : this);
