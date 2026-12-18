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
    t_board: 'Monthly board', t_clients: 'Clients', t_docs: 'Documents', t_fees: 'Fees',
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
    date: 'Date', note: 'Note', f_remind: 'Remind', f_entries: 'Entries', excel: 'Excel', print: 'Print',
    otp_what: 'Which account?', otp_gst: 'GST', otp_it: 'Income-tax', otp_traces: 'TRACES', otp_epfo: 'EPFO', otp_mca: 'MCA',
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
    var tabs = ['board', 'docs', 'fees', 'clients'];
    box.innerHTML =
      '<div class="cd-tabs" role="tablist">' + tabs.map(function (t) { return '<button type="button" role="tab" class="btn' + (t === tab ? ' primary' : '') + '" aria-selected="' + (t === tab) + '" data-tab="' + t + '">' + esc(T('t_' + t)) + '</button>'; }).join('') + '</div>' +
      (tab === 'clients' ? '' : '<div class="cd-bar">' +
        '<button type="button" class="btn sm" data-mon="-1" aria-label="' + esc(T('prev')) + '">‹</button><b class="cd-mon">' + esc(monName()) + '</b><button type="button" class="btn sm" data-mon="1" aria-label="' + esc(T('next')) + '">›</button>' +
        (D.staff.length ? '<label class="cd-f">' + esc(T('staff')) + ' <select data-f="staff"><option value="">' + esc(T('all')) + '</option>' + D.staff.map(function (s) { return '<option' + (F.staff === s ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select></label>' : '') +
        '<label class="cd-f cd-q"><span class="sr">' + esc(T('search')) + '</span><input type="search" data-f="q" placeholder="' + esc(T('search')) + '" value="' + esc(F.q) + '"></label></div>') +
      '<div class="cd-body"></div>';
    var body = $('.cd-body', box);
    if (tab === 'board') board(body); else if (tab === 'docs') docs(body); else if (tab === 'fees') fees(body); else clients(body);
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
    body.innerHTML = chips(K.counts(D, all, today)) +
      '<div class="cd-bar"><label class="cd-f">' + esc(T('status')) + ' <select data-f="show">' + ['', 'todo', 'wait', 'ready', 'filed', 'late'].map(function (s) { return '<option value="' + s + '"' + (F.show === s ? ' selected' : '') + '>' + esc(T(s ? 's_' + s : 's_all')) + '</option>'; }).join('') + '</select></label>' +
      '<span class="soft cd-tip">' + esc(T('tap')) + '</span><span class="cd-sp"></span><button type="button" class="btn sm" data-act="xl-board">' + esc(T('excel')) + '</button><button type="button" class="btn sm" data-act="print">' + esc(T('print')) + '</button></div>' +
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
      Object.assign(c, { name: String(fd.get('name')).trim(), gstin: g, state: g ? g.slice(0, 2) : (c.state || ''), pan: String(fd.get('pan') || '').toUpperCase().trim() || (g ? g.slice(2, 12) : ''),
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
      var b = e.target.closest('button,[data-tab]'); if (!b) return;
      var a;
      if ((a = b.getAttribute('data-tab'))) { tab = a; render(); return; }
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
      else if (a === 'xl-fees') excel('fees');
      else if (a === 'bill-all') { var n = K.billAll(D, view.y, view.m, NS.today()); if (n) save(T('f_billed_n', { n: n })); else NS.toast(T('f_none')); render(); }
      else if (a === 'remind-all') sequence(visible().filter(function (c) { return !c.off; }).map(function (c) { return { c: c, text: remindText(c) }; }).filter(function (x) { return x.text; }));
    });
    box.addEventListener('change', function (e) {
      var t = e.target, f = t.getAttribute('data-f');
      if (f && f !== 'q') { F[f] = t.value; render(); return; }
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
    document.addEventListener('ns-data', function () { NSStore.meta('cdesk').then(function (m) { if (m && m.v) { D = Object.assign(K.blank(), m); render(); } }); });
  }
  NS.cdesk = { data: function () { return D; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
