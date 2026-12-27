# Écrans de secours OptiSpace

Ce qu'OptiSpace montre quand une page ne peut pas s'ouvrir ou charger ses données. Toujours le même modèle : un dessin, « Oups ! », d'où vient le problème, quoi faire, **Réessayer**.

| Écran | Quand | Conseil |
|---|---|---|
| Pas de connexion internet | l'appareil n'atteint ni OptiSpace, ni une autre adresse | vérifier son réseau |
| OptiSpace ne répond pas | internet marche, mais OptiSpace est injoignable, en panne d'hébergement, ou ne peut pas vérifier la session | attendre |
| Cette page ne s'ouvre pas | OptiSpace répond, seule cette page échoue | réessayer |

**Le mode hors ligne passe toujours avant** : une page ou une donnée gardée sur l'appareil s'affiche comme d'habitude. « Oups ! » ne vient que s'il n'y a rien à montrer.

## Où l'écran apparaît

| Situation | Fichier |
|---|---|
| Une page ne s'ouvre pas et n'a pas de copie | `public/sw.js` montre `public/hors-connexion.html` (tous les comptes, connexion comprise) |
| Une page s'ouvre mais plante (morceau de code absent, erreur) | `error.tsx` de `src/app/`, `(dashboard)/` et `platform/` ; `global-error.tsx` |
| Une page déjà ouverte ne peut pas charger ses données, sans copie | `components/data-guard.tsx`, autour du contenu, menu gardé |
| L'espace s'ouvre pendant une panne du serveur ou de la base | `components/opening-outage.tsx` (avant : renvoi à la connexion) |
| Un formulaire de connexion ou de mot de passe part sans réseau | `send.ts` : une phrase dans le formulaire, la saisie reste |

## Organisation

- `texts.ts`, `art.ts` : textes et dessins, communs à tous les écrans. Les dessins (le personnage du logo et une borne Wi-Fi) sont du texte, pas des fichiers : ils s'affichent sans réseau.
- `diagnose.ts` : d'où vient le problème ? Demande `/api/ping`, puis une adresse de l'hébergeur. `navigator.onLine` seul se trompe : il dit « en ligne » sur une borne sans internet.
- `data.ts` : pour chaque page, la donnée sans laquelle elle n'a rien à montrer. **Une nouvelle page s'ajoute ici.**
- `components/outage-panel.tsx` : l'écran lui-même. « Réessayer » vérifie, puis relance la page ; il repart tout seul quand la connexion revient. « Revenir au tableau de bord » n'apparaît que si celui-ci est gardé sur l'appareil.
- `page.ts` → `public/hors-connexion.html` : page de secours complète dans un seul fichier.

## Règles

- Après tout changement de texte, de dessin ou de `page.ts` : `npm run offline:page`, puis enregistrer `public/hors-connexion.html` et `public/sw.js`. `npm run offline:test` échoue sinon.
- La page de secours vit dans le cache `secours-optispace-…`, pas `optispace-…` : la déconnexion efface tout ce qui commence par `optispace-`. Elle ne contient aucune donnée.
- La file des saisies hors ligne (`src/lib/offline/`) n'est jamais touchée d'ici. Avant un rechargement, `isSyncing()` attend la fin d'un envoi en cours.
- Pendant une panne d'hébergement (502, 503, 504), une lecture utilise la copie locale ; une écriture est refusée avec un message, jamais mise en attente : elle a pu arriver.

## Limites

- Sans réseau à la toute première visite, rien ne peut s'afficher : la page de secours s'installe à la première ouverture réussie. Même chose en fenêtre privée ou après avoir vidé les données du navigateur.
- Le navigateur peut refuser les service workers (liens ouverts dans certaines applications) : on y voit alors son message habituel.
- Une réponse qui n'arrive jamais (réseau très lent) reste sur le chargement du navigateur.
