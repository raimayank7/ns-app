/* Client Desk screens (clients.niveshsahayak.in and the App's copy /do/clients/): Board, Clients, Documents, Fees.
   Rules in cdeskcore.js (NSDesk); due dates from gstcal.js (NS.gstcal.dueIn). Everything is kept in the data home (meta 'cdesk');
   nothing is sent anywhere. WhatsApp messages open in the person's own WhatsApp with the text typed in; they press Send.
   Designed & Developed by: Nivesh Sahayak (https://www.niveshsahayak.in/) */
(function () {
  'use strict';
  var NS = window.NS, K = window.NSDesk;
  if (!NS || !K) return;
  var $ = NS.$, $$ = NS.$$, esc = NS.esc;
  var W = {
    t_board: 'Monthly board', t_clients: 'Clients', t_docs: 'Documents', t_fees: 'Fees', t_notices: 'Notices', t_dsc: 'DSC',
    n_add: 'Add a notice', n_portal: 'Portal', n_ref: 'Notice or reference number', n_about: 'About (section, period)', n_issued: 'Issued on', n_due: 'Reply by', n_status: 'Status',
    n_open: 'Open', n_replied: 'Replied', n_closed: 'Closed', n_late: 'Reply date passed', n_soon: 'Reply due within 7 days', n_done: 'Done', n_mark: 'Mark replied', n_none: 'No notices yet. Add each notice a client gets on any portal, with its reply date.',
    n_open_only: 'Open only', n_all: 'All notices', n_repdate: 'Replied on', edit: 'Edit', del: 'Delete', del_q: 'Delete this entry?', client: 'Client',
    d_add: 'Add a DSC', d_holder: 'Holder (name on the DSC)', d_kind: 'Type', d_till: 'Valid till', d_kept: 'Kept with', d_office: 'In the office', d_client: 'With the client',
    d_gone: 'Expired', d_soon: 'Runs out within 30 days', d_ok: 'Valid', d_none: 'No DSCs yet. Add each client\'s digital signature with its last valid date.', d_sign: 'Signing', d_enc: 'Signing and encryption',
    a_line: 'Needs a look: {a}', a_nlate1: '1 notice past the reply date', a_nsoon1: '1 notice to reply to within 7 days', a_dgone1: '1 DSC expired', a_dsoon1: '1 DSC runs out within 30 days', a_nlate: '{n} notices past the reply date', a_nsoon: '{n} notices to reply to within 7 days', a_dgone: '{n} DSCs expired', a_dsoon: '{n} DSCs run out within 30 days',
    prev: 'Previous month', next: 'Next month', staff: 'Staff', all: 'Everyone', status: 'Show', s_all: 'All', s_todo: 'Not started',
    s_wait: 'Waiting for client', s_ready: 'Ready to file', s_filed: 'Filed', s_late: 'Late',
    c_due: 'Due this month', c_filed: 'Filed', c_wait: 'Waiting for client', c_ready: 'Ready', c_late: 'Late',
    nodue: 'Nothing due this month for this client.', noclients: 'No clients yet. Add your first client, or bring in a list from Excel.',
    tap: 'Tap a return to move it on: Not started, Waiting for client, Ready to file, Filed.',
    otp: 'OTP request', remind: 'Remind', add: 'Add a client', import: 'Bring in a list from Excel or CSV', edit: 'Edit', del: 'Delete',
    name: 'Client name', gstin: 'GSTIN', pan: 'PAN', mobile: 'Mobile (WhatsApp)', email: 'Email', owner: 'Handled by',
    gst: 'GST returns', g_monthly: 'Monthly', g_qrmp: 'Quarterly (QRMP)', g_comp: 'Composition', g_none: 'No GST',
    tds: 'Deducts TDS (deposit and quarterly statements)', adv: 'Pays advance tax', annual: 'Files GSTR-9', g7: 'Files GSTR-7 (GST TDS)',
    custom: 'Other repeating work', custom_h: 'For example ITR, ROC filing, audit. Name, how often, and the day it is due.',
    c_name: 'Work', every: 'How often', e_month: 'Every month', e_quarter: 'Every quarter', e_year: 'Every year', day: 'Day', month: 'Month',
    addwork: 'Add work', docs: 'Documents to collect every month', docs_h: 'One per line. Empty = sales bills, purchase bills, bank statement, expense bills.',
    fee: 'Fees', fee_amt: 'Amount', notes: 'Notes', save: 'Save', cancel: 'Cancel', sure: 'Delete {n}? Its statuses, documents and fees go too.',
    saved: 'Saved.', bad_gstin: 'The GSTIN does not look right: {m}', need_name: 'Type the client name.',
    imported: '{n} clients added; already in the list: {s}.', badg: 'Check these GSTINs, they do not look right: {w}.', import_none: 'No client names found. The first row should have headings, one of them Name.',
    staff_h: 'Staff names, separated by commas', me: 'Your name or firm (signs the messages)',
    doc_month: 'Documents for', missing: '{n} missing', allgot: 'All received', remind_all: 'Remind everyone with missing documents',
    nomob: 'Add a mobile number for this client first.', nomob_n: '{n} without a mobile number: {w}.', next_one: 'Next client', done_all: 'Done: every reminder was opened.',
    of: '{i} of {n}', open_wa: 'Open in WhatsApp', skip: 'Skip', stop: 'Stop',
    f_billed: 'Billed', f_paid: 'Received', f_due: 'Due', f_adv: '{a} paid ahead', f_bill_all: 'Bill this month\'s fees', f_billed_n: '{n} fee bills added for this month.',
    f_none: 'No fees to bill this month (set a fee on each client).', f_add: 'Add an entry', f_kind: 'Entry', k_bill: 'Fee billed', k_paid: 'Payment received',
    date: 'Date', note: 'Note', f_remind: 'Remind', f_entries: 'Entries', excel: 'Excel', print: 'Print', lh: 'On my letterhead', lh_title: 'Returns for {m}',
    otp_what: 'Which account?', otp_gst: 'GST', otp_it: 'Income-tax', otp_traces: 'TRACES', otp_epfo: 'EPFO', otp_mca: 'MCA',
    t_portal: 'From the portals', tan: 'TAN',
    p_intro: 'What the NSBiz Helper add-on read on the GST, income tax and TRACES websites while you were logged in. Check each reading, then add it to the client: returns filed get their ARN on the board, new notices go to Notices, ledger balances are kept on the client.',
    p_noaddon: 'Add the NSBiz Helper browser add-on and switch on "Help on government websites" in its window. Then open a portal page (returns filed, notices, cash or credit ledger) and press "Read this page for Client Desk" on the NSBiz Helper panel.',
    p_none: 'Nothing waiting. On a portal page, press "Read this page for Client Desk" on the NSBiz Helper panel.',
    p_read: 'Read on {d}', p_for: 'For client', p_pick: 'Choose the client', p_found: 'Found on the page: {w}', p_add: 'Add to {n}', p_aside: 'Set aside',
    p_filed: 'Mark filed on the board', p_already: 'Already filed on the board', p_other: 'Not on this client\'s board', p_notfiled: 'Not filed', p_notices: 'New notices', p_noname: 'Return (no name on the portal)', p_invalid: 'Filed, but tax not paid or short paid', p_known: 'Notices already in Client Desk',
    p_ledgers: 'Ledger balances', p_tables: 'Other tables on the page', p_excel: 'Excel of this reading', p_done: 'Added: {f} returns filed, {n} notices, {l} ledger balances.', p_proof: 'Page saved as proof', p_nothing: 'Nothing new to add for this client.',
    l_cash: 'Cash ledger', l_credit: 'Credit ledger', l_liability: 'Liability ledger', l_ledger: 'Ledger',
    filedate: 'Filed on', arn: 'ARN or acknowledgement (optional)', search: 'Find a client'
  };
  function T(k, v) { var key = 'cd.' + k, s = NS.t(key, v); if (s && s !== key) return s; s = W[k] || k; if (v) Object.keys(v).forEach(function (x) { s = s.split('{' + x + '}').join(v[x]); }); return s; }
  var D = K.blank(), box, tab = 'board', now = new Date(), view = { y: now.getFullYear(), m: now.getMonth() }, F = { staff: '', show: '', q: '' }, me = '';
  var dueIn = function (p, y, m) { return NS.gstcal && NS.gstcal.dueIn ? NS.gstcal.dueIn(p, y, m) : []; };
  function mk() { return K.ym(view.y, view.m); }
  function monName() { return new Date(view.y, view.m, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }); }
  var saveT;
  function save(msg) {
    clearTimeout(saveT);
    saveT = setTimeout(function () { NSStore.meta('cdesk', D).then(function () { if (msg) NS.toast(msg); }).catch(function (e) { NS.toast(String(e && e.message || e), 'err'); }); }, 250);
  }
  function clientById(id) { return D.clients.filter(function (c) { return c.id === id; })[0]; }
  function visible() {
    var q = F.q.toLowerCase();
    return D.clients.filter(function (c) { return (!F.staff || c.owner === F.staff) && (!q || (c.name + ' ' + (c.gstin || '') + ' ' + (c.pan || '')).toLowerCase().indexOf(q) >= 0); })
      .sort(function (a, b) { return a.name.localeCompare(b.name); });
  }
  function openWa(url, c) { if (!url) { NS.toast(T('nomob')); return false; } window.open(url, '_blank', 'noopener'); return true; }

  /* ---------- the frame: tabs, month, filters ---------- */
  function render() {
    var tabs = ['board', 'docs', 'fees', 'notices', 'dsc', 'portal', 'clients'];
    box.innerHTML =
      '<div class="cd-tabs" role="tablist">' + tabs.map(function (t) { return '<button type="button" role="tab" class="btn' + (t === tab ? ' primary' : '') + '" aria-selected="' + (t === tab) + '" data-tab="' + t + '">' + esc(T('t_' + t)) + '</button>'; }).join('') + '</div>' +
      (tab === 'clients' || tab === 'notices' || tab === 'dsc' || tab === 'portal' ? '' : '<div class="cd-bar">' +
        '<button type="button" class="btn sm" data-mon="-1" aria-label="' + esc(T('prev')) + '">‹</button><b class="cd-mon">' + esc(monName()) + '</b><button type="button" class="btn sm" data-mon="1" aria-label="' + esc(T('next')) + '">›</button>' +
        (D.staff.length ? '<label class="cd-f">' + esc(T('staff')) + ' <select data-f="staff"><option value="">' + esc(T('all')) + '</option>' + D.staff.map(function (s) { return '<option' + (F.staff === s ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select></label>' : '') +
        '<label class="cd-f cd-q"><span class="sr">' + esc(T('search')) + '</span><input type="search" data-f="q" placeholder="' + esc(T('search')) + '" value="' + esc(F.q) + '"></label></div>') +
      '<div class="cd-body"></div>';
    var body = $('.cd-body', box);
    if (tab === 'board') board(body); else if (tab === 'docs') docs(body); else if (tab === 'fees') fees(body); else if (tab === 'notices') notices(body); else if (tab === 'dsc') dscs(body); else if (tab === 'portal') portal(body); else clients(body);
  }
  function chips(c) {
    return '<div class="cd-chips">' + [['due', ''], ['filed', 'ok'], ['ready', 'ready'], ['wait', 'wait'], ['late', 'late']].map(function (x) {
      return '<span class="cd-chip ' + x[1] + '"><b>' + c[x[0]] + '</b> ' + esc(T('c_' + x[0])) + '</span>'; }).join('') + '</div>';
  }

  /* ---------- Monthly board ---------- */
  function board(body) {
    var today = NS.today(), list = visible(), all = [];
    if (!D.clients.length) { body.innerHTML = '<div class="cd-empty"><p>' + esc(T('noclients')) + '</p><button type="button" class="btn primary" data-act="add">' + esc(T('add')) + '</button></div>'; return; }
    var rows = list.map(function (c) {
      var items = K.dueFor(c, view.y, view.m, dueIn); all = all.concat(items);
      var shown = items.filter(function (e) { var s = K.status(D, e.key); if (!F.show) return true; if (F.show === 'late') return K.overdue(D, e, today); if (F.show === 'todo') return !s; return s === F.show; });
      if (F.show && !shown.length) return '';
      return '<tr><th scope="row"><b>' + esc(c.name) + '</b>' + (c.owner ? '<small>' + esc(c.owner) + '</small>' : '') + '</th><td>' +
        (shown.length ? shown.map(function (e) {
          var s = K.status(D, e.key), late = K.overdue(D, e, today);
          return '<button type="button" class="cd-item s-' + (s || 'todo') + (late ? ' late' : '') + '" data-step="' + esc(e.key) + '" title="' + esc(T('s_' + (s || 'todo'))) + '">' +
            '<b>' + esc(e.title) + '</b><small>' + esc(e.per) + ' · ' + esc(NS.fmtDate(e.date)) + '</small><i>' + esc(T('s_' + (s || 'todo'))) + (late ? ' · ' + esc(T('s_late')) : '') + '</i></button>';
        }).join('') : '<span class="soft">' + esc(T('nodue')) + '</span>') +
        '</td><td class="cd-acts"><button type="button" class="btn sm" data-otp="' + c.id + '">' + esc(T('otp')) + '</button></td></tr>';
    }).join('');
    body.innerHTML = alertLine() + chips(K.counts(D, all, today)) +
      '<div class="cd-bar"><label class="cd-f">' + esc(T('status')) + ' <select data-f="show">' + ['', 'todo', 'wait', 'ready', 'filed', 'late'].map(function (s) { return '<option value="' + s + '"' + (F.show === s ? ' selected' : '') + '>' + esc(T(s ? 's_' + s : 's_all')) + '</option>'; }).join('') + '</select></label>' +
      '<span class="soft cd-tip">' + esc(T('tap')) + '</span><span class="cd-sp"></span><button type="button" class="btn sm" data-act="xl-board">' + esc(T('excel')) + '</button><button type="button" class="btn sm" data-act="print">' + esc(T('print')) + '</button><button type="button" class="btn sm" data-act="lh-board">' + esc(T('lh')) + '</button></div>' +
      '<div class="tbl-wrap"><table class="cd-t"><tbody>' + rows + '</tbody></table></div>';
  }

  /* ---------- Documents ---------- */
  function docs(body) {
    if (!D.clients.length) { body.innerHTML = '<div class="cd-empty"><p>' + esc(T('noclients')) + '</p></div>'; return; }
    var m = mk(), list = visible().filter(function (c) { return !c.off; });
    body.innerHTML = '<div class="cd-bar"><span class="soft">' + esc(T('doc_month')) + ' ' + esc(monName()) + '</span><span class="cd-sp"></span><button type="button" class="btn primary sm" data-act="remind-all">' + esc(T('remind_all')) + '</button></div>' +
      '<div class="cd-docs">' + list.map(function (c) {
        var d = K.docsOf(D, c, m);
        return '<div class="cd-doc"><div class="cd-doc-h"><b>' + esc(c.name) + '</b><span class="cd-chip ' + (d.missing.length ? 'wait' : 'ok') + '">' + esc(d.missing.length ? T('missing', { n: d.missing.length }) : T('allgot')) + '</span>' +
          (d.missing.length ? '<button type="button" class="btn sm" data-remind="' + c.id + '">' + esc(T('remind')) + '</button>' : '') + '</div>' +
          '<div class="cd-ticks">' + d.want.map(function (x) { return '<label><input type="checkbox" data-got="' + c.id + '" value="' + esc(x) + '"' + (d.got[x] ? ' checked' : '') + '> ' + esc(x) + (d.got[x] ? ' <small>' + esc(NS.fmtDate(d.got[x])) + '</small>' : '') + '</label>'; }).join('') + '</div></div>';
      }).join('') + '</div>';
  }
  function remindText(c) { var d = K.docsOf(D, c, mk()); return d.missing.length ? K.TEXT.docs(c, monName(), d.missing, me) : ''; }

  /* one reminder after another: each opens in WhatsApp; the person sends it there and comes back for the next */
  function sequence(list) {
    var i = 0, dlg = NS.el('dialog', { class: 'cd-seq' }), nomob = list.filter(function (x) { return !K.waNo(x.c.mobile); }).map(function (x) { return x.c.name; });
    document.body.appendChild(dlg);
    function show() {
      while (i < list.length && !K.waNo(list[i].c.mobile)) i++;
      if (i >= list.length) { if (dlg.open) dlg.close(); dlg.remove(); NS.toast(T('done_all') + (nomob.length ? ' ' + T('nomob_n', { n: nomob.length, w: nomob.join(', ') }) : '')); return; }
      var x = list[i];
      dlg.innerHTML = '<p class="soft">' + esc(T('of', { i: i + 1, n: list.length })) + '</p><h3>' + esc(x.c.name) + '</h3><pre class="cd-pre">' + esc(x.text) + '</pre>' +
        '<div class="btns"><button type="button" class="btn primary" data-s="go">' + esc(T('open_wa')) + '</button><button type="button" class="btn" data-s="skip">' + esc(T('skip')) + '</button><button type="button" class="btn" data-s="stop">' + esc(T('stop')) + '</button></div>';
      if (!dlg.open) dlg.showModal();
    }
    dlg.addEventListener('click', function (e) {
      var b = e.target.closest('[data-s]'); if (!b) return;
      var a = b.getAttribute('data-s');
      if (a === 'stop') { dlg.close(); dlg.remove(); return; }
      if (a === 'go') openWa(K.waUrl(list[i].c.mobile, list[i].text), list[i].c);
      i++; show();
    });
    show();
  }

  /* ---------- Fees ---------- */
  function fees(body) {
    if (!D.clients.length) { body.innerHTML = '<div class="cd-empty"><p>' + esc(T('noclients')) + '</p></div>'; return; }
    var list = visible(), tb = 0, tp = 0;
    var rows = list.map(function (c) {
      var f = K.feeOf(D, c.id); tb += f.billed; tp += f.paid;
      return '<tr><th scope="row">' + esc(c.name) + (c.fee && +c.fee.amt ? '<small>' + esc(NS.money(c.fee.amt)) + ' · ' + esc(T('e_' + (c.fee.every || 'month'))) + '</small>' : '') + '</th>' +
        '<td class="n">' + esc(NS.money(f.billed)) + '</td><td class="n">' + esc(NS.money(f.paid)) + '</td><td class="n"><b>' + (f.due < 0 ? esc(T('f_adv', { a: NS.money(-f.due) })) : esc(NS.money(f.due))) + '</b></td>' +
        '<td class="cd-acts"><button type="button" class="btn sm" data-fadd="' + c.id + '">' + esc(T('f_add')) + '</button>' + (f.due > 0 ? '<button type="button" class="btn sm" data-fremind="' + c.id + '">' + esc(T('f_remind')) + '</button>' : '') + '</td></tr>';
    }).join('');
    body.innerHTML = '<div class="cd-bar"><button type="button" class="btn primary sm" data-act="bill-all">' + esc(T('f_bill_all')) + '</button><span class="cd-sp"></span><button type="button" class="btn sm" data-act="xl-fees">' + esc(T('excel')) + '</button></div>' +
      '<div class="tbl-wrap"><table class="cd-t cd-fees"><thead><tr><th>' + esc(T('t_clients')) + '</th><th class="n">' + esc(T('f_billed')) + '</th><th class="n">' + esc(T('f_paid')) + '</th><th class="n">' + esc(T('f_due')) + '</th><th></th></tr></thead><tbody>' + rows +
      '</tbody><tfoot><tr><th>' + esc(T('all')) + '</th><td class="n">' + esc(NS.money(tb)) + '</td><td class="n">' + esc(NS.money(tp)) + '</td><td class="n"><b>' + esc(NS.money(tb - tp)) + '</b></td><td></td></tr></tfoot></table></div>';
  }
  function feeForm(c) {
    var dlg = NS.el('dialog', { class: 'cd-dlg' });
    dlg.innerHTML = '<form method="dialog"><h3>' + esc(c.name) + '</h3>' +
      '<label>' + esc(T('f_kind')) + ' <select name="kind"><option value="paid">' + esc(T('k_paid')) + '</option><option value="bill">' + esc(T('k_bill')) + '</option></select></label>' +
      '<label>' + esc(T('fee_amt')) + ' <input name="amt" type="number" min="0" step="0.01" required></label>' +
      '<label>' + esc(T('date')) + ' <input name="date" type="date" value="' + NS.today() + '" required></label>' +
      '<label>' + esc(T('note')) + ' <input name="note" type="text"></label>' +
      '<div class="btns"><button class="btn primary" value="ok">' + esc(T('save')) + '</button><button class="btn" value="no" formnovalidate>' + esc(T('cancel')) + '</button></div></form>';
    var hist = D.fees.filter(function (f) { return f.cid === c.id; }).sort(function (a, b) { return b.date.localeCompare(a.date); }).slice(0, 12);
    if (hist.length) dlg.querySelector('form').insertAdjacentHTML('beforeend', '<h4>' + esc(T('f_entries')) + '</h4><ul class="cd-hist">' + hist.map(function (f) { return '<li>' + esc(NS.fmtDate(f.date)) + ' · ' + esc(T(f.kind === 'bill' ? 'k_bill' : 'k_paid')) + ' · ' + esc(NS.money(f.amt)) + (f.note ? ' · ' + esc(f.note) : '') + '</li>'; }).join('') + '</ul>');
    document.body.appendChild(dlg);
    dlg.addEventListener('close', function () {
      if (dlg.returnValue === 'ok') { var fd = new FormData(dlg.querySelector('form')); D.fees.push({ id: K.uid('f'), cid: c.id, kind: fd.get('kind'), amt: Math.round(+fd.get('amt') * 100) / 100, date: fd.get('date'), note: String(fd.get('note') || '') }); save(T('saved')); render(); }
      dlg.remove();
    });
    dlg.showModal();
  }

  /* ---------- From the portals: readings of the NSBiz Helper add-on (Phase 3 portal reader) ---------- */
  var PR = { list: null, pick: {}, err: '' };
  function addonOn() { return !!(NS.addonAny && NS.addonAny()); }
  function AO() { return NS.addonAny(); }
  function loadReads() {
    if (!addonOn()) { PR.list = []; return Promise.resolve(); }
    return AO().call('portalReads').then(function (l) { PR.list = (l || []).slice().reverse(); }, function (e) { PR.list = []; PR.err = String(e && e.message || e); });
  }
  function money(v) { return Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function readCard(r) {
    var c = PR.pick[r.id] ? clientById(PR.pick[r.id]) : K.matchClient(D, r.ids), who = [].concat(r.ids.gstin || [], r.ids.pan || [], r.ids.tan || []).slice(0, 4);
    var h = '<div class="cd-doc cd-read" data-read="' + esc(r.id) + '"><div class="cd-doc-h"><b>' + esc(r.portal || '') + '</b><span class="soft">' + esc(T('p_read', { d: new Date(r.at).toLocaleString('en-IN') })) + '</span>' +
      (r.proof ? '<span class="cd-chip ok">' + esc(T('p_proof')) + '</span>' : '') + '</div>' +
      '<p class="soft cd-rt">' + esc(r.title || r.url || '') + '</p>' + (who.length ? '<p class="soft">' + esc(T('p_found', { w: who.join(', ') })) + '</p>' : '') +
      '<label class="cd-f">' + esc(T('p_for')) + ' <select data-rpick="' + esc(r.id) + '"><option value="">' + esc(T('p_pick')) + '</option>' +
      D.clients.filter(function (x) { return !x.off; }).sort(function (a, b) { return a.name.localeCompare(b.name); }).map(function (x) { return '<option value="' + x.id + '"' + (c && c.id === x.id ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select></label>';
    if (c) {
      var pl = K.portalPlan(D, c, r, dueIn), li = function (t, list) { return list.length ? '<h4>' + esc(t) + '</h4><ul class="cd-hist">' + list.join('') + '</ul>' : ''; };
      var nm = function (f) { return (f.form || T('p_noname')) + ' ' + (f.per || '') + (f.fy ? ' ' + f.fy : ''); };
      var fl = function (x) { var f = x.f || x; return '<li>' + esc(nm(f)) + (f.date ? ' · ' + esc(NS.fmtDate(f.date)) : '') + (f.arn ? ' · ARN <span class="mono">' + esc(f.arn) + '</span>' : '') + (f.invalid ? ' · <b class="cd-err">' + esc(f.status || T('p_invalid')) + '</b>' : '') + '</li>'; };
      h += li(T('p_filed'), pl.filed.map(fl)) + li(T('p_already'), pl.already.map(fl)) +
        li(T('p_notices'), pl.notices.map(function (n) { return '<li><span class="mono">' + esc(n.ref) + '</span>' + (n.about ? ' · ' + esc(n.about) : '') + (n.due ? ' · ' + esc(T('n_due')) + ' ' + esc(NS.fmtDate(n.due)) : '') + '</li>'; })) +
        li(T('p_known'), pl.known.map(function (n) { return '<li><span class="mono">' + esc(n.ref) + '</span></li>'; })) +
        li(T('p_ledgers'), pl.ledgers.map(function (l) { return '<li>' + esc(T('l_' + l.kind)) + ': IGST ' + money(l.bal.igst) + ' · CGST ' + money(l.bal.cgst) + ' · SGST ' + money(l.bal.sgst) + ' · Cess ' + money(l.bal.cess) + ' · <b>' + money(l.bal.total) + '</b></li>'; })) +
        li(T('p_other'), pl.other.map(function (x) { return '<li>' + esc(nm(x.f)) + (x.f.arn ? ' · ARN <span class="mono">' + esc(x.f.arn) + '</span>' : '') + ' · ' + esc(x.why === 'notfiled' ? (x.f.status || T('p_notfiled')) : T('p_other')) + '</li>'; }));
      var any = pl.filed.length + pl.notices.length + pl.ledgers.length;
      if (!any) h += '<p class="soft">' + esc(T('p_nothing')) + '</p>';
    }
    if ((r.tables || []).length) h += '<p class="soft">' + esc(T('p_tables')) + ': ' + r.tables.length + '</p>';
    h += '<div class="btns">' + (c ? '<button type="button" class="btn primary sm" data-radd="' + esc(r.id) + '">' + esc(T('p_add', { n: c.name })) + '</button>' : '') +
      '<button type="button" class="btn sm" data-rxl="' + esc(r.id) + '">' + esc(T('p_excel')) + '</button><button type="button" class="btn sm" data-raside="' + esc(r.id) + '">' + esc(T('p_aside')) + '</button></div></div>';
    return h;
  }
  function portal(body) {
    if (!addonOn()) { body.innerHTML = '<div class="cd-empty"><p>' + esc(T('p_noaddon')) + '</p></div>'; return; }
    if (PR.list === null) { body.innerHTML = '<p class="soft">…</p>'; loadReads().then(render); return; }
    body.innerHTML = '<p class="soft">' + esc(T('p_intro')) + '</p>' + (PR.err ? '<p class="cd-err">' + esc(PR.err) + '</p>' : '') +
      (PR.list.length ? '<div class="cd-docs">' + PR.list.map(readCard).join('') + '</div>' : '<div class="cd-empty"><p>' + esc(T('p_none')) + '</p></div>');
  }
  function readOf(id) { return (PR.list || []).filter(function (x) { return x.id === id; })[0]; }
  function readDone(id) { return AO().call('portalReadDone', { id: id }).then(function () { PR.list = PR.list.filter(function (x) { return x.id !== id; }); render(); }); }
  function readAdd(id) {
    var r = readOf(id); if (!r) return;
    var c = PR.pick[id] ? clientById(PR.pick[id]) : K.matchClient(D, r.ids); if (!c) return;
    var res = K.portalApply(D, c, r, K.portalPlan(D, c, r, dueIn), NS.today());
    save(T('p_done', { f: res.filed, n: res.notices, l: res.ledgers }));
    readDone(id);
  }
  function readExcel(id) {
    var r = readOf(id); if (!r) return;
    var sh = [];
    if (r.filings.length) sh.push(['Returns', [['Return', 'Period', 'Financial year', 'Date of filing', 'Status', 'ARN']].concat(r.filings.map(function (f) { return [f.form, f.per, f.fy, f.date, f.status, f.arn]; }))]);
    if (r.notices.length) sh.push(['Notices', [['Reference', 'About', 'Issued on', 'Reply by']].concat(r.notices.map(function (n) { return [n.ref, n.about, n.issued, n.due]; }))]);
    if (r.ledgers.length) sh.push(['Ledgers', [['Ledger', 'IGST', 'CGST', 'SGST', 'Cess', 'Total']].concat(r.ledgers.map(function (l) { return [T('l_' + l.kind), l.bal.igst || 0, l.bal.cgst || 0, l.bal.sgst || 0, l.bal.cess || 0, l.bal.total || 0]; }))]);
    (r.tables || []).forEach(function (t, i) { sh.push([('Table ' + (i + 1) + ' ' + (t.caption || '')).slice(0, 31), [t.heads].concat(t.rows)]); });
    if (!sh.length) sh.push(['Reading', [['Page', r.title || ''], ['Address', r.url || '']]]);
    NS.loadLazy(['xlsx.js']).then(function () { NS.saveFile(NS.xlsx.write(sh), 'portal-reading-' + new Date(r.at).toISOString().slice(0, 10) + '.xlsx'); });
  }

  /* ---------- notices and DSC (Phase 3: kept here by hand now; the NSBiz Helper can fill them from the portals later) ---------- */
  function alertLine() {
    var a = K.alerts(D, NS.today()), parts = [];
    if (a.nLate) parts.push('<a href="#" data-goto="notices">' + esc(T('a_nlate' + (a.nLate === 1 ? '1' : ''), { n: a.nLate })) + '</a>');
    if (a.nSoon) parts.push('<a href="#" data-goto="notices">' + esc(T('a_nsoon' + (a.nSoon === 1 ? '1' : ''), { n: a.nSoon })) + '</a>');
    if (a.dGone) parts.push('<a href="#" data-goto="dsc">' + esc(T('a_dgone' + (a.dGone === 1 ? '1' : ''), { n: a.dGone })) + '</a>');
    if (a.dSoon) parts.push('<a href="#" data-goto="dsc">' + esc(T('a_dsoon' + (a.dSoon === 1 ? '1' : ''), { n: a.dSoon })) + '</a>');
    return parts.length ? '<p class="cd-alert">' + T('a_line', { a: parts.join(' · ') }) + '</p>' : '';
  }
  function cname(id) { var c = clientById(id); return c ? c.name : '–'; }
  var NF = { all: false };
  function notices(body) {
    var today = NS.today(), q = '', list = (D.notices || []).filter(function (n) { return (NF.all || K.noticeState(n, today) !== 'done') && (!q || (cname(n.cid) + ' ' + n.ref + ' ' + n.about).toLowerCase().indexOf(q) >= 0); })
      .sort(function (a, b) { return String(a.due || '9999').localeCompare(String(b.due || '9999')); });
    body.innerHTML = '<div class="cd-bar"><button type="button" class="btn primary sm" data-act="n-add"' + (D.clients.length ? '' : ' disabled') + '>' + esc(T('n_add')) + '</button>' +
      '<label class="cd-f"><input type="checkbox" data-nall' + (NF.all ? ' checked' : '') + '> ' + esc(T('n_all')) + '</label><span class="cd-sp"></span><button type="button" class="btn sm" data-act="xl-notices">' + esc(T('excel')) + '</button></div>' +
      (!D.clients.length ? '<div class="cd-empty"><p>' + esc(T('noclients')) + '</p></div>' : !list.length ? '<div class="cd-empty"><p>' + esc(T('n_none')) + '</p></div>' :
      '<div class="tbl-wrap"><table class="cd-t cd-list"><thead><tr><th>' + esc(T('client')) + '</th><th>' + esc(T('n_portal')) + '</th><th>' + esc(T('n_ref')) + '</th><th>' + esc(T('n_issued')) + '</th><th>' + esc(T('n_due')) + '</th><th>' + esc(T('n_status')) + '</th><th></th></tr></thead><tbody>' +
      list.map(function (n) { var st = K.noticeState(n, today);
        return '<tr><th scope="row">' + esc(cname(n.cid)) + '</th><td>' + esc(n.portal) + '</td><td>' + esc(n.ref) + (n.about ? '<small>' + esc(n.about) + '</small>' : '') + '</td><td>' + esc(n.issued ? NS.fmtDate(n.issued) : '') + '</td><td>' + esc(n.due ? NS.fmtDate(n.due) : '') + '</td>' +
          '<td><span class="cd-badge b-' + st + '">' + esc(st === 'done' ? T('n_' + (n.status || 'replied')) + (n.replied ? ' ' + NS.fmtDate(n.replied) : '') : T('n_' + st)) + '</span></td>' +
          '<td class="cd-acts">' + (st !== 'done' ? '<button type="button" class="btn sm" data-nmark="' + n.id + '">' + esc(T('n_mark')) + '</button>' : '') + '<button type="button" class="btn sm" data-nedit="' + n.id + '">' + esc(T('edit')) + '</button></td></tr>'; }).join('') + '</tbody></table></div>');
  }
  function noticeForm(n) {
    var isNew = !n; n = n || { id: K.uid('n'), cid: (visible()[0] || {}).id, portal: 'GST', ref: '', about: '', issued: NS.today(), due: '', status: 'open', replied: '', note: '' };
    var dlg = NS.el('dialog', { class: 'cd-dlg' });
    dlg.innerHTML = '<form method="dialog"><h3>' + esc(T(isNew ? 'n_add' : 'edit')) + '</h3>' +
      '<label>' + esc(T('client')) + ' <select name="cid">' + D.clients.slice().sort(function (a, b) { return a.name.localeCompare(b.name); }).map(function (c) { return '<option value="' + c.id + '"' + (c.id === n.cid ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '</select></label>' +
      '<label>' + esc(T('n_portal')) + ' <select name="portal">' + K.PORTALS.map(function (p) { return '<option' + (p === n.portal ? ' selected' : '') + '>' + esc(p) + '</option>'; }).join('') + '</select></label>' +
      '<label>' + esc(T('n_ref')) + ' <input name="ref" value="' + esc(n.ref) + '" required></label>' +
      '<label>' + esc(T('n_about')) + ' <input name="about" value="' + esc(n.about) + '"></label>' +
      '<label>' + esc(T('n_issued')) + ' <input name="issued" type="date" value="' + esc(n.issued) + '"></label>' +
      '<label>' + esc(T('n_due')) + ' <input name="due" type="date" value="' + esc(n.due) + '"></label>' +
      '<label>' + esc(T('n_status')) + ' <select name="status">' + ['open', 'replied', 'closed'].map(function (k) { return '<option value="' + k + '"' + (k === n.status ? ' selected' : '') + '>' + esc(T('n_' + k)) + '</option>'; }).join('') + '</select></label>' +
      '<label>' + esc(T('n_repdate')) + ' <input name="replied" type="date" value="' + esc(n.replied) + '"></label>' +
      '<label>' + esc(T('note')) + ' <input name="note" value="' + esc(n.note) + '"></label>' +
      '<div class="btns"><button class="btn primary" value="ok">' + esc(T('save')) + '</button>' + (isNew ? '' : '<button class="btn" value="del" formnovalidate>' + esc(T('del')) + '</button>') + '<button class="btn" value="no" formnovalidate>' + esc(T('cancel')) + '</button></div></form>';
    document.body.appendChild(dlg);
    dlg.addEventListener('close', function () {
      if (dlg.returnValue === 'ok') { var fd = new FormData(dlg.querySelector('form')); ['cid', 'portal', 'ref', 'about', 'issued', 'due', 'status', 'replied', 'note'].forEach(function (k) { n[k] = String(fd.get(k) || '').trim(); });
        if (n.status !== 'open' && !n.replied) n.replied = NS.today(); if (isNew) D.notices.push(n); save(); render(); }
      else if (dlg.returnValue === 'del' && confirm(T('del_q'))) { D.notices = D.notices.filter(function (x) { return x.id !== n.id; }); save(); render(); }
      dlg.remove();
    });
    dlg.showModal();
  }
  function dscs(body) {
    var today = NS.today(), q = '', list = (D.dsc || []).filter(function (x) { return !q || (cname(x.cid) + ' ' + x.holder).toLowerCase().indexOf(q) >= 0; })
      .sort(function (a, b) { return String(a.till || '9999').localeCompare(String(b.till || '9999')); });
    body.innerHTML = '<div class="cd-bar"><button type="button" class="btn primary sm" data-act="d-add"' + (D.clients.length ? '' : ' disabled') + '>' + esc(T('d_add')) + '</button><span class="cd-sp"></span><button type="button" class="btn sm" data-act="xl-dsc">' + esc(T('excel')) + '</button></div>' +
      (!D.clients.length ? '<div class="cd-empty"><p>' + esc(T('noclients')) + '</p></div>' : !list.length ? '<div class="cd-empty"><p>' + esc(T('d_none')) + '</p></div>' :
      '<div class="tbl-wrap"><table class="cd-t cd-list"><thead><tr><th>' + esc(T('client')) + '</th><th>' + esc(T('d_holder')) + '</th><th>' + esc(T('d_kind')) + '</th><th>' + esc(T('d_till')) + '</th><th>' + esc(T('d_kept')) + '</th><th>' + esc(T('n_status')) + '</th><th></th></tr></thead><tbody>' +
      list.map(function (x) { var st = K.dscState(x, today);
        return '<tr><th scope="row">' + esc(cname(x.cid)) + '</th><td>' + esc(x.holder) + '</td><td>' + esc(T(x.kind === 'enc' ? 'd_enc' : 'd_sign')) + '</td><td>' + esc(x.till ? NS.fmtDate(x.till) : '') + '</td><td>' + esc(T(x.kept === 'client' ? 'd_client' : 'd_office')) + '</td>' +
          '<td><span class="cd-badge b-' + st + '">' + esc(T('d_' + st)) + '</span></td><td class="cd-acts"><button type="button" class="btn sm" data-dedit="' + x.id + '">' + esc(T('edit')) + '</button></td></tr>'; }).join('') + '</tbody></table></div>');
  }
  function dscForm(x) {
    var isNew = !x; x = x || { id: K.uid('d'), cid: (visible()[0] || {}).id, holder: '', kind: 'sign', till: '', kept: 'office' };
    var dlg = NS.el('dialog', { class: 'cd-dlg' });
    dlg.innerHTML = '<form method="dialog"><h3>' + esc(T(isNew ? 'd_add' : 'edit')) + '</h3>' +
      '<label>' + esc(T('client')) + ' <select name="cid">' + D.clients.slice().sort(function (a, b) { return a.name.localeCompare(b.name); }).map(function (c) { return '<option value="' + c.id + '"' + (c.id === x.cid ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '</select></label>' +
      '<label>' + esc(T('d_holder')) + ' <input name="holder" value="' + esc(x.holder) + '" required></label>' +
      '<label>' + esc(T('d_kind')) + ' <select name="kind"><option value="sign"' + (x.kind !== 'enc' ? ' selected' : '') + '>' + esc(T('d_sign')) + '</option><option value="enc"' + (x.kind === 'enc' ? ' selected' : '') + '>' + esc(T('d_enc')) + '</option></select></label>' +
      '<label>' + esc(T('d_till')) + ' <input name="till" type="date" value="' + esc(x.till) + '" required></label>' +
      '<label>' + esc(T('d_kept')) + ' <select name="kept"><option value="office"' + (x.kept !== 'client' ? ' selected' : '') + '>' + esc(T('d_office')) + '</option><option value="client"' + (x.kept === 'client' ? ' selected' : '') + '>' + esc(T('d_client')) + '</option></select></label>' +
      '<div class="btns"><button class="btn primary" value="ok">' + esc(T('save')) + '</button>' + (isNew ? '' : '<button class="btn" value="del" formnovalidate>' + esc(T('del')) + '</button>') + '<button class="btn" value="no" formnovalidate>' + esc(T('cancel')) + '</button></div></form>';
    document.body.appendChild(dlg);
    dlg.addEventListener('close', function () {
      if (dlg.returnValue === 'ok') { var fd = new FormData(dlg.querySelector('form')); ['cid', 'holder', 'kind', 'till', 'kept'].forEach(function (k) { x[k] = String(fd.get(k) || '').trim(); }); if (isNew) D.dsc.push(x); save(); render(); }
      else if (dlg.returnValue === 'del' && confirm(T('del_q'))) { D.dsc = D.dsc.filter(function (y) { return y.id !== x.id; }); save(); render(); }
      dlg.remove();
    });
    dlg.showModal();
  }

  /* ---------- Clients ---------- */
  function clients(body) {
    var list = visible();
    body.innerHTML = '<div class="cd-bar"><button type="button" class="btn primary sm" data-act="add">' + esc(T('add')) + '</button>' +
      '<label class="btn sm cd-file">' + esc(T('import')) + '<input type="file" accept=".xlsx,.csv" data-act="import" hidden></label>' +
      '<label class="cd-f cd-q"><span class="sr">' + esc(T('search')) + '</span><input type="search" data-f="q" placeholder="' + esc(T('search')) + '" value="' + esc(F.q) + '"></label></div>' +
      '<div class="cd-set"><label>' + esc(T('me')) + ' <input type="text" data-me value="' + esc(me) + '"></label><label>' + esc(T('staff_h')) + ' <input type="text" data-staff value="' + esc(D.staff.join(', ')) + '"></label></div>' +
      (list.length ? '<div class="tbl-wrap"><table class="cd-t"><thead><tr><th>' + esc(T('name')) + '</th><th>' + esc(T('gstin')) + '</th><th>' + esc(T('gst')) + '</th><th>' + esc(T('mobile')) + '</th><th>' + esc(T('owner')) + '</th><th></th></tr></thead><tbody>' +
        list.map(function (c) {
          return '<tr><th scope="row">' + esc(c.name) + '</th><td class="mono">' + esc(c.gstin || c.pan || '') + '</td><td>' + esc(T('g_' + (c.gst || 'none'))) + '</td><td>' + esc(c.mobile || '') + '</td><td>' + esc(c.owner || '') + '</td>' +
            '<td class="cd-acts"><button type="button" class="btn sm" data-edit="' + c.id + '">' + esc(T('edit')) + '</button><button type="button" class="btn sm" data-del="' + c.id + '">' + esc(T('del')) + '</button></td></tr>';
        }).join('') + '</tbody></table></div>' : '<div class="cd-empty"><p>' + esc(T('noclients')) + '</p></div>');
  }
  function clientForm(c) {
    var isNew = !c; c = c || { id: K.uid(), name: '', gst: 'monthly', annual: true, custom: [], docs: [], fee: { amt: 0, every: 'month' } };
    var dlg = NS.el('dialog', { class: 'cd-dlg cd-wide' });
    var opt = function (v, cur, k) { return '<option value="' + v + '"' + (v === cur ? ' selected' : '') + '>' + esc(T(k)) + '</option>'; };
    var work = function (t) { return '<div class="cd-work"><input name="wn" placeholder="' + esc(T('c_name')) + '" value="' + esc(t.name || '') + '"><select name="we">' + opt('month', t.every, 'e_month') + opt('quarter', t.every, 'e_quarter') + opt('year', t.every || 'year', 'e_year') + '</select>' +
      '<label>' + esc(T('day')) + ' <input name="wd" type="number" min="1" max="31" value="' + esc(t.day || 30) + '"></label><label>' + esc(T('month')) + ' <input name="wm" type="number" min="1" max="12" value="' + esc(t.month || 7) + '"></label><input type="hidden" name="wi" value="' + esc(t.id || K.uid('w')) + '"></div>'; };
    dlg.innerHTML = '<form method="dialog"><h3>' + esc(isNew ? T('add') : c.name) + '</h3><div class="cd-grid">' +
      '<label>' + esc(T('name')) + ' <input name="name" required value="' + esc(c.name) + '"></label>' +
      '<label>' + esc(T('gstin')) + ' <input name="gstin" class="mono" maxlength="15" value="' + esc(c.gstin || '') + '"></label>' +
      '<label>' + esc(T('pan')) + ' <input name="pan" class="mono" maxlength="10" value="' + esc(c.pan || '') + '"></label>' +
      '<label>' + esc(T('tan')) + ' <input name="tan" class="mono" maxlength="10" value="' + esc(c.tan || '') + '"></label>' +
      '<label>' + esc(T('mobile')) + ' <input name="mobile" type="tel" value="' + esc(c.mobile || '') + '"></label>' +
      '<label>' + esc(T('email')) + ' <input name="email" type="email" value="' + esc(c.email || '') + '"></label>' +
      '<label>' + esc(T('owner')) + ' <select name="owner"><option value="">-</option>' + D.staff.map(function (s) { return '<option' + (c.owner === s ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select></label>' +
      '<label>' + esc(T('gst')) + ' <select name="gst">' + opt('monthly', c.gst, 'g_monthly') + opt('qrmp', c.gst, 'g_qrmp') + opt('comp', c.gst, 'g_comp') + opt('none', c.gst, 'g_none') + '</select></label>' +
      '<label>' + esc(T('fee')) + ' <span class="cd-two"><input name="fee" type="number" min="0" step="0.01" value="' + esc(c.fee && c.fee.amt || '') + '"><select name="fevery">' + opt('month', c.fee && c.fee.every, 'e_month') + opt('quarter', c.fee && c.fee.every, 'e_quarter') + opt('year', c.fee && c.fee.every, 'e_year') + '</select></span></label>' +
      '</div><div class="cd-checks">' + ['tds', 'adv', 'annual', 'g7'].map(function (k) { return '<label><input type="checkbox" name="' + k + '"' + (c[k] || (k === 'annual' && c.annual !== false) ? ' checked' : '') + '> ' + esc(T(k)) + '</label>'; }).join('') + '</div>' +
      '<h4>' + esc(T('custom')) + '</h4><p class="soft">' + esc(T('custom_h')) + '</p><div class="cd-works">' + (c.custom || []).map(work).join('') + '</div><button type="button" class="btn sm" data-addwork>' + esc(T('addwork')) + '</button>' +
      '<label class="cd-blk">' + esc(T('docs')) + ' <textarea name="docs" rows="3" placeholder="' + esc(K.DOCS.join('\n')) + '">' + esc((c.docs || []).join('\n')) + '</textarea><small class="soft">' + esc(T('docs_h')) + '</small></label>' +
      '<label class="cd-blk">' + esc(T('notes')) + ' <textarea name="notes" rows="2">' + esc(c.notes || '') + '</textarea></label>' +
      '<p class="cd-err" role="alert"></p><div class="btns"><button class="btn primary" value="ok">' + esc(T('save')) + '</button><button class="btn" value="no" formnovalidate>' + esc(T('cancel')) + '</button></div></form>';
    document.body.appendChild(dlg);
    var form = dlg.querySelector('form');
    dlg.querySelector('[data-addwork]').addEventListener('click', function () { $('.cd-works', dlg).insertAdjacentHTML('beforeend', work({ every: 'year' })); });
    form.addEventListener('submit', function (e) {
      if (e.submitter && e.submitter.value === 'no') return;
      var fd = new FormData(form), g = String(fd.get('gstin') || '').toUpperCase().replace(/\s/g, ''), chk = NS.gstinCheck(g), err = $('.cd-err', dlg);
      if (!String(fd.get('name') || '').trim()) { e.preventDefault(); err.textContent = T('need_name'); return; }
      if (g && !chk.ok) { e.preventDefault(); err.textContent = T('bad_gstin', { m: chk.msg }); return; }
      var wn = fd.getAll('wn'), we = fd.getAll('we'), wd = fd.getAll('wd'), wm = fd.getAll('wm'), wi = fd.getAll('wi');
      Object.assign(c, { name: String(fd.get('name')).trim(), gstin: g, state: g ? g.slice(0, 2) : (c.state || ''), pan: String(fd.get('pan') || '').toUpperCase().trim() || (g ? g.slice(2, 12) : ''), tan: String(fd.get('tan') || '').toUpperCase().trim(),
        mobile: String(fd.get('mobile') || '').trim(), email: String(fd.get('email') || '').trim(), owner: String(fd.get('owner') || ''), gst: fd.get('gst'),
        tds: !!fd.get('tds'), adv: !!fd.get('adv'), annual: !!fd.get('annual'), g7: !!fd.get('g7'),
        fee: { amt: Math.round((+fd.get('fee') || 0) * 100) / 100, every: fd.get('fevery') },
        custom: wn.map(function (n, i) { return { id: wi[i], name: String(n).trim(), every: we[i], day: +wd[i] || 1, month: +wm[i] || 1 }; }).filter(function (t) { return t.name; }),
        docs: String(fd.get('docs') || '').split('\n').map(function (s) { return s.trim(); }).filter(Boolean), notes: String(fd.get('notes') || '') });
      if (isNew) D.clients.push(c);
      save(T('saved'));
    });
    dlg.addEventListener('close', function () { dlg.remove(); render(); });
    dlg.showModal();
  }
  /* after a return is marked Filed: the filing date and the ARN, both optional (Skip keeps it filed) */
  function arnAsk(key) {
    var st = D.st[key] || {}, dlg = NS.el('dialog', { class: 'cd-dlg' });
    dlg.innerHTML = '<form method="dialog"><h3>' + esc(T('s_filed')) + '</h3>' +
      '<label>' + esc(T('filedate')) + ' <input name="on" type="date" value="' + NS.today() + '"></label>' +
      '<label>' + esc(T('arn')) + ' <input name="arn" class="mono" value="' + esc(st.arn || '') + '"></label>' +
      '<div class="btns"><button class="btn primary" value="ok">' + esc(T('save')) + '</button><button class="btn" value="no">' + esc(T('skip')) + '</button></div></form>';
    document.body.appendChild(dlg);
    dlg.addEventListener('close', function () {
      if (dlg.returnValue === 'ok' && D.st[key]) { var fd = new FormData(dlg.querySelector('form')); D.st[key].arn = String(fd.get('arn') || '').trim(); D.st[key].on = String(fd.get('on') || ''); save(T('saved')); render(); }
      dlg.remove();
    });
    dlg.showModal();
    var f = dlg.querySelector('[name=arn]'); if (f) f.focus();
  }
  function otpAsk(c) {
    var dlg = NS.el('dialog', { class: 'cd-dlg' });
    dlg.innerHTML = '<form method="dialog"><h3>' + esc(T('otp')) + ': ' + esc(c.name) + '</h3><p>' + esc(T('otp_what')) + '</p><div class="btns">' +
      ['gst', 'it', 'traces', 'epfo', 'mca'].map(function (k) { return '<button class="btn" value="' + k + '">' + esc(T('otp_' + k)) + '</button>'; }).join('') +
      '</div><div class="btns"><button class="btn" value="">' + esc(T('cancel')) + '</button></div></form>';
    document.body.appendChild(dlg);
    dlg.addEventListener('close', function () { var v = dlg.returnValue; dlg.remove(); if (v) openWa(K.waUrl(c.mobile, K.TEXT.otp(c, T('otp_' + v), me)), c); });
    dlg.showModal();
  }
  function excel(kind) {
    var rows, name;
    if (kind === 'board') {
      rows = [['Client', 'Handled by', 'Work', 'Period', 'Due on', 'Status', 'ARN']];
      visible().forEach(function (c) { K.dueFor(c, view.y, view.m, dueIn).forEach(function (e) { var s = D.st[e.key] || {}; rows.push([c.name, c.owner || '', e.title, e.per, e.date, T('s_' + (s.s || 'todo')), s.arn || '']); }); });
      name = 'client-board-' + mk() + '.xlsx';
    } else if (kind === 'notices') {
      rows = [['Client', 'Portal', 'Notice or reference', 'About', 'Issued on', 'Reply by', 'Status', 'Replied on', 'Note']];
      (D.notices || []).forEach(function (n) { rows.push([cname(n.cid), n.portal, n.ref, n.about, n.issued, n.due, T('n_' + (n.status || 'open')), n.replied, n.note]); });
      name = 'client-notices-' + NS.today() + '.xlsx';
    } else if (kind === 'dsc') {
      rows = [['Client', 'Holder', 'Type', 'Valid till', 'Kept with', 'Status']];
      (D.dsc || []).forEach(function (x) { rows.push([cname(x.cid), x.holder, T(x.kind === 'enc' ? 'd_enc' : 'd_sign'), x.till, T(x.kept === 'client' ? 'd_client' : 'd_office'), T('d_' + K.dscState(x, NS.today()))]); });
      name = 'client-dsc-' + NS.today() + '.xlsx';
    } else {
      rows = [['Client', 'Billed', 'Received', 'Due']];
      visible().forEach(function (c) { var f = K.feeOf(D, c.id); rows.push([c.name, f.billed, f.paid, f.due]); });
      name = 'client-fees-' + NS.today() + '.xlsx';
    }
    NS.saveFile(NS.xlsx.write([[kind === 'board' ? 'Board' : 'Fees', rows]]), name);
  }

  /* ---------- events ---------- */
  function wire() {
    box.addEventListener('click', function (e) {
      var g = e.target.closest('[data-goto]'); if (g) { e.preventDefault(); tab = g.getAttribute('data-goto'); render(); return; }
      var b = e.target.closest('button,[data-tab]'); if (!b) return;
      var a;
      if ((a = b.getAttribute('data-tab'))) { tab = a; render(); return; }
      if ((a = b.getAttribute('data-radd'))) { readAdd(a); return; }
      if ((a = b.getAttribute('data-raside'))) { readDone(a); return; }
      if ((a = b.getAttribute('data-rxl'))) { readExcel(a); return; }
      if ((a = b.getAttribute('data-nmark'))) { var nn = D.notices.filter(function (x) { return x.id === a; })[0]; if (nn) { nn.status = 'replied'; nn.replied = NS.today(); save(); render(); } return; }
      if ((a = b.getAttribute('data-nedit'))) { noticeForm(D.notices.filter(function (x) { return x.id === a; })[0]); return; }
      if ((a = b.getAttribute('data-dedit'))) { dscForm(D.dsc.filter(function (x) { return x.id === a; })[0]); return; }
      if ((a = b.getAttribute('data-mon'))) { var d = new Date(view.y, view.m + +a, 1); view = { y: d.getFullYear(), m: d.getMonth() }; render(); return; }
      if ((a = b.getAttribute('data-step'))) {
        var s = K.step(D, a, me);
        save(); render();
        if (s === 'filed') arnAsk(a);
        return;
      }
      if ((a = b.getAttribute('data-otp'))) { otpAsk(clientById(a)); return; }
      if ((a = b.getAttribute('data-remind'))) { var c = clientById(a); openWa(K.waUrl(c.mobile, remindText(c)), c); return; }
      if ((a = b.getAttribute('data-fadd'))) { feeForm(clientById(a)); return; }
      if ((a = b.getAttribute('data-fremind'))) { var c2 = clientById(a); openWa(K.waUrl(c2.mobile, K.TEXT.fee(c2, K.feeOf(D, a).due, me)), c2); return; }
      if ((a = b.getAttribute('data-edit'))) { clientForm(clientById(a)); return; }
      if ((a = b.getAttribute('data-del'))) { var c3 = clientById(a); NS.ask(T('sure', { n: c3.name }), { ok: T('del'), danger: true }).then(function (ok) { if (ok) { K.removeClient(D, a); save(T('saved')); render(); } }); return; }
      a = b.getAttribute('data-act');
      if (a === 'add') clientForm(null);
      else if (a === 'print') window.print();
      else if (a === 'xl-board') excel('board');
      else if (a === 'n-add') noticeForm(null);
      else if (a === 'd-add') dscForm(null);
      else if (a === 'xl-notices' || a === 'xl-dsc') excel(a.slice(3));
      else if (a === 'lh-board' && window.NSReport) {
        /* the board as one table for the client report pack (lines of the month, in the order of the board) */
        var trs = [];
        visible().forEach(function (c) { K.dueFor(c, view.y, view.m, dueIn).forEach(function (e) { var s = D.st[e.key] || {}, late = K.overdue(D, e, NS.today()); trs.push('<tr><td>' + esc(c.name) + '</td><td>' + esc(e.title) + '</td><td>' + esc(e.per) + '</td><td>' + esc(NS.fmtDate(e.date)) + '</td><td>' + esc(T('s_' + (s.s || 'todo'))) + (late ? ' (' + esc(T('s_late')) + ')' : '') + '</td><td>' + esc(s.arn || '') + '</td></tr>'); }); });
        var box = document.createElement('div');
        box.innerHTML = '<h2>' + esc(T('lh_title', { m: monName() })) + '</h2><table><thead><tr><th>Client</th><th>Work</th><th>Period</th><th>Due on</th><th>Status</th><th>ARN</th></tr></thead><tbody>' + trs.join('') + '</tbody></table>';
        NSReport.open(box, T('lh_title', { m: monName() }));
      }
      else if (a === 'xl-fees') excel('fees');
      else if (a === 'bill-all') { var n = K.billAll(D, view.y, view.m, NS.today()); if (n) save(T('f_billed_n', { n: n })); else NS.toast(T('f_none')); render(); }
      else if (a === 'remind-all') sequence(visible().filter(function (c) { return !c.off; }).map(function (c) { return { c: c, text: remindText(c) }; }).filter(function (x) { return x.text; }));
    });
    box.addEventListener('change', function (e) {
      var t = e.target, f = t.getAttribute('data-f');
      if (f && f !== 'q') { F[f] = t.value; render(); return; }
      if (t.hasAttribute('data-rpick')) { PR.pick[t.getAttribute('data-rpick')] = t.value; render(); return; }
      if (t.hasAttribute('data-nall')) { NF.all = t.checked; render(); return; }
      if (t.hasAttribute('data-got')) { K.tick(D, t.getAttribute('data-got'), mk(), t.value, t.checked); save(); render(); return; }
      if (t.hasAttribute('data-me')) { me = t.value.trim(); try { localStorage.setItem('ns-cdesk-me', me); } catch (er) {} return; }
      if (t.hasAttribute('data-staff')) { D.staff = t.value.split(',').map(function (s) { return s.trim(); }).filter(Boolean); save(T('saved')); render(); return; }
      if (t.getAttribute('data-act') === 'import' && t.files[0]) {
        NS.xlsx.read(t.files[0]).then(function (rows) {
          var list = K.fromRows(rows); if (!list.length) { NS.toast(T('import_none'), 'err'); return; }
          var n = K.addMany(D, list), bad = list.filter(function (c) { return c.gstin && !NS.gstinCheck(c.gstin).ok; }).map(function (c) { return c.name; });
          save(T('imported', { n: n, s: list.length - n }) + (bad.length ? ' ' + T('badg', { w: bad.join(', ') }) : '')); render();
        }).catch(function (er) { NS.toast(String(er && er.message || er), 'err'); });
      }
    });
    box.addEventListener('input', function (e) { if (e.target.getAttribute('data-f') === 'q') { F.q = e.target.value; var p = e.target.selectionStart; render(); var q = $('[data-f="q"]', box); if (q) { q.focus(); try { q.setSelectionRange(p, p); } catch (er) {} } } });
  }
  function init() {
    box = $('#cd-tool'); if (!box) return;
    try { me = localStorage.getItem('ns-cdesk-me') || ''; } catch (e) {}
    render(); wire();
    NSStore.ready().then(function () { return NSStore.meta('cdesk'); }).then(function (m) {
      if (m && m.v) D = Object.assign(K.blank(), m);
      if (!me) return NSStore.list('biz').then(function (bs) { if (bs && bs[0] && bs[0].name) me = bs[0].name; });
    }).then(render).catch(function () {});
    /* #portal (the add-on opens #portal/<stamp> after sending a reading): that tab, read again */
    function hash() { if (/^#portal/.test(location.hash)) { tab = 'portal'; PR.list = null; render(); } }
    window.addEventListener('hashchange', hash); hash();
    document.addEventListener('ns-addon', function () { if (tab === 'portal') { PR.list = null; render(); } });
    document.addEventListener('ns-data', function () { NSStore.meta('cdesk').then(function (m) { if (m && m.v) { D = Object.assign(K.blank(), m); render(); } }); });
  }
  NS.cdesk = { data: function () { return D; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
