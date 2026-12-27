# OptiSpace v1.29.0 — Écrans « Oups ! » quand la connexion manque

**Date :** 27 décembre 2026
**Production :** https://www.optiwifi.site
**Depuis :** v1.28.0 (25/12/2026)
**PR de mise en production :** #113

Aucune migration, aucune variable d'environnement, aucune dépendance ajoutée.

---

## ✨ Nouveautés

### Deux écrans clairs, avec « Réessayer »
- **« Pas de connexion internet »** : l'appareil n'a pas de réseau, ou son Wi-Fi n'a pas internet.
- **« OptiSpace ne répond pas »** : internet marche, c'est OptiSpace qui est en panne.
- Le dessin reprend le personnage du logo à côté d'une borne Wi-Fi ; mode clair et mode sombre, téléphone et ordinateur.
- L'écran repart tout seul quand la connexion revient. « Revenir au tableau de bord » apparaît si celui-ci est gardé sur l'appareil.

### Partout dans l'outil
- Page de connexion, mot de passe oublié, administrateur, collecteur, point de vente, super admin, application installée.
- À l'ouverture d'une page, et aussi dans une page déjà ouverte dont les données ne se chargent plus : le menu reste en place.
- Formulaires de connexion et de mot de passe : une phrase claire au lieu d'un message technique, la saisie reste à l'écran.

## 🔁 Ce qui ne change pas
- Le mode hors ligne : pages gardées, copie locale des données, saisies enregistrées puis envoyées au retour du réseau. « Oups ! » n'apparaît que s'il n'y a rien à montrer.

## 🛠️ Corrections
- Une page jamais ouverte sur l'appareil affichait, sans réseau, le tableau de bord sous le mauvais titre, ou l'erreur du navigateur.
- Pendant une panne du serveur ou de la base, l'outil renvoyait à la page de connexion et oubliait la session hors ligne.
- Une erreur d'affichage montrait une page en anglais (« This page couldn't load »).

---

## 🗄️ Base de données
- Aucune migration.
- Sauvegarde faite avant la PR : snapshot Neon `backup-2026-12-27-v1.29.0` de la branche production (27/12/2026 22:00 UTC), sans suppression.

## ⚠️ Points connus
- À la toute première visite sans réseau, rien ne peut s'afficher : la page de secours s'installe à la première ouverture réussie.
- Le site vitrine (space.optiwifi.site) est un projet à part : il n'est pas concerné par cette version.

## ✅ Vérifications
- 12 tests automatiques (`npm run offline:test`), `tsc` et ESLint sans erreur, build réussi.
- Dans un vrai Chromium, avec des données d'exemple et des pannes provoquées : les 4 comptes (administrateur, collecteur, point de vente, super admin), téléphone et ordinateur, clair et sombre.
- File hors ligne : une collecte saisie sans réseau, passage par l'écran « Oups ! », puis envoi une seule fois au retour ; une saisie faite avec la v1.28.0 est bien envoyée après la mise à jour.
