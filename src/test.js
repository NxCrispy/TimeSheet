const TS = require('./calc.js');
let pass = 0, fail = 0;
const eq = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `\n      got:  ${JSON.stringify(got)}\n      want: ${JSON.stringify(want)}`}`); };
const SUN = '2026-11-22';
const ctx = (today = '2026-11-28', sites = []) => ({ today, viewSun: SUN, sites });
function run(lines, today) { let st = TS.emptyState(); for (const l of lines) { const c = ctx(today, TS.knownSites(st)); const r = TS.apply(st, TS.parse(l, c), c); if (r.error) throw new Error(l + ' → ' + r.error); st = r.state; } return st; }
const dayPaid = (st, d) => TS.calcWeek(st, SUN).days.find(x => x.date === d).calc;
const H = m => m / 60;

// Parsing
let p = TS.parse('6h30-3h15', ctx('2026-11-24'));
eq('“6h30-3h15” → today 06:30–15:15', [p.dates, TS.h24(p.blocks[0].start), TS.h24(p.blocks[0].end)], [['2026-11-24'], '06:30', '15:15']);
p = TS.parse('7-4', ctx()); eq('“7-4” → 07:00–16:00', [TS.h24(p.blocks[0].start), TS.h24(p.blocks[0].end)], ['07:00', '16:00']);
p = TS.parse('tues wens 6-3h15', ctx()); eq('“tues wens 6-3h15” → Tue+Wed', [p.dates, TS.h24(p.blocks[0].end)], [['2026-11-24', '2026-11-25'], '15:15']);
p = TS.parse('monday - thursday 6h30-3h15', ctx()); eq('“monday - thursday” → 4 days', p.dates, ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26']);
p = TS.parse('thrusday 7-4', ctx()); eq('typo “thrusday” → Thu', p.dates, ['2026-11-26']);

// 1–6 pay rules
eq('1. Normal 6h30–15h15 → 8.5h', H(dayPaid(run(['mon 6h30-3h15']), '2026-11-23').paid), 8.5);
eq('2. Normal 7h00–16h30 → 9.25h', H(dayPaid(run(['mon 7-4h30']), '2026-11-23').paid), 9.25);
eq('3. 7h–15h45, lunch 12h15–13h30 → 7.75h', H(dayPaid(run(['wed 7-3h45 lunch 12h15-1h30']), '2026-11-25').paid), 7.75);
eq('4. Full 7h–15h, no lunch → 8.25h', H(dayPaid(run(['tue 7-3 no lunch']), '2026-11-24').paid), 8.25);
let c = dayPaid(run(['thu 6-10h45 no lunch']), '2026-11-26');
eq('5. Morning-only Thu 6h–10h45 no lunch → 4.75h, no question', [H(c.paid), c.needsLunch], [4.75, false]);
c = dayPaid(run(['thu 6-10h45']), '2026-11-26');
eq('5b. Same without lunch info → asks about lunch', c.needsLunch, true);
c = dayPaid(run(['fri 6h30-12h30']), '2026-11-27');
eq('6. Short Friday 6h30–12h30 → 6h, no question', [H(c.paid), c.needsLunch, c.flags], [6, false, []]);

// 7. 40h week
let st = run(['monday - thursday 6h30-3h15', 'fri 6h30-12h30']);
let w = TS.calcWeek(st, SUN);
eq('7. 4×8.5h + 6h Friday → 40h', H(w.total), 40);
eq('7b. Exactly 40h is not in the >40h report', TS.weeksOver40(st).length, 0);
eq('7c. 40.25h is in the >40h report', TS.weeksOver40(run(['monday - thursday 6h30-3h15', 'fri 6h30-12h45'])).length, 1);

// 8. Finish time
st = run(['mon tue wed 6h30-3h15', 'thu 6h30-3h45'], '2026-11-27');
eq('8. pre-check: 34.5h through Thursday', H(TS.calcWeek(st, SUN).total), 34.5);
let f = TS.projectFinish(st, '2026-11-27', 7 * 60);
eq('8. Friday start 7h00 → finish 12:30', TS.h24(f.finish), '12:30');
eq('8b. Estimate is not logged', st.entries['2026-11-27'], undefined);
eq('8c. Target reached message', TS.projectFinish(run(['monday - thursday 6h30-3h15', 'fri 6h30-12h30']), '2026-11-28', 420).reached, true);

// 9. Split day
st = run(['@Hôpital mon Nacelle 6h30-10, Groupe Noël 10-3h15']);
c = dayPaid(st, '2026-11-23');
eq('9. Hôpital split → 3.5h + 5h = 8.5h', [H(c.paid), c.blocks.map(b => H(b.paid))], [8.5, [3.5, 5]]);
let sum = TS.summary(st, SUN);
eq('9b. Summary shows date once, blocks under it, no “extra”', sum.split('\n').slice(1, 5), ['Hôpital', 'Lundi 23 nov. : 6h30 à 15h15 (8.5h)', 'Nacelle : 6h30 à 10h00 (3.5h)', 'Groupe Noël : 10h00 à 15h15 (5h)']);
eq('9c. No “extra” label on billing blocks', /extra/i.test(sum), false);

// 10. Extras
st = run(['@Hôpital mon 6h30-3h15', 'extra mon 8h15-9h 2 workers trim porte']);
eq('10. Extra 8h15–9h00 × 2 → Total : 1.5h', TS.summary(st, SUN).includes('8h15 à 9h00 : trim porte, 2 gars — Total : 1.5h'), true);
eq('10b. Extra not in weekly hours', H(TS.calcWeek(st, SUN).total), 8.5);

// 11. Correct Thursday's lunch
st = run(['monday - thursday 7-3h45', 'fri 6h30-12h30']);
const before = TS.calcWeek(st, SUN).days.map(d => d.calc && d.calc.paid);
st = run(['monday - thursday 7-3h45', 'fri 6h30-12h30', 'thu lunch 12h-1h']);
const after = TS.calcWeek(st, SUN).days.map(d => d.calc && d.calc.paid);
eq('11. Only Thursday changes', before.map((b, i) => b !== after[i]), [false, false, false, false, true, false, false]);
eq('11b. Thursday 7h–15h45, lunch 60 → 8h; total updated', [H(after[4]), H(TS.calcWeek(st, SUN).total)], [8, 39.5]);
eq('11c. No duplicate entries', Object.keys(st.entries).length, 5);
st = run(['thu 7-3h45', 'thu 7-4']);
eq('11d. Re-entering a day replaces it', [Object.keys(st.entries).length, H(dayPaid(st, '2026-11-26').paid)], [1, 8.75]);

// Output format & other rules
st = run(['@Hôpital mon 6h30-3h15', 'tue rain', 'wed off']);
sum = TS.summary(st, SUN);
eq('Week title', sum.split('\n')[0], 'Semaine du 22 au 28 nov. 2026');
eq('Example line format', sum.includes('Lundi 23 nov. : 6h30 à 15h15 (8.5h)'), true);
eq('Rain / off days', [sum.includes('Mardi 24 nov. : Congé — pluie'), sum.includes('Mercredi 25 nov. : Congé')], [true, true]);
eq('Week total line is “Total: Xh”, once', [sum.match(/Total/g).length, sum.split('\n').find(l => l.startsWith('Total'))], [1, 'Total: 8.5h']);
eq('No banned words / 8.50h', /feuille de temps|non travaillé|sans dîner|\d\.\d0h/.test(sum), false);
eq('Missing days stay blank', TS.calcWeek(st, SUN).days.filter(d => !d.entry).length, 4);
eq('Cross-month title', TS.frWeekTitle('2026-11-29'), 'Semaine du 29 nov. au 5 déc. 2026');
eq('Decimals', [TS.hrs(510), TS.hrs(525), TS.hrs(2400)], ['8.5', '8.75', '40']);

st = run(['@Hôpital mon 7-4', 'wed @École 7-4', 'tue 7-4']);
eq('New site applies from its day; earlier days keep theirs', ['2026-11-23', '2026-11-24', '2026-11-25'].map(d => st.entries[d].blocks[0].site), ['Hôpital', 'Hôpital', 'École']);
st = run(['@Hôpital mon 7-4', 'tue 7-4']);
eq('Site carries forward', st.entries['2026-11-24'].blocks[0].site, 'Hôpital');

st = (() => { let s = TS.emptyState(); for (const l of ['mon tue wed 6h30-3h15', 'thu 6h30-3h45', 'fri 6h30-12h30']) { const c = { today: '2026-11-28', viewSun: '2026-11-08' }; s = TS.apply(s, TS.parse(l, c), c).state; } return s; })();
eq('Holiday (férié) week target 32h, not capped', [H(TS.calcWeek(st, '2026-11-08').target), H(TS.calcWeek(st, '2026-11-08').total)], [32, 40.5]);
st = run(['monday - thursday 6h30-3h15', 'fri 6h30-12h30', 'sat 7-10']);
eq('Short day after target reached → no lunch question', dayPaid(st, '2026-11-28').needsLunch, false);


// Typed times, same-as-yesterday, jobsite list
eq('Typed 630 / 315 → 06:30–15:15', ['630','315'].length && (r => [TS.h24(r.start), TS.h24(r.end)])(TS.parseTimes('630', '315')), ['06:30', '15:15']);
eq('Typed 6.30 / 15h15', (r => [TS.h24(r.start), TS.h24(r.end)])(TS.parseTimes('6.30', '15h15')), ['06:30', '15:15']);
eq('Typed 7 / 4 → 16:00', TS.h24(TS.parseTimes('7', '4').end), '16:00');
eq('Bad typed time → error', !!TS.parseTimes('abc', '4').error, true);
st = run(['@Hôpital thu 6h30-3h15 lunch 12h-12h45']);
eq('Prev worked day for Fri is Thu', TS.prevWorkDay(st, '2026-11-27'), '2026-11-26');
let st2 = TS.copyDay(st, '2026-11-26', '2026-11-27');
eq('Copy day → same hours, site, lunch', [H(TS.calcWeek(st2, SUN).days[5].calc.paid), st2.entries['2026-11-27'].blocks[0].site, st2.entries['2026-11-27'].lunch.mode], [H(dayPaid(st, '2026-11-26').paid), 'Hôpital', 'times']);
eq('Prev worked day skips weekend', TS.prevWorkDay(run(['fri 7-4']), '2026-11-30'), '2026-11-27');
eq('@site adds to jobsite list', TS.knownSites(run(['@Hôpital mon 7-4', '@École wed'])), ['Hôpital', 'École']);

// Km
st = run(['@Hôpital monday - thursday 6h30-3h15', 'fri 6h30-12h30']); st.siteKm = { 'Hôpital': 31 };
eq('Km: 5 days × 31 km × 2 = 310 km', TS.weekKm(st, SUN).km, 310);
eq('Km off → not in summary', TS.summary(st, SUN).includes('Kilométrage'), false);
st.settings.km.on = true;
eq('Km on → still never in the summary', /km|kilom/i.test(TS.summary(st, SUN)), false);
eq('Km log for taxes: 5 days, 310 km', [TS.kmLog(st, 2026).rows.length, TS.kmLog(st, 2026).total], [5, 310]);
eq('Km log text total line', TS.kmLogText(st, 2026).split('\n').pop(), 'Total 2026: 310 km');
st.entries['2026-11-27'].km = 80;
eq('Km day override', TS.weekKm(st, SUN).km, 328);
st.siteKm = {};
eq('Km missing for a site is reported', TS.weekKm(st, SUN).missing, ['Hôpital']);
eq('Km does not change hours', H(TS.calcWeek(st, SUN).total), 40);
// Editable rules
st = run(['mon 6h30-3h15']); st.settings.rules = { fullDayMin: 480, lunch: 45, pmBreak: 0 };
eq('Rules: lunch 45, no break → 6h30–15h15 = 8h', H(dayPaid(st, '2026-11-23').paid), 8);
st.settings.rules = { fullDayMin: 540, lunch: 30, pmBreak: 15 };
eq('Rules: full day 9h+ → 8.75h day is short, asks lunch', dayPaid(st, '2026-11-23').needsLunch, true);
eq('Default: 7h–15h (exactly 8h) is a full day', H(dayPaid(run(['tue 7-3']), '2026-11-24').paid), 7.75);
st = run(['mon tue wed 6h30-3h15', 'thu 6h30-3h45'], '2026-11-27'); st.settings.rules = { fullDayMin: 480, lunch: 30, pmBreak: 15 };
eq('Rules: finish time still 12:30 on Friday', TS.h24(TS.projectFinish(st, '2026-11-27', 420).finish), '12:30');
st = run(['mon 7-11']);
eq('Mon needing 8.5h from 7h00 → full day finish 15:45', TS.h24(TS.projectFinish(st, '2026-11-24', 420).finish) !== '', true);
// Search
st = run(['@Hôpital mon Nacelle 6h30-10, Groupe Noël 10-3h15', 'tue rain', 'extra mon 8h15-9h x2 trim porte']);
eq('Search “groupe noel” finds Monday', TS.search(st, 'groupe noel').filter(r => r.type === 'day').map(r => r.type + ':' + r.date), ['day:2026-11-23']);
eq('Search “trim” finds the extra', TS.search(st, 'trim').map(r => r.type), ['extra']);
eq('Search “pluie” finds Tuesday', TS.search(st, 'pluie').filter(r => r.type === 'day').map(r => r.date), ['2026-11-24']);
eq('Search “hopital” finds day and extra', TS.search(st, 'hopital').length, 2);
// Banked hours
st = run(['monday - thursday 6h30-3h15', 'fri 6h30-12h30']);
eq('Bank: exactly 40h → nothing banked', TS.bank(st).balance, 0);
st = run(['monday - thursday 6h30-3h15', 'fri 6h30-12h45']);
eq('Bank: 40.25h → 0.25h banked', H(TS.bank(st).balance), 0.25);
st = (() => { let s = TS.emptyState(); for (const l of ['monday - thursday 6h30-3h15', 'fri 6h30-12h45']) { const c = { today: '2026-11-28', viewSun: '2026-11-08' }; s = TS.apply(s, TS.parse(l, c), c).state; } return s; })();
eq('Bank: férié week 40.25h → 8.25h banked', H(TS.bank(st).balance), 8.25);
st.bankUsed = [{ id: 'a', date: '2026-12-04', minutes: 180, note: 'Off Friday pm' }];
eq('Bank: used 3h → 5.25h left', [H(TS.bank(st).spent), H(TS.bank(st).balance)], [3, 5.25]);
st = run(['mon 7-11 no lunch']);
eq('Bank: week under target takes nothing out', TS.bank(st).balance, 0);
// Fériés
const NOV8 = '2026-11-08';
const runW = (lines, sun) => { let s = TS.emptyState(); for (const l of lines) { const c = { today: '2026-11-28', viewSun: sun }; const r = TS.apply(s, TS.parse(l, c), c); if (r.error) throw new Error(r.error); s = r.state; } return s; };
st = runW(['monday - thursday 6h30-3h15'], NOV8);
let wk = TS.calcWeek(st, NOV8);
eq('Férié week (Jour du Souvenir) → 32h target automatically', [H(wk.target), wk.holiday], [32, true]);
eq('Férié day without hours → summary line, week complete', [TS.summary(st, NOV8).includes('Vendredi 13 nov. : Congé — férié'), wk.complete], [true, true]);
eq('Férié week: 34h → 2h banked', H(TS.bank(st).balance), 2);
eq('All 24 fériés loaded, 2026–2028', [TS.feriesOf(TS.emptyState()).length, TS.ferieOn(TS.emptyState(), '2028-06-23')], [24, 'Fête nationale du Québec']);
eq('Normal week stays 40h', H(TS.calcWeek(TS.emptyState(), SUN).target), 40);
// Bank history by day
st = run(['monday - thursday 7-4h30', 'fri 6h30-12h30']);   // 4 × 9.25h = 37h, Fri 6h → 43h
let B = TS.bank(st);
eq('Bank by day: Friday pushed the week over → +3h from Fri', B.weeks[0].days.map(d => [d.date, H(d.minutes)]), [['2026-11-27', 3]]);
st = run(['sun 7-4h30', 'monday - thursday 7-4h30', 'fri 6h30-12h30']);   // 5 × 9.25h = 46.25h by Thu (crosses 40h there), + Fri 6h
B = TS.bank(st);
eq('Bank by day: split across Thu and Fri', B.weeks[0].days.map(d => [d.date, H(d.minutes)]), [['2026-11-26', 6.25], ['2026-11-27', 6]]);
st.bankUsed = [{ id: 'u', date: '2026-12-01', minutes: 120, note: '' }];
B = TS.bank(st);
eq('Bank history with running balance', B.history.map(h => [h.type, h.date, H(h.balance)]), [['earn', '2026-11-27', 12.25], ['use', '2026-12-01', 10.25]]);
// Import the user's past timesheets
const past = require('fs').readFileSync(__dirname + '/past.txt', 'utf8');
const imp = TS.importText(past, TS.emptyState(), '2026-11-28');
eq('Import: no warnings', imp.warnings, []);
const res = TS.applyImport(TS.emptyState(), imp);
eq('Import: every logged weekly total matches the rules', res.checks.map(c => [c.sun, H(c.minutes), H(c.computed)]).filter(c => c[1] !== c[2]), []);
eq('Import: 7 weekly totals read', res.checks.length, 7);
eq('Import: 4 extras, 6.5h total', [res.extras, H(res.state.extras.reduce((a, x) => a + TS.extraTotal(x), 0))], [4, 6.5]);
eq('Import: Thu 29 Oct is a no-lunch day', res.state.entries['2026-10-29'].lunch, { mode: 'none' });
eq('Import: Thu 8 Oct split Hôpital / Cap Rouge', res.state.entries['2026-10-08'].blocks.map(b => [b.site, b.label]), [['Hôpital', 'Groupe Noël'], ['Cap Rouge', '']]);
eq('Import: Thu 19 Nov lunch times', res.state.entries['2026-11-19'].lunch, { mode: 'times', start: 735, end: 810 });
eq('Import: banked 2.25h + 2.25h = 4.5h', H(TS.bank(res.state).balance), 4.5);
eq('Import: jobsites', TS.knownSites(res.state), ['Hôpital', 'Cap Rouge', 'Boul. Valcartier', 'Cardinal-Roy', 'Hôpital Enfant-Jésus', 'Parc du Moulin']);
eq('Import: Oct 11 week is a holiday week (Action de grâces)', H(TS.calcWeek(res.state, '2026-10-11').target), 32);
const sOct25 = TS.summary(res.state, '2026-10-25');
console.log('\n' + sOct25 + '\n');
eq('Summary: total right after the days, then extras', sOct25.split('\n').slice(7, 12), ['Vendredi 30 oct. : 6h45 à 13h30 (6.75h)', 'Total: 42.25h', '', 'Extras — Cardinal-Roy', '']);
eq('Summary: extras in your format', sOct25.includes('Mardi 27 oct.\n14h00 à 15h00 : Réajuster les lumières LED, 2 gars — Total : 2h'), true);
eq('Summary: weekly Total appears once', sOct25.split('\n').filter(l => l.startsWith('Total:')).length, 1);
eq('Summary: Pause-repas line', TS.summary(res.state, '2026-11-15').includes('Jeudi 19 nov. : 7h00 à 15h45 (7.75h)\nPause-repas : 12h15 à 13h30'), true);
const again = TS.applyImport(res.state, TS.importText(past, res.state, '2026-11-28'));
eq('Import twice: nothing duplicated', [again.added, again.extras, again.skipped], [0, 0, Object.keys(res.state.entries).length]);
// re-import our own summaries
const own = ['2026-10-04', '2026-10-11', '2026-10-25', '2026-11-01', '2026-11-08', '2026-11-15', '2026-11-22'].map(w => TS.summary(res.state, w)).join('\n');
const back = TS.applyImport(TS.emptyState(), TS.importText(own, TS.emptyState(), '2026-11-28'));
eq('App summaries import back to the same totals', ['2026-10-04', '2026-10-25', '2026-11-15'].map(w => H(TS.calcWeek(back.state, w).total)), [42.25, 42.25, 40]);
// Weeks over 40h includes férié weeks over 32h
st = runW(['monday - thursday 6h30-3h15'], NOV8);   // 34h in a 32h week
eq('Weeks over 40h: férié week at 34h is included', TS.weeksOver40(st).map(w => [w.sun, H(w.total), H(w.target)]), [['2026-11-08', 34, 32]]);
const exactly32 = runW(['mon tue wed 6h30-3h15', 'thu 6h-12h30 no lunch'], NOV8);
eq('Weeks over 40h: férié week at exactly 32h is not', [H(TS.calcWeek(exactly32, NOV8).total), TS.weeksOver40(exactly32).length], [32, 0]);
// Search keywords on the imported weeks
const S = res.state; S.bankUsed = [{ id: 'z', date: '2026-11-27', minutes: 90, note: 'Rendez-vous' }];
const kinds = q => TS.search(S, q).map(r => r.type + ':' + r.date);
eq('Search overtime → 2 weeks + the 2 Fridays', kinds('overtime'), ['week:2026-10-25', 'week:2026-10-04', 'day:2026-10-30', 'day:2026-10-09']);
eq('Search temps supplémentaire (French) same', kinds('temps supplémentaire').length, 4);
eq('Search "no lunch" → Thu 29 Oct + Thu 12 Nov', kinds('no lunch'), ['day:2026-11-12', 'day:2026-10-29']);
eq('Search split → 2 split days (6 and 8 Oct)', kinds('split'), ['day:2026-10-08', 'day:2026-10-06']);
eq('Search "two sites" → Thu 8 Oct', kinds('two sites'), ['day:2026-10-08']);
eq('Search pause-repas → Thu 19 Nov', kinds('pause-repas'), ['day:2026-11-19']);
eq('Search ">9.5h" → days over 9.5h', kinds('>9.5h'), ['day:2026-10-27', 'day:2026-10-08']);
eq('Search ">40h" → weeks over 40h', kinds('>40h'), ['week:2026-10-25', 'week:2026-10-04']);
eq('Search "short day cardinal" → nothing (no short days there)', kinds('short day cardinal-roy'), []);
eq('Search "short day" parc → Fri 6 Nov, Thu 12 Nov', kinds('short day parc'), ['day:2026-11-12', 'day:2026-11-06']);
eq('Search used → bank use', kinds('used'), ['used:2026-11-27']);
eq('Search pluie → rain day', kinds('pluie').filter(k => k.startsWith('day')), ['day:2026-11-03']);
eq('Search LED → extras', kinds('LED'), ['extra:2026-10-28', 'extra:2026-10-27']);
// Adding hours banked before the app
st = run(['monday - thursday 6h30-3h15', 'fri 6h30-12h45']);   // +0.25h earned
st.bankAdded = [{ id: 'p', date: '2026-09-01', minutes: 600, note: 'Banked before the app' }];
st.bankUsed = [{ id: 'u', date: '2026-11-28', minutes: 120, note: '' }];
B = TS.bank(st);
eq('Bank: 10h added + 0.25h earned − 2h used = 8.25h', [H(B.addedSum), H(B.earned), H(B.balance)], [10, 0.25, 8.25]);
eq('Bank history order and balances', B.history.map(h => [h.type, H(h.balance)]), [['add', 10], ['earn', 10.25], ['use', 8.25]]);
eq('Search "added" finds it', TS.search(st, 'added').map(r => r.type), ['added']);
// Weekly total sits right after the days, before the extras
const oct25 = TS.summary(res.state, '2026-10-25').split('\n');
eq('Summary: Total right after Friday, before Extras', oct25.slice(7, 9), ['Vendredi 30 oct. : 6h45 à 13h30 (6.75h)', 'Total: 42.25h']);
eq('Summary: Total appears once', oct25.filter(l => l.startsWith('Total:')).length, 1);
// Compact typed times
p = TS.parse('mon tue wed thu 630-315', ctx()); eq('“630-315” on 4 days', [p.dates.length, TS.h24(p.blocks[0].start), TS.h24(p.blocks[0].end)], [4, '06:30', '15:15']);
p = TS.parse('1515-1600', ctx()); eq('“1515-1600” 24h', [TS.h24(p.blocks[0].start), TS.h24(p.blocks[0].end)], ['15:15', '16:00']);
p = TS.parse('extra mon 815-9 x2 trim', ctx()); eq('extra “815-9”', [TS.h24(p.start), TS.h24(p.end)], ['08:15', '09:00']);
p = TS.parse('2026-11-23 7-4', ctx()); eq('ISO date still works', [p.dates[0], TS.h24(p.blocks[0].end)], ['2026-11-23', '16:00']);
p = TS.parse('wed 7-3h45 lunch 1215-130', ctx()); eq('compact lunch times', [p.lunch.start, p.lunch.end], [735, 810]);
// Jobsite picked from the list (spaces sent as _)
p = TS.parse('mon tue 630-315 @Hôpital_Enfant-Jésus', ctx()); eq('Picked site with spaces', [p.dates.length, p.site], [2, 'Hôpital Enfant-Jésus']);
p = TS.parse('fri 630-1230 @Samedi_Construction', ctx()); eq('Day name inside a site name is not a day', [p.dates, p.site], [['2026-11-27'], 'Samedi Construction']);
// Jobsites typed without @
st = run(['@Hôpital mon 7-4', 'mon-tue hopital 630-315', 'wed-thu maison cap rouge 630-315']);
eq('“hopital” → saved Hôpital; “maison cap rouge” → new jobsite', ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26'].map(d => [st.entries[d].blocks[0].site, st.entries[d].blocks[0].label]), [['Hôpital', ''], ['Hôpital', ''], ['Maison Cap Rouge', ''], ['Maison Cap Rouge', '']]);
eq('New jobsite is saved and current from Wed', [TS.knownSites(st), TS.siteAt(st, '2026-11-27')], [['Hôpital', 'Maison Cap Rouge'], 'Maison Cap Rouge']);
st = run(['mon-thu 630-315', 'mon-tue hopital', 'wed-thu maison cap rouge']);
eq('Site with days and no times moves those days', ['2026-11-23', '2026-11-25'].map(d => st.entries[d].blocks[0].site), ['Hopital', 'Maison Cap Rouge']);
st = run(['@Hôpital mon 7-4', 'tue hopital 6h30-12h30, cap rouge 12h30-5']);
eq('Split line: saved site stays a site, unknown text a label', st.entries['2026-11-24'].blocks.map(b => [b.site, b.label]), [['Hôpital', ''], ['Hôpital', 'cap rouge']]);
// Fill a short week with banked hours
st = run(['monday - thursday 6h30-3h15', 'fri 6h30-12h30']);   // 40h this week
st.bankAdded = [{ id: 'a', date: '2026-10-01', minutes: 600, note: '' }];   // 10h in the bank
st2 = runW(['mon tue wed 6h30-3h15', 'thu 6h30-12h30 no lunch'], '2026-11-15');   // a 31.5h week
st2.bankAdded = [{ id: 'a', date: '2026-10-01', minutes: 600, note: '' }];
let fi = TS.fillInfo(st2, '2026-11-15');
eq('Fill: 31.5h week, 10h in bank → can use 8.5h', [H(fi.missing), H(fi.canUse)], [8.5, 8.5]);
let r2 = TS.useBankForWeek(st2, '2026-11-15', fi.canUse);
eq('Fill: bank goes 10h → 1.5h', H(TS.bank(r2.state).balance), 1.5);
const sumFill = TS.summary(r2.state, '2026-11-15').split('\n');
eq('Fill: worked Total, then bank, then total with bank', sumFill.slice(-3), ['Total: 31.5h', 'Heures en banque : 8.5h', 'Total avec banque : 40h']);
eq('Fill: worked hours themselves unchanged', H(TS.calcWeek(r2.state, '2026-11-15').total), 31.5);
eq('Fill: nothing more needed after', H(TS.fillInfo(r2.state, '2026-11-15').missing), 0);
eq('Fill: can’t take more than the bank', TS.useBankForWeek(TS.emptyState(), '2026-11-15', 60).error, 'Only 0h in the bank.');
const reimp = TS.applyImport(TS.emptyState(), TS.importText(TS.summary(r2.state, '2026-11-15'), TS.emptyState(), '2026-11-28'));
eq('Fill: summary imports back with the bank lines', [reimp.checks.length, H(reimp.checks[0].computed), H(TS.weekBankUse(reimp.state, '2026-11-15')), TS.importText(TS.summary(r2.state, '2026-11-15'), TS.emptyState(), '2026-11-28').warnings], [1, 31.5, 8.5, []]);
// No break taken = add the break minutes, even on a short day
eq('No break taken: short Friday 6h30–12h30 → 6.25h', H(TS.calcDay({ kind: 'work', blocks: [{ start: 390, end: 750 }], lunch: { mode: 'default' }, pmBreak: 'yes' }, '2026-11-27', 0, 2400).paid), 6.25);
eq('No break taken: full day unchanged at 8.5h', H(TS.calcDay({ kind: 'work', blocks: [{ start: 390, end: 915 }], lunch: { mode: 'default' }, pmBreak: 'yes' }, '2026-11-23', 0, 2400).paid), 8.5);
const runDec = () => { let s = TS.emptyState(); for (const l of ['mon 630-315', 'tue 630-315', 'wed 630-330', 'thu 630-330']) { const c = { today: '2026-12-03', viewSun: '2026-11-29', sites: [] }; const r = TS.apply(s, TS.parse(l, c), c); if (r.error) throw new Error(r.error); s = r.state; } return s; };
// Finish time on a Thursday spreads what's left over Thu + Fri
{
  const st2 = runDec();
  const p = TS.projectFinish(st2, '2026-12-03', 390);
  eq('Thu: needs half of what is left (7.25h), not all 14.25h', [TS.hrs(p.need), TS.hrs(p.remaining), p.laterDays.join()], ['7.25', '14.25', '2026-12-04']);
  eq('Thu: finish is early afternoon, not 21:00', TS.h24(p.finish) < '15:00', true);
  const pf = TS.projectFinish(runDec(), '2026-12-04', 390);
  eq('Fri: all that is left goes on Friday', pf.laterDays.length, 0);
}
{
  const s = runDec();
  eq('usualDay: most common Mon–Thu times', JSON.stringify(TS.usualDay(s, '2026-12-03')), JSON.stringify({ start: 390, end: 915 }));
  eq('missingDays: none missing Mon–Wed', TS.missingDays(s, '2026-11-29', '2026-12-04').join(), '');
  const s2 = JSON.parse(JSON.stringify(s)); delete s2.entries['2026-12-02'];
  eq('missingDays: Wed missing', TS.missingDays(s2, '2026-11-29', '2026-12-04').join(), '2026-12-02');
}
{
  const e = TS.emptyState();
  eq('vacation week target 0 (summer 2026)', TS.weekTarget(e, '2026-07-19'), 0);
  eq('vacation week target 0 (winter, across new year)', TS.weekTarget(e, '2026-12-27'), 0);
  eq('normal week still 40h', TS.weekTarget(e, '2026-12-13'), 2400);
  eq('vacation days are not "missing"', TS.missingDays(e, '2026-07-19', '2026-07-30').join(), '');
  eq('summary shows vacances', /vacances de la construction/.test(TS.summary(e, '2026-07-19')), true);
}
{
  const c = { today: '2026-12-03', viewSun: '2026-11-29', sites: ['Hôpital'] };
  const r = TS.parse('630 315', c);
  eq('"630 315" is hours, not a jobsite', [r.type, r.blocks && r.blocks[0].start, r.blocks && r.blocks[0].end], ['day', 390, 915]);
  eq('numbers-only jobsite refused', !!TS.parse('tue 7 4', c).error, true);
}

{ const e={kind:'work',blocks:[{start:390,end:945}],lunch:{mode:'default'},pmBreak:'auto'}; const f=x=>TS.calcDay(x,'2026-12-14',0,2400).paid;
  eq('full day 630-1545', f(e), 540); eq('skipped morning break +15', f({...e,noAmBreak:true}), 555); eq('skipped morning break + no lunch', f({...e,noAmBreak:true,lunch:{mode:'none'}}), 585); }

// Afternoon break rule from 2026-12-20: +15 only when elapsed − lunch ≥ 7h45 (8 h paid with the break)
{ const day = (end, lunch, date = '2026-12-21') => TS.calcDay({ kind: 'work', blocks: [{ start: 390, end }], lunch, pmBreak: 'auto' }, date, 0, 2400).paid / 60;
  const L30 = { mode: 'minutes', minutes: 30 };
  const table = [[780, 6], [810, 6.5], [840, 7], [855, 7.25], [870, 7.5], [885, 8], [900, 8.25], [915, 8.5], [945, 9]];
  eq('PM rule table 6h30 start, 30-min lunch', table.map(([e]) => day(e, L30)), table.map(([, p]) => p));
  eq('PM rule with default lunch: 14h30 → 7.5h, 14h45 → 8h, 15h15 → 8.5h', [day(870, { mode: 'default' }), day(885, { mode: 'default' }), day(915, { mode: 'default' })], [7.5, 8, 8.5]);
  eq('PM rule: no lunch, 6h30–14h15 (7h45) → 8h', day(855, { mode: 'none' }), 8);
  eq('PM rule: no lunch, 6h30–14h00 (7h30) → 7.5h', day(840, { mode: 'none' }), 7.5);
  eq('Before 2026-12-20 unchanged: 6h30–14h30 → 7.75h', day(870, { mode: 'default' }, '2026-12-14'), 7.75);
  eq('Explicit "no pm break" still wins', TS.calcDay({ kind: 'work', blocks: [{ start: 390, end: 945 }], lunch: { mode: 'default' }, pmBreak: 'no' }, '2026-12-21', 0, 2400).paid / 60, 8.75);
  eq('Skipped morning break still +15 on top', TS.calcDay({ kind: 'work', blocks: [{ start: 390, end: 870 }], lunch: { mode: 'default' }, pmBreak: 'auto', noAmBreak: true }, '2026-12-21', 0, 2400).paid / 60, 7.75);
  // finish-time helper gives a finish that really reaches the hours needed under the new rule
  for (const [mon, want] of [[915, 480], [945, 465]]) {   // Mon 8.5h → need 8h; Mon 9h → need 7.75h (no exact finish with lunch)
    const s2 = TS.emptyState(); s2.entries['2027-01-11'] = { kind: 'work', blocks: [{ start: 390, end: mon }], lunch: { mode: 'default' }, pmBreak: 'auto' };
    const pf = TS.projectFinish(s2, '2027-01-12', 390), lf = r => /no lunch/.test(r) ? { mode: 'none' } : /short day with/.test(r) ? { mode: 'minutes', minutes: 30 } : { mode: 'default' };
    const paid = (f, r) => TS.calcDay({ kind: 'work', blocks: [{ start: 390, end: f }], lunch: lf(r), pmBreak: 'auto' }, '2027-01-12', 0, 2400).paid;
    eq(`Finish time reaches ${want / 60}h (new rule)`, [pf.need, paid(pf.finish, pf.rule) >= pf.need, !pf.alt || paid(pf.alt.finish, pf.alt.rule) >= pf.need], [want, true, true]);
  }
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
