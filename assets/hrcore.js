/* HR letters (hr.niveshsahayak.in): the letter formats, as data, and letter(). Used by hrletters.js and node scripts/test_hrletters.js.
   Every letter is a FORMAT: plain English with the details filled in, to be read and changed to fit the facts before it is signed.
   letter(kind, v, biz) returns the letter part that lhcore.js (NSLetterhead.pages) prints on the business letterhead:
   { ref, date, to, subj, body (paragraphs split by a blank line), close, signer, desig, after (lines below the signature) }.
   Field types: t text, a long text, d date, n amount, l list (one line each, parts split by |), s choice (opts). Labels: NS.t('hr.f.<key>').
   Designed & Developed by: Nivesh Sahayak (https://www.niveshsahayak.in/) */
(function (root) {
  'use strict';
  function n(v) { var x = parseFloat(String(v == null ? '' : v).replace(/[,₹\s]|Rs\.?/gi, '')); return isFinite(x) ? x : 0; }
  function money(x) { return Number(n(x)).toLocaleString('en-IN', { maximumFractionDigits: 2 }); }
  var MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function fdate(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? +m[3] + ' ' + MON[+m[2] - 1] + ' ' + m[1] : ''; }
  function rows(s) { return String(s || '').split('\n').map(function (l) { return l.split('|').map(function (x) { return x.trim(); }); }).filter(function (r) { return r[0]; }); }
  var B = '__________';
  var O = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'], TN = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  function two(x) { return x < 20 ? O[x] : TN[Math.floor(x / 10)] + (x % 10 ? ' ' + O[x % 10] : ''); }
  function three(x) { return (x >= 100 ? O[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' : '') : '') + (x % 100 ? two(x % 100) : ''); }
  function inWords(a) { var x = Math.floor(Math.abs(n(a))), p = []; if (!x) return 'Rupees Zero Only';
    [[1e7, 'Crore'], [1e5, 'Lakh'], [1e3, 'Thousand']].forEach(function (u) { var q = Math.floor(x / u[0]); if (q) { p.push((q >= 100 ? three(q) : two(q)) + ' ' + u[1]); x %= u[0]; } });
    if (x) p.push(three(x)); return 'Rupees ' + p.join(' ') + ' Only'; }

  /* who the letter is about: the same details on every letter */
  var EMP = [['title', 's', ['', 'Mr', 'Ms', 'Mrs', 'Dr']], ['name', 't'], ['pron', 's', ['they', 'he', 'she']], ['code', 't'], ['desig', 't'], ['dept', 't'], ['empAddr', 'a']];
  var TPL = {
    offer: { group: 'join', title: 'Offer letter', fields: [['place', 't'], ['joinBy', 'd'], ['ctc', 'n'], ['pay', 'l'], ['prob', 'n'], ['docs', 'a'], ['acceptBy', 'd']] },
    appoint: { group: 'join', title: 'Appointment letter', fields: [['doj', 'd'], ['place', 't'], ['ctc', 'n'], ['pay', 'l'], ['payday', 't'], ['prob', 'n'], ['hours', 't'], ['off', 't'], ['leave', 'a'], ['notice', 't'], ['probNotice', 't']] },
    confirm: { group: 'join', title: 'Confirmation letter', fields: [['doj', 'd'], ['eff', 'd'], ['newCtc', 'n']] },
    increment: { group: 'during', title: 'Salary increment letter', fields: [['eff', 'd'], ['oldCtc', 'n'], ['newCtc', 'n'], ['pay', 'l']] },
    promotion: { group: 'during', title: 'Promotion letter', fields: [['newDesig', 't'], ['eff', 'd'], ['newCtc', 'n'], ['reportTo', 't']] },
    transfer: { group: 'during', title: 'Transfer letter', fields: [['from', 't'], ['to', 't'], ['eff', 'd'], ['reportTo', 't'], ['handover', 't'], ['allow', 'a']] },
    warning: { group: 'during', title: 'Warning letter', fields: [['incDate', 'd'], ['issue', 'a'], ['prev', 'a']] },
    showcause: { group: 'during', title: 'Show cause notice', fields: [['allegation', 'a'], ['days', 'n']] },
    salcert: { group: 'during', cert: true, title: 'Salary certificate', fields: [['doj', 'd'], ['pay', 'l'], ['purpose', 't']] },
    noc: { group: 'during', cert: true, title: 'No objection certificate', fields: [['doj', 'd'], ['purpose', 'a']] },
    resign: { group: 'leave', title: 'Resignation acceptance letter', fields: [['resignDate', 'd'], ['lastDay', 'd']] },
    relieve: { group: 'leave', title: 'Relieving letter', fields: [['doj', 'd'], ['resignDate', 'd'], ['lastDay', 'd']] },
    exp: { group: 'leave', cert: true, title: 'Experience certificate', fields: [['father', 't'], ['doj', 'd'], ['lastDay', 'd'], ['duties', 'a'], ['conduct', 's', ['good', 'vgood', 'sat', 'none']]] },
    fnf: { group: 'leave', title: 'Full and final settlement letter', fields: [['lastDay', 'd'], ['dues', 'l'], ['paidOn', 'd'], ['mode', 't']] },
    terminate: { group: 'leave', title: 'Termination letter', fields: [['lastDay', 'd'], ['reason', 'a'], ['noticePay', 'a'], ['fnfBy', 't']] },
    intern: { group: 'other', cert: true, title: 'Internship certificate', fields: [['college', 't'], ['start', 'd'], ['end', 'd'], ['project', 'a'], ['conduct', 's', ['good', 'vgood', 'sat', 'none']]] }
  };
  var GROUPS = ['join', 'during', 'leave', 'other'];
  /* things the person should know before signing: shown on screen under the letter, never printed */
  var NOTE = {
    offer: 'An offer letter is not the appointment letter. Give the appointment letter, with the full terms of service, when the person joins.',
    appoint: 'The Occupational Safety, Health and Working Conditions Code 2020 asks employers to give every employee a letter of appointment. Check the terms against your standing orders, the minimum wage for the job in your state and the rules on PF, ESI and professional tax that apply to you.',
    warning: 'Keep a copy signed by the employee, or a record of how it was delivered.',
    showcause: 'Give the person a fair chance to reply, and decide only after reading the reply. If your business has standing orders, follow the steps they set out.',
    terminate: 'Ending someone\'s job has legal steps: notice or pay in place of notice, the standing orders, and for workmen the rules on retrenchment compensation. Take advice before you send this.',
    fnf: 'The Code on Wages 2019 asks for wages due on leaving to be paid within two working days. Gratuity is due after five years of continuous service (one year for fixed-term employees under the Code on Social Security 2020).',
    exp: 'Write only what is true. An experience certificate is relied on by the next employer.',
    salcert: 'Banks and embassies often ask for this. Check the figures against the latest salary slip.'
  };

  function pr(v) {
    var p = v.pron === 'he' ? ['he', 'him', 'his'] : v.pron === 'she' ? ['she', 'her', 'her'] : ['they', 'them', 'their'];
    return { s: p[0], o: p[1], p: p[2], S: p[0].charAt(0).toUpperCase() + p[0].slice(1), P: p[2].charAt(0).toUpperCase() + p[2].slice(1), was: p[0] === 'they' ? 'were' : 'was', has: p[0] === 'they' ? 'have' : 'has' };
  }
  function payLines(s) {
    var r = rows(s), tot = 0, out = r.map(function (x) { var a = n(x[1]); tot += a; return x[0] + ': Rs ' + (x[1] ? money(a) : B) + ' a month'; });
    return { text: out.join('\n'), total: tot, count: r.length };
  }

  function letter(k, v, biz) {
    v = v || {}; biz = biz || {};
    var T = TPL[k] || TPL.offer, X = function (key) { var x = v[key]; return x == null || String(x).trim() === '' ? B : String(x).trim(); },
      D = function (key) { return fdate(v[key]) || B; }, P = pr(v), firm = biz.name || B, body = [];
    var who = (v.title ? v.title + ' ' : '') + X('name'), dear = 'Dear ' + (v.title ? v.title + ' ' : '') + X('name') + ',';
    var inDept = v.dept ? ' in the ' + v.dept + ' department' : '';
    function add(t) { body.push(t); }
    function rsYear(key) { return 'Rs ' + money(v[key]) + ' a year (' + inWords(v[key]) + ')'; }
    var L = { ref: v.ref || '', date: v.date || '', signer: v.signer || '', desig: v.signDesig || '', close: 'Yours sincerely,' };
    if (T.cert) { L.to = ''; L.close = false; }
    else L.to = [who + (v.code ? ' (Employee ID: ' + v.code + ')' : ''), v.desig && k !== 'offer' ? v.desig : '', String(v.empAddr || '').trim()].filter(Boolean).join('\n');

    if (k === 'offer') {
      L.subj = 'Offer of employment as ' + X('desig');
      var pl = payLines(v.pay), ctc = n(v.ctc) || pl.total * 12;
      add(dear);
      add('With reference to your application and our discussions with you, we are pleased to offer you the position of ' + X('desig') + inDept + ' at ' + firm + (v.place ? ', ' + v.place : '') + '.');
      add('Your total yearly pay (cost to the company) will be ' + (ctc ? 'Rs ' + money(ctc) + ' (' + inWords(ctc) + ')' : 'Rs ' + B) + '.' + (pl.count ? ' The monthly break-up is:' : ''));
      if (pl.count) add(pl.text + '\nTotal: Rs ' + money(pl.total) + ' a month');
      add('Please join on or before ' + D('joinBy') + '. You will be on probation for ' + (n(v.prob) || B) + ' months from the date you join.');
      add('You will be given an appointment letter with the full terms of service when you join. This offer depends on the details you have given us being correct and on your producing ' + (String(v.docs || '').trim() || 'proof of identity and address, your educational certificates and the relieving letter from your last employer') + '.');
      add('To accept this offer, please sign and return a copy of this letter by ' + D('acceptBy') + '. If we do not hear from you by then, the offer will lapse.');
      add('We look forward to working with you.');
      L.after = ['I accept this offer on the terms above.', 'Signature: ____________________    Name: ' + X('name') + '    Date: ____________'];
    } else if (k === 'appoint') {
      L.subj = 'Letter of appointment';
      var ap = payLines(v.pay), actc = n(v.ctc) || ap.total * 12;
      add(dear);
      add('We are pleased to appoint you as ' + X('desig') + inDept + ' of ' + firm + ' with effect from ' + D('doj') + ', on the following terms:');
      add('1. Place of work: ' + X('place') + '. You may be transferred to any other office, branch or unit of the business when the work needs it, with reasonable notice.');
      add('2. Pay: ' + (actc ? 'Rs ' + money(actc) + ' a year (' + inWords(actc) + ')' : 'Rs ' + B + ' a year') + (ap.count ? ', made up of:\n' + ap.text + '\nTotal: Rs ' + money(ap.total) + ' a month' : '') + '\nPay is credited to your bank account by ' + (String(v.payday || '').trim() || 'the 7th day of the following month') + ', after the deductions the law requires (such as provident fund, ESI, professional tax and income tax, where they apply).');
      add('3. Probation: ' + (n(v.prob) || B) + ' months from the date you join. On satisfactory work you will be confirmed in writing. The probation may be extended.');
      add('4. Working hours: ' + X('hours') + '. Weekly off: ' + X('off') + '.');
      add('5. Leave: ' + (String(v.leave || '').trim() || 'as per the leave rules of the business and the law that applies') + '.');
      add('6. Notice: either side may end this employment by giving ' + X('notice') + ' notice in writing, or pay in place of the notice. During probation the notice is ' + X('probNotice') + '.');
      add('7. Confidentiality: you will keep the business\'s information, customer details and records confidential, during and after your employment, and return all property of the business when you leave.');
      add('8. Other work: while you are employed here, you will not take up any other paid work without written permission.');
      add('9. Conduct: you will follow the rules and policies of the business as they stand from time to time.');
      add('Please sign the copy of this letter to show that you accept these terms.');
      L.after = ['I have read and accept the terms of this appointment.', 'Signature: ____________________    Name: ' + X('name') + '    Date: ____________'];
    } else if (k === 'confirm') {
      L.subj = 'Confirmation of service';
      add(dear);
      add('You were appointed as ' + X('desig') + inDept + ' on ' + D('doj') + '. We are pleased to tell you that you have completed your probation successfully, and you are confirmed in the service of ' + firm + ' with effect from ' + D('eff') + '.');
      if (n(v.newCtc)) add('From that date your total pay will be ' + rsYear('newCtc') + '.');
      add('All other terms of your appointment remain the same. We wish you continued success with us.');
    } else if (k === 'increment') {
      L.subj = 'Salary increment';
      var o0 = n(v.oldCtc), n1 = n(v.newCtc), ip = payLines(v.pay);
      add(dear);
      add('In recognition of your work, we are pleased to increase your pay with effect from ' + D('eff') + '.');
      add('Your total yearly pay will go up from Rs ' + (o0 ? money(o0) : B) + ' to ' + (n1 ? rsYear('newCtc') : 'Rs ' + B) + (o0 && n1 > o0 ? ', an increase of Rs ' + money(n1 - o0) + ' (' + (Math.round((n1 - o0) / o0 * 1000) / 10) + '%)' : '') + '.' + (ip.count ? ' The new monthly break-up is:' : ''));
      if (ip.count) add(ip.text + '\nTotal: Rs ' + money(ip.total) + ' a month');
      add('All other terms of your employment remain the same. We thank you for your work and look forward to more of it.');
    } else if (k === 'promotion') {
      L.subj = 'Promotion to ' + X('newDesig');
      add(dear);
      add('We are pleased to promote you from ' + X('desig') + ' to ' + X('newDesig') + inDept + ' with effect from ' + D('eff') + '.');
      if (n(v.newCtc)) add('From that date your total pay will be ' + rsYear('newCtc') + '.');
      if (v.reportTo) add('In your new role you will report to ' + v.reportTo + '.');
      add('We are confident that you will do well in your new role. All other terms of your employment remain the same. Congratulations.');
    } else if (k === 'transfer') {
      L.subj = 'Transfer to ' + X('to');
      add(dear);
      add('As the work needs it, you are transferred from ' + X('from') + ' to ' + X('to') + ' with effect from ' + D('eff') + '.' + (v.reportTo ? ' At the new place you will report to ' + v.reportTo + '.' : ''));
      if (String(v.allow || '').trim()) add(String(v.allow).trim());
      add('Before you are relieved, please hand over your present work' + (v.handover ? ' to ' + v.handover : '') + '. All other terms of your employment remain the same.');
    } else if (k === 'warning') {
      L.subj = 'Warning';
      add(dear);
      add('It has come to our notice that on ' + D('incDate') + ', ' + X('issue').replace(/\.$/, '') + '. This is against the rules of the business and the conduct expected of you.');
      if (String(v.prev || '').trim()) add('This is not the first time. ' + String(v.prev).trim());
      add('You are warned to take care that this does not happen again. If it does, stricter action may be taken against you under the rules of the business.');
      add('Please sign the copy of this letter to show that you have received it.');
      L.after = ['Received.', 'Signature: ____________________    Date: ____________'];
    } else if (k === 'showcause') {
      L.subj = 'Show cause notice';
      add(dear);
      add('It is alleged that ' + X('allegation').replace(/\.$/, '') + '. If this is true, it is misconduct.');
      add('You are asked to explain in writing, within ' + (n(v.days) || B) + ' days of receiving this notice, why action should not be taken against you. You may also ask to be heard in person.');
      add('If we do not receive your reply in that time, we will take it that you have nothing to say, and the matter will be decided on the facts we have.');
      L.after = ['Received.', 'Signature: ____________________    Date: ____________'];
    } else if (k === 'resign') {
      L.subj = 'Acceptance of resignation';
      add(dear);
      add('We have received your letter of resignation dated ' + D('resignDate') + '. Your resignation is accepted, and you will be relieved at the close of work on ' + D('lastDay') + '.');
      add('Please hand over your work, and all property of the business (such as the ID card, keys, documents and equipment), before your last day. Your full and final settlement will be made after the handover.');
      add('We thank you for your work with us and wish you well.');
    } else if (k === 'relieve') {
      L.subj = 'Relieving letter';
      add(dear);
      add('This is to confirm that, following your resignation dated ' + D('resignDate') + ', you have been relieved of your duties as ' + X('desig') + ' at ' + firm + ' at the close of work on ' + D('lastDay') + '.');
      add('You worked with us from ' + D('doj') + ' to ' + D('lastDay') + ', and you have handed over your work and the property of the business.');
      add('We thank you for your work and wish you success.');
    } else if (k === 'exp') {
      L.subj = 'Experience certificate';
      add('TO WHOM IT MAY CONCERN');
      add('This is to certify that ' + who + (v.father ? ', ' + (v.pron === 'he' ? 'son' : v.pron === 'she' ? 'daughter' : 'child') + ' of ' + v.father + ',' : '') + ' worked with ' + firm + ' as ' + X('desig') + inDept + ' from ' + D('doj') + ' to ' + D('lastDay') + '.');
      if (String(v.duties || '').trim()) add('During this time, ' + P.p + ' work included ' + String(v.duties).trim().replace(/\.$/, '') + '.');
      var cn = { good: 'good', vgood: 'very good', sat: 'satisfactory' }[v.conduct || 'good'];
      if (cn) add('We found ' + P.p + ' work and conduct ' + cn + '.');
      add('We wish ' + P.o + ' success in the future.');
    } else if (k === 'fnf') {
      L.subj = 'Full and final settlement';
      var dl = rows(v.dues), net = 0, lines = dl.map(function (r) { var a = n(r[1]); net += a; return (a < 0 ? 'Less: ' : '') + r[0] + ': Rs ' + (r[1] ? money(Math.abs(a)) : B); });
      add(dear);
      add('Your employment with ' + firm + ' ended on ' + D('lastDay') + '. Your full and final settlement is worked out below.');
      add(lines.length ? lines.join('\n') : 'Pay up to the last working day: Rs ' + B + '\nLeave encashment: Rs ' + B + '\nLess: advances and other recoveries: Rs ' + B);
      add((net < 0 ? 'Net amount payable by you: Rs ' + money(-net) + ' (' + inWords(net) + ').' : 'Net amount payable to you: Rs ' + (dl.length ? money(net) + ' (' + inWords(net) + ')' : B) + '.') +
        (net >= 0 ? ' It ' + (v.paidOn ? 'is paid on ' + D('paidOn') : 'will be paid') + (v.mode ? ' by ' + v.mode : '') + '.' : ''));
      add('With this, all dues between you and the business are settled.');
      L.after = ['Received the above amount in full and final settlement of all my dues.', 'Signature: ____________________    Name: ' + X('name') + '    Date: ____________'];
    } else if (k === 'terminate') {
      L.subj = 'Termination of employment';
      add(dear);
      add('This is to tell you that your employment as ' + X('desig') + ' with ' + firm + ' is ended with effect from the close of work on ' + D('lastDay') + '.');
      if (String(v.reason || '').trim()) add('The reason: ' + String(v.reason).trim());
      if (String(v.noticePay || '').trim()) add(String(v.noticePay).trim());
      add('Your full and final settlement, with your pay up to the last working day and any other dues, will be paid ' + (String(v.fnfBy || '').trim() || 'as the law requires') + '. Please return all property of the business, such as the ID card, keys, documents and equipment, before you leave.');
    } else if (k === 'salcert') {
      L.subj = 'Salary certificate';
      var sp = payLines(v.pay);
      add('TO WHOM IT MAY CONCERN');
      add('This is to certify that ' + who + (v.code ? ' (Employee ID: ' + v.code + ')' : '') + ' has been working with ' + firm + ' as ' + X('desig') + inDept + ' since ' + D('doj') + '. ' + P.P + ' present monthly pay is:');
      add(sp.count ? sp.text + '\nGross monthly pay: Rs ' + money(sp.total) + ' (' + inWords(sp.total) + ')' : 'Gross monthly pay: Rs ' + B);
      add('This certificate is given at ' + P.p + ' request' + (v.purpose ? ' for ' + String(v.purpose).trim().replace(/\.$/, '') : '') + '. The business takes no responsibility beyond what is stated here.');
    } else if (k === 'noc') {
      L.subj = 'No objection certificate';
      add('TO WHOM IT MAY CONCERN');
      add('This is to certify that ' + who + (v.code ? ' (Employee ID: ' + v.code + ')' : '') + ' has been working with ' + firm + ' as ' + X('desig') + inDept + ' since ' + D('doj') + '.');
      add('We have no objection to ' + P.o + ' ' + X('purpose').replace(/\.$/, '') + '.');
      add('This certificate does not change any term of ' + P.p + ' employment with us.');
    } else if (k === 'intern') {
      L.subj = 'Internship certificate';
      add('TO WHOM IT MAY CONCERN');
      add('This is to certify that ' + who + (v.college ? ', a student of ' + v.college + ',' : '') + ' did an internship with ' + firm + inDept + ' from ' + D('start') + ' to ' + D('end') + '.');
      if (String(v.project || '').trim()) add('During the internship, ' + P.s + ' worked on ' + String(v.project).trim().replace(/\.$/, '') + '.');
      var ic = { good: 'good', vgood: 'very good', sat: 'satisfactory' }[v.conduct || 'good'];
      if (ic) add('We found ' + P.p + ' work and conduct ' + ic + '. We wish ' + P.o + ' success.');
    }
    L.body = body.join('\n\n');
    return L;
  }
  /* plain text of a letter (Copy) */
  function text(L, biz) {
    return [(L.ref ? 'Ref: ' + L.ref : '') + (L.date ? (L.ref ? '    ' : '') + 'Date: ' + fdate(L.date) : ''), L.to ? 'To,\n' + L.to : '', L.subj ? 'Subject: ' + L.subj : '', L.body,
      (L.close ? L.close + '\n' : '') + 'For ' + ((biz && biz.name) || '') + '\n\n\n' + ([L.signer, L.desig].filter(Boolean).join('\n') || 'Authorised signatory'),
      (L.after || []).join('\n\n')].filter(Boolean).join('\n\n');
  }
  /* the next reference number, HR/2026-27/001, from the references already used */
  function nextRef(used, fy) {
    var pre = 'HR/' + fy + '/', max = 0;
    (used || []).forEach(function (r) { if (String(r).indexOf(pre) === 0) { var x = parseInt(String(r).slice(pre.length), 10); if (x > max) max = x; } });
    return pre + String(max + 1).padStart(3, '0');
  }
  var API = { TPL: TPL, EMP: EMP, GROUPS: GROUPS, NOTE: NOTE, letter: letter, text: text, nextRef: nextRef, rows: rows, inWords: inWords, fdate: fdate, money: money };
  root.NSHr = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
