/* Timesheet calculation engine — no DOM. All times are whole minutes from midnight. */
(function (root) {
'use strict';
const TZ = 'America/Toronto';
const AM_BREAK = 15;
/* Afternoon break rule (NÏVA's own rule, not a CCQ minimum): from this date, the paid pm break is added only when
   elapsed − lunch is at least 8 h − break, so the day reaches 8 h paid with it. Earlier days keep the old rule. */
const PM_RULE_FROM = '2026-12-20', PM_TARGET = 8 * 60;   // morning break skipped
const DEFAULT_RULES = { fullDayMin: 8 * 60, lunch: 30, pmBreak: 15 };   // editable in Settings
const numOr = (v, d) => (v === '' || v == null || isNaN(+v)) ? d : +v;
function rulesOf(st) { const r = (st && st.settings && st.settings.rules) || {}; return { fullDayMin: numOr(r.fullDayMin, DEFAULT_RULES.fullDayMin), lunch: numOr(r.lunch, DEFAULT_RULES.lunch), pmBreak: numOr(r.pmBreak, DEFAULT_RULES.pmBreak) }; }
const NORMAL_TARGET = 40 * 60, HOLIDAY_TARGET = 32 * 60;
// Construction holidays (vacances de la construction), Sunday to Saturday.
const VACATIONS = [
  { from: '2026-07-19', to: '2026-08-01', name: 'Vacances d’été' },
  { from: '2026-12-20', to: '2027-01-02', name: 'Vacances d’hiver' },
  { from: '2027-07-25', to: '2027-08-07', name: 'Vacances d’été' },
  { from: '2028-07-23', to: '2028-08-05', name: 'Vacances d’été' },
  { from: '2028-12-24', to: '2029-01-06', name: 'Vacances d’hiver' },
];
function vacationOn(st, date) { const v = VACATIONS.find(x => date >= x.from && date <= x.to); return v ? v.name : null; }
const DEFAULT_FERIES = [
  { date: '2026-04-03', name: 'Vendredi saint' },
  { date: '2026-04-06', name: 'Lundi de Pâques' },
  { date: '2026-05-18', name: 'Journée nationale des patriotes' },
  { date: '2026-06-24', name: 'Fête nationale du Québec' },
  { date: '2026-07-03', name: 'Fête du Canada' },
  { date: '2026-09-07', name: 'Fête du Travail' },
  { date: '2026-10-12', name: 'Action de grâces' },
  { date: '2026-11-13', name: 'Jour du Souvenir' },
  { date: '2027-03-26', name: 'Vendredi saint' },
  { date: '2027-03-29', name: 'Lundi de Pâques' },
  { date: '2027-05-24', name: 'Journée nationale des patriotes' },
  { date: '2027-06-24', name: 'Fête nationale du Québec' },
  { date: '2027-07-02', name: 'Fête du Canada' },
  { date: '2027-09-06', name: 'Fête du Travail' },
  { date: '2027-10-11', name: 'Action de grâces' },
  { date: '2027-11-12', name: 'Jour du Souvenir' },
  { date: '2028-04-14', name: 'Vendredi saint' },
  { date: '2028-04-17', name: 'Lundi de Pâques' },
  { date: '2028-05-22', name: 'Journée nationale des patriotes' },
  { date: '2028-06-23', name: 'Fête nationale du Québec' },
  { date: '2028-06-30', name: 'Fête du Canada' },
  { date: '2028-09-04', name: 'Fête du Travail' },
  { date: '2028-10-09', name: 'Action de grâces' },
  { date: '2028-11-10', name: 'Jour du Souvenir' }
];

/* ---------- dates (ISO yyyy-mm-dd, Toronto) ---------- */
function partsInTZ(now) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now);
  const g = t => p.find(x => x.type === t).value;
  return { iso: `${g('year')}-${g('month')}-${g('day')}`, min: (+g('hour') % 24) * 60 + +g('minute') };
}
const todayISO = (now = new Date()) => partsInTZ(now).iso;
const nowMinutes = (now = new Date()) => partsInTZ(now).min;
function toDate(iso) { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d, 12)); }
const fromDate = dt => dt.toISOString().slice(0, 10);
function addDays(iso, n) { const d = toDate(iso); d.setUTCDate(d.getUTCDate() + n); return fromDate(d); }
const dow = iso => toDate(iso).getUTCDay();
const weekStart = iso => addDays(iso, -dow(iso));
const weekDates = sun => [0, 1, 2, 3, 4, 5, 6].map(i => addDays(sun, i));

/* ---------- formatting ---------- */
const FR_DAYS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const FR_MON = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const EN_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const EN_MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = n => String(n).padStart(2, '0');
const hrs = min => String(Math.round(min / 60 * 100) / 100);           // 8.5, 8.75, 40
const fr = min => `${Math.floor(min / 60)}h${pad(min % 60)}`;           // 6h30, 15h15
const h24 = min => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;     // 06:30
function ymd(iso) { const [y, m, d] = iso.split('-').map(Number); return { y, m, d }; }
const frDay = d => String(d);
function frDate(iso) { const { m, d } = ymd(iso); return `${FR_DAYS[dow(iso)]} ${frDay(d)} ${FR_MON[m - 1]}`; }
function enDate(iso) { const { m, d } = ymd(iso); return `${EN_DAYS[dow(iso)]} ${d} ${EN_MON[m - 1]}`; }
function frWeekTitle(sun) {
  const sat = addDays(sun, 6), a = ymd(sun), b = ymd(sat);
  if (a.y !== b.y) return `Semaine du ${frDay(a.d)} ${FR_MON[a.m - 1]} ${a.y} au ${frDay(b.d)} ${FR_MON[b.m - 1]} ${b.y}`;
  if (a.m !== b.m) return `Semaine du ${frDay(a.d)} ${FR_MON[a.m - 1]} au ${frDay(b.d)} ${FR_MON[b.m - 1]} ${b.y}`;
  return `Semaine du ${frDay(a.d)} au ${frDay(b.d)} ${FR_MON[b.m - 1]} ${b.y}`;
}

/* ---------- parsing ---------- */
const strip = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const DAY_ALIASES = [
  ['sun', 'sunday', 'dim', 'dimanche'],
  ['mon', 'monday', 'lun', 'lundi', 'mond'],
  ['tue', 'tues', 'tuesday', 'mar', 'mardi'],
  ['wed', 'weds', 'wens', 'wedn', 'wednes', 'wednesday', 'mer', 'mercredi'],
  ['thu', 'thur', 'thurs', 'thursday', 'thr', 'thrs', 'jeu', 'jeudi'],
  ['fri', 'friday', 'frid', 'ven', 'vendredi'],
  ['sat', 'saturday', 'sam', 'samedi']
];
const DAY_FULL = [['sunday', 'dimanche'], ['monday', 'lundi'], ['tuesday', 'mardi'], ['wednesday', 'mercredi'], ['thursday', 'jeudi'], ['friday', 'vendredi'], ['saturday', 'samedi']];
const RESERVED = new Set(['lunch', 'dinner', 'diner', 'pause', 'break', 'pluie', 'rain', 'off', 'conge', 'site', 'extra', 'extras', 'start', 'holiday', 'week', 'semaine', 'workers', 'worker', 'gars', 'hommes', 'homme', 'add', 'ajoute', 'ajouter', 'from', 'until', 'then', 'puis', 'normal', 'chantier', 'nacelle', 'monter', 'lundis']);
function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
function dayIndexOf(word) {
  const w = strip(word).replace(/[^a-z]/g, '');
  if (!w || RESERVED.has(w)) return -1;
  for (let i = 0; i < 7; i++) if (DAY_ALIASES[i].includes(w)) return i;
  if (w.length < 5) return -1;
  const max = w.length >= 7 ? 2 : 1;
  let best = -1, bestD = 99;
  for (let i = 0; i < 7; i++) for (const f of DAY_FULL[i]) { const dd = lev(w, f); if (dd <= max && dd < bestD) { best = i; bestD = dd; } }
  return best;
}
const MONTHS = { jan: 1, janv: 1, janvier: 1, january: 1, feb: 2, fev: 2, fevr: 2, fevrier: 2, february: 2, mars: 3, march: 3, apr: 4, avr: 4, avril: 4, april: 4, may: 5, mai: 5, jun: 6, juin: 6, june: 6, jul: 7, juil: 7, juillet: 7, july: 7, aug: 8, aout: 8, august: 8, sep: 9, sept: 9, septembre: 9, september: 9, oct: 10, octobre: 10, october: 10, nov: 11, novembre: 11, november: 11, dec: 12, decembre: 12, december: 12 };

const T = String.raw`(\d{1,2})(?:\s*[h:.]\s*(\d{2})|\s*h)?`;
const SEP = String.raw`(?:\s*-\s*|\s+(?:à|a|to|au|until)\s+)`;
const RANGE_RE = new RegExp(String.raw`(?<![\d:.])` + T + SEP + T + String.raw`(?![\d])`, 'i');
const LUNCH_WORD = String.raw`(?:lunch|d[iî]ner|dinner|dine)`;

function hm(h, m) { return (+h) * 60 + (m ? +m : 0); }
function interpRange(sh, sm, eh, em, kind) {
  sh = +sh; eh = +eh; sm = sm ? +sm : 0; em = em ? +em : 0;
  if (sh > 23 || eh > 23 || sm > 59 || em > 59) return { error: 'Time out of range.' };
  let start = sh * 60 + sm;
  if (kind === 'lunch' && sh >= 1 && sh <= 6) start += 720;          // lunch "1-1h30" = afternoon
  let end = eh * 60 + em;
  if (eh < 12 && end <= start) end += 720;                          // finish is in the afternoon
  if (end <= start) return { error: `Finish ${h24(end % 1440)} is not after start ${h24(start)}.` };
  return { start, end };
}

