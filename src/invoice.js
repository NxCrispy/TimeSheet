  /* ===================== v69 · Invoices: the Feuille d'extra, edited on the sheet itself =====================
     A sheet becomes an invoice when it has `iv` { st: draft|sent|cancelled, rev, revs[], pays[], sentAt, to }.
     Sheets made before (no `iv`) keep their old status and can be turned into an invoice.
     Sending locks the invoice; a change after that makes revision R1, R2… and keeps the old version.
     Hours billed on an invoice are marked « Facturé » when it is sent, and freed when it is cancelled. */
  const IVS = () => ({ draft: [L('Draft', 'Brouillon'), 'todo'], sent: ['↑ ' + L('Sent', 'Envoyée'), 'bill'], part: ['↑ ' + L('Partly paid', 'Payée en partie'), 'pay'], paid: [L('Paid', 'Payée'), 'ok'], cancelled: [L('Cancelled', 'Annulée'), 'no'],
    old_ok: [L('Approved · not sent', 'Approuvée · pas envoyée'), 'wait'], old_wait: [L('Waiting', 'En attente'), 'wait'], old_no: [L('Refused', 'Refusée'), 'no'] });
  const paidOf = s => sum0(((s.iv || {}).pays || []), p => num(p.amt));
  function ivSt(s) { const v = s.iv; if (!v) return s.status === 'approved' ? 'old_ok' : s.status === 'refused' ? 'old_no' : 'old_wait'; if (v.st === 'cancelled') return 'cancelled'; if (v.st !== 'sent') return 'draft'; const p = paidOf(s), t = totals(s).total; return p >= t - 0.005 ? 'paid' : p > 0 ? 'part' : 'sent'; }
  const ivLocked = s => !!(s.iv && (s.iv.st === 'sent' || s.iv.st === 'cancelled'));
  const noTxt = s => pad(s.no) + (s.iv && s.iv.rev ? '-R' + s.iv.rev : '');
  const live = s => !(s.iv && s.iv.st === 'cancelled');
  const activeRefs = except => { const m = {}; for (const x of X.sheets) if (x.id !== except && live(x)) for (const r of x.refs || []) m[r] = x; return m; };
  const SNAPK = ['iv', 'lines', 'fo', 'desc', 'date', 'no', 'status', 'profitPct', 'adminPct', 'total', 'refs', 'autorise', 'autorise2', 'commande', 'commande2', 'metier', 'clientId', 'site'];
  const snapOf = s => JSON.parse(JSON.stringify(Object.fromEntries(SNAPK.map(k => [k, s[k] === undefined ? null : s[k]]))));

  /* every box of the paper sheet, in the drawing's units (viewBox 8 440 1163 1505) */
  const ZONES = () => [['date', 934, 558, 198, 32, L('Date', 'Date'), 'date'], ['autorise', 632, 616, 292, 34, L('Authorized by', 'Autorisé par')], ['autorise2', 934, 616, 198, 34, L('Authorized by (client)', 'Autorisé par (client)')],
    ['commande', 632, 680, 292, 34, L('Order no.', 'N° de commande')], ['commande2', 934, 680, 198, 34, L('Order no. (client)', 'N° de commande (client)')],
    ['fo.client', 205, 722, 357, 28, L('Bill to', 'Facturer à')], ['fo.adresse', 190, 752, 372, 28, L('Address', 'Adresse')], ['fo.ville', 150, 782, 412, 28, L('City', 'Ville')], ['fo.attention', 275, 812, 312, 28, L('Attention', 'À l’attention de')], ['fo.tel', 140, 842, 205, 28, L('Phone', 'Téléphone')], ['fo.fax', 413, 842, 149, 28, 'Fax'],
    ['fo.projetNo', 886, 754, 246, 28, L('Our project number', 'Notre numéro de projet')], ['fo.projet', 772, 784, 360, 28, L('Project name', 'Nom du projet')], ['fo.projetAdr', 702, 814, 430, 28, L('Project address', 'Adresse du projet')], ['fo.projetAdr2', 609, 844, 523, 28, L('Address (2nd line)', 'Adresse (2e ligne)')],
    ['desc', 92, 926, 1040, 68, L('Description of the work', 'Description des travaux'), 'area'], ['metier', 92, 1600, 807, 135, L('Trade', 'Métier')],
    ['profitPct', 899, 1735, 233, 34, L('Profit (%)', 'Profit (%)'), 'pct'], ['adminPct', 899, 1769, 233, 34, L('Administration (%)', 'Administration (%)'), 'pct'], ['total', 899, 1869, 233, 34, 'Total', 'total'], ['no', 86, 1878, 240, 34, L('Number', 'Numéro'), 'no']];
  const zH = (k, x, y, w, h, lab) => `<button type="button" class="ivz" data-ivz="${esc(k)}" title="${esc(lab)}" style="left:${((x - 8) / 11.63).toFixed(3)}%;top:${((y - 440) / 15.05).toFixed(3)}%;width:${(w / 11.63).toFixed(3)}%;height:${(h / 15.05).toFixed(3)}%"></button>`;
  function invHtml() {
    const s = X.ed, k = ivSt(s), lock = ivLocked(s), t = totals(s), st = IVS()[k], R = activeRefs(s.id), dup = (s.refs || []).filter(r => R[r]), chg = changedAfter(s);
    const rows = Array.from({ length: 16 }, (_, i) => zH('line:' + i, 92, 1028 + i * 33.69, 1040, 33.69, L('Line', 'Ligne') + ' ' + (i + 1))).join('');
    const acts = !s.iv ? `<button type="button" class="dk" data-iva="mkinv">${L('Make an invoice of this sheet', 'Faire une facture de cette feuille')}</button>`
      : s.iv.st === 'draft' ? `<button type="button" class="dk" data-iva="send">${L('Send…', 'Envoyer…')}</button><button type="button" class="df" data-iva="add">＋ ${L('Add lines', 'Ajouter des lignes')}</button>`
      : s.iv.st === 'sent' ? `${k !== 'paid' ? `<button type="button" class="dk" data-iva="pay">${L('Record a payment', 'Enregistrer un paiement')}</button>` : ''}<button type="button" class="df" data-iva="rev">${L('Make a revision', 'Créer une révision')}</button>` : '';
    return head(`<span class="xsno">${esc(noTxt(s))}</span> ${s.iv ? L('Invoice', 'Facture') : L('Extra sheet', 'Feuille d’extra')}`, `${st[0]}${s.site ? ' · ' + s.site : ''}`, true) + `<div class="xsbody ivbody">
      ${lock && s.iv.st === 'sent' ? `<p class="bnote">${L('Sent: this invoice is locked. “Make a revision” keeps this version and opens an editable copy.', 'Envoyée : la facture est verrouillée. « Créer une révision » garde cette version et ouvre une copie modifiable.')}</p>` : ''}
      ${dup.length ? `<p class="bwarn2">${L('Already billed on another invoice:', 'Déjà facturé sur une autre facture :')} ${dup.map(r => `${esc(refLabel(r))} → ${esc(noTxt(R[r]))}`).join(' · ')}</p>` : ''}
      ${chg.map(c => `<p class="bwarn2">${L('Hours changed after this invoice was sent:', 'Heures modifiées après l’envoi :')} ${esc(c.s)}, ${L('week of', 'semaine du')} ${esc(wkShortT(c.sn))} (${c.d > 0 ? '+' : ''}${String(c.d).replace('.', ',')} h). ${L('The invoice is not changed; add an adjustment on the next one.', 'La facture n’est pas changée ; ajoutez un ajustement sur la prochaine.')}</p>`).join('')}
      <div class="ivw"><div class="ivs"><div class="ivpaper ${lock ? 'lock' : ''}">${extraSheetSVG(sheetData(s))}${lock ? '' : ZONES().map(z => zH(...z)).join('') + rows}</div>
        <p class="hint">${lock ? L('Locked.', 'Verrouillée.') : L('Tap any box of the sheet to change it. Totals and taxes update by themselves.', 'Touchez une case de la feuille pour la modifier. Les totaux et les taxes se recalculent seuls.')}</p></div>
      <aside class="iva"><div class="ivbtns">${acts}<button type="button" class="df" data-iva="pdf">${L('PDF / print', 'PDF / imprimer')}</button>${s.iv && s.iv.st !== 'cancelled' ? `<button type="button" class="dlink ivx" data-iva="cancel">${L('Cancel the invoice', 'Annuler la facture')}</button>` : ''}</div>
        <div class="ivtot"><div><span>${L('Subtotal', 'Sous-total')}</span><b>${money(t.sub)}</b></div>${t.pr ? `<div><span>Profit ${String(num(s.profitPct)).replace('.', ',')} %</span><b>${money(t.pr)}</b></div>` : ''}${t.ad ? `<div><span>Administration ${String(num(s.adminPct)).replace('.', ',')} %</span><b>${money(t.ad)}</b></div>` : ''}<div><span>TPS 5 %</span><b>${money(t.tps)}</b></div><div><span>TVQ 9,975 %</span><b>${money(t.tvq)}</b></div><div class="big"><span>Total</span><b>${money(t.total)}</b></div>${s.iv && s.iv.st === 'sent' ? `<div><span>${L('Paid', 'Payé')}</span><b>${money(paidOf(s))}</b></div><div class="big"><span>${L('Balance', 'Solde')}</span><b>${money(t.total - paidOf(s))}</b></div>` : ''}</div>
        <div class="blsec">${L('Sources', 'Sources')} <span class="hint">${(s.refs || []).length}</span></div><div class="ivlist">${(s.refs || []).map(r => `<div><span>${esc(refLabel(r))}</span>${lock ? '' : `<button type="button" class="xsx0" data-ivrm="${esc(r)}" aria-label="${L('Remove', 'Retirer')}">✕</button>`}</div>`).join('') || `<p class="hint">${L('Lines typed by hand only.', 'Lignes tapées à la main seulement.')}</p>`}</div>
        ${s.iv ? `<div class="blsec">${L('Payments', 'Paiements')}</div><div class="ivlist">${(s.iv.pays || []).map(p => `<div><span>${esc(dShortT(p.date))} · ${esc(p.mode || '')}</span><b>${money(p.amt)}</b></div>`).join('') || `<p class="hint">${L('None.', 'Aucun.')}</p>`}</div>
        <div class="blsec">${L('Versions', 'Versions')}</div><div class="ivlist">${(s.iv.revs || []).map((r, i) => `<div><span>${r.n ? pad(s.no) + '-R' + r.n : L('Original', 'Originale')} · ${esc(dShortT(r.at))}</span><b>${money(r.total)}</b><button type="button" class="linkbtn" data-ivrev="${i}">${L('View', 'Voir')}</button></div>`).join('') || `<p class="hint">${L('No revision.', 'Aucune révision.')}</p>`}</div>` : ''}
        <div class="blsec">${L('Notes', 'Notes')}</div>${(s.notes || []).map(n => `<div class="xsnote"><i>${esc(n.name)} · ${new Date(n.at).toLocaleString('fr-CA', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</i>${esc(n.t)}</div>`).join('')}
        <div class="xsnadd"><textarea id="xsNote" rows="2" placeholder="${L('Write a note for the other boss…', 'Écrire une note pour l’autre boss…')}"></textarea><button type="button" class="btn ghost" data-xsnote="1">${L('Add', 'Ajouter')}</button></div>
        ${lock ? '' : `<button type="button" class="linkbtn" data-iva="form">${L('Edit as a form instead', 'Modifier sous forme de formulaire')}</button>`}</aside></div></div>`;
  }
  function refLabel(r) {
    if (r.startsWith('h:')) { const sn = r.slice(2, 12), s = r.slice(13); return `${s} · ${L('hours, week of', 'heures, semaine du')} ${wkShortT(sn)}`; }
    if (r.startsWith('e:')) { const e = crewExpenses().find(x => x.key === r.slice(2)); return e ? `${L('Purchase', 'Achat')} · ${e.x.desc || ''} (${e.p.name})` : L('Purchase', 'Achat'); }
    const e = crewExtras().find(x => x.ref === r); return e ? `Extra · ${dShortT(e.x.date)} · ${e.p.name} · ${e.x.desc || ''}` : 'Extra';
  }
  function changedAfter(s) {   // hours billed on a sent invoice that changed since
    if (!s.iv || s.iv.st !== 'sent') return [];
    const out = []; for (const r of s.refs || []) if (r.startsWith('h:')) { const sn = r.slice(2, 12), site = r.slice(13), now = (wj(sn).jobs[site] || 0) / 60, was = sum0((s.lines || []).filter(l => l.ref === r), l => num(l.h)); const d = Math.round((now - was) * 100) / 100; if (Math.abs(d) > 0.01) out.push({ sn, s: site, d }); }
    return out;
  }
  /* lines that can go on an invoice for a jobsite */
  function sourcesFor(site, except) {
    const R = activeRefs(except), out = [];
    for (const sn of pastSuns()) { const m = wj(sn).jobs[site]; if (!m || !billable(site)) continue; const k = statusOf(sn, site), r = `h:${sn}|${site}`; if (k !== 'todo' && !R[r]) continue; const P = priced(sn, site, weekData(sn)); out.push({ r, t: `${L('Hours', 'Heures')} · ${L('week of', 'semaine du')} ${wkShortT(sn)} ${sn.slice(0, 4)} · ${hDec(m)}`, amt: P.amt, on: R[r] }); }
    for (const e of crewExpenses()) if (e.d.status === 'approved' && ['client', 'both'].includes(e.d.kind) && canon(e.d.billSite || e.x.site || '') === site) { const r = 'e:' + e.key, on = R[r] || X.sheets.find(x => x.id !== except && live(x) && (x.lines || []).some(l => l.exp === e.key)); out.push({ r, t: `${L('Purchase', 'Achat')} · ${e.x.desc || ''} (${e.p.name}, ${dShortT(e.x.date)})`, amt: preOf(e), on }); }
    for (const e of crewExtras()) if (e.site === site) { const on = R[e.ref]; if (!on && used().has(e.ref)) continue; out.push({ r: e.ref, t: `Extra · ${dShortT(e.x.date)} · ${e.p.name} · ${e.x.desc || ''}`, amt: null, on }); }
    return out;
  }
  function linesFor(r, site) {
    if (r.startsWith('h:')) { const sn = r.slice(2, 12), P = priced(sn, site, weekData(sn)); return P.lines.map(x => ({ k: 'time', ref: r, date: sn, t: `${x.trade || L('Labour', 'Main-d’œuvre')}${x.name ? ' · ' + x.name : ''} · ${L('week of', 'semaine du')} ${wkShortT(sn)}`, h: Math.round(x.min / 60 * 100) / 100, rate: x.r == null ? '' : x.r })); }
    if (r.startsWith('e:')) { const e = crewExpenses().find(x => x.key === r.slice(2)); return e ? [{ k: 'mat', ref: r, exp: e.key, t: e.x.desc || L('Purchase', 'Achat'), amt: preOf(e) }] : []; }
    const e = crewExtras().find(x => x.ref === r); return e ? [lineFromExtra(e, jobOf(site).rate || '')] : [];
  }
  function addRefs(s, refs) { for (const r of refs) { if ((s.refs || []).includes(r)) continue; s.refs = (s.refs || []).concat([r]); s.lines = (s.lines || []).concat(linesFor(r, s.site)); if (r.startsWith('h:') && !(s.desc || '').includes(wkShortT(r.slice(2, 12)))) s.desc = [s.desc, `${L('Work, week of', 'Travaux, semaine du')} ${wkShortT(r.slice(2, 12))}`].filter(Boolean).join(' · '); } }
  function newInvoice(site, refs) {
    const j = jobOf(site), s = { id: null, no: nextNo(), status: 'pending', src: 'app', site, clientId: (j.clients[0] || {}).id || '', desc: '', date: today, lines: [], total: null, notes: [], refs: [], iv: { st: 'draft', rev: 0, revs: [], pays: [] } };
    addRefs(s, refs); return s;
  }
  async function saveInv(s, what, undoSnap) {
    const isNew = !s.id; if (!(await save(s))) return false;
    if (what) log(`${L('Invoice', 'Facture')} ${noTxt(s)} : ${what}`, isNew ? { t: 'sheetnew', id: s.id } : undoSnap ? { t: 'sheet', id: s.id, snap: undoSnap } : null);
    return true;
  }
  function openInv(s) { X.ed = JSON.parse(JSON.stringify(s)); X.open = 'inv'; panel().classList.add('on'); document.body.classList.add('noscroll'); if (s.id) markSeen(s); draw(); panel().scrollTop = 0; }
  function dupAsk(refs, s, ok) {
    const R = activeRefs(s.id), d = refs.filter(r => R[r]); if (!d.length) return ok(refs);
    UI.panel(L('Already billed', 'Déjà facturé'), `<p class="bwarn2">${L('These lines are already on another invoice. Adding them would bill them twice.', 'Ces lignes sont déjà sur une autre facture. Les ajouter les facturerait deux fois.')}</p>${d.map(r => `<p>${esc(refLabel(r))} → <b>${esc(noTxt(R[r]))}</b></p>`).join('')}
      <div class="dx"><button type="button" class="dk" id="dpNo">${L('Don’t add them', 'Ne pas les ajouter')}</button><button type="button" class="df" id="dpYes">${L('Add anyway', 'Ajouter quand même')}</button></div>`);
    UI.dm.querySelector('#dpNo').onclick = () => { UI.close(); ok(refs.filter(r => !R[r])); };
    UI.dm.querySelector('#dpYes').onclick = () => { UI.close(); ok(refs); };
  }
  /* tap a box of the sheet */
  function zoneEdit(key) {
    const s = X.ed; if (ivLocked(s)) { toast(L('Sent: make a revision to change it.', 'Envoyée : créez une révision pour la modifier.'), false); return; }
    if (key.startsWith('line:')) return lineEdit(+key.slice(5));
    const z = ZONES().find(x => x[0] === key); if (!z) return; const [, , , , , lab, type] = z;
    if (type === 'total') { const tt = totals(s); UI.panel('Total', `<p class="dd">${L('Calculated', 'Calculé')} : <b>${money(tt.auto)}</b></p><label class="stack-l">${L('Adjusted total (optional)', 'Total ajusté (facultatif)')}<input id="zv" inputmode="decimal" value="${esc(s.total != null && s.total !== '' ? s.total : '')}" placeholder="${esc(money(tt.auto))}"></label><div class="dx"><button type="button" class="df" id="zAuto">${L('Back to calculated', 'Revenir au calcul')}</button><button type="button" class="dk" id="zOk">OK</button></div>`);
      UI.dm.querySelector('#zAuto').onclick = () => commit(() => { s.total = null; }, L('total back to calculated', 'total recalculé'));
      UI.dm.querySelector('#zOk').onclick = () => { const v = UI.dm.querySelector('#zv').value.trim(); commit(() => { s.total = v === '' ? null : num(v); }, `${L('total adjusted', 'total ajusté')} ${v ? money(num(v)) : ''}`); }; return; }
    const cur = key === 'metier' ? (s.metier || 'Charpentier-menuisier') : key.startsWith('fo.') ? ((s.fo || {})[key.slice(3)] ?? (sheetData({ ...s, fo: {} })[key.slice(3)] || '')) : (s[key] ?? '');
    const inp = type === 'area' ? `<textarea id="zv" rows="4">${esc(cur)}</textarea>` : `<input id="zv" ${type === 'date' ? 'type="date"' : type === 'pct' || type === 'no' ? 'inputmode="decimal"' : ''} value="${esc(cur)}">`;
    UI.panel(esc(lab), `${key.startsWith('fo.') ? `<p class="hint">${L('Changes this invoice only, not the client file.', 'Change cette facture seulement, pas la fiche du client.')}</p>` : ''}${inp}<div class="dx"><button type="button" class="dk" id="zOk">OK</button></div>`);
    const i = UI.dm.querySelector('#zv'); setTimeout(() => { i.focus(); if (i.select) i.select(); }, 60);
    const ok = () => { const v = i.value; if (type === 'no' && (!+v || dupNo(v, s.id))) { toast(+v ? L(`Number ${pad(v)} is already used.`, `Le numéro ${pad(v)} est déjà utilisé.`) : L('Enter a number.', 'Entrez un numéro.'), false); return; }
      commit(() => { if (key.startsWith('fo.')) s.fo = { ...(s.fo || {}), [key.slice(3)]: v }; else s[key] = type === 'pct' ? num(v) : type === 'no' ? +v : v; }, `${lab} « ${String(v).slice(0, 40)} »`); };
    UI.dm.querySelector('#zOk').onclick = ok; i.addEventListener('keydown', e => { if (e.key === 'Enter' && type !== 'area') { e.preventDefault(); ok(); } });
  }
  function lineEdit(i) {
    const s = X.ed, L0 = s.lines || [], isNew = i >= L0.length, l = isNew ? { k: 'mat', t: '', amt: '' } : { ...L0[i] };
    const kinds = [['time', L('Time', 'Temps')], ['mat', L('Materials', 'Matériaux')], ['fixed', L('Fixed amount', 'Montant fixe')], ['adj', L('Adjustment', 'Ajustement')]];
    const body = () => `${l.ref ? `<p class="hint">${L('From', 'Vient de')} : ${esc(refLabel(l.ref))}. ${L('Changing it here changes the invoice only.', 'Le changer ici change la facture seulement.')}</p>` : ''}
      <div class="bseg xsk">${kinds.map(([k, n]) => `<button type="button" class="${l.k === k ? 'on' : ''}" data-lk="${k}">${n}</button>`).join('')}</div>
      <label class="stack-l">${L('Description', 'Description')}<input id="lt" value="${esc(l.t || '')}"></label>
      ${l.k === 'time' ? `<div class="xsnorow"><label class="stack-l">${L('Hours', 'Heures')}<input id="lh" inputmode="decimal" value="${esc(l.h ?? '')}"></label><label class="stack-l">${L('Rate ($/h)', 'Taux ($/h)')}<input id="lr" inputmode="decimal" value="${esc(l.rate ?? '')}"></label></div>`
        : `<label class="stack-l">${l.k === 'adj' ? L('Amount (negative for a credit)', 'Montant (négatif pour un crédit)') : L('Amount before taxes', 'Montant avant taxes')}<input id="la" inputmode="decimal" value="${esc(l.amt ?? '')}"></label>`}
      <div class="dx">${isNew ? '' : `<button type="button" class="df" id="lDel">${L('Remove the line', 'Enlever la ligne')}</button>`}<button type="button" class="dk" id="lOk">OK</button></div>`;
    const wire = () => {
      UI.dm.querySelectorAll('[data-lk]').forEach(b => b.onclick = () => { grab(); l.k = b.dataset.lk; if (l.k === 'time' && l.rate == null) l.rate = jobOf(s.site).rate || ''; show(); });
      const del = UI.dm.querySelector('#lDel'); if (del) del.onclick = () => commit(() => { const x = s.lines.splice(i, 1)[0]; if (x && x.ref && !s.lines.some(y => y.ref === x.ref)) s.refs = (s.refs || []).filter(r => r !== x.ref); }, L('line removed', 'ligne enlevée'));
      UI.dm.querySelector('#lOk').onclick = () => { grab(); commit(() => { const v = { ...l }; if (v.k === 'time') delete v.amt; if (isNew) s.lines = L0.concat([v]); else s.lines[i] = v; }, isNew ? L('line added', 'ligne ajoutée') : `${L('line', 'ligne')} ${i + 1} ${L('changed', 'modifiée')}`); };
    };
    const grab = () => { const q = id => UI.dm.querySelector('#' + id); if (q('lt')) l.t = q('lt').value; if (q('lh')) l.h = q('lh').value; if (q('lr')) l.rate = q('lr').value; if (q('la')) l.amt = q('la').value; };
    const show = () => { UI.panel(isNew ? L('New line', 'Nouvelle ligne') : `${L('Line', 'Ligne')} ${i + 1}`, body()); wire(); };
    show();
  }
  async function commit(fn, what) {   // apply a change to the open invoice, save it, redraw
    const s = X.ed, before = snapOf(s); fn(); UI.close();
    if (s.iv) await saveInv(s, what, before); else if (s.id) await save(s);
    draw();
  }
  async function invClick(ev) {
    if (X.open !== 'inv') return; const s = X.ed; if (!s) return;
    const z = ev.target.closest('[data-ivz]'); if (z) { ev.preventDefault(); zoneEdit(z.dataset.ivz); return; }
    const rm = ev.target.closest('[data-ivrm]'); if (rm) { const r = rm.dataset.ivrm; commit(() => { s.refs = (s.refs || []).filter(x => x !== r); s.lines = (s.lines || []).filter(l => l.ref !== r && !(l.exp && 'e:' + l.exp === r)); }, `${L('source removed', 'source retirée')} : ${refLabel(r)}`); return; }
    const rv = ev.target.closest('[data-ivrev]'); if (rv) { const r = s.iv.revs[+rv.dataset.ivrev], o = { ...s, ...r.snap, iv: { ...(r.snap.iv || {}), rev: r.n } }; UI.panel(`${r.n ? pad(s.no) + '-R' + r.n : L('Original', 'Originale')} · ${money(r.total)}`, `<div class="ivpaper">${extraSheetSVG(sheetData(o))}</div>`); return; }
    const b = ev.target.closest('[data-iva]'); if (!b) return; const a = b.dataset.iva;
    if (a === 'form') { X.open = 'ed'; draw(); }
    else if (a === 'pdf') { try { share(await sheetPdf(s)); } catch (e) { toast(L('Couldn’t make the PDF.', 'Impossible de faire le PDF.'), false); } }
    else if (a === 'mkinv') commit(() => { s.iv = { st: 'draft', rev: 0, revs: [], pays: [] }; }, L('made an invoice of the sheet', 'facture faite à partir de la feuille'));
    else if (a === 'add') { const S0 = sourcesFor(s.site, s.id).filter(x => !(s.refs || []).includes(x.r));
      UI.panel(`${L('Add lines', 'Ajouter des lignes')} · ${esc(s.site)}`, `<div class="ivlist">${S0.map(x => `<label class="ivpick"><input type="checkbox" value="${esc(x.r)}"><span>${esc(x.t)}${x.on ? ` <span class="hst hs-no">${L('Already on', 'Déjà sur')} ${esc(noTxt(x.on))}</span>` : ''}</span><b>${x.amt != null ? money(x.amt) : ''}</b></label>`).join('') || `<p class="hint">${L('Nothing else to bill for this jobsite.', 'Rien d’autre à facturer pour ce chantier.')}</p>`}</div><div class="dx"><button type="button" class="dk" id="adOk">${L('Add', 'Ajouter')}</button></div>`);
      UI.dm.querySelector('#adOk').onclick = () => { const refs = [...UI.dm.querySelectorAll('.ivpick input:checked')].map(x => x.value); UI.close(); if (!refs.length) return; dupAsk(refs, s, ok => { if (ok.length) commit(() => addRefs(s, ok), `${ok.length} ${L('line(s) added', 'ligne(s) ajoutée(s)')}`); }); }; }
    else if (a === 'send') { const c = (jobOf(s.site).clients || []).find(x => x.id === s.clientId) || {};
      UI.panel(`${L('Send invoice', 'Envoyer la facture')} ${noTxt(s)}`, `<p class="dd">${esc((s.fo || {}).client || c.name || '')} · <b>${money(totals(s).total)}</b></p>
        <label class="stack-l">${L('Client email', 'Courriel du client')}<input id="snTo" type="email" value="${esc(s.iv.to || c.courriel || '')}" placeholder="facturation@client.ca"></label>
        <p class="hint">${L('1. Share the PDF and send it from your email app. 2. Then mark it sent. The app never sends anything by itself.', '1. Partagez le PDF et envoyez-le avec votre app de courriel. 2. Puis marquez-la envoyée. L’app n’envoie rien toute seule.')}</p>
        <div class="dx"><button type="button" class="df" id="snPdf">${L('Share the PDF', 'Partager le PDF')}</button><button type="button" class="dk" id="snOk">${L('Mark as sent', 'Marquer envoyée')}</button></div>`);
      UI.dm.querySelector('#snPdf').onclick = async () => { try { share(await sheetPdf(s)); } catch (e) {} };
      UI.dm.querySelector('#snOk').onclick = async () => { const to = UI.dm.querySelector('#snTo').value.trim(), u = me(), hs = (s.refs || []).filter(r => r.startsWith('h:'));
        await commit(() => { s.iv = { ...s.iv, st: 'sent', sentAt: Date.now(), sentBy: u.name, to }; s.status = 'approved'; }, `${L('sent', 'envoyée')}${to ? ' · ' + to : ''} · ${money(totals(s).total)}`);
        if (hs.length) await bMany('fact', hs.map(r => [r.slice(2), { by: u.name, at: Date.now(), sheet: s.id, no: noTxt(s) }]), `${hs.length} ${L('week(s) billed on invoice', 'semaine(s) facturée(s) sur la facture')} ${noTxt(s)}`); drawTab(); }; }
    else if (a === 'pay') { const bal = Math.round((totals(s).total - paidOf(s)) * 100) / 100;
      UI.panel(`${L('Payment', 'Paiement')} · ${noTxt(s)}`, `<div class="xsnorow"><label class="stack-l">${L('Date', 'Date')}<input id="pyD" type="date" value="${today}"></label><label class="stack-l">${L('Amount', 'Montant')}<input id="pyA" inputmode="decimal" value="${String(bal).replace('.', ',')}"></label></div><label class="stack-l">${L('How', 'Mode')}<select id="pyM">${['Chèque', 'Virement', 'Dépôt direct', 'Comptant', 'Carte'].map(m => `<option>${m}</option>`).join('')}</select></label><div class="dx"><button type="button" class="dk" id="pyOk">${L('Save', 'Enregistrer')}</button></div>`);
      UI.dm.querySelector('#pyOk').onclick = () => { const p = { date: UI.dm.querySelector('#pyD').value, amt: num(UI.dm.querySelector('#pyA').value), mode: UI.dm.querySelector('#pyM').value, by: me().name }; if (!p.amt) { toast(L('Enter the amount.', 'Entrez le montant.'), false); return; } commit(() => { s.iv = { ...s.iv, pays: (s.iv.pays || []).concat([p]) }; }, `${L('payment', 'paiement')} ${money(p.amt)} (${p.mode})`); }; }
    else if (a === 'rev') { if (!confirm(L('Make a revision? This version is kept and you get an editable copy.', 'Créer une révision? Cette version est gardée et vous obtenez une copie modifiable.'))) return;
      commit(() => { const old = snapOf(s); delete old.iv; s.iv = { ...s.iv, revs: (s.iv.revs || []).concat([{ n: s.iv.rev || 0, at: today, by: me().name, total: totals(s).total, snap: old }]), rev: (s.iv.rev || 0) + 1, st: 'draft' }; }, L('revision made', 'révision créée')); }
    else if (a === 'cancel') { if (!confirm(L('Cancel this invoice? It stays in the history, marked “Cancelled”, and its hours go back to “To bill”.', 'Annuler cette facture? Elle reste dans l’historique, marquée « Annulée », et ses heures redeviennent « À facturer ».'))) return;
      const wasSent = s.iv.st === 'sent'; await commit(() => { s.iv = { ...s.iv, st: 'cancelled', cancelledAt: Date.now(), cancelledBy: me().name }; }, L('cancelled', 'annulée'));
      if (wasSent) { const ks = Object.entries(X.bill.fact || {}).filter(([, v]) => v && v.sheet === s.id).map(([k]) => k); if (ks.length) await bMany('fact', ks.map(k => [k, null]), `${ks.length} ${L('week(s) back to “To bill”', 'semaine(s) redevenue(s) « À facturer »')} (${noTxt(s)})`); } drawTab(); }
  }
  /* the Invoices section of Billing */
  function scFactures() {
    const f = X.ivf || 'all', L0 = X.sheets.slice().sort((a, b) => b.no - a.no), cnt = k => L0.filter(s => ivSt(s) === k).length;
    const chips = [['all', L('All', 'Toutes')], ['draft'], ['sent'], ['part'], ['paid'], ['cancelled'], ['old_ok'], ['old_wait']].map(([k, n]) => k === 'all' || cnt(k) ? `<button type="button" class="hchip ${f === k ? 'on' : ''}" data-ivf="${k}">${esc(n || IVS()[k][0])}${k === 'all' ? '' : ' ' + cnt(k)}</button>` : '').join('');
    const R = L0.filter(s => f === 'all' || ivSt(s) === f);
    return `<div class="bbar bmb" style="justify-content:flex-start"><button type="button" class="abig vestb" data-bact="newinv" style="width:auto;padding:0 18px">＋ ${L('New invoice', 'Nouvelle facture')}</button></div><div class="hchips" style="margin-bottom:10px">${chips}</div>
      <div class="htab ivt"><div class="hrow hhead"><span>N°</span><span>${L('Client', 'Client')}</span><span>${L('Jobsite', 'Chantier')}</span><span>${L('Date', 'Date')}</span><span class="r">Total</span><span class="r">${L('Balance', 'Solde')}</span><span>${L('Status', 'Statut')}</span></div>${R.map(s => { const t = totals(s).total, k = ivSt(s); return `<div class="hrow" data-ivo="${esc(s.id)}"><span><b>${esc(noTxt(s))}</b></span><span>${esc((s.fo || {}).client || clientName(s) || '—')}</span><span>${esc(s.site || '—')}</span><span>${esc(dShortT(s.date))}</span><span class="r">${money(t)}</span><span class="r">${s.iv && s.iv.st === 'sent' ? money(t - paidOf(s)) : '—'}</span><span>${pill(IVS()[k][1], IVS()[k][0])}</span></div>`; }).join('') || `<p class="hint" style="padding:12px">${L('No invoice.', 'Aucune facture.')}</p>`}</div>
      <div class="blsec">${L('Extras from the crew and handwritten sheets', 'Extras de l’équipe et feuilles écrites à la main')}</div><div class="xsbody0">${listBody(true)}</div>`;
  }
  function newInvPick() {
    const sites = allSites().filter(s => jobType(s) !== 'interne');
    UI.panel(L('New invoice', 'Nouvelle facture'), `<label class="stack-l">${L('Jobsite', 'Chantier')}<select id="niS">${sites.map(s => `<option>${esc(s)}</option>`).join('')}</select></label><div id="niL" class="ivlist"></div><div class="dx"><button type="button" class="df" id="niBlank">${L('Blank invoice', 'Facture vide')}</button><button type="button" class="dk" id="niOk">${L('Create', 'Créer')}</button></div>`);
    const sel = UI.dm.querySelector('#niS'), box = UI.dm.querySelector('#niL');
    const fill = () => { const S0 = sourcesFor(sel.value).filter(x => !x.on); box.innerHTML = S0.map(x => `<label class="ivpick"><input type="checkbox" value="${esc(x.r)}" checked><span>${esc(x.t)}</span><b>${x.amt != null ? money(x.amt) : ''}</b></label>`).join('') || `<p class="hint">${L('Nothing waiting to be billed here. You can start a blank invoice.', 'Rien en attente de facturation ici. Vous pouvez faire une facture vide.')}</p>`; };
    sel.onchange = fill; fill();
    UI.dm.querySelector('#niBlank').onclick = () => { UI.close(); openInv(newInvoice(sel.value, [])); saveInv(X.ed, L('created', 'créée')).then(() => draw()); };
    UI.dm.querySelector('#niOk').onclick = () => { const refs = [...box.querySelectorAll('input:checked')].map(x => x.value); UI.close(); openInv(newInvoice(sel.value, refs)); saveInv(X.ed, L('created', 'créée')).then(() => draw()); };
  }
