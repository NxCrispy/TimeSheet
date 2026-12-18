/* ---------- boss: Crew tab, Pay tab (Excel files), demo crew ---------- */
const BOSS = (() => {
  const L = (en, fr) => (LANG === 'fr' ? fr : en);
  const $b = s => document.querySelector(s);
  const e2 = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const h2 = m => Math.round(m / 60 * 100) / 100;
  const hs = m => TS.hrs(m) + 'h';
  const NIVA = 'NÏVA Construction Inc.';
  const B = { on: false, real: {}, people: {}, wk: null, mode: 'hours', sel: null, selWk: null, payWk: null, payYear: null, payMonth: null };

  /* ----- demo crew: 4 made-up workers, the last 8 weeks, always the same ----- */
  const SECTOR = { 'NCH': L('Institutional and commercial', 'Institutionnel et commercial'), 'École': L('Institutional and commercial', 'Institutionnel et commercial'), 'Condos Laval': L('Residential', 'Résidentiel') };
  function demoCrew() {
    const people = [
      { uid: 'demo1', name: 'Alex Roy', trade: L('Carpenter-joiner', 'Charpentier-menuisier'), ccq: '1234567', sites: ['NCH', 'École'] },
      { uid: 'demo2', name: 'Kevin Gagnon', trade: L('Carpenter-joiner', 'Charpentier-menuisier'), ccq: '2345678', sites: ['École'], employer: 'Coffrage Laval inc.' },
      { uid: 'demo3', name: 'Marc Tremblay', trade: L('Carpenter-joiner (apprentice)', 'Charpentier-menuisier (apprenti)'), ccq: '3456789', sites: ['École', 'Condos Laval'] },
      { uid: 'demo4', name: 'Sam Leblanc', trade: L('Carpenter-joiner', 'Charpentier-menuisier'), ccq: '4567890', sites: ['NCH'] },
    ];
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const pick = a => a[Math.floor(rnd() * a.length)];
    const thisSun = TS.weekStart(today);
    const ext = ['Démolir un mur pas prévu au plan', 'Refaire un cadrage mal mesuré', 'Ajouter des blocages pour les cabinets', 'Changer des portes livrées en retard', 'Réparer un plancher endommagé'];
    return people.map((p, pi) => {
      const s = TS.emptyState(); s.profile = { name: p.name };
      for (let w = 8; w >= 0; w--) {
        const sun = TS.addDays(thisSun, -7 * w);
        for (let d = 1; d <= 5; d++) {
          const date = TS.addDays(sun, d);
          if (date > today || (w === 0 && date === today && TS.nowMinutes() < 900)) continue;
          if (TS.ferieOn(s, date) || TS.vacationOn(s, date)) continue;
          if (w === 0 && pi === 2 && d >= 3) continue;               // Marc hasn't logged the end of this week yet
          const r = rnd();
          if (r < 0.04) { s.entries[date] = { kind: 'rain' }; continue; }
          const site = p.sites.length > 1 && rnd() < 0.4 ? p.sites[1] : p.sites[0];
          const start = pick([390, 390, 390, 420]);
          const end = d === 5 ? pick([660, 690, 720, 735]) : pick([915, 915, 930, 945, 960, 975]);
          s.entries[date] = { kind: 'work', blocks: [{ start, end, site }], lunch: { mode: 'default' }, pmBreak: 'auto' };
          if (rnd() < 0.16) s.extras.push({ id: 'dx' + pi + date, date, start: end, end: end + pick([60, 90, 120]), workers: pick([1, 2]), desc: pick(ext), site, photos: [] });
        }
        if (w > 0 && w < 8 && rnd() < 0.12) { const w2 = TS.calcWeek(s, sun); if (w2.total < w2.target) s.bankUsed.push({ id: 'du' + pi + sun, date: TS.addDays(sun, 5), minutes: Math.min(w2.target - w2.total, 240), note: '', weekSun: sun }); }
      }
      return { employer: NIVA, ...p, st: s, demo: true };
    });
  }

  /* ----- the crew: you, approved workers (their phone sends a copy of their hours), and the demo crew ----- */
  /* Boss fixes: the boss corrects a worker's day. Saved at companies/niva/members/{uid}/fixes/{date};
     the worker's phone applies it, tells them, then removes it. Until then the boss sees the fix on top of their hours. */
  B.fixes = {};
  B.bankFixes = {};
  // Leave out what he logged while he was away (left or archived): that was for another company.
  function withoutAway(s0, m) {
    const per = [...(m.away || []), ...(m.awayFrom ? [{ from: m.awayFrom, to: '9999-12-31' }] : [])];
    if (!per.length) return s0;
    const out = d => per.some(p => d >= p.from && d <= p.to);
    const entries = {}; for (const [d, e] of Object.entries(s0.entries)) if (!out(d)) entries[d] = e;
    return { ...s0, entries, extras: (s0.extras || []).filter(x => !out(x.date)), bankUsed: (s0.bankUsed || []).filter(u => !out(u.date)),
      bankAdded: (s0.bankAdded || []).filter(a => String(a.id).startsWith('bank-') || !out(a.date)) };
  }
  function withFixes(s0, uid) {
    const f = B.fixes[uid] || {}, bf = B.bankFixes[uid] || [];
    if (!Object.keys(f).length && !bf.length) return s0;
    const s1 = { ...s0, entries: { ...s0.entries }, bankAdded: [...(s0.bankAdded || []), ...bf.filter(x => !(s0.bankAdded || []).some(a => a.id === x.id))] };
    for (const [date, e] of Object.entries(f)) { if (e) s1.entries[date] = e; else delete s1.entries[date]; }
    return s1;
  }
  function dayToText(p, date) {
    const e = p.st.entries[date]; if (!e) return '';
    if (e.kind === 'rain') return 'pluie'; if (e.kind !== 'work') return 'congé';
    const site0 = TS.siteAt(p.st, date) || '';
    return e.blocks.slice().sort((a, b) => a.start - b.start).map(b => `${TS.fr(b.start)}-${TS.fr(b.end)}${(b.site || site0) ? ' ' + (b.site || site0) : ''}`).join(', ');
  }
  function fixParse(p, date, text) {
    const t = String(text || '').trim();
    if (!t) return { entry: null };
    const c = { today: date, viewSun: TS.weekStart(date), sites: TS.knownSites(p.st) };
    const it = TS.parse(t, c); if (!it) return { error: L('Type the hours, e.g. 630-315 NCH', 'Tapez les heures, ex. 630-315 NCH') };
    if (it.type === 'error') return { error: it.message };
    const base = { ...p.st, entries: { ...p.st.entries } }; delete base.entries[date];
    const r = TS.apply(base, it, c); if (r.error) return { error: r.error };
    return { entry: r.state.entries[date] || null };
  }
  // structured day editor (same fields as the Log): blocks of Started/Finished/Jobsite, no lunch, no morning break
  const tIn = m => TS.fr(m).replace(/^(\d+)(\d\d)$/, (x, h, mm) => mm === '00' ? h + 'h' : h + 'h' + mm);
  function edFrom(p, date) { const e = p.st.entries[date], site0 = TS.siteAt(p.st, date) || TS.knownSites(p.st)[0] || '';
    if (!e) return { kind: 'work', blocks: [{ s: '', e: '', site: site0 }], nolunch: false, nobreak: false, empty: true };
    if (e.kind !== 'work') return { kind: e.kind === 'rain' ? 'rain' : 'off', blocks: [{ s: '', e: '', site: site0 }], nolunch: false, nobreak: false };
    return { kind: 'work', blocks: e.blocks.slice().sort((a, b) => a.start - b.start).map(b => ({ s: tIn(b.start), e: tIn(b.end), site: b.site || site0 })), nolunch: !!(e.lunch && e.lunch.mode === 'none'), nobreak: !!e.noAmBreak }; }
  const tNorm = v => String(v || '').trim().toLowerCase().replace(/[h:.\s]/g, '');
  function edParse(p, date, ed) {
    if (ed.kind === 'off') return fixParse(p, date, 'congé'); if (ed.kind === 'rain') return fixParse(p, date, 'pluie');
    if (ed.q != null && !B.edMore && ed.blocks.length < 2) { const q = String(ed.q).trim(); if (!q) return { entry: null };
      const pr = fixParse(p, date, q + (ed.blocks[0] && ed.blocks[0].site ? ' ' + ed.blocks[0].site : '')); if (pr.error || !pr.entry) return pr;
      const e = { ...pr.entry }; if (ed.nolunch) e.lunch = { ...(e.lunch || {}), mode: 'none' }; if (ed.nobreak) e.noAmBreak = true; else delete e.noAmBreak; return { entry: e }; }
    const bl = ed.blocks.filter(b => tNorm(b.s) || tNorm(b.e)); if (!bl.length) return { entry: null };
    if (bl.some(b => !tNorm(b.s) || !tNorm(b.e))) return { error: L('Enter the start and finish times.', 'Entrez l’heure de début et de fin.') };
    const pr = fixParse(p, date, bl.map(b => `${tNorm(b.s)}-${tNorm(b.e)}${b.site ? ' ' + b.site : ''}`).join(', ')); if (pr.error || !pr.entry) return pr;
    const e = { ...pr.entry }; if (ed.nolunch) e.lunch = { ...(e.lunch || {}), mode: 'none' }; if (ed.nobreak) e.noAmBreak = true; else delete e.noAmBreak; return { entry: e }; }
  function edHtml(p, date) {
    const ed = B.ed, pr = edParse(p, date, ed), sites = TS.knownSites(p.st), work = ed.kind === 'work', more = !!B.edMore || ed.blocks.length > 1 || ed.nolunch || ed.nobreak;
    const orig = ((B.fixOrig || {})[p.uid] || {})[date], first = e2(p.name.split(' ')[0]);
    const quick = work && !more, b0 = ed.blocks[0] || {}, qv = ed.q != null ? ed.q : (b0.s && b0.e ? `${b0.s}-${b0.e}` : ''), u = quick ? TS.usualDay(p.st, date) : null;
    return `<div class="bedit"><b>${e2(dayLbl(date))}</b>
      ${quick ? `<div class="sitepick"><label>${L('Jobsite', 'Chantier')}</label><select data-besite="0">${[...new Set([b0.site, ...sites])].filter(Boolean).map(x => `<option ${x === b0.site ? 'selected' : ''}>${e2(x)}</option>`).join('')}</select><button type="button" class="btn small ghost" data-bek="off">Congé</button></div>
        <div class="bedq"><input data-beq="1" value="${e2(qv)}" placeholder="${L('Enter hours (ex. 630-315)', 'Heures (ex. 630-315)')}" aria-label="${L('Hours', 'Heures')}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done"><button type="button" class="btn vest" data-bedok="${date}" ${pr.error ? 'disabled' : ''}>${L('Save', 'Enregistrer')}</button></div>
        ${u ? `<button type="button" class="btn small ghost usualbtn" data-beusual="${TS.fr(u.start)}-${TS.fr(u.end)}">${L('Usual day', 'Journée habituelle')} · ${TS.h24(u.start)}–${TS.h24(u.end)}</button>` : ''}`
      : work ? ed.blocks.map((b, i) => `<div class="bedb"><label class="stack-l">${L('Started', 'Début')}<input data-bes="${i}" value="${e2(b.s)}" placeholder="6h30" autocomplete="off"></label><label class="stack-l">${L('Finished', 'Fin')}<input data-bee="${i}" value="${e2(b.e)}" placeholder="15h15" autocomplete="off"></label>
        ${more ? `<label class="stack-l">${L('Jobsite', 'Chantier')}<select data-besite="${i}">${[...new Set([b.site, ...sites])].filter(Boolean).map(x => `<option ${x === b.site ? 'selected' : ''}>${e2(x)}</option>`).join('')}</select></label>${ed.blocks.length > 1 ? `<button type="button" class="linkbtn" data-berm="${i}">${L('Remove this block', 'Retirer ce bloc')}</button>` : ''}` : ''}</div>`).join('')
        + (more ? `<label class="chk"><input type="checkbox" data-benl="1" ${ed.nolunch ? 'checked' : ''}> ${L('No lunch taken', 'Pas de dîner')}</label><label class="chk"><input type="checkbox" data-benb="1" ${ed.nobreak ? 'checked' : ''}> ${L('No morning break (+15 min)', 'Pas de pause du matin (+15 min)')}</label><div class="bar" style="margin:6px 0"><button type="button" class="btn ghost small" data-beadd="1">+ ${L('Add a block (split day)', 'Ajouter un bloc (journée séparée)')}</button></div>
          <div class="bedk"><button type="button" class="bx2" data-bek="off">${L('Day off', 'Congé')}</button><button type="button" class="bx2" data-bek="rain">${L('Rain', 'Pluie')}</button></div>` : '')
        : `<div class="hint" style="margin:6px 0">${ed.kind === 'rain' ? L('Rain day', 'Journée de pluie') : L('Day off', 'Congé')}</div><button type="button" class="btn ghost small" data-bek="work">${L('Change to a work day', 'Changer pour une journée de travail')}</button>`}
      <div class="bedpv ${pr.error ? 'err' : ''}" id="bedPv">${pr.error ? e2(pr.error) : e2(fixSummary(pr.entry, p, date))}</div>
      <div class="bar bedbar">${quick ? '' : `<button type="button" class="abig vestb" data-bedok="${date}" ${pr.error ? 'disabled' : ''}>${L('Save', 'Enregistrer')}</button>`}<button type="button" class="btn ghost" data-bedx="1">${L('Cancel', 'Annuler')}</button>${work ? `<button type="button" class="btn ghost" data-besame="1">${L('Same as the day before', 'Comme la veille')}</button><button type="button" class="linkbtn" data-bemore="1">${more ? L('Fewer options', 'Moins d’options') : L('More options', 'Plus d’options')}</button>` : ''}</div>
      ${orig !== undefined ? `<button type="button" class="btn ghost" data-bereset="1" style="width:100%;margin-top:8px">↺ ${L(`Reset to what ${first} entered`, `Revenir à ce que ${first} a entré`)}</button>` : ''}
      <div class="hint" style="margin-top:6px">${L(`${first} is told when you save.`, `${first} est avisé quand vous enregistrez.`)}</div>
      <button type="button" class="btn ghost bedclr" data-beclr="1">${L('Clear this day', 'Effacer cette journée')}</button></div>`;
  }
  function fixSummary(e, p, date) {
    if (!e) return L('Not logged', 'Pas entré');
    if (e.kind === 'rain') return L('Rain day', 'Journée de pluie'); if (e.kind !== 'work') return L('Day off', 'Congé');
    const c = TS.calcDay(e, date, 0, 2400), site0 = TS.siteAt(p.st, date) || '';
    return e.blocks.map(b => `${hm(b.start)}–${hm(b.end)}${(b.site || site0) ? ' ' + (b.site || site0) : ''}`).join(', ') + ` · ${hh(c.paid)}`;
  }
  async function saveFix(p, date, entry) {
    B.fixOrig = B.fixOrig || {}; B.fixOrig[p.uid] = B.fixOrig[p.uid] || {};
    if (B.fixOrig[p.uid][date] === undefined) { const raw = ((B.real[p.uid] || {}).entries || {})[date]; B.fixOrig[p.uid][date] = JSON.stringify(raw === undefined ? null : raw); }   // what the worker entered, kept for "Reset"
    B.fixes[p.uid] = B.fixes[p.uid] || {}; B.fixes[p.uid][date] = entry;
    if (p.demo) return;
    const me = ACCT.state.member || {};
    await FB.setDoc(FB.doc(ACCT.state.db, 'companies', 'niva', 'members', p.uid, 'fixes', date), { date, entry: JSON.stringify(entry), orig: B.fixOrig[p.uid][date], byName: me.name || L('Your boss', 'Votre boss'), at: Date.now() });
  }
  function crew() {
    const me = ACCT.state.user, m = ACCT.state.member || {};
    const list = [];
    if (me) list.push({ uid: me.uid, name: m.name || L('You', 'Vous'), trade: m.trade || '', ccq: m.ccq || '', employer: m.employer || NIVA, st, me: true });
    for (const x of ACCT.state.crew || []) {
      if (!me || x.uid === me.uid || x.role === 'pending') continue;
      const r = B.real[x.uid], former = x.role === 'left' || x.role === 'archived';
      list.push({ uid: x.uid, name: x.name, trade: x.trade || '', ccq: x.ccq || '', employer: x.employer || NIVA, st: withoutAway(withFixes(r || TS.emptyState(), x.uid), x), away: [...(x.away || []), ...(x.awayFrom ? [{ from: x.awayFrom }] : [])], waiting: !r && !former, former, role: x.role, leftAt: x.leftAt });
    }
    return list;
  }
  const lockOf = sun => { const d = TS.addDays(sun, 9); /* Tuesday noon after the week */ return today > d || (today === d && TS.nowMinutes() >= 720); };
  const lockText = sun => lockOf(sun) ? L('Locked · ready for pay', 'Verrouillée · prête pour la paie') : sun > TS.weekStart(today) ? '' : L(`Open until ${TS.enDate(TS.addDays(sun, 9))}, noon`, `Ouverte jusqu’au ${TS.frDate(TS.addDays(sun, 9))} à midi`);
  const wkLabel = sun => LANG === 'fr' ? TS.frWeekTitle(sun) : `Week of ${TS.enDate(sun)} – ${TS.enDate(TS.addDays(sun, 6))}`;
  const MO = { fr: ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'], en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] };
  const wkShort = sun => { const e = TS.addDays(sun, 6), m = MO[LANG === 'fr' ? 'fr' : 'en'], a = +sun.slice(8), b = +e.slice(8), ma = m[+sun.slice(5, 7) - 1], mb = m[+e.slice(5, 7) - 1]; return LANG === 'fr' ? (ma === mb ? `${a} au ${b} ${mb}` : `${a} ${ma} au ${b} ${mb}`) : (ma === mb ? `${ma} ${a} – ${b}` : `${ma} ${a} – ${mb} ${b}`); };
  const dayLbl = d => LANG === 'fr' ? TS.frDate(d) : TS.enDate(d);
  const payTarget = () => { const w = TS.weekStart(today); return TS.dow(today) >= 5 ? w : TS.addDays(w, -7); };
  // weeks sent to the accountant, shared by the bosses: office/paysent { weeks: { 'sun|company': { by, at } } }
  const sentOf = sun => (B.sent || {})[`${sun}|${payEmp()}`] || null;
  const dShort = at => new Date(at).toLocaleDateString(LANG === 'fr' ? 'fr-CA' : 'en-CA', { day: 'numeric', month: 'short' });
  function sendChecks(sun) {
    const out = [], s0 = sentOf(sun), tgt = payTarget(), started = Object.keys(B.sent || {}).some(k => k.endsWith('|' + payEmp()));
    if (s0) out.push(L(`Already sent on ${dShort(s0.at)} by ${s0.by}.`, `Déjà envoyée le ${dShort(s0.at)} par ${s0.by}.`));
    if (sun !== tgt) out.push(L(`Today, the week to send is normally ${wkShort(tgt)}.`, `Aujourd’hui, la semaine à envoyer est normalement celle du ${wkShort(tgt)}.`));
    const prev = TS.addDays(sun, -7); if (started && !s0 && !sentOf(prev)) out.push(L(`The week of ${wkShort(prev)} was never sent.`, `La semaine du ${wkShort(prev)} n’a jamais été envoyée.`));
    if (missingFor(sun).length) out.push(L('Some hours are missing.', 'Il manque des heures.'));
    return out;
  }
  async function markSent(sun, on) {
    const k = `${sun}|${payEmp()}`, v = on ? { by: (ACCT.state.member || {}).name || L('Boss', 'Boss'), at: Date.now() } : null;
    B.sent = { ...(B.sent || {}), [k]: v }; if (!v) delete B.sent[k]; renderPay();
    try { if (ACCT.state.db) await FB.setDoc(FB.doc(ACCT.state.db, 'companies', 'niva', 'office', 'paysent'), { weeks: { [k]: v || FB.deleteField() } }, { merge: true }); }
    catch (e) { toast(L('Couldn’t save that the week was sent.', 'Impossible d’enregistrer l’envoi de la semaine.'), false); }
  }
  let sentSub = null;
  function watchSent() { if (sentSub || !ACCT.state.db) return; sentSub = FB.onSnapshot(FB.doc(ACCT.state.db, 'companies', 'niva', 'office', 'paysent'), d => { B.sent = d.exists() ? (d.data().weeks || {}) : {}; renderPay(); }, () => {}); }
  const lastLocked = () => { let s = TS.weekStart(today); while (!lockOf(s)) s = TS.addDays(s, -7); return s; };
  const dblAll = () => (st.settings.dbl = st.settings.dbl || {});
  const dblOf = (uid, date) => ((st.settings.dbl || {})[uid] || {})[date] || 0;   // minutes paid double that day, -1 = whole day
  // Double time also changes the worker's bank: the app sends him the difference as a bank correction, so his own app shows the same bank.
  function setDbl(uid, date, min) {
    const p = crew().find(x => x.uid === uid), sun = TS.weekStart(date), fixOf = () => { const i = weekInfo(p, sun); return i.overRaw - i.over; };
    const before = p ? fixOf() : 0;
    const a = dblAll(); a[uid] = a[uid] || {}; if (min) a[uid][date] = min; else delete a[uid][date];
    const sent = (st.settings.dblSent = st.settings.dblSent || {}); sent[uid] = sent[uid] || {}; const wasSent = !!sent[uid][sun]; sent[uid][sun] = true;
    if (p && !p.demo) {
      const after = fixOf();
      const minutes = wasSent ? -(after - before) : -after;
      if (minutes) {
        const id = 'bank-' + Date.now(), note = L(`Double time, week of ${TS.enDate(sun)}`, `Temps double, semaine du ${TS.frDate(sun)}`);
        if (p.me) (st.bankAdded = st.bankAdded || []).push({ id, date: today, minutes, note });
        else { B.bankFixes[uid] = [...(B.bankFixes[uid] || []), { id, date: today, minutes, note }];
          FB.setDoc(FB.doc(ACCT.state.db, 'companies', 'niva', 'members', uid, 'fixes', id), { kind: 'bank', date: today, minutes, note, byName: (ACCT.state.member || {}).name || '', at: Date.now() }).catch(() => {}); }
        if (typeof XS !== 'undefined') XS.log(L(`${p.name}: double time ${TS.enDate(date)} → bank ${minutes > 0 ? '+' : '−'}${Math.abs(minutes) / 60}h`, `${p.name} : temps double ${TS.frDate(date)} → banque ${minutes > 0 ? '+' : '−'}${Math.abs(minutes) / 60}h`));
      }
    }
    persist();
  }
  // Bank balance after double time: hours paid x2 come out of what would have gone to the bank.
  function bankFix(p) { let fix = 0; const days = (st.settings.dbl || {})[p.uid] || {}, sent = ((st.settings.dblSent || {})[p.uid]) || {}; for (const sun of new Set(Object.keys(days).map(TS.weekStart))) { if (sent[sun]) continue; const i = weekInfo(p, sun); fix += i.overRaw - i.over; } return fix; }   // weeks already sent as bank corrections are in the worker's own bank
  function weekInfo(p, sun) {
    const w = TS.calcWeek(p.st, sun), used = TS.weekBankUse(p.st, sun) || 0;
    const sites = TS.weekSites(p.st, sun);
    const missing = w.days.filter(d => { const k = TS.dow(d.date); return k >= 1 && k <= 5 && d.date < today && !d.entry && !d.ferie && !d.vac; }).length;
    const ex = TS.extrasForWeek(p.st, sun);
    // Double time: days the boss marked (kept in the boss's settings). Those hours are paid x2 and don't go to the bank.
    const dbl = {}; let dblMin = 0;
    for (const d of w.days) { const m0 = dblOf(p.uid, d.date), m = m0 < 0 ? 1e9 : m0; if (m && d.entry && d.entry.kind === 'work' && d.calc) { dbl[d.date] = Math.min(m, d.calc.paid); dblMin += dbl[d.date]; } }
    const rest = w.total - dblMin, over = Math.max(0, rest - w.target);
    return { w, used, sites, missing, ex, worked: w.total, dbl, dblMin, reg: rest - over, paid: Math.min(w.target, w.total + used), over, overRaw: Math.max(0, w.total - w.target), exMin: ex.reduce((a, x) => a + TS.extraTotal(x), 0) };
  }

  /* ----- Crew tab ----- */
  function render() {
    if (!B.on) return;
    if (B.sel) return renderPerson();
    const sun = B.wk, list = crew(), cur = TS.weekStart(today);
    const pend = (ACCT.state.crew || []).filter(x => x.role === 'pending');
    let h = `<div class="bwk"><button type="button" class="bnav" data-bw="-1" aria-label="${L('Previous week', 'Semaine précédente')}">‹</button><div><b>${e2(wkLabel(sun))}</b><div class="hint">${e2(lockText(sun))}${sun !== cur ? ` · <button type="button" class="linkbtn" data-bw="0">${L('this week', 'cette semaine')}</button>` : ''}</div></div><button type="button" class="bnav" data-bw="1" ${sun >= cur ? 'disabled' : ''} aria-label="${L('Next week', 'Semaine suivante')}">›</button></div>`;
    if (pend.length && sun === cur) h += `<div class="grp">${L('To do', 'À faire')}</div><section class="card">${pend.map(x => `<div class="arow"><div><b>${e2(x.name)}</b><div class="hint">${L('Wants to join the crew', 'Veut rejoindre l’équipe')}</div></div><div class="bar" style="margin:0;flex-wrap:nowrap"><button class="btn small vest" type="button" data-appr="${x.uid}">${L('Approve', 'Approuver')}</button><button class="btn small ghost" type="button" data-decl="${x.uid}">${L('No', 'Non')}</button></div></div>`).join('')}</section>`;
    h += `<div class="bseg"><button type="button" data-bm="hours" class="${B.mode === 'hours' ? 'on' : ''}">${L('Hours', 'Heures')}</button><button type="button" data-bm="bank" class="${B.mode === 'bank' ? 'on' : ''}">${L('Banked hours', 'Banque d’heures')}</button></div>`;
    let tot = 0, totBank = 0;
    const former = list.filter(p => p.former);
    const rows = list.filter(p => !p.former).map(p => {
      const i = weekInfo(p, sun), bal = TS.bank(p.st).balance - bankFix(p); tot += i.worked; totBank += bal;
      const note = p.waiting ? L('Hours not received yet', 'Heures pas encore reçues') : [p.employer && p.employer !== NIVA ? `<span class="bemp">${e2(p.employer)}</span>` : '', i.sites.join(', '), i.missing ? `<span class="bwarn">${i.missing} ${L(i.missing > 1 ? 'days missing' : 'day missing', i.missing > 1 ? 'jours manquants' : 'jour manquant')}</span>` : '', i.ex.length ? `${i.ex.length} extra${i.ex.length > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ');
      const right = B.mode === 'hours'
        ? `<b>${hs(i.worked)}</b><div class="bbar"><i style="width:${Math.min(100, i.worked / (i.w.target || 2400) * 100)}%"></i></div>`
        : `<b>${hs(bal)}</b><div class="hint">${L('in the bank', 'en banque')}</div>`;
      return `<button type="button" class="arow bper" data-bp="${p.uid}"><div><b>${e2(p.name)}${p.me ? ` <span class="hint">· ${L('you', 'vous')}</span>` : ''}${p.demo ? ' <span class="bdemo">demo</span>' : ''}</b><div class="hint">${note || '—'}</div></div><div style="text-align:right;flex-shrink:0">${right}</div></button>`;
    });
    h += `<section class="card">${rows.join('') || `<p class="hint">${L('No workers yet. Share the crew code from Settings.', 'Aucun employé pour l’instant. Partagez le code d’équipe dans Réglages.')}</p>`}</section>`;
    if (typeof XS !== 'undefined') { h += XS.crewArchHtml(); XS.autoLink(); }
    if (former.length) h += `<details class="bformer"><summary>${L('Former workers', 'Anciens employés')} · ${former.length}</summary><section class="card">${former.map(p => `<button type="button" class="arow bper" data-bp="${p.uid}"><div><b>${e2(p.name)}</b><div class="hint">${p.role === 'left' ? L('Left the company', 'A quitté la compagnie') : L('Archived', 'Archivé')}${p.employer !== NIVA ? ' · ' + e2(p.employer) : ''}</div></div><span class="hint">›</span></button>`).join('')}</section></details>`;
    h += `<p class="hint" style="text-align:center">${B.mode === 'hours' ? L(`Total this week: ${hs(tot)}`, `Total cette semaine : ${hs(tot)}`) : L(`Total in the bank: ${hs(totBank)}`, `Total en banque : ${hs(totBank)}`)}</p>`;
    $b('#bossCrew').innerHTML = h;
  }

  function renderPerson() {
    const p = crew().find(x => x.uid === B.sel); if (!p) { B.sel = null; return render(); }
    const bk = TS.bank(p.st), cur = TS.weekStart(today);
    let h = `<div class="bwk"><button type="button" class="bnav" data-bback="1">‹</button><div style="flex:1"><b style="font-size:20px">${e2(p.name)}</b><div class="hint">${e2(p.trade || '')}</div></div></div>`;
    if (B.selWk) {
      const sun = B.selWk, i = weekInfo(p, sun);
      h += `<div class="grp">${e2(wkLabel(sun))} · ${hs(i.worked)}</div><section class="card">`;
      for (const d of i.w.days) {
        const k = TS.dow(d.date); const e = d.entry;
        if (!e && (k === 0 || k === 6)) continue;
        let right, sub = '';
        if (!e) right = d.ferie ? `<span class="hint">${L('Holiday', 'Férié')}</span>` : d.vac ? `<span class="hint">${L('Vacation', 'Vacances')}</span>` : d.date < today ? `<span class="bwarn">${L('Not logged', 'Pas entré')}</span>` : '<span class="hint">—</span>';
        else if (e.kind !== 'work') right = `<span class="hint">${e.kind === 'rain' ? L('Rain', 'Pluie') : L('Off', 'Congé')}</span>`;
        else { right = `<b>${hs(d.calc ? d.calc.paid : 0)}</b>`; sub = e.blocks.map(b => `${TS.h24(b.start)}–${TS.h24(b.end)}${b.site || TS.siteAt(p.st, d.date) ? ' · ' + e2(b.site || TS.siteAt(p.st, d.date)) : ''}`).join(', '); }
        let x2 = '';
        if (e && e.kind === 'work' && d.calc && d.calc.paid) {
          const m = i.dbl[d.date] || 0, on = m > 0;
          x2 = `<div class="bx2row"><button type="button" class="bx2 ${on ? 'on' : ''}" data-bx2="${d.date}" aria-pressed="${on}">${on ? '✓ ' : ''}${L('Double time', 'Temps double')}</button>${on ? `<label class="hint">${L('hours', 'heures')} <input data-bx2h="${d.date}" inputmode="decimal" value="${h2(m)}"></label>` : ''}</div>`;
        }
        if (B.edit === d.date) {
          if (!B.ed || B.edDate !== d.date) { B.ed = edFrom(p, d.date); B.edDate = d.date; }
          h += edHtml(p, d.date);
          continue;
        }
        const fixed = B.fixes[p.uid] && d.date in B.fixes[p.uid];
        const edBtn = p.me || p.former ? '' : `<button type="button" class="linkbtn bedbtn" data-bed="${d.date}">${L('Edit', 'Modifier')}</button>`;
        h += `<div class="arow${x2 ? ' bx2day' : ''}"><div><b>${e2(dayLbl(d.date))}</b>${fixed ? ` <span class="bpill open">${L('Changed by you', 'Modifié par vous')}</span>` : ''}<div class="hint">${sub}</div>${x2}${edBtn}</div>${right}</div>`;
      }
      if (i.dblMin || i.overRaw) h += `<div class="arow"><span>${L('Regular', 'Régulier')} ${hs(i.reg)}${i.dblMin ? ` · <b>${L('Double time', 'Temps double')} ${hs(i.dblMin)}</b>` : ''}</span><span class="hint">${L('To the bank', 'En banque')} ${hs(i.over)}</span></div>`;
      if (i.used) h += `<div class="arow"><span>${L('Bank hours used', 'Heures de banque utilisées')}</span><b>+${hs(i.used)}</b></div>`;
      h += `</section>`;
      if (i.ex.length) h += `<div class="grp">Extras</div><section class="card">${i.ex.map(x => `<div class="arow"><div><b>${e2(dayLbl(x.date))} · ${TS.h24(x.start)}–${TS.h24(x.end)}</b><div class="hint">${e2(x.desc || '')}${x.site ? ' · ' + e2(x.site) : ''}</div></div><b>${hs(TS.extraTotal(x))}</b></div>`).join('')}</section>`;
      if (typeof XS !== 'undefined' && !p.demo) { const n = XS.noteOf(p.uid, sun) || {};
        h += `<div class="grp">${L('Note for this week', 'Note pour cette semaine')}</div><section class="card"><textarea id="bNote" rows="2" placeholder="${L('ex. paid at 35.5 h, last day March 2', 'ex. payé à 35,5 h, fin d’emploi le 2 mars')}" style="width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:9px 10px;border:1px solid var(--line,#ddd);border-radius:10px">${e2(n.t || '')}</textarea>
          <label class="xsx" style="border:0"><input type="checkbox" id="bNoteMail" ${n.t ? (n.mail ? 'checked' : '') : 'checked'}><span>${L('Put it in the accountant email', 'Mettre dans le courriel de la comptable')}</span></label>
          ${n.t ? `<div class="hint">${e2(n.by)} · ${new Date(n.at).toLocaleString('fr-CA', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</div>` : ''}
          <div class="bar" style="margin:6px 0 0"><button type="button" class="abig vestb" data-bnote="${sun}" style="flex:1">${L('Save the note', 'Enregistrer la note')}</button></div></section>`; }
      h += `<p class="hint" style="text-align:center"><button type="button" class="linkbtn" data-bpw="">${L('All weeks', 'Toutes les semaines')}</button></p>`;
    } else {
      const i = weekInfo(p, cur);
      h += `<div class="bstats"><div class="card"><div class="hint">${L('This week', 'Cette semaine')}</div><b>${hs(i.worked)}</b></div><div class="card"><div class="hint">${L('In the bank', 'En banque')}</div><b>${hs(bk.balance - bankFix(p))}</b></div></div>`;
      const suns = [...new Set(Object.keys(p.st.entries).map(TS.weekStart))].sort().reverse();
      h += `<div class="grp">${L('Weeks', 'Semaines')}</div><section class="card">${suns.map(sun => { const w = TS.calcWeek(p.st, sun); return `<button type="button" class="arow bper" data-bpw="${sun}"><span>${e2(wkShort(sun))}</span><span><b>${hs(w.total)}</b> <span class="bpill ${lockOf(sun) ? '' : 'open'}">${lockOf(sun) ? L('Locked', 'Verrouillée') : L('Open', 'Ouverte')}</span> ›</span></button>`; }).join('') || `<p class="hint">${L('No hours yet.', 'Aucune heure pour l’instant.')}</p>`}</section>`;
      const hist = bk.history.slice().reverse().slice(0, 12);
      h += `<div class="grp">${L('Bank history', 'Historique de la banque')}</div><section class="card">${hist.map(it => it.type === 'use'
        ? `<div class="arow"><div><b>${e2(dayLbl(it.date))}</b><div class="hint">${L('used', 'utilisé')}</div></div><b class="bminus">−${hs(it.minutes)}</b></div>`
        : `<div class="arow"><div>${it.week ? `<b>${e2(wkShort(it.week.sun))}</b><div class="hint">${e2(TS.weekSites(p.st, it.week.sun).join(', '))}</div>` : `<b>${e2(dayLbl(it.date))}</b><div class="hint">${e2((it.add && it.add.note) || L('added', 'ajouté'))}</div>`}</div><b class="${it.minutes < 0 ? 'bminus' : 'bplus'}">${it.minutes < 0 ? '−' : '+'}${hs(Math.abs(it.minutes))}</b></div>`).join('') || `<p class="hint">${L('Nothing in the bank yet.', 'Rien en banque pour l’instant.')}</p>`}
        ${p.me || p.former ? '' : B.bankEdit === p.uid ? `<div class="bedit"><b>${L('Correct bank balance', 'Bon solde de banque')}</b>
          <div class="bar" style="margin:0;flex-wrap:nowrap"><input id="bkIn" inputmode="decimal" placeholder="${h2(bk.balance - bankFix(p))}" style="flex:1"><span class="hint">h</span></div>
          <input id="bkNote" placeholder="${L('Why (optional), e.g. hours before the app', 'Pourquoi (optionnel), ex. heures avant l’app')}">
          <div class="hint">${L(`Now: ${hs(bk.balance - bankFix(p))}. The app adds or removes the difference and tells ${p.name.split(' ')[0]}.`, `En ce moment : ${hs(bk.balance - bankFix(p))}. L’app ajoute ou enlève la différence et avise ${p.name.split(' ')[0]}.`)}</div>
          <div class="bar" style="margin:0"><button type="button" class="btn ghost" data-bkx="1" style="flex:1">${L('Cancel', 'Annuler')}</button><button type="button" class="abig vestb" data-bkok="1" style="flex:1">${L('Save', 'Enregistrer')}</button></div></div>`
          : `<button type="button" class="btn ghost" data-bkedit="1" style="width:100%;margin-top:8px">${L('Adjust bank', 'Ajuster la banque')}</button>`}</section>`;
      if (p.away && p.away.length) h += `<div class="grp">${L('Time away', 'Absences')}</div><section class="card">${p.away.map(w => `<div class="arow"><span>${w.to ? L(`${TS.enDate(w.from)} to ${TS.enDate(w.to)}`, `Du ${TS.frDate(w.from)} au ${TS.frDate(w.to)}`) : L(`Since ${TS.enDate(w.from)}`, `Depuis le ${TS.frDate(w.from)}`)}</span></div>`).join('')}<p class="hint" style="margin:6px 0 0">${L('Hours, extras and bank from this time are not counted: he was working somewhere else.', 'Les heures, extras et la banque de cette période ne comptent pas : il travaillait ailleurs.')}</p></section>`;
      h += `<div class="grp">${L('For pay', 'Pour la paie')}</div><section class="card">
        <label class="stack-l">${L('Trade', 'Métier')}<input data-bf="trade" value="${e2(p.trade || '')}" placeholder="${L('Carpenter-joiner', 'Charpentier-menuisier')}"></label>
        <label class="stack-l">${L('Company', 'Compagnie')}<select data-bf="employer">${[...new Set([NIVA, ...(ACCT.state.emps || []), p.employer || NIVA])].map(n => `<option ${n === (p.employer || NIVA) ? 'selected' : ''}>${e2(n)}</option>`).join('')}</select></label>
        <p class="hint" style="margin:0">${L('Subcontractor companies are added in Settings → Boss tools.', 'Les compagnies sous-traitantes s’ajoutent dans Réglages → Outils du boss.')}</p></section>`;
      if (!p.me) h += p.former
        ? `<section class="card"><p class="hint" style="margin:0 0 8px">${p.role === 'left' ? L(`${e2(p.name)} left the company. You keep the weeks already worked.`, `${e2(p.name)} a quitté la compagnie. Vous gardez les semaines déjà travaillées.`) : L('Archived. You keep the weeks already worked.', 'Archivé. Vous gardez les semaines déjà travaillées.')}</p>${p.demo ? '' : `<button type="button" class="abig vestb" data-brestore="${p.uid}">${L('Put back in the crew', 'Remettre dans l’équipe')}</button>`}</section>`
        : B.askArch === p.uid
          ? `<section class="card bconf"><b>${L(`Archive ${e2(p.name)}?`, `Archiver ${e2(p.name)} ?`)}</b><p class="hint" style="margin:4px 0 8px">${L('They leave the crew list and stop sending hours. You keep every week they already worked, for pay, the bank and the CCQ. They keep using the app on their own.', 'Il quitte la liste de l’équipe et n’envoie plus d’heures. Vous gardez chaque semaine déjà travaillée, pour la paie, la banque et la CCQ. Il continue d’utiliser l’app seul.')}</p><div class="bar" style="margin:0"><button type="button" class="btn small danger" data-barch="${p.uid}">${L('Yes, archive', 'Oui, archiver')}</button><button type="button" class="btn small ghost" data-barchno="1">${L('Cancel', 'Annuler')}</button></div></section>`
          : `<div class="grp">${L('Crew', 'Équipe')}</div><section class="card"><p class="hint" style="margin:0 0 10px">${L('Not working for you right now? Archive him: he leaves the crew list, and you can put him back anytime.', 'Il ne travaille plus pour vous en ce moment? Archivez-le : il quitte la liste de l’équipe, et vous pouvez le remettre n’importe quand.')}</p><button type="button" class="btn barchbtn" data-barchask="${p.uid}">${L('Archive this worker', 'Archiver cet employé')}</button></section>`;
    }
    $b('#bossCrew').innerHTML = h;
  }

  /* ----- Pay tab: the 3 Excel files ----- */
  const monthName = (y, m) => new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString(LANG === 'fr' ? 'fr-CA' : 'en-CA', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  // Who hasn't entered all their days for that week (weekdays already past, not holidays or vacation)
  /* Pay is done one company at a time: NÏVA, then each subcontractor. */
  const payEmps = () => { const all = new Set([NIVA, ...((ACCT.state.emps) || []), ...crew().map(p => p.employer)]); return [NIVA, ...[...all].filter(x => x !== NIVA).sort((a, b) => a.localeCompare(b))]; };
  const ALL = '__all';   // "Toutes": NÏVA and every subcontractor in the same files (with the Employeur column)
  const payEmp = () => (B.payEmp === ALL ? ALL : B.payEmp && payEmps().includes(B.payEmp) ? B.payEmp : NIVA);
  const payCrew = () => payEmp() === ALL ? crew() : crew().filter(p => p.employer === payEmp());
  const empSlug = () => payEmp() === ALL ? 'Toutes_compagnies' : payEmp() === NIVA ? 'NIVA' : payEmp().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\b(inc|ltee|ltd)\.?$/i, '').trim().replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '');
  function missingFor(sun) {
    const out = [];
    for (const p of payCrew()) {
      if (p.former || p.waiting) continue;
      const i = weekInfo(p, sun);
      const days = i.w.days.filter(d => { const k = TS.dow(d.date); return k >= 1 && k <= 5 && d.date < today && !d.entry && !d.ferie && !d.vac; });
      if (days.length) out.push({ name: p.name, days: days.map(d => L(TS.EN_DAYS[TS.dow(d.date)], JOURS[TS.dow(d.date)].toLowerCase())).join(', ') });
    }
    return out;
  }
  function renderPay() {
    if (!B.on) return;
    const miss = missingFor(B.payWk);
    const n = payCrew().length, exN = extrasBySite(paySuns()).reduce((a, g) => a + g.list.length, 0), emps = payEmps();
    $b('#bossPay').innerHTML = `
      ${emps.length > 1 ? `<div class="xlvt paytabs">${[ALL, ...emps].map(x => `<button type="button" class="${x === payEmp() ? 'on' : ''}" data-pe="${e2(x)}">${e2(x === ALL ? L('All', 'Toutes') : x === NIVA ? 'NÏVA' : x)} <span class="pten">${x === ALL ? crew().length : crew().filter(p => p.employer === x).length}</span></button>`).join('')}</div>` : ''}
      <div class="grp">${L('Make a file', 'Faire un fichier')}</div>
      <section class="card bfile bperiod">
        <div class="bseg"><button type="button" class="${B.acctMode === 'range' ? '' : 'on'}" data-am="week">${L('One week', 'Une semaine')}</button><button type="button" class="${B.acctMode === 'range' ? 'on' : ''}" data-am="range">${L('Several weeks', 'Plusieurs semaines')}</button></div>
        ${B.acctMode === 'range' ? `<div class="brange"><label class="stack-l">${L('From', 'Du')}<input type="date" data-rd="rFrom" value="${B.rFrom || ''}" max="${today}"></label><label class="stack-l">${L('To', 'Au')}<input type="date" data-rd="rTo" value="${B.rTo || ''}" max="${today}"></label></div>
          <p class="hint" style="margin:0">${isRange() ? e2(spanLabel()) + ' · ' + L('whole weeks, Sunday to Saturday', 'semaines complètes, dimanche à samedi') : L('Pick both dates.', 'Choisissez les deux dates.')}</p>` : `<div class="bpick"><button type="button" class="bnav" data-pw="-1">‹</button><span>${e2(wkLabel(B.payWk))}</span><button type="button" class="bnav" data-pw="1" ${B.payWk >= TS.weekStart(today) ? 'disabled' : ''}>›</button></div>
          ${lockOf(B.payWk) ? '' : `<p class="hint bwarn" style="margin:0">${L('This week isn’t locked yet — hours can still change.', 'Cette semaine n’est pas encore verrouillée — les heures peuvent encore changer.')}</p>`}`}
        <p class="hint" style="margin:0">${L('For all 3 files below.', 'Pour les 3 fichiers ci-dessous.')}</p></section>
      <section class="card bfile"><div><b>${L('For the accountant', 'Pour le comptable')}</b><div class="hint">${L('Office hours and double time, by the book', 'Heures de bureau et temps double, selon les règles')} · ${n} ${L('workers', 'employés')}</div></div>
        <div class="bar" style="margin:0"><button type="button" class="btn ghost bview" data-xv="acct">${L('View', 'Voir')}</button><button type="button" class="abig vestb" data-xl="acct" style="flex:1">Excel</button></div></section>
      <section class="card bfile"><div><b>${L('Hours worked and bank', 'Heures travaillées et banque')}</b><div class="hint">${L('Real times worked, and everyone’s bank since the start', 'Les vraies heures, et la banque de chacun depuis le début')}</div></div>
        <div class="bar" style="margin:0"><button type="button" class="btn ghost bview" data-xv="real">${L('View', 'Voir')}</button><button type="button" class="abig vestb" data-xl="real" style="flex:1">Excel</button></div></section>
      <section class="card bfile"><div><b>${L('Extras', 'Extras')}</b><div class="hint">${L('Extras by jobsite', 'Les extras par chantier')} · ${exN} ${L('extras', 'extras')}</div></div>
        <div class="bar" style="margin:0"><button type="button" class="btn ghost bview" data-xv="ex">${L('View', 'Voir')}</button><button type="button" class="abig vestb" data-xl="expdf" style="flex:1">PDF</button><button type="button" class="abig vestb" data-xl="ex" style="flex:1">Excel</button></div></section>
      ${payEmp() === ALL ? `<p class="hint" style="grid-column:1 / -1;margin:14px 4px">${L('The email is sent one company at a time: pick NÏVA or a subcontractor above.', 'Le courriel s’envoie une compagnie à la fois : choisissez NÏVA ou un sous-traitant en haut.')}</p>` : ''}
      <div class="grp" ${payEmp() === ALL ? 'hidden' : ''}>${L('Email for the accountant', 'Courriel pour la comptable')}</div>
      <section class="card bfile bmailc" ${payEmp() === ALL ? 'hidden' : ''}>
        <div class="bpick"><button type="button" class="bnav" data-pw="-1">‹</button><span>${e2(wkLabel(B.payWk))}</span><button type="button" class="bnav" data-pw="1" ${B.payWk >= TS.weekStart(today) ? 'disabled' : ''}>›</button></div>
        <div class="bmailto"><label class="stack-l">${L('Name', 'Nom')}<input data-acct="acctName" value="${e2(acctName())}" placeholder="Stéphanie"></label><label class="stack-l">${L('Email', 'Courriel')}<input data-acct="acctEmail" type="email" inputmode="email" autocapitalize="off" value="${e2(acctEmail())}" placeholder="comptable@exemple.ca"></label></div>
        <p class="hint" style="margin:0">${L('Office hours: start 7h, lunch 12h–12h30, paid break included.', 'Heures de bureau : début 7h, dîner 12h–12h30, pause payée incluse.')}</p>
        ${miss.length ? `<div class="bmiss"><b>${L('Hours missing', 'Heures manquantes')}</b>${miss.map(m => `<div>${e2(m.name)} : ${e2(m.days)}</div>`).join('')}</div>` : ''}
        <div class="bstrip ${sentOf(B.payWk) ? 'ok' : ''}"><b>${sentOf(B.payWk) ? '✓ ' + e2(L(`Sent ${dShort(sentOf(B.payWk).at)} · ${sentOf(B.payWk).by}`, `Envoyée le ${dShort(sentOf(B.payWk).at)} · ${sentOf(B.payWk).by}`)) : L('Not sent yet', 'Pas encore envoyée')}</b><button type="button" class="linkbtn" data-psent="${sentOf(B.payWk) ? 0 : 1}">${sentOf(B.payWk) ? L('Undo', 'Annuler') : L('Mark as sent', 'Marquer comme envoyée')}</button></div>
        ${B.payWk !== payTarget() ? `<button type="button" class="linkbtn" data-pwgo="${payTarget()}" style="margin:-4px 0 4px">${L('Go to the week to send', 'Aller à la semaine à envoyer')} (${e2(wkShort(payTarget()))}) ›</button>` : ''}
        <pre class="bmail" data-noi18n>${e2(accountantEmail(B.payWk))}</pre>
        ${B.mailAsk ? `<div class="bmiss">${sendChecks(B.payWk).map(x => `<div>${e2(x)}</div>`).join('')}<b>${B.mailAsk === 'copy' ? L('Copy anyway?', 'Copier quand même?') : L('Send anyway?', 'Envoyer quand même?')}</b><div class="bar" style="margin:8px 0 0"><button type="button" class="btn ghost" data-mailno="1" style="flex:1">${L('Cancel', 'Annuler')}</button><button type="button" class="abig vestb" data-mail="${B.mailAsk}" data-mailok="1" style="flex:1">${B.mailAsk === 'copy' ? L('Copy anyway', 'Copier quand même') : L('Send anyway', 'Envoyer quand même')}</button></div></div>` : `<div class="bar" style="margin:0"><button type="button" class="abig vestb" data-mail="send" style="flex:1">${L('Send by email', 'Envoyer par courriel')}</button><button type="button" class="btn ghost" data-mail="copy">${L('Copy', 'Copier')}</button></div>`}
      </section>`;
  }


  /* ----- the weekly email to the accountant, in the same layout the boss already sends ----- */
  const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const JOURS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
  const hm = m => { const h = Math.floor(m / 60), r = m % 60; return r ? `${h}h${String(r).padStart(2, '0')}` : `${h}h`; };
  const semDu = sun => { const e = TS.addDays(sun, 6), d1 = +sun.slice(8), d2 = +e.slice(8), m1 = MOIS[+sun.slice(5, 7) - 1], m2 = MOIS[+e.slice(5, 7) - 1]; return `SEM du ${d1} ${m1} au ${d2} ${m2}`; };
  const hh = m => `${Math.round(m / 60 * 100) / 100}h`;
  function blockText(b, e, single) {
    // a lunch with times inside this block is written as two parts: 7h à 12h 12h30 à 16h15
    const l = e.lunch || {};
    if (single && l.mode === 'times' && l.start > b.start && l.end < b.end) return `${hm(b.start)} à ${hm(l.start)} ${hm(l.end)} à ${hm(b.end)}`;
    return `${hm(b.start)} à ${hm(b.end)}`;
  }
  /* Office hours for the accountant: every day starts at 7h, lunch is 12h to 12h30, and the end time gives the hours worked.
     6h30–15h15 (8.5h) is written 7h à 12h 12h30 à 16h (8.5h). A day on two jobsites is cut in the same order. */
  const accounting = () => true;   // always office hours for the accountant
  const OFFICE = { start: 420, lunch: 720, lunchEnd: 750 };
  function officeLines(parts, noLunch) {   // noLunch: no lunch was taken that day, so the hours run straight through
    let t = OFFICE.start; const lines = [];
    for (const p of parts) {
      let left = Math.max(0, p.min); const segs = [];
      while (left > 0) {
        if (!noLunch && t >= OFFICE.lunch && t < OFFICE.lunchEnd) t = OFFICE.lunchEnd;
        const stop = !noLunch && t < OFFICE.lunch ? Math.min(OFFICE.lunch, t + left) : t + left;
        segs.push(`${hm(t)} à ${hm(stop)}`); left -= stop - t; t = stop;
      }
      lines.push({ t: segs.join(' ') || `${hm(t)} à ${hm(t)}`, min: p.min, site: p.site, x2: !!p.x2 });
    }
    return lines;
  }
  function dayParts(p, d, cut, dbl, bankMin) {
    const e = d.entry, blocks = (e && e.kind === 'work' ? e.blocks : []).slice().sort((a, b) => a.start - b.start), site0 = TS.siteAt(p.st, d.date) || '';
    const per = (d.calc && d.calc.blocks) || [], paid = d.calc ? d.calc.paid : 0, parts = [];
    blocks.forEach((b, bi) => { const site = b.site || site0, m = per[bi] && per[bi].paid != null ? per[bi].paid : b.end - b.start; const last = parts[parts.length - 1]; if (last && last.site === site) last.min += m; else parts.push({ site, min: m }); });
    const fix = parts.reduce((a, x) => a + x.min, 0) - paid; if (parts.length) parts[parts.length - 1].min -= fix;
    // Order of the day: regular hours first, then the hours paid double at the end.
    // cut: regular minutes taken off (hours over the week target go to the bank, not on the books).
    const tot = parts.reduce((a, x) => a + x.min, 0), x2 = Math.min(dbl || 0, tot), reg = Math.max(0, tot - x2 - (cut || 0));
    const out = []; let regLeft = reg, skip = tot - x2 - reg;
    for (const x of parts) { let m = x.min;
      const r = Math.min(m, regLeft); if (r > 0) out.push({ site: x.site, min: r }); regLeft -= r; m -= r;
      const s2 = Math.min(m, skip); skip -= s2; m -= s2;
      if (m > 0) out.push({ site: x.site, min: m, x2: true }); }
    // Bank hours used are written as regular office hours at the shop, after the regular hours (like the boss does it).
    // On a day with work, they go on that day's jobsite (the day just looks like a normal full day). On an empty day: SHOP.
    if (bankMin > 0) { const at = out.findIndex(x => x.x2), reg = out.filter(x => !x.x2); out.splice(at < 0 ? out.length : at, 0, { site: reg.length ? reg[reg.length - 1].site : BANK_SITE, min: bankMin, bank: true }); }
    const merged = []; for (const x of out) { const l = merged[merged.length - 1]; if (l && l.site === x.site && !!l.x2 === !!x.x2) l.min += x.min; else merged.push({ ...x }); }
    return officeLines(merged, !!(d.calc && d.calc.paid > 0 && !d.calc.lunchMin && !(bankMin > 0)));
  }
  // NÏVA's accountant, used until the boss types another one
  const ACCT_DEFAULT = { name: 'Stéphanie Bouffard', email: 'stefbouf@videotron.ca' };
  // one contact per company: NÏVA's accountant by default; for a subcontractor, whoever gets their hours
  const acctOf = () => ((st.settings.accts || {})[payEmp()]) || {};
  const acctName = () => { const a = acctOf(); return (a.name != null ? a.name : payEmp() === NIVA ? (st.settings.acctName != null ? st.settings.acctName : ACCT_DEFAULT.name) : '').trim(); };
  const acctEmail = () => { const a = acctOf(); return (a.email != null ? a.email : payEmp() === NIVA ? (st.settings.acctEmail != null ? st.settings.acctEmail : ACCT_DEFAULT.email) : '').trim(); };
  /* Accountant Excel for a period: every week from one date to another (whole weeks, Sunday to Saturday). The email stays one week. */
  const shortD = d => (LANG === 'fr' ? TS.frDate(d) : TS.enDate(d)).replace(/^\S+\s+/, '');   // "22 nov."
  const isRange = () => B.acctMode === 'range' && B.rFrom && B.rTo;
  const paySuns = () => {
    if (!isRange()) return [B.payWk];
    let a = TS.weekStart(B.rFrom <= B.rTo ? B.rFrom : B.rTo); const z = TS.weekStart(B.rFrom <= B.rTo ? B.rTo : B.rFrom), out = [];
    while (a <= z && out.length < 60) { out.push(a); a = TS.addDays(a, 7); }
    return out;
  };
  const lastSun = () => paySuns()[paySuns().length - 1];
  const payN = () => paySuns().length;
  const spanLabel = () => payN() === 1 ? wkLabel(paySuns()[0]) : L(`${payN()} weeks: ${shortD(paySuns()[0])} – ${shortD(TS.addDays(lastSun(), 6))}`, `${payN()} semaines : du ${shortD(paySuns()[0])} au ${shortD(TS.addDays(lastSun(), 6))}`);
  function fileAccountantN() {
    if (payN() === 1) return fileAccountant(paySuns()[0]);
    const parts = paySuns().map(sun => ({ sun, f: fileAccountant(sun) }));
    const sum = [['Semaine du', ...parts[0].f.sheets[0].rows[0]]], det = [parts[0].f.sheets[1].rows[0]];
    for (const { sun, f } of parts) {
      f.sheets[0].rows.slice(1).forEach(r => sum.push([r[0] && r[0].v === 'TOTAL' ? '' : sun, ...r]));
      if (det.length > 1) det.push([]);
      det.push(...f.sheets[1].rows.slice(1));
    }
    // grand total for the whole period (regular, double time)
    const wk = sum.slice(1).filter(r => r[1] && r[1].v === 'TOTAL'), tot = c => ({ v: Math.round(wk.reduce((x, r) => x + (+(r[c] && r[c].v != null ? r[c].v : r[c]) || 0), 0) * 100) / 100, b: true });
    sum.push([], [{ v: 'PÉRIODE', b: true }, { v: 'TOTAL', b: true }, '', '', tot(4), tot(5), '']);
    return { name: `${empSlug()}_Paie_${paySuns()[0]}_au_${TS.addDays(lastSun(), 6)}.xlsx`, sheets: [{ name: 'Résumé', widths: [12, ...parts[0].f.sheets[0].widths], rows: sum }, { name: 'Détail', widths: parts[0].f.sheets[1].widths, rows: det }] };
  }
  function accountantEmail(sun) {
    const name = acctName().split(/\s+/)[0];   // "Allo Stéphanie"
    const out = [`${name ? 'Allo ' + name : 'Bonjour'}, voici les heures de la ${semDu(sun)}`, ''];
    // Clean layout: the name, the jobsite under it if it was the same all week, one line per day, the total, then a blank line before the next person.
    for (const p of payCrew()) {
      const bw = bookWeek(p, sun), i = bw.i;
      const money = typeof XS !== 'undefined' ? [...XS.payNotes(sun, p.uid), ...XS.mailNote(p.uid, sun)] : [];   // approved expenses to pay back, and the boss's note for the week
      if (!i.w.days.some(d => d.entry) && !i.used && !money.length) continue;   // nothing logged that week
      const used = [...new Set(bw.days.flatMap(x => x.lines.map(l => l.site)).filter(Boolean))];
      const one = used.length <= 1 ? used[0] || '' : '';   // one jobsite all week: say it once, under the name
      out.push(p.name, ...(one ? [one] : []));
      for (const { d, e, k, lines } of bw.days) {
        if (k === 0 || (k === 6 && !lines.length)) continue;
        if (!lines.length) { out.push(`${JOURS[k]} : ${e && e.kind === 'rain' ? 'pluie' : d.ferie ? 'férié' : d.vac ? 'vacances' : e ? 'off' : 'pas entré'}`); continue; }
        lines.forEach((ln, li) => out.push(`${li === 0 ? JOURS[k] + ' : ' : '   + '}${ln.t.replace(/ (\d+h\d* à)/g, ', $1')} (${hh(ln.min)})${ln.site && !one ? ' ' + ln.site : ''}${ln.x2 ? ' — temps double' : ''}`));
      }
      out.push(`Total : ${hh(bw.reg)}`, ...(bw.x2 ? [`Temps double : ${hh(bw.x2)}`] : []), ...money, '');
    }
    out.push('Merci');
    return out.join('\n').replace(/\n{3,}/g, '\n\n');
  }

  const FRD = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
  /* By the book, shared by the email and the accountant file:
     - office hours (7h start, lunch 12h–12h30), regular hours capped at the week target (the rest goes to the bank)
     - days the boss marked double time
     - bank hours used go on days with no work (rain, off, not logged), earliest first, as SHOP; any left over go on the last day worked */
  const BANK_SITE = 'SHOP', FULL_DAY = 510;
  function bankDays(i) {
    const out = {}; let left = i.paid - i.reg; if (left <= 0) return out;
    for (const d of i.w.days) { const k = TS.dow(d.date); if (left <= 0) break; if (k < 1 || k > 5 || d.ferie || d.vac || (d.entry && d.entry.kind === 'work')) continue; const t = Math.min(left, FULL_DAY); out[d.date] = t; left -= t; }
    // then top up short days worked, earliest first, to a normal full day (written on that day's jobsite, not SHOP)
    for (const d of i.w.days) { if (left <= 0) break; if (!d.entry || d.entry.kind !== 'work' || !d.calc) continue; const room = FULL_DAY - (d.calc.paid - (i.dbl[d.date] || 0)); if (room <= 0) continue; const t = Math.min(left, room); out[d.date] = (out[d.date] || 0) + t; left -= t; }
    if (left > 0) { const wd = i.w.days.filter(d => d.entry && d.entry.kind === 'work').pop() || i.w.days[5]; out[wd.date] = (out[wd.date] || 0) + left; }
    return out;
  }
  function bookWeek(p, sun) {
    const i = weekInfo(p, sun), cuts = bookCuts(i), bank = bankDays(i);
    const days = i.w.days.map(d => ({ d, k: TS.dow(d.date), e: d.entry, lines: (d.entry && d.entry.kind === 'work') || bank[d.date] ? dayParts(p, d, cuts[d.date], i.dbl[d.date], bank[d.date]) : [] }));
    return { i, days, reg: i.reg + Object.values(bank).reduce((a, m) => a + m, 0), x2: i.dblMin };
  }
  /* Accountant file: strictly by the book. Office hours only, capped at the week target.
     No banked hours, no extras (those are in the bank file). */
  function bookCuts(i) {   // minutes to take off each day, from Friday backwards, so the days add up to the target
    const cuts = {}; let left = i.over;
    for (const d of i.w.days.slice().reverse()) { if (left <= 0) break; if (!d.entry || d.entry.kind !== 'work' || !d.calc) continue; const t = Math.min(left, d.calc.paid - (i.dbl[d.date] || 0)); if (t > 0) { cuts[d.date] = t; left -= t; } }
    return cuts;
  }
  function fileAccountant(sun) {
    const sum = [['Employé', 'Employeur', 'Métier', 'Heures régulières', 'Temps double', 'Chantiers']];
    const det = [['Employé', 'Date', 'Jour', 'Chantier', 'Heures de bureau', 'Début', 'Fin', 'Heures', 'Taux']];
    for (const p of payCrew().sort((a, b) => (a.employer === NIVA ? 0 : 1) - (b.employer === NIVA ? 0 : 1) || a.employer.localeCompare(b.employer))) {
      const bw = bookWeek(p, sun), i = bw.i;
      if (!i.worked && !i.used) continue;   // nothing logged this week: leave them out
      const book = bw.reg;
      if (det.length > 1) det.push([]);
      sum.push([p.name, p.employer, p.trade || '', h2(book), h2(i.dblMin), i.sites.join(', ')]);
      for (const { d, e, k, lines } of bw.days) {
        if (lines.length) lines.forEach(ln => { const segs = ln.t.split(' à '); det.push([p.name, d.date, FRD[k], ln.site, ln.t, segs[0], segs[segs.length - 1].split(' ').pop(), h2(ln.min), ln.x2 ? { v: 'Temps double', b: true } : 'Régulier']); });
        else if (k >= 1 && k <= 5) det.push([p.name, d.date, FRD[k], '', '', '', '', 0, e && e.kind === 'rain' ? 'Pluie' : e && e.kind !== 'work' ? 'Congé' : d.ferie ? 'Férié' : d.vac ? 'Vacances de la construction' : e ? '' : 'Pas entré']);
      }
      det.push([{ v: p.name, b: true }, '', '', '', '', '', { v: 'Total', b: true }, { v: h2(book), b: true }, 'Régulier']);
      if (i.dblMin) det.push(['', '', '', '', '', '', '', { v: h2(i.dblMin), b: true }, { v: 'Temps double', b: true }]);
    }
    const t = sum.slice(1), tc = c => ({ v: Math.round(t.reduce((a, r) => a + (+r[c] || 0), 0) * 100) / 100, b: true }); sum.push([{ v: 'TOTAL', b: true }, '', '', tc(3), tc(4), '']);
    return { name: `${empSlug()}_Paie_${sun}.xlsx`, sheets: [{ name: 'Résumé', widths: [22, 24, 30, 17, 14, 30], rows: sum }, { name: 'Détail', widths: [22, 12, 11, 20, 26, 8, 8, 9, 14], rows: det }] };
  }
  /* Heures travaillées et banque: what was really worked (real times) + everyone's bank (all time). Not for the accountant. */
  function fileReal(sun) {
    const sum = [['Employé', 'Employeur', 'Heures travaillées', 'Objectif', 'Ajouté à la banque', 'Utilisé de la banque', 'Temps double', 'Solde de banque']];
    const det = [['Employé', 'Date', 'Jour', 'Chantier', 'Début', 'Fin', 'Dîner', 'Heures', 'Note']];
    for (const p of payCrew()) {
      const i = weekInfo(p, sun);
      if (!i.worked && !i.used) continue;
      const bal = TS.bank(p.st).balance - bankFix(p);
      sum.push([p.name, p.employer, h2(i.worked), h2(i.w.target), h2(i.over), h2(i.used), h2(i.dblMin), { v: h2(bal), b: true }]);
      if (det.length > 1) det.push([]);
      for (const d of i.w.days) {
        const e = d.entry, k = TS.dow(d.date), site0 = TS.siteAt(p.st, d.date) || '';
        if (e && e.kind === 'work' && d.calc) {
          const bl = e.blocks.slice().sort((a, b) => a.start - b.start);
          bl.forEach((b, bi) => det.push([p.name, d.date, FRD[k], b.site || site0, hm(b.start), hm(b.end), bi === 0 && d.calc.lunchMin ? `${d.calc.lunchMin} min` : '', bi === bl.length - 1 ? h2(d.calc.paid) : '', [bi === 0 && i.dbl[d.date] ? 'Temps double' : '', b.label || ''].filter(Boolean).join(' · ')]));
        } else if (k >= 1 && k <= 5) det.push([p.name, d.date, FRD[k], '', '', '', '', 0, e && e.kind === 'rain' ? 'Pluie' : e ? 'Congé' : d.ferie ? 'Férié' : d.vac ? 'Vacances de la construction' : 'Pas entré']);
      }
      det.push([{ v: p.name, b: true }, '', '', '', '', '', { v: 'Total', b: true }, { v: h2(i.worked), b: true }, i.over ? `+${h2(i.over)} en banque` : i.used ? `${h2(i.used)} pris de la banque` : '']);
    }
    const bank = fileBank().sheets;
    return { name: `${empSlug()}_Heures_et_banque_${sun}.xlsx`, sheets: [{ name: 'Semaine', widths: [22, 24, 18, 10, 18, 20, 14, 16], rows: sum }, { name: 'Heures réelles', widths: [22, 12, 11, 20, 8, 8, 9, 9, 28], rows: det }, { name: 'Banque - soldes', widths: bank[0].widths, rows: bank[0].rows }, { name: 'Banque - par semaine', widths: bank[1].widths, rows: bank[1].rows }] };
  }
  function fileRealN() {
    if (payN() === 1) return fileReal(paySuns()[0]);
    const parts = paySuns().map(sun => ({ sun, f: fileReal(sun) }));
    const wk = [['Semaine du', ...parts[0].f.sheets[0].rows[0]]], det = [parts[0].f.sheets[1].rows[0]];
    for (const { sun, f } of parts) {
      f.sheets[0].rows.slice(1).forEach(r => wk.push([sun, ...r]));
      if (f.sheets[1].rows.length > 1) { if (det.length > 1) det.push([]); det.push(...f.sheets[1].rows.slice(1)); }
    }
    const last = parts[parts.length - 1].f.sheets;
    return { name: `${empSlug()}_Heures_et_banque_${periodName()}.xlsx`, sheets: [{ name: 'Semaines', widths: [12, ...parts[0].f.sheets[0].widths], rows: wk }, { name: 'Heures réelles', widths: last[1].widths, rows: det }, last[2], last[3]] };
  }
  function fileBank() {   // all time: the bank never resets
    const sum = [['Employé', 'Employeur', 'Total ajouté', 'Payé temps double', 'Total utilisé', 'Solde actuel']];
    const det = [['Employé', 'Semaine du', 'Heures travaillées', 'Objectif', 'Payé temps double', 'Ajouté', 'Utilisé', 'Solde', 'Chantiers d’où viennent les heures']];
    for (const p of payCrew()) {
      const bk = TS.bank(p.st), rows = []; let bal = 0, add = 0, use = 0, x2 = 0;
      const suns = new Set(Object.keys(p.st.entries).map(TS.weekStart));
      const manual = bk.history.filter(it => it.type !== 'use' && !it.week);   // hours added by hand, not from a week
      manual.forEach(it => suns.add(TS.weekStart(it.date)));
      for (const s of [...suns].sort()) {
        const i = weekInfo(p, s), man = manual.filter(it => TS.weekStart(it.date) === s).reduce((a, it) => a + it.minutes, 0);
        if (!i.over && !i.used && !i.dblMin && !man) continue;
        bal += i.over + man - i.used; add += i.over + man; use += i.used; x2 += i.dblMin;
        const src = i.over ? (bk.weeks.find(x => x.sun === s) || { days: [] }).days.map(d => TS.siteAt(p.st, d.date) || ((p.st.entries[d.date] || {}).blocks || [{}])[0].site || '').filter(Boolean) : [];
        rows.push([p.name, s, h2(i.worked), h2(i.w.target), h2(i.dblMin), h2(i.over + man), h2(i.used), h2(bal), man && !i.over ? 'Ajout à la main' : [...new Set(src.length ? src : TS.weekSites(p.st, s))].join(', ')]);
      }
      if (p.former && !add && !use && !x2) continue;
      if (rows.length && det.length > 1) det.push([]);
      sum.push([p.name, p.employer, h2(add), h2(x2), h2(use), { v: h2(bal), b: true }]); det.push(...rows);
    }
    return { name: `${empSlug()}_Banque_${today}.xlsx`, sheets: [{ name: 'Soldes', widths: [22, 24, 14, 18, 14, 14], rows: sum }, { name: 'Par semaine', widths: [22, 12, 18, 10, 18, 10, 10, 10, 34], rows: det }] };
  }

  function fileCCQ(y, m) {
    const ym = `${y}-${String(m).padStart(2, '0')}`;
    const rows = [['Employé', 'No client CCQ', 'Métier / occupation', 'Secteur', 'Chantier', 'Heures travaillées', 'Heures au taux normal', 'Heures supp. mises en banque']];
    const det = [['Employé', 'Semaine du', 'Chantier', 'Heures']];
    const others = [['Employé', 'Employeur', 'Chantier', 'Heures travaillées']];
    for (const p of crew()) {
      const bySite = {}; let tot = 0, over = 0;
      const suns = [...new Set(Object.keys(p.st.entries).filter(d => d.slice(0, 7) === ym).map(TS.weekStart))].sort();
      for (const s of suns) {
        const w = TS.calcWeek(p.st, s); let inMonth = 0; const ws = {};
        for (const d of w.days) { if (d.date.slice(0, 7) !== ym || !d.calc || !d.calc.paid) continue; const site = ((d.entry.blocks || [])[0] || {}).site || TS.siteAt(p.st, d.date) || '—'; bySite[site] = (bySite[site] || 0) + d.calc.paid; ws[site] = (ws[site] || 0) + d.calc.paid; inMonth += d.calc.paid; }
        tot += inMonth; over += Math.round(Math.max(0, w.total - w.target) * (w.total ? inMonth / w.total : 0) / 15) * 15;
        if (p.employer === NIVA) for (const [site, mins] of Object.entries(ws)) det.push([p.name, s, site, h2(mins)]);
      }
      const sites = Object.entries(bySite);
      if (p.employer !== NIVA) { sites.forEach(([site, mins]) => others.push([p.name, p.employer, site, h2(mins)])); continue; }
      if (!sites.length && p.former) continue;
      if (!sites.length) { rows.push([p.name, p.ccq || '', p.trade || '', '', '', 0, 0, 0]); continue; }
      sites.forEach(([site, mins], i) => rows.push([p.name, p.ccq || '', p.trade || '', SECTOR[site] || '', site, h2(mins), i === 0 ? h2(tot - over) : '', i === 0 ? h2(over) : '']));
    }
    return { name: `NIVA_CCQ_${ym}.xlsx`, sheets: [{ name: 'Rapport mensuel', widths: [22, 14, 30, 28, 20, 16, 18, 24], rows }, { name: 'Par semaine', widths: [22, 12, 20, 10], rows: det }, { name: 'Autres employeurs', widths: [22, 26, 20, 16], rows: others }] };
  }
  /* ----- Extras file: by the book, grouped by jobsite (Excel or PDF) ----- */
  function extrasBySite(suns) {
    suns = Array.isArray(suns) ? suns : [suns];
    const all = []; for (const p of payCrew()) for (const sun of suns) for (const x of weekInfo(p, sun).ex) all.push({ p, x, site: x.site || TS.siteAt(p.st, x.date) || '—' });
    return [...new Set(all.map(e => e.site))].sort((a, b) => a.localeCompare(b)).map(site => {
      const list = all.filter(e => e.site === site).sort((a, b) => a.x.date < b.x.date ? -1 : a.x.date > b.x.date ? 1 : a.x.start - b.x.start);
      return { site, list, min: list.reduce((a, e) => a + TS.extraTotal(e.x), 0) };
    });
  }
  const periodName = () => payN() === 1 ? paySuns()[0] : `${paySuns()[0]}_au_${TS.addDays(lastSun(), 6)}`;
  const semPeriod = () => payN() === 1 ? semDu(paySuns()[0]) : (() => { const a = paySuns()[0], e = TS.addDays(lastSun(), 6); return `du ${+a.slice(8)} ${MOIS[+a.slice(5, 7) - 1]} au ${+e.slice(8)} ${MOIS[+e.slice(5, 7) - 1]} ${e.slice(0, 4)}`; })();
  function fileExtras() {
    const ex = [['Chantier', 'Employé', 'Date', 'Jour', 'Début', 'Fin', 'Nb de gars', 'Heures', 'Description', 'Feuille']];
    for (const g of extrasBySite(paySuns())) {
      if (ex.length > 1) ex.push([]);
      for (const { p, x } of g.list) ex.push([g.site, p.name, x.date, FRD[TS.dow(x.date)], hm(x.start), hm(x.end), x.workers, h2(TS.extraTotal(x)), x.desc || '', typeof XS !== 'undefined' ? XS.refOf(`${p.uid}:${x.id}`) : '']);
      ex.push([{ v: g.site, b: true }, '', '', '', '', '', { v: 'Total', b: true }, { v: h2(g.min), b: true }, '', '']);
    }
    const fs = [['No', 'Date', 'Chantier', 'Client', 'Description', 'Sous-total', 'TPS', 'TVQ', 'Total', 'Statut', 'Source', 'Notes']];
    if (typeof XS !== 'undefined') for (const { s, t, client } of XS.rowsFor(paySuns())) fs.push([XS.pad(s.no), s.date || '', s.site || '', client, s.desc || '', XS.money(t.sub), XS.money(t.tps), XS.money(t.tvq), { v: XS.money(t.total), b: true }, XS.status(s), s.src === 'import' ? 'Écrit à la main' : 'App', (s.notes || []).map(n => `${n.name} : ${n.t}`).join(' | ')]);
    return { name: `${empSlug()}_Extras_${periodName()}.xlsx`, sheets: [{ name: 'Extras par chantier', widths: [20, 22, 12, 11, 8, 8, 11, 9, 50, 10], rows: ex }, { name: 'Feuilles d’extra', widths: [9, 12, 22, 22, 40, 12, 10, 10, 12, 11, 14, 50], rows: fs }] };
  }
  function pdfExtras() {
    const groups = extrasBySite(paySuns()), lines = [];
    lines.push({ t: 'Extras par chantier', size: 18, b: true }, { t: `${payEmp() === ALL ? 'Toutes les compagnies' : payEmp()} · ${semPeriod()}`, size: 11, gap: 18 });
    if (!groups.length) lines.push({ t: (payN() === 1 ? 'Aucun extra cette semaine.' : 'Aucun extra pour cette période.'), size: 11 });
    const cols = [{ x: 0, w: 92, h: 'Date' }, { x: 92, w: 110, h: 'Employé' }, { x: 202, w: 78, h: 'Heures' }, { x: 280, w: 34, h: 'Gars' }, { x: 314, w: 38, h: 'Total' }, { x: 352, w: 188, h: 'Description' }];
    for (const g of groups) {
      lines.push({ t: `${g.site}  —  ${hh(g.min)}`, size: 13, b: true, gap: 6, rule: true });
      lines.push({ row: cols.map(c => c.h), cols, b: true, size: 9 });
      for (const { p, x } of g.list) lines.push({ row: [`${JOURS[TS.dow(x.date)]} ${+x.date.slice(8)} ${['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'][+x.date.slice(5, 7) - 1]}`, p.name, `${hm(x.start)} à ${hm(x.end)}`, String(x.workers), hh(TS.extraTotal(x)), x.desc || ''], cols, size: 10 });
      lines.push({ t: '', gap: 10 });
    }
    const tot = groups.reduce((a, g) => a + g.min, 0);
    if (groups.length) lines.push({ t: `Total des extras : ${hh(tot)}`, size: 12, b: true, rule: true });
    return { name: `${empSlug()}_Extras_${periodName()}.pdf`, data: makePdf(lines), pdf: true };
  }
  // Small PDF writer: Letter page, Helvetica (WinAnsi, so French accents work), text lines and simple table rows with wrapping.
  function makePdf(lines) {
    const W = 612, H = 792, M = 36, win = { '’': 146, '‘': 145, '“': 147, '”': 148, '–': 150, '—': 151, '…': 133, '€': 128, 'œ': 156, 'Œ': 140 };
    const enc = t => { let o = ''; for (const ch of String(t)) { let c = win[ch] || ch.charCodeAt(0); if (c > 255) c = 63; const e = String.fromCharCode(c); o += e === '(' || e === ')' || e === '\\' ? '\\' + e : e; } return o; };
    const wid = (t, sz) => String(t).length * sz * 0.5;
    const wrap = (t, w, sz) => { const out = []; let cur = ''; for (const wd of String(t).split(/\s+/)) { const n = cur ? cur + ' ' + wd : wd; if (wid(n, sz) > w && cur) { out.push(cur); cur = wd; } else cur = n; } out.push(cur); return out; };
    const pages = []; let ops = [], y = H - M;
    const newPage = () => { pages.push(ops); ops = []; y = H - M; };
    const txt = (x, yy, t, sz, b) => ops.push(`BT /${b ? 'F2' : 'F1'} ${sz} Tf ${x.toFixed(1)} ${yy.toFixed(1)} Td (${enc(t)}) Tj ET`);
    for (const ln of lines) {
      const sz = ln.size || 10;
      if (ln.row) {
        const cells = ln.row.map((v, i) => wrap(v, ln.cols[i].w - 6, sz)), hgt = Math.max(...cells.map(c => c.length)) * (sz + 3) + 4;
        if (y - hgt < M) newPage();
        cells.forEach((c, i) => c.forEach((l, k) => txt(M + ln.cols[i].x, y - sz - k * (sz + 3), l, sz, ln.b)));
        y -= hgt; ops.push(`0.85 G 0.5 w ${M} ${y.toFixed(1)} m ${W - M} ${y.toFixed(1)} l S 0 G`); y -= 2;
      } else {
        y -= ln.gap || 0; if (y - sz - 6 < M) newPage();
        if (ln.rule) { ops.push(`0.2 G 1 w ${M} ${(y - 2).toFixed(1)} m ${W - M} ${(y - 2).toFixed(1)} l S 0 G`); y -= 6; }
        if (ln.t) txt(M, y - sz, ln.t, sz, ln.b); y -= sz + 6;
      }
    }
    pages.push(ops);
    const objs = [], add = o => { objs.push(o); return objs.length; };
    const cat = add(''), pgs = add(''), f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'), f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    const kids = pages.map((o, i) => { const body = o.concat(pages.length > 1 ? [`BT /F1 8 Tf ${W - M - 40} 20 Td (${i + 1} / ${pages.length}) Tj ET`] : []).join('\n'); const c = add(`<< /Length ${body.length} >>\nstream\n${body}\nendstream`); return add(`<< /Type /Page /Parent ${pgs} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${c} 0 R >>`); });
    objs[cat - 1] = `<< /Type /Catalog /Pages ${pgs} 0 R >>`; objs[pgs - 1] = `<< /Type /Pages /Kids [${kids.map(k => k + ' 0 R').join(' ')}] /Count ${kids.length} >>`;
    let out = '%PDF-1.4\n', offs = [];
    objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const xref = out.length; out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${objs.length + 1} /Root ${cat} 0 R >>\nstartxref\n${xref}\n%%EOF`;
    const u = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) u[i] = out.charCodeAt(i) & 255; return u;
  }
  /* Preview of a file inside the app: one tab per sheet, a scrollable table, and the Excel button. */
  function openView(f, key) {
    const title = { acct: L('For the accountant', 'Pour le comptable'), real: L('Hours worked and bank', 'Heures travaillées et banque'), ex: L('Extras', 'Extras') }[key] || f.title || f.name;
    let v = document.getElementById('xlView');
    if (!v) { v = document.createElement('div'); v.id = 'xlView'; v.className = 'xlv'; document.body.appendChild(v); }
    let tab = 0, zoom = f.noFit ? 1 : null;   // null = fit the whole width on screen
    const cell = c => c && typeof c === 'object' ? (c.u ? `<span class="xlvu">${e2(c.v == null ? '' : c.v)}</span>` : `<b>${e2(c.v)}</b>`) : e2(c == null ? '' : c);
    const vis = (sh, r) => r.filter((c, i) => !(sh.widths && sh.widths[i] < 0));
    let draw = () => {
      const sh = f.sheets[tab];
      v.innerHTML = `<div class="xlvh"><button type="button" class="xlvx" data-xvc="1" aria-label="${L('Close', 'Fermer')}">✕</button><div class="xlvn"><b class="ell">${e2(title)}</b><span class="hint ell">${e2(f.sub || spanLabel())}</span></div><button type="button" class="abig vestb xlvs" data-xvs="1">Excel</button></div>
        <div class="xlvz"><button type="button" data-xvz="-1" aria-label="${L('Zoom out', 'Dézoomer')}">−</button><button type="button" data-xvz="0">${L('Fit', 'Ajuster')}</button><button type="button" data-xvz="1" aria-label="${L('Zoom in', 'Zoomer')}">+</button><span class="hint">${L('Pinch to zoom', 'Pincez pour zoomer')}</span></div>
        ${f.sheets.length > 1 ? `<div class="xlvt">${f.sheets.map((x, i) => `<button type="button" class="${i === tab ? 'on' : ''}" data-xvt="${i}">${e2(x.name)}</button>`).join('')}</div>` : ''}
        <div class="xlvb"><table><thead><tr>${vis(sh, sh.rows[0]).map(c => `<th>${cell(c)}</th>`).join('')}</tr></thead><tbody>${sh.rows.slice(1).map(r => r.length ? (r.length === 1 && String(r[0] && r[0].v != null ? r[0].v : r[0]).length > 40 ? `<tr><td class="xlvlong" colspan="${vis(sh, sh.rows[0]).length}"><div>${cell(r[0])}</div></td></tr>` : `<tr>${vis(sh, r).map(c => `<td>${cell(c)}</td>`).join('')}</tr>`) : `<tr class="gap"><td colspan="${vis(sh, sh.rows[0]).length}"></td></tr>`).join('')}</tbody></table>${sh.rows.length < 2 ? `<p class="hint" style="padding:16px">${L('Nothing for this week.', 'Rien pour cette semaine.')}</p>` : ''}</div>`;
    };
    v.onclick = ev => { const t = ev.target.closest('button'); if (!t) return;
      if (t.dataset.xvc) { v.classList.remove('on'); document.body.classList.remove('noscroll'); }
      else if (t.dataset.xvt) { tab = +t.dataset.xvt; zoom = f.noFit ? 1 : null; draw(); }
      else if (t.dataset.xvz) { const z = +t.dataset.xvz; zoom = z === 0 ? null : Math.max(0.3, Math.min(2.5, cur() * (z > 0 ? 1.25 : 0.8))); applyZoom(); }
      else if (t.dataset.xvs) { try { shareFile(f); } catch (e) { toast(L('Could not make the file.', 'Impossible de faire le fichier.'), true); } } };
    // zoom: fit to width by default; +/- buttons and two-finger pinch
    const tbl = () => v.querySelector('.xlvb table'), box = () => v.querySelector('.xlvb');
    const fit = () => { const t = tbl(), b = box(); if (!t || !b) return 1; t.style.zoom = 1; return Math.min(1, (b.clientWidth - 2) / t.scrollWidth); };
    const cur = () => zoom == null ? fit() : zoom;
    const applyZoom = () => { const t = tbl(); if (t) t.style.zoom = cur(); };
    const draw0 = draw; draw = () => { draw0(); applyZoom(); };
    let p0 = null;
    const dist = e => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    v.ontouchstart = e => { if (e.touches.length === 2) p0 = { d: dist(e), z: cur() }; };
    v.ontouchmove = e => { if (e.touches.length === 2 && p0) { e.preventDefault(); zoom = Math.max(0.3, Math.min(2.5, p0.z * dist(e) / p0.d)); applyZoom(); } };
    v.ontouchend = e => { if (e.touches.length < 2) p0 = null; };
    draw(); v.classList.add('on'); document.body.classList.add('noscroll');
  }
  function shareFile(f) {
    let bin = ''; const u = f.data || TS.xlsx(f.sheets); for (let i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    const b64 = btoa(bin);
    if (NATIVE && nativePost('shareFile', { filename: f.name, base64: b64 })) return;
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([u], { type: f.pdf ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })); a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
  }

  /* ----- real crew hours: each approved worker's phone keeps a copy at companies/niva/members/{uid}/state/current ----- */
  const subs = {};
  function watchCrew() {
    if (!ACCT.state.db) return;
    for (const x of ACCT.state.crew || []) {
      if (x.role === 'pending' || subs[x.uid] || (ACCT.state.user && x.uid === ACCT.state.user.uid)) continue;
      FB.onSnapshot(FB.collection(ACCT.state.db, 'companies', 'niva', 'members', x.uid, 'fixes'), q => {
        const f = {}, bf = []; q.docs.forEach(d => { const v = d.data(); if (v.kind === 'bank') bf.push({ id: d.id, date: v.date, minutes: v.minutes, note: v.note }); else if (v.entry) try { f[d.id] = JSON.parse(v.entry); if (v.orig !== undefined) ((B.fixOrig = B.fixOrig || {})[x.uid] = (B.fixOrig[x.uid] || {}))[d.id] = v.orig; } catch (e) {} }); B.fixes[x.uid] = f; B.bankFixes[x.uid] = bf; refresh();
      }, () => {});
      subs[x.uid] = FB.onSnapshot(FB.doc(ACCT.state.db, 'companies', 'niva', 'members', x.uid, 'state', 'current'), s => {
        if (!s.exists()) return; try { B.real[x.uid] = normalize(JSON.parse(s.data().json)); } catch (e) {} refresh();
      }, () => {});
    }
  }

  /* ----- Search: the whole crew ----- */
  const strip = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  function searchHtml(q) {
    if (!B.on || !q.trim()) return '';
    const out = [];
    for (const p of crew()) {
      if (p.me) continue;
      if (strip(p.name).includes(strip(q).trim())) { out.push(`<button class="sr" data-bcp="${p.uid}"><span class="tag">${L('Worker', 'Employé')}</span><b>${e2(p.name)}</b><span class="t">${hs(TS.bank(p.st).balance - bankFix(p))}</span><span class="s">${L('in the bank · open profile', 'en banque · ouvrir le profil')}</span></button>`); continue; }
      for (const r of TS.search(p.st, q).slice(0, 30)) {
        if (r.type === 'extra') { const x = r.extra; out.push(`<button class="sr" data-bcp="${p.uid}" data-bcw="${TS.weekStart(r.date)}"><span class="tag">Extra</span><b>${e2(p.name)} · ${e2(dayLbl(r.date))}</b><span class="t">${hs(TS.extraTotal(x))}</span><span class="s">${x.site ? e2(x.site) + ' · ' : ''}${e2(x.desc || '')}</span></button>`); }
        else if (r.type === 'day' || r.entry) { const e = r.entry; out.push(`<button class="sr" data-bcp="${p.uid}" data-bcw="${TS.weekStart(r.date)}"><b>${e2(p.name)} · ${e2(dayLbl(r.date))}</b><span class="t">${hs(r.paid || 0)}</span><span class="s">${e && e.kind === 'work' ? e.blocks.map(b => `${TS.h24(b.start)}–${TS.h24(b.end)}${b.site ? ' · ' + e2(b.site) : ''}`).join(' + ') : e && e.kind === 'rain' ? L('Rain', 'Pluie') : L('Off', 'Congé')}</span></button>`); }
        else if (r.type === 'week') { out.push(`<button class="sr" data-bcp="${p.uid}" data-bcw="${r.date}"><span class="tag">${L('Week', 'Semaine')}</span><b>${e2(p.name)} · ${e2(wkShort(r.date))}</b><span class="t">${hs(r.week.total)}</span><span class="s">${e2(TS.weekSites(p.st, r.date).join(', '))}</span></button>`); }
      }
    }
    if (!out.length) return '';
    return `<div class="grp" style="margin:6px 4px">${L('Crew', 'Équipe')} · ${out.length}</div><div data-noi18n>${out.slice(0, 80).join('')}</div><div class="grp" style="margin:14px 4px 6px">${L('My hours', 'Mes heures')}</div>`;
  }
  function openFromSearch(uid, wk) { B.sel = uid; B.selWk = wk || null; showTab('boss', true); render(); }

  function refresh() { if (!B.on) return; watchCrew(); watchSent(); render(); renderPay(); if (typeof XS !== 'undefined' && XS.state.on) XS.draw(); }
  function setOn(on) {
    if (on === B.on) { if (on) refresh(); return; }
    B.on = on; document.body.classList.toggle('is-boss', on);
    if (on) { B.wk = B.wk || TS.weekStart(today); B.payWk = B.payWk || payTarget(); B.payYear = B.payYear || +today.slice(0, 4); if (!B.payMonth) { const y = +today.slice(0, 4), m = +today.slice(5, 7); B.payMonth = m === 1 ? [y - 1, 12] : [y, m - 1]; } refresh(); }
    if (typeof XS !== 'undefined') { if (on) XS.start(); else XS.stop(); }
    else if (['boss', 'pay'].includes(document.body.dataset.tab)) showTab('week');
    $b('#demoRow').hidden = true;   // demo crew removed
    $b('#bossView').checked = on;
  }

  function wire() {
    $b('#bossCrew').addEventListener('click', ev => {
      const t = ev.target.closest('button'); if (!t) return;
      if (t.dataset.bw != null) { B.wk = t.dataset.bw === '0' ? TS.weekStart(today) : TS.addDays(B.wk, 7 * +t.dataset.bw); if (B.wk > TS.weekStart(today)) B.wk = TS.weekStart(today); render(); window.scrollTo(0, 0); }
      else if (t.dataset.bm) { B.mode = t.dataset.bm; render(); }
      else if (t.dataset.bed) { B.edit = t.dataset.bed; B.ed = null; render(); setTimeout(() => { const i = $b('[data-beq]') || $b('[data-bes="0"]'); if (i) i.focus(); }, 50); }
      else if (t.dataset.bkedit) { B.bankEdit = B.sel; render(); setTimeout(() => { const i = $b('#bkIn'); if (i) i.focus(); }, 50); }
      else if (t.dataset.bkx) { B.bankEdit = null; render(); }
      else if (t.dataset.bkok) {
        const p = crew().find(x => x.uid === B.sel), v = +String($b('#bkIn').value).replace(',', '.').replace(/h$/i, '');
        if (!p || !isFinite(v) || $b('#bkIn').value.trim() === '') return;
        const now = TS.bank(p.st).balance - bankFix(p), diff = Math.round(v * 4) * 15 - now;
        if (!diff) { B.bankEdit = null; render(); return; }
        const note = $b('#bkNote').value.trim() || L('Adjusted by the boss', 'Ajusté par le boss'), id = 'bank-' + Date.now();
        B.bankFixes[p.uid] = [...(B.bankFixes[p.uid] || []), { id, date: today, minutes: diff, note }];
        const done = () => { B.bankEdit = null; refresh(); if (typeof XS !== 'undefined') XS.log(`${p.name} : ${L('bank set to', 'banque mise à')} ${hs(now + diff)}`); toast(L(`Bank set to ${hs(now + diff)}.`, `Banque mise à ${hs(now + diff)}.`), false); };
        if (p.demo) return done();
        t.disabled = true;
        FB.setDoc(FB.doc(ACCT.state.db, 'companies', 'niva', 'members', p.uid, 'fixes', id), { kind: 'bank', date: today, minutes: diff, note, byName: (ACCT.state.member || {}).name || '', at: Date.now() })
          .then(done).catch(() => { t.disabled = false; toast(L('Could not save. Check your connection.', 'Impossible d’enregistrer. Vérifiez votre connexion.'), true); });
      }
      else if (t.dataset.bnote) { XS.setNote(B.sel, t.dataset.bnote, $b('#bNote').value, $b('#bNoteMail').checked).then(() => { toast(L('Note saved.', 'Note enregistrée.'), false); render(); renderPay(); }); }
      else if (t.dataset.bedx) { B.edit = null; B.ed = null; B.edMore = false; render(); }
      else if (t.dataset.bemore) { B.edMore = !B.edMore; render(); }
      else if (t.dataset.bereset) { const p = crew().find(x => x.uid === B.sel), o = ((B.fixOrig || {})[p.uid] || {})[B.edit]; let e0 = null; try { e0 = JSON.parse(o); } catch (er) {} const tmp = { ...p, st: { ...p.st, entries: { ...p.st.entries } } }; if (e0) tmp.st.entries[B.edit] = e0; else delete tmp.st.entries[B.edit]; B.ed = edFrom(tmp, B.edit); render(); toast(L('Back to what the employee entered. Press Save to keep it.', 'Revenu à ce que l’employé a entré. Appuyez sur Enregistrer pour le garder.'), false); }
      else if (t.dataset.beusual) { B.ed.q = t.dataset.beusual; render(); const ok = $b('[data-bedok]'); if (ok && !ok.disabled) ok.click(); }
      else if (t.dataset.bek) { B.ed.kind = t.dataset.bek; render(); }
      else if (t.dataset.beadd) { const l = B.ed.blocks[B.ed.blocks.length - 1] || {}; B.ed.blocks.push({ s: l.e || '', e: '', site: l.site || '' }); render(); }
      else if (t.dataset.berm != null) { B.ed.blocks.splice(+t.dataset.berm, 1); render(); }
      else if (t.dataset.besame) { const p = crew().find(x => x.uid === B.sel); let d0 = TS.addDays(B.edit, -1); for (let i = 0; i < 7 && !(p.st.entries[d0] && p.st.entries[d0].kind === 'work'); i++) d0 = TS.addDays(d0, -1); if (p.st.entries[d0]) { B.ed = edFrom(p, d0); render(); } else toast(L('No earlier day to copy.', 'Aucune journée à copier.'), false); }
      else if (t.dataset.beclr) { B.ed = { kind: 'work', blocks: [{ s: '', e: '', site: (B.ed.blocks[0] || {}).site || '' }], nolunch: false, nobreak: false }; render(); }
      else if (t.dataset.bedok) {
        const p = crew().find(x => x.uid === B.sel), date = t.dataset.bedok, pr = edParse(p, date, B.ed);
        if (pr.error) return;
        t.disabled = true;
        saveFix(p, date, pr.entry).then(() => { B.edit = null; B.ed = null; refresh(); if (typeof XS !== 'undefined' && !p.demo) XS.log(`${p.name} : ${dayLbl(date)} ${L('changed to', 'changé pour')} « ${fixSummary(pr.entry, p, date)} »`); toast(p.demo ? L('Changed.', 'Modifié.') : L(`Changed. ${p.name.split(' ')[0]} will see it in his app.`, `Modifié. ${p.name.split(' ')[0]} va le voir dans son app.`), false); })
          .catch(() => { t.disabled = false; toast(L('Could not save. Check your connection.', 'Impossible d’enregistrer. Vérifiez votre connexion.'), true); });
      }
      else if (t.dataset.bx2) { setDbl(B.sel, t.dataset.bx2, dblOf(B.sel, t.dataset.bx2) ? 0 : -1); render(); renderPay(); }
      else if (t.dataset.bp) { B.sel = t.dataset.bp; B.selWk = null; B.edit = null; B.bankEdit = null; render(); window.scrollTo(0, 0); }
      else if (t.dataset.bpw != null) { B.selWk = t.dataset.bpw || null; B.edit = null; render(); window.scrollTo(0, 0); }
      else if (t.dataset.bback) { if (B.selWk) B.selWk = null; else B.sel = null; B.askArch = null; render(); }
      else if (t.dataset.barchask) { B.askArch = t.dataset.barchask; render(); }
      else if (t.dataset.barchno) { B.askArch = null; render(); }
      else if (t.dataset.barch || t.dataset.brestore) {
        const uid = t.dataset.barch || t.dataset.brestore, p = crew().find(x => x.uid === uid); B.askArch = null;
        if (p && p.demo) { toast(L('Demo worker — nothing changed.', 'Employé démo — rien n’a changé.'), false); render(); return; }
        FB.updateDoc(FB.doc(ACCT.state.db, 'companies', 'niva', 'members', uid), t.dataset.barch ? { role: 'archived', leftAt: FB.serverTimestamp(), awayFrom: TS.addDays(today, 1) } : { role: 'worker', ...ACCT.backFields((ACCT.state.crew || []).find(m => m.uid === uid)) })
          .then(() => { toast(t.dataset.barch ? L('Archived.', 'Archivé.') : L('Back in the crew.', 'De retour dans l’équipe.'), false); if (t.dataset.barch) B.sel = null; render(); })
          .catch(() => toast(L('Couldn’t save. Check your connection.', 'Impossible d’enregistrer. Vérifiez le réseau.'), false));
      }
    });
    const edSync = ev => { const d = ev.target.dataset; if (!B.ed) return false;
      if (d.beq) { B.ed.q = ev.target.value; const p0 = crew().find(x => x.uid === B.sel), r0 = edParse(p0, B.edit, B.ed); if (r0.entry && r0.entry.kind === 'work' && r0.entry.blocks.length === 1) { const b = r0.entry.blocks[0]; Object.assign(B.ed.blocks[0], { s: tIn(b.start), e: tIn(b.end) }); } }
      else if (d.bes != null) { B.ed.blocks[+d.bes].s = ev.target.value; B.ed.q = null; } else if (d.bee != null) { B.ed.blocks[+d.bee].e = ev.target.value; B.ed.q = null; } else if (d.besite != null) B.ed.blocks[+d.besite].site = ev.target.value;
      else if (d.benl) B.ed.nolunch = ev.target.checked; else if (d.benb) B.ed.nobreak = ev.target.checked; else return false;
      const p = crew().find(x => x.uid === B.sel), pr = edParse(p, B.edit, B.ed), pv = $b('#bedPv'), ok = $b('[data-bedok]');
      if (pv) { pv.textContent = pr.error || fixSummary(pr.entry, p, B.edit); pv.classList.toggle('err', !!pr.error); } if (ok) ok.disabled = !!pr.error; return true; };
    $b('#bossCrew').addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.dataset && ev.target.dataset.beq) { ev.preventDefault(); const ok = $b('[data-bedok]'); if (ok && !ok.disabled) ok.click(); } });
    $b('#bossCrew').addEventListener('input', edSync);
    $b('#bossCrew').addEventListener('change', edSync);
    $b('#bossCrew').addEventListener('change', ev => {
      const x = ev.target.closest('[data-bx2h]');
      if (x && B.sel) { const v = +x.value.replace(',', '.'); setDbl(B.sel, x.dataset.bx2h, v > 0 ? Math.round(v * 4) * 15 : 0); render(); renderPay(); return; }
      const i = ev.target.closest('[data-bf]'); if (!i || !B.sel) return;
      const p = crew().find(x => x.uid === B.sel); if (!p) return;
      const v = i.value.trim();
      if (p.demo) return;
      if (p.me || ACCT.state.db) FB.updateDoc(FB.doc(ACCT.state.db, 'companies', 'niva', 'members', p.uid), { [i.dataset.bf]: v }).then(() => toast(L('Saved.', 'Enregistré.'), false)).catch(() => toast(L('Couldn’t save. Check your connection.', 'Impossible d’enregistrer. Vérifiez le réseau.'), false));
    });
    $b('#bossPay').addEventListener('change', ev => { const r = ev.target.closest('[data-rd]'); if (r) { B[r.dataset.rd] = r.value; renderPay(); return; } const i = ev.target.closest('[data-acct]'); if (!i) return; const a = st.settings.accts = st.settings.accts || {}; a[payEmp()] = a[payEmp()] || {}; a[payEmp()][i.dataset.acct === 'acctName' ? 'name' : 'email'] = i.value.trim(); persist(); renderPay(); });
    $b('#bossPay').addEventListener('click', ev => {
      const t = ev.target.closest('button'); if (!t) return;
      if (t.dataset.xso) { XS.openList(); return; }
      if (t.dataset.xsimp) { XS.importNew(); return; }
      if (t.dataset.pw) { const n = TS.addDays(B.payWk, 7 * +t.dataset.pw); if (n <= TS.weekStart(today)) B.payWk = n; B.mailAsk = null; renderPay(); }
      else if (t.dataset.py) { B.payYear = Math.min(+today.slice(0, 4), B.payYear + +t.dataset.py); renderPay(); }
      else if (t.dataset.pm) { let [y, m] = B.payMonth; m += +t.dataset.pm; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } B.payMonth = [y, m]; renderPay(); }
      else if (t.dataset.xv) { const k = t.dataset.xv; openView(k === 'acct' ? fileAccountantN() : k === 'real' ? fileRealN() : fileExtras(), k); }
      else if (t.dataset.am) { B.acctMode = t.dataset.am; if (B.acctMode === 'range' && !B.rFrom) { B.rTo = TS.addDays(B.payWk, 6); B.rFrom = TS.addDays(B.payWk, -21); } renderPay(); }
      else if (t.dataset.pe) { B.payEmp = t.dataset.pe; B.mailAsk = null; renderPay(); }
      else if (t.dataset.pwgo) { B.payWk = t.dataset.pwgo; B.mailAsk = null; renderPay(); }
      else if (t.dataset.psent) { markSent(B.payWk, t.dataset.psent === '1'); }
      else if (t.dataset.mailno) { B.mailAsk = null; renderPay(); }
      else if (t.dataset.mail) {
        if (!t.dataset.mailok && sendChecks(B.payWk).length) { B.mailAsk = t.dataset.mail; renderPay(); return; }
        B.mailAsk = null; renderPay();
        const body = accountantEmail(B.payWk);
        if (t.dataset.mail === 'copy') { copyText(body); toast(L('Copied. Paste it in your email.', 'Copié. Collez-le dans votre courriel.'), false); return; }
        const subj = semDu(B.payWk); markSent(B.payWk, true);
        if (!(NATIVE && window.webkit.messageHandlers.mail && nativePost('mail', { to: acctEmail(), subject: subj, body }))) location.href = `mailto:${encodeURIComponent(acctEmail())}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(body)}`;
      }
      else if (t.dataset.xl) {
        try { const k = t.dataset.xl; shareFile(k === 'real' ? fileRealN() : k === 'acct' ? fileAccountantN() : k === 'bank' ? fileBank() : k === 'expdf' ? pdfExtras() : k === 'ex' ? fileExtras() : fileCCQ(...B.payMonth)); }
        catch (e) { toast(L('Couldn’t make the file.', 'Impossible de faire le fichier.'), false); }
      }
    });
    $b('#bossView').checked = st.settings.bossView !== false;
    $b('#bossView').addEventListener('change', ev => { st.settings.bossView = ev.target.checked; persist(); setOn(ev.target.checked); toast(ev.target.checked ? L('Boss view on.', 'Vue du boss activée.') : L('Worker view: this is what your crew sees.', 'Vue employé : c’est ce que votre équipe voit.'), false); });
    $b('#demoOn').checked = !!st.settings.demoCrew;
    $b('#demoOn').addEventListener('change', ev => { st.settings.demoCrew = ev.target.checked; persist(); refresh(); });
  }
  wire();
  return { openView, dayToText, fixParse, saveFix, fixSummary, setOn, refresh, crew, accountantEmail, searchHtml, openFromSearch, files: { fileAccountant, fileBank, fileCCQ }, state: B };
})();