function clock(str) {
  const s = String(str || '').trim().toLowerCase().replace(',', '.');
  let m = s.match(/^(\d{1,2})(?:\s*[h:.]\s*(\d{2})?)?$/);
  if (m) return { h: +m[1], m: m[2] ? +m[2] : 0 };
  m = s.match(/^(\d{1,2})(\d{2})$/);
  if (m) return { h: +m[1], m: +m[2] };
  return null;
}
/** Typed start/finish (e.g. "630", "6.30", "6h30", "3h15") → minutes, finish inferred as afternoon. */
function parseTimes(a, b, kind) {
  const x = clock(a), y = clock(b);
  if (!x) return { error: `Can’t read start “${a || ''}”. Try 630, 6.30 or 6h30.` };
  if (!y) return { error: `Can’t read finish “${b || ''}”. Try 315, 3.15 or 15h15.` };
  return interpRange(x.h, x.m, y.h, y.m, kind);
}
function clockMin(str) { const x = clock(str); return x && x.h < 24 && x.m < 60 ? x.h * 60 + x.m : null; }
/** Most recent earlier worked day (within 14 days), for "Same as yesterday". */
function prevWorkDay(st, date) { for (let i = 1; i <= 14; i++) { const d = addDays(date, -i); const e = st.entries[d]; if (e && e.kind === 'work') return d; } return null; }
function copyDay(st, from, to) { const s = clone(st); s.entries[to] = clone(st.entries[from]); return s; }
function knownSites(st) {
  const out = []; const add = n => { if (n && !out.some(x => x.toLowerCase() === n.toLowerCase())) out.push(n); };
  (st.siteList || []).forEach(add); return out;
}

const siteKey = s => strip(s).replace(/[^a-z0-9]+/g, ' ').trim();
function findSite(txt, sites) {
  const k = siteKey(txt); if (!k) return null; let near = null;
  const noArt = x => x.replace(/^(la|le|les|l|du|de)\s+/, '');   // "fourmiliere" finds "La Fourmilière"
  for (const s of sites || []) { const ks = siteKey(s); if (ks === k || noArt(ks) === noArt(k)) return s; if (k.length >= 5 && (lev(k, ks) <= 1 || lev(noArt(k), noArt(ks)) <= 1)) near = s; }
  return near;
}
const niceName = t => { t = t.trim().replace(/\s+/g, ' '); return /[A-ZÀ-Ý]/.test(t) ? t : t.replace(/(^|[\s-])([a-zà-ÿ])/g, (m, a, b) => a + b.toUpperCase()).replace(/(?<=\s)(De|Du|Des|La|Le|Les|Et|À)(?=\s)/g, w => w.toLowerCase()); };
/** Parse one line of quick entry. ctx: {today, viewSun, sites, lockSites}
    lockSites: the company keeps one jobsite list (set by the boss); a name that isn't in it is refused. */
