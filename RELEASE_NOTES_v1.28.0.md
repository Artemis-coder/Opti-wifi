# OptiSpace v1.28.0 — Ouverture plus rapide de l'application

**Date :** 25 décembre 2026
**Production :** https://www.optiwifi.site
**Depuis :** v1.27.0 (03/12/2026)
**PR de mise en production :** #111

Aucune migration, aucune variable d'environnement.

---

## ⚡ Améliorations

### Démarrage en un seul appel
- Un nouvel appel `/api/auth/bootstrap` renvoie en une fois la session, le profil, la licence et l'état du guide de démarrage.
- Avant : session, profil puis session de nouveau, en série, et 7 lectures pour le guide.
- Si le réseau ou le serveur ne répond pas, l'application reprend l'ancien chemin.

### Guide de démarrage calculé une seule fois
- Une seule progression partagée, calculée côté serveur (`/api/onboarding`).
- Elle n'est plus recalculée à chaque écran : seulement après une modification ou au retour sur l'onglet, au plus une fois par minute.

### Session lue une seule fois par appel
- Le statut de super admin est lu dans la même requête que le compte : une lecture au lieu de deux sur chaque appel à l'API.

### Copie hors ligne plus légère
- Toutes les tables en un seul appel groupé (`/api/db`, lectures seules) ; les tables inchangées ne sont plus renvoyées.
- Première copie 6 s après l'ouverture, sans appel de session en plus ; écrans hors ligne gardés au plus toutes les 12 h.
- Les modifications faites hors ligne pendant une mise à jour de la copie restent visibles (file d'attente relue après le téléchargement, point relevé par la revue Vercel Agent de la PR #111).

### Page plus légère
- Le graphique du tableau de bord, le guide, PostHog et l'envoi d'erreurs se chargent à part, plus dans le premier chargement.
- Un seul test de connexion pour toute l'application au lieu de trois.

**Effet attendu :** à l'ouverture, un compte administrateur passe d'environ 39 appels à environ 4 (compté dans le code, pas encore mesuré).

---

## 🗄️ Base de données
- Aucune migration.
- Sauvegarde faite avant la PR : snapshot Neon `backup-2026-12-25-v1.28.0` de la branche production (25/12/2026 01:14 UTC), sans branche en plus ni suppression.

## ⚠️ Points connus
- Pendant le chargement, le tableau de bord affiche des zéros en transparence (comportement déjà présent avant cette version).
- Comptes non testés sur develop : point de vente, super admin ; aucun compte collecteur dans la base.

## ✅ Vérifications
- Build Vercel de develop réussi (dev.optiwifi.site).
- Sur develop, avec une copie de la production du 25/12/2026 (abonnements aux notifications push retirés de la copie) :
  - compte administrateur : connexion, tableau de bord complet (chiffres, graphique, derniers encaissements), écrans Points de vente et Collectes, rechargement de la page.
- Sans session : `/api/auth/bootstrap` renvoie `{user: null}`, `/api/onboarding` et `/api/db` refusés.
