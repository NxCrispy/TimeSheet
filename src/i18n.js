/* ---------- French (automatic when the phone is in French) ---------- */
// The app is written in English; this layer translates what's on screen into French.
// LANG: settings.lang = 'fr' | 'en' | '' (auto: follow the phone's language).
const I18N = (() => {
  const D = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
  const DAYS = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const FULL = { Sunday: 'Dimanche', Monday: 'Lundi', Tuesday: 'Mardi', Wednesday: 'Mercredi', Thursday: 'Jeudi', Friday: 'Vendredi', Saturday: 'Samedi' };
  const MON = { Jan: 'janv.', Feb: 'févr.', Mar: 'mars', Apr: 'avr.', May: 'mai', Jun: 'juin', Jul: 'juil.', Aug: 'août', Sep: 'sept.', Oct: 'oct.', Nov: 'nov.', Dec: 'déc.' };
  const MONRX = 'Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec', DAYRX = 'Sun|Mon|Tue|Wed|Thu|Fri|Sat';

  // Whole strings (labels, buttons, headings, placeholders).
  const FR = {
    'Hours': 'Heures', 'Log': 'Heures', 'Bank': 'Banque', 'Summary': 'Résumé', 'Search': 'Recherche', 'Settings': 'Réglages', 'Crew': 'Équipe',
    'Banked hours': 'Heures en banque', 'Saved on this iPhone': 'Enregistré sur cet iPhone', 'Saved on this device only': 'Enregistré sur cet appareil seulement',
    'Week locked': 'Semaine verrouillée', 'Week unlocked': 'Semaine déverrouillée', 'Lock': 'Verrouiller', 'Unlock': 'Déverrouiller',
    'Add': 'Ajouter', 'Congé': 'Congé', 'Jobsite': 'Chantier', 'Jobsites': 'Chantiers', 'Examples': 'Exemples', 'Week log': 'Semaine',
    'Sun': 'Dim', 'Mon': 'Lun', 'Tue': 'Mar', 'Wed': 'Mer', 'Thu': 'Jeu', 'Fri': 'Ven', 'Sat': 'Sam',
    'Same as yesterday': 'Comme hier', 'Edit': 'Modifier', 'Done': 'OK', 'Cancel': 'Annuler', 'Close': 'Fermer', 'Delete': 'Supprimer', 'Remove': 'Retirer', 'Clear': 'Effacer',
    'Started': 'Début', 'Finished': 'Fin', 'Start': 'Début', 'More options': 'Plus d’options', 'No lunch taken': 'Pas pris de dîner', 'No break taken': 'Pas pris de pause', 'Short day: start to finish (you’re asked about lunch)': 'Journée courte : du début à la fin (on vous demande pour le dîner)', 'Morning break skipped: add 15 min': 'Pause du matin pas prise : ajouter 15 min', 'Your hours, straight to your boss.': 'Vos heures, direct à votre boss.', 'Continue with Apple': 'Continuer avec Apple', 'Continue with Google': 'Continuer avec Google', 'Your hours are saved to your account, so they’re safe if you lose your phone.': 'Vos heures sont sauvegardées dans votre compte, même si vous perdez votre téléphone.', 'Join your company': 'Rejoindre votre compagnie', 'Your first and last name': 'Votre prénom et nom', 'This is the name your boss sees.': 'C’est le nom que votre boss voit.', 'Crew code': 'Code d’équipe', 'Ask your boss for the 6-letter code.': 'Demandez le code de 6 caractères à votre boss.', 'Ask to join': 'Demander à rejoindre', 'Sign out': 'Déconnexion', 'Request sent': 'Demande envoyée', 'Waiting': 'En attente', 'Your boss needs to approve you. You can log your hours now — they’ll show up for him once you’re approved.': 'Votre boss doit vous approuver. Vous pouvez déjà entrer vos heures — il les verra une fois approuvé.', 'Start logging hours': 'Commencer à entrer mes heures', 'Crew and requests': 'Équipe et demandes', 'Close': 'Fermer', 'Send this to your workers. They enter it in the app to join.': 'Envoyez-le à vos employés. Ils l’entrent dans l’app pour rejoindre.', 'Share code': 'Partager le code', 'New code': 'Nouveau code', 'Waiting for approval': 'En attente d’approbation', 'Account': 'Compte', 'Boss tools': 'Outils du boss', 'Crew ·': 'Équipe ·', 'Everyday': 'Au quotidien', 'Pay': 'Paie', 'Billing': 'Facturation', 'Jobsite list': 'Liste des chantiers', 'Subcontractor companies': 'Compagnies sous-traitantes', 'Current jobsite': 'Chantier actuel', 'From today on': 'À partir d’aujourd’hui', 'Invites not used yet': 'Invitations pas encore utilisées', 'Invite a worker': 'Inviter un employé', 'Each invite has its own code that works only once. The worker joins right away — no approval needed.': 'Chaque invitation a son propre code, qui fonctionne une seule fois. L’employé rejoint l’équipe tout de suite — pas besoin d’approuver.', 'Last invite sent': 'Dernière invitation envoyée', 'Permanent crew code (needs your approval)': 'Code d’équipe permanent (avec votre approbation)', 'This list is shared with your whole crew: they can only pick from it.': 'Cette liste est partagée avec toute l’équipe : ils peuvent seulement choisir dedans.', 'Your boss keeps the jobsite list. Missing one? Ask your boss to add it.': 'Votre boss gère la liste des chantiers. Il en manque un? Demandez à votre boss de l’ajouter.', 'Current': 'Actuel', 'Synced': 'Synchronisé', 'Clear this day': 'Effacer cette journée', 'Not in the list? Ask your boss to add your company.': 'Pas dans la liste? Demandez à votre boss d’ajouter votre compagnie.', 'No lunch': 'Pas de dîner', '30 min lunch': 'Dîner de 30 min', 'Enter lunch times': 'Entrer les heures du dîner', 'Email': 'Courriel', 'Continue with email': 'Continuer avec un courriel', 'Sign in with email': 'Connexion par courriel', 'I have an account': 'J’ai un compte', 'New account': 'Nouveau compte', 'Password': 'Mot de passe', 'Show': 'Afficher', 'At least 6 characters.': 'Au moins 6 caractères.', 'Sign in': 'Se connecter', 'Forgot password?': 'Mot de passe oublié?', '‹ Other ways to sign in': '‹ Autres façons de se connecter', 'Hand over boss role': 'Passer le rôle de boss', 'Add a boss or hand over': 'Ajouter un boss ou passer le rôle', 'Boss role': 'Rôle de boss', 'Become the boss?': 'Devenir le boss?', 'Hold to accept': 'Maintenir pour accepter', 'Not now': 'Plus tard', 'Decline': 'Refuser', 'Log today first': 'Entrez aujourd’hui d’abord', 'Who do you work for?': 'Pour qui travaillez-vous?', 'Another company (rented to NÏVA)': 'Une autre compagnie (louée à NÏVA)', 'Company name': 'Nom de la compagnie', 'Use without a company': 'Utiliser sans compagnie', 'Just track your own hours. You can join a company later in Settings.': 'Juste pour suivre vos heures. Vous pourrez rejoindre une compagnie plus tard dans Réglages.', 'No jobsites yet.': 'Aucun chantier pour l’instant.', 'Boss view (Crew and Pay tabs)': 'Vue du boss (onglets Équipe et Paie)', 'Turn off to see the app the way a worker sees it.': 'Désactivez pour voir l’app comme un employé la voit.', 'Crew code and requests': 'Code d’équipe et demandes', 'Show demo crew (4 made-up workers, 8 weeks)': 'Afficher l’équipe démo (4 employés fictifs, 8 semaines)', 'Info & data': 'Infos et données', 'No morning break (+15 min)': 'Pas de pause du matin (+15 min)', 'pm break added': 'pause pm ajoutée', 'no pm break': 'pas de pause pm',
    '+ Add a block (split day)': '+ Ajouter un bloc (journée séparée)', 'Remove this block': 'Retirer ce bloc', 'Note': 'Note',
    'No jobsite': 'Aucun chantier', '+ New jobsite…': '+ Nouveau chantier…', 'New jobsite': 'Nouveau chantier', 'Jobsite name': 'Nom du chantier', 'Add jobsite': 'Ajouter le chantier', 'New jobsite name': 'Nom du nouveau chantier',
    'Extras': 'Extras', 'Extra': 'Extra', 'No extras this week.': 'Aucun extra cette semaine.', '+ Add extra': '+ Ajouter un extra', 'Add extra': 'Ajouter l’extra', 'Add an extra': 'Ajouter un extra', 'Edit extra': 'Modifier l’extra', 'Save changes': 'Enregistrer',
    'Day': 'Jour', 'Workers': 'Gars', 'Total': 'Total', 'Description': 'Description', 'Short description': 'Courte description', 'Send extras': 'Envoyer les extras',
    'Delete this extra?': 'Supprimer cet extra?', 'Delete this extra and its photos?': 'Supprimer cet extra et ses photos?', 'Delete this extra': 'Supprimer cet extra', 'Add photo': 'Ajouter une photo', 'Delete photo': 'Supprimer la photo', 'Photo': 'Photo',
    'Fix spelling & simplify': 'Corriger et simplifier', 'Fix wording': 'Corriger', 'Use this': 'Utiliser', 'Keep mine': 'Garder le mien', 'Fixing…': 'Correction…', 'Looks good already.': 'C’est déjà bon.',
    'Undo': 'Annuler', 'Open': 'Ouvrir', 'Usual day': 'Journée habituelle',
    'Add or use banked hours': 'Ajouter ou utiliser des heures en banque', 'Date': 'Date', 'Take from bank': 'Prendre dans la banque', 'Add to bank': 'Mettre en banque',
    'Optional, e.g. banked before the app': 'Facultatif, ex. mises en banque avant l’app', 'History': 'Historique', 'Nothing banked yet.': 'Rien en banque pour l’instant.',
    'Weeks over 40h': 'Semaines de plus de 40h', 'Fill this week with banked hours': 'Compléter la semaine avec la banque', 'Use from bank': 'Prendre dans la banque', 'Hours from the bank': 'Heures de la banque',
    'Weekly summary (French)': 'Résumé de la semaine', 'French weekly summary': 'Résumé de la semaine', 'Copy': 'Copier', 'Send': 'Envoyer', 'Send to boss': 'Envoyer au boss',
    'Jobsite, billed to, extra, date…': 'Chantier, extra, date…', 'Nothing found.': 'Rien trouvé.',
    'How hours are calculated': 'Calcul des heures', 'A day is a': 'Une journée est une', 'full day': 'journée complète', 'when it’s at least': 'quand elle dure au moins',
    'long, start to finish': 'du début à la fin', 'Full day: remove': 'Journée complète : enlever', 'for lunch': 'pour le dîner', 'Full day: add': 'Journée complète : ajouter', 'Afternoon break: add': 'Pause de l’après-midi : ajouter', 'only if it brings the day to 8 h paid (from Dec 20, 2026)': 'seulement si elle porte la journée à 8 h payées (dès le 20 déc. 2026)',
    'for the afternoon break you skip': 'pour la pause de l’après-midi pas prise', 'min': 'min', 'Back to 8h · 30 min · 15 min': 'Revenir à 8h · 30 min · 15 min',
    'Holidays (fériés)': 'Jours fériés', 'Name': 'Nom', 'Add holiday': 'Ajouter le férié', 'Current jobsite (from today on)': 'Chantier actuel (à partir d’aujourd’hui)',
    'Track km to the jobsite and back': 'Calculer les km aller-retour au chantier', 'km one way': 'km aller', 'Km log for taxes': 'Registre des km pour les impôts', 'Year': 'Année', 'Copy km log': 'Copier le registre',
    'Jobsite change history': 'Historique des changements de chantier', 'Import past weeks': 'Importer des semaines passées', 'Check': 'Vérifier', 'Import': 'Importer', 'Nothing new.': 'Rien de nouveau.',
    'Backup': 'Sauvegarde', 'Export backup': 'Exporter la sauvegarde', 'Paste a backup here': 'Collez une sauvegarde ici', 'Restore': 'Restaurer', 'Open file': 'Ouvrir un fichier',
    'Reminder': 'Rappel', 'Remind me to copy the weekly summary': 'Me rappeler d’envoyer le résumé', 'Time (Toronto)': 'Heure', 'Time to copy this week’s summary.': 'C’est le temps d’envoyer le résumé de la semaine.',
    'Language': 'Langue', 'Automatic (phone language)': 'Automatique (langue du téléphone)',
    'What time can I finish?': 'À quelle heure je peux finir?', 'Target reached': 'Objectif atteint', 'Not possible': 'Impossible',
    'Days': 'Jours', 'Quick entry': 'Entrée rapide', 'Enter hours (ex. 630-315)': 'Heures (ex. 630-315)', 'Previous week': 'Semaine précédente', 'Next week': 'Semaine suivante', 'Sections': 'Sections',
    'Week': 'Semaine', 'Bank:': 'Banque :', 'added': 'ajouté', 'used': 'utilisé', 'overtime': 'temps supp.', 'short day': 'courte journée', 'no lunch': 'sans dîner', 'two sites': 'deux chantiers', 'split': 'séparée', 'weekend': 'fin de semaine', 'check': 'à vérifier', 'extra': 'extra', 'off': 'congé', 'rain': 'pluie',
    'Unknown entry.': 'Entrée non reconnue.', 'Time out of range.': 'Heure invalide.', 'Enter how many hours.': 'Entrez le nombre d’heures.', 'Pick a date.': 'Choisissez une date.',
    'Enter hours, like 8, 7.5 or 7h30.': 'Entrez des heures, ex. 8, 7.5 ou 7h30.', 'Enter a date and a name.': 'Entrez une date et un nom.', 'Your bank is empty.': 'Votre banque est vide.', 'No week over target yet.': 'Aucune semaine au-dessus de l’objectif pour l’instant.',
    'That looks like hours, not a jobsite. Use a dash, like 630-315.': 'Ça ressemble à des heures, pas à un chantier. Mettez un tiret, ex. 630-315.',
    'Extra deleted.': 'Extra supprimé.', 'Photo added.': 'Photo ajoutée.', 'Photo deleted.': 'Photo supprimée.', 'Couldn’t add that photo.': 'Impossible d’ajouter cette photo.', 'Extras copied.': 'Extras copiés.', 'Couldn’t share.': 'Impossible de partager.',
    'Km log copied.': 'Registre copié.', 'Restored.': 'Restauré.', 'Backup copied.': 'Sauvegarde copiée.', 'Copy the text in the box.': 'Copiez le texte dans la boîte.', 'That isn’t a backup.': 'Ce n’est pas une sauvegarde.',
    'Copied. Paste it into your message.': 'Copié. Collez-le dans votre message.', 'Copied.': 'Copié.', 'Hours given back to the bank.': 'Heures remises dans la banque.', 'Removed — hours back in the bank.': 'Retiré — heures remises dans la banque.',
    'Added hours removed.': 'Heures ajoutées retirées.', 'Férié removed.': 'Férié retiré.', 'Rules back to 8h, 30 min, 15 min.': 'Règles remises à 8h, 30 min, 15 min.', 'Km tracking off.': 'Calcul des km désactivé.',
    'Km tracking on. Enter one-way km for each jobsite.': 'Calcul des km activé. Entrez les km aller pour chaque chantier.', 'No current jobsite from today.': 'Aucun chantier actuel à partir d’aujourd’hui.',
    'Jobsite change removed (logged days unchanged).': 'Changement de chantier retiré (les jours inscrits ne changent pas).', 'Text selected — copy it from the menu.': 'Texte sélectionné — copiez-le avec le menu.',
    'Updated — tap Save changes to keep it.': 'Modifié — touchez Enregistrer pour le garder.', 'Updated.': 'Modifié.', 'Couldn’t get a suggestion — try again.': 'Pas de suggestion — réessayez.',
    'Too many tries — wait a minute.': 'Trop d’essais — attendez une minute.', 'Couldn’t fix it right now.': 'Impossible de corriger pour l’instant.', 'Type a description first.': 'Écrivez d’abord une description.',
    'Not logged': 'Pas inscrit', 'Congé — pluie': 'Congé — pluie', 'Vacances': 'Vacances', 'Férié': 'Férié',
    'Short Friday: elapsed time': 'Vendredi court : temps écoulé', 'Short day: elapsed time': 'Courte journée : temps écoulé', 'short Friday (no lunch deduction)': 'vendredi court (sans dîner déduit)', 'short day, no lunch': 'courte journée, sans dîner',
    'Short day — did you take lunch? (counted without lunch until you answer)': 'Courte journée — avez-vous pris votre dîner? (compté sans dîner en attendant)',
    'Target already reached, so no lunch question — counted as elapsed time. Confirm this rule.': 'Objectif déjà atteint, donc pas de question pour le dîner — compté en temps écoulé. Confirmez cette règle.',
    'That’s a full day on a Friday (with lunch and break).': 'C’est une journée complète un vendredi (avec dîner et pause).',
    'Weekend shift isn’t in your rules — weekday rule applied.': 'Les fins de semaine ne sont pas dans vos règles — règle de semaine appliquée.',
    'Gap between blocks is unpaid, and the default 30-min lunch was still deducted. Was the gap your lunch?': 'Le trou entre les blocs n’est pas payé et le dîner de 30 min a quand même été déduit. Le trou, c’était votre dîner?',
    'Lunch times fall outside your logged blocks — only the overlap was deducted.': 'Le dîner est en dehors de vos heures — seule la partie qui chevauche a été déduite.', 'Two blocks overlap.': 'Deux blocs se chevauchent.',
    'Includes a day with an open lunch question.': 'Inclut une journée avec une question de dîner en suspens.',
    'Did you take lunch?': 'Avez-vous pris votre dîner?', 'Yes': 'Oui', 'No': 'Non',
    'Lunch': 'Dîner', 'Lunch start': 'Début du dîner', 'Lunch end': 'Fin du dîner', 'Default': 'Par défaut', 'None': 'Aucun', 'Times': 'Heures', 'Minutes': 'Minutes',
    'Afternoon break': 'Pause de l’après-midi', 'Auto': 'Auto', 'Taken': 'Prise', 'Skipped': 'Pas prise', 'Billed to': 'Facturé à', 'Label': 'Étiquette',
    'Time to send your timesheet': 'C’est le temps d’envoyer vos heures', 'in the bank': 'en banque',
    'You and your boss': 'Vous et votre boss', 'Your name': 'Votre nom', 'Team': 'Équipe', 'Goes on the file you send your boss.': 'Va sur le fichier envoyé à votre boss.',
    'Boss mode: see my crew’s hours': 'Mode boss : voir les heures de mon équipe', 'Add your name in Settings to send your week to your boss.': 'Ajoutez votre nom dans Réglages pour envoyer votre semaine au boss.',
    'Add files': 'Ajouter des fichiers', 'Export for payroll': 'Exporter pour la paie', 'Extras to bill': 'Extras à facturer', 'Crew total': 'Total de l’équipe', 'All teams': 'Toutes les équipes',
  };

  const RX = [
    [/“(.+?)” isn’t in the jobsite list\. Pick one from the list, or ask your boss to add it\./g, '« $1 » n’est pas dans la liste des chantiers. Choisissez-en un dans la liste, ou demandez à votre boss de l’ajouter.'],
    [/Jobsite (.+?) added for the whole crew\./g, 'Chantier $1 ajouté pour toute l’équipe.'], [/(.+?) removed from the crew’s jobsites\. Logged days unchanged\./g, '$1 retiré des chantiers de l’équipe. Les journées inscrites ne changent pas.'],
    [/short Friday \(no lunch deduction\)/g, 'vendredi court (dîner pas enlevé)'], [/ · short day, no lunch · /g, ' · journée courte, sans dîner · '], [/ · full day · /g, ' · journée complète · '],
    // dates: "Mon 14 Dec 2026", "Mon 14 Dec", "14 Dec"
    [new RegExp(`\\b(${DAYRX}) (\\d{1,2}) (${MONRX})( \\d{4})?\\b`, 'g'), (m, d, n, mo, y) => `${D[DAYS[d]]} ${n} ${MON[mo]}${y || ''}`],
    [new RegExp(`\\b(${DAYRX})\\b(?= \\d{2}:\\d{2})`, 'g'), (m, d) => D[DAYS[d]]],
    [new RegExp(`(split with |, )(${DAYRX})\\b`, 'g'), (m, p, d) => p + D[DAYS[d]]],
    [/\b(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)\b/g, m => FULL[m]],
    // rules / finish time
    [/^Full day: elapsed \+ (\d+) min break − lunch$/, 'Journée complète : temps écoulé + $1 min de pause − dîner'],
    [/^What time can I finish on (.+)\?$/, 'À quelle heure je peux finir le $1?'],
    [/^Start (\d\d:\d\d) on (\S+), finish at$/, (m, t, d) => `Début ${t} ${D[DAYS[d]] || d}, fin à`],
    [/^([\d.]+h) on (\S+) to reach ([\d.]+h) · /, (m, a, d, b) => `${a} ${D[DAYS[d]] || d} pour atteindre ${b} · `],
    [/^No need to work (\S+)$/, (m, d) => `Pas besoin de travailler ${D[DAYS[d]] || d}`],
    [/^The ([\d.]+h) are already reached before (\S+)\. /, (m, a, d) => `Les ${a} sont déjà atteintes avant ${D[DAYS[d]] || d}. `],
    [/^(\S+) is logged · week total ([\d.]+h) of ([\d.]+h)/, (m, d, a, b) => `${D[DAYS[d]] || d} est inscrit · total de la semaine ${a} sur ${b}`],
    [/ · \+([\d.]+h) to the bank$/, ' · +$1 en banque'],
    [/^Counts your usual day \((.+?)\) for (.+) — not logged yet\.$/, (m, t, ds) => `Compte votre journée habituelle (${t}) pour ${ds.split(', ').map(d => D[DAYS[d]] || d).join(', ')} — pas encore inscrit.`],
    [/^What time can I finish\? \((.+?), today\)$/, 'À quelle heure je peux finir? ($1, aujourd’hui)'],
    [/^What time can I finish\? \((.+)\)$/, 'À quelle heure je peux finir? ($1)'],
    [/^Start (\d\d:\d\d), finish at$/, 'Début $1, fin à'],
    [/^Can’t reach ([\d.]+h)$/, 'Impossible d’atteindre $1'],
    [/^([\d.]+h) left for (.+) — more than a day\. /, '$1 à faire pour $2 — plus d’une journée. '],
    [/^([\d.]+h) on (\S+) \(([\d.]+h) left this week, split with /, (m, a, d, b) => `${a} ${D[DAYS[d]] || d} (${b} à faire cette semaine, partagées avec `],
    [/([\d.]+h) logged so far · target ([\d.]+h)/g, '$1 inscrites · objectif $2'],
    [/([\d.]+h) to go\b/g, 'il reste $1'],
    [/ · full day\b/g, ' · journée complète'], [/ · short day, no lunch\b/g, ' · courte journée, sans dîner'],
    [/^If you take lunch:/, 'Si vous prenez un dîner :'], [/\(short day with a 30-min lunch\)/, '(courte journée avec 30 min de dîner)'],
    [/^Log (\S+) (\d\d:\d\d–\d\d:\d\d)$/, 'Inscrire $1 $2'],
    [/^You have ([\d.]+h) in the bank\. After this week is done, you can use it to fill the week\.$/, 'Vous avez $1 en banque. Une fois la semaine finie, vous pouvez l’utiliser pour la compléter.'],
    [/^No workday left to plan this week · /, 'Plus de journée à planifier cette semaine · '],
    [/ · target reached$/, ' · objectif atteint'],
    // header
    [/^target · /, 'objectif · '], [/ · to date$/, ' · à date'], [/^target reached$/, 'objectif atteint'],
    [/ \(férié week\)/g, ' (semaine avec férié)'], [/ \(vacation week\)/g, ' (semaine de vacances)'], [/ \(holiday week\)/g, ' (semaine avec férié)'],
    [/ from bank\b/g, ' de la banque'], [/^of$/, 'sur'],
    [/^(.+) de la construction$/, '$1 de la construction'],
    // day rows
    [/^Same as (.+)$/, 'Comme $1'], [/^Usual day · /, 'Journée habituelle · '],
    [/\b(\d+) workers?\b/g, '$1 gars'],
    [/ \(construction\)$/, ' (construction)'],
    [/^Total : /, 'Total : '],
    // bank
    [/^([\d.]+h) left$/, 'reste $1'], [/^Earned ([\d.]+h)/, 'Gagné $1'], [/ · added ([\d.]+h)/, ' · ajouté $1'], [/ · used ([\d.]+h)/, ' · utilisé $1'],
    [/^Added (.+)$/, 'Ajouté $1'], [/^Used (.+)$/, 'Utilisé $1'],
    [/^([\d.]+h) of ([\d.]+h)/, '$1 sur $2'], [/^of ([\d.]+h)/, 'sur $1'], [/ · week not finished\b/, ' · semaine pas finie'], [/ · not finished\b/, ' · pas finie'], [/ \+([\d.]+h) over\b/g, ' +$1 de plus'],
    [/ so far — missing ([\d.]+h)\./, ' à date — il manque $1.'], [/ Bank: ([\d.]+h)\./, ' Banque : $1.'], [/ Your bank is empty\.$/, ' Votre banque est vide.'], [/^([\d.]+h) from your bank is added to this week\. /, '$1 de votre banque est ajouté à cette semaine. '],
    [/^Give ([\d.]+h) back to the bank$/, 'Remettre $1 dans la banque'],
    [/^([\d.]+h) added to the bank\.$/, '$1 ajoutées à la banque.'], [/^([\d.]+h) taken from the bank\.$/, '$1 prises dans la banque.'],
    [/^([\d.]+h) from the bank added to this week\.$/, '$1 de la banque ajoutées à cette semaine.'],
    [/^Only ([\d.]+h) in the bank\.$/, 'Seulement $1 en banque.'], [/^This week only needs ([\d.]+h)\.$/, 'Cette semaine a besoin de seulement $1.'],
    [/ \+([\d.]+h) banked\b/g, ' +$1 en banque'],
    // summary warnings
    [/^(.+) isn’t logged yet\. Once it is, this shows what time you can finish on (.+)\. · /, '$1 n’est pas encore inscrit. Une fois fait, ceci montre à quelle heure vous pouvez finir le $2 · '], [/^Also not logged: /, 'Aussi pas inscrit : '],
    [/^Not logged: (.+)\. Log (it|them) first\.$/, 'Pas inscrit : $1. Inscrivez-le d’abord.'], [/^Not logged: /, 'Pas inscrit : '],
    [/^No km set for (.+) — add it under Settings › Jobsites\.$/, 'Pas de km pour $1 — ajoutez-les dans Réglages › Chantiers.'],
    [/^Km this week \(to jobsite and back\): /, 'Km cette semaine (aller-retour) : '], [/ · some days missing km$/, ' · des jours sans km'],
    // search
    [/^(\d+) results? ·$/, '$1 résultat(s) ·'], [/^Nothing found\. ·$/, 'Rien trouvé. ·'],
    // messages from entries
    [/^Updated (.+)\.$/, 'Modifié : $1.'], [/^Updated (.+)$/, 'Modifié : $1'], [/^Extra added \((.+)\)\.$/, 'Extra ajouté ($1).'],
    [/^Congé: (.+)\.$/, 'Congé : $1.'], [/^Congé — pluie: (.+)\.$/, 'Congé — pluie : $1.'],
    [/^(.+) saved\.$/, '$1 enregistré.'], [/^(.+) is in the future\.$/, '$1 est dans le futur.'],
    [/^No shift on (.+) to update\.$/, 'Rien d’inscrit le $1 à modifier.'], [/^Jobsite (.+) from (.+)\.$/, 'Chantier $1 à partir du $2.'],
    [/^Jobsite (.+) added\.(.*)$/, (m, a, b) => `Chantier ${a} ajouté.${b ? ' C’est votre chantier actuel.' : ''}`],
    [/^(.+) picked\.$/, '$1 choisi.'], [/^Current jobsite: (.+) \(from today; earlier days unchanged\)\.$/, 'Chantier actuel : $1 (à partir d’aujourd’hui; les jours avant ne changent pas).'],
    [/^(.+) removed from your jobsites\. Logged days unchanged\.$/, '$1 retiré de vos chantiers. Les jours inscrits ne changent pas.'],
    [/^Start (\d\d:\d\d) is very early — check it\.$/, 'Début à $1, c’est très tôt — vérifiez.'],
    [/^Finish (\d\d:\d\d) is not after start (\d\d:\d\d)\.$/, 'La fin $1 n’est pas après le début $2.'],
    [/^Can’t read start “(.*)”\. Try 630, 6\.30 or 6h30\.$/, 'Début « $1 » illisible. Essayez 630, 6.30 ou 6h30.'],
    [/^Can’t read finish “(.*)”\. Try 315, 3\.15 or 15h15\.$/, 'Fin « $1 » illisible. Essayez 315, 3.15 ou 15h15.'],
    [/^Ignored: “(.*)”$/, 'Ignoré : « $1 »'], [/^Lunch: /, 'Dîner : '],
    [/^Rules: full day (.+)\+, lunch (\d+) min, break (\d+) min\. All weeks recalculated\.$/, 'Règles : journée complète $1+, dîner $2 min, pause $3 min. Toutes les semaines recalculées.'],
    [/^(.+): (.+) km one way\.$/, '$1 : $2 km aller.'], [/^Férié added: (.+)\.$/, 'Férié ajouté : $1.'],
    [/^Imported (\d+) days? and (\d+) extras?\.$/, '$1 jour(s) et $2 extra(s) importés.'],
    [/^(\d+) weeks? · (\d+) new days? · /, '$1 semaine(s) · $2 nouveau(x) jour(s) · '], [/(\d+) already in the app \(kept\) · /, '$1 déjà dans l’app (gardés) · '], [/(\d+) extras?$/, '$1 extra(s)'],
    [/^All (\d+) weekly totals match your rules\.$/, 'Les $1 totaux de semaine respectent vos règles.'],
    [/^(.+): your total ([\d.]+h), the app gets ([\d.]+h)\.$/, '$1 : votre total $2, l’app calcule $3.'],
    [/^Backup restored: (\d+) days?\.$/, 'Sauvegarde restaurée : $1 jour(s).'], [/^(\d+) photos added\.$/, '$1 photos ajoutées.'],
    [/^Current \((.+)\)$/, 'Actuel ($1)'], [/ — from (.+)$/, ' — à partir du $1'], [/^· current$/, '· actuel'],
    [/^(\d{4}): ([\d.]+) km over (\d+) days?/, '$1 : $2 km sur $3 jour(s)'], [/ · (\d+) days? missing km$/, ' · $1 jour(s) sans km'],
    [/^Time to copy this week’s summary\.$/, 'C’est le temps d’envoyer le résumé de la semaine.'],
    [/^(.+) is locked — unlock it first\.$/, '$1 est verrouillée — déverrouillez-la d’abord.'],
    [/^Copied from (.+) — tap Save to keep it\.$/, 'Copié de $1 — touchez OK pour le garder.'],
    [/^(\d+) days? (?:has|have) an open lunch question — the total may change\.$/, '$1 jour(s) avec une question de dîner — le total peut changer.'],
    [/^(\d+) days? uses? a rule you haven’t confirmed — see the week log\.$/, '$1 jour(s) avec une règle pas confirmée — voir la semaine.'],
    [/^That’s past midnight — target can’t be reached today\.$/, 'Ça passe minuit — l’objectif ne peut pas être atteint aujourd’hui.'],
    [/^Can’t read the month in “(.*)”\.$/, 'Mois illisible dans « $1 ».'], [/^(.+): that date is a (.+)\.$/, '$1 : cette date est un $2.'],
    [/^Skipped “(.*)” — couldn’t read it\.$/, 'Ignoré « $1 » — illisible.'], [/^Skipped “(.*)”\.$/, 'Ignoré « $1 ».'],
    [/^No worker count in “(.*)”\.$/, 'Nombre de gars manquant dans « $1 ».'], [/^Extra without a date: “(.*)”\.$/, 'Extra sans date : « $1 ».'],
    [/^(.+): no times found\.$/, '$1 : aucune heure trouvée.'], [/^(.+): logged ([\d.]+h), the rules give ([\d.]+h)\.$/, '$1 : inscrit $2, les règles donnent $3.'],
    [/^Add your name first, then send\.$/, 'Ajoutez d’abord votre nom, puis envoyez.'], [/^File saved\. Send it to your boss with the summary\.$/, 'Fichier enregistré. Envoyez-le au boss avec le résumé.'],
    [/^File removed for this week\.$/, 'Fichier retiré pour cette semaine.'], [/^(.+) moved to (.+)\.$/, '$1 déplacé dans $2.'], [/^No files for this week yet\.$/, 'Aucun fichier pour cette semaine.'],
    [/^That file has no worker name\./, 'Ce fichier n’a pas de nom. Demandez au gars d’ajouter son nom dans Réglages.'], [/^That file isn’t an Heures week file\.$/, 'Ce n’est pas un fichier de semaine Heures.'],
    [/^That looks like hours/, 'Ça ressemble à des heures, pas à un chantier. Mettez un tiret, ex. 630-315.'],
  ];

  function tr(s) {
    if (!s || !/[A-Za-z]/.test(s)) return s;
    const lead = s.match(/^\s*/)[0], trail = s.match(/\s*$/)[0], core = s.slice(lead.length, s.length - trail.length);
    if (Object.prototype.hasOwnProperty.call(FR, core)) return lead + FR[core] + trail;
    let out = core;
    for (const [rx, rep] of RX) out = out.replace(rx, rep);
    return lead + out + trail;
  }
  const SKIP = 'script,style,textarea,[data-noi18n],.exd,#sum,#kmLogTxt';
  const ATTRS = ['placeholder', 'aria-label', 'title'];
  function node(n) {
    if (n.nodeType === 3) { const p = n.parentElement; if (!p || p.closest(SKIP)) return; const v = tr(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; return; }
    if (n.nodeType !== 1 || n.closest(SKIP)) return;
    for (const a of ATTRS) { const v = n.getAttribute(a); if (v) { const t = tr(v); if (t !== v) n.setAttribute(a, t); } }
    for (const c of n.childNodes) node(c);
  }
  let on = false;
  function start() {
    on = true; document.documentElement.lang = 'fr';
    node(document.body); document.title = tr(document.title);
    new MutationObserver(ms => { for (const m of ms) { if (m.type === 'characterData') node(m.target); else if (m.type === 'attributes') node(m.target); else m.addedNodes.forEach(node); } })
      .observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  const phoneFr = () => { try { return /^fr\b/i.test(navigator.language || '') || (navigator.languages || []).slice(0, 1).some(l => /^fr\b/i.test(l)); } catch (e) { return false; } };
  return { tr, start, phoneFr, get on() { return on; } };
})();
