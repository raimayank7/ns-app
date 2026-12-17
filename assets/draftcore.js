/* Deeds and notices (drafts.niveshsahayak.in): the formats, as data, and render(). Used by drafts.js and node scripts/test_drafts.js.
   Every draft is a FORMAT ONLY: plain English text with the user's details filled in, to be read, changed to fit the facts, and checked
   by the person who signs it (or an advocate). Stamp duty and registration are state matters: the drafts say so instead of naming rates.
   Field types: t text, a long text, d date, n number, l list (one row a line, parts split by |). Field labels are screen words: NS.t('dr.f.<key>'). */
(function (root) {
  'use strict';
  function n(v) { var x = parseFloat(String(v == null ? '' : v).replace(/[,₹\s]/g, '')); return isFinite(x) ? x : 0; }
  function money(x) { return Number(n(x)).toLocaleString('en-IN', { maximumFractionDigits: 2 }); }
  function fdate(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); if (!m) return ''; var M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']; return +m[3] + ' ' + M[+m[2] - 1] + ' ' + m[1]; }
  function rows(s) { return String(s || '').split('\n').map(function (l) { return l.split('|').map(function (x) { return x.trim(); }); }).filter(function (r) { return r[0]; }); }
  var B = '__________';
  function v(o, k) { var x = o[k]; return x == null || String(x).trim() === '' ? B : String(x).trim(); }

  var TPL = {
    partnership: { group: 'deed', title: 'Partnership deed', law: 'Indian Partnership Act 1932',
      fields: [['firm', 't'], ['business', 'a'], ['place', 't'], ['start', 'd'], ['partners', 'l'], ['interest', 'n'], ['bank', 't'], ['acyear', 't'], ['date', 'd']] },
    llp: { group: 'deed', title: 'LLP agreement', law: 'Limited Liability Partnership Act 2008',
      fields: [['firm', 't'], ['business', 'a'], ['place', 't'], ['start', 'd'], ['partners', 'l'], ['designated', 't'], ['interest', 'n'], ['date', 'd']] },
    rent: { group: 'deed', title: 'Rent agreement (residential)', law: 'Indian Contract Act 1872, Registration Act 1908 and the state rent law',
      fields: [['landlord', 't'], ['landlordAddr', 'a'], ['tenant', 't'], ['tenantAddr', 'a'], ['property', 'a'], ['start', 'd'], ['months', 'n'], ['rent', 'n'], ['deposit', 'n'], ['increase', 'n'], ['notice', 'n'], ['use', 't'], ['place', 't'], ['date', 'd']] },
    loan: { group: 'deed', title: 'Loan agreement', law: 'Indian Contract Act 1872',
      fields: [['lender', 't'], ['lenderAddr', 'a'], ['borrower', 't'], ['borrowerAddr', 'a'], ['amount', 'n'], ['rate', 'n'], ['repay', 'a'], ['mode', 't'], ['place', 't'], ['date', 'd']] },
    will: { group: 'deed', title: 'Will', law: 'Indian Succession Act 1925, section 63',
      fields: [['testator', 't'], ['father', 't'], ['age', 'n'], ['address', 'a'], ['assets', 'l'], ['executor', 't'], ['place', 't'], ['date', 'd']] },
    gpa: { group: 'deed', title: 'General power of attorney', law: 'Powers of Attorney Act 1882',
      fields: [['principal', 't'], ['address', 'a'], ['attorney', 't'], ['attorneyAddr', 'a'], ['powers', 'a'], ['place', 't'], ['date', 'd']] },
    notice: { group: 'notice', title: 'Legal notice for recovery of money', law: 'Indian Contract Act 1872; Code of Civil Procedure',
      fields: [['advocate', 't'], ['advAddr', 'a'], ['client', 't'], ['clientAddr', 'a'], ['to', 't'], ['toAddr', 'a'], ['amount', 'n'], ['facts', 'a'], ['rate', 'n'], ['days', 'n'], ['date', 'd']] },
    cheque: { group: 'notice', title: 'Legal notice for a dishonoured cheque (section 138)', law: 'Negotiable Instruments Act 1881, sections 138 and 142',
      fields: [['advocate', 't'], ['advAddr', 'a'], ['client', 't'], ['clientAddr', 'a'], ['to', 't'], ['toAddr', 'a'], ['chequeNo', 't'], ['chequeDate', 'd'], ['amount', 'n'], ['bank', 't'], ['returned', 'd'], ['reason', 't'], ['facts', 'a'], ['date', 'd']] },
    reply: { group: 'notice', title: 'Reply to a legal notice', law: 'General',
      fields: [['advocate', 't'], ['advAddr', 'a'], ['client', 't'], ['to', 't'], ['toAddr', 'a'], ['theirDate', 'd'], ['points', 'l'], ['date', 'd']] },
    vakalat: { group: 'court', title: 'Vakalatnama', law: 'Advocates Act 1961 and the court\'s rules',
      fields: [['court', 't'], ['caseNo', 't'], ['parties', 't'], ['client', 't'], ['side', 't'], ['advocate', 't'], ['enrol', 't'], ['date', 'd']] },
    affidavit: { group: 'court', title: 'Affidavit', law: 'Bharatiya Sakshya Adhiniyam 2023; Oaths Act 1969',
      fields: [['deponent', 't'], ['father', 't'], ['age', 'n'], ['address', 'a'], ['statements', 'l'], ['place', 't'], ['date', 'd']] },
    gstreply: { group: 'tax', title: 'Reply to a GST show cause notice', law: 'CGST Act 2017, sections 73, 74 and 74A; reply in Form GST DRC-06',
      fields: [['taxpayer', 't'], ['gstin', 't'], ['officer', 't'], ['refNo', 't'], ['refDate', 'd'], ['period', 't'], ['demand', 'n'], ['points', 'l'], ['hearing', 't'], ['date', 'd']] },
    itreply: { group: 'tax', title: 'Reply to an income-tax notice', law: 'Income-tax Act 2025 (notice as cited)',
      fields: [['taxpayer', 't'], ['pan', 't'], ['officer', 't'], ['refNo', 't'], ['refDate', 'd'], ['year', 't'], ['section', 't'], ['points', 'l'], ['date', 'd']] }
  };

  /* blocks: ['h', text] heading, ['p', text], ['ol', [items]], ['sign', [lines]], ['note', text] */
  function render(k, o) {
    o = o || {}; var X = function (key) { return v(o, key); }, b = [];
    function P(t) { b.push(['p', t]); } function H(t) { b.push(['h', t]); } function L(a) { b.push(['ol', a]); }
    var dt = fdate(o.date) || B, start = fdate(o.start) || B;
    if (k === 'partnership' || k === 'llp') {
      var pr = rows(o.partners), llp = k === 'llp';
      b.push(['title', llp ? 'LIMITED LIABILITY PARTNERSHIP AGREEMENT' : 'PARTNERSHIP DEED']);
      P('This ' + (llp ? 'agreement' : 'deed of partnership') + ' is made at ' + X('place') + ' on ' + dt + ' between:');
      L(pr.length ? pr.map(function (r, i) { return (r[0] || B) + (r[1] ? ', son / daughter / wife of ' + r[1] : '') + (r[2] ? ', residing at ' + r[2] : '') + ' (Partner ' + (i + 1) + ')'; }) : [B + ' (Partner 1)', B + ' (Partner 2)']);
      P('The parties are referred to as the partners. They have agreed to ' + (llp ? 'carry on business as a limited liability partnership incorporated under the Limited Liability Partnership Act 2008' : 'carry on business in partnership') + ' on the following terms:');
      var cl = ['Name: the business shall be carried on under the name ' + X('firm') + (llp ? ' LLP' : '') + '.',
        'Business: ' + X('business') + ', and any other business the partners agree upon.',
        'Place: the principal place of business shall be at ' + X('place') + ', or any other place the partners decide.',
        'Commencement: the ' + (llp ? 'LLP' : 'partnership') + ' commences on ' + start + (llp ? '' : ' and shall be at will') + '.',
        'Capital: each partner shall contribute the capital shown below, and more as the partners agree.',
        'Profit and loss: the net profit or loss, after interest and remuneration to partners, shall be shared as shown below.',
        'Interest on capital: each partner shall be paid interest on the capital standing to the partner\'s credit at ' + (n(o.interest) ? n(o.interest) + '% a year' : B + '% a year') + ', within the limit allowed under the Income-tax Act.',
        'Remuneration: the working partners named by the partners shall be paid remuneration as the partners decide each year, within the limits allowed under the Income-tax Act.',
        'Bank: the bank account of the ' + (llp ? 'LLP' : 'firm') + ' shall be kept with ' + X('bank') + ' and operated as the partners decide.',
        'Accounts: proper books shall be kept at the place of business; the accounting year shall end on ' + X('acyear') + ', when the accounts shall be closed and signed by the partners.',
        'Retirement and death: a partner may retire by giving three months\' notice in writing. On the death or retirement of a partner the ' + (llp ? 'LLP' : 'firm') + ' shall continue with the others, and the amount due shall be paid as agreed.',
        'New partners: a new partner may be admitted with the consent of all partners.',
        'Disputes: any dispute between the partners shall be referred to arbitration under the Arbitration and Conciliation Act 1996.'];
      if (llp) cl.splice(10, 0, 'Designated partners: ' + X('designated') + ' shall be the designated partners and shall be responsible for the compliances under the Act.');
      L(cl);
      b.push(['table', [['Partner', 'Capital (Rs)', 'Share of profit']].concat(pr.map(function (r) { return [r[0] || B, r[3] ? money(r[3]) : B, r[4] ? r[4] + (/%$/.test(r[4]) ? '' : '%') : B]; }))]);
      P('In witness whereof the partners have signed this ' + (llp ? 'agreement' : 'deed') + ' on the date written above.');
      b.push(['sign', (pr.length ? pr.map(function (r) { return r[0]; }) : ['Partner 1', 'Partner 2']).concat(['Witness 1', 'Witness 2'])]);
      b.push(['note', llp ? 'The LLP agreement is filed with the Registrar in Form 3 within 30 days of incorporation. Stamp duty depends on the state and on the capital: check before signing.' : 'Stamp duty on a partnership deed depends on the state. Registering the firm with the state Registrar of Firms is optional under section 58 but an unregistered firm cannot sue third parties to enforce a contract (section 69).']);
    } else if (k === 'rent') {
      b.push(['title', 'RENT AGREEMENT']);
      P('This rent agreement is made at ' + X('place') + ' on ' + dt + ' between ' + X('landlord') + ', residing at ' + X('landlordAddr') + ' (the Landlord), and ' + X('tenant') + ', residing at ' + X('tenantAddr') + ' (the Tenant).');
      P('The Landlord lets to the Tenant the premises at ' + X('property') + ' (the Premises) on these terms:');
      L(['Period: ' + (n(o.months) || B) + ' months from ' + start + '. It may be renewed by mutual consent in writing.',
        'Rent: Rs ' + (n(o.rent) ? money(o.rent) : B) + ' a month, paid by the 7th of each month' + (n(o.increase) ? ', increasing by ' + n(o.increase) + '% on each renewal' : '') + '.',
        'Security deposit: Rs ' + (n(o.deposit) ? money(o.deposit) : B) + ', without interest, refundable when the Tenant hands over the Premises, after deducting unpaid dues and damage beyond normal wear and tear.',
        'Use: the Premises shall be used only for ' + X('use') + ' and not for any unlawful purpose.',
        'Charges: electricity and water charges as per meters shall be paid by the Tenant; property tax by the Landlord.',
        'Repairs: day-to-day repairs by the Tenant; structural repairs by the Landlord.',
        'No subletting: the Tenant shall not sublet or part with possession of the Premises.',
        'Inspection: the Landlord may inspect the Premises at a reasonable time with prior notice.',
        'Notice: either party may end this agreement by giving ' + (n(o.notice) || B) + ' month(s) notice in writing.',
        'Handing back: at the end, the Tenant shall hand back the Premises in the condition received, except normal wear and tear.']);
      P('Signed by the parties on the date written above in the presence of the witnesses.');
      b.push(['sign', ['Landlord', 'Tenant', 'Witness 1', 'Witness 2']]);
      b.push(['note', 'A lease for more than eleven months, or from year to year, must be registered (Registration Act 1908, section 17). Stamp duty and registration charges depend on the state. Some states have adopted the Model Tenancy Act with its own rules: check your state.']);
    } else if (k === 'loan') {
      b.push(['title', 'LOAN AGREEMENT']);
      P('This agreement is made at ' + X('place') + ' on ' + dt + ' between ' + X('lender') + ', of ' + X('lenderAddr') + ' (the Lender), and ' + X('borrower') + ', of ' + X('borrowerAddr') + ' (the Borrower).');
      L(['The Lender has lent, and the Borrower acknowledges receipt of, Rs ' + (n(o.amount) ? money(o.amount) + ' (' + inWords(o.amount) + ')' : B) + ' by ' + X('mode') + '.',
        'Interest: ' + (n(o.rate) ? n(o.rate) + '% a year, simple' : 'no interest') + '.',
        'Repayment: ' + X('repay') + '.',
        'Default: if any amount is not paid when due, the whole balance becomes payable at once and the Lender may recover it with interest and costs.',
        'Prepayment: the Borrower may repay the loan earlier without any extra charge.',
        'This agreement binds the heirs and legal representatives of both parties.']);
      b.push(['sign', ['Lender', 'Borrower', 'Witness 1', 'Witness 2']]);
      b.push(['note', 'Income-tax law limits taking or repaying a loan of Rs 20,000 or more in cash: pay by bank. Stamp duty depends on the state.']);
    } else if (k === 'will') {
      b.push(['title', 'WILL']);
      P('I, ' + X('testator') + ', son / daughter / wife of ' + X('father') + ', aged ' + (n(o.age) || B) + ' years, residing at ' + X('address') + ', being of sound mind and making this Will of my own free will, revoke all my earlier wills and codicils and declare this to be my last Will.');
      L(['I appoint ' + X('executor') + ' as the executor of this Will.',
        'I give my property as follows:'].concat(rows(o.assets).map(function (r) { return (r[0] || B) + ' to ' + (r[1] || B) + (r[2] ? ' (' + r[2] + ')' : '') + '.'; }).concat(['Any property not mentioned above shall go to ' + B + '.'])));
      P('Signed at ' + X('place') + ' on ' + dt + '.');
      b.push(['sign', ['Testator']]);
      P('Signed by the testator in our presence, and each of us has signed in the presence of the testator:');
      b.push(['sign', ['Witness 1 (name and address)', 'Witness 2 (name and address)']]);
      b.push(['note', 'Section 63 of the Indian Succession Act 1925: the will must be signed by the testator and attested by two witnesses. A beneficiary should not be a witness. Registration is optional; no stamp duty is payable on a will.']);
    } else if (k === 'gpa') {
      b.push(['title', 'GENERAL POWER OF ATTORNEY']);
      P('By this power of attorney, I, ' + X('principal') + ', residing at ' + X('address') + ', appoint ' + X('attorney') + ', residing at ' + X('attorneyAddr') + ', as my attorney to do the following acts in my name and on my behalf:');
      L(rows(o.powers).map(function (r) { return r[0]; }).concat(rows(o.powers).length ? [] : [B]).concat(['To sign, execute and present all papers needed for the above and to appear before any authority for them.']));
      P('I agree to ratify all acts done by my attorney under this power. Signed at ' + X('place') + ' on ' + dt + '.');
      b.push(['sign', ['Executant', 'Attorney (accepted)', 'Witness 1', 'Witness 2']]);
      b.push(['note', 'A power of attorney to sell or transfer immovable property must be registered in many states; stamp duty depends on the state and the powers given. A power of attorney ends on the death of the person giving it.']);
    } else if (k === 'notice' || k === 'cheque') {
      var ch = k === 'cheque';
      b.push(['title', 'LEGAL NOTICE']);
      P('From: ' + X('advocate') + ', Advocate, ' + X('advAddr') + '<br>Date: ' + dt);
      P('To: ' + X('to') + ', ' + X('toAddr'));
      P('By registered post with acknowledgement due / speed post / email');
      P('Under instructions from and on behalf of my client ' + X('client') + ', of ' + X('clientAddr') + ', I serve you this notice:');
      if (ch) L(['That ' + X('facts'),
        'That towards that liability you issued cheque no. ' + X('chequeNo') + ' dated ' + (fdate(o.chequeDate) || B) + ' for Rs ' + (n(o.amount) ? money(o.amount) : B) + ', drawn on ' + X('bank') + ', in favour of my client.',
        'That my client presented the cheque, and it was returned unpaid on ' + (fdate(o.returned) || B) + ' with the reason "' + X('reason') + '".',
        'That I call upon you to pay the said amount of Rs ' + (n(o.amount) ? money(o.amount) : B) + ' to my client within 15 days of receiving this notice.',
        'That if you fail to pay within that time, my client will file a complaint under section 138 of the Negotiable Instruments Act 1881 and take any other action available in law, at your risk as to costs.']);
      else L(['That ' + X('facts'),
        'That a sum of Rs ' + (n(o.amount) ? money(o.amount) : B) + ' is due from you to my client' + (n(o.rate) ? ', with interest at ' + n(o.rate) + '% a year until payment' : '') + '.',
        'That despite requests you have not paid.',
        'That I call upon you to pay the said amount to my client within ' + (n(o.days) || B) + ' days of receiving this notice, failing which my client will file a suit for recovery with interest and costs, at your risk.']);
      P('A copy of this notice is kept in my office for further action.');
      b.push(['sign', [X('advocate') + ', Advocate']]);
      if (ch) b.push(['note', 'Section 138: the notice must be sent within 30 days of receiving the bank\'s return memo; the drawer has 15 days after receiving the notice to pay; the complaint is filed within one month after those 15 days end. Use the cheque bounce dates tool in NSBiz to work out the dates.']);
    } else if (k === 'reply') {
      b.push(['title', 'REPLY TO LEGAL NOTICE']);
      P('From: ' + X('advocate') + ', Advocate, ' + X('advAddr') + '<br>Date: ' + dt);
      P('To: ' + X('to') + ', ' + X('toAddr'));
      P('Sub: Reply to your notice dated ' + (fdate(o.theirDate) || B) + ' on behalf of ' + X('client') + '.');
      P('Under instructions from my client, I reply as follows. Every statement in your notice is denied except what is specifically admitted below.');
      L(rows(o.points).map(function (r) { return r[0]; }).concat(rows(o.points).length ? [] : [B]));
      P('My client therefore owes nothing and calls upon you to withdraw the notice. Any proceedings will be defended at your risk as to costs.');
      b.push(['sign', [X('advocate') + ', Advocate']]);
    } else if (k === 'vakalat') {
      b.push(['title', 'VAKALATNAMA']);
      P('In the court of ' + X('court') + '<br>' + X('caseNo') + '<br>' + X('parties'));
      P('I / We, ' + X('client') + ', the ' + X('side') + ' in the above case, appoint ' + X('advocate') + ', Advocate (Enrolment no. ' + X('enrol') + '), to appear, plead and act for me / us in the above case and in all connected proceedings, to file and receive papers, to deposit and withdraw money, to compromise with my / our consent, and to do all acts needed. I / We agree to ratify all acts done by the advocate in this case.');
      P('Signed on ' + dt + '.');
      b.push(['sign', ['Signature of the client', 'Accepted: ' + X('advocate') + ', Advocate']]);
      b.push(['note', 'Most courts and bar associations prescribe their own vakalatnama form and an advocates\' welfare stamp: use that form where it exists.']);
    } else if (k === 'affidavit') {
      b.push(['title', 'AFFIDAVIT']);
      P('I, ' + X('deponent') + ', son / daughter / wife of ' + X('father') + ', aged ' + (n(o.age) || B) + ' years, residing at ' + X('address') + ', do hereby solemnly affirm and state as under:');
      L(rows(o.statements).map(function (r) { return r[0]; }).concat(rows(o.statements).length ? [] : [B]));
      b.push(['sign', ['Deponent']]);
      H('Verification');
      P('Verified at ' + X('place') + ' on ' + dt + ' that the contents of this affidavit are true and correct to my knowledge and belief, nothing material has been concealed and no part of it is false.');
      b.push(['sign', ['Deponent']]);
      b.push(['note', 'An affidavit is sworn before a notary, oath commissioner or magistrate. Stamp paper value depends on the state and the purpose. A false statement on oath is an offence.']);
    } else if (k === 'gstreply' || k === 'itreply') {
      var g = k === 'gstreply';
      b.push(['title', g ? 'REPLY TO SHOW CAUSE NOTICE' : 'REPLY TO NOTICE']);
      P('To<br>' + X('officer'));
      P('Sub: Reply to ' + (g ? 'show cause notice' : 'notice') + ' reference ' + X('refNo') + ' dated ' + (fdate(o.refDate) || B) + (g ? ' for the period ' + X('period') + (n(o.demand) ? ', proposing a demand of Rs ' + money(o.demand) : '') : ' under section ' + X('section') + ' for the tax year ' + X('year')) + '.');
      P('From: ' + X('taxpayer') + (g ? ', GSTIN ' + X('gstin') : ', PAN ' + X('pan')));
      P('With reference to the above, we submit as follows:');
      L(rows(o.points).map(function (r) { return r[0] + (r[1] ? ' (Annexure ' + r[1] + ')' : ''); }).concat(rows(o.points).length ? [] : [B]).concat(['We request that the proposed ' + (g ? 'demand' : 'addition') + ' be dropped' + (g ? '' : ' and the proceedings closed') + '.']));
      if (g) P('We ' + (/^y/i.test(o.hearing || '') ? 'request a personal hearing before any order is passed.' : 'reserve the right to be heard in person before any order is passed.'));
      P('We shall be glad to give any further information or documents needed.');
      b.push(['sign', ['For ' + X('taxpayer') + ' (Authorised signatory)']]);
      b.push(['note', g ? 'A reply to a show cause notice is filed online in Form GST DRC-06 with the documents relied upon; check the time limit given in the notice. Read the notice and the law carefully: a weak reply can lead to an order without further hearing.' : 'Replies to income-tax notices are filed on the e-filing portal (e-Proceedings) within the time given in the notice.']);
    }
    return b;
  }
  /* rupees in words (for the loan agreement), Indian system */
  var O = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'], TN = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  function two(x) { return x < 20 ? O[x] : TN[Math.floor(x / 10)] + (x % 10 ? ' ' + O[x % 10] : ''); }
  function three(x) { return (x >= 100 ? O[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' : '') : '') + (x % 100 ? two(x % 100) : ''); }
  function inWords(a) { var x = Math.floor(n(a)), p = []; if (!x) return 'Rupees Zero Only';
    [[1e7, 'Crore'], [1e5, 'Lakh'], [1e3, 'Thousand']].forEach(function (u) { var q = Math.floor(x / u[0]); if (q) { p.push((q >= 100 ? three(q) : two(q)) + ' ' + u[1]); x %= u[0]; } });
    if (x) p.push(three(x)); return 'Rupees ' + p.join(' ') + ' Only'; }
  function text(blocks) {
    return blocks.map(function (b) {
      if (b[0] === 'title') return b[1] + '\n';
      if (b[0] === 'ol') return b[1].map(function (x, i) { return (i + 1) + '. ' + x; }).join('\n');
      if (b[0] === 'sign') return '\n' + b[1].map(function (x) { return '__________________\n' + x; }).join('\n\n');
      if (b[0] === 'table') return b[1].map(function (r) { return r.join(' | '); }).join('\n');
      if (b[0] === 'note') return 'Note: ' + b[1];
      return String(b[1]).replace(/<br>/g, '\n');
    }).join('\n\n');
  }
  var API = { TPL: TPL, render: render, text: text, rows: rows, inWords: inWords, fdate: fdate };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.NSDraft = API;
})(this);
