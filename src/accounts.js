/* ---------- accounts (iPhone app): sign in, sync your hours, join the company, crew for the boss ---------- */
const ACCT = (() => {
  const CFG = { apiKey: 'AIzaSyB1jquC0xN6tcwJRHNubIOA-BhWNHAc6iU', authDomain: 'heures-chantier-47ed2.firebaseapp.com', projectId: 'heures-chantier-47ed2', storageBucket: 'heures-chantier-47ed2.firebasestorage.app', messagingSenderId: '949110377502', appId: '1:949110377502:web:c1229c93f628842dc5320f' };
  const APP_LINK = 'https://testflight.apple.com/join/7T2TZ8gv';
  const WEB_LINK = 'https://nxcrispy.github.io/TimeSheet/';
  const COMPANY = 'niva', COMPANY_NAME = 'NÏVA Construction Inc.';
  const OWNER_EMAILS = ['john.crawford89634@gmail.com'];
  const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const S = { on: false, user: null, member: null, crew: [], code: '', db: null, auth: null, unsubs: [], providerName: '' };
  const F = () => window.FB;
  const $a = s => document.querySelector(s);
  const L = (en, fr) => (LANG === 'fr' ? fr : en);

  function show(screen) {
    const ov = $a('#acct');
    ov.hidden = !screen;
    document.body.classList.toggle('acct-open', !!screen);
    for (const el of ov.querySelectorAll('[data-scr]')) el.hidden = el.dataset.scr !== screen;
  }
  function err(id, msg) { const e = $a(id); if (e) e.textContent = msg || ''; }
  const rnd = n => { const a = new Uint8Array(n); crypto.getRandomValues(a); return a; };
  const newCode = () => Array.from(rnd(6), b => CODE_CHARS[b % CODE_CHARS.length]).join('');

  /* native sign-in: the app shows Apple's / Google's own sign-in, then calls window.__authResult */
  let pending = null;
  window.__authResult = r => { const p = pending; pending = null; if (p) p(r || { error: 'cancelled' }); };
  const nativeSignIn = (provider, nonce) => new Promise(res => { pending = res; if (!nativePost('auth', { provider, nonce })) { pending = null; res({ error: 'unavailable' }); } });

  /* email + password */
  function emailMode() {
    const nw = S.emode === 'new';
    document.querySelectorAll('[data-emode]').forEach(b => b.classList.toggle('on', b.dataset.emode === S.emode));
    $a('#eTitle').textContent = nw ? L('Create an account', 'Créer un compte') : L('Sign in with email', 'Connexion par courriel');
    $a('#eGo').textContent = nw ? L('Create my account', 'Créer mon compte') : L('Sign in', 'Se connecter');
    $a('#eHint').hidden = !nw; $a('#eForgot').hidden = nw;
    $a('#ePass').autocomplete = nw ? 'new-password' : 'current-password';
    err('#eErr', ''); $a('#eMsg').textContent = '';
  }
  const emailErr = e => {
    const c = (e && e.code) || '';
    if (/invalid-credential|wrong-password|user-not-found|invalid-login/.test(c)) return L('Wrong email or password.', 'Courriel ou mot de passe incorrect.');
    if (/email-already-in-use/.test(c)) return L('This email already has an account. Tap “I have an account”.', 'Ce courriel a déjà un compte. Touchez « J’ai un compte ».');
    if (/weak-password/.test(c)) return L('The password needs at least 6 characters.', 'Le mot de passe doit avoir au moins 6 caractères.');
    if (/invalid-email|missing-email/.test(c)) return L('Check the email address.', 'Vérifiez l’adresse courriel.');
    if (/too-many-requests/.test(c)) return L('Too many tries. Wait a few minutes and try again.', 'Trop d’essais. Attendez quelques minutes et réessayez.');
    if (/operation-not-allowed/.test(c)) return L('Email sign-in isn’t turned on yet.', 'La connexion par courriel n’est pas encore activée.');
    return L('Couldn’t sign in. Check your connection and try again.', 'Connexion impossible. Vérifiez le réseau et réessayez.');
  };
  async function emailGo() {
    err('#eErr', ''); $a('#eMsg').textContent = '';
    const em = $a('#eMail').value.trim(), pw = $a('#ePass').value;
    if (!/^\S+@\S+\.\S+$/.test(em)) return err('#eErr', L('Check the email address.', 'Vérifiez l’adresse courriel.'));
    if (!pw) return err('#eErr', L('Enter your password.', 'Entrez votre mot de passe.'));
    const b = $a('#eGo'); b.disabled = true;
    try {
      if (S.emode === 'new') await F().createUserWithEmailAndPassword(S.auth, em, pw);
      else await F().signInWithEmailAndPassword(S.auth, em, pw);
      $a('#ePass').value = '';
    } catch (e) { err('#eErr', emailErr(e)); }
    finally { b.disabled = false; }
  }
  async function emailForgot() {
    err('#eErr', ''); $a('#eMsg').textContent = '';
    const em = $a('#eMail').value.trim();
    if (!/^\S+@\S+\.\S+$/.test(em)) return err('#eErr', L('Type your email above first.', 'Entrez d’abord votre courriel ci-dessus.'));
    try { S.auth.languageCode = LANG === 'fr' ? 'fr' : 'en'; } catch (e) {}
    try { await F().sendPasswordResetEmail(S.auth, em); } catch (e) { if (!/user-not-found/.test(e.code || '')) return err('#eErr', emailErr(e)); }
    $a('#eMsg').textContent = L(`If ${em} has an account, an email to reset the password is on its way. Check your junk mail too.`, `Si ${em} a un compte, un courriel pour changer le mot de passe est en route. Vérifiez aussi vos indésirables.`);
  }

  async function signIn(provider) {
    err('#aErr', '');
    const btns = document.querySelectorAll('#acct [data-signin]'); btns.forEach(b => b.disabled = true);
    try {
      if (!NATIVE) {   // web version: Google's own sign-in window
        const gp = new (F().GoogleAuthProvider)(); gp.setCustomParameters({ prompt: 'select_account' });
        try { await F().signInWithPopup(S.auth, gp); }
        catch (e) { if (/popup-blocked|operation-not-supported/.test(e.code || '')) await F().signInWithRedirect(S.auth, gp); else if (!/popup-closed|cancelled-popup/.test(e.code || '')) throw e; }
        return;
      }
      const nonce = Array.from(rnd(24), b => b.toString(16).padStart(2, '0')).join('');
      const r = await nativeSignIn(provider, nonce);
      if (r.error) { if (r.error !== 'cancelled') err('#aErr', L('Couldn’t sign in. Check your connection and try again.', 'Connexion impossible. Vérifiez le réseau et réessayez.')); return; }
      const cred = provider === 'apple'
        ? new (F().OAuthProvider)('apple.com').credential({ idToken: r.idToken, rawNonce: nonce })
        : F().GoogleAuthProvider.credential(r.idToken, r.accessToken);
      S.providerName = r.name || '';
      await F().signInWithCredential(S.auth, cred);
    } catch (e) { err('#aErr', L('Couldn’t sign in. Check your connection and try again.', 'Connexion impossible. Vérifiez le réseau et réessayez.')); }
    finally { btns.forEach(b => b.disabled = false); }
  }

  /* your hours: users/{uid}/private/state  { json, at } — newest copy wins, same as before */
  function startSync(uid) {
    const { doc, setDoc, onSnapshot } = F();
    const d = doc(S.db, 'users', uid, 'private', 'state');
    const mirror = doc(S.db, 'companies', COMPANY, 'members', uid, 'state', 'current');
    ref = { set: async o => { await setDoc(d, o); if (S.member && (S.member.role === 'worker' || S.member.role === 'boss')) setDoc(mirror, o).catch(() => {}); } };
    S.unsubs.push(onSnapshot(d, { includeMetadataChanges: true }, snap => {
      if (snap.metadata.hasPendingWrites) return;
      if (!snap.exists()) { if (Object.keys(st.entries).length || st.extras.length) pushRemote(); else setSync(L('Synced', 'Synchronisé')); return; }
      const v = snap.data();
      if (v.json === JSON.stringify(st)) { setSync(snap.metadata.fromCache ? L('Saved on this iPhone', 'Enregistré sur cet iPhone') : L('Synced', 'Synchronisé')); return; }
      if ((v.at || 0) > localAt) {
        try { st = normalize(JSON.parse(v.json)); localAt = v.at; const p = JSON.stringify({ at: localAt, state: st }); nativePost('store', p); localStorage.setItem(LS, p); } catch (e) {}
        render(); setSync(L('Synced', 'Synchronisé')); gate();
      } else if (!snap.metadata.fromCache) pushRemote();
    }, () => setSync(L('Saved on this iPhone', 'Enregistré sur cet iPhone'))));
  }

  /* company membership: companies/niva/members/{uid}  { name, email, role: pending | worker | boss } */
  async function loadMember(user) {
    const { doc, getDoc, setDoc, serverTimestamp } = F();
    const mref = doc(S.db, 'companies', COMPANY, 'members', user.uid);
    let snap = await getDoc(mref).catch(() => null);
    if ((!snap || !snap.exists()) && OWNER_EMAILS.includes((user.email || '').toLowerCase())) {
      // First sign-in of the owner: set up NÏVA Construction Inc. with you as the boss.
      try {
        const code = newCode(), name = user.displayName || S.providerName || 'Boss';
        await setDoc(doc(S.db, 'companies', COMPANY), { name: COMPANY_NAME, ownerUid: user.uid, code, createdAt: serverTimestamp() });
        await setDoc(mref, { name, email: user.email || '', role: 'boss', at: serverTimestamp() });
        await setDoc(doc(S.db, 'codes', code), { companyId: COMPANY });
        snap = await getDoc(mref);
      } catch (e) { /* company already exists: join it like everyone else */ }
    }
    return snap && snap.exists() ? snap.data() : null;
  }

  /* Hours the boss corrected: apply them to your log, tell you, then remove the request. */
  function watchFixes(uid) {
    const { collection, onSnapshot, doc, deleteDoc } = F();
    S.fixOn = true;
    S.unsubs.push(onSnapshot(collection(S.db, 'companies', COMPANY, 'members', uid, 'fixes'), q => {
      if (!q.docs.length) return;
      let next = JSON.parse(JSON.stringify(st)); const notes = [];
      for (const d of q.docs) {
        const v = d.data();
        if (v.kind === 'bank') {   // the boss corrected the bank balance
          if (!(next.bankAdded || []).some(a => a.id === d.id)) (next.bankAdded = next.bankAdded || []).push({ id: d.id, date: v.date, minutes: v.minutes, note: v.note || '' });
          notes.push({ at: Date.now(), by: v.byName || '', date: v.date, text: L(`bank ${v.minutes > 0 ? '+' : '−'}${Math.abs(v.minutes) / 60}h (now ${TS.bank(next).balance / 60}h)`, `banque ${v.minutes > 0 ? '+' : '−'}${Math.abs(v.minutes) / 60}h (maintenant ${TS.bank(next).balance / 60}h)`) + (v.note ? ' · ' + v.note : '') });
          continue;
        }
        if (v.kind === 'archive') {   // the boss linked this person to the old sheet: his weeks before the app
          try { next.archive = JSON.parse(v.weeks); } catch (x) {}
          notes.push({ at: Date.now(), by: v.byName || '', date: v.date, text: L(`your ${(next.archive || []).length} weeks from before the app were added`, `vos ${(next.archive || []).length} semaines d’avant l’app ont été ajoutées`) });
          continue;
        }
        if (v.kind === 'expense') {   // the boss approved or refused an expense
          const x = (next.expenses || []).find(y => y.id === v.expId); if (x) { x.status = v.status; x.decided = v.kindName || ''; }
          notes.push({ at: Date.now(), by: v.byName || '', date: v.date, text: v.text || '' });
          continue;
        }
        let e = null; try { e = JSON.parse(v.entry); } catch (x) { continue; }
        if (e) { next.entries[v.date] = e; (e.blocks || []).forEach(b => b.site && TS.addKnownSite(next, b.site)); } else delete next.entries[v.date];
        notes.push({ at: Date.now(), by: v.byName || '', date: v.date, text: fixText(e, next, v.date) });
      }
      if (!notes.length) return;
      next.settings.notices = (next.settings.notices || []).concat(notes).slice(-10);
      commit(next, notes.length === 1 ? L(`Your boss changed ${dayName(notes[0].date)}.`, `Votre boss a modifié ${dayName(notes[0].date)}.`) : L('Your boss changed some days.', 'Votre boss a modifié des journées.'), { force: true });
      setTimeout(() => q.docs.forEach(d => deleteDoc(doc(S.db, 'companies', COMPANY, 'members', uid, 'fixes', d.id)).catch(() => {})), 4000);
    }, () => { S.fixOn = false; }));
  }
  const dayName = d => LANG === 'fr' ? TS.frDate(d) : TS.enDate(d);
  const hmx = m => { const h = Math.floor(m / 60), r = m % 60; return r ? `${h}h${String(r).padStart(2, '0')}` : `${h}h`; };
  function fixText(e, s, date) {
    if (!e) return L('not logged', 'pas entré');
    if (e.kind === 'rain') return L('rain day', 'pluie'); if (e.kind !== 'work') return L('day off', 'congé');
    const site0 = TS.siteAt(s, date) || '';
    return e.blocks.map(b => `${hmx(b.start)}–${hmx(b.end)}${(b.site || site0) ? ' ' + (b.site || site0) : ''}`).join(', ');
  }

  function watchMember(uid) {
    const { doc, onSnapshot, collection } = F();
    S.crewUnsubs = S.crewUnsubs || [];
    S.unsubs.push(onSnapshot(doc(S.db, 'companies', COMPANY, 'members', uid), s => {
      S.member = s.exists() ? s.data() : null;
      if (S.coSites !== undefined) syncCoSites();
      gate();
      if (!S.member) { renderAcct(); return; }
      const r = S.member.role;
      if ((r === 'boss' || r === 'worker') && !S.compOn) {   // the company doc: crew code, and a boss hand-over waiting for you
        S.compOn = true;
        S.unsubs.push(onSnapshot(doc(S.db, 'companies', COMPANY), c => { S.company = c.data() || {}; S.code = S.company.code || ''; renderAcct(); renderHandover(); renderInvites(); }, () => { S.compOn = false; }));
      }
      if ((r === 'boss' || r === 'worker') && !S.fixOn) watchFixes(uid);
      if (r === 'boss' && !S.crewOn) {
        S.crewOn = true;
        S.crewUnsubs.push(onSnapshot(collection(S.db, 'companies', COMPANY, 'members'), q => { S.crew = q.docs.map(d => ({ uid: d.id, ...d.data() })); renderAcct(); renderHandover(); }, () => {}));
      } else if (r !== 'boss' && S.crewOn) { S.crewUnsubs.forEach(u => { try { u(); } catch (e) {} }); S.crewUnsubs = []; S.crewOn = false; S.crew = []; }
      renderAcct(); renderHandover();
    }, () => {}));
  }

  /* ----- boss hand-over: the boss picks someone and types BOSS; that person holds to accept on their own phone ----- */
  const HO_HOURS = 48;
  const hoActive = () => { const h = S.company && S.company.handover; return h && h.expires > Date.now() ? h : null; };
  async function hoSend() {
    const to = S.crew.find(x => x.uid === S.hoPick); if (!to) return;
    if ($a('#hoWord').value.trim().toUpperCase() !== 'BOSS') return;
    const { doc, updateDoc } = F();
    try {
      await updateDoc(doc(S.db, 'companies', COMPANY), { handover: { to: to.uid, toName: to.name, from: S.user.uid, fromName: (S.member && S.member.name) || '', keep: S.hoKeep !== false, at: Date.now(), expires: Date.now() + HO_HOURS * 3600e3 } });
      S.hoPick = null; toast(L(`Sent to ${to.name}. Nothing changes until they accept.`, `Envoyé à ${to.name}. Rien ne change tant qu’il n’accepte pas.`), false);
    } catch (e) { toast(L('Couldn’t send. Check your connection.', 'Impossible d’envoyer. Vérifiez le réseau.'), false); }
  }
  async function hoCancel() {
    const { doc, updateDoc, deleteField } = F();
    try { await updateDoc(doc(S.db, 'companies', COMPANY), { handover: deleteField() }); toast(L('Hand-over cancelled.', 'Passation annulée.'), false); }
    catch (e) { toast(L('Couldn’t cancel. Check your connection.', 'Impossible d’annuler. Vérifiez le réseau.'), false); }
  }
  async function hoAccept() {
    const h = hoActive(); if (!h || h.to !== S.user.uid) return;
    const { doc, updateDoc, deleteField } = F();
    try {
      await updateDoc(doc(S.db, 'companies', COMPANY, 'members', S.user.uid), { role: 'boss' });
      if (!h.keep) await updateDoc(doc(S.db, 'companies', COMPANY, 'members', h.from), { role: 'worker' }).catch(() => {});
      await updateDoc(doc(S.db, 'companies', COMPANY), { ...(h.keep ? {} : { ownerUid: S.user.uid }), handover: deleteField(), lastHandover: { from: h.from, fromName: h.fromName || '', to: S.user.uid, toName: h.toName || '', keep: !!h.keep, at: Date.now() } });
      $a('#hoAsk').hidden = true; toast(L('You’re the boss now.', 'Vous êtes maintenant le boss.'), false);
    } catch (e) { toast(L('Couldn’t accept. Check your connection and try again.', 'Impossible d’accepter. Vérifiez le réseau et réessayez.'), false); }
  }
  async function hoDecline() {
    const { doc, updateDoc, deleteField } = F();
    $a('#hoAsk').hidden = true;
    try { await updateDoc(doc(S.db, 'companies', COMPANY), { handover: deleteField() }); } catch (e) {}
  }
  function renderHandover() {
    const h = hoActive(), me = S.user && S.user.uid, isBoss = S.member && S.member.role === 'boss';
    // the person picked: a sheet asking them to hold to accept
    const ask = $a('#hoAsk');
    if (h && h.to === me && S.member && S.member.role === 'worker' && !S.hoLater) {
      $a('#hoAskTxt').textContent = h.keep
        ? L(`${h.fromName || 'Your boss'} wants to add you as a boss of ${COMPANY_NAME.replace(/\.$/, '')}. You’ll both be boss: you’ll see the whole crew’s hours, approve people and make the pay files.`, `${h.fromName || 'Votre boss'} veut vous ajouter comme boss de ${COMPANY_NAME.replace(/\.$/, '')}. Vous serez boss tous les deux : vous verrez les heures de toute l’équipe, approuverez les gens et ferez les fichiers de paie.`)
        : L(`${h.fromName || 'Your boss'} wants to hand you the boss role for ${COMPANY_NAME.replace(/\.$/, '')}. You’ll see the whole crew’s hours, approve people and make the pay files.`, `${h.fromName || 'Votre boss'} veut vous passer le rôle de boss de ${COMPANY_NAME.replace(/\.$/, '')}. Vous verrez les heures de toute l’équipe, approuverez les gens et ferez les fichiers de paie.`);
      ask.hidden = false;
    } else ask.hidden = true;
    // the boss: Settings sheet
    const box = $a('#hoBody'); if (!box) return;
    if (!isBoss) { box.innerHTML = ''; return; }
    if (h) {
      const left = Math.max(1, Math.round((h.expires - Date.now()) / 3600e3));
      box.innerHTML = `<div class="arow"><b>${L(`Waiting for ${esc2(h.toName)}`, `En attente de ${esc2(h.toName)}`)}</b><span class="apill">${L('Pending', 'En attente')}</span></div>
        <p class="hint">${h.keep ? L('Adding a second boss. ', 'Ajout d’un 2e boss. ') : ''}${L(`Nothing changes until ${esc2(h.toName)} accepts on their phone. Expires in ${left} h.`, `Rien ne change tant que ${esc2(h.toName)} n’accepte pas sur son téléphone. Expire dans ${left} h.`)}</p>
        <button type="button" class="btn small ghost" id="hoCancel">${L('Cancel hand-over', 'Annuler la passation')}</button>`;
      return;
    }
    const bosses = S.crew.filter(x => x.role === 'boss');
    const stepDown = bosses.length > 1 ? (S.askStep
      ? `<div class="bconf"><b>${L('Step down as boss?', 'Quitter le rôle de boss?')}</b><p class="hint" style="margin:4px 0 8px">${L(`You become a regular worker. ${bosses.filter(x => x.uid !== me).map(x => esc2(x.name)).join(', ')} stay${bosses.length > 2 ? '' : 's'} boss.`, `Vous devenez un employé régulier. ${bosses.filter(x => x.uid !== me).map(x => esc2(x.name)).join(', ')} reste boss.`)}</p><div class="bar" style="margin:0"><button type="button" class="btn small danger" id="hoStepYes">${L('Yes, step down', 'Oui, quitter')}</button><button type="button" class="btn small ghost" id="hoStepNo">${L('Cancel', 'Annuler')}</button></div></div>`
      : `<p class="hint" style="margin:0">${L('Bosses now', 'Boss actuels')}: <b>${bosses.map(x => esc2(x.name)).join(', ')}</b></p><button type="button" class="btn small ghost" id="hoStep">${L('Step down as boss', 'Quitter le rôle de boss')}</button>`)
      : '';
    const workers = S.crew.filter(x => x.role === 'worker');
    if (!workers.length) { box.innerHTML = stepDown + `<p class="hint">${L('No one else in the crew yet. The person must join and be approved first.', 'Personne d’autre dans l’équipe. La personne doit d’abord rejoindre et être approuvée.')}</p>`; return; }
    const pick = workers.find(x => x.uid === S.hoPick), keep = S.hoKeep !== false;
    box.innerHTML = stepDown + `<b>${L('What do you want to do?', 'Que voulez-vous faire?')}</b>
      <div class="horadios"><label class="chk"><input type="radio" name="hoMode" value="keep" ${keep ? 'checked' : ''}> ${L('Add a second boss (I stay boss)', 'Ajouter un 2e boss (je reste boss)')}</label>
      <label class="chk"><input type="radio" name="hoMode" value="give" ${keep ? '' : 'checked'}> ${L('Hand over (I become a worker)', 'Passer le rôle (je deviens employé)')}</label></div>
      <b>${L('Who?', 'Qui?')}</b>
      <div class="horadios">${workers.map(x => `<label class="chk"><input type="radio" name="hoWho" value="${x.uid}" ${x.uid === S.hoPick ? 'checked' : ''}> ${esc2(x.name)}</label>`).join('')}</div>
      ${pick ? `<div class="bconf" style="margin:0">${keep ? L(`${esc2(pick.name)} will also be boss: everyone’s hours, approvals and pay files. You stay boss until you step down.`, `${esc2(pick.name)} sera aussi boss : les heures de tous, les approbations et les fichiers de paie. Vous restez boss jusqu’à ce que vous quittiez le rôle.`) : L(`${esc2(pick.name)} will see everyone’s hours, approve people and make the pay files. You’ll become a regular worker.`, `${esc2(pick.name)} verra les heures de tout le monde, approuvera les gens et fera les fichiers de paie. Vous deviendrez un employé régulier.`)}</div>
      <label class="stack-l">${L('Type BOSS to confirm', 'Tapez BOSS pour confirmer')}<input id="hoWord" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false"></label>
      <button type="button" class="abig dangerb" id="hoSend" disabled>${keep ? L(`Invite ${esc2(pick.name)} as boss`, `Inviter ${esc2(pick.name)} comme boss`) : L(`Send hand-over to ${esc2(pick.name)}`, `Envoyer la passation à ${esc2(pick.name)}`)}</button>` : ''}`;
  }
  function wireHandover() {
    document.addEventListener('click', ev => {
      const t = ev.target.closest('button'); if (!t) return;
      if (t.id === 'hoOpen') { S.hoPick = null; S.askStep = false; renderHandover(); $a('#hoSheet').hidden = false; }
      else if (t.id === 'hoClose') $a('#hoSheet').hidden = true;
      else if (t.id === 'hoSend') hoSend();
      else if (t.id === 'hoCancel') hoCancel();
      else if (t.id === 'hoNo') hoDecline();
      else if (t.id === 'hoLaterBtn') { S.hoLater = true; $a('#hoAsk').hidden = true; }
      else if (t.id === 'hoStep') { S.askStep = true; renderHandover(); }
      else if (t.id === 'hoStepNo') { S.askStep = false; renderHandover(); }
      else if (t.id === 'hoStepYes') { S.askStep = false; F().updateDoc(F().doc(S.db, 'companies', COMPANY, 'members', S.user.uid), { role: 'worker' }).then(() => { $a('#hoSheet').hidden = true; toast(L('You’re a regular worker now.', 'Vous êtes maintenant un employé régulier.'), false); }).catch(() => toast(L('Couldn’t save. Check your connection.', 'Impossible d’enregistrer. Vérifiez le réseau.'), false)); }
    });
    document.addEventListener('change', ev => { if (ev.target.name === 'hoWho') { S.hoPick = ev.target.value; renderHandover(); } else if (ev.target.name === 'hoMode') { S.hoKeep = ev.target.value === 'keep'; renderHandover(); } });
    document.addEventListener('input', ev => { if (ev.target.id === 'hoWord') { const ok = ev.target.value.trim().toUpperCase() === 'BOSS'; $a('#hoSend').disabled = !ok; } });
    // hold to accept: 2 seconds
    const hold = $a('#hoHold'); let timer = null, t0 = 0;
    const stop = () => { clearInterval(timer); timer = null; hold.style.setProperty('--p', '0%'); };
    hold.addEventListener('pointerdown', e => { e.preventDefault(); t0 = Date.now(); clearInterval(timer); timer = setInterval(() => { const p = Math.min(1, (Date.now() - t0) / 2000); hold.style.setProperty('--p', (p * 100) + '%'); if (p >= 1) { stop(); hoAccept(); } }, 30); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(n => hold.addEventListener(n, stop));
    hold.addEventListener('contextmenu', e => e.preventDefault());
  }

  async function onUser(user) {
    S.unsubs.forEach(u => { try { u(); } catch (e) {} }); S.unsubs = []; (S.crewUnsubs || []).forEach(u => { try { u(); } catch (e) {} }); S.crewUnsubs = []; S.crewOn = false; S.compOn = false; S.company = null; S.crew = []; S.member = null; ref = null; applyCoSites(null);
    S.user = user;
    if (!user) { show('welcome'); renderAcct(); return; }
    startSync(user.uid);
    watchEmployers();
    S.member = await loadMember(user);
    $a('#jName').value = '';
    gate();
    watchMember(user.uid);
    if (S.delAfter) { S.delAfter = false; S.askDel = true; showTab('setup', true); setTimeout(() => { const c = document.getElementById('delSlot'); if (c) c.scrollIntoView({ block: 'center' }); }, 300); }
    renderAcct();
  }

  const ACTIVE = ['boss', 'worker', 'pending'];
  const inCompany = () => !!(S.member && ACTIVE.includes(S.member.role));
  /* Which screen: sign in, join, or the app. Someone who left, was archived, or chose "without a company" uses the app on their own. */
  function gate() {
    if (!S.user) return show('welcome');
    const ov = $a('#acct'); const cur = ov.hidden ? null : [...ov.querySelectorAll('[data-scr]')].find(e => !e.hidden)?.dataset.scr;
    if (cur === 'waiting') return;
    if (inCompany() || S.member || st.settings.solo) { if (cur === 'join' && S.joinOpen) return; show(null); }
    else show('join');
  }
  /* Subcontractor companies the boss set up (companies/niva/public/info.employers): workers pick theirs when joining. */
  S.emps = [];
  function watchEmployers() {
    const { doc, onSnapshot } = F();
    S.unsubs.push(onSnapshot(doc(S.db, 'companies', COMPANY, 'public', 'info'), d => {
      const v = (d.exists() && d.data()) || {};
      S.emps = (v.employers || []).slice().sort((a, b) => a.localeCompare(b)); renderEmpChoices(); renderAcct();
      S.coSites = Array.isArray(v.sites) ? v.sites : null; S.coClients = v.clients || {};
      syncCoSites();
    }, () => { renderAcct(); }));
  }
  /* Company jobsite list: only for people in the crew (not "use without a company"). The first time a boss opens the app,
     the list starts from his own jobsites (NCH, La Fourmilière…). */
  function syncCoSites() {
    const m = S.member, inCrew = m && (m.role === 'worker' || m.role === 'boss') && !st.settings.solo;
    if (inCrew && m.role === 'boss' && !S.coSites) { saveCoSites(TS.knownSites(st)); return; }
    applyCoSites(inCrew ? S.coSites : null);
  }
  async function saveCoSites(list) {
    const { doc, setDoc } = F();
    const clean = []; for (const n of list) { const t = String(n || '').trim().replace(/\s+/g, ' '); if (t && !clean.some(x => x.toLowerCase() === t.toLowerCase())) clean.push(t); }
    try { await setDoc(doc(S.db, 'companies', COMPANY, 'public', 'info'), { sites: clean }, { merge: true }); }
    catch (e) { toast(L('Couldn’t save. Check your connection.', 'Impossible d’enregistrer. Vérifiez le réseau.'), false); }
  }
  const addCoSite = n => saveCoSites([...(S.coSites || []), n]);
  const removeCoSite = n => saveCoSites((S.coSites || []).filter(x => x !== n));
  async function saveEmployers(list) {
    const { doc, setDoc } = F();
    try { await setDoc(doc(S.db, 'companies', COMPANY, 'public', 'info'), { employers: list }, { merge: true }); }
    catch (e) { toast(L('Couldn’t save. Check your connection.', 'Impossible d’enregistrer. Vérifiez le réseau.'), false); }
  }
  function renderEmpChoices() {
    const box = $a('#jEmpList'); if (!box) return;
    const cur = (box.querySelector('input:checked') || {}).value || COMPANY_NAME;
    box.innerHTML = [COMPANY_NAME, ...S.emps].map(n => `<label class="chk"><input type="radio" name="jEmp" value="${esc2(n)}" ${n === cur ? 'checked' : ''}> ${esc2(n)}</label>`).join('');
  }
  // Boss: Settings → Boss tools → Subcontractor companies
  function renderEmpAdmin() {
    const box = $a('#empAdmin'); if (!box) return;
    const isBoss = S.member && S.member.role === 'boss';
    const card = document.getElementById('empAdminCard'); if (card) card.hidden = !isBoss; if (!isBoss) return;
    box.innerHTML = `<p class="hint" style="margin:2px 0 8px">${L('Workers pick their company when they join. NÏVA is always there.', 'Les employés choisissent leur compagnie en rejoignant. NÏVA est toujours là.')}</p>
      ${S.emps.map(n => `<div class="arow"><span>${esc2(n)}</span><button type="button" class="linkbtn" data-empdel="${esc2(n)}">${L('Remove', 'Retirer')}</button></div>`).join('') || `<p class="hint">${L('None yet.', 'Aucune pour l’instant.')}</p>`}
      <div class="bar" style="margin:8px 0 0;flex-wrap:nowrap"><input id="empNew" placeholder="${L('Company name', 'Nom de la compagnie')}" autocomplete="organization" style="flex:1"><button type="button" class="btn small vest" id="empAdd">${L('Add', 'Ajouter')}</button></div>`;
  }
  function employerInput() {
    const r = document.querySelector('[name=jEmp]:checked');
    return r ? r.value : COMPANY_NAME;
  }
  async function leave() {
    const { doc, updateDoc, serverTimestamp } = F();
    try { await updateDoc(doc(S.db, 'companies', COMPANY, 'members', S.user.uid), { role: 'left', leftAt: serverTimestamp(), awayFrom: TS.addDays(today, 1) }); st.settings.solo = true; persist(); S.askLeave = false; toast(L('You left the company. Your hours stay with you.', 'Vous avez quitté la compagnie. Vos heures restent avec vous.'), false); }
    catch (e) { toast(L('Couldn’t leave. Check your connection.', 'Impossible de quitter. Vérifiez le réseau.'), false); }
  }

  /* Delete my account (Apple requires this): removes your sign-in and your saved hours. The company keeps its pay records
     of the weeks you already worked. Firebase only lets you delete right after signing in, so we ask you to sign in again first. */
  const recent = () => { try { return Date.now() - Date.parse(S.user.metadata.lastSignInTime) < 4 * 60 * 1000; } catch (e) { return false; } };
  async function deleteAccount() {
    const u = S.user; if (!u) return;
    if (!recent()) { S.delAfter = true; S.askDel = false; toast(L('For your safety, sign in again, then tap Delete my account once more.', 'Pour votre sécurité, reconnectez-vous, puis touchez encore « Supprimer mon compte ».'), false); F().signOut(S.auth); return; }
    const { doc, updateDoc, deleteDoc, serverTimestamp } = F();
    const btn = $a('#aDelYes'); if (btn) btn.disabled = true;
    try {
      S.unsubs.forEach(x => { try { x(); } catch (e) {} }); S.unsubs = []; ref = null; clearTimeout(saveT);
      if (S.member && ['worker', 'pending'].includes(S.member.role))
        await updateDoc(doc(S.db, 'companies', COMPANY, 'members', u.uid), { role: 'left', leftAt: serverTimestamp(), awayFrom: TS.addDays(today, 1), deleted: true }).catch(() => {});
      await deleteDoc(doc(S.db, 'users', u.uid, 'private', 'state'));
      await F().deleteUser(u);
      st = normalize(null); const p = JSON.stringify({ at: Date.now(), state: st });
      nativePost('store', p); try { localStorage.setItem(LS, p); } catch (e) {}
      S.askDel = false; render();
      toast(L('Your account was deleted.', 'Votre compte a été supprimé.'), false);
    } catch (e) {
      if (btn) btn.disabled = false;
      if (e && e.code === 'auth/requires-recent-login') { S.delAfter = true; S.askDel = false; toast(L('Sign in again, then tap Delete my account once more.', 'Reconnectez-vous, puis touchez encore « Supprimer mon compte ».'), false); F().signOut(S.auth); return; }
      toast(L('Couldn’t delete. Check your connection.', 'Impossible de supprimer. Vérifiez le réseau.'), false);
      startSync(u.uid);
    }
  }

  async function join() {
    err('#jErr', '');
    const name = $a('#jName').value.trim(), code = $a('#jCode').value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (name.split(/\s+/).length < 2) return err('#jErr', L('Enter your first and last name.', 'Entrez votre prénom et votre nom.'));
    if (code.length !== 6) return err('#jErr', L('The crew code has 6 letters and numbers.', 'Le code d’équipe a 6 lettres et chiffres.'));
    const employer = employerInput();
    const { doc, getDoc, setDoc, serverTimestamp } = F();
    try {
      const c = await getDoc(doc(S.db, 'codes', code));
      if (!c.exists()) return err('#jErr', L('That code doesn’t work. Check it with your boss.', 'Ce code ne fonctionne pas. Vérifiez-le avec votre boss.'));
      const cd = c.data();
      if (cd.once) {
        // One-time invite from the boss: you're in right away, no approval needed. The code can't be used again.
        if (cd.usedBy) return err('#jErr', L('This code was already used. Ask your boss for a new one.', 'Ce code a déjà été utilisé. Demandez un nouveau code à votre boss.'));
        const mref = doc(S.db, 'companies', cd.companyId, 'members', S.user.uid);
        let prev = null; try { const m = await getDoc(mref); prev = m.exists() ? m.data() : null; } catch (e) {}
        const b = F().writeBatch(S.db);
        b.set(mref, { name, email: S.user.email || '', role: 'worker', employer, invite: code, at: serverTimestamp(), ...backFields(prev) }, { merge: true });
        b.update(doc(S.db, 'codes', code), { usedBy: S.user.uid, usedAt: serverTimestamp() });
        await b.commit();
        st.settings.solo = false; persist(); S.joinOpen = false;
        if (!S.user.displayName) F().updateProfile(S.user, { displayName: name }).catch(() => {});
        toast(L(`Welcome to ${COMPANY_NAME.replace(/\.$/, '')}!`, `Bienvenue chez ${COMPANY_NAME.replace(/\.$/, '')}!`), false);
        return;
      }
      await setDoc(doc(S.db, 'companies', c.data().companyId, 'members', S.user.uid), { name, email: S.user.email || '', role: 'pending', employer, at: serverTimestamp() }, { merge: true });   // merge: keeps the dates he was away, if he worked here before
      st.settings.solo = false; persist(); S.joinOpen = false;
      if (!S.user.displayName) F().updateProfile(S.user, { displayName: name }).catch(() => {});
      show('waiting');
    } catch (e) { err('#jErr', L('Couldn’t send the request. Check your connection.', 'Impossible d’envoyer la demande. Vérifiez le réseau.')); }
  }

  /* Time away: from the day after he left or was archived until the day before he's back in the crew.
     Hours he logged in that time were for another company, so the boss never counts them (pay, bank, extras). */
  function backFields(m) {
    if (!m || !m.awayFrom) return {};
    const to = TS.addDays(today, -1);
    return { away: [...(m.away || []), ...(to >= m.awayFrom ? [{ from: m.awayFrom, to }] : [])], awayFrom: F().deleteField() };
  }
  async function setRole(uid, role) {
    const { doc, updateDoc, deleteDoc, getDoc } = F();
    const m = doc(S.db, 'companies', COMPANY, 'members', uid);
    try { if (role) { const back = role === 'worker' ? backFields((await getDoc(m)).data()) : {}; await updateDoc(m, { role, ...back }); } else await deleteDoc(m); } catch (e) { toast(L('Couldn’t save. Check your connection.', 'Impossible d’enregistrer. Vérifiez le réseau.'), false); }
  }
  async function makeInvite() {
    const { doc, setDoc, serverTimestamp } = F();
    const code = newCode();
    try {
      await setDoc(doc(S.db, 'codes', code), { companyId: COMPANY, once: true, by: S.user.uid, at: serverTimestamp() });
      await F().updateDoc(doc(S.db, 'companies', COMPANY), { invites: [...((S.company && S.company.invites) || []), { code, at: Date.now() }] }).catch(() => {});
      return code;
    }
    catch (e) { toast(L('Couldn’t make an invite code. Check your connection.', 'Impossible de créer un code d’invitation. Vérifiez le réseau.'), false); return null; }
  }
  /* Invites sent and not used yet: listed in the crew sheet, each with Cancel. Used ones drop off the list by themselves. */
  S.invUsed = {};
  async function renderInvites() {
    const box = document.getElementById('cInvList'); if (!box) return;
    const list = ((S.company && S.company.invites) || []).slice().sort((a, b) => b.at - a.at);
    const { doc, getDoc, updateDoc } = F();
    const used = [];
    for (const x of list) if (S.invUsed[x.code] === undefined) { try { const c = await getDoc(doc(S.db, 'codes', x.code)); S.invUsed[x.code] = !c.exists() || !!c.data().usedBy; } catch (e) { S.invUsed[x.code] = false; } }
    for (const x of list) if (S.invUsed[x.code]) used.push(x.code);
    if (used.length && S.member && S.member.role === 'boss') updateDoc(doc(S.db, 'companies', COMPANY), { invites: list.filter(x => !used.includes(x.code)) }).catch(() => {});
    const open = list.filter(x => !S.invUsed[x.code]);
    document.getElementById('cInvWrap').hidden = !open.length;
    box.innerHTML = open.map(x => `<div class="arow"><div><b class="num" style="letter-spacing:2px">${esc2(x.code)}</b><div class="hint">${L('Sent', 'Envoyée le')} ${esc2(LANG === 'fr' ? TS.frDate(new Date(x.at).toISOString().slice(0, 10)) : TS.enDate(new Date(x.at).toISOString().slice(0, 10)))}</div></div><button type="button" class="btn small ghost" data-invx="${esc2(x.code)}">${L('Cancel', 'Annuler')}</button></div>`).join('');
  }
  async function cancelInvite(code) {
    const { doc, deleteDoc, updateDoc } = F();
    try {
      await deleteDoc(doc(S.db, 'codes', code));
      await updateDoc(doc(S.db, 'companies', COMPANY), { invites: ((S.company && S.company.invites) || []).filter(x => x.code !== code) });
      toast(L(`Invite ${code} cancelled. It won’t work anymore.`, `Invitation ${code} annulée. Elle ne fonctionne plus.`), false);
    } catch (e) { toast(L('Couldn’t cancel. Check your connection.', 'Impossible d’annuler. Vérifiez le réseau.'), false); }
  }
  async function rotateCode() {
    const { doc, setDoc, updateDoc, deleteDoc } = F();
    const old = S.code, code = newCode();
    try {
      await setDoc(doc(S.db, 'codes', code), { companyId: COMPANY });
      await updateDoc(doc(S.db, 'companies', COMPANY), { code });
      if (old) await deleteDoc(doc(S.db, 'codes', old)).catch(() => {});
    } catch (e) { toast(L('Couldn’t make a new code.', 'Impossible de créer un nouveau code.'), false); }
  }

  const esc2 = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const codeBoxes = code => (code || '······').split('').map(c => `<span>${esc2(c)}</span>`).join('');
  function renderAcct() {
    renderEmpAdmin();   // the boss's subcontractor list shows once we know he's the boss
    const u = S.user, m = S.member;
    const role = m && ACTIVE.includes(m.role) ? (m.role === 'boss' ? L('Boss', 'Boss') : m.role === 'worker' ? L('Worker', 'Employé') : L('Waiting for approval', 'En attente d’approbation')) : '—';
    const inC = inCompany(), isBoss = m && m.role === 'boss';
    $a('#acctCard').innerHTML = u ? `
      <div class="arow"><span>${L('Name', 'Nom')}</span>${S.editName ? `<span class="bar" style="margin:0;flex-wrap:nowrap"><input id="aName" value="${esc2(m && m.name || '')}" style="width:150px"><button class="btn small vest" type="button" id="aNameSave">${L('Save', 'OK')}</button></span>` : `<b>${esc2(m && m.name || u.displayName || '—')} ${inC ? `<button class="linkbtn" type="button" id="aNameEdit">${L('Change', 'Modifier')}</button>` : ''}</b>`}</div>
      <div class="arow"><span>${L('Signed in with', 'Connecté avec')}</span><b class="ell">${esc2(u.email || '')}</b></div>
      <div class="arow"><span>${L('Company', 'Compagnie')}</span>${!inC ? `<b>${L('None — just me', 'Aucune — juste moi')}</b>` : S.editEmp ? `<span class="bar" style="margin:0;flex-wrap:nowrap"><select id="aEmp" style="width:170px">${[...new Set([COMPANY_NAME, ...S.emps, m.employer || COMPANY_NAME])].map(n => `<option ${n === (m.employer || COMPANY_NAME) ? 'selected' : ''}>${esc2(n)}</option>`).join('')}</select><button class="btn small vest" type="button" id="aEmpSave">${L('Save', 'OK')}</button></span>` : `<b style="text-align:right">${esc2(m.employer || COMPANY_NAME)}${(m.employer || COMPANY_NAME) !== COMPANY_NAME ? `<br><span class="hint" style="font-weight:400">${L('Subcontractor · ' + COMPANY_NAME + ' crew', 'Sous-traitant · équipe ' + COMPANY_NAME)}</span>` : ''} <button class="linkbtn" type="button" id="aEmpEdit">${L('Change', 'Modifier')}</button></b>`}</div>
      ${inC ? `<div class="arow"><span>${L('Role', 'Rôle')}</span><b>${role}</b></div>` : ''}
      <div class="bar" style="margin:8px 0 0">${inC ? (isBoss ? '' : `<button class="btn small ghost" type="button" id="aLeave">${L('Leave company', 'Quitter la compagnie')}</button>`) : `<button class="btn small vest" type="button" id="aJoin">${L('Join a company', 'Rejoindre une compagnie')}</button>`}<button class="btn small ghost" type="button" id="aOut">${L('Sign out', 'Déconnexion')}</button></div>
      ${S.askLeave ? `<div class="bconf"><b>${L('Leave ' + COMPANY_NAME + '?', 'Quitter ' + COMPANY_NAME + ' ?')}</b><p class="hint" style="margin:4px 0 8px">${L('You keep all your hours and can keep using the app on your own. Your boss keeps a copy of the weeks you already worked and stops seeing anything new.', 'Vous gardez toutes vos heures et pouvez continuer à utiliser l’app seul. Votre boss garde une copie des semaines déjà travaillées et ne voit plus rien de nouveau.')}</p><div class="bar" style="margin:0"><button class="btn small danger" type="button" id="aLeaveYes">${L('Yes, leave', 'Oui, quitter')}</button><button class="btn small ghost" type="button" id="aLeaveNo">${L('Cancel', 'Annuler')}</button></div></div>` : ''}
      ${isBoss ? `<p class="hint" style="margin:6px 0 0">${L('To leave, hand over the boss role first.', 'Pour quitter, passez d’abord le rôle de boss.')}</p>` : ''}` : '';
    const ds = document.getElementById('delSlot');
    if (ds) ds.innerHTML = u ? `<div><button class="linkbtn delacct" type="button" id="aDel">${L('Delete my account', 'Supprimer mon compte')}</button></div>
      ${S.askDel ? (isBoss ? `<div class="bconf"><b>${L('You’re the boss', 'Vous êtes le boss')}</b><p class="hint" style="margin:4px 0 8px">${L('Hand over the boss role to someone else before deleting your account.', 'Passez le rôle de boss à quelqu’un d’autre avant de supprimer votre compte.')}</p><div class="bar" style="margin:0"><button class="btn small ghost" type="button" id="aDelNo">OK</button></div></div>`
        : `<div class="bconf"><b>${L('Delete your account?', 'Supprimer votre compte ?')}</b><p class="hint" style="margin:4px 0 8px">${L('Your sign-in and all your saved hours, extras and banked hours are deleted for good. This can’t be undone.' + (inC ? ' ' + COMPANY_NAME + ' keeps its pay records of the weeks you already worked.' : ''), 'Votre connexion et toutes vos heures, extras et heures en banque sont supprimés pour de bon. Impossible d’annuler.' + (inC ? ' ' + COMPANY_NAME + ' garde ses dossiers de paie des semaines déjà travaillées.' : ''))}</p><div class="bar" style="margin:0"><button class="btn small danger" type="button" id="aDelYes">${L('Yes, delete', 'Oui, supprimer')}</button><button class="btn small ghost" type="button" id="aDelNo">${L('Cancel', 'Annuler')}</button></div></div>`) : ''}` : '';
    const boss = m && m.role === 'boss';
    $a('#bossTools').hidden = !boss; $a('#bossTools2').hidden = !boss;
    // the boss manages the jobsite list in Boss tools; workers see it (read only) under Everyday
    { const card = document.getElementById('siteListCard'), slot = boss ? document.getElementById('bossSiteSlot') : document.getElementById('jobsites'); if (card && slot) { if (boss) slot.appendChild(card); else slot.after(card); } }
    if (typeof BOSS !== 'undefined') BOSS.setOn(!!boss && (st.settings.bossView !== false || !/^john\.crawford89634@gmail\.com$/i.test((S.user && S.user.email) || '')));   // bosses always in boss mode; only John can switch (tap the version 7 times)
    if (!boss) return;
    $a('#cCode').innerHTML = codeBoxes(S.code);
    const pend = S.crew.filter(x => x.role === 'pending'), crew = S.crew.filter(x => x.role === 'boss' || x.role === 'worker').sort((a, b) => (a.role === 'boss' ? -1 : 0) - (b.role === 'boss' ? -1 : 0) || a.name.localeCompare(b.name));
    $a('#cPendWrap').hidden = !pend.length;
    $a('#cPend').innerHTML = pend.map(x => `<div class="arow"><div><b>${esc2(x.name)}</b><div class="hint">${esc2(x.email || '')}</div></div><div class="bar" style="margin:0;flex-wrap:nowrap"><button class="btn small vest" type="button" data-appr="${x.uid}">${L('Approve', 'Approuver')}</button><button class="btn small ghost" type="button" data-decl="${x.uid}">${L('Decline', 'Refuser')}</button></div></div>`).join('');
    $a('#cCount').textContent = crew.length;
    $a('#acList').innerHTML = crew.map(x => `<div class="arow"><b>${esc2(x.name)}</b><span class="hint">${x.role === 'boss' ? L('Boss', 'Boss') : L('Worker', 'Employé')}${x.uid === u.uid ? L(' · you', ' · vous') : ''}</span></div>`).join('') || `<p class="hint">${L('No one yet.', 'Personne pour l’instant.')}</p>`;
    const pc = $a('#crewBadge'); if (pc) { pc.textContent = pend.length ? String(pend.length) : ''; pc.hidden = !pend.length; }
  }

  function wire() {
    document.addEventListener('click', ev => {
      const t = ev.target.closest('button'); if (!t) return;
      if (t.dataset.signin) signIn(t.dataset.signin);
      else if (t.id === 'eOpen') { S.emode = 'in'; emailMode(); err('#eErr', ''); $a('#eMsg').textContent = ''; show('email'); }
      else if (t.id === 'eBack') show('welcome');
      else if (t.dataset.emode) { S.emode = t.dataset.emode; emailMode(); }
      else if (t.id === 'eShow') { const p = $a('#ePass'); p.type = p.type === 'password' ? 'text' : 'password'; t.textContent = p.type === 'password' ? L('Show', 'Afficher') : L('Hide', 'Masquer'); }
      else if (t.id === 'eGo') emailGo();
      else if (t.id === 'eForgot') emailForgot();
      else if (t.id === 'jSend') join();
      else if (t.id === 'wGo') show(null);
      else if (t.id === 'jOut' || t.id === 'aOut') F().signOut(S.auth);
      else if (t.dataset.appr) setRole(t.dataset.appr, 'worker');
      else if (t.dataset.decl) setRole(t.dataset.decl, null);
      else if (t.id === 'cNew') rotateCode();
      else if (t.dataset && t.dataset.invx) cancelInvite(t.dataset.invx);
      else if (t.id === 'aNameEdit') { S.editName = true; renderAcct(); }
      else if (t.id === 'aEmpEdit') { S.editEmp = true; renderAcct(); }
      else if (t.id === 'aEmpSave') { const v = $a('#aEmp').value.trim(); if (!v) return; S.editEmp = false; F().updateDoc(F().doc(S.db, 'companies', COMPANY, 'members', S.user.uid), { employer: v }).catch(() => toast(L('Couldn’t save. Check your connection.', 'Impossible d’enregistrer. Vérifiez le réseau.'), false)); }
      else if (t.id === 'aLeave') { S.askLeave = true; renderAcct(); }
      else if (t.id === 'aLeaveNo') { S.askLeave = false; renderAcct(); }
      else if (t.id === 'aLeaveYes') leave();
      else if (t.id === 'aDel') { S.askDel = true; renderAcct(); }
      else if (t.id === 'aDelNo') { S.askDel = false; renderAcct(); }
      else if (t.id === 'aDelYes') deleteAccount();
      else if (t.id === 'aJoin') { S.joinOpen = true; $a('#jName').value = (S.member && S.member.name) || ''; show('join'); }
      else if (t.id === 'jSolo') { st.settings.solo = true; persist(); S.joinOpen = false; show(null); renderAcct(); }
      else if (t.id === 'aNameSave') { const v = $a('#aName').value.trim(); if (v.split(/\s+/).length < 2) { toast(L('Enter your first and last name.', 'Entrez votre prénom et votre nom.'), false); return; } S.editName = false; F().updateDoc(F().doc(S.db, 'companies', COMPANY, 'members', S.user.uid), { name: v }).catch(() => toast(L('Couldn’t save. Check your connection.', 'Impossible d’enregistrer. Vérifiez le réseau.'), false)); }
      else if (t.id === 'cShare') {
        // Each share makes a new one-time code: the person who uses it joins right away (no approval), then the code stops working.
        t.disabled = true;
        makeInvite().then(code => {
          t.disabled = false; if (!code) return;
          const co = COMPANY_NAME.replace(/\.$/, '');
          const txt = `👷 Bienvenue chez ${co}!\n\nPour entrer tes heures, on utilise l’app Heures :\n\n1. Ouvre l’app :\n${WEB_LINK}\n\n2. Connecte-toi, puis entre ton code d’invitation :\n${code}\n\nCe code est juste pour toi et fonctionne une seule fois.`;
          if (!nativePost('shareExtras', { text: txt, photos: [] })) { if (navigator.share) navigator.share({ text: txt }).catch(() => {}); else copyText(txt); }
          S.lastInvite = code;
        });
      }
      else if (t.id === 'crewOpen') { $a('#crewSheet').hidden = false; S.invUsed = {}; renderInvites(); }
      else if (t.id === 'crewClose') $a('#crewSheet').hidden = true;
    });
    renderEmpChoices();
    const ea = document.getElementById('empAdmin');
    if (ea) ea.addEventListener('click', ev => {
      const t = ev.target.closest('button'); if (!t) return;
      if (t.id === 'empAdd') { const v = $a('#empNew').value.trim().replace(/\s+/g, ' '); if (!v || v.toLowerCase() === COMPANY_NAME.toLowerCase() || S.emps.some(x => x.toLowerCase() === v.toLowerCase())) return; saveEmployers([...S.emps, v]); }
      else if (t.dataset.empdel) saveEmployers(S.emps.filter(x => x !== t.dataset.empdel));
    });
    $a('#jCode').addEventListener('input', e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); });
  }

  function start() {
    if (!window.FB) return false;
    try {
      const app = F().initializeApp(CFG);
      const web = NATIVE ? {} : { popupRedirectResolver: F().browserPopupRedirectResolver };
      try { S.auth = F().initializeAuth(app, { persistence: NATIVE ? F().indexedDBLocalPersistence : [F().indexedDBLocalPersistence, F().browserLocalPersistence], ...web }); }
      catch (e) { S.auth = F().initializeAuth(app, { persistence: F().inMemoryPersistence, ...web }); }
      if (!NATIVE) { document.body.classList.add('webapp'); F().getRedirectResult(S.auth).catch(() => {}); }
      try { S.db = F().initializeFirestore(app, { localCache: F().persistentLocalCache() }); }
      catch (e) { S.db = F().initializeFirestore(app, { localCache: F().memoryLocalCache() }); }
    } catch (e) { return false; }
    S.on = true; document.body.classList.add('acct-on');
    wire(); wireHandover();
    F().onAuthStateChanged(S.auth, u => { onUser(u).catch(() => {}); });
    return true;
  }
  return { start, state: S, gate, backFields, addCoSite, removeCoSite, syncCoSites };
})();
