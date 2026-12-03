# OptiSpace v1.26.3 — Total collecté masqué au point de vente

**Date :** 3 décembre 2026
**Production :** https://www.optiwifi.site
**Depuis :** v1.26.2 (17/11/2026)
**PR de mise en production :** #105

Corrections seulement : aucune migration, aucune variable d'environnement.

---

## 🔧 Corrections

### Tableau de bord du point de vente
- **3 chiffres clés** : tickets reçus, écart et commission.
- Le **total collecté** et le **total attendu** ne sont plus affichés : c'est le chiffre d'affaires de l'opérateur. Ils ne sont **plus envoyés par le serveur** non plus.
- La tuile **Écart** indique le nombre de collectes concernées (« 1 collecte avec écart sur 3 ») au lieu du montant attendu.
- Le **montant de chaque collecte reste visible** dans les listes, dans Mes collectes et dans la fiche d'un encaissement. La boutique sait ainsi combien a été collecté à chaque passage, et s'il y a eu un écart.
- Le texte de la visite guidée est mis à jour.

### Faux incident « Action refusée sur la base »
- La copie hors ligne d'un compte point de vente ne lit plus la table des demandes de licence. Cette lecture lui était interdite et déclenchait, à chaque rafraîchissement, un incident signalé à tort.
- Les droits côté serveur sont inchangés.

---

## 🗄️ Base de données
- Aucune migration.
- Sauvegarde faite avant la fusion :
  - fichier `backup-prod-neon-2026-12-03T08-31-16-708Z.json` (42 tables, 1 170 lignes) ;
  - branche Neon `backup-prod-20261203-0831` (jusqu'au 02/01/2027) ; la rotation a supprimé `backup-prod-20261117-2135`.
- Seule baisse depuis la sauvegarde précédente : `push_subscriptions` 14 → 13. Un abonnement push expiré a été supprimé automatiquement, ce qui est normal.

## ✅ Vérifications
- `tsc` 0 erreur ; ESLint 0 erreur sur les fichiers modifiés ; scan des secrets ; vérifications GitHub au vert.
- En local, sur la base dev, avec le compte « Boutique Riviera » :
  - 3 tuiles affichées ;
  - réponse de l'API sans total collecté ni total attendu ;
  - montants par collecte toujours visibles.
- **Production** :
  - déploiement prêt ;
  - page de connexion accessible ;
  - API du tableau de bord du point de vente fermée sans session.
- Non vérifié : connexion avec un compte point de vente réel en production.
