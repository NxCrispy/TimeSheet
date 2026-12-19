  /* ===================== v67 · Billing area =====================
     One menu (Accueil · Documents · Clients · Registres) over the same data as before. Nothing is rewritten:
     new boss choices go in new fields of office/billing (afact, dconf, nread) and office/jobs (type). Every change goes
     to office/history with what's needed to undo it ("Annuler" in Historique). */
  let bjc = null;
  const wj = sn => { bjc = bjc || {}; return bjc[sn] || (bjc[sn] = weekJobs(sn)); };
  X.bs = X.bs || 'apercu'; X.bfl = X.bfl || {}; X.so = X.so == null ? null : X.so;
  const BSEC = () => [[L('Home', 'Accueil'), [['apercu', L('Overview', 'Aperçu')], ['classer', L('To sort', 'À classer')]]],
    [L('Documents', 'Documents'), [['docs', L('All documents', 'Tous les documents')], ['achats', L('Purchases', 'Achats')], ['depenses', L('Employee expenses', 'Dépenses des employés')], ['remb', L('Reimbursements', 'Remboursements')], ['sous', L('Subcontractors', 'Sous-traitants')]]],
    [L('Clients', 'Clients'), [['clients', L('Client billing', 'Facturation clients')], ['factures', L('Invoices · extra sheets', 'Factures · feuilles d’extra')], ['chantiers', L('Jobsites', 'Chantiers')], ['extras', 'Extras']]],
    [L('Records', 'Registres'), [['hebdo', L('Weekly reports', 'Rapports hebdo')], ['historique', L('History', 'Historique')], ['exports', L('Reports & exports', 'Rapports et exports')], ['reglages', L('Billing settings', 'Réglages de facturation')]]]];
  const bTitle = k => (BSEC().flatMap(g => g[1]).find(x => x[0] === k) || [k, k])[1];
  const METHS = () => ({ horaire: L('Hourly', 'À l’heure'), forfait: L('Fixed price', 'À forfait'), tm: L('Time and materials', 'Temps et matériaux'), mixte: L('Mixed', 'Mixte'), interne: L('Internal (not billed)', 'Interne (non facturable)'), definir: L('Not set', 'À définir') });
  const billable = s => BILLT.includes(jobType(s));
  const SUGG = [['groupe noel', 'horaire', 'Note du boss : 110 $ contremaître, 100 $ menuisier'], ['valcartier', 'horaire', 'Note du boss : travaux à l’heure à 97 $/h'], ['parc du moulin', 'horaire', 'Note du boss : travaux à l’heure à 97 $/h'], ['ste marie', 'horaire', '« TRAVAUX À L’HEURE » dans l’ancienne feuille'], ['ste-marie', 'horaire', '« TRAVAUX À L’HEURE » dans l’ancienne feuille'], ['royale', 'forfait', '« 24h Contrat » et note « contrat » dans l’ancienne feuille'], ['shop', 'interne', 'Atelier de NÏVA']];
  const suggOf = s => { const t = strip(s), m = SUGG.find(([k]) => t.includes(k)); return m ? { m: m[1], why: m[2] } : null; };
  const pastSuns = () => allSuns().filter(sn => sn <= lastSun());
  function siteMin() { const h = {}; for (const sn of allSuns()) for (const [s, m] of Object.entries(wj(sn).jobs)) if (realSite(s)) h[s] = (h[s] || 0) + m; return h; }
  const allSites = () => { const h = siteMin(); return [...new Set([...Object.keys(h), ...Object.keys(X.jobs || {}).filter(realSite)])].sort((a, b) => (h[b] || 0) - (h[a] || 0)); };
  const hDec = m => (Math.round(m / 60 * 100) / 100).toLocaleString(LANG === 'fr' ? 'fr-CA' : 'en-CA') + ' h';
  const pill = (c, t) => `<span class="hst hs-${c}">${esc(t)}</span>`;

  /* undoable writes: office/billing and office/jobs */
  async function bSet(field, key, val, what) {
    const cur = (X.bill[field] || {})[key], old = cur === undefined ? null : cur;
    X.bill = { ...X.bill, [field]: { ...(X.bill[field] || {}) } }; if (val == null) delete X.bill[field][key]; else X.bill[field][key] = val;
    try { await F().setDoc(billRef(), { [field]: { [key]: val == null ? F().deleteField() : val } }, { merge: true }); log(what, { t: 'bill', field, key, old }); return true; }
    catch (e) { toast(L('Couldn’t save. Check your connection.', 'Impossible d’enregistrer. Vérifiez le réseau.'), false); return false; }
  }
  async function bMany(field, pairs, what) {   // several keys in one write, one history line
    const patch = {}, olds = {}; X.bill = { ...X.bill, [field]: { ...(X.bill[field] || {}) } };
    for (const [k, v] of pairs) { const c = X.bill[field][k]; olds[k] = c === undefined ? null : c; patch[k] = v == null ? F().deleteField() : v; if (v == null) delete X.bill[field][k]; else X.bill[field][k] = v; }
    try { await F().setDoc(billRef(), { [field]: patch }, { merge: true }); log(what, { t: 'billm', field, olds }); return true; }
    catch (e) { toast(L('Couldn’t save. Check your connection.', 'Impossible d’enregistrer. Vérifiez le réseau.'), false); return false; }
  }
  async function setMethod(s, m) { const old = (X.jobs[s] || {}).type || null; await saveJob(s, { type: m }); log(`${s} : ${L('billing method', 'méthode de facturation')} « ${METHS()[m]} »`, { t: 'job', site: s, field: 'type', old }); bjc = null; drawTab(); }
  async function undoHist(h) {
    const u = h.undo; if (!u || h.undone) return;
    try {
      if (u.t === 'bill') await F().setDoc(billRef(), { [u.field]: { [u.key]: u.old == null ? F().deleteField() : u.old } }, { merge: true });
      else if (u.t === 'billm') { const p = {}; for (const [k, v] of Object.entries(u.olds || {})) p[k] = v == null ? F().deleteField() : v; await F().setDoc(billRef(), { [u.field]: p }, { merge: true }); }
      else if (u.t === 'job') await saveJob(u.site, { [u.field]: u.old == null ? null : u.old });
      else if (u.t === 'sheet') await F().setDoc(F().doc(col(), u.id), u.snap, { merge: true });
      else if (u.t === 'sheetnew') await F().deleteDoc(F().doc(col(), u.id));
      if (h.id) await F().setDoc(F().doc(histCol(), h.id), { undone: true, undoneBy: me().name, undoneAt: Date.now() }, { merge: true });
      log(`${L('Undone', 'Annulé')} : ${h.what}`); toast(L('Undone.', 'Annulé.'), false); drawTab();
    } catch (e) { toast(L('Couldn’t undo. Check your connection.', 'Impossible d’annuler. Vérifiez le réseau.'), false); }
  }

  /* ----- what each week and record is ----- */
  function toBillWeeks() { const o = [], R = activeRefs(); for (const sn of pastSuns()) for (const [s, m] of Object.entries(wj(sn).jobs)) if (m && realSite(s) && billable(s) && statusOf(sn, s) === 'todo' && !R[`h:${sn}|${s}`]) { const P = priced(sn, s, weekData(sn)); o.push({ sn, s, min: m, amt: P.amt, miss: P.amt == null }); } return o; }
  function unkWeeks() { const o = []; for (const sn of pastSuns()) for (const [s, m] of Object.entries(wj(sn).jobs)) if (m && realSite(s) && billable(s) && statusOf(sn, s) === 'unk') { const P = priced(sn, s, weekData(sn)); o.push({ sn, s, min: m, amt: P.amt || 0, miss: P.amt == null }); } return o; }
  function defSites() { const h = siteMin(); return allSites().filter(s => jobType(s) === 'definir' && h[s]).map(s => ({ s, min: h[s], sg: suggOf(s) })); }
  function noRate() { return allSites().filter(s => billable(s) && !ratesOf(s).length && !jobOf(s).rate && siteMin()[s]); }
  function subRows() {
    const out = [];
    for (const sn of allSuns()) for (const [co, v] of Object.entries(wj(sn).cos)) {
      const k = `${sn}|${co}`, x = (X.bill.inv || {})[k], arch = !!wj(sn).arch; let st;
      if (x && x.of) st = ['ok', L('Received', 'Reçue') + ' · ' + L('with', 'avec') + ' ' + wkShortT(x.of.slice(0, 10))];
      else if (x) st = ['ok', x.old ? L('Received (old sheet)', 'Reçue (ancienne feuille)') : x.file ? L('Received', 'Reçue') + (x.no ? ' · ' + x.no : '') : L('Received, no file', 'Reçue sans pièce')];
      else if (sn >= curSun()) st = ['wait', L('This week', 'Semaine en cours')];
      else if (arch) st = ['unk', L('Not confirmed', 'Non confirmé')];
      else st = ['todo', '↓ ' + L('To receive', 'À recevoir')];
      out.push({ k, sn, co, min: v.min, sites: [...(v.sites || [])], x, st, arch });
    }
    return out;
  }
  const payKey = sn => Object.keys((typeof BOSS !== 'undefined' && BOSS.state.sent) || {}).find(k => k.startsWith(sn + '|'));
  function refunds() {
    const out = [];
    for (const e of crewExpenses()) { const d = e.d; if (d.status !== 'approved') continue;
      const back = d.kind === 'me' || d.kind === 'both', ded = d.alloc === 'perso' && d.paid !== 'emp'; if (!back && !ded) continue;
      const wk = d.payWeek || TS.weekStart(e.x.date), sent = !!payKey(wk);
      out.push({ e, wk, sent, ded, who: d.byBoss ? (d.empName || e.p.name) : e.p.name, amt: +e.x.amt || 0, st: sent ? ['ok', (ded ? L('Taken off the pay of ', 'Déduit de la paie du ') : L('Paid with the pay of ', 'Payé avec la paie du ')) + wkShortT(wk)] : ['pay', (ded ? L('To take off the pay of ', 'À déduire de la paie du ') : L('On the pay of ', 'Sur la paie du ')) + wkShortT(wk)] }); }
    return out.sort((a, b) => a.wk < b.wk ? 1 : -1);
  }
  /* old sheet: expenses, extras and notes, each with a status */
  function archItems() {
    const exp = [], ext = [], nts = [];
    for (const sn of Object.keys(X.arch).sort()) { const aw = X.arch[sn] || {};
      (aw.exp || []).forEach((x, i) => { const k = `a:${sn}:${i}`, c = (X.bill.dconf || {})[k], amt = x.amt === '' || x.amt == null || !+x.amt ? null : +x.amt;
        const st = c === 'deja' ? ['ok', x.kind === 'me' ? L('Paid back (old sheet)', 'Remboursé (ancienne feuille)') : x.kind === 'client' ? L('Billed (old sheet)', 'Refacturé (ancienne feuille)') : L('Settled (old sheet)', 'Réglé (ancienne feuille)')]
          : c === 'afaire' ? (x.kind === 'me' ? ['pay', L('To pay back', 'À rembourser')] : ['bill', L('To bill', 'À refacturer')]) : !x.kind || amt == null ? ['todo', L('To sort', 'À classer')] : ['unk', L('Not confirmed', 'Non confirmé')];
        exp.push({ k, sn, x, amt, st }); });
      (aw.extras || []).forEach((x, i) => { const t = strip(x.desc || ''), st = x.cash || /argent/.test(t) ? ['ok', L('Paid in cash', 'Payé en argent')] : /refus/.test(t) ? ['no', L('Refused by the client', 'Refusé par le client')] : /discuter|a voir/.test(t) ? ['todo', L('To discuss', 'À discuter')] : ['unk', L('Not confirmed', 'Non confirmé')];
        ext.push({ k: `x:${sn}:${i}`, sn, x, st }); });
    }
    for (const sn of allSuns()) (weekData(sn).notes || []).forEach((n, i) => { if (!n.t) return; const k = `n:${sn}:${strip(n.name || '').slice(0, 12)}:${i}`, kind = noteKind(n.t); nts.push({ k, sn, n, kind, st: noteSt(k, kind) }); });
    return { exp, ext, nts };
  }
  function noteKind(t) { const s = strip(t);
    if (/^description des travaux/.test(s)) return 'desc';
    if (/taux|\$ ?\/ ?h|tarif|contrat|travaux a l.heure/.test(s)) return 'site';
    if (/paye? ?a |banque|fin d.emploi|parental|over\b|total a|comptabiliser/.test(s)) return 'paie';
    if (/facture re[cç]u/.test(s)) return 'recu';
    if (/^(cordial|rc2)$/.test(s.trim()) || /^pour projet/.test(s) || /(lundi|mardi|mercredi|jeudi|vendredi|samedi)/.test(s)) return 'jours';
    if (/facture|charger|stationnement|parking|resto|canac|rona/.test(s)) return 'dep';
    if (/extra|x ?2|lattes/.test(s)) return 'extra';
    return 'info'; }
  const NKIND = () => ({ jours: L('Hours detail', 'Détail des heures'), site: L('Rate or method', 'Taux ou méthode'), paie: L('Pay', 'Paie'), recu: L('Subcontractor', 'Sous-traitant'), desc: L('Work description', 'Description des travaux'), dep: L('Invoice to charge', 'Facture à charger'), extra: 'Extra', info: L('Other', 'Autre') });
  function noteSt(k, kind) { const r = (X.bill.nread || {})[k]; if (r) return ['ok', r === 'used' ? L('Put on an invoice', 'Mise sur une facture') : L('Read', 'Lue')];
    return kind === 'jours' ? ['wait', L('Attached to the hours', 'Joint aux heures')] : kind === 'paie' ? ['wait', L('For the pay (not billing)', 'Pour la paie (hors facturation)')] : kind === 'site' ? ['ok', L('Used for the jobsite', 'Utilisée pour le chantier')] : kind === 'recu' ? ['ok', L('Invoice received', 'Facture reçue')]
      : kind === 'desc' ? ['todo', L('To put on an invoice', 'À mettre sur la facture')] : kind === 'dep' ? ['unk', L('Check it’s in the expenses', 'Vérifier qu’elle est dans les dépenses')] : kind === 'extra' ? ['todo', L('Extra to check', 'Extra à vérifier')] : ['todo', L('To read', 'À lire')]; }
  const noteOpen = x => ['todo', 'unk'].includes(x.st[0]);

  /* ----- the register: every document and record, at any status ----- */
  const GRP = () => ({ buy: L('Purchase', 'Achat'), emp: L('Employee expense', 'Dépense d’employé'), sub: L('Subcontractor invoice', 'Facture de sous-traitant'), task: L('Tasks', 'Tâches'), sheet: L('Extra sheet · invoice', 'Feuille d’extra · facture'), old: L('Expense (old sheet)', 'Dépense (ancienne feuille)'), extra: 'Extra', note: L('Boss note', 'Note du boss') });
  function allDocs() {
    const out = homeDocs().map(d => ({ ...d, dir: d.grp === 'sheet' ? '↑' : '↓' }));
    for (const r of subRows()) if (r.arch && !r.x) out.push({ ho: 'inv:' + r.k, grp: 'sub', dir: '↓', date: TS.addDays(r.sn, 6), icon: '📄', who: r.co, what: L('Subcontractor', 'Sous-traitant') + ' · ' + wkShortT(r.sn), site: r.sites.join(', ') || '—', amt: null, st: r.st });
    const A0 = archItems();
    for (const a of A0.exp) out.push({ ho: 'ax:' + a.k, grp: 'old', dir: '↓', date: a.sn, icon: '🧾', who: `${a.x.emp || ''} · ${a.x.desc || ''}`, what: L('Old sheet', 'Ancienne feuille'), site: canon(a.x.job || '—'), amt: a.amt, st: a.st });
    for (const a of A0.ext) out.push({ ho: 'ae:' + a.k, grp: 'extra', dir: '↑', date: a.sn, icon: '＋', who: `${a.x.emp || ''} · ${a.x.desc || ''}`, what: `Extra · ${String(a.x.h || '').replace('.', ',')} h`, site: canon(a.x.job || '—'), amt: null, st: a.st });
    for (const e of waiting()) out.push({ ho: 'wx:' + e.ref, grp: 'extra', dir: '↑', date: e.x.date, icon: '＋', who: `${e.p.name} · ${e.x.desc || ''}`, what: `Extra · ${hDec(TS.extraTotal(e.x))}`, site: e.site, amt: null, st: ['todo', L('To put on a sheet', 'À mettre sur une feuille')] });
    for (const a of A0.nts) out.push({ ho: 'nt:' + a.k, grp: 'note', dir: '', date: a.sn, icon: '✎', who: `${a.n.name || ''} · ${a.n.t}`, what: NKIND()[a.kind], site: '—', amt: null, st: a.st });
    for (const d of out) if (d.grp === 'sheet') { const s0 = X.sheets.find(x => 'sh:' + x.id === d.ho); if (s0) { const k = IVS()[ivSt(s0)]; d.st = [k[1], k[0]]; d.who = `${s0.iv ? L('Invoice', 'Facture') : L('Extra sheet', 'Feuille d’extra')} ${noTxt(s0)}${clientName(s0) ? ' · ' + clientName(s0) : ''}`; } }
    for (const d of out) d.txt = strip([d.who, d.what, d.site, aliasesOf(d.site), d.amt != null ? money(d.amt) + ' ' + (+d.amt).toFixed(2) : '', d.st[1], GRP()[d.grp], dShortT(d.date), d.date].join(' '));
    return out.sort((a, b) => (a.date || '') < (b.date || '') ? 1 : (a.date || '') > (b.date || '') ? -1 : 0);
  }
  const aliasesOf = s => Object.entries(X.alias || {}).filter(([, v]) => canonJ(v) === s).map(([k]) => k).join(' ');
  const rowH = d => `<div class="hrow" data-ho="${esc(d.ho || '')}"><span class="hic">${d.icon}</span><span class="hd">${esc(dShortT(d.date) || L('No date', 'Sans date'))}</span><span class="hw"><b>${esc(d.who)}</b>${d.what && d.what !== GRP()[d.grp] ? `<small>${esc(d.what)}</small>` : ''}</span><span class="hint">${esc(GRP()[d.grp] || '')}</span><span>${esc(d.site || '—')}</span><span class="r">${d.amt != null && d.amt !== '' ? money(d.amt) : '—'}</span><span>${pill(d.st[0], d.st[1])}</span><span class="ha">${d.act || ''}</span></div>`;
  const tabH = rows => `<div class="htab blt"><div class="hrow hhead"><span></span><span>${L('Date', 'Date')}</span><span>${L('Supplier / what', 'Fournisseur / quoi')}</span><span>${L('Type', 'Type')}</span><span>${L('Jobsite', 'Chantier')}</span><span class="r">${L('Amount', 'Montant')}</span><span>${L('Status', 'Statut')}</span><span></span></div>${rows.map(rowH).join('') || `<p class="hint" style="padding:12px">${L('Nothing here.', 'Rien ici.')}</p>`}</div>`;
  function docList() {
    const f = X.bfl, q = strip(f.q || '').trim(), mn = f.mn ? num(f.mn) : null, mx = f.mx ? num(f.mx) : null;
    const R = allDocs().filter(d => (!q || q.split(/\s+/).every(w => d.txt.includes(w))) && (!f.g || d.grp === f.g) && (!f.st || d.st[1].startsWith(f.st)) && (!f.site || String(d.site).split(', ').includes(f.site)) && (!f.du || (d.date || '') >= f.du) && (!f.au || (d.date || '') <= f.au) && (mn == null || (d.amt != null && +d.amt >= mn)) && (mx == null || (d.amt != null && +d.amt <= mx)));
    return `<div class="bln hint">${R.length} ${L('document(s)', 'document(s)')} · ${L('total', 'total')} ${money(sum0(R, d => +d.amt || 0))}</div>` + tabH(R.slice(0, 400)) + (R.length > 400 ? `<p class="hint">${L('First 400 shown. Narrow the search.', '400 premiers affichés. Précisez la recherche.')}</p>` : '');
  }

  /* ----- screens ----- */
  const card = (n, t, sub, act, c) => `<div class="bti ${c || ''}" ${act && act.startsWith('go:') ? `data-bgo="${esc(act.slice(3))}"` : ''}><span class="btn0">${esc(String(n))}</span><span class="hg"><b>${esc(t)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}${act && !act.startsWith('go:') ? `<span class="bta">${act}</span>` : ''}</span>${act && act.startsWith('go:') ? '<span class="hint">›</span>' : ''}</div>`;
  function scApercu() {
    const T = [], tk = typeof TK !== 'undefined' ? TK.groupsInfo() : [], ep = expPending(), w = waiting().length, sp = X.sheets.filter(s => s.status === 'pending' && !s.iv).length, drafts = X.sheets.filter(s => s.iv && s.iv.st === 'draft');
    const df = defSites(), nr = noRate(), tb = toBillWeeks(), uk = unkWeeks(), sr = subRows(), miss = sr.filter(r => r.st[0] === 'todo'), sunk = sr.filter(r => r.st[0] === 'unk'), A0 = archItems(), oe = A0.exp.filter(a => a.st[0] === 'unk' || a.st[0] === 'todo'), on = A0.nts.filter(noteOpen);
    if (ep.length) T.push(card(ep.length, L('Employee expenses to approve', 'Dépenses d’employés à approuver'), ep.slice(0, 3).map(e => `${e.p.name} ${money(e.x.amt)}`).join(' · '), 'go:classer', 'w'));
    if (tk.length) T.push(card(sum0(tk, g => g.n), L('Tasks to confirm', 'Tâches à confirmer'), tk.map(g => `${g.company} · ${g.site}`).join(', '), `<button type="button" class="hact" data-tkrev="${esc(tk[0].key)}">${L('Confirm', 'Confirmer')}</button>`, 'w'));
    if (df.length) T.push(card(df.length, L('Jobsites: hourly or fixed price?', 'Chantiers : à l’heure ou à forfait ?'), `${hDec(sum0(df, x => x.min))} ${L('wait for a method. Asked once per jobsite.', 'attendent une méthode. Demandé une seule fois par chantier.')}`, `<button type="button" class="hact" data-bact="methlist">${L('Choose', 'Choisir')}</button>`, 'w'));
    for (const s of nr) T.push(card('$', `${s} : ${L('hourly rate missing', 'taux horaire manquant')}`, '', 'go:chantier:' + s, 'bad'));
    if (tb.length) T.push(card(tb.length, L('Hourly weeks to bill', 'Semaines à l’heure à facturer'), [...new Set(tb.map(x => x.s))].join(', '), 'go:clients', 'bad'));
    if (uk.length) T.push(card(uk.length, L('Weeks from the old sheet to confirm', 'Semaines de l’ancienne feuille à confirmer'), `${hDec(sum0(uk, x => x.min))} · ${L('already billed or to bill? Not counted until confirmed.', 'déjà facturées ou à facturer ? Non comptées tant que ce n’est pas confirmé.')}`, 'go:clients', 'w'));
    if (miss.length) T.push(card(miss.length, L('Subcontractor invoices to receive', 'Factures de sous-traitants à recevoir'), [...new Set(miss.map(r => r.co))].join(', '), 'go:sous', 'bad'));
    if (sunk.length) T.push(card(sunk.length, L('Subcontractor weeks to confirm', 'Semaines de sous-traitants à confirmer'), L('Old sheet: invoice received or not?', 'Ancienne feuille : facture reçue ou non ?'), 'go:sous', 'w'));
    if (sp + w) T.push(card(sp + w, L('Extras and sheets waiting', 'Extras et feuilles en attente'), [sp && `${sp} ${L('sheet(s) to approve', 'feuille(s) à approuver')}`, w && `${w} ${L('extra(s) to put on a sheet', 'extra(s) à mettre sur une feuille')}`].filter(Boolean).join(' · '), 'go:factures', 'w'));
    if (drafts.length) T.push(card(drafts.length, L('Invoice drafts', 'Brouillons de facture'), drafts.map(s => `${noTxt(s)} · ${s.site || ''} · ${money(totals(s).total)}`).join(' · '), 'go:factures:draft', 'w'));
    if (oe.length) T.push(card(oe.length, L('Old-sheet expenses to confirm', 'Dépenses de l’ancienne feuille à confirmer'), L('Already billed or paid back?', 'Déjà refacturées ou remboursées ?'), 'go:docs:old', 'w'));
    if (on.length) T.push(card(on.length, L('Boss notes to deal with', 'Notes du boss à traiter'), Object.entries(on.reduce((a, x) => (a[NKIND()[x.kind]] = (a[NKIND()[x.kind]] || 0) + 1, a), {})).map(([k, n]) => `${n} · ${k}`).join(', '), 'go:docs:note', 'w'));
    const F0 = finCards();
    return `<div class="bov"><div><div class="blsec">${L('To do', 'À faire')} <span class="hint">${T.length}</span></div><div class="btodo">${T.join('') || `<p class="hint" style="padding:12px">${L('Nothing to do.', 'Rien à faire.')}</p>`}</div>
      </div><div><div class="blsec">${L('Financial overview', 'Vue financière')} <span class="hint">${L('Tap a total to see what’s in it', 'Touchez un total pour voir ce qu’il contient')}</span></div>
      <div class="bcards">${F0.map(k => `<button type="button" class="bkpi ${k.hi ? 'hi' : ''}" data-bact="expl" data-k="${k.id}"><span class="l">${esc(k.l)} <i>ⓘ</i></span><b>${esc(k.v)}</b><small>${esc(k.s)}</small></button>`).join('')}</div></div></div>
      <div class="blsec">${L('Register', 'Registre')} <button type="button" class="linkbtn" data-bgo="docs">${L('All documents', 'Tous les documents')} ›</button></div>${tabH(allDocs().filter(d => d.grp !== 'note').slice(0, 10))}`;
  }
  function finCards() {
    const tb = toBillWeeks(), uk = unkWeeks(), df = defSites(), rf = refunds().filter(r => !r.sent), sr = subRows(), chg = crewExpenses().filter(e => e.d.status === 'approved' && ['client', 'both'].includes(e.d.kind) && !X.sheets.some(x => (x.lines || []).some(l => l.exp === e.key)));
    const pend = X.sheets.filter(s => s.iv ? s.iv.st === 'draft' : s.status === 'pending');
    return [{ id: 'bill', hi: 1, l: L('To bill', 'À facturer'), v: money(sum0(tb, x => x.amt || 0) + sum0(chg, e => preOf(e))), s: `${tb.length} ${L('week(s)', 'semaine(s)')} · ${chg.length} ${L('purchase(s)', 'achat(s)')} · ${L('before taxes', 'avant taxes')}${tb.some(x => x.miss) ? ' · ' + L('rates missing', 'taux manquants') : ''}` },
      { id: 'sheets', l: L('Invoice drafts', 'Brouillons de facture'), v: money(sum0(pend, s => totals(s).total)), s: `${pend.length} ${L('not sent yet', 'pas encore envoyé(s)')}` },
      { id: 'unk', l: L('To check (old sheet)', 'À vérifier (ancienne feuille)'), v: money(sum0(uk, x => x.amt)), s: `${hDec(sum0(uk, x => x.min))} · ${L('estimated, not counted', 'estimé, non compté')}` },
      { id: 'def', l: L('Hours with no method', 'Heures sans méthode'), v: hDec(sum0(df, x => x.min)), s: `${df.length} ${L('jobsite(s)', 'chantier(s)')}` },
      { id: 'remb', l: L('To pay back', 'À rembourser'), v: money(sum0(rf.filter(r => !r.ded), r => r.amt)), s: `${rf.length} ${L('on the next pay', 'sur la prochaine paie')}` },
      { id: 'sous', l: L('Subcontractors', 'Sous-traitants'), v: `${sr.filter(r => r.st[0] === 'todo').length} ${L('to receive', 'à recevoir')}`, s: `${sr.filter(r => r.st[0] === 'unk').length} ${L('week(s) to confirm', 'semaine(s) à confirmer')}` }];
  }
  function explain(id) {
    const tb = (cols, rows, foot) => `<div class="bexp"><table><thead><tr>${cols.map(c => `<th class="${c[2] ? 'r' : ''}">${c[0]}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${cols.map(c => `<td class="${c[2] ? 'r' : ''}">${c[1](r)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${cols.length}" class="hint">${L('Nothing.', 'Rien.')}</td></tr>`}</tbody></table>${foot ? `<p class="bfoot"><b>${L('Total', 'Total')}</b><b>${foot}</b></p>` : ''}</div>`;
    let h = '', go = '';
    if (id === 'bill') { const L0 = toBillWeeks(), chg = crewExpenses().filter(e => e.d.status === 'approved' && ['client', 'both'].includes(e.d.kind) && !X.sheets.some(x => (x.lines || []).some(l => l.exp === e.key)));
      h = `<p class="dd">${L('Hourly and time-and-materials weeks not checked “Billed”, and approved purchases charged to a client. Fixed-price, internal, not-set jobsites and the old sheet are not in it.', 'Semaines à l’heure et temps et matériaux pas cochées « Facturé », et achats approuvés à refacturer. Les forfaits, l’interne, les méthodes à définir et l’ancienne feuille n’y sont pas.')}</p>`
        + tb([[L('Jobsite', 'Chantier'), x => esc(x.s)], [L('Week', 'Semaine'), x => wkShortT(x.sn)], [L('Hours', 'Heures'), x => hDec(x.min), 1], [L('Amount', 'Montant'), x => x.amt == null ? pill('todo', L('Rate or trade missing', 'Taux ou métier manquant')) : money(x.amt), 1]], L0)
        + (chg.length ? tb([[L('Purchase', 'Achat'), e => esc(e.x.desc || '')], [L('Jobsite', 'Chantier'), e => esc(canon(e.d.billSite || e.x.site || ''))], [L('Before taxes', 'Avant taxes'), e => money(preOf(e)), 1]], chg) : '')
        + `<p class="bfoot"><b>${L('Total before taxes', 'Total avant taxes')}</b><b>${money(sum0(L0, x => x.amt || 0) + sum0(chg, e => preOf(e)))}</b></p>`; go = 'clients'; }
    if (id === 'sheets') { const P = X.sheets.filter(s => s.iv ? s.iv.st === 'draft' : s.status === 'pending'); h = tb([['N°', s => noTxt(s)], [L('Jobsite', 'Chantier'), s => esc(s.site || '')], [L('Client', 'Client'), s => esc(clientName(s))], [L('Total', 'Total'), s => money(totals(s).total), 1]], P, money(sum0(P, s => totals(s).total))); go = 'factures'; }
    if (id === 'unk') { const U = unkWeeks(); h = `<p class="dd">${L('Hourly weeks that come from the old sheet without “Billed”. They stay apart until you say whether they were billed.', 'Semaines à l’heure venues de l’ancienne feuille sans « Facturé ». Elles restent à part tant que vous ne dites pas si elles ont été facturées.')}</p>` + tb([[L('Jobsite', 'Chantier'), x => esc(x.s)], [L('Week', 'Semaine'), x => wkShortT(x.sn) + ' ' + x.sn.slice(0, 4)], [L('Hours', 'Heures'), x => hDec(x.min), 1], [L('Estimated', 'Estimé'), x => x.miss ? pill('todo', L('Rate missing', 'Taux manquant')) : money(x.amt), 1]], U, money(sum0(U, x => x.amt))); go = 'clients'; }
    if (id === 'def') { const D = defSites(); h = `<p class="dd">${L('These hours count nowhere until the method is chosen.', 'Ces heures ne comptent nulle part tant que la méthode n’est pas choisie.')}</p>` + tb([[L('Jobsite', 'Chantier'), x => esc(x.s)], [L('Hours', 'Heures'), x => hDec(x.min), 1]], D, hDec(sum0(D, x => x.min))); go = 'chantiers'; }
    if (id === 'remb') { const R = refunds().filter(r => !r.sent); h = tb([[L('Employee', 'Employé'), r => esc(r.who)], [L('Receipt', 'Reçu'), r => esc(r.e.x.desc || '') + ' · ' + dShortT(r.e.x.date)], [L('Status', 'Statut'), r => pill(r.st[0], r.st[1])], [L('Amount', 'Montant'), r => money(r.amt), 1]], R); go = 'remb'; }
    if (id === 'sous') { const S0 = subRows().filter(r => r.st[0] === 'todo' || r.st[0] === 'unk'); h = tb([[L('Company', 'Compagnie'), r => esc(r.co)], [L('Week', 'Semaine'), r => wkShortT(r.sn) + ' ' + r.sn.slice(0, 4)], [L('Hours', 'Heures'), r => hDec(r.min), 1], [L('Status', 'Statut'), r => pill(r.st[0], r.st[1])]], S0); go = 'sous'; }
    const k = finCards().find(x => x.id === id);
    UI.panel(esc(k.l + ' : ' + k.v), h + `<button type="button" class="dk" id="blGo">${L('Open', 'Ouvrir')} ${esc(bTitle(go))}</button>`);
    UI.dm.querySelector('#blGo').onclick = () => { UI.close(); goSec(go); };
  }
  function methList() {
    const D = defSites();
    UI.panel(L('Hourly or fixed price?', 'À l’heure ou à forfait ?'), `<p class="dd">${L('Asked once per jobsite. You can change it later in Jobsites.', 'Demandé une seule fois par chantier. Modifiable plus tard dans Chantiers.')}</p>` + (D.map(x => `<div class="bml"><div><b>${esc(x.s)}</b><small>${hDec(x.min)}${x.sg ? ' · ' + L('Suggested', 'Suggéré') + ' : ' + esc(METHS()[x.sg.m]) + ' (' + esc(x.sg.why) + ')' : ''}</small></div><div class="bmb">${['horaire', 'forfait', 'tm', 'interne'].map(m => `<button type="button" class="${x.sg && x.sg.m === m ? 'dk' : 'df'}" data-ml="${esc(x.s)}" data-m="${m}">${esc(METHS()[m])}</button>`).join('')}</div></div>`).join('') || `<p>${L('Every jobsite has a method.', 'Tous les chantiers ont une méthode.')}</p>`));
    UI.dm.querySelectorAll('[data-ml]').forEach(b => b.onclick = async () => { await setMethod(b.dataset.ml, b.dataset.m); methList(); });
  }
  function scClasser() {
    const on = archItems().nts.filter(x => x.kind === 'dep' && noteOpen(x)), oe = archItems().exp.filter(a => a.st[0] === 'todo');
    return `<div class="bbar"><button type="button" class="abig vestb" data-photoadd>＋ ${L('Add a receipt or an invoice', 'Ajouter un reçu ou une facture')}</button></div>` + expHtml()
      + (oe.length ? `<div class="blsec">${L('Old sheet: expenses to sort', 'Ancienne feuille : dépenses à classer')}</div>${tabH(oe.map(a => ({ ho: 'ax:' + a.k, grp: 'old', date: a.sn, icon: '🧾', who: `${a.x.emp || ''} · ${a.x.desc || ''}`, what: '', site: canon(a.x.job || '—'), amt: a.amt, st: a.st })))}` : '')
      + (on.length ? `<div class="blsec">${L('Boss notes that mention an invoice', 'Notes du boss qui parlent d’une facture')}</div><p class="hint">${L('Check each one is in the expenses, then mark it read.', 'Vérifiez que chacune est dans les dépenses, puis marquez-la lue.')}</p>${tabH(on.map(a => ({ ho: 'nt:' + a.k, grp: 'note', date: a.sn, icon: '✎', who: `${a.n.name || ''} · ${a.n.t}`, what: NKIND()[a.kind], site: '—', amt: null, st: a.st })))}` : '');
  }
  function scDocs() {
    const f = X.bfl, D = allDocs(), sts = [...new Set(D.map(d => d.st[1].split(' · ')[0]))].sort(), sites = [...new Set(D.flatMap(d => String(d.site || '').split(', ')).filter(x => x && x !== '—'))].sort((a, b) => a.localeCompare(b));
    return `<div class="bflt"><input type="search" class="bq" data-blf="q" value="${esc(f.q || '')}" placeholder="${L('Search everything: supplier, employee, client, jobsite, number, file, amount…', 'Chercher partout : fournisseur, employé, client, chantier, n°, fichier, montant…')}">
      <select data-blf="g"><option value="">${L('All types', 'Tous les types')}</option>${Object.entries(GRP()).map(([k, n]) => `<option value="${k}" ${f.g === k ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
      <select data-blf="st"><option value="">${L('All statuses', 'Tous les statuts')}</option>${sts.map(s => `<option ${f.st === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
      <select data-blf="site"><option value="">${L('All jobsites', 'Tous les chantiers')}</option>${sites.map(s => `<option ${f.site === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
      <input type="date" data-blf="du" value="${esc(f.du || '')}" title="${L('From', 'Du')}"><input type="date" data-blf="au" value="${esc(f.au || '')}" title="${L('To', 'Au')}">
      <input type="text" inputmode="decimal" data-blf="mn" value="${esc(f.mn || '')}" placeholder="${L('Min $', 'Min $')}"><input type="text" inputmode="decimal" data-blf="mx" value="${esc(f.mx || '')}" placeholder="${L('Max $', 'Max $')}">
      ${Object.values(f).some(Boolean) ? `<button type="button" class="linkbtn" data-bact="clrf">${L('Clear', 'Effacer')}</button>` : ''}</div><div id="blList">${docList()}</div>`;
  }
  const scGrp = (g, extra) => (extra || '') + tabH(allDocs().filter(d => d.grp === g));
  function scRemb() {
    const R = refunds(), A0 = archItems().exp.filter(a => a.x.kind === 'me'), open = R.filter(r => !r.sent), done = R.filter(r => r.sent);
    const T = rows => `<div class="htab">${rows.map(r => `<div class="hrow" data-ho="exp:${esc(r.e.key)}"><span class="hic">🧾</span><span class="hd">${esc(dShortT(r.e.x.date))}</span><span class="hw"><b>${esc(r.who)}</b></span><span class="hint">${esc(r.e.x.desc || '')}</span><span>${esc(canon(r.e.x.site || '—'))}</span><span class="r">${money(r.amt)}</span><span>${pill(r.st[0], r.st[1])}</span><span></span></div>`).join('') || `<p class="hint" style="padding:12px">${L('Nothing.', 'Rien.')}</p>`}</div>`;
    return `<p class="hint">${L('Approved receipts go on the accountant email of the pay week. Once that week is marked “sent” in Pay, they show as paid.', 'Les reçus approuvés vont sur le courriel à la comptable de la semaine de paie. Quand cette semaine est marquée « envoyée » dans Paie, ils passent à payé.')}</p>
      <div class="blsec">${L('On the next pay', 'Sur la prochaine paie')} · ${money(sum0(open.filter(r => !r.ded), r => r.amt))}</div>${T(open)}
      ${A0.length ? `<div class="blsec">${L('Old sheet (Factures tab)', 'Ancienne feuille (onglet Factures)')}</div>${tabH(A0.map(a => ({ ho: 'ax:' + a.k, grp: 'old', date: a.sn, icon: '🧾', who: `${a.x.emp || ''} · ${a.x.desc || ''}`, what: '', site: canon(a.x.job || '—'), amt: a.amt, st: a.st })))}` : ''}
      <div class="blsec">${L('Paid', 'Réglés')}</div>${T(done.slice(0, 60))}`;
  }
  function scSous() {
    const R = subRows(), suns = [...new Set(R.map(r => r.sn))].sort(), cos = [...new Set(R.map(r => r.co))], n = 8, o = X.so == null ? Math.max(0, suns.length - n) : Math.max(0, Math.min(X.so, suns.length - n)), ws = suns.slice(o, o + n);
    return `<p class="hint">${L('Tap a box to attach, enter or confirm the invoice. One invoice can cover several weeks.', 'Touchez une case pour joindre, entrer ou confirmer la facture. Une facture peut couvrir plusieurs semaines.')}</p>
      <div class="bwn"><button type="button" class="df" data-bact="so" data-d="-${n}" ${o <= 0 ? 'disabled' : ''}>‹</button><span>${ws.length ? `${wkShortT(ws[0])} ${ws[0].slice(0, 4)} → ${wkShortT(ws[ws.length - 1])} ${ws[ws.length - 1].slice(0, 4)}` : ''}</span><button type="button" class="df" data-bact="so" data-d="${n}" ${o + n >= suns.length ? 'disabled' : ''}>›</button></div>
      <div class="bmx"><table><thead><tr><th>${L('Company', 'Compagnie')}</th>${ws.map(w => `<th>${esc(wkShortT(w))}</th>`).join('')}</tr></thead><tbody>${cos.map(co => `<tr><td><b>${esc(co)}</b>${R.some(r => r.co === co && r.st[0] === 'unk') ? `<div><button type="button" class="linkbtn" data-bact="stall" data-co="${esc(co)}">${L('Old sheet: all received', 'Ancienne feuille : tout reçu')}</button></div>` : ''}</td>${ws.map(w => { const r = R.find(x => x.co === co && x.sn === w); return r ? `<td class="bc" data-ho="inv:${esc(r.k)}">${pill(r.st[0], r.st[1])}<small>${hDec(r.min)}</small></td>` : '<td class="hint">—</td>'; }).join('')}</tr>`).join('')}</tbody></table></div>
      <div class="blsec">${L('All subcontractor invoices', 'Toutes les factures de sous-traitants')}</div>${tabH(allDocs().filter(d => d.grp === 'sub'))}`;
  }
  function scClients() {
    const df = defSites(), tb = toBillWeeks(), uk = unkWeeks(), by = {}, ub = {};
    for (const x of tb) (by[x.s] = by[x.s] || []).push(x); for (const x of uk) (ub[x.s] = ub[x.s] || []).push(x);
    let h = df.length ? `<div class="bnote"><span><b>${df.length} ${L('jobsites', 'chantiers')}</b> ${L('have no method: their hours count nowhere.', 'n’ont pas de méthode : leurs heures ne comptent nulle part.')}</span><button type="button" class="hact" data-bact="methlist">${L('Choose', 'Choisir')}</button></div>` : '';
    const dr = X.sheets.filter(x => x.iv && x.iv.st === 'draft');
    if (dr.length) h += `<div class="blsec">${L('On invoice drafts (not sent yet)', 'Sur des brouillons de facture (pas encore envoyés)')}</div><div class="bgrp">${dr.map(x => `<div class="bln2"><span><b>${esc(noTxt(x))}</b> · ${esc(x.site || '')} · ${(x.refs || []).filter(r => r.startsWith('h:')).length} ${L('week(s)', 'semaine(s)')}</span><span class="r">${money(totals(x).total)}</span><span class="bmb"><button type="button" class="dk" data-ivo="${esc(x.id)}">${L('Open', 'Ouvrir')}</button></span></div>`).join('')}</div>`;
    h += Object.entries(by).map(([s, L0]) => `<div class="bgrp"><header><b>${esc(s)}</b><span class="hint">${esc(METHS()[jobType(s)])}</span><span class="sp"></span><b>${money(sum0(L0, x => x.amt || 0))}</b><button type="button" class="hact" data-bact="mkinv" data-s="${esc(s)}">${L('Make the invoice', 'Créer la facture')}</button></header>${L0.map(x => `<div class="bln2"><span>${L('Week', 'Semaine')} ${esc(wkShortT(x.sn))} ${x.sn.slice(0, 4)} · ${hDec(x.min)}${x.miss ? ' ' + pill('todo', L('Rate or trade missing', 'Taux ou métier manquant')) : ''}</span><span class="r">${x.amt != null ? money(x.amt) : '—'}</span><span class="bmb"><button type="button" class="df" data-bact="prep" data-k="${esc(x.sn + '|' + s)}">${L('Prepare', 'Préparer')}</button><button type="button" class="dk" data-bact="fact" data-k="${esc(x.sn + '|' + s)}" data-min="${x.min}">${L('Billed', 'Facturé')}</button></span></div>`).join('')}</div>`).join('') || `<p class="hint">${L('No hourly week waiting to be billed.', 'Aucune semaine à l’heure en attente de facturation.')}</p>`;
    if (uk.length) h += `<div class="blsec">${L('To check: hourly weeks from the old sheet', 'À vérifier : semaines à l’heure de l’ancienne feuille')}</div><div class="bnote"><span>${L('Everything before', 'Tout ce qui est avant le')}</span><input type="date" id="blBefore" value="${esc(TS.addDays(lastSun(), -56))}"><button type="button" class="hact" data-bact="ubefore">${L('Already billed', 'Déjà facturé')}</button></div>`
      + Object.entries(ub).map(([s, L0]) => `<div class="bgrp"><header><b>${esc(s)}</b><span class="hint">${L0.length} ${L('weeks', 'semaines')} · ${hDec(sum0(L0, x => x.min))} · ${money(sum0(L0, x => x.amt))} ${L('estimated', 'estimé')}</span><span class="sp"></span><button type="button" class="df" data-bact="uall" data-s="${esc(s)}" data-v="deja">${L('All already billed', 'Tout déjà facturé')}</button><button type="button" class="dk" data-bact="uall" data-s="${esc(s)}" data-v="afact">${L('All to bill', 'Tout à facturer')}</button></header>${L0.map(x => `<div class="bln2"><span>${L('Week', 'Semaine')} ${esc(wkShortT(x.sn))} ${x.sn.slice(0, 4)} · ${hDec(x.min)}</span><span class="r">${x.miss ? '—' : money(x.amt)}</span><span class="bmb"><button type="button" class="df" data-bact="u1" data-k="${esc(x.sn + '|' + s)}" data-v="deja">${L('Already billed', 'Déjà facturé')}</button><button type="button" class="dk" data-bact="u1" data-k="${esc(x.sn + '|' + s)}" data-v="afact">${L('To bill', 'À facturer')}</button></span></div>`).join('')}</div>`).join('');
    const tkb = typeof TK !== 'undefined' ? TK.toBill() : [];
    if (tkb.length) h += `<div class="blsec">${L('Confirmed tasks to bill', 'Tâches confirmées à facturer')}</div><div class="bgrp">${tkb.map(b => `<div class="bln2"><span><b>${esc(b.client)}</b> · ${esc([...b.sites].join(', '))}</span><span class="r">${money(b.amt)}</span><span class="bmb"><button type="button" class="df" data-tkled="1">${L('Work by client', 'Travaux par client')}</button></span></div>`).join('')}</div>`;
    const fx = allSites().filter(s => ['forfait', 'interne'].includes(jobType(s)));
    if (fx.length) h += `<div class="blsec">${L('Never billed by the hour', 'Jamais facturé à l’heure')}</div><div class="bgrp">${fx.map(s => `<div class="bln2"><span><b>${esc(s)}</b> · ${esc(METHS()[jobType(s)])}</span><span class="hint">${jobType(s) === 'forfait' ? L('Only approved extras and the subcontractor invoice, received or not.', 'Seulement les extras approuvés et la facture du sous-traitant, reçue ou non.') : L('Costs only.', 'Coûts seulement.')}</span></div>`).join('')}</div>`;
    return h;
  }
  function scChantiers() {
    const h = siteMin(), tb = toBillWeeks(), uk = unkWeeks();
    return `<div class="htab bjt"><div class="hrow hhead"><span>${L('Jobsite', 'Chantier')}</span><span>${L('Method', 'Méthode')}</span><span class="r">${L('Hours', 'Heures')}</span><span class="r">${L('To bill', 'À facturer')}</span><span class="r">${L('To check', 'À vérifier')}</span><span class="r">${L('Billed', 'Facturé')}</span><span class="r">${L('Costs', 'Coûts')}</span></div>${allSites().map(s => { const M = siteMoney(s); return `<div class="hrow" data-bgo="chantier:${esc(s)}"><span><b>${esc(s)}</b></span><span>${pill(jobType(s) === 'definir' ? 'todo' : 'wait', METHS()[jobType(s)])}</span><span class="r">${hDec(h[s] || 0)}</span><span class="r">${money(sum0(tb.filter(x => x.s === s), x => x.amt || 0))}</span><span class="r">${money(sum0(uk.filter(x => x.s === s), x => x.amt))}</span><span class="r">${money(M.billed)}</span><span class="r">${money(M.cost)}</span></div>`; }).join('')}</div><p class="hint">${L('Amounts before taxes.', 'Montants avant taxes.')}</p>`;
  }
  const preT = a => Math.round((+a || 0) / 1.14975 * 100) / 100;
  function siteMoney(s) {
    const iv = X.sheets.filter(x => x.site === s && live(x) && x.iv), sent = iv.filter(x => x.iv.st === 'sent'), drafts = iv.filter(x => x.iv.st === 'draft');
    const buys = crewExpenses().filter(e => e.d.status !== 'refused' && e.d.alloc !== 'perso' && canon(e.d.billSite || e.x.site || '') === s).map(e => ({ t: `${e.x.desc || L('Purchase', 'Achat')} · ${e.d.byBoss ? '' : e.p.name + ' · '}${dShortT(e.x.date)}`, amt: preOf(e) }));
    const subs = [];
    for (const [k, x] of Object.entries(X.bill.inv || {})) { if (!x || x.of || x.amt == null || x.amt === '') continue; const co = k.slice(11), ws = [k.slice(0, 10), ...Object.entries(X.bill.inv).filter(([, v]) => v && v.of === k).map(([kk]) => kk.slice(0, 10))];
      let tot = 0, here = 0; for (const w of ws) { const v = wj(w).cos[co]; if (!v) continue; tot += v.min || 0; here += (v.bySite || {})[s] || 0; }
      if (!here) continue; const share = tot ? here / tot : 1; subs.push({ t: `${co} · ${ws.map(w => wkShortT(w)).join(', ')}${x.no ? ' · ' + x.no : ''}${share < 1 ? ` (${Math.round(share * 100)} %)` : ''}`, amt: Math.round(preT(x.amt) * share * 100) / 100 }); }
    return { iv, sent, drafts, billed: sum0(sent, x => totals(x).base), paid: sum0(sent, x => paidOf(x)), bal: sum0(sent, x => totals(x).total - paidOf(x)), draftAmt: sum0(drafts, x => totals(x).base), buys, subs, cost: sum0(buys, b => b.amt) + sum0(subs, b => b.amt) };
  }
  function costPanel(s) {
    const M = siteMoney(s), row = b => `<tr><td>${esc(b.t)}</td><td class="r">${money(b.amt)}</td></tr>`;
    UI.panel(`${L('Costs', 'Coûts')} · ${esc(s)}`, `<div class="bexp"><table><thead><tr><th>${L('Purchases and expenses (before taxes)', 'Achats et dépenses (avant taxes)')}</th><th class="r">${money(sum0(M.buys, b => b.amt))}</th></tr></thead><tbody>${M.buys.map(row).join('') || `<tr><td class="hint" colspan="2">${L('None.', 'Aucun.')}</td></tr>`}</tbody></table></div>
      <div class="bexp"><table><thead><tr><th>${L('Subcontractor invoices received (before taxes)', 'Factures de sous-traitants reçues (avant taxes)')}</th><th class="r">${money(sum0(M.subs, b => b.amt))}</th></tr></thead><tbody>${M.subs.map(row).join('') || `<tr><td class="hint" colspan="2">${L('None with an amount.', 'Aucune avec un montant.')}</td></tr>`}</tbody></table></div>
      <p class="bfoot"><b>${L('Total costs', 'Total des coûts')}</b><b>${money(M.cost)}</b></p><p class="hint">${L('A subcontractor invoice for several jobsites is split by their hours on each one.', 'Une facture de sous-traitant pour plusieurs chantiers est partagée selon ses heures sur chacun.')}</p>`);
  }
  function scChantier(s) {
    const j = jobOf(s), h = siteMin()[s] || 0, tb = toBillWeeks().filter(x => x.s === s), uk = unkWeeks().filter(x => x.s === s), sg = suggOf(s), D = allDocs().filter(d => String(d.site).split(', ').includes(s) && d.grp !== 'note');
    const M = siteMoney(s), weeks = allSuns().filter(sn => wj(sn).jobs[s]).reverse(), st = { ok: ['ok', L('Billed', 'Facturé')], todo: ['todo', L('To bill', 'À facturer')], unk: ['unk', L('Not confirmed', 'Non confirmé')], na: ['wait', L('Not applicable', 'Non applicable')], def: ['todo', L('Method not set', 'Méthode à définir')] };
    return `<button type="button" class="linkbtn" data-bgo="chantiers">‹ ${L('Jobsites', 'Chantiers')}</button><h2 class="bh2">${esc(s)}</h2>
      <div class="bgrp" style="padding:10px 14px"><label>${L('Billing method', 'Méthode de facturation')}<select data-bmeth="${esc(s)}">${Object.entries(METHS()).map(([k, n]) => `<option value="${k}" ${jobType(s) === k ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>${sg && jobType(s) === 'definir' ? `<p class="hint">${L('Suggested', 'Suggéré')} : ${esc(METHS()[sg.m])} · ${esc(sg.why)}</p>` : ''}
      <p class="hint">${L('Clients, project number and dated rates are in Billing settings › Jobsite list.', 'Clients, n° de projet et taux datés : Réglages de facturation › Liste des chantiers.')}</p></div>
      <div class="bcards">${[[L('To bill', 'À facturer'), money(sum0(tb, x => x.amt || 0)), `${tb.length} ${L('week(s)', 'semaine(s)')} · ${L('before taxes', 'avant taxes')}`, 'data-bgo="clients"'], [L('On drafts', 'Sur des brouillons'), money(M.draftAmt), `${M.drafts.length} ${L('draft(s)', 'brouillon(s)')}`, 'data-bgo="factures:draft"'], [L('Billed', 'Facturé'), money(M.billed), `${M.sent.length} ${L('invoice(s) sent', 'facture(s) envoyée(s)')} · ${L('before taxes', 'avant taxes')}`, 'data-bgo="factures:sent"'], [L('Collected', 'Encaissé'), money(M.paid), L('taxes included', 'taxes incluses'), 'data-bgo="factures:paid"'], [L('Balance to collect', 'Solde à encaisser'), money(M.bal), L('taxes included', 'taxes incluses'), 'data-bgo="factures:sent"'], [L('Costs', 'Coûts'), money(M.cost), `${L('purchases', 'achats')} ${money(sum0(M.buys, b => b.amt))} · ${L('subcontractors', 'sous-traitants')} ${money(sum0(M.subs, b => b.amt))}`, `data-bact="cost" data-s="${esc(s)}"`], [L('To check', 'À vérifier'), money(sum0(uk, x => x.amt)), `${uk.length} ${L('old week(s)', 'ancienne(s) semaine(s)')}`, 'data-bgo="clients"'], [L('Hours', 'Heures'), hDec(h), `${weeks.length} ${L('weeks', 'semaines')}`, 'data-bgo="hebdo"']].map(([l, v, sm, g]) => `<button type="button" class="bkpi" ${g}><span class="l">${esc(l)}</span><b>${esc(v)}</b><small>${esc(sm)}</small></button>`).join('')}</div>
      ${M.iv.length ? `<div class="blsec">${L('Invoices', 'Factures')}</div><div class="bgrp">${M.iv.map(x => { const k = IVS()[ivSt(x)]; return `<div class="bln2" data-ivo="${esc(x.id)}" style="cursor:pointer"><span><b>${esc(noTxt(x))}</b> · ${esc(dShortT(x.date))}</span><span class="r">${money(totals(x).total)}</span><span>${pill(k[1], k[0])}</span></div>`; }).join('')}</div>` : ''}
      <div class="blsec">${L('Weeks', 'Semaines')}</div><div class="bgrp">${weeks.map(sn => { const k = statusOf(sn, s), p = st[k] || st.na; return `<div class="bln2"><span>${esc(wkShortT(sn))} ${sn.slice(0, 4)} · ${hDec(wj(sn).jobs[s])}</span><span>${pill(p[0], p[1])}</span><span></span></div>`; }).join('')}</div>
      <div class="blsec">${L('Documents', 'Documents')}</div>${tabH(D)}`;
  }
  function scExtras() {
    const A0 = archItems().ext, wt = waiting(), f = X.bxf || '';
    const sts = [...new Set(A0.map(a => a.st[1]))];
    return `<div class="hchips" style="margin-bottom:10px"><button type="button" class="hchip ${!f ? 'on' : ''}" data-bxf="">${L('All', 'Tous')}</button>${sts.map(s => `<button type="button" class="hchip ${f === s ? 'on' : ''}" data-bxf="${esc(s)}">${esc(s)} ${A0.filter(a => a.st[1] === s).length}</button>`).join('')}</div>`
      + (wt.length && !f ? `<div class="blsec">${L('From the app: to put on a sheet', 'De l’app : à mettre sur une feuille')}</div>${tabH(wt.map(e => ({ ho: 'wx:' + e.ref, grp: 'extra', date: e.x.date, icon: '＋', who: `${e.p.name} · ${e.x.desc || ''}`, what: hDec(TS.extraTotal(e.x)), site: e.site, amt: null, st: ['todo', L('To put on a sheet', 'À mettre sur une feuille')] })))}` : '')
      + `<div class="blsec">${L('Old sheet', 'Ancienne feuille')}</div>${tabH(A0.filter(a => !f || a.st[1] === f).map(a => ({ ho: 'ae:' + a.k, grp: 'extra', date: a.sn, icon: '＋', who: `${a.x.emp || ''} · ${a.x.desc || ''}`, what: `${String(a.x.h || '').replace('.', ',')} h`, site: canon(a.x.job || '—'), amt: null, st: a.st })).reverse())}`;
  }
  function scHist() {
    return `<div class="htab">${X.hist.slice(0, 200).map(h => `<div class="hrow bhr"><span class="hd">${esc(new Date(h.at).toLocaleString(LANG === 'fr' ? 'fr-CA' : 'en-CA', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}</span><span class="hint">${esc(h.by || '')}</span><span>${esc(h.what || '')}</span><span>${h.undone ? pill('wait', L('Undone', 'Annulé')) : h.undo ? `<button type="button" class="hact" data-bundo="${esc(h.id)}">${L('Undo', 'Annuler')}</button>` : ''}</span></div>`).join('') || `<p class="hint" style="padding:12px">${L('No change yet.', 'Aucun changement.')}</p>`}</div><p class="hint">${L('Changes made from this version on can be undone here.', 'Les changements faits à partir de cette version peuvent être annulés ici.')}</p>`;
  }
  function scExports() {
    return `<div class="bcards">${TOOLS().map(([k, n, i]) => `<button type="button" class="bkpi" data-ovt="${k}"><span class="l">${i}</span><b style="font-size:16px">${esc(n)}</b></button>`).join('')}</div><div class="blsec">${L('“Chantiers” Excel file', 'Fichier Excel « Chantiers »')}</div>${sectionsHtml()}`;
  }
  function scReglages() { return `<div class="bgrp" style="padding:10px 14px">${jobsSettingsHtml()}</div>`; }
  function goSec(k) { X.tool = null; if (k.startsWith('chantier:')) { X.bs = 'chantier'; X.bsite = k.slice(9); } else if (k.startsWith('docs:')) { X.bs = 'docs'; X.bfl = { g: k.slice(5) }; } else if (k.startsWith('factures:')) { X.bs = 'factures'; X.ivf = k.slice(9); } else X.bs = k; drawTab(); window.scrollTo(0, 0); }
  function blBody() {
    const s = X.bs;
    if (s === 'classer') return scClasser(); if (s === 'docs') return scDocs(); if (s === 'achats') return scGrp('buy', `<div class="bbar"><button type="button" class="abig vestb" data-photoadd>＋ ${L('Add a purchase', 'Ajouter un achat')}</button></div>`);
    if (s === 'depenses') return expHtml() + `<div class="blsec">${L('Register', 'Registre')}</div>` + scGrp('emp'); if (s === 'remb') return scRemb(); if (s === 'sous') return scSous();
    if (s === 'clients') return scClients(); if (s === 'factures') return scFactures(); if (s === 'chantiers') return scChantiers(); if (s === 'chantier') return scChantier(X.bsite || '');
    if (s === 'extras') return scExtras(); if (s === 'hebdo') return (typeof TK !== 'undefined' ? TK.card() : '') + todoChips() + (X.view === 'job' || X.view === 'emp' ? `<button type="button" class="linkbtn ovback" data-ovv="wk">‹ ${L('Back to the week', 'Retour à la semaine')}</button>` + (X.view === 'job' ? jobView() : empView()) : weekView());
    if (s === 'historique') return scHist(); if (s === 'exports') return scExports(); if (s === 'reglages') return scReglages();
    return scApercu();
  }
  function blShell(bar) {
    bjc = null;
    const cur = X.bs === 'chantier' ? 'chantiers' : X.bs, c = { classer: expPending().length, sous: subRows().filter(r => r.st[0] === 'todo').length, factures: X.sheets.filter(s => s.status === 'pending').length + waiting().length };
    const nav = BSEC().map(([g, it]) => `<div class="bgp">${esc(g)}</div>${it.map(([k, n]) => `<button type="button" class="bnv ${cur === k ? 'on' : ''}" data-bgo="${k}"><span>${esc(n)}</span>${c[k] ? `<span class="bdg">${c[k]}</span>` : ''}</button>`).join('')}`).join('');
    const quick = [['apercu', L('Overview', 'Aperçu')], ['classer', L('To sort', 'À classer')], ['docs', L('Documents', 'Documents')], ['clients', L('Clients', 'Clients')], ['factures', L('Invoices', 'Factures')]];
    return `<div class="bl"><nav class="bside">${nav}</nav><div class="bmain"><div class="bquick">${quick.map(([k, n]) => `<button type="button" class="${cur === k ? 'on' : ''}" data-bgo="${k}">${esc(n)}${c[k] ? ` <span class="bdg">${c[k]}</span>` : ''}</button>`).join('')}<button type="button" class="${quick.some(q => q[0] === cur) ? '' : 'on'}" data-bact="more">${quick.some(q => q[0] === cur) ? L('More', 'Plus') : esc(bTitle(cur))} ▾</button></div>
      ${X.more ? `<div class="bmore">${nav}</div>` : ''}${bar}<h2 class="bh1">${esc(X.bs === 'chantier' ? L('Jobsite', 'Chantier') : bTitle(cur))}</h2><div class="ovbody">${X.tool ? toolHtml(X.tool) : blBody()}</div></div></div>`;
  }
  /* clicks and changes inside the Billing area; returns true when handled */
  async function blClick(ev) {
    const g = ev.target.closest('[data-bgo]'); if (g) { ev.preventDefault(); X.more = false; goSec(g.dataset.bgo); return true; }
    const u = ev.target.closest('[data-bundo]'); if (u) { const h = X.hist.find(x => x.id === u.dataset.bundo); if (h && confirm(L('Undo this change?', 'Annuler ce changement?') + '\n\n' + h.what)) undoHist(h); return true; }
    const io = ev.target.closest('[data-ivo]'); if (io) { const s0 = X.sheets.find(x => x.id === io.dataset.ivo); if (s0) edit(s0); return true; }
    const ivf = ev.target.closest('[data-ivf]'); if (ivf) { X.ivf = ivf.dataset.ivf; drawTab(); return true; }
    const xf = ev.target.closest('[data-bxf]'); if (xf) { X.bxf = xf.dataset.bxf; drawTab(); return true; }
    const ho = ev.target.closest('[data-ho]'); if (ho && !ev.target.closest('button,a,input,select,img')) { const v = ho.dataset.ho; if (/^(ax|ae|nt|wx):/.test(v)) openOld(v); else openDoc(v); return true; }
    const b = ev.target.closest('[data-bact]'); if (!b) return false; const d = b.dataset;
    if (d.bact === 'more') { X.more = !X.more; drawTab(); }
    else if (d.bact === 'expl') explain(d.k);
    else if (d.bact === 'methlist') methList();
    else if (d.bact === 'newinv') newInvPick();
    else if (d.bact === 'cost') costPanel(d.s);
    else if (d.bact === 'mkinv') { const refs = toBillWeeks().filter(x => x.s === d.s).map(x => `h:${x.sn}|${x.s}`), s0 = newInvoice(d.s, refs); openInv(s0); await saveInv(X.ed, L('created', 'créée')); draw(); }
    else if (d.bact === 'clrf') { X.bfl = {}; drawTab(); }
    else if (d.bact === 'so') { const R = [...new Set(subRows().map(r => r.sn))]; X.so = Math.max(0, (X.so == null ? Math.max(0, R.length - 8) : X.so) + +d.d); drawTab(); }
    else if (d.bact === 'stall') { const L0 = subRows().filter(r => r.co === d.co && r.st[0] === 'unk'); if (!L0.length || !confirm(L(`Mark ${L0.length} old-sheet weeks of ${d.co} as received?`, `Marquer ${L0.length} semaines de l’ancienne feuille de ${d.co} comme reçues?`))) return true; const u0 = me(); await bMany('inv', L0.map(r => [r.k, { by: u0.name, at: Date.now(), old: true }]), `${d.co} : ${L0.length} ${L('old-sheet weeks marked received', 'semaines de l’ancienne feuille marquées reçues')}`); drawTab(); }
    else if (d.bact === 'fact') { const [sn, s] = [d.k.slice(0, 10), d.k.slice(11)], u0 = me(); await bSet('fact', d.k, { by: u0.name, at: Date.now(), h: Math.round(+d.min / 60 * 100) / 100 }, `${L('Billed', 'Facturé')} ${s}, ${L('week of', 'semaine du')} ${dTxt(sn)} : ✓`); drawTab(); }
    else if (d.bact === 'prep') { const [sn, s] = [d.k.slice(0, 10), d.k.slice(11)]; X.bs = 'hebdo'; X.view = 'wk'; X.wk = sn; X.tool = null; drawTab(); flash(`[data-ps="${CSS.escape(s)}"],[data-pk="${CSS.escape(d.k)}"]`); }
    else if (d.bact === 'u1') { const u0 = me(), [sn, s] = [d.k.slice(0, 10), d.k.slice(11)]; if (d.v === 'deja') await bSet('fact', d.k, { by: u0.name, at: Date.now(), old: true }, `${s}, ${L('week of', 'semaine du')} ${dTxt(sn)} : ${L('already billed (old sheet)', 'déjà facturée (ancienne feuille)')}`); else await bSet('afact', d.k, { by: u0.name, at: Date.now() }, `${s}, ${L('week of', 'semaine du')} ${dTxt(sn)} : ${L('to bill', 'à facturer')}`); bjc = null; drawTab(); }
    else if (d.bact === 'uall') { const L0 = unkWeeks().filter(x => x.s === d.s), u0 = me(); if (!L0.length) return true; await bMany(d.v === 'deja' ? 'fact' : 'afact', L0.map(x => [`${x.sn}|${x.s}`, { by: u0.name, at: Date.now(), ...(d.v === 'deja' ? { old: true } : {}) }]), `${d.s} : ${L0.length} ${d.v === 'deja' ? L('old weeks already billed', 'anciennes semaines déjà facturées') : L('old weeks to bill', 'anciennes semaines à facturer')}`); bjc = null; drawTab(); }
    else if (d.bact === 'ubefore') { const dt = (document.getElementById('blBefore') || {}).value; if (!dt) return true; const L0 = unkWeeks().filter(x => TS.addDays(x.sn, 6) < dt), u0 = me(); if (!L0.length || !confirm(L(`${L0.length} weeks before ${dt}: already billed?`, `${L0.length} semaines avant le ${dt} : déjà facturées?`))) return true; await bMany('fact', L0.map(x => [`${x.sn}|${x.s}`, { by: u0.name, at: Date.now(), old: true }]), `${L0.length} ${L('old weeks before', 'anciennes semaines avant le')} ${dt} : ${L('already billed', 'déjà facturées')}`); bjc = null; drawTab(); }
    return true;
  }
  function openOld(v) {
    const i = v.indexOf(':'), kind = v.slice(0, i), key = v.slice(i + 1), A0 = archItems();
    if (kind === 'wx') { const e = waiting().find(x => x.ref === key); if (e) { X.bs = 'factures'; drawTab(); } return; }
    if (kind === 'ax') { const a = A0.exp.find(x => x.k === key); if (!a) return; const u0 = me();
      UI.panel(L('Expense (old sheet)', 'Dépense (ancienne feuille)'), `<p class="dd">${esc(TS.frWeekTitle(a.sn))} · ${esc(a.x.emp || '')} · ${esc(canon(a.x.job || '—'))}</p><p><b>${esc(a.x.desc || '')}</b></p><p class="dd">${a.amt != null ? money(a.amt) : L('No amount in the old sheet', 'Pas de montant dans l’ancienne feuille')} · ${pill(a.st[0], a.st[1])}</p>
        <div class="dx"><button type="button" class="df" id="axDeja">${a.x.kind === 'me' ? L('Already paid back', 'Déjà remboursée') : L('Already billed', 'Déjà refacturée')}</button><button type="button" class="dk" id="axFaire">${a.x.kind === 'me' ? L('To pay back', 'À rembourser') : L('To bill', 'À refacturer')}</button></div>${(X.bill.dconf || {})[key] ? `<button type="button" class="dlink" id="axClr">${L('Back to “not confirmed”', 'Revenir à « non confirmé »')}</button>` : ''}`);
      const w = async v0 => { await bSet('dconf', key, v0, `${L('Old expense', 'Ancienne dépense')} « ${(a.x.desc || '').slice(0, 50)} » : ${v0 === 'deja' ? L('already settled', 'déjà réglée') : v0 === 'afaire' ? L('to do', 'à faire') : L('not confirmed', 'non confirmée')}`); UI.close(); drawTab(); };
      UI.dm.querySelector('#axDeja').onclick = () => w('deja'); UI.dm.querySelector('#axFaire').onclick = () => w('afaire'); const c = UI.dm.querySelector('#axClr'); if (c) c.onclick = () => w(null); return; }
    if (kind === 'ae') { const a = A0.ext.find(x => x.k === key); if (!a) return; UI.panel('Extra', `<p class="dd">${esc(TS.frWeekTitle(a.sn))} · ${esc(a.x.emp || '')} · ${esc(canon(a.x.job || '—'))}</p><p><b>${esc(a.x.desc || '')}</b></p><p class="dd">${String(a.x.h || '').replace('.', ',')} h · ${pill(a.st[0], a.st[1])}</p><p class="hint">${L('From the old sheet. To bill it, put it on an extra sheet (Invoices).', 'Venu de l’ancienne feuille. Pour le facturer, mettez-le sur une feuille d’extra (Factures).')}</p>`); return; }
    if (kind === 'nt') { const a = A0.nts.find(x => x.k === key); if (!a) return; const r = (X.bill.nread || {})[key];
      UI.panel(L('Boss note', 'Note du boss'), `<p class="dd">${esc(TS.frWeekTitle(a.sn))} · ${esc(a.n.name || '')} · ${esc(NKIND()[a.kind])}</p><p style="font-size:17px"><b>« ${esc(a.n.t)} »</b></p><p class="dd">${pill(a.st[0], a.st[1])}</p>${noteOpen(a) ? `<div class="dx">${a.kind === 'desc' ? `<button type="button" class="dk" id="ntUse">${L('Put on an invoice: done', 'Mise sur une facture : fait')}</button>` : ''}<button type="button" class="df" id="ntRead">${L('Mark as read', 'Marquer lue')}</button></div>` : r ? `<button type="button" class="dlink" id="ntClr">${L('Mark as not dealt with', 'Marquer non traitée')}</button>` : ''}`);
      const w = async v0 => { await bSet('nread', key, v0, `${L('Boss note', 'Note du boss')} « ${a.n.t.slice(0, 40)} » : ${v0 === 'used' ? L('put on an invoice', 'mise sur une facture') : v0 ? L('read', 'lue') : L('not dealt with', 'non traitée')}`); UI.close(); drawTab(); };
      const q = id => UI.dm.querySelector('#' + id); if (q('ntUse')) q('ntUse').onclick = () => w('used'); if (q('ntRead')) q('ntRead').onclick = () => w('read'); if (q('ntClr')) q('ntClr').onclick = () => w(null); }
  }
  function blChange(ev) {
    const t = ev.target, d = t.dataset;
    if (d.blf) { X.bfl = { ...X.bfl, [d.blf]: t.value }; const el = document.getElementById('blList'); if (el) el.innerHTML = docList(); return true; }
    if (d.bmeth) { setMethod(d.bmeth, t.value); return true; }
    return false;
  }
  /* boss search (🔍): Billing results next to the crew and hours */
  function bossSearch(q) {
    const t = strip(q || '').trim(); if (!t || !X.on) return '';
    const ws = t.split(/\s+/), hit = s => ws.every(w => s.includes(w)), out = [];
    for (const s of allSites()) if (hit(strip(s + ' ' + aliasesOf(s) + ' ' + ((jobOf(s).clients || []).map(c => c.name).join(' '))))) out.push(`<button class="sr" data-bsr="chantier:${esc(s)}"><span class="tag">${L('Jobsite', 'Chantier')}</span><b>${esc(s)}</b><span class="t">${esc(METHS()[jobType(s)])}</span><span class="s">${hDec(siteMin()[s] || 0)} · ${L('open the jobsite', 'ouvrir le chantier')}</span></button>`);
    for (const x of X.sheets) { const s0 = strip([noTxt(x), x.no, x.site, clientName(x), (x.fo || {}).client, x.desc, money(totals(x).total)].join(' ')); if (hit(s0)) { const k = IVS()[ivSt(x)]; out.push(`<button class="sr" data-bsr="sh:${esc(x.id)}"><span class="tag">${x.iv ? L('Invoice', 'Facture') : L('Extra sheet', 'Feuille d’extra')}</span><b>${esc(noTxt(x))} · ${esc(x.site || '')}</b><span class="t">${money(totals(x).total)}</span><span class="s">${esc(k[0])}${clientName(x) ? ' · ' + esc(clientName(x)) : ''}</span></button>`); } }
    for (const d of allDocs()) if (d.grp !== 'sheet' && hit(d.txt)) out.push(`<button class="sr" data-bsr="${esc(d.ho || '')}"><span class="tag">${esc(GRP()[d.grp] || '')}</span><b>${esc(d.who)}</b><span class="t">${d.amt != null && d.amt !== '' ? money(d.amt) : ''}</span><span class="s">${esc(dShortT(d.date))}${d.site && d.site !== '—' ? ' · ' + esc(d.site) : ''} · ${esc(d.st[1])}</span></button>`);
    if (!out.length) return '';
    return `<div class="grp" style="margin:6px 4px">${L('Billing', 'Facturation')} · ${out.length}</div><div data-noi18n>${out.slice(0, 60).join('')}</div>`;
  }
  function openSearch(v) {
    showTab('fact', true); X.tool = null;
    if (v.startsWith('chantier:')) return goSec(v);
    if (v.startsWith('sh:')) { const s0 = X.sheets.find(x => x.id === v.slice(3)); X.bs = 'factures'; drawTab(); if (s0) edit(s0); return; }
    X.bs = 'docs'; drawTab();
    if (/^(ax|ae|nt|wx):/.test(v)) openOld(v); else if (v) openDoc(v);
  }