function parse(input, ctx) {
  const r = parse0(input, ctx);
  if (!r || !ctx || !ctx.lockSites || r.type === 'error') return r;
  const used = [r.site, ...((r.blocks || []).map(b => b.site))].filter(Boolean);
  const bad = used.find(n => !(ctx.sites || []).some(x => x === n));
  if (bad) return { type: 'error', message: `“${bad}” isn’t in the jobsite list. Pick one from the list, or ask your boss to add it.`, warnings: r.warnings || [] };
  return r;
}
function parse0(input, ctx) {
  let s = String(input || '').normalize('NFC').replace(/[–—]/g, '-').trim();
  if (!s) return null;
  // "630 315" (space instead of dash) is a time range, not a jobsite name.
  if (!/\d\s*(?:-|à|a|to)\s*\d/i.test(s)) s = s.replace(/(^|\s)(\d{3,4}|\d{1,2}[h:]\d{0,2})\s+(\d{3,4}|\d{1,2}(?:[h:]\d{0,2})?)(?=\s|$)/i, '$1$2-$3');
  const warnings = [];
  const take = (re, fn) => { const m = s.match(re); if (m) { s = (s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length)).trim(); if (fn) fn(m); } return m; };

  let mode = 'day', append = false;
  if (take(/^\s*extras?\b\s*:?/i)) mode = 'extra';
  if (take(/^\s*(?:add|ajouter|ajoute|\+)\s+/i)) append = true;


  // explicit dates
  const dates = [];
  let m;
  while ((m = take(/\b(\d{4})-(\d{2})-(\d{2})\b/))) dates.push(`${m[1]}-${m[2]}-${m[3]}`);
  const resolveMD = (mo, d) => {
    const y0 = +ctx.today.slice(0, 4);
    let iso = `${y0}-${pad(mo)}-${pad(d)}`;
    if (toDate(iso) - toDate(ctx.today) > 180 * 864e5) iso = `${y0 - 1}-${pad(mo)}-${pad(d)}`;
    return iso;
  };
  for (;;) {
    let found = false;
    s.replace(/\b(\d{1,2})(?:er)?\s+([a-zà-ÿ]{3,9})\.?(?=\s|$|,)/gi, (all, d, mo, idx) => {
      if (found) return all; const k = strip(mo); if (MONTHS[k] && +d >= 1 && +d <= 31 && !/[-h:.]\s*$/.test(s.slice(0, idx))) { found = { idx, len: all.length, iso: resolveMD(MONTHS[k], +d) }; } return all; });
    if (!found) s.replace(/\b([a-zà-ÿ]{3,9})\.?\s+(\d{1,2})(?:er)?\b(?!\s*(?:[-h:.\d]|à\s|a\s|to\s))/gi, (all, mo, d, idx) => {
      if (found) return all; const k = strip(mo); if (MONTHS[k] && +d >= 1 && +d <= 31) found = { idx, len: all.length, iso: resolveMD(MONTHS[k], +d) }; return all; });
    if (!found) break;
    dates.push(found.iso); s = (s.slice(0, found.idx) + ' ' + s.slice(found.idx + found.len)).trim();
  }

  // compact times next to a range: "630-315" → "6h30-3h15", "815-9" → "8h15-9"
  s = s.replace(/(?<![\d:h.])(\d{1,2})(\d{2})(?=\s*(?:-|à\s|a\s|to\s))/gi, (m, h, mm) => +mm < 60 ? `${h}h${mm}` : m)
       .replace(/((?:-|à|\ba|\bto)\s*)(\d{1,2})(\d{2})(?![\d:h])/gi, (m, sep, h, mm) => +mm < 60 ? `${sep}${h}h${mm}` : m);
  // lunch
  let lunch = null;
  if (take(new RegExp(String.raw`\b(?:no|pas\s+de|sans|without|w\/o|zero|aucun)\s+` + LUNCH_WORD + String.raw`\b|\bno-?lunch\b`, 'i'))) lunch = { mode: 'none' };
  if (!lunch) take(new RegExp(String.raw`\b` + LUNCH_WORD + String.raw`\s*:?\s*` + T + SEP + T, 'i'), mm => {
    const r = interpRange(mm[1], mm[2], mm[3], mm[4], 'lunch');
    if (r.error) warnings.push('Lunch: ' + r.error); else lunch = { mode: 'times', start: r.start, end: r.end };
  });
  if (!lunch) take(new RegExp(String.raw`\b` + LUNCH_WORD + String.raw`\s*:?\s*(\d)\s*h\s*(\d{2})?(?!\s*[-\d])`, 'i'), mm => { lunch = { mode: 'minutes', minutes: hm(mm[1], mm[2]) }; });
  if (!lunch) take(new RegExp(String.raw`\b` + LUNCH_WORD + String.raw`\s*:?\s*(\d{1,3})\s*(?:min(?:utes?|s)?|m)?\b(?!\s*[-h:])`, 'i'), mm => { lunch = { mode: 'minutes', minutes: +mm[1] }; });

  // afternoon break
  let pmBreak = null;
  if (take(/\b(?:no|pas\s+de|sans)\s+(?:pm\s+break|afternoon\s+break|pause(?:\s+pm|\s+de\s+l'apr[eè]s-midi)?)\b/i)) pmBreak = 'no';
  else if (take(/\b(?:pm\s+break|afternoon\s+break|pause\s+pm|pause\s+de\s+l'apr[eè]s-midi)\b/i)) pmBreak = 'yes';

  // off / rain
  let off = null;
  if (take(/\b(?:rain(?:ed|ing)?(?:\s+day)?|pluie|cong[ée]\s*[—-]?\s*pluie)(?![a-zà-ÿ])/i)) off = 'rain';
  if (take(/\b(?:day\s+off|off|cong[ée]|conge)(?![a-zà-ÿ])/i)) off = off || 'off';

  // workers (extras)
  let workers = null;
  take(/\bx\s*(\d{1,2})\b|\b(\d{1,2})\s*(?:workers?|gars|guys|men|hommes?|ouvriers?|travailleurs?|pers(?:onnes?)?)\b/i, mm => { workers = +(mm[1] || mm[2]); });

  // days
  const siteSpans = [...s.matchAll(/@[^\s,;@]+/g)].map(x => [x.index, x.index + x[0].length]);   // words inside @Site are never days
  const words = [...s.matchAll(/[A-Za-zÀ-ÿ']+/g)].filter(x => !siteSpans.some(([a, b]) => x.index >= a && x.index < b)).map(x => ({ w: x[0], i: x.index, end: x.index + x[0].length, d: (/^(today|auj|aujourd'?hui)$/i.test(x[0]) ? 'today' : /^(yesterday|hier)$/i.test(x[0]) ? 'yesterday' : dayIndexOf(x[0])) }))
    .filter(x => x.d !== -1);
  const dows = []; const cut = [];
  for (let k = 0; k < words.length; k++) {
    const a = words[k], b = words[k + 1];
    if (typeof a.d === 'string') { dates.push(a.d === 'today' ? ctx.today : addDays(ctx.today, -1)); cut.push([a.i, a.end]); continue; }
    if (b && typeof b.d === 'number' && /^\s*(?:-|to|through|thru|till|until|au|à|a|jusqu'?à)\s*$/i.test(s.slice(a.end, b.i))) {
      if (b.d < a.d) return { type: 'error', message: `Day range ${a.w}–${b.w} goes backwards.`, warnings };
      for (let x = a.d; x <= b.d; x++) dows.push(x);
      cut.push([a.i, b.end]); k++;
    } else { dows.push(a.d); cut.push([a.i, a.end]); }
  }
  for (const [i, e] of cut.sort((p, q) => q[0] - p[0])) s = s.slice(0, i) + ' ' + s.slice(e);
  for (const d of dows) dates.push(addDays(ctx.viewSun, d));
  const named = dates.length > 0;
  const uniq = [...new Set(dates)].sort();
  const targetDates = named ? uniq : [ctx.today];
  for (const d of targetDates) if (d > ctx.today) warnings.push(`${enDate(d)} is in the future.`);

  // segments / blocks
  const segs = s.split(/[,;]|\s\/\s|\bpuis\b|\bthen\b|\s\+\s/i);
  const blocks = []; const leftovers = [];
  const siteRe = /@([^\s,;@]+)|\b(?:site|chantier)\s*:?\s+([^\s,;]+)/i;
  let firstSite = null;
  segs.forEach((seg, idx) => {
    let site = null;
    const sm = seg.match(siteRe);
    if (sm) { site = (sm[1] || sm[2]).replace(/_/g, ' '); seg = seg.replace(sm[0], ' '); if (idx === 0) firstSite = site; }
    const rm = seg.match(RANGE_RE);
    const rest = (rm ? seg.replace(rm[0], ' ') : seg).replace(/\b(?:for|pour|billed(?:\s+to)?|factur[ée]e?(?:\s+[àa])?|chez)\b/gi, ' ').replace(/[\s:()\-]+/g, ' ').trim();
    if (rm) {
      const r = interpRange(rm[1], rm[2], rm[3], rm[4]);
      if (r.error) { leftovers.push({ error: r.error }); return; }
      if (r.start < 5 * 60) warnings.push(`Start ${h24(r.start)} is very early — check it.`);
      blocks.push({ start: r.start, end: r.end, label: rest, site });
    } else if (site || rest) leftovers.push({ site, text: rest });
  });
  const err = leftovers.find(l => l.error);
  if (err) return { type: 'error', message: err.error, warnings };
  const segSites = [...new Set(blocks.map(b => b.site).filter(Boolean))];
  let globalSite = null;
  if (segSites.length <= 1 && (firstSite || segSites[0])) {
    globalSite = firstSite || segSites[0];
    blocks.forEach(b => { b.site = globalSite; });
  }
  if (!globalSite && blocks.length === 0) { const l = leftovers.find(x => x.site); if (l) globalSite = l.site; }
  let extraText = leftovers.map(l => l.text).filter(Boolean).join(' ');
  // Jobsite typed without "@": a saved jobsite name (accents and case don't matter), or — on a one-block line — a new jobsite.
  // On split lines, text that isn't a saved jobsite stays a "billed to" label.
  if (mode !== 'extra' && !globalSite && !segSites.length) {
    if (blocks.length === 1 && blocks[0].label) { globalSite = findSite(blocks[0].label, ctx.sites) || niceName(blocks[0].label); blocks[0].label = ''; blocks[0].site = globalSite; }
    else if (blocks.length > 1) {
      for (const b of blocks) { const k = b.label && findSite(b.label, ctx.sites); if (k) { b.site = k; b.label = ''; } }
      const bs = [...new Set(blocks.map(b => b.site).filter(Boolean))];
      if (bs.length === 1 && blocks.every(b => b.site)) globalSite = bs[0];
    } else if (!blocks.length && extraText && !lunch && !pmBreak && !off) { globalSite = findSite(extraText, ctx.sites) || niceName(extraText); extraText = ''; }
  }

  if (mode === 'extra') {
    if (blocks.length !== 1) return { type: 'error', message: 'An extra needs one time range, e.g. "extra 8h15-9h x2 description".', warnings };
    if (!workers) return { type: 'error', message: 'How many workers? Add e.g. "x2" or "2 workers".', warnings };
    const b = blocks[0];
    return { type: 'extra', dates: targetDates, start: b.start, end: b.end, workers, desc: [b.label, extraText].filter(Boolean).join(' '), site: globalSite, warnings };
  }
  if (off && blocks.length === 0) return { type: 'off', dates: targetDates, rain: off === 'rain', warnings };
  if (blocks.length) {
    if (extraText) warnings.push(`Ignored: “${extraText}”`);
    return { type: 'day', dates: targetDates, blocks: blocks.sort((a, b) => a.start - b.start), lunch, pmBreak, site: globalSite, append, warnings };
  }
  if (lunch || pmBreak) return { type: 'update', dates: targetDates, lunch, pmBreak, warnings };
  if (globalSite && /^[\d\s:h.,-]+$/i.test(globalSite)) return { error: 'That looks like hours, not a jobsite. Use a dash, like 630-315.' };
  if (globalSite) return { type: 'site', site: globalSite, from: named ? uniq[0] : ctx.today, dates: named ? uniq : [], warnings };
  return { type: 'error', message: 'No time range found — try “6h30-3h15” or “mon-thu 7-4”.', warnings };
}

/* ---------- state ---------- */
function emptyState() {
  return { v: 1, entries: {}, extras: [], sites: [], siteList: [], siteKm: {}, bankUsed: [], bankAdded: [], feries: DEFAULT_FERIES.map(f => ({ ...f })), holidayWeeks: {}, todayStart: null, copied: {}, settings: { reminder: { on: true, dow: 5, time: 15 * 60 }, km: { on: false }, rules: { ...DEFAULT_RULES } } };
}
const clone = o => JSON.parse(JSON.stringify(o));
function siteAt(st, date) { let s = null; for (const c of [...st.sites].sort((a, b) => a.from < b.from ? -1 : 1)) if (c.from <= date) s = c.site; return s; }
function addKnownSite(st, name) { name = String(name || '').trim(); if (!name) return; st.siteList = st.siteList || []; if (!st.siteList.some(s => s.toLowerCase() === name.toLowerCase())) st.siteList.push(name); }
function setSite(st, from, site) { addKnownSite(st, site); st.sites = st.sites.filter(c => c.from !== from); st.sites.push({ from, site }); st.sites.sort((a, b) => a.from < b.from ? -1 : 1); }
let idc = 0; const newId = () => Date.now().toString(36) + (idc++).toString(36);

function apply(state, it, ctx) {
  if (!it || it.type === 'error') return { state, error: it ? it.message : 'Nothing to add.' };
  const st = clone(state); const done = [];
  switch (it.type) {
    case 'site': {
      setSite(st, it.from, it.site);
      const moved = (it.dates || []).filter(d => st.entries[d] && st.entries[d].kind === 'work');
      for (const d of moved) st.entries[d].blocks.forEach(b => { b.site = it.site; });
      return { state: st, msg: moved.length ? `${moved.map(enDate).join(', ')} now at ${it.site}.` : `Jobsite ${it.site} from ${enDate(it.from)}.` };
    }
    case 'extra':
      if (it.site) addKnownSite(st, it.site);
      for (const d of it.dates) st.extras.push({ id: newId(), date: d, site: it.site || siteAt(st, d) || '', start: it.start, end: it.end, workers: it.workers, desc: it.desc });
      return { state: st, msg: `Extra added (${it.dates.map(enDate).join(', ')}).` };
    case 'off':
      for (const d of it.dates) { st.entries[d] = { kind: it.rain ? 'rain' : 'off' }; done.push(enDate(d)); }
      return { state: st, msg: `${it.rain ? 'Congé — pluie' : 'Congé'}: ${done.join(', ')}.` };
    case 'update':
      for (const d of it.dates) {
        const e = st.entries[d];
        if (!e || e.kind !== 'work') return { state, error: `No shift on ${enDate(d)} to update.` };
        if (it.lunch) e.lunch = it.lunch; if (it.pmBreak) e.pmBreak = it.pmBreak; done.push(enDate(d));
      }
      return { state: st, msg: `Updated ${done.join(', ')}.` };
    case 'day': {
      if (it.site) setSite(st, it.dates[0], it.site);
      for (const d of it.dates) {
        const ex = st.entries[d]; const exWork = ex && ex.kind === 'work';
        const fallback = (exWork && ex.blocks[0] && ex.blocks[0].site) || siteAt(st, d) || '';
        const blocks = it.blocks.map(b => ({ start: b.start, end: b.end, label: b.label || '', site: b.site || it.site || fallback }));
        if (it.append && exWork) ex.blocks = ex.blocks.concat(blocks).sort((a, b) => a.start - b.start);
        st.entries[d] = (it.append && exWork) ? ex : { kind: 'work', blocks, lunch: exWork ? ex.lunch : { mode: 'default' }, pmBreak: exWork ? ex.pmBreak : 'auto' };
        if (it.lunch) st.entries[d].lunch = it.lunch;
        if (it.pmBreak) st.entries[d].pmBreak = it.pmBreak;
        done.push((ex ? 'Updated ' : 'Added ') + enDate(d));
      }
      return { state: st, msg: done.join(' · ') };
    }
  }
  return { state, error: 'Unknown entry.' };
}

/* ---------- pay rules ---------- */
const FLAG_TEXT = {
  lunchQ: 'Short day — did you take lunch? (counted without lunch until you answer)',
  assumedNoLunch: 'Target already reached, so no lunch question — counted as elapsed time. Confirm this rule.',
  fridayFull: 'That’s a full day on a Friday (with lunch and break).',
  weekend: 'Weekend shift isn’t in your rules — weekday rule applied.',
  gap: 'Gap between blocks is unpaid, and the default 30-min lunch was still deducted. Was the gap your lunch?',
  lunchOutside: 'Lunch times fall outside your logged blocks — only the overlap was deducted.',
  overlap: 'Two blocks overlap.'
};

function calcDay(e, date, prior, target, R) {
  R = R || DEFAULT_RULES;
  if (!e) return null;
  if (e.kind !== 'work') return { paid: 0, off: true, flags: [] };
  const blocks = e.blocks.map(b => ({ ...b, elapsed: b.end - b.start, paid: b.end - b.start }));
  const flags = [];
  const elapsed = blocks.reduce((a, b) => a + b.elapsed, 0);
  const first = Math.min(...blocks.map(b => b.start)), last = Math.max(...blocks.map(b => b.end));
  for (let i = 1; i < blocks.length; i++) if (blocks[i].start < blocks[i - 1].end) flags.push('overlap');
  const hasGap = blocks.some((b, i) => i > 0 && b.start > blocks[i - 1].end);
  const d = dow(date), short = (last - first) < R.fullDayMin;
  const lunch = e.lunch || { mode: 'default' }, given = lunch.mode !== 'default';
  let full, lunchMin = 0, pm = 0, needsLunch = false, rule;
  if (d === 0 || d === 6) flags.push('weekend');
  if (d === 5 && short) { full = false; rule = 'Short Friday: elapsed time'; }
  else if (!short) { full = true; rule = `Full day: elapsed + ${R.pmBreak} min break − lunch`; if (d === 5) flags.push('fridayFull'); }
  else {
    full = false; rule = 'Short day: elapsed time';
    if (!given) { if (prior >= target) flags.push('assumedNoLunch'); else { needsLunch = true; flags.push('lunchQ'); } }
  }
  if (lunch.mode === 'none') lunchMin = 0;
  else if (lunch.mode === 'minutes') lunchMin = lunch.minutes;
  else if (lunch.mode === 'times') lunchMin = lunch.end - lunch.start;
  else lunchMin = full ? R.lunch : 0;
  if (e.pmBreak === 'yes') pm = R.pmBreak; else if (e.pmBreak === 'no') pm = 0; else if (date >= PM_RULE_FROM) pm = R.pmBreak && elapsed - lunchMin >= PM_TARGET - R.pmBreak ? R.pmBreak : 0;
  else pm = full ? R.pmBreak : 0;
  if (full && !given && hasGap) flags.push('gap');

  // allocate lunch to blocks
  if (lunch.mode === 'times') {
    let got = 0;
    for (const b of blocks) { const ov = Math.max(0, Math.min(b.end, lunch.end) - Math.max(b.start, lunch.start)); b.paid -= ov; got += ov; }
    if (got !== lunchMin) flags.push('lunchOutside');
    lunchMin = got;
  } else if (lunchMin) {
    const tgt = blocks.find(b => b.start <= 720 && b.end > 720) || blocks[blocks.length - 1];
    tgt.paid -= lunchMin;
  }
  if (e.noAmBreak) pm += AM_BREAK;   // skipped the morning break: +15 min on top
  if (pm) blocks.reduce((a, b) => (b.end >= a.end ? b : a)).paid += pm;
  const paid = elapsed + pm - lunchMin;
  return { paid, elapsed, first, last, blocks, lunchMin, pm, rule, needsLunch, flags: [...new Set(flags)] };
}

const feriesOf = st => Array.isArray(st.feries) ? st.feries : DEFAULT_FERIES;
function ferieOn(st, date) { const f = feriesOf(st).find(x => x.date === date); return f ? f.name : null; }
const weekHasFerie = (st, sun) => weekDates(sun).some(d => ferieOn(st, d));
/** Holiday week (32h target) = a week with a férié from the list. */
function isHolidayWeek(st, sun) { return weekHasFerie(st, sun); }
function weekTarget(st, sun) {
  const vac = weekDates(sun).filter(d => { const w = dow(d); return w >= 1 && w <= 5 && vacationOn(st, d) && !ferieOn(st, d); }).length;
  return Math.max(0, (isHolidayWeek(st, sun) ? HOLIDAY_TARGET : NORMAL_TARGET) - vac * 8 * 60);
}
function calcWeek(st, sun, skipDate) {
  const target = weekTarget(st, sun), R = rulesOf(st);
  let total = 0, pending = 0, flagged = 0;
  const days = weekDates(sun).map(date => {
    const entry = date === skipDate ? null : st.entries[date] || null;
    const c = calcDay(entry, date, total, target, R);
    if (c) { total += c.paid; if (c.needsLunch) pending++; if (c.flags.length) flagged++; }
    return { date, entry, calc: c };
  });
  days.forEach(x => { x.ferie = ferieOn(st, x.date); x.vac = vacationOn(st, x.date); });
  const complete = days.slice(1, 6).every(x => x.entry || x.ferie || x.vac);
  return { sun, days, total, target, holiday: isHolidayWeek(st, sun), complete, pending, flagged };
}

/* ---------- finish time ---------- */
function projectFinish(st, today, start) {
  const sun = weekStart(today);
  const w = calcWeek(st, sun, today);
  const res = { logged: w.total, target: w.target, provisional: w.pending > 0, todayLogged: !!st.entries[today] };
  const remaining = w.target - w.total;
  if (remaining <= 0) return { ...res, reached: true };
  const d = dow(today), R = rulesOf(st);
  // Spread what's left over today and the weekdays still to come (Mon–Fri, not fériés, not already logged).
  const later = [];
  for (let i = d + 1; i <= 5 && d >= 1; i++) { const dt = addDays(sun, i); if (!ferieOn(st, dt) && !vacationOn(st, dt) && !st.entries[dt]) later.push(dt); }
  const need = later.length ? Math.min(remaining, Math.ceil(remaining / (later.length + 1) / 15) * 15) : remaining;
  const full = start + need - R.pmBreak + R.lunch;   // paid = elapsed + break − lunch
  const shortNo = start + need, short30 = start + need + R.lunch;
  const isFull = f => f - start >= R.fullDayMin;
  const fullOK = isFull(full), noOK = !isFull(shortNo), s30OK = !isFull(short30);
  const out = { ...res, reached: false, remaining, need, laterDays: later, notes: [] };
  if (d === 0 || d === 6) out.notes.push(FLAG_TEXT.weekend);
  if (d === 5) {
    if (noOK) { out.finish = shortNo; out.rule = 'short Friday (no lunch deduction)'; }
    else { out.finish = full; out.rule = 'full day'; out.notes.push(FLAG_TEXT.fridayFull); }
  } else if (noOK && (!fullOK || shortNo <= full)) {
    out.finish = shortNo; out.rule = 'short day, no lunch';
    const alt = [s30OK && { f: short30, r: `short day with a ${R.lunch}-min lunch` }, fullOK && { f: full, r: 'full day' }].filter(Boolean).sort((a, b) => a.f - b.f)[0]
      || { f: Math.max(full, start + R.fullDayMin), r: 'full day' };
    out.alt = { finish: alt.f, rule: alt.r };
  } else { out.finish = full; out.rule = 'full day'; }
  // Check each suggestion against the real day rules (the pm break threshold can make a finish time a bit short).
  const lunchFor = r => /no lunch/.test(r) ? { mode: 'none' } : /short day with/.test(r) ? { mode: 'minutes', minutes: R.lunch } : { mode: 'default' };
  const settle = (f, r) => { for (let x = f; x < f + 240; x++) { const c = calcDay({ kind: 'work', blocks: [{ start, end: x }], lunch: lunchFor(r), pmBreak: 'auto' }, today, 0, Infinity, R); if (c && c.paid >= need) return x; } return f; };
  out.finish = settle(out.finish, out.rule); if (out.alt) out.alt.finish = settle(out.alt.finish, out.alt.rule);
  if (out.finish >= 24 * 60) out.notes.push('That’s past midnight — target can’t be reached today.');
  return out;
}

/* ---------- French summary ---------- */
function lunchFr(e, R) {
  const l = e.lunch || {};
  if (l.mode === 'times') return `Pause-repas : ${fr(l.start)} à ${fr(l.end)}`;
  if (l.mode === 'minutes' && l.minutes !== R.lunch) return `Pause-repas : ${l.minutes} min`;
  return '';
}
/** French weekly summary, in the same layout as the user's own timesheets. */
function summary(st, sun) {
  const w = calcWeek(st, sun), R = rulesOf(st);
  const groups = new Map();
  const put = (key, lines) => { if (!groups.has(key)) groups.set(key, []); groups.get(key).push(...lines); };
  for (const { date, entry: e, calc: c, ferie } of w.days) {
    if (!e && ferie) { put(siteAt(st, date) || '', [`${frDate(date)} : Congé — férié`]); continue; }
    if (!e && vacationOn(st, date) && dow(date) >= 1 && dow(date) <= 5) { put('', [`${frDate(date)} : Congé — vacances de la construction`]); continue; }
    if (!e) continue;
    if (e.kind !== 'work') { put(siteAt(st, date) || '', [`${frDate(date)} : ${e.kind === 'rain' ? 'Congé — pluie' : 'Congé'}`]); continue; }
    const sites = [...new Set(e.blocks.map(b => b.site || ''))];
    const multiSite = sites.filter(Boolean).length > 1;
    const lines = [];
    if (c.blocks.length === 1) { const b = c.blocks[0]; lines.push(`${frDate(date)} : ${b.label ? b.label + ' ' : ''}${fr(b.start)} à ${fr(b.end)} (${hrs(c.paid)}h)`); }
    else {
      lines.push(`${frDate(date)} : ${fr(c.first)} à ${fr(c.last)} (${hrs(c.paid)}h)`);
      for (const b of c.blocks) { const name = multiSite ? [b.site, b.label].filter(Boolean).join(' — ') : b.label; lines.push(`${name ? name + ' : ' : ''}${fr(b.start)} à ${fr(b.end)} (${hrs(b.paid)}h)`); }
    }
    const ln = lunchFr(e, R); if (ln) lines.push(ln);
    put(e.blocks[0].site || '', lines);
  }
  const out = [frWeekTitle(sun)];
  for (const [k, lines] of groups) { if (k) out.push(k); out.push(...lines); }
  out.push(`Total: ${hrs(w.total)}h`);
  const fromBank = weekBankUse(st, sun);
  if (fromBank) out.push(`Heures en banque : ${hrs(fromBank)}h`, `Total avec banque : ${hrs(w.total + fromBank)}h`);   // the week's total sits with the hours, before the extras
  for (const g of groupExtras(extrasForWeek(st, sun))) {
    out.push('', g.site ? `Extras — ${g.site}` : 'Extras', '');
    for (const dg of g.dates) {
      out.push(frDate(dg.date));
      for (const x of dg.items) out.push(`${fr(x.start)} à ${fr(x.end)}${x.desc ? ' : ' + x.desc : ''}, ${x.workers} gars — Total : ${hrs(extraTotal(x))}h`);
    }
  }
  return out.join('\n');
}

/* ---------- import past French summaries ---------- */
const FR_DAY_IDX = { dimanche: 0, lundi: 1, mardi: 2, mercredi: 3, jeudi: 4, vendredi: 5, samedi: 6 };
function importText(text, st, today) {
  const TM = String.raw`(\d{1,2})\s*h\s*(\d{2})`;
  const DAY = /^(dimanche|lundi|mardi|mercredi|jeudi|vendredi|samedi)\s+(\d{1,2})(?:er)?\s+([a-zà-ÿ]+)\.?\s*(?::\s*(.*))?$/i;
  const TITLE = /^semaine du\s+(\d{1,2})(?:er)?\s*(?:([a-zà-ÿ]+)\.?\s*)?(?:(\d{4})\s*)?au\s+(\d{1,2})(?:er)?\s+([a-zà-ÿ]+)\.?\s+(\d{4})/i;
  const BLOCK = new RegExp(String.raw`^(?:-\s*)?(?:(.+?)\s*:\s*)?` + TM + String.raw`\s*à\s*` + TM + String.raw`(?:\s*\(([\d.,]+)\s*h\))?$`, 'i');
  const SPAN = new RegExp('^' + TM + String.raw`\s*à\s*` + TM + String.raw`\s*(?:,\s*(?:d[iî]ner|pause-repas)\s*:?\s*` + TM + String.raw`\s*à\s*` + TM + String.raw`)?\s*\(([\d.,]+)\s*h\)\s*$`, 'i');
  const LUNCH = new RegExp(String.raw`^(?:pause-repas|pause repas|d[iî]ner|lunch)\s*:?\s*(?:` + TM + String.raw`\s*à\s*` + TM + String.raw`|(\d{1,3})\s*min)`, 'i');
  const XITEM = new RegExp(String.raw`^(?:-\s*)?` + TM + String.raw`\s*à\s*` + TM + String.raw`\s*(.*?)\s*[—-]+\s*total\s*:\s*([\d.,]+)\s*h\s*$`, 'i');
  const lines = String(text || '').split(/\r?\n/).map(l => l.trim().replace(/\s+/g, ' ').replace(/–/g, '—')).filter(Boolean);
  const isStruct = l => DAY.test(l) || TITLE.test(l) || /^total\b/i.test(l) || /^extras\b/i.test(l) || LUNCH.test(l) || BLOCK.test(l) || XITEM.test(l) || /\d/.test(l) && /:/.test(l);
  const headers = new Set(lines.filter(l => !isStruct(l)).map(l => l.toLowerCase()));
  (st.siteList || []).forEach(s => headers.add(s.toLowerCase()));
  const num = v => parseFloat(String(v).replace(',', '.'));
  const out = { days: [], extras: [], feries: [], totals: [], bankUses: [], warnings: [] };
  let title = null, site = null, mode = 'days', day = null, exSite = null, exDate = null;
  const resolve = (d, monName, raw) => {
    const mo = MONTHS[strip(monName)]; if (!mo) { out.warnings.push(`Can’t read the month in “${raw}”.`); return null; }
    let y;
    if (title) { y = title.y; let iso = `${y}-${pad(mo)}-${pad(d)}`; if (iso > title.sat) iso = `${y - 1}-${pad(mo)}-${pad(d)}`; return iso; }
    y = +today.slice(0, 4); let iso = `${y}-${pad(mo)}-${pad(d)}`; if (iso > today) iso = `${y - 1}-${pad(mo)}-${pad(d)}`; return iso;
  };
  const finishDay = () => { if (day) out.days.push(day); day = null; };
  for (const raw of lines) {
    let m;
    if ((m = raw.match(TITLE))) { finishDay(); const y = +m[6], mo = MONTHS[strip(m[5])]; const sat = `${y}-${pad(mo)}-${pad(+m[4])}`; title = { y, sat }; site = null; mode = 'days'; continue; }
    if ((m = raw.match(/^heures? (?:en|de|de la) banque[^:]*:\s*([\d.,]+)\s*h/i))) { finishDay(); const last = out.days[out.days.length - 1]; if (last) out.bankUses.push({ sun: weekStart(last.date), minutes: Math.round(num(m[1]) * 60) }); continue; }
    if (/^total avec banque\b/i.test(raw)) continue;
    if (/^total\b/i.test(raw)) { finishDay(); const t = raw.match(/([\d.,]+)\s*h\s*$/); const last = out.days[out.days.length - 1]; if (t && last) out.totals.push({ sun: weekStart(last.date), minutes: Math.round(num(t[1]) * 60), raw }); mode = 'days'; continue; }
    if ((m = raw.match(/^extras\b(?:\s*[—:-]+\s*(.+))?$/i))) { finishDay(); mode = 'extras'; exSite = m[1] ? m[1].trim() : null; exDate = null; continue; }
    if ((m = raw.match(DAY))) {
      const date = resolve(+m[2], m[3], raw); if (!date) continue;
      if (FR_DAY_IDX[strip(m[1])] !== dow(date)) out.warnings.push(`${raw}: that date is a ${FR_DAYS[dow(date)]}.`);
      const rest = (m[4] || '').trim();
      if (mode === 'extras' && !rest) { exDate = date; continue; }
      finishDay(); mode = 'days';
      if (!rest) continue;
      if (/cong[ée]\s*[—-]+\s*f[ée]ri[ée]|^f[ée]ri[ée]/i.test(rest)) { if (!ferieOn(st, date)) out.feries.push({ date, name: 'Férié' }); continue; }
      if (/cong[ée]\s*[—-]+\s*pluie|^pluie/i.test(rest)) { out.days.push({ date, kind: 'rain' }); continue; }
      if (/^cong[ée]$/i.test(rest)) { out.days.push({ date, kind: 'off' }); continue; }
      let s;
      if ((s = rest.match(SPAN))) {
        day = { date, kind: 'work', site, span: [hm(s[1], s[2]), hm(s[3], s[4])], logged: Math.round(num(s[9]) * 60), blocks: [], lunch: null };
        if (s[5]) day.lunch = { mode: 'times', start: hm(s[5], s[6]), end: hm(s[7], s[8]) };
      } else if ((s = rest.match(/^([\d.,]+)\s*h\b/))) day = { date, kind: 'work', site, span: null, logged: Math.round(num(s[1]) * 60), blocks: [], lunch: null };
      else out.warnings.push(`Skipped “${raw}” — couldn’t read it.`);
      continue;
    }
    if (mode === 'extras') {
      if ((m = raw.match(XITEM))) {
        if (!exDate) { out.warnings.push(`Extra without a date: “${raw}”.`); continue; }
        let mid = m[5]; const wk = mid.match(/(\d{1,2})\s*(?:gars|travailleurs?|hommes?|ouvriers?)\b/i);
        if (!wk) { out.warnings.push(`No worker count in “${raw}”.`); continue; }
        mid = mid.replace(wk[0], ' ').replace(/^[\s:,]+|[\s:,]+$/g, '').replace(/\s*,\s*$/, '').replace(/\s{2,}/g, ' ');
        out.extras.push({ date: exDate, site: exSite || site || '', start: hm(m[1], m[2]), end: hm(m[3], m[4]), workers: +wk[1], desc: mid, logged: Math.round(num(m[6]) * 60) });
        continue;
      }
      if (!isStruct(raw)) { exSite = raw; continue; }
    }
    if (day && (m = raw.match(LUNCH))) { day.lunch = m[5] ? { mode: 'minutes', minutes: +m[5] } : { mode: 'times', start: hm(m[1], m[2]), end: hm(m[3], m[4]) }; continue; }
    if (day && (m = raw.match(BLOCK))) {
      let bs = day.site, label = '';
      const name = (m[1] || '').trim();
      if (name.includes(' — ')) { const i = name.indexOf(' — '); bs = name.slice(0, i).trim(); label = name.slice(i + 3).trim(); headers.add(bs.toLowerCase()); }
      else if (name && headers.has(name.toLowerCase())) bs = name;
      else label = name;
      day.blocks.push({ start: hm(m[2], m[3]), end: hm(m[4], m[5]), site: bs || '', label });
      continue;
    }
    if (!isStruct(raw)) { finishDay(); site = raw; mode = 'days'; continue; }
    out.warnings.push(`Skipped “${raw}”.`);
  }
  finishDay();
  // Turn days into entries; when the logged hours need it, record the lunch that reproduces them.
  const R = rulesOf(st);
  out.entries = {};
  for (const d of out.days) {
    if (d.kind !== 'work') { out.entries[d.date] = { kind: d.kind }; continue; }
    const blocks = d.blocks.length ? d.blocks : d.span ? [{ start: d.span[0], end: d.span[1], site: d.site || '', label: '' }] : [];
    if (!blocks.length) { out.warnings.push(`${frDate(d.date)}: no times found.`); continue; }
    blocks.forEach(b => { if (b.end <= b.start) b.end += 720; });
    const e = { kind: 'work', blocks: blocks.sort((a, b) => a.start - b.start), lunch: d.lunch || { mode: 'default' }, pmBreak: 'auto' };
    let c = calcDay(e, d.date, 0, Infinity, R);
    if (!d.lunch && d.logged != null && (c.paid !== d.logged || c.needsLunch)) {
      const need = c.elapsed + c.pm - d.logged;
      if (need === 0) e.lunch = { mode: 'none' };
      else if (need > 0 && need <= 180) e.lunch = { mode: 'minutes', minutes: need };
      c = calcDay(e, d.date, 0, Infinity, R);
    }
    if (d.logged != null && c.paid !== d.logged) out.warnings.push(`${frDate(d.date)}: logged ${hrs(d.logged)}h, the rules give ${hrs(c.paid)}h.`);
    out.entries[d.date] = e;
  }
  return out;
}
function applyImport(st, imp) {
  const s = clone(st); let added = 0, skipped = 0, xAdded = 0;
  for (const f of imp.feries) if (!ferieOn(s, f.date)) s.feries = feriesOf(s).concat([f]);
  const dates = Object.keys(imp.entries).sort();
  let last = null;
  for (const d of dates) {
    const e = imp.entries[d];
    if (s.entries[d]) { skipped++; continue; }
    s.entries[d] = e; added++;
    if (e.kind === 'work') { for (const b of e.blocks) addKnownSite(s, b.site); const site = e.blocks[0].site; if (site && site !== last && siteAt(s, d) !== site) setSite(s, d, site); if (site) last = site; }
  }
  for (const x of imp.extras) {
    if (s.extras.some(y => y.date === x.date && y.start === x.start && y.end === x.end && y.desc === x.desc)) continue;
    addKnownSite(s, x.site);
    s.extras.push({ id: newId(), date: x.date, site: x.site, start: x.start, end: x.end, workers: x.workers, desc: x.desc }); xAdded++;
  }
  for (const u of imp.bankUses || []) if (!weekBankUse(s, u.sun)) { s.bankUsed = s.bankUsed || []; s.bankUsed.push({ id: newId(), date: addDays(u.sun, 5), minutes: u.minutes, note: `Ajouté à la ${frWeekTitle(u.sun).replace(/^Semaine/, 'semaine')}`, weekSun: u.sun }); }
  const checks = imp.totals.map(t => ({ ...t, computed: calcWeek(s, t.sun).total }));
  return { state: s, added, skipped, extras: xAdded, checks };
}

/* ---------- extras ---------- */
const extraTotal = x => (x.end - x.start) * x.workers;
function extrasForWeek(st, sun) { const end = addDays(sun, 6); return st.extras.filter(x => x.date >= sun && x.date <= end).sort((a, b) => (a.date + pad(a.start)).localeCompare(b.date + pad(b.start))); }
function groupExtras(list) {
  const sites = new Map();
  for (const x of list) {
    if (!sites.has(x.site)) sites.set(x.site, new Map());
    const dm = sites.get(x.site); if (!dm.has(x.date)) dm.set(x.date, []); dm.get(x.date).push(x);
  }
  return [...sites].map(([site, dm]) => ({ site, dates: [...dm].map(([date, items]) => ({ date, items })) }));
}

/* ---------- km (round trip to the day's jobsite) ---------- */
const kmStr = k => String(Math.round(k * 10) / 10);
function dayKm(st, e) {
  if (!e || e.kind !== 'work') return null;
  if (e.km != null && e.km !== '') return { km: +e.km, override: true };
  const sites = [...new Set(e.blocks.map(b => b.site).filter(Boolean))];
  if (!sites.length) return { km: 0, missing: '' };
  const one = (st.siteKm || {})[sites[0]];
  if (one == null || one === '') return { km: 0, missing: sites[0] };
  return { km: Math.round(one * 2 * 10) / 10, multi: sites.length > 1 };
}
function weekKm(st, sun) {
  let km = 0; const missing = new Set(); let multi = 0;
  for (const d of weekDates(sun)) { const r = dayKm(st, st.entries[d]); if (!r) continue; km += r.km; if (r.missing != null) missing.add(r.missing || 'no jobsite'); if (r.multi) multi++; }
  return { km: Math.round(km * 10) / 10, missing: [...missing], multi };
}

/** Km log for a year (taxes): one line per worked day with km. Never part of the weekly summary. */
function kmLog(st, year) {
  const rows = [];
  for (const date of Object.keys(st.entries).sort()) {
    if (!date.startsWith(String(year))) continue;
    const e = st.entries[date]; const r = dayKm(st, e); if (!r) continue;
    const sites = [...new Set(e.blocks.map(b => b.site).filter(Boolean))].join(' / ');
    rows.push({ date, site: sites, km: r.km, missing: r.missing != null, override: !!r.override });
  }
  const total = Math.round(rows.reduce((a, r) => a + r.km, 0) * 10) / 10;
  return { rows, total, missing: rows.filter(r => r.missing).length };
}
function kmLogText(st, year) {
  const L = kmLog(st, year);
  return [`Km ${year}`, ...L.rows.map(r => `${r.date} · ${r.site || '—'} · ${r.missing ? '? km' : kmStr(r.km) + ' km'}`), `Total ${year}: ${kmStr(L.total)} km`].join('\n');
}

/* ---------- banked hours ---------- */
/** Banked hours used to fill a given week (shown in that week's summary). */
const weekBankUse = (st, sun) => (st.bankUsed || []).filter(u => u.weekSun === sun).reduce((a, u) => a + u.minutes, 0);
/** How much of the bank can fill this week: the hours missing to the target, capped by the bank. */
function fillInfo(st, sun) {
  const w = calcWeek(st, sun), used = weekBankUse(st, sun), B = bank(st);
  const missing = Math.max(0, w.target - w.total - used);
  return { worked: w.total, target: w.target, used, missing, balance: B.balance, canUse: Math.min(missing, Math.max(0, B.balance)), complete: w.complete };
}
function useBankForWeek(st, sun, minutes) {
  const f = fillInfo(st, sun);
  if (!(minutes > 0)) return { state: st, error: 'Enter how many hours.' };
  if (minutes > f.balance) return { state: st, error: `Only ${hrs(Math.max(0, f.balance))}h in the bank.` };
  if (minutes > f.missing) return { state: st, error: `This week only needs ${hrs(f.missing)}h.` };
  const s = clone(st); s.bankUsed = s.bankUsed || [];
  s.bankUsed.push({ id: newId(), date: addDays(sun, 5), minutes, note: `Ajouté à la ${frWeekTitle(sun).replace(/^Semaine/, 'semaine')}`, weekSun: sun });
  return { state: s, msg: `${hrs(minutes)}h from the bank added to this week.` };
}
/** Hours over the week's target (40h, or 32h in a holiday week) are banked 1:1.
 *  Weeks under target don't take hours out; hours used are logged by hand in bankUsed. */
function bank(st) {
  const suns = [...new Set(Object.keys(st.entries).map(weekStart))].sort();
  const weeks = suns.map(sun => {
    const w = calcWeek(st, sun);
    // Which days pushed the week over target: walk the week in order, the part of each day past the target is banked from that day.
    const days = []; let run = 0;
    for (const d of w.days) { const p = d.calc ? d.calc.paid : 0; const over = Math.min(p, Math.max(0, run + p - w.target)); if (over > 0) days.push({ date: d.date, minutes: over }); run += p; }
    return { sun, total: w.total, target: w.target, holiday: w.holiday, complete: w.complete, banked: Math.max(0, w.total - w.target), days };
  }).filter(w => w.banked > 0);
  const used = [...(st.bankUsed || [])].sort((a, b) => a.date.localeCompare(b.date));
  const added = [...(st.bankAdded || [])].sort((a, b) => a.date.localeCompare(b.date));
  const earned = weeks.reduce((a, w) => a + w.banked, 0), spent = used.reduce((a, u) => a + u.minutes, 0), addedSum = added.reduce((a, u) => a + u.minutes, 0);
  // History in date order with the balance after each line (earned on a date counts before hours used that date).
  const items = [...weeks.map(w => ({ type: 'earn', date: w.days[w.days.length - 1].date, minutes: w.banked, week: w })), ...added.map(u => ({ type: 'add', date: u.date, minutes: u.minutes, add: u })), ...used.map(u => ({ type: 'use', date: u.date, minutes: u.minutes, use: u }))]
    .sort((a, b) => a.date.localeCompare(b.date) || (a.type === 'use' ? 1 : 0) - (b.type === 'use' ? 1 : 0));
  let bal = 0; for (const it of items) { bal += it.type === 'use' ? -it.minutes : it.minutes; it.balance = bal; }
  return { weeks, used, added, earned, addedSum, spent, balance: earned + addedSum - spent, history: items };
}

/* ---------- search ---------- */
const TAGS = {
  overtime: 'overtime over banked bank surplus temps supplementaire supplementaires heures accumulees ot',
  short: 'short short-day courte journee-courte', full: 'full full-day journee-complete complete',
  split: 'split blocks blocs partage partagee', multisite: 'multi-site multisite two-sites plusieurs-chantiers deux-chantiers',
  nolunch: 'no-lunch nolunch sans-diner pas-de-diner', lunch: 'lunch diner pause-repas pause repas',
  rain: 'rain pluie conge off', off: 'conge off day-off',
  ferie: 'ferie holiday statutory conge-ferie', workedFerie: 'worked-holiday travaille-ferie',
  weekend: 'weekend fin-de-semaine', flag: 'flag flags check warning question verifier a-verifier attention',
  pmbreak: 'pause-pm pm-break afternoon-break', km: 'km kilometrage',
  extra: 'extra extras', used: 'used bank-used utilise banque conge-banque', added: 'added add bank-added deposit ajoute ajout banque before avant',
  week: 'week semaine', under: 'under below short-week manque sous', incomplete: 'incomplete en-cours a-ce-jour'
};
// a tag line also matches its words with spaces ("short day", "no lunch", "pause repas")
const tagText = k => TAGS[k] + ' ' + TAGS[k].replace(/-/g, ' ');
function search(st, q) {
  const raw = strip(q || '').trim(); if (!raw) return [];
  // hour filters: ">9h", ">=8.5", "<6h", "9h+" — under 16h they filter days, above they filter weeks
  const filters = []; let text = raw;
  text = text.replace(/(>=|<=|>|<)\s*(\d+(?:[.,]\d+)?)\s*h?|(\d+(?:[.,]\d+)?)\s*h\s*\+/g, (m, op, n, n2) => { filters.push({ op: op || '>=', v: Math.round(parseFloat((n || n2).replace(',', '.')) * 60) }); return ' '; });
  const phrases = ['short day', 'full day', 'no lunch', 'day off', 'pause repas', 'fin de semaine', 'temps supplementaire', 'multi site', 'two sites', 'bank used', 'short week', 'worked holiday'];
  const terms = []; for (const p of phrases) if (text.includes(p)) { terms.push(p); text = text.replace(p, ' '); }
  terms.push(...text.split(/\s+/).filter(Boolean));
  const hit = t => { const s = strip(t); return terms.every(x => s.includes(x)); };
  const pass = (min, kind) => filters.filter(f => (f.v > 16 * 60) === (kind === 'week')).every(f => f.op === '>' ? min > f.v : f.op === '<' ? min < f.v : f.op === '<=' ? min <= f.v : min >= f.v);
  const wantDays = !filters.length || filters.some(f => f.v <= 16 * 60), wantWeeks = !filters.length || filters.some(f => f.v > 16 * 60);
  const R = rulesOf(st); const out = [];
  const B = bank(st); const bankedDays = new Map(); B.weeks.forEach(w => w.days.forEach(d => bankedDays.set(d.date, d.minutes)));
  const dateWords = d => [d, enDate(d), frDate(d), EN_MON[ymd(d).m - 1], FR_MON[ymd(d).m - 1], ymd(d).y, frWeekTitle(weekStart(d))].join(' ');
  // weeks
  if (wantWeeks && (filters.length || terms.length)) for (const sun of [...new Set(Object.keys(st.entries).map(weekStart))].sort().reverse()) {
    const w = calcWeek(st, sun);
    const tags = [tagText('week'), w.total > w.target ? tagText('overtime') : '', w.complete && w.total < w.target ? tagText('under') : '', w.holiday ? tagText('ferie') : '', w.complete ? '' : tagText('incomplete')];
    const txt = [frWeekTitle(sun), hrs(w.total) + 'h', ...tags].join(' ');
    if ((!terms.length || hit(txt)) && pass(w.total, 'week')) out.push({ type: 'week', date: sun, week: w });
  }
  // days
  if (wantDays) for (const date of Object.keys(st.entries).sort().reverse()) {
    const e = st.entries[date];
    const c = calcWeek(st, weekStart(date)).days.find(x => x.date === date).calc;
    const parts = [dateWords(date)]; const fer = ferieOn(st, date);
    if (fer) parts.push(fer, tagText('ferie'));
    if ([0, 6].includes(dow(date))) parts.push(tagText('weekend'));
    if (e.kind !== 'work') parts.push(tagText(e.kind === 'rain' ? 'rain' : 'off'));
    else {
      for (const b of e.blocks) parts.push(b.site, b.label, h24(b.start), h24(b.end), fr(b.start), fr(b.end));
      parts.push(hrs(c.paid) + 'h', lunchFr(e, R));
      const short = (c.last - c.first) < R.fullDayMin; parts.push(tagText(short ? 'short' : 'full'));
      if (e.blocks.length > 1) parts.push(tagText('split'));
      if (new Set(e.blocks.map(b => b.site).filter(Boolean)).size > 1) parts.push(tagText('multisite'));
      if (e.lunch && e.lunch.mode === 'none') parts.push(tagText('nolunch'));
      if (e.lunch && (e.lunch.mode === 'times' || e.lunch.mode === 'minutes')) parts.push(tagText('lunch'));
      if (e.pmBreak && e.pmBreak !== 'auto') parts.push(tagText('pmbreak'));
      if (e.noAmBreak) parts.push('pause sans-pause no-break');
      if (e.km != null) parts.push(tagText('km'));
      if (c.flags.length) parts.push(tagText('flag'), c.flags.map(f => FLAG_TEXT[f]).join(' '));
      if (bankedDays.has(date)) parts.push(tagText('overtime'));
      if (fer) parts.push(tagText('workedFerie'));
    }
    if ((!terms.length || hit(parts.join(' '))) && (!filters.length || (e.kind === 'work' && pass(c.paid, 'day')))) out.push({ type: 'day', date, entry: e, paid: c ? c.paid : 0, banked: bankedDays.get(date) || 0 });
  }
  // extras & banked hours used (text only)
  if (!filters.length) {
    for (const x of [...st.extras].sort((a, b) => b.date.localeCompare(a.date) || b.start - a.start)) {
      if (hit([tagText('extra'), dateWords(x.date), x.site, x.desc, h24(x.start), h24(x.end), fr(x.start), fr(x.end), 'x' + x.workers, x.workers + ' workers gars'].join(' '))) out.push({ type: 'extra', date: x.date, extra: x });
    }
    for (const u of [...(st.bankUsed || [])].sort((a, b) => b.date.localeCompare(a.date))) {
      if (hit([tagText('used'), dateWords(u.date), u.note, hrs(u.minutes) + 'h'].join(' '))) out.push({ type: 'used', date: u.date, use: u });
    }
    for (const u of [...(st.bankAdded || [])].sort((a, b) => b.date.localeCompare(a.date))) {
      if (hit([tagText('added'), dateWords(u.date), u.note, hrs(u.minutes) + 'h'].join(' '))) out.push({ type: 'added', date: u.date, add: u });
    }
  }
  return out.slice(0, 300);
}

/* ---------- reports & reminder ---------- */
function weeksOver40(st) {
  const suns = [...new Set(Object.keys(st.entries).map(weekStart))].sort().reverse();
  // Over the week's target: 40h, or 32h in a férié week. Exactly at target doesn't count.
  return suns.map(s => { const w = calcWeek(st, s); return { sun: s, total: w.total, target: w.target, holiday: w.holiday }; }).filter(w => w.total > w.target);
}
function reminderDue(st, now = new Date()) {
  const r = st.settings && st.settings.reminder; if (!r || !r.on) return false;
  const t = todayISO(now), d = dow(t), mins = nowMinutes(now), sun = weekStart(t);
  if (st.copied && st.copied[sun]) return false;
  return d > r.dow || (d === r.dow && mins >= r.time);
}

// Your usual day: the most common single start–end on Mon–Thu over the last 8 weeks.
function usualDay(st, today) {
  const from = addDays(today, -56), n = {};
  for (const [d, e] of Object.entries(st.entries || {})) {
    if (d < from || d > today || !e || e.kind !== 'work' || e.blocks.length !== 1) continue;
    const w = dow(d); if (w < 1 || w > 4) continue;
    const k = e.blocks[0].start + '-' + e.blocks[0].end; n[k] = (n[k] || 0) + 1;
  }
  const best = Object.entries(n).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0];
  if (!best || best[1] < 2) return null;
  const [s, e] = best[0].split('-').map(Number); return { start: s, end: e };
}
// Weekdays (Mon–Fri, not fériés) before `today` with nothing logged.
function missingDays(st, sun, today) {
  return weekDates(sun).filter(d => { const w = dow(d); return w >= 1 && w <= 5 && d < today && !st.entries[d] && !ferieOn(st, d) && !vacationOn(st, d); });
}
// Jobsites worked in a week, in order of first use.
function weekSites(st, sun) {
  const out = [];
  for (const d of weekDates(sun)) { const e = st.entries[d]; if (e && e.kind === 'work') for (const bl of e.blocks) { const s = bl.site || siteAt(st, d); if (s && !out.includes(s)) out.push(s); } }
  return out;
}
/* ---------- crew (boss mode) ---------- */
// The file a worker sends to the boss for one week. Photos are filled in by the app (base64 JPEGs).
function weekFile(st, sun, photoData) {
  const w = calcWeek(st, sun), prof = st.profile || {};
  const days = w.days.map(d => {
    const e = d.entry;
    if (!e) return { date: d.date, kind: d.ferie ? 'ferie' : d.vac ? 'vac' : 'none', paid: 0 };
    if (e.kind !== 'work') return { date: d.date, kind: e.kind, paid: 0 };
    return { date: d.date, kind: 'work', paid: d.calc ? d.calc.paid : 0, blocks: e.blocks.map(b => ({ start: b.start, end: b.end, site: b.site || siteAt(st, d.date) || '', label: b.label || '' })) };
  });
  const extras = extrasForWeek(st, sun).map(x => ({ date: x.date, start: x.start, end: x.end, workers: x.workers, desc: x.desc || '', site: x.site || '', photos: (x.photos || []).map(id => photoData ? photoData[id] : null).filter(Boolean) }));
  return { type: 'heures-week', v: 1, name: (prof.name || '').trim(), team: (prof.team || '').trim(), sun, target: w.target, total: w.total, bank: weekBankUse(st, sun), days, extras, summary: summary(st, sun), sent: Date.now() };
}
const crewKey = name => String(name || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');
function readWeekFile(text) {
  let o; try { o = typeof text === 'string' ? JSON.parse(text) : text; } catch (e) { return { error: 'That file isn’t an Heures week file.' }; }
  if (!o || o.type !== 'heures-week' || !Array.isArray(o.days) || !/^\d{4}-\d{2}-\d{2}$/.test(o.sun || '')) return { error: 'That file isn’t an Heures week file.' };
  if (!String(o.name || '').trim()) return { error: 'That file has no worker name. Ask them to add their name in Settings.' };
  return { file: o };
}
// Add a worker's week to the crew. Photos must already be swapped for saved photo ids by the caller.
function crewAdd(st, f) {
  const s = JSON.parse(JSON.stringify(st)); s.crew = s.crew || { workers: {}, weeks: {} };
  const k = crewKey(f.name); const wk = s.crew.workers[k] || { name: f.name.trim(), team: '' };
  wk.name = f.name.trim(); if (!wk.teamSet) wk.team = (f.team || '').trim();
  s.crew.workers[k] = wk; s.crew.weeks[f.sun] = s.crew.weeks[f.sun] || {};
  const replaced = !!s.crew.weeks[f.sun][k];
  s.crew.weeks[f.sun][k] = { ...f, key: k };
  return { state: s, replaced, key: k };
}
function crewWeek(st, sun, team) {
  const c = st.crew || { workers: {}, weeks: {} }; const got = c.weeks[sun] || {};
  const inTeam = k => !team || (c.workers[k] && c.workers[k].team === team);
  const rows = Object.keys(c.workers).filter(inTeam).map(k => {
    const f = got[k], wk = c.workers[k];
    if (!f) return { key: k, name: wk.name, team: wk.team, waiting: true };
    const total = f.total + (f.bank || 0);
    const sites = [...new Set(f.days.flatMap(d => (d.blocks || []).map(b => b.site)).filter(Boolean))];
    const extraH = f.extras.reduce((a, x) => a + extraTotal(x), 0);
    return { key: k, name: wk.name, team: wk.team, file: f, worked: f.total, bank: f.bank || 0, total, target: f.target, over: Math.max(0, total - f.target), sites, extraH };
  }).sort((a, b) => (a.waiting - b.waiting) || a.team.localeCompare(b.team) || a.name.localeCompare(b.name));
  const got2 = rows.filter(r => !r.waiting);
  return { rows, total: got2.reduce((a, r) => a + r.total, 0), extraH: got2.reduce((a, r) => a + r.extraH, 0), teams: [...new Set(Object.values(c.workers).map(w => w.team).filter(Boolean))].sort(), received: got2.length };
}
function crewWeeks(st) { return Object.keys((st.crew || {}).weeks || {}).sort(); }
function crewExtrasText(st, sun, team) {
  const v = crewWeek(st, sun, team); const by = new Map();
  for (const r of v.rows) if (!r.waiting) for (const x of r.file.extras) { if (!by.has(x.site)) by.set(x.site, []); by.get(x.site).push({ ...x, who: r.name }); }
  if (!by.size) return '';
  const out = [frWeekTitle(sun), ''];
  for (const [site, list] of by) {
    out.push(`Extras — ${site || 'Sans chantier'}`, '');
    let last = '';
    for (const x of list.sort((a, b) => (a.date + pad(a.start)).localeCompare(b.date + pad(b.start)))) {
      if (x.date !== last) { if (last) out.push(''); out.push(frDate(x.date).replace(/^./, c => c.toUpperCase())); last = x.date; }
      out.push(`${fr(x.start)} à ${fr(x.end)}${x.desc ? ' : ' + x.desc : ''}, ${x.workers} gars — Total : ${hrs(extraTotal(x))}h (${x.who})`);
    }
    out.push('');
  }
  return out.join('\n').trim();
}

/* ---------- tiny .xlsx writer (no library) ---------- */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zipStore(files) {
  const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
  const u16 = n => [n & 255, (n >>> 8) & 255], u32 = n => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];
  for (const [name, text] of files) {
    const nb = enc.encode(name), data = enc.encode(text), crc = crc32(data);
    const head = [...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(nb.length), ...u16(0)];
    parts.push(Uint8Array.from(head), nb, data);
    cen.push(Uint8Array.from([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(nb.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off)]), nb);
    off += head.length + nb.length + data.length;
  }
  const cenLen = cen.reduce((a, b) => a + b.length, 0);
  const end = Uint8Array.from([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(cenLen), ...u32(off), ...u16(0)]);
  const all = [...parts, ...cen, end]; const out = new Uint8Array(all.reduce((a, b) => a + b.length, 0)); let p = 0; for (const a of all) { out.set(a, p); p += a.length; } return out;
}
// sheets: [{ name, widths:[...], rows:[[cell...]] }]; a cell is a string, a number, or { v, b:true } for bold.
function xlsx(sheets) {
  const x = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const col = i => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  const sheetXml = sh => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${(sh.widths || []).map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.abs(w) || 8}" customWidth="1"${w < 0 || (sh.hidden || []).includes(i) ? ' hidden="1"' : ''}/>`).join('')}</cols><sheetData>${sh.rows.map((r, ri) => `<row r="${ri + 1}">${r.map((c, ci) => {
    if (c == null || c === '') return '';
    if (typeof c === 'object' && c.u && (c.v == null || c.v === '')) return `<c r="${col(ci) + (ri + 1)}" s="4"/>`;
    const o = typeof c === 'object' ? c : { v: c }; const ref = col(ci) + (ri + 1); const st = o.u ? (typeof o.v === 'number' ? ' s="5"' : ' s="4"') : o.b || ri === 0 ? ' s="1"' : (typeof o.v === 'number' ? ' s="2"' : '');
    if (o.u && (o.v == null || o.v === '')) return `<c r="${ref}" s="4"/>`;   // empty cell the boss can fill
    return typeof o.v === 'number' ? `<c r="${ref}"${o.u ? st : o.b || ri === 0 ? ' s="3"' : st}><v>${o.v}</v></c>` : `<c r="${ref}" t="inlineStr"${st}><is><t>${x(o.v)}</t></is></c>`;
  }).join('')}</row>`).join('')}</sheetData>${sh.protect ? '<sheetProtection sheet="1" objects="1" scenarios="1" formatColumns="0" autoFilter="0" sort="0"/>' : ''}</worksheet>`;
  const files = [
    ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((s, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${x(s.name.slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="0.00"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFF7CC"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="164" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/><xf numFmtId="0" fontId="0" fillId="2" borderId="0" xfId="0" applyFill="1" applyProtection="1"><protection locked="0"/></xf><xf numFmtId="164" fontId="0" fillId="2" borderId="0" xfId="0" applyNumberFormat="1" applyFill="1" applyProtection="1"><protection locked="0"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s)]),
  ];
  return zipStore(files);
}
const FR_DAY = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
function crewPayroll(st, sun, team) {
  const v = crewWeek(st, sun, team), h = m => Math.round(m / 60 * 100) / 100;
  const sum = [['Équipe', 'Travailleur', 'Heures travaillées', 'Banque utilisée', 'Total payé', 'Temps supp. (banque)', 'Extras (h)', 'Chantiers']];
  const det = [['Équipe', 'Travailleur', 'Date', 'Jour', 'Début', 'Fin', 'Chantier', 'Heures', 'Note']];
  for (const r of v.rows) {
    if (r.waiting) { sum.push([r.team, r.name, 'Pas reçu', '', '', '', '', '']); continue; }
    sum.push([r.team, r.name, h(r.worked), h(r.bank), h(r.total), h(r.over), h(r.extraH), r.sites.join(', ')]);
    for (const d of r.file.days) {
      const day = FR_DAY[dow(d.date)];
      if (d.kind === 'work') d.blocks.forEach((b, i) => det.push([r.team, r.name, d.date, day, h24(b.start), h24(b.end), b.site, i === 0 ? h(d.paid) : '', b.label]));
      else if (d.kind !== 'none' && dow(d.date) >= 1 && dow(d.date) <= 5) det.push([r.team, r.name, d.date, day, '', '', '', 0, d.kind === 'rain' ? 'Congé — pluie' : d.kind === 'ferie' ? 'Férié' : d.kind === 'vac' ? 'Vacances de la construction' : 'Congé']);
    }
    if (r.bank) det.push([r.team, r.name, '', '', '', '', '', h(r.bank), 'Heures en banque utilisées']);
    det.push([{ v: r.team, b: true }, { v: r.name, b: true }, '', '', '', '', { v: 'Total', b: true }, { v: h(r.total), b: true }, '']);
  }
  return xlsx([{ name: 'Résumé', widths: [16, 22, 18, 16, 12, 20, 11, 34], rows: sum }, { name: 'Détail', widths: [16, 22, 12, 11, 8, 8, 22, 9, 28], rows: det }]);
}
const TS = { PM_RULE_FROM, weekFile, crewKey, readWeekFile, crewAdd, crewWeek, crewWeeks, crewExtrasText, crewPayroll, xlsx, VACATIONS, vacationOn, weekSites, usualDay, missingDays, weekBankUse, fillInfo, useBankForWeek, importText, applyImport, DEFAULT_FERIES, feriesOf, ferieOn, isHolidayWeek, weekHasFerie, bank, kmLog, kmLogText, search, rulesOf, DEFAULT_RULES, dayKm, weekKm, kmStr, clock, parseTimes, clockMin, prevWorkDay, copyDay, knownSites, addKnownSite, TZ, todayISO, nowMinutes, addDays, dow, weekStart, weekDates, hrs, fr, h24, frDate, enDate, frWeekTitle, parse, apply, emptyState, siteAt, setSite, calcDay, calcWeek, weekTarget, projectFinish, summary, extrasForWeek, groupExtras, extraTotal, weeksOver40, reminderDue, FLAG_TEXT, EN_DAYS, FR_DAYS };
if (typeof module !== 'undefined' && module.exports) module.exports = TS; else root.TS = TS;
})(this);
