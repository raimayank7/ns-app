/* NSMinWage: the lowest unskilled minimum wage we know per state, for a warning on salary slips (gov-data, 3 Dec 2026). Pure data.
   A FLOOR only: pay below it is below the minimum wage for every employment and zone in that state's order we read; pay above it
   says nothing (skilled workers, other employments and zones have higher rates). Figures come from ShareYourGroup's minimum
   wage pages (syg-sites sites/minwage/states*.py), each read from the state's own notification; monthly = the order's monthly
   rate, or its daily rate x 26 where the order gives only a day rate (marked d). Values are basic + VDA / special allowance.
   States not listed: not read yet (no warning). TO UPDATE each April and October: change the line, its date and its source.
   Designed & Developed by: Nivesh Sahayak (https://www.niveshsahayak.in/) */
(function (G) {
  'use strict';
  /* GST state code: [from, lowest unskilled Rs a month, 'm' or 'd' (daily x 26), what it covers, ShareYourGroup page slug] */
  var MW = {
    '03': ['2026-05-01', 13486, 'm', 'all employments (agriculture has its own rates)', 'punjab-minimum-wages-from-1-may-2026'],
    '06': ['2026-04-01', 15220.71, 'm', 'all employments', 'haryana-minimum-wages-from-1-april-2026'],
    '07': ['2025-04-01', 18456, 'm', 'all scheduled employments', 'delhi-minimum-wages-from-1-april-2025'],
    '27': ['2026-07-01', 12600, 'm', 'the ten employments in the July-December 2026 notice we read, all zones', 'maharashtra-minimum-wages-july-to-december-2026'],
    '09': ['2026-10-01', 12530.25, 'm', 'all three district categories', 'uttar-pradesh-minimum-wages-october-2026-to-march-2027'],
    '19': ['2026-07-01', 9758, 'm', 'the 31 scheduled employments, both zones', 'west-bengal-minimum-wages-july-to-december-2026'],
    '20': ['2026-10-01', 12337, 'm', 'all three zones', 'jharkhand-minimum-wages-from-1-october-2026'],
    '10': ['2026-10-01', 11518, 'd', 'Schedule II rates (Rs 443 a day)', 'bihar-minimum-wages-from-1-october-2026'],
    '36': ['2026-06-01', 14000, 'm', 'all three zones', 'telangana-minimum-wages-from-1-june-2026'],
    '17': ['2026-10-01', 14664, 'd', 'Rs 564 a day with VDA', 'meghalaya-minimum-wages-from-1-october-2026'],
    '26': ['2026-10-01', 13351, 'd', 'Rs 513.50 a day with special allowance', 'dadra-nagar-haveli-daman-diu-minimum-wages-october-2026'],
    '21': ['2026-10-01', 12428, 'd', 'Rs 478 a day with VDA', 'odisha-minimum-wages-from-1-october-2026'],
    '02': ['2025-04-01', 12750, 'm', 'agriculture and road and building construction only', 'himachal-pradesh-minimum-wages-from-1-april-2025']
  };
  var SEEN = '2026-12-03', PAGE = 'https://kaise.shareyourgroup.com/minwage/';
  function of(state) { var x = MW[state]; return x ? { from: x[0], floor: x[1], daily: x[2] === 'd', covers: x[3], url: PAGE + x[4] + '/' } : null; }
  /* full-month pay below the floor? gross for the days paid, scaled up to the whole month when fewer days were paid */
  function check(state, gross, days, paid) {
    var x = of(state); if (!x || !(gross > 0)) return null;
    var full = +days > 0 && +paid > 0 && +paid < +days ? gross * +days / +paid : gross;
    return full < x.floor ? Object.assign({ full: Math.round(full) }, x) : null;
  }
  var API = { MW: MW, SEEN: SEEN, of: of, check: check };
  G.NSMinWage = API;
  if (typeof module === 'object' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
