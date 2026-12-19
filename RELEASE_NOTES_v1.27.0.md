# OptiSpace v1.27.0 — Numéro WhatsApp et relance WhatsApp des clients

**Date :** 3 décembre 2026
**Production :** https://www.optiwifi.site
**Depuis :** v1.26.3 (03/12/2026)
**PR de mise en production :** #106

Aucune migration, aucune variable d'environnement.

---

## ✨ Nouveautés

### Numéro WhatsApp à l'inscription
- À la création de compte, le champ « Téléphone » devient **« Numéro WhatsApp »**. Le texte d'aide explique que nous y contacterons le client pour son compte.
- On choisit toujours le pays (drapeau), puis on saisit le numéro. Le champ en base reste le même.

### Relance des clients sur WhatsApp (back-office)
- Liste et fiche des clients : la colonne s'appelle **« WhatsApp »**. Un clic sur le numéro ouvre la conversation, au lieu de lancer un appel.
- Nouveau bouton **« Relancer sur WhatsApp »**, sous forme d'icône dans la colonne Actions de la liste et de bouton sur la fiche client.
  - Le message **le plus adapté** à la situation du client est présélectionné ; on peut en choisir un autre et **retoucher le texte**.
  - « Ouvrir WhatsApp » ouvre la conversation avec le message prêt à envoyer.
- 7 messages prédéfinis :
  - **abonnement expiré** : date, consultation seule, lien de renouvellement ;
  - **abonnement bientôt expiré** ;
  - **période d'essai** ;
  - **paiement en attente** ;
  - **premiers pas à terminer** : l'étape précise qui manque (zone, point de vente, types de tickets, allocation ou première collecte) ;
  - **inscription en attente** ;
  - **prise de nouvelles**.

---

## 🗄️ Base de données
- Aucune migration : seules des tables existantes sont lues pour connaître la progression de la mise en place.
- Sauvegarde faite avant la PR :
  - fichier `backup-prod-neon-2026-12-03T08-58-01-212Z.json` (42 tables, aucune table en baisse) ;
  - branche Neon `backup-prod-20261203-0858` (jusqu'au 02/01/2027) ; la rotation a supprimé `backup-prod-20261117-2153`.

## ⚠️ Points connus
- Les clients inscrits avant cette version ont donné un simple numéro de téléphone : le lien WhatsApp ne fonctionne que si c'est aussi leur numéro WhatsApp.
- Le message part de **ton** WhatsApp, celui de l'appareil ou de WhatsApp Web. L'envoi n'est ni automatique ni enregistré dans l'outil.

## ✅ Vérifications
- `tsc` 0 erreur ; ESLint 0 erreur sur les fichiers modifiés ; scan des secrets ; build Vercel réussi.
- En local sur la base dev :
  - formulaire d'inscription avec « Numéro WhatsApp » ;
  - liens `wa.me` de la liste des clients ;
  - message conseillé « Abonnement expiré » pour un client expiré et « Prise de nouvelles » pour un client à jour ;
  - étape manquante correcte dans « Premiers pas à terminer » ;
  - lien WhatsApp contenant le texte.
- **Production** :
  - déploiement prêt ;
  - page de connexion accessible ;
  - `/platform/clients` redirigé vers la connexion sans session ;
  - API des clients refusée sans session.
- Non vérifié : affichage connecté dans le back-office de production.
