/* ===== Tâches : un employé répartit une journée déjà entrée entre entreprises (au même chantier), le boss confirme.
   Les heures travaillées ne changent jamais : une tâche ne fait que répartir le temps payé de la journée.
   Données
     employé : st.tasks [{ id, date, site, company, newCo, desc, note, min, begin, finish, at }] (dans son état, déjà synchronisé au boss)
     boss    : office/tasks     { items: { 'uid|id': { client, assignment, kind, rate, trade, by, at, snap, bill } } }
               office/lists     { kinds: [{ label, mode }], types: [{ label, base }], cats: [nom] }
               office/ratebook  { rates: { 'chantier|client': [{ from, r, by }] } }
               office/taskbills { items: { id: { site, client, date, lines, sub, keys, names, by, at } } }   (figées : jamais recalculées)
     public/info.clients { chantier: [noms] } : les clients de chaque chantier, pour la liste « Pour qui? » des employés. ===== */
const UI = (() => {
  const dm = document.getElementById('dm');
  const dc = n => Number(n).toLocaleString('fr-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' $';
  const dn = s => Number(String(s).trim().replace(',', '.'));
  const dh = m => (m / 60).toLocaleString(LANG === 'fr' ? 'fr-CA' : 'en-CA', { maximumFractionDigits: 2 }) + ' h';
  const field = (label, id, value = '', att = '') => `<label>${label}<input id="${id}" value="${esc(value)}" ${att}></label>`;
  const opts = (a, v) => a.map(s => `<option ${s === v ? 'selected' : ''}>${esc(s)}</option>`).join('');
  function panel(title, html) { dm.innerHTML = `<div class="dx"><h2>${title}</h2><button type="button" class="df" id="dx" aria-label="Fermer">✕</button></div>${html}`; dm.querySelector('#dx').onclick = () => dm.close(); if (!dm.open) dm.showModal(); dm.scrollTop = 0; }
  return { dm, dc, dn, dh, field, opts, panel, close: () => dm.close() };
})();

const TK = (() => {
  const L = (en, fr) => (LANG === 'fr' ? fr : en), F = () => window.FB, A = () => ACCT.state, CO = 'niva', NIVA = 'NÏVA Construction Inc.';
  const { dm, dc, dn, dh, field, opts, panel } = UI, $d = id => dm.querySelector('#' + id);
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const sum = (a, f) => a.reduce((v, x) => v + f(x), 0), cents = n => Math.round(n * 100) / 100;
  const clock = m => TS.fr(m);
  const S = { conf: {}, lists: { kinds: [], types: [], cats: [] }, rates: {}, bills: {}, watching: false, busy: false };
  const ref = n => F().doc(A().db, 'companies', CO, 'office', n);
  const isBoss = () => (A().member || {}).role === 'boss';
  const inCrew = () => !!(A().member && (A().member.role === 'worker' || A().member.role === 'boss') && !st.settings.solo);
  const save = async (n, v) => { if (!A().db) throw new Error('offline'); await F().setDoc(ref(n), v, { merge: true }); };

  function watch() {
    if (S.watching || !A().db || !isBoss()) return; S.watching = true;
    const on = (n, f) => F().onSnapshot(ref(n), d => { f(d.exists() ? d.data() : {}); refresh(); }, () => {});
    on('tasks', v => { S.conf = v.items || {}; });
    on('lists', v => { S.lists = { kinds: v.kinds || [], types: v.types || [], cats: v.cats || [] }; });
    on('ratebook', v => { S.rates = v.rates || {}; });
    on('taskbills', v => { S.bills = v.items || {}; });
  }
  function refresh() { if (typeof XS !== 'undefined' && XS.state.on) XS.draw(); }
  /* le boss publie les clients de chaque chantier pour la liste « Pour qui? » des employés */
  let lastPub = '';
  function publishClients(jobs) {
    if (!isBoss() || !A().db) return;
    const c = {}; for (const [s, j] of Object.entries(jobs || {})) { const n = (j.clients || []).map(x => x.name).filter(Boolean); if (n.length) c[s] = n; }
    const k = JSON.stringify(c); if (k === lastPub) return; lastPub = k;
    F().setDoc(F().doc(A().db, 'companies', CO, 'public', 'info'), { clients: c }, { merge: true }).catch(() => { lastPub = ''; });
  }

  /* ---------- employé ---------- */
  const mine = d => (st.tasks || []).filter(t => t.date === d);
  function row(date, total, site) {
    if (!inCrew()) return '';
    const a = mine(date), left = total - sum(a, t => t.min);
    return `<div data-noi18n class="tkrow">${a.length ? `<div class="tkbox"><div class="tkl hint"><span>${NIVA}</span><b>${dh(left)}</b></div>${a.map(t => `<div class="tkl"><button type="button" class="linkbtn" data-tk="${date}" data-tkid="${t.id}">${esc(t.company)} ›</button><b>${dh(t.min)}</b></div><div class="hint">${t.begin != null ? clock(t.begin) + '–' + clock(t.finish) + ' · ' : ''}${esc(t.desc)}</div>`).join('')}${left < 0 ? `<div class="err">${L('Fix the task hours.', 'Corriger la durée des tâches.')}</div>` : ''}</div>` : ''}<button type="button" class="linkbtn" data-tk="${date}">＋ ${L('Add a task', 'Ajouter une tâche')}</button></div>`;
  }
  /* une modification de la journée ne doit jamais laisser plus de temps réparti que de temps travaillé */
  function checkDay(next) {
    for (const t of next.tasks || []) {
      const day = TS.calcWeek(next, TS.weekStart(t.date)).days.find(d => d.date === t.date), e = day && day.entry;
      if (!day || !day.calc || !e || e.kind !== 'work' || day.calc.paid < sum((next.tasks || []).filter(x => x.date === t.date), x => x.min)) return L('Fix the tasks of that day first.', 'Corrigez d’abord les tâches de cette journée.');
    }
    return '';
  }
  function edit(date, id) {
    const tasks = st.tasks || [], t = tasks.find(x => x.id === id), entry = st.entries[date];
    const calc = TS.calcWeek(st, TS.weekStart(date)).days.find(d => d.date === date).calc, site = (entry.blocks[0] || {}).site || TS.siteAt(st, date) || '';
    const others = mine(date).filter(x => x !== t), available = calc.paid - sum(others, x => x.min);
    const known = ((A().coClients || {})[site] || []), companies = [...new Set([...known, ...tasks.filter(x => x.site === site && !x.newCo).map(x => x.company)])].filter(Boolean).sort((a, b) => a.localeCompare(b, 'fr'));
    let timed = !!t && t.begin != null;
    panel(t ? L('Edit task', 'Modifier la tâche') : L('Add a task', 'Ajouter une tâche'), `<p class="dd">${esc(site)} · ${esc(LANG === 'fr' ? TS.frDate(date) : TS.enDate(date))} · ${dh(calc.paid)}</p>
      <label>${L('For whom?', 'Pour qui?')}<select id="dco"><option value="" disabled selected>${L('Choose a company', 'Choisir une entreprise')}</option>${opts(companies, t && t.company)}<option value="@new">＋ ${L('Add a company', 'Ajouter une entreprise')}</option></select></label>
      <div id="coNew" hidden>${field(L('Company name', 'Nom de l’entreprise'), 'coName', t && t.newCo ? t.company : '', 'maxlength="90"')}</div>
      <div class="bseg" id="dmode"><button type="button" id="byH">${L('Duration', 'Durée')}</button><button type="button" id="byT">${L('Start and finish', 'Début et fin')}</button></div>
      <div id="manual">${field(L('Duration (hours)', 'Durée (heures)'), 'dtime', t ? String(+(t.min / 60).toFixed(4)).replace('.', ',') : '', 'inputmode="decimal"')}</div>
      <div class="dx" id="byclock">${field(L('Start', 'Début'), 'fromT', timed ? clock(t.begin) : '', 'inputmode="decimal" autocomplete="off"')}${field(L('Finish', 'Fin'), 'toT', timed ? clock(t.finish) : '', 'inputmode="decimal" autocomplete="off"')}</div>
      <div class="dx"><div id="dlive" class="dd" aria-live="polite"></div><button type="button" class="dlink" id="drest">${L('All the time left', 'Tout le temps restant')}</button></div>
      ${field('Description', 'ddesc', t ? t.desc : '', 'maxlength="280"')}
      <label>${L('Note for the boss', 'Note pour le boss')} <span class="dd">· ${L('Optional', 'Facultatif')}</span><textarea rows="2" maxlength="800" id="dnote">${esc(t && t.note || '')}</textarea></label>
      <button type="button" class="dk" id="dsave">${L('Save', 'Enregistrer')}</button>${t ? `<button type="button" class="dlink" id="ddel">${L('Delete this task', 'Supprimer cette tâche')}</button>` : ''}`);
    if (t) $d('dco').value = t.newCo ? '@new' : t.company;
    const inShift = v => { const x = TS.clockMin(v); if (x == null) return null; const c = [x, x < 720 ? x + 720 : null].filter(y => y != null); const f = c.find(y => y >= calc.first && y <= calc.last); return f == null ? x : f; };
    let m = 0, begin = null, finish = null, company = '', novel = false;
    function update() {
      novel = $d('dco').value === '@new'; $d('coNew').hidden = !novel;
      company = novel ? $d('coName').value.trim().replace(/\s+/g, ' ') : $d('dco').value;
      $d('byH').classList.toggle('on', !timed); $d('byT').classList.toggle('on', timed);
      $d('manual').hidden = timed; $d('byclock').hidden = !timed; $d('drest').hidden = timed || available <= 0;
      let error = ''; begin = finish = null; m = 0;
      if (timed) {
        const typed = $d('fromT').value.trim() && $d('toT').value.trim();
        begin = inShift($d('fromT').value); finish = inShift($d('toT').value);
        if (typed && begin == null) error = L('Invalid start time.', 'Heure de début invalide.');
        else if (typed && finish == null) error = L('Invalid finish time.', 'Heure de fin invalide.');
        else if (begin != null && finish != null) {
          if (finish <= begin) error = L('Finish must be after start.', 'La fin doit être après le début.');
          else if (!calc.blocks.some(b => begin >= b.start && finish <= b.end)) error = L('Outside the shift.', 'Hors du quart de travail.');
          else if (others.some(o => o.begin != null && begin < o.finish && finish > o.begin)) error = L('Another task already uses that time.', 'Une autre tâche occupe déjà cette plage horaire.');
          else { // dîner et pause de la journée comptés une seule fois
            const ls = entry.lunch && entry.lunch.mode === 'times' ? entry.lunch.start : 720;
            const lunch = Math.max(0, Math.min(finish, ls + calc.lunchMin) - Math.max(begin, ls)), pm = finish === calc.last ? calc.pm : 0;
            m = finish - begin - lunch + pm; if (m <= 0) error = L('No work time in that range.', 'Cette plage ne contient aucune heure de travail.');
          }
        }
      } else {
        const raw = $d('dtime').value.trim(); m = Math.round(dn(raw) * 60);
        if (raw && (!/^\d*[.,]?\d+$/.test(raw) || !(m > 0))) error = L('Invalid duration.', 'Durée invalide.');
      }
      if (!error && m > available) error = L(`Only ${dh(available)} left.`, `Il reste seulement ${dh(available)}.`);
      $d('dlive').textContent = error || (m > 0 ? `${dh(m)} · ${L('left', 'reste')} ${dh(available - m)} ${L('for', 'à')} ${NIVA}` : `${L('Left', 'Reste')} ${dh(available)} ${L('for', 'à')} ${NIVA}`);
      $d('dlive').className = error ? 'derr' : 'dd';
      $d('dsave').disabled = !!error || !(m > 0) || !norm(company) || !$d('ddesc').value.trim();
    }
    $d('byT').onclick = () => { timed = true; update(); };
    $d('byH').onclick = () => { if (timed && m > 0) $d('dtime').value = String(+(m / 60).toFixed(4)).replace('.', ','); timed = false; update(); };
    $d('drest').onclick = () => { $d('dtime').value = String(+(available / 60).toFixed(4)).replace('.', ','); update(); };
    dm.querySelectorAll('input,select,textarea').forEach(e => { e.oninput = update; e.onchange = update; }); update();
    const put = list => { const s = JSON.parse(JSON.stringify(st)); s.tasks = list; st = s; persist(); render(); UI.close(); refresh(); };
    if (t) $d('ddel').onclick = () => { put(tasks.filter(x => x !== t)); toast(L('Task deleted.', 'Tâche supprimée.'), false); };
    $d('dsave').onclick = () => {
      update(); if ($d('dsave').disabled) return;
      const x = { id: t ? t.id : Date.now().toString(36) + Math.random().toString(36).slice(2, 6), date, site, company, newCo: novel, desc: $d('ddesc').value.trim(), note: $d('dnote').value.trim(), min: m, begin, finish, at: Date.now() };
      put(t ? tasks.map(y => y === t ? x : y) : [...tasks, x]); toast(L('Task sent to the boss.', 'Tâche envoyée au boss.'), false);
    };
  }

  /* ---------- boss ---------- */
  const all = () => (typeof BOSS !== 'undefined' && BOSS.state.on ? BOSS.crew() : []).filter(p => !p.former).flatMap(p => ((p.st && p.st.tasks) || []).map(t => ({ ...t, uid: p.uid, name: p.name, trade0: p.trade || '', key: `${p.uid}|${t.id}` })));
  const changed = t => { const c = S.conf[t.key]; return c && c.snap && (c.snap.min !== t.min || c.snap.date !== t.date || norm(c.snap.company) !== norm(t.company)); };
  const pending = () => all().filter(t => !S.conf[t.key] || changed(t));
  const confirmed = () => all().filter(t => S.conf[t.key] && !changed(t)).map(t => ({ ...t, ...S.conf[t.key] }));
  const kinds = () => [...['Main-d’œuvre', 'Extra', 'Contrat principal', 'Travaux internes'].map((label, mode) => ({ label, mode })), ...S.lists.kinds];
  const KIND = ['labour', 'extra', 'contract', 'internal'];
  function rateAt(site, client, date) { const h = (S.rates[site + '|' + client] || []).filter(x => x.from <= date).sort((a, b) => a.from < b.from ? -1 : 1); return h.length ? h[h.length - 1].r : null; }
  /* minutes confirmées pour une autre entreprise (main-d’œuvre ou extra) : retirées de la ligne du chantier dans Facturation */
  const assignedMin = (uid, date, site) => sum(confirmed().filter(t => t.uid === uid && t.date === date && canonSite(t.site) === site && (t.kind === 'labour' || t.kind === 'extra')), t => t.min);
  const canonSite = s => (typeof XS !== 'undefined' && XS.canon ? XS.canon(s) : s);
  function groups() { const g = new Map; for (const t of pending()) { const k = t.site + '|' + norm(t.company); if (!g.has(k)) g.set(k, []); g.get(k).push(t); } return [...g.entries()]; }
  function card() {
    const g = groups(), open = confirmed().some(t => (t.kind === 'labour' || t.kind === 'extra') && !t.bill);
    if (!g.length && !open) return '';
    return `<div data-noi18n>${g.length ? '<div class="ovlab">Tâches à confirmer</div>' : ''}${g.map(([k, a]) => `<div class="tkcard"><div><b>${a.length} ${a.length > 1 ? 'tâches' : 'tâche'} · ${esc(a[0].company)} · ${esc(a[0].site)}</b><div class="hint">${dh(sum(a, r => r.min))} · ${new Set(a.map(r => r.uid)).size} pers.${a.some(t => t.newCo) ? ' · Nom à valider' : ''}${a.some(changed) ? ' · Modifiée après confirmation' : ''}</div></div><button type="button" class="btn ghost" data-tkrev="${esc(k)}">Vérifier ›</button></div>`).join('')}<button type="button" class="linkbtn" data-tkled="1">Travaux par client ›</button></div>`;
  }
  const companiesKnown = () => [...new Set([...Object.values((XS.state || {}).jobs || {}).flatMap(j => (j.clients || []).map(c => c.name)), ...confirmed().map(t => t.client)])].filter(Boolean).sort((a, b) => a.localeCompare(b, 'fr'));
  function review(gk) {
    const a = (groups().find(g => g[0] === gk) || [])[1]; if (!a) return UI.close();
    const x = a[0], provisional = a.some(t => t.newCo), known = companiesKnown(), match = known.find(c => norm(c) === norm(x.company)), K = kinds();
    panel('Confirmer les tâches', `<p class="dd">${esc(x.site)}</p>
      <label>Entreprise à facturer<select id="dco">${known.map(c => `<option value="${esc(c)}" ${c === match ? 'selected' : ''}>${esc(c)}</option>`).join('')}${match ? '' : `<option value="@prov" selected>« ${esc(x.company)} » · nom proposé</option>`}<option value="@fix">Corriger le nom…</option></select></label><div id="fixBox" hidden>${field('Nom corrigé', 'dfix', x.company, 'maxlength="90"')}</div>
      ${provisional ? `<div class="priv">Nom proposé : « ${esc(x.company)} »</div><label><input type="checkbox" id="coOK"> J’ai vérifié le nom de l’entreprise.</label>` : ''}
      <label>Affectation<select id="dkind"><option value="" disabled selected>Choisir une affectation</option>${K.map((c, i) => `<option value="${i}">${esc(c.label)}</option>`).join('')}<option value="new">＋ Nouveau</option></select></label>
      <div id="newKind" hidden>${field('Nom de l’affectation', 'kindName', '', 'maxlength="60"')}<label>Traiter comme<select id="kindMode"><option value="" disabled selected>Choisir</option>${K.slice(0, 4).map((b, i) => `<option value="${i}">${b.label}</option>`).join('')}</select></label><small id="kindMsg" class="derr"></small></div>
      <div id="rateAll">${field('Taux à appliquer à tous ($/h)', 'dall', '', 'inputmode="decimal" placeholder="Entrer le taux"')}</div>
      ${a.map((t, i) => `<div class="dline"><label><input type="checkbox" id="sel${i}" checked> ${esc(t.name)} · ${dh(t.min)} · ${esc(TS.frDate(t.date))}</label><small>${t.begin != null ? clock(t.begin) + '–' + clock(t.finish) + ' · ' : ''}${esc(t.desc)}${changed(t) ? ' · <b>modifiée après confirmation</b>' : ''}</small>${t.note ? `<div class="priv"><b>Note pour le boss · Privée</b><br>${esc(t.note)}</div>` : ''}<div class="dx">${field('Métier', 'tr' + i, (S.conf[t.key] || {}).trade || t.trade0, 'maxlength="40"')}<span class="rline">${field('Taux ($/h)', 'r' + i, '', 'inputmode="decimal" placeholder="Entrer le taux"')}</span></div></div>`).join('')}
      <div id="saveRate" hidden><label><input type="checkbox" id="keepRate"> Enregistrer ce taux pour <span id="keepWho"></span></label><div id="keepFrom" hidden>${field('À partir du', 'rateFrom', TS.weekStart(a.map(t => t.date).sort()[0]), 'type="date"')}</div></div>
      <div class="dbox" id="damount"></div><button type="button" id="confirmD" class="dk">Confirmer les tâches sélectionnées</button><button type="button" class="dlink" id="dcancel">Annuler</button>`);
    const edited = new Set, selected = () => a.filter((t, i) => $d('sel' + i).checked), rate = t => dn($d('r' + a.indexOf(t)).value);
    const choice = () => { const v = $d('dkind').value; return v === '' || v === 'new' ? null : K[+v]; };
    const mode = () => { const c = choice(); if (c) return c.mode; return $d('dkind').value === 'new' && $d('kindMode').value !== '' ? +$d('kindMode').value : -1; };
    const client = () => { const v = $d('dco').value; return v === '@prov' ? x.company : v === '@fix' ? $d('dfix').value.trim().replace(/\s+/g, ' ') : v; };
    function prefill() { const c = client(); a.forEach((t, i) => { if (edited.has(i)) return; const r = rateAt(t.site, c, t.date); $d('r' + i).value = r == null ? '' : String(r).replace('.', ','); }); }
    function update() {
      const nk = $d('dkind').value === 'new', label = norm($d('kindName').value), dup = !!label && (K.some(c => norm(c.label) === label) || label === 'nouveau');
      $d('newKind').hidden = !nk; $d('fixBox').hidden = $d('dco').value !== '@fix'; $d('kindMsg').textContent = nk && dup ? 'Ce nom existe déjà.' : '';
      const k = mode(), pay = k === 0 || k === 1;
      $d('rateAll').hidden = !pay; dm.querySelectorAll('.rline').forEach(e => { e.hidden = !pay; }); $d('saveRate').hidden = !pay; $d('keepFrom').hidden = !$d('keepRate').checked; $d('keepWho').textContent = (client() || 'ce client') + ' · ' + x.site;
      const b = selected(), okR = b.every(t => rate(t) > 0), okT = b.every(t => $d('tr' + a.indexOf(t)).value.trim());
      const ok = b.length && k >= 0 && (!nk || (label && !dup)) && norm(client()) && (!$d('coOK') || $d('coOK').checked) && okT && (!pay || okR);
      $d('confirmD').disabled = !ok || S.busy;
      const why = !b.length ? 'Cochez au moins une tâche.' : k < 0 ? 'Choisissez une affectation.' : $d('coOK') && !$d('coOK').checked ? 'Confirmez le nom de l’entreprise.' : pay && !okR ? 'Entrez un taux pour chaque ligne cochée.' : '';
      $d('damount').innerHTML = `${b.length} ${b.length > 1 ? 'tâches sélectionnées' : 'tâche sélectionnée'} · ${dh(sum(b, t => t.min))}<br><b>${!pay ? (k < 0 ? '—' : 'Aucun supplément horaire') : okR ? dc(sum(b, t => cents(t.min * rate(t) / 60))) + ' avant taxes' : '—'}</b>${why ? `<div class="derr">${why}</div>` : ''}`;
    }
    $d('dall').oninput = () => { a.forEach((t, i) => { if (!edited.has(i)) $d('r' + i).value = $d('dall').value; }); update(); };
    a.forEach((t, i) => $d('r' + i).addEventListener('input', () => edited.add(i)));
    $d('dco').onchange = () => { if ($d('coOK')) $d('coOK').checked = false; prefill(); update(); };
    $d('dcancel').onclick = () => UI.close();
    dm.querySelectorAll('input,select').forEach(e => e.addEventListener('input', update)); prefill(); update();
    $d('confirmD').onclick = async () => {
      update(); if ($d('confirmD').disabled) return; S.busy = true; update();
      const c = client(), k = mode(), assignment = choice() ? choice().label : $d('kindName').value.trim().replace(/\s+/g, ' '), by = (A().member || {}).name || 'Boss', at = Date.now(), items = {};
      for (const t of selected()) { const old = S.conf[t.key] || {}; if (old.bill) continue; items[t.key] = { client: c, assignment, kind: KIND[k], rate: k < 2 ? rate(t) : 0, trade: $d('tr' + a.indexOf(t)).value.trim(), by, at, snap: { min: t.min, date: t.date, site: t.site, company: t.company }, bill: null }; }
      try {
        if (!choice()) await save('lists', { kinds: [...S.lists.kinds, { label: assignment, mode: k }] });
        if (k < 2 && $d('keepRate').checked) { const from = $d('rateFrom').value, r = rate(selected()[0]), key = x.site + '|' + c; await save('ratebook', { rates: { [key]: [...(S.rates[key] || []).filter(y => y.from !== from), { from, r, by }] } }); }
        const jobs = (XS.state || {}).jobs || {}, j = jobs[canonSite(x.site)];
        if (j && !(j.clients || []).some(y => norm(y.name) === norm(c))) await F().setDoc(F().doc(A().db, 'companies', CO, 'office', 'jobs'), { jobs: { [canonSite(x.site)]: { clients: [...(j.clients || []), { id: 'c' + at.toString(36), name: c }] } } }, { merge: true });
        await save('tasks', { items });
        S.conf = { ...S.conf, ...items }; S.busy = false; UI.close(); refresh();
        XS.log(`${Object.keys(items).length} tâche(s) confirmée(s) · ${c} · ${assignment}`);
        toast(`${Object.keys(items).length} ${Object.keys(items).length > 1 ? 'tâches confirmées' : 'tâche confirmée'} · ${assignment}`, false);
        if (k < 2) ledger();
      } catch (e) { S.busy = false; update(); toast('Impossible d’enregistrer. Vérifiez le réseau.', false); }
    };
  }
  const billable = () => confirmed().filter(t => (t.kind === 'labour' || t.kind === 'extra') && !t.bill);
  function ledger() {
    const list = billable(), keys = [...new Set(list.map(x => x.site + '|' + x.client))], bills = Object.entries(S.bills).sort((a, b) => b[1].at - a[1].at);
    const rk = [...new Set([...Object.keys(S.rates), ...keys])].sort();
    panel('Travaux par client', `${keys.map(k => { const b = list.filter(x => x.site + '|' + x.client === k), done = bills.filter(([, i]) => i.site + '|' + i.client === k); return `<div class="dbox"><b>${esc(k.replace('|', ' · '))}</b><div class="dx">${dh(sum(b, x => x.min))} · ${dc(sum(b, x => cents(x.rate * x.min / 60)))} avant taxes<button type="button" class="dlink" data-tkbill="${esc(k)}">Préparer ›</button></div>${done.length ? `<div class="dd">Déjà facturé : ${dc(sum(done, ([, i]) => i.sub))}</div>` : ''}</div>`; }).join('') || '<p>Aucune tâche confirmée à facturer.</p>'}
      <h3>Taux par chantier et client</h3>${rk.map(k => `<div class="dx"><span>${esc(k.replace('|', ' · '))}</span><button type="button" class="dlink" data-tkrates="${esc(k)}">${(S.rates[k] || []).length ? 'Voir les taux ›' : 'Ajouter un taux ›'}</button></div>`).join('') || '<p class="dd">Aucun taux enregistré.</p>'}
      <h3>Déjà facturé</h3>${bills.slice(0, 20).map(([id, r]) => `<div><button type="button" class="dlink" data-tkdoc="${esc(id)}">${esc(TS.frDate(r.date))} · ${esc(r.client)} · ${esc(r.site)} · ${dc(r.sub)}</button></div>`).join('') || '<span class="dd">Rien encore.</span>'}`);
  }
  function rates(key) {
    const [site, client] = key.split('|'), h = (S.rates[key] || []).slice().sort((a, b) => a.from < b.from ? -1 : 1);
    panel('Taux · ' + esc(client), `<p class="dd">${esc(site)}</p>${h.map(x => `<div class="dx dline"><span>Dès le ${esc(TS.frDate(x.from))}</span><b>${dc(x.r)}/h</b></div>`).join('') || '<p>Aucun taux enregistré.</p>'}
      <div class="dx">${field('Nouveau taux ($/h)', 'nr', '', 'inputmode="decimal"')}${field('À partir du', 'nf', TS.addDays(TS.weekStart(today), 7), 'type="date"')}</div>
      <button type="button" class="dk" id="nrSave">Enregistrer ce changement</button><button type="button" class="dlink" data-tkled="1">‹ Travaux par client</button>`);
    $d('nrSave').onclick = async () => { const r = dn($d('nr').value), f = $d('nf').value; if (!(r > 0) || !f) return toast('Entrez le nouveau taux et la date.', false);
      try { await save('ratebook', { rates: { [key]: [...(S.rates[key] || []).filter(y => y.from !== f), { from: f, r, by: (A().member || {}).name || 'Boss' }] } }); S.rates[key] = [...(S.rates[key] || []).filter(y => y.from !== f), { from: f, r }]; XS.log(`${site} · ${client} : taux ${dc(r)}/h dès le ${TS.frDate(f)}`); rates(key); }
      catch (e) { toast('Impossible d’enregistrer. Vérifiez le réseau.', false); } };
  }
  function bill(key) {
    const [site, client] = key.split('|'), a = billable().filter(t => t.site === site && t.client === client); if (!a.length) return ledger();
    panel('Préparer la facture', `<p>${esc(site)} · ${esc(client)}</p>${a.map((t, i) => `<div class="dline"><label><input id="bs${i}" type="checkbox" checked> ${esc(t.name)} · ${dh(t.min)} × ${dc(t.rate)}/h</label><small>${esc(t.assignment)} · ${esc(t.trade)} · ${esc(TS.frDate(t.date))} · ${esc(t.desc)}</small></div>`).join('')}
      <label><input type="checkbox" id="bn"> Afficher les noms des employés</label><div id="bpreview" class="dbox"></div><button type="button" id="make" class="dk">Marquer comme facturé</button><button type="button" class="dlink" data-tkled="1">‹ Travaux par client</button>`);
    let lines = [], sel = [];
    function calc() { sel = a.filter((t, i) => $d('bs' + i).checked); const g = new Map; for (const t of sel) { const s = `${t.assignment} · ${t.desc} · ${t.trade}${$d('bn').checked ? ' · ' + t.name : ''} · ${dc(t.rate)}/h`; g.set(s, { label: s, min: (g.get(s) || { min: 0 }).min + t.min, rate: t.rate }); }
      lines = [...g.values()].map(r => ({ label: r.label + ' × ' + dh(r.min), amt: cents(r.min * r.rate / 60) })); $d('bpreview').innerHTML = totals(lines); $d('make').disabled = !sel.length || S.busy; }
    dm.querySelectorAll('input').forEach(e => { e.oninput = calc; }); calc();
    $d('make').onclick = async () => {
      if (S.busy || !sel.length || sel.some(t => t.bill)) return; S.busy = true; calc();
      const id = 'b' + Date.now().toString(36), by = (A().member || {}).name || 'Boss', r = { site, client, date: today, lines, sub: cents(sum(lines, l => l.amt)), keys: sel.map(t => t.key), names: $d('bn').checked, by, at: Date.now() }, items = {};
      for (const t of sel) items[t.key] = { ...S.conf[t.key], bill: id };
      try { await save('taskbills', { items: { [id]: r } }); await save('tasks', { items }); S.bills = { ...S.bills, [id]: r }; S.conf = { ...S.conf, ...items }; S.busy = false; XS.log(`Facturé · ${client} · ${site} · ${dc(r.sub)}`); refresh(); doc(id); }
      catch (e) { S.busy = false; calc(); toast('Impossible d’enregistrer. Rien n’a été marqué comme facturé.', false); }
    };
  }
  function totals(lines) { const sub = cents(sum(lines, l => l.amt)), gst = cents(sub * .05), qst = cents(sub * .09975); return lines.map(l => `<div class="dx dline"><span>${esc(l.label)}</span><b>${dc(l.amt)}</b></div>`).join('') + `<div class="dx">Sous-total<b>${dc(sub)}</b></div><div class="dd">TPS 5 % ${dc(gst)} · TVQ 9,975 % ${dc(qst)}</div><div class="dx dtot">Total <span>${dc(sub + gst + qst)}</span></div>`; }
  function doc(id) { const r = S.bills[id]; if (!r) return ledger();
    panel('Document client', `<div id="clientDoc"><h3>${NIVA}</h3><p>Facturé à : ${esc(r.client)}<br>Chantier : ${esc(r.site)}<br>Date : ${new Date(r.date + 'T12:00').toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric' })}</p>${totals(r.lines)}</div><button type="button" class="dk" id="printD">Imprimer / PDF</button><button type="button" class="dlink" data-tkled="1">‹ Travaux par client</button>`);
    $d('printD').onclick = () => window.print(); }

  /* clics : Journal (employé) et Facturation (boss) */
  document.addEventListener('click', ev => {
    const b = ev.target.closest('[data-tk],[data-tkrev],[data-tkled],[data-tkbill],[data-tkrates],[data-tkdoc]'); if (!b) return;
    ev.preventDefault(); ev.stopPropagation(); const d = b.dataset;
    if (d.tk) edit(d.tk, d.tkid); else if (d.tkrev) review(d.tkrev); else if (d.tkled) ledger(); else if (d.tkbill) bill(d.tkbill); else if (d.tkrates) rates(d.tkrates); else if (d.tkdoc) doc(d.tkdoc);
  }, true);
  return { row, checkDay, watch, card, pendingCount: () => pending().length, assignedMin, publishClients, types: () => S.lists.types, cats: () => S.lists.cats, saveLists: v => save('lists', v), ledger };
})();
