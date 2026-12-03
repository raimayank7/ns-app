/* NSDueExt: due dates changed by the government (gov-data, 3 Dec 2026). Pure data + look-ups, no screen.
   Used by gst-calendar (gstcal.js shows the changed date and the notice) and its page /due-date-changes/ (scripts/make_dueext_page.py).
   Every entry was read in the notice itself (files kept in gov-data-src/inbox/D/central-tax and inbox/E):
   code = the gstcal.js item, per = tax period ('yyyy-mm', the month, or the last month of the quarter), to = the new last day,
   states = only these GST state codes (none = everyone), place = a narrower group the calendar cannot know (then the date is not moved,
   the note is shown to that state only). TO ADD: read the new CBIC / CBDT notice, add one line, run scripts/make_dueext_page.py.
   Designed & Developed by: Nivesh Sahayak (https://www.niveshsahayak.in/) */
(function (G) {
  'use strict';
  var G1 = ['22', '23', '24', '27', '29', '30', '32', '33', '36', '37', '26', '34', '35', '31'];   /* 02/2025 table, row 1 */
  var G2 = ['02', '03', '05', '06', '08', '09', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20', '21', '01', '38', '04', '07'];   /* row 2 */
  var EXT = [
    { code: 'gstr1', per: '2024-12', to: '2025-01-13', no: '01/2025-Central Tax', on: '2025-01-10', what: 'GSTR-1 for December 2024 (monthly filers)' },
    { code: 'gstr1q', per: '2024-12', to: '2025-01-15', no: '01/2025-Central Tax', on: '2025-01-10', what: 'GSTR-1 for October to December 2024 (quarterly filers)' },
    { code: 'gstr3b', per: '2024-12', to: '2025-01-22', no: '02/2025-Central Tax', on: '2025-01-10', what: 'GSTR-3B for December 2024 (monthly filers)' },
    { code: 'gstr3bq', per: '2024-12', to: '2025-01-24', states: G1, no: '02/2025-Central Tax', on: '2025-01-10', what: 'GSTR-3B for October to December 2024 (quarterly filers, states that file by the 22nd)' },
    { code: 'gstr3bq', per: '2024-12', to: '2025-01-26', states: G2, no: '02/2025-Central Tax', on: '2025-01-10', what: 'GSTR-3B for October to December 2024 (quarterly filers, states that file by the 24th)' },
    { code: 'gstr5', per: '2024-12', to: '2025-01-15', no: '03/2025-Central Tax', on: '2025-01-10', what: 'GSTR-5 (non-resident taxable person) for December 2024' },
    { code: 'gstr6', per: '2024-12', to: '2025-01-15', no: '04/2025-Central Tax', on: '2025-01-10', what: 'GSTR-6 (input service distributor) for December 2024' },
    { code: 'gstr7', per: '2024-12', to: '2025-01-12', no: '05/2025-Central Tax', on: '2025-01-10', what: 'GSTR-7 (GST TDS) for December 2024' },
    { code: 'gstr8', per: '2024-12', to: '2025-01-12', no: '06/2025-Central Tax', on: '2025-01-10', what: 'GSTR-8 (e-commerce operator TCS) for December 2024' },
    { code: 'gstr3b', per: '2025-07', to: '2025-08-27', states: ['27'], place: 'Mumbai (City), Mumbai (Suburban), Thane, Raigad and Palghar districts only', no: '12/2025-Central Tax', on: '2025-08-20', what: 'GSTR-3B for July 2025 (monthly filers in Mumbai, Thane, Raigad and Palghar districts)' },
    { code: 'gstr3b', per: '2025-09', to: '2025-10-25', no: '17/2025-Central Tax', on: '2025-10-18', what: 'GSTR-3B for September 2025 (monthly filers)' },
    { code: 'gstr3bq', per: '2025-09', to: '2025-10-25', no: '17/2025-Central Tax', on: '2025-10-18', what: 'GSTR-3B for July to September 2025 (quarterly filers)' },
    { code: 'gstr3b', per: '2026-03', to: '2026-04-21', no: '01/2026-Central Tax', on: '2026-04-21', what: 'GSTR-3B for March 2026 (monthly filers)' },
    { code: 'itaudit', per: '2026-03', to: '2026-10-21', no: 'CBDT Circular 07/2026', on: '2026-09-28', what: 'Tax audit report for Assessment Year 2026-27 (previous year 2025-26)' },
    { code: 'itraudit', per: '2026-03', to: '2026-11-21', no: 'CBDT Circular 07/2026', on: '2026-09-28', what: 'Income tax return of audit cases for Assessment Year 2026-27, from 31 Oct 2026' },
    { code: 'tdscert', per: '2025-12', to: '2026-03-31', no: 'CBDT Circular 02/2026', on: '2026-03-01', what: 'TDS certificates (section 203) for the quarter ending 31 Dec 2025' }
  ];
  /* standing rules that change whether a return is due at all (shown as a note on that item) */
  var RULES = { gstr9: { no: '15/2025-Central Tax', on: '2025-09-17', text: 'Not needed for a year in which your aggregate turnover was up to Rs 2 crore (Notification 15/2025-Central Tax).' } };
  var SEEN = '2026-12-03';
  /* the change for this item, period and state, or null */
  function find(code, per, state) {
    for (var i = 0; i < EXT.length; i++) { var e = EXT[i]; if (e.code === code && e.per === per && (!e.states || e.states.indexOf(state) >= 0)) return e; }
    return null;
  }
  function list() { return EXT.slice().sort(function (a, b) { return b.on.localeCompare(a.on) || a.code.localeCompare(b.code); }); }
  var API = { EXT: EXT, RULES: RULES, SEEN: SEEN, find: find, list: list };
  G.NSDueExt = API;
  if (typeof module === 'object' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
