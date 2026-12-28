# OptiSpace v1.29.1 — Tous les écrans revus sur téléphone

**Date :** 28 décembre 2026
**Production :** https://www.optiwifi.site
**Depuis :** v1.29.0 (27/12/2026)
**PR de mise en production :** #114

Aucune migration, aucune variable d'environnement, aucune dépendance ajoutée. Aucun changement de calcul ni de droits : seulement l'affichage.

---

## 🛠️ Corrections

### Boutons
- **« Nouvelle collecte »** (accueil du collecteur) et **« Toutes les inscriptions »** (super admin) sortaient de l'écran sur téléphone.
- « Renouveler mon abonnement », « Valider le comptage » : le texte dépassait du bouton.
- Partout, deux boutons côte à côte passent l'un sous l'autre quand la place manque ; le texte reste entier.
- Le bouton pour activer ou désactiver un espace Wi-Fi n'apparaissait qu'au survol : il est maintenant visible sur téléphone.

### Textes et montants
- Super admin, liste des clients : sur téléphone, les valeurs et les boutons étaient hors de l'écran.
- Facture : le montant sortait du cadre.
- Barre du bas : « Commissions » était coupé. Onglet « Accès points de vente » : idem.
- Cartes de chiffres : l'œil ne passe plus sur l'icône, les mots ne sont plus coupés au milieu.
- Graphiques : noms des points de vente lisibles, montants courts sur l'axe (« 412,5 M »).
- Rapports : la ligne « Total » porte maintenant le nom de chaque montant sur téléphone.
- Paiement d'un forfait : « Payez avec Orange Money Côte d'Ivoire » (ou tout nom long) était coupé sur l'affiche ; les boutons « J'ai payé » et « Fermer » sont en pleine largeur.
- Super admin, fenêtre « Modifier le moyen de paiement » : elle dépassait de l'écran, bouton « Enregistrer » compris.
- Champs de recherche : textes d'exemple raccourcis, lisibles en entier.
- Icônes : plus aucune n'est écrasée par un texte long.

### Tablette et ordinateur
- Tableaux : montants, statuts et boutons ne sont plus coupés. Quand la place manque, ce sont les noms longs qui sont raccourcis (« … », nom complet au survol).
- Liste des clients : la date de création est masquée sur les écrans moyens (elle reste sur téléphone, sur grand écran et dans la fiche).
- Téléphone tourné puis redressé : les tableaux reprennent leur forme en cartes.

---

## 🗄️ Base de données
- Aucune migration.

## ⚠️ Points connus
- Sur une tablette tenue droite, les tableaux les plus larges défilent de côté dans leur cadre.
- Le site vitrine (space.optiwifi.site) est un projet à part : il n'est pas concerné par cette version.

## ✅ Vérifications
- 91 écrans ouverts dans un vrai Chromium avec des données d'exemple (noms longs, gros montants), à 320, 360, 412, 768 et 1280 px, plus texte agrandi, mode sombre, listes vides et licence expirée ou suspendue.
- Chaque bouton cliqué à 360 px ; assistants de collecte et d'échange et paiement d'un forfait parcourus étape par étape.
- Relecture visuelle par un agent UI, avant et après comparés.
- 13 tests automatiques (`npm run offline:test`), `tsc` et ESLint sans erreur, build réussi.
- Pas vérifié : un vrai téléphone et de vrais comptes.
- Sauvegarde faite avant la PR : snapshot Neon `backup-2026-12-28-v1.29.1` de la branche production (28/12/2026 00:09 UTC), sans suppression.
