# Guide utilisateur — ERP Éco-Formation

Guide d'utilisation de l'application de gestion de l'organisme de formation en éco-conception. Ce document s'adresse aux **utilisateurs** (administration, formateurs, assistants) et décrit chaque écran, les statuts possibles et les bonnes pratiques. Les aspects techniques (installation, architecture, API) sont traités dans `app/README.md`, `ARCHITECTURE.md` et `API.md`.

---

## Sommaire

1. [Connexion et premiers pas](#1-connexion-et-premiers-pas)
2. [Tableau de bord](#2-tableau-de-bord)
3. [Recherche globale](#3-recherche-globale)
4. [Étudiants](#4-etudiants)
5. [Entreprises](#5-entreprises)
6. [Formations](#6-formations)
7. [Sessions de formation](#7-sessions-de-formation)
8. [Listes d'attente](#8-listes-dattente)
9. [Inscriptions](#9-inscriptions)
10. [Financements et financeurs](#10-financements-et-financeurs)
11. [Commandes (ThriveCart)](#11-commandes-thrivecart)
12. [Questionnaires](#12-questionnaires)
13. [Questionnaires de formation](#13-questionnaires-de-formation)
14. [Documents et signatures](#14-documents-et-signatures)
15. [Emails](#15-emails)
16. [Communications (Mattermost)](#16-communications-mattermost)
17. [Automatisations, webhooks et tâches](#17-automatisations-webhooks-et-taches)
18. [Qualité (démarche Qualiopi)](#18-qualite-demarche-qualiopi)
19. [Notifications](#19-notifications)
20. [Administration (utilisateurs, rôles, audit)](#20-administration-utilisateurs-roles-audit)
21. [Annexe — tableau des statuts](#21-annexe--tableau-des-statuts)

---

## 1. Connexion et premiers pas

### 1.1 Première connexion (compte administrateur)

Au premier démarrage de l'application, aucun compte n'existe : la page « Bienvenue sur l'ERP Éco-Formation » s'affiche. Créez le compte administrateur (nom, email, mot de passe) via l'assistant de configuration. Une fois ce compte créé, vous êtes redirigé vers la page de connexion.

### 1.2 Connexion

- **Identifiant** : adresse email.
- **Mot de passe** : celui défini lors de la création du compte.
- Option « Se connecter avec Authentik » : si la connexion unique (SSO) via Authentik est configurée, ce bouton permet de s'authentifier par ce biais.

### 1.3 Mot de passe oublié

1. Cliquez sur « Mot de passe oublié ? » sur la page de connexion.
2. Saisissez votre adresse email : un lien de réinitialisation vous est envoyé.
3. Ouvrez le lien reçu, choisissez un nouveau mot de passe puis connectez-vous.

### 1.4 Rôles et permissions

Chaque utilisateur a un **rôle** qui détermine les écrans et actions accessibles :

| Rôle | Description |
|---|---|
| **Admin** | Accès complet : gestion des utilisateurs, rôles, permissions, audit. |
| **Assistant** | Gestion administrative courante (étudiants, inscriptions, dossiers…). |
| **Formateur** | Suivi pédagogique des sessions et inscriptions. |
| **Étudiant** | Accès limité (réponses aux questionnaires, consultation). |

Les permissions sont **pilotées par la base de données** : l'administrateur peut les affiner sur l'écran **Administration → Permissions** (voir §20). Les menus masqués correspondent aux permissions non accordées à votre rôle.

---

## 2. Tableau de bord

L'écran d'accueil (`/`) donne une vue d'ensemble de l'activité :

- **Indicateurs** : nombre d'étudiants, de formations actives, de sessions (dont le nombre de sessions ouvertes).
- **Actions à effectuer** : dossiers incomplets, commandes à rapprocher, questionnaires à envoyer, documents à signer.
- **Financements** : synthèse des dossiers OPCO acceptés / en attente et des dossiers CPF en cours (montants associés).
- **Sessions à venir** : les 5 prochaines sessions programmées avec leur statut.

Le bandeau supérieur affiche la **recherche globale** (voir §3) et un sélecteur de **période** (année).

---

## 3. Recherche globale

La barre de recherche dans le bandeau supérieur interroge en une seule fois :

- les **étudiants** (nom, prénom, email, ville) ;
- les **formations** (nom, référence) ;
- les **sessions** (nom ou formation associée) ;
- les **entreprises** (nom, SIRET).

Les résultats sont regroupés par type (20 résultats max par catégorie). Un clic sur un résultat ouvre la fiche correspondante.

---

## 4. Étudiants

### 4.1 Liste (`/students`)

- Affichage paginé (25 étudiants par page).
- Colonnes : nom/prénom, email, entreprise, dernière formation, **statut administratif**.
- Boutons d'action : **Doublons** (voir §4.4), **Exporter CSV**, **+ Nouvel étudiant**.

### 4.2 Fiche étudiant (`/students/[id]`)

La fiche regroupe plusieurs onglets : **Vue générale**, **Inscriptions**, **Financements**, **Paiements**, **Documents**.

- **Coordonnées** : nom, email, téléphone, adresse.
- **Entreprise** : entreprise rattachée, SIRET, poste occupé.
- **Notes internes** : commentaires de suivi (texte libre).
- **Inscription** : formation la plus récente et son statut administratif.
- **Paiements** : historique des paiements de l'étudiant.
- Actions : **Modifier**, **Archiver / Restaurer** (l'archivage retire l'étudiant des listes actives sans le supprimer).

### 4.3 Création / modification

Le formulaire « Nouvel étudiant » permet de saisir les informations d'identité, de contact, d'adresse, l'entreprise (existante ou nouvelle), le poste et des notes internes. Certains champs (entreprise, poste) peuvent être laissés vides et complétés plus tard.

### 4.4 Détection des doublons

L'écran **Doublons** (`/students/duplicates`) propose de regrouper les étudiants enregistrés plusieurs fois (mêmes nom/email). Vérifiez les correspondances proposées et **fusionnez** les fiches pour conserver un seul profil complet. Après fusion, les inscriptions, paiements et documents sont rattachés à la fiche conservée.

---

## 5. Entreprises

L'écran **Entreprises** (`/companies`) liste les fiches clients : nom, SIRET, ville, contact (email/téléphone), nombre d'étudiants rattachés et statut (Active / Archivée).

- **+ Nouvelle entreprise** : crée une fiche (nom, SIRET, adresse, contact).
- La fiche entreprise (`/companies/[id]`) détaille les informations et liste les étudiants rattachés.
- Une entreprise peut être **archivée** / **restaurée**.

---

## 6. Formations

L'écran **Formations** (`/trainings`) présente le catalogue :

| Colonne | Description |
|---|---|
| Nom | Libellé de la formation |
| Réf | Référence interne (ex. `ECODESIGN-BASE`) |
| Durée | En heures |
| Prix | Tarif en euros |
| Version | Numéro de version du programme (le catalogue est **versionné**) |
| Statut | Active / Inactive / Archivée |

- **+ Nouvelle formation** : nom, référence, durée, prix, statut actif.
- La fiche d'édition (`/trainings/[id]/edit`) permet de modifier le programme ; chaque modification incrémente la **version** (traçabilité Qualiopi).

---

## 7. Sessions de formation

### 7.1 Liste (`/sessions`)

Les sessions programmées avec : session (nom ou date), formation, début, fin, capacité (inscrits / places) et **statut**. Les sessions annulées sont masquées par défaut.

### 7.2 Calendrier (`/sessions/calendar`)

Vue mensuelle (lundi → dimanche) des sessions. Naviguez entre les mois, cliquez sur une session pour l'ouvrir. La légende en bas rappelle la signification des statuts.

### 7.3 Fiche session (`/sessions/[id]`)

- **Formation** associée (nom + référence).
- **Statut** de la session.
- **Détails** : début, fin, capacité (inscrits / places), notes.
- Actions :
  - **Exporter participants** : télécharge la liste des inscrits (CSV).
  - **Annuler la session** / **Réactiver** : annule ou relance une session.

### 7.4 Statuts d'une session

| Statut | Signification |
|---|---|
| Préparation | Session créée, pas encore ouverte aux inscriptions |
| Ouverte | Inscriptions en cours |
| Complète | Capacité atteinte |
| En cours | Formation en train de se dérouler |
| Terminée | Session achevée |
| Annulée | Session annulée |

---

## 8. Listes d'attente

Les listes d'attente (`/waitlists`) gèrent les étudiants en attente d'une place sur une session complète.

- **+ Ajouter un étudiant** : crée une entrée avec une **position** calculée.
- **Fiche d'attente** (`/waitlists/[id]`) :
  - Session et étudiant concernés.
  - **Position** dans la file.
  - Actions selon le statut :
    - *En attente* → **Proposer une place** ou **Annuler la demande** ;
    - *Proposée* → **Accepter la place** ou **Refuser la place** ;
    - **Retirer de la liste** : supprime l'entrée.
  - Rappel du profil de l'étudiant (email, téléphone, poste).

### Statuts d'une entrée

| Statut | Signification |
|---|---|
| En attente | Étudiant dans la file |
| Proposée | Une place lui a été proposée |
| Acceptée | La place a été acceptée (passage en inscription conseillé) |
| Refusée | La place a été refusée |
| Annulée | Demande annulée |

---

## 9. Inscriptions

L'écran **Inscriptions** (`/enrollments`) centralise le suivi des inscriptions avec **trois statuts distincts et indépendants** :

| Statut | Domaine | Valeurs |
|---|---|---|
| **Admin** | administratif (dossier) | Reçu, Incomplet, Att. financement, Validé, En cours, Terminé, Annulé |
| **Pédago** | pédagogique (formation) | NC, En cours, Terminé, Abandon |
| **Financier** | paiement | Impayé, Partiel, Payé |

### Fiche inscription (`/enrollments/[id]`)

- **Étudiant** et **Formation / Session** associés.
- **Statuts** administratif, pédagogique et financier (3 badges).
- **Paiements** : tableau des paiements enregistrés avec **Attendu / Payé / Reste** à régler.
  - **Enregistrer un paiement manuel** : montant, date, mode (Virement, Carte, ThriveCart, CPF, Chèque, Autre), référence et commentaire.
- Actions : **Annuler l'inscription** / **Réactiver**.

> Le passage « En attente financement » est typiquement lié à un **dossier OPCO** (voir §10).

---

## 10. Financements et financeurs

### 10.1 Dossiers OPCO (`/funding`)

Suivi des **dossiers de financement** (OPCO, CPF, entreprise, privé) :

| Colonne | Description |
|---|---|
| Réf | Référence du dossier |
| Étudiant | Étudiant concerné |
| OPCO | Organisme financeur |
| Demandé / Accepté | Montants demandé et accepté |
| Statut | Cycle de vie du dossier |
| Encaissé | Montant réellement reçu |

**Fiche dossier** (`/funding/[id]`) : inscription, financement (type + organisme), montants (demandé, accepté, encaissé), dates clés (demande, acceptation, facture, encaissement) et commentaires. Actions : **Annuler le dossier** / **Réactiver**.

### 10.2 Financeurs (`/funders`)

Répertoire des **organismes financeurs** (OPCO, CPF, entreprises, privé) : nom, type, référence, nombre de dossiers et statut. **+ Nouvel organisme** permet de créer une fiche financeur.

### Statuts d'un dossier OPCO

| Statut | Signification |
|---|---|
| À créer | Dossier à constituer |
| En préparation | Dossier en cours de constitution |
| Envoyé | Dossier transmis à l'organisme |
| En attente | Dossier examiné par l'organisme |
| Accepté | Financement accordé |
| Refusé | Financement refusé |
| Annulé | Dossier annulé |

---

## 11. Commandes (ThriveCart)

L'écran **Commandes** (`/billing/orders`) synchronise les ventes en ligne passées via **ThriveCart** (boutique). Il remplace le module de facturation manuelle.

### 11.1 Indicateurs

- **Encaissé** (total payé), **Remboursé**, **En attente** (commandes PENDING / FAILED), **Nombre de commandes**.

### 11.2 Synchronisation

- Le bouton **Synchroniser** déclenche une **synchronisation manuelle** des transactions ThriveCart (import des commandes et remboursements).
- Le sous-titre indique la date de la **dernière synchronisation**.
- L'import des commandes peut également se faire automatiquement via le **webhook ThriveCart** (voir §17).

### 11.3 Rapprochement des commandes

Chaque commande doit être **rapprochée** d'un étudiant :

- **Rapproché** : la commande est liée à une fiche étudiant.
- **Non rapproché** : à associer. Ouvrez la commande et recherchez l'étudiant pour établir le lien (nécessaire pour le suivi et la facturation).

### 11.4 Fiche commande (`/billing/orders/[id]`)

- **Commande** : référence externe, produit, montant, devise, payeur, date, processeur, référence.
- **Rapprochement étudiant** : étudiant lié ou formulaire d'association.
- **Facture importée** : PDF reçu du client, importable puis téléchargeable.
- **Paiements** (total payé) et **Remboursements** (total remboursé) associés.

### Statuts d'une commande

| Statut | Signification |
|---|---|
| Payé | Paiement reçu |
| Partiellement remboursé | Une partie du montant a été remboursée |
| Remboursé | Montant intégralement remboursé |
| En attente | Paiement en attente |
| Échoué | Paiement échoué |
| Annulé | Commande annulée |

---

## 12. Questionnaires

Les **questionnaires** (`/questionnaires`) permettent de collecter des retours des étudiants (satisfaction, positionnement, etc.) par lien sécurisé.

### 12.1 Créer un questionnaire

**+ Nouveau questionnaire** : nom, description et **questions**. Types de questions disponibles :

| Type | Rendu |
|---|---|
| Texte libre | Zone de saisie libre |
| Réponse courte | Champ texte court |
| Choix unique | Liste d'options (une réponse) |
| Choix multiple | Liste d'options (plusieurs réponses) |
| Oui / Non | Réponse binaire |
| Note ★ | Attribution d'une note |
| Échelle de satisfaction | Échelle de satisfaction |
| Échelle numérique | Échelle numérique |

Chaque question peut être **obligatoire**. Les questions à choix (unique ou multiple) se saisissent avec **une option par ligne**.

### 12.2 Versionnement

Chaque questionnaire possède des **versions** : une modification du contenu incrémente la version (`v1`, `v2`, …) sans perdre les réponses déjà collectées sur l'ancienne version (traçabilité Qualiopi).

### 12.3 Envoi et suivi

- **Envoyer aux étudiants** : cochez les étudiants destinataires et envoyez-leur un **lien sécurisé** (jeton individuel).
- **Réponses** : tableau par étudiant avec statut, dates d'envoi/consultation/complétion et le lien de réponse.
- **Taux de réponse** : pourcentage de questionnaires complétés.
- Actions : **Modifier**, **Archiver / Réactiver**.

### Statuts d'une réponse

| Statut | Signification |
|---|---|
| À envoyer | Non envoyé |
| Envoyé | Lien transmis |
| Vu | Lien consulté |
| Complété | Réponse enregistrée |
| Expiré | Lien arrivé à expiration |

---

## 13. Questionnaires de formation

L'écran **Questionnaires formation** (`/surveys`) **associe un questionnaire à une formation pour un déclencheur donné**. Exemple : « envoyer le questionnaire de satisfaction à chaud 2 jours après la fin de la formation X ».

### Déclencheurs disponibles

| Déclencheur | Usage |
|---|---|
| Positionnement | Avant le début de la formation |
| Évaluation des acquis | En fin de formation |
| Satisfaction à chaud | Peu après la fin de la formation |
| Satisfaction à froid | Plusieurs semaines après |
| Évaluation du formateur | Évaluation de l'intervenant |
| Évaluation de l'organisation | Évaluation logistique / organisation |
| Analyse des besoins | En amont, pour identifier les besoins |

Actions : **Modifier** l'association ou **Supprimer** la ligne.

---

## 14. Documents et signatures

### 14.1 Modèles (`/documents/templates`)

Les documents sont générés à partir de **modèles** à variables. Types de documents :

| Type | Exemple |
|---|---|
| Convention | Convention de formation |
| Contrat | Contrat d'inscription |
| Convocation | Convocation à la formation |
| Programme | Programme pédagogique |
| Feuille de présence | Feuille d'émargement |
| Attestation | Attestation de formation |
| Certificat de réalisation | Certificat de réalisation |

### 14.2 Génération (`/documents/generate`)

1. Choisissez un **modèle**.
2. Sélectionnez un **étudiant** (optionnel).
3. Cliquez sur **Générer** : le document est créé avec les variables remplies à partir des données de l'application.

### 14.3 Fiche document (`/documents/[id]`)

- **Type**, **modèle** utilisé, **étudiant** concerné et **statut**.
- **Télécharger** le document (PDF).
- **Envoyer pour signature** : saisissez l'**email du signataire** puis « Envoyer pour signature » — la demande de signature (Documenso) est transmise à l'adresse indiquée.
- **Statuts de signature** : En attente, Envoyé, Signé, Refusé, Expiré.
- Actions : **Archiver** / **Restaurer** selon le statut.

### Statuts d'un document

| Statut | Signification |
|---|---|
| Généré | Document produit, non envoyé |
| À signer | En attente de signature |
| ✓ Signé | Toutes les signatures obtenues |
| Archivé | Document archivé |
| Erreur | Échec de génération ou de signature |

---

## 15. Emails

L'écran **Emails** (`/emails`) gère les **modèles d'email** et le **journal des envois**.

### 15.1 Modèles (`/emails`)

- **+ Nouveau modèle** : nom, objet, **variables** (ex. `{{etudiant}}`, `{{formation}}`) et contenu.
- Le tableau indique le nombre de **variables** et d'**envois** par modèle, ainsi que son statut (Actif / Archivé).
- Un modèle peut être **archivé** (conservé pour l'historique, plus utilisé).

### 15.2 Journal des envois

Les **20 derniers envois** sont listés avec : date, destinataire, objet, modèle et **statut de livraison** :

| Statut | Signification |
|---|---|
| En attente | Dans la file d'envoi |
| Envoyé | Transmis au fournisseur d'email |
| Délivré | Remis dans la boîte du destinataire |
| Rejeté | Email refusé (adresse invalide…) |
| Ouvert | Email ouvert par le destinataire |
| Cliqué | Lien cliqué par le destinataire |
| Échec | Envoi en échec |

> Les statuts de livraison (délivré, rejeté, ouvert, cliqué) sont mis à jour automatiquement via le **webhook Resend** (voir §17). Sans configuration du fournisseur, les envois sont **simulés** (statut « Envoyé » enregistré) — voir la note en bas d'écran.

---

## 16. Communications (Mattermost)

L'écran **Communications** (`/communications`) référence les **canaux de discussion Mattermost** liés à l'organisme (message privé, canal étudiant, canal formation, canal session).

- **+ Nouvelle référence** : nom, type, **lien Mattermost** et rattachement (étudiant, formation, session ou inscription).
- La liste indique la **référence**, le **type**, l'élément **lié** et un lien « Ouvrir dans Mattermost ↗ ».
- Il s'agit de **références uniquement** (nom + URL) : le contenu des discussions n'est pas dupliqué dans l'application, et aucune API Mattermost n'est utilisée en V1.

---

## 17. Automatisations, webhooks et tâches

### 17.1 Intégrations (`/automations`)

L'écran **Intégrations & Automatisations** liste les **connecteurs** configurés (ex. ThriveCart, Resend, Documenso, webhooks sortants) :

| Colonne | Description |
|---|---|
| Connecteur | Nom de l'intégration |
| Statut | ● Actif / ○ Inactif |
| Dernière sync | Date/heure de la dernière synchronisation |
| Config | **Gérer** ou **Activer** l'intégration |

**Nouvelle intégration** : nom, fournisseur et configuration (clé API / URL). Un connecteur peut être activé/désactivé sans être supprimé.

### 17.2 Événements récents

La partie basse affiche les **10 derniers événements** reçus des intégrations avec leur statut :

| Statut | Signification |
|---|---|
| Reçu | Événement entrant reçu |
| ✓ Traité | Traité avec succès |
| ⚠ Échec | Erreur de traitement |
| Ignoré | Événement volontairement ignoré |

### 17.3 Tentatives de webhook (`/automations/deliveries`)

Historique des **livraisons sortantes** (envois d'événements vers des URL externes) : date, événement, URL cible, statut, nombre de tentatives et erreur éventuelle. Bouton **Simuler un envoi** pour tester un scénario (simulations incluses en V1).

### 17.4 File de tâches (`/automations/tasks`)

Les **tâches asynchrones planifiées** (envois différés, relances, synchronisations) sont visibles avec : date, type, statut, tentatives, prochaine exécution et erreur éventuelle. Bouton **Créer une tâche** pour planifier une tâche manuellement (simulations incluses).

### Statuts d'une tâche

| Statut | Signification |
|---|---|
| En attente | Tâche planifiée, pas encore exécutée |
| En cours | Tâche en cours d'exécution |
| ✓ Terminé | Tâche exécutée avec succès |
| ⚠ Échec | Échec d'exécution (nouvelle tentative prévue) |
| ✖ Abandonné | Échec définitif après tentatives |

---

## 18. Qualité (démarche Qualiopi)

L'écran **Amélioration continue (Qualiopi)** (`/quality`) suit les **actions d'amélioration** : difficulté constatée, réclamation client, action corrective.

| Colonne | Description |
|---|---|
| Titre | Libellé de l'action |
| Catégorie | Difficulté / Réclamation / Corrective |
| Lié à | Élément concerné (session, inscription…) |
| Échéance | Date limite |
| Statut | Ouvert / En cours / Terminé / Annulé |

- **+ Nouvelle action** : titre, catégorie, élément lié, échéance, description.
- La fiche (`/quality/[id]`) permet de suivre le traitement et de le **clôturer** / **annuler**.

---

## 19. Notifications

L'écran **Notifications** (`/notifications`) centralise les alertes destinées à l'utilisateur connecté (non lues en premier) :

- **Types** : Test, Questionnaire, Inscription, Facturation, Document, Message.
- Chaque notification affiche son **titre**, son **type**, sa **date** et éventuellement un lien « Voir ».
- Actions : **Marquer comme lu**, **Tout marquer comme lu**, **Supprimer**, **Envoyer une notification de test** (pour vérifier le bon fonctionnement du système).

---

## 20. Administration (utilisateurs, rôles, audit)

L'écran **Administration** (`/admin`) est réservé aux **Admin** (permission `admin.read`) :

### 20.1 Utilisateurs

Tableau des utilisateurs : nom, email, **rôle** (Admin / Formateur / Assistant / Étudiant), **actif / inactif**, dernière connexion. Boutons :

- **+ Nouvel utilisateur** : crée un compte (nom, email, rôle, actif).
- **Journal d'audit** (`/admin/audit`) : journal des actions sensibles.
- **Permissions** (`/admin/permissions`) : modifier les permissions accordées à chaque rôle (réservé aux utilisateurs autorisés, permission `admin.write`).
- Fiche utilisateur (`/admin/[id]`) : modifier le rôle, activer/désactiver, changer le mot de passe.

### 20.2 Journal d'audit

Chaque action sensible (connexion, modification de rôle, suppression…) est enregistrée avec l'utilisateur, l'action, la cible et la date. C'est la **trace de conformité Qualiopi** de l'application.

---

## 21. Annexe — tableau des statuts

| Entité | Statuts |
|---|---|
| Session | Préparation, Ouverte, Complète, En cours, Terminée, Annulée |
| Inscription — admin | Reçu, Incomplet, Att. financement, Validé, En cours, Terminé, Annulé |
| Inscription — pédagogique | NC, En cours, Terminé, Abandon |
| Inscription — financier | Impayé, Partiel, Payé |
| Dossier OPCO | À créer, En préparation, Envoyé, En attente, Accepté, Refusé, Annulé |
| Commande | Payé, Partiellement remboursé, Remboursé, En attente, Échoué, Annulé |
| Document | Généré, À signer, ✓ Signé, Archivé, Erreur |
| Signature | En attente, Envoyé, Signé, Refusé, Expiré |
| Liste d'attente | En attente, Proposée, Acceptée, Refusée, Annulée |
| Questionnaire (réponse) | À envoyer, Envoyé, Vu, Complété, Expiré |
| Email | En attente, Envoyé, Délivré, Rejeté, Ouvert, Cliqué, Échec |
| Événement d'intégration | Reçu, ✓ Traité, ⚠ Échec, Ignoré |
| Tâche | En attente, En cours, ✓ Terminé, ⚠ Échec, ✖ Abandonné |
| Action qualité | ☐ Ouvert, 🔄 En cours, ✓ Terminé, Annulé |

---

*Fin du guide. Pour toute question technique, voir `app/README.md`, `ARCHITECTURE.md`, `API.md` et `DATABASE.md`.*
