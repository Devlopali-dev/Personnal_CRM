> Produit moi trois livrables :
 > 1. ARCHITECTURE.md : architecture technique complète et organisation des modules.
 > 2. DATABASE.md : modèle relationnel complet et schéma Prisma proposé.
 > 3. ROADMAP.md : découpage des phases, dépendances et critères de validation.

# PROJET : ERP DE GESTION D'UN ORGANISME DE FORMATION EN ÉCO-CONCEPTION

**Version : 1.0 — Cahier des charges fonctionnel et technique**

---

# 1. PRÉSENTATION DU PROJET

## 1.1 Contexte

Je souhaite développer une application Web privée, auto-hébergée sur mon VPS, permettant de centraliser l'ensemble de la gestion de mon organisme de formation spécialisé en éco-conception.

Je suis formateur indépendant, certifié Qualiopi, et je propose des formations pouvant bénéficier de différents dispositifs de financement :

- CPF (Compte Personnel de Formation).
- OPCO.
- Financement par les entreprises.
- Financement direct par les particuliers.

Mon activité représente environ 50 à 200 étudiants par an.

Je suis actuellement seul à gérer mon activité et souhaite remplacer progressivement plusieurs applications et outils indépendants par une solution centralisée.

## 1.2 Objectif principal

L'application doit devenir mon outil de gestion quotidien.

Je dois pouvoir retrouver rapidement :

- La liste complète de mes étudiants.
- Les informations personnelles et administratives de chaque étudiant.
- Les formations auxquelles ils sont inscrits.
- Les sessions auxquelles ils participent.
- Le statut de leurs dossiers administratifs.
- Le type et le statut de leur financement.
- Les montants des commandes et les montants encaissés.
- Les paiements restant à recevoir.
- Les documents générés et signés.
- Les questionnaires envoyés et leurs réponses.
- L'historique de leurs formations.
- Les actions administratives qu'il me reste à effectuer.

L'application doit être un véritable ERP métier, et non un simple CRM.

## 1.3 Philosophie du projet

Privilégier :

- La centralisation.
- La simplicité d'utilisation.
- La fiabilité des données.
- L'automatisation des tâches répétitives.
- La traçabilité administrative.
- Une interface moderne et rapide.
- Une architecture évolutive.

Ne pas développer inutilement des fonctionnalités déjà assurées par les services existants.

---

# 2. ENVIRONNEMENT TECHNIQUE

## 2.1 Infrastructure existante

L'application sera hébergée sur mon VPS.

Les services suivants sont déjà disponibles :

| Service | Fonction |
|---|---|
| PostgreSQL | Base de données |
| Authentik | Authentification centralisée |
| Worker interne | Automatisations (file `Task`, relances, rappels) |
| Resend | Envoi des emails |
| Documenso | Signature électronique |
| ThriveCart | Vente et hébergement des formations vidéo |
| Mattermost | Communication avec les étudiants |

L'application doit communiquer avec ces services lorsque cela apporte une réelle valeur ajoutée.

## 2.2 Stack technique souhaitée

| Élément | Technologie |
|---|---|
| Frontend | Next.js |
| Langage | TypeScript |
| Backend | API TypeScript |
| Base de données | PostgreSQL |
| ORM | Prisma |
| Authentification SSO | Authentik / OpenID Connect |
| Authentification locale | Email + mot de passe |
| Emails | Resend |
| Automatisation | Worker interne (table `Task`) |
| Signature électronique | Documenso |
| Vente et vidéos | ThriveCart |
| Messagerie | Mattermost |
| Déploiement | Docker Compose |

L'agent de développement peut proposer des adaptations techniques argumentées, mais doit conserver PostgreSQL et Prisma.

## 2.3 Architecture

Privilégier une architecture monolithique modulaire.

Les différents modules métier doivent être indépendants et communiquer à travers des interfaces clairement définies.

Les intégrations externes doivent être isolées dans des connecteurs dédiés.

L'indisponibilité d'un service externe ne doit jamais empêcher l'utilisation des fonctionnalités essentielles de l'application.

Prévoir :

- API REST documentée.
- Gestion centralisée des erreurs.
- Journalisation.
- Migrations Prisma.
- Sauvegardes.
- Restauration.
- Gestion des secrets.
- Configuration par variables d'environnement.
- Tests automatisés.

Ne pas multiplier inutilement les conteneurs et services.

---

# 3. AUTHENTIFICATION ET SÉCURITÉ

L'application doit proposer deux méthodes d'authentification indépendantes.

## 3.1 Authentification Authentik

Intégration avec Authentik via OpenID Connect (OIDC).

Fonctionnalités :

- Connexion via Authentik.
- Déconnexion.
- Gestion des sessions.
- Validation des tokens.
- Récupération des informations utilisateur.
- Gestion des rôles.
- Gestion des permissions.

## 3.2 Authentification locale

Prévoir également :

- Connexion avec email et mot de passe.
- Stockage sécurisé des mots de passe avec Argon2id ou mécanisme équivalent.
- Réinitialisation du mot de passe.
- Déconnexion.
- Gestion des sessions sécurisées.
- Protection contre les tentatives répétées de connexion.

Les deux méthodes doivent pouvoir coexister.

Je dois pouvoir activer ou désactiver indépendamment chaque méthode.

## 3.3 Utilisateurs

L'application sera initialement utilisée par un seul administrateur.

Prévoir néanmoins une architecture permettant d'ajouter ultérieurement :

- Administrateurs.
- Formateurs.
- Assistants administratifs.

Mettre en place une gestion des rôles et permissions dès le départ.

## 3.4 Sécurité générale

Prévoir :

- Protection contre les injections SQL.
- Protection CSRF lorsque pertinente.
- Protection XSS.
- Validation côté serveur.
- Limitation des tentatives de connexion.
- Gestion sécurisée des cookies.
- Chiffrement des communications HTTPS.
- Gestion sécurisée des tokens API.
- Journal des opérations sensibles.
- Sauvegardes régulières.

---

# 4. TABLEAU DE BORD PRINCIPAL

Créer un tableau de bord permettant de visualiser immédiatement l'état de l'activité.

## 4.1 Indicateurs commerciaux

- Nombre total d'étudiants.
- Nouveaux étudiants.
- Nombre de formations actives.
- Nombre de sessions programmées.
- Inscriptions récentes.

## 4.2 Indicateurs pédagogiques

- Formations en cours.
- Formations terminées.
- Étudiants actuellement en formation.
- Questionnaires en attente.
- Taux de réponse.
- Moyenne de satisfaction.

## 4.3 Indicateurs financiers

- Chiffre d'affaires des commandes ThriveCart.
- Chiffre d'affaires encaissé.
- Montant restant à encaisser.
- Commandes non rapprochées.
- Financements OPCO acceptés.
- Financements OPCO en attente.
- Paiements en retard.

## 4.4 Actions à effectuer

Créer une zone de tâches et notifications :

- Dossiers incomplets.
- Documents non signés.
- Commandes non rapprochées.
- Questionnaires non complétés.
- Sessions à venir.
- Formations terminées.
- Documents à générer.
- Erreurs de synchronisation.

Chaque indicateur doit être cliquable et renvoyer vers la liste détaillée correspondante.

Prévoir des filtres par période.

---

# 5. CRM — GESTION DES ÉTUDIANTS

Créer un module central de gestion des étudiants.

Chaque étudiant possède une fiche individuelle.

## 5.1 Informations personnelles

- Nom.
- Prénom.
- Email.
- Téléphone.
- Adresse postale.
- Date de naissance si nécessaire.
- Entreprise.
- Fonction.
- Informations complémentaires.
- Commentaires internes.

## 5.2 Informations administratives

- Type de financement.
- Organisme financeur.
- Informations de commande (rapprochement ThriveCart).
- Statut administratif.
- Documents associés.
- Historique des modifications.

## 5.3 Historique complet

Afficher une chronologie des événements :

- Création de la fiche.
- Commandes ThriveCart.
- Inscriptions.
- Changements de session.
- Emails envoyés.
- Communications associées.
- Documents générés.
- Signatures.
- Paiements.
- Questionnaires.
- Évaluations.
- Notes internes.

## 5.4 Fonctionnalités

- Recherche multicritère.
- Filtres.
- Tri.
- Export CSV.
- Détection des doublons.
- Fusion manuelle des fiches.
- Archivage.
- Consultation de l'historique.

Un étudiant peut participer à plusieurs formations et plusieurs sessions.

Il ne faut jamais créer une nouvelle fiche étudiant pour chaque inscription.

---

# 6. CATALOGUE DES FORMATIONS

Créer un catalogue permettant de gérer toutes les formations proposées.

Pour chaque formation :

- Nom.
- Référence interne.
- Description.
- Objectifs pédagogiques.
- Programme détaillé.
- Prérequis.
- Public concerné.
- Durée en heures.
- Modalités pédagogiques.
- Compétences visées.
- Méthodes d'évaluation.
- Tarif.
- Modes de financement acceptés.
- Lien ThriveCart.
- Documents associés.

Prévoir :

- Activation et désactivation.
- Archivage.
- Duplication.
- Gestion des versions.
- Association de plusieurs questionnaires.
- Association de plusieurs sessions.

Les anciennes versions des programmes doivent être conservées pour garantir la traçabilité.

---

# 7. GESTION DES SESSIONS

Une formation peut être organisée plusieurs fois dans l'année.

Chaque session possède :

- Une formation associée.
- Une date de début.
- Une date de fin.
- Des horaires.
- Une durée.
- Une capacité maximale.
- Une liste d'étudiants.
- Un statut.
- Des informations complémentaires.

## 7.1 Statuts

- Préparation.
- Inscriptions ouvertes.
- Complète.
- En cours.
- Terminée.
- Annulée.

## 7.2 Fonctionnalités

- Inscrire un étudiant.
- Modifier une inscription.
- Déplacer un étudiant vers une autre session.
- Annuler une inscription.
- Gérer une liste d'attente.
- Contrôler la capacité.
- Visualiser le taux de remplissage.
- Exporter les participants.
- Consulter le calendrier.

Prévoir la possibilité de gérer une session composée de plusieurs dates non consécutives.

---

# 8. GESTION DES INSCRIPTIONS

Une inscription constitue une entité indépendante.

Elle relie :

- Un étudiant.
- Une formation.
- Une session.
- Un financement.
- Un dossier administratif.
- Un suivi financier.

Une même personne peut donc avoir plusieurs inscriptions.

Chaque inscription doit disposer de son propre historique.

Prévoir des statuts administratifs :

- Demande reçue.
- À compléter.
- En attente de financement.
- Validée.
- En cours.
- Terminée.
- Annulée.

Ne pas confondre statut administratif, statut pédagogique et statut financier.

---

# 9. FINANCEMENTS ET SUIVI FINANCIER

Ce module est prioritaire.

Je souhaite avoir une vision précise de mes recettes, de mes encaissements et des sommes restant à percevoir.

## 9.1 Types de financement

- CPF.
- OPCO.
- Entreprise.
- Particulier.

## 9.2 Gestion des dossiers OPCO

Pour chaque inscription financée par un OPCO, prévoir :

- Organisme financeur.
- Référence du dossier.
- Montant demandé.
- Montant accepté.
- Date de demande.
- Date d'acceptation.
- Date de facturation.
- Numéro de facture.
- Montant encaissé.
- Date d'encaissement.
- Documents associés.
- Commentaires.

Statuts possibles :

- À constituer.
- En préparation.
- Envoyé.
- En attente.
- Accepté.
- Refusé.
- Annulé.

## 9.3 Financement direct ThriveCart

Les ventes directes sont actuellement effectuées via ThriveCart.

Prévoir une intégration permettant de récupérer, selon les capacités réelles de son API :

- Commandes.
- Clients.
- Produits.
- Montants.
- Dates.
- Statuts de paiement.
- Remboursements.
- Informations d'accès aux formations.

Les ventes doivent être automatiquement rapprochées des fiches étudiants.

## 9.4 Gestion des paiements

Les paiements OPCO étant virés directement sur le compte bancaire de mon entreprise, je dois pouvoir les enregistrer manuellement.

Prévoir :

- Montant attendu (par inscription).
- Montant payé.
- Montant restant.
- Date de paiement.
- Mode de paiement.
- Référence.
- Commentaire.

Statuts financiers d'une inscription (dérivés) :

- Non payé.
- Partiellement payé.
- Payé.

Un financement accepté ne signifie pas que le paiement a été reçu.

Un paiement reçu ne doit pas être confondu avec une commande ThriveCart.

## 9.5 Tableau de bord financier

Afficher :

- Chiffre d'affaires des commandes ThriveCart.
- Montant encaissé (paiements manuels + commandes payées).
- Reste à encaisser.
- Commandes non rapprochées d'un étudiant.
- Montant des financements OPCO acceptés.
- Montant des financements en attente.
- Répartition du chiffre d'affaires par financement.
- Chiffre d'affaires par formation.
- Évolution mensuelle et annuelle.

Prévoir des filtres par période, formation et mode de financement.

---

# 10. INTÉGRATION THRIVECART

ThriveCart reste la plateforme de commercialisation et d'hébergement des vidéos pédagogiques.

Je souhaite une synchronisation aussi complète que techniquement possible.

## 10.1 Étude préalable obligatoire

Avant le développement, analyser précisément :

- Les API disponibles.
- Les webhooks.
- Les possibilités d'export.
- Les données accessibles.
- Les limitations éventuelles de l'abonnement.
- Les possibilités de synchronisation.

Ne jamais supposer qu'une fonctionnalité existe sans l'avoir vérifiée.

## 10.2 Données à synchroniser

Selon les possibilités de l'API :

- Clients.
- Commandes.
- Produits.
- Montants.
- Dates de transaction.
- Statuts de paiement.
- Remboursements.
- Accès aux formations.

## 10.3 Fonctionnalités

- Synchronisation automatique via webhooks.
- Synchronisation périodique.
- Synchronisation manuelle.
- Historique.
- Gestion des erreurs.
- Détection des doublons.
- Rapprochement des commandes et étudiants.
- Association des produits aux formations.

Prévoir une interface de rapprochement manuel lorsqu'une association automatique est impossible.

## 10.4 Fiabilité

Conserver les identifiants externes.

Rendre les événements idempotents.

Ne jamais écraser une modification administrative manuelle sans règle de priorité explicite.

Prévoir un journal de synchronisation et la possibilité de rejouer les événements en échec.

---

# 11. MODULE COMMUNICATIONS — MATTERMOST

## 11.1 Objectif

Mattermost est mon outil de communication avec les étudiants.

Je souhaite conserver Mattermost comme service totalement indépendant.

L'ERP doit uniquement faciliter l'accès aux conversations et canaux depuis les fiches correspondantes.

L'objectif n'est pas de reproduire Mattermost dans l'ERP.

## 11.2 Principes

- Aucune dépendance fonctionnelle de l'ERP envers Mattermost.
- Aucune duplication systématique des messages.
- Aucune synchronisation obligatoire.
- Les conversations restent gérées dans Mattermost.
- L'ERP conserve uniquement les références et métadonnées nécessaires.
- Le fonctionnement de l'ERP ne doit jamais dépendre de la disponibilité de Mattermost.

## 11.3 Types de conversations

Prendre en charge :

- Messages privés entre le formateur et un étudiant.
- Canaux individuels dédiés à un étudiant.
- Canaux communs par formation.
- Canaux communs par session.

## 11.4 Associations

Une conversation peut être associée à :

- Un ou plusieurs étudiants.
- Une formation.
- Une session.
- Une inscription.

Un étudiant peut être associé à plusieurs conversations.

Les associations doivent être créées et modifiées manuellement.

## 11.5 Fiche étudiant

Ajouter un onglet « Communications ».

Afficher :

- Nom de la conversation.
- Type.
- Formation ou session concernée.
- URL Mattermost.
- Date de dernière mise à jour de l'association.

Ajouter un bouton pour ouvrir directement la conversation dans Mattermost.

## 11.6 Fiches formation et session

Ajouter également un onglet « Communications ».

Permettre d'associer plusieurs canaux à une même formation ou session.

## 11.7 Administration

Créer une page de gestion des références de communication :

- Ajouter une conversation.
- Modifier son nom.
- Modifier son URL.
- Définir son type.
- Associer des étudiants.
- Associer une formation.
- Associer une session.
- Supprimer une association sans supprimer la conversation Mattermost.

Prévoir une recherche et des filtres.

## 11.8 Architecture technique

Créer une entité `CommunicationReference` avec notamment :

- id.
- name.
- type.
- url.
- externalId facultatif.
- description.
- createdAt.
- updatedAt.

Prévoir des relations multiples avec les étudiants, formations, sessions et inscriptions.

L'intégration doit pouvoir être étendue à d'autres outils de communication.

Aucune API Mattermost n'est nécessaire pour la première version.

Une intégration API pourra être envisagée ultérieurement si elle apporte une réelle valeur ajoutée.

---

# 12. QUESTIONNAIRES ET ÉVALUATIONS

Créer un véritable module de création et gestion de questionnaires.

## 12.1 Créateur de questionnaires

Types de questions :

- Texte libre.
- Réponse courte.
- Choix unique.
- Choix multiples.
- Oui / Non.
- Note.
- Échelle de satisfaction.
- Échelle de notation.

Fonctionnalités :

- Créer un questionnaire.
- Modifier.
- Dupliquer.
- Archiver.
- Réorganiser les questions.
- Définir les questions obligatoires.
- Créer des modèles réutilisables.

Prévoir des règles conditionnelles entre questions dans une évolution ultérieure.

## 12.2 Modèles

Prévoir les modèles suivants :

- Questionnaire de positionnement initial.
- Évaluation des acquis.
- Satisfaction à chaud.
- Satisfaction à froid.
- Évaluation du formateur.
- Évaluation de l'organisation.
- Recueil des besoins.

## 12.3 Envoi et suivi

Utiliser Resend pour envoyer les questionnaires.

Chaque étudiant doit recevoir un lien individuel sécurisé.

Prévoir :

- Date d'envoi.
- Date de consultation si disponible.
- Date de réponse.
- Statut.
- Relances automatiques.
- Historique.

Statuts :

- À envoyer.
- Envoyé.
- Consulté.
- Complété.
- Expiré.

## 12.4 Analyse

Afficher :

- Taux de réponse.
- Moyenne de satisfaction.
- Résultats par question.
- Résultats par formation.
- Résultats par session.
- Évolution dans le temps.

Prévoir les exports CSV et PDF.

Conserver les versions des questionnaires afin de préserver l'interprétation historique des réponses.

---

# 13. GESTION DOCUMENTAIRE

Créer un module centralisé de gestion documentaire.

## 13.1 Documents à générer

- Conventions de formation.
- Contrats de formation.
- Convocations.
- Programmes de formation.
- Feuilles d'émargement.
- Attestations.
- Certificats de réalisation.

## 13.2 Fonctionnalités

- Création de modèles personnalisables.
- Variables dynamiques.
- Génération PDF.
- Archivage.
- Historique des versions.
- Association aux étudiants.
- Association aux formations.
- Association aux sessions.
- Association aux inscriptions.
- Téléchargement.
- Suivi des statuts.

Prévoir des variables telles que :

- Nom.
- Prénom.
- Entreprise.
- Formation.
- Dates.
- Durée.
- Montant.
- Organisme financeur.

## 13.3 Documenso

Intégrer Documenso pour :

- Envoyer les documents à signer.
- Suivre les demandes de signature.
- Récupérer les statuts.
- Identifier les signataires.
- Récupérer les documents signés.
- Archiver les preuves de signature.

La signature électronique doit rester facultative selon la nature du document.

## 13.4 Stockage

Les documents doivent être conservés dans un stockage persistant et sécurisé.

Prévoir une organisation logique par étudiant, formation, session et inscription.

Ne pas stocker les fichiers uniquement dans le système temporaire du conteneur Docker.

---

# 14. INTÉGRATION RESEND

Utiliser Resend pour les emails transactionnels.

Prévoir les modèles suivants :

- Confirmation d'inscription.
- Convocation.
- Envoi de questionnaire.
- Relance de questionnaire.
- Envoi de documents.
- Notification administrative.
- Relance de paiement.
- Information de fin de formation.

Créer un système de modèles personnalisables avec variables dynamiques.

Conserver l'historique des emails :

- Destinataire.
- Objet.
- Date d'envoi.
- Statut.
- Erreurs éventuelles.
- Référence externe.

Prévoir les webhooks Resend lorsque disponibles pour actualiser les statuts de livraison et de rebond.

---

# 15. AUTOMATISATIONS (worker interne)

Les automatisations sont gérées **en interne** par un worker (file `Task` en
base + planificateur). **n8n est écarté** : le worker couvre les usages prévus
sans dépendance externe.

## 15.1 Événements déclenchés

- Relance questionnaire envoyé.
- Relance questionnaire complété (remerciement / relance).
- Paiement reçu / relance de paiement.
- Session à venir (rappel).
- Session terminée (envoi questionnaire).
- Notification interne.

## 15.2 Automatisations possibles

- Envoi d'emails (Resend).
- Relances.
- Notifications.
- Génération documentaire.
- Mise à jour de données.
- Déclenchement de processus administratifs.

## 15.3 Gestion technique

Prévoir :

- File `Task` en base (type, payload, statut, tentatives, prochaine exécution).
- Planificateur périodique.
- Retries avec backoff, rejeu manuel.
- Journalisation.
- Aucune dépendance externe ; les tâches restent en attente si le worker est
  indisponible et sont rejouées à la reprise.

---

# 16. ESPACE ÉTUDIANT FUTUR

Ne pas développer ce module dans la première version.

En revanche, prévoir dès la conception les relations et permissions nécessaires à son ajout futur.

L'espace étudiant pourra proposer :

- Connexion personnelle.
- Consultation des formations.
- Accès aux vidéos via ThriveCart.
- Téléchargement des documents.
- Consultation des attestations.
- Réponse aux questionnaires.
- Consultation de la progression.

L'espace étudiant devra être isolé de l'interface administrative.

---

# 17. QUALIOPI ET TRAÇABILITÉ

L'application doit faciliter la gestion et la recherche des éléments de preuve utiles à la démarche Qualiopi.

Prévoir :

- Historique des formations.
- Suivi des étudiants.
- Recueil des besoins.
- Évaluations.
- Questionnaires de satisfaction.
- Analyse des résultats.
- Actions d'amélioration.
- Suivi des réclamations.
- Traçabilité documentaire.
- Historique des modifications.

Créer une vue permettant de retrouver rapidement les éléments justificatifs associés à une formation ou une session.

Prévoir un module « Amélioration continue » permettant :

- D'enregistrer une difficulté.
- D'associer une réclamation.
- D'enregistrer une action corrective.
- De définir une échéance.
- De suivre son état.
- De conserver une preuve de réalisation.

Ne pas présenter l'application comme automatiquement conforme à Qualiopi.

Elle doit faciliter la production et la conservation des preuves, sans se substituer à la vérification des obligations réglementaires.

---

# 18. RGPD ET GESTION DES DONNÉES

Les informations des étudiants sont des données personnelles.

Prévoir :

- Minimisation des données collectées.
- Gestion des accès.
- Export des données.
- Rectification.
- Gestion des demandes d'effacement.
- Durées de conservation configurables.
- Archivage.
- Journalisation.
- Sauvegardes sécurisées.
- Gestion des consentements lorsque nécessaire.

Prévoir une politique de conservation adaptée aux différentes catégories de documents et obligations légales.

Les journaux techniques ne doivent pas contenir inutilement de données personnelles sensibles.

---

# 19. MODÈLE DE DONNÉES PRISMA

Concevoir un modèle relationnel propre et normalisé.

Entités principales :

### Gestion des utilisateurs
- User.
- AuthIdentity.
- Role.
- Permission.

### CRM
- Student.
- Company.

### Formations
- Training.
- TrainingVersion.
- TrainingSession.
- SessionDate.

### Inscriptions
- Enrollment.

### Financements
- FundingApplication.
- FundingOrganization.

### Finance
- Payment.
- Order.
- Refund.

### Questionnaires
- Questionnaire.
- QuestionnaireVersion.
- Question.
- QuestionnaireResponse.
- QuestionnaireAnswer.

### Documents
- Document.
- DocumentTemplate.
- Signature.

### Communications
- CommunicationReference.
- CommunicationStudent.
- CommunicationTraining.
- CommunicationSession.
- CommunicationEnrollment.

### Emails
- EmailTemplate.
- EmailLog.

### Intégrations
- ExternalIntegration.
- ExternalEvent.
- WebhookDelivery.

### Gestion générale
- AuditLog.
- Notification.
- Task.
- ImprovementAction.

Adapter les relations si une structure plus pertinente est identifiée pendant la conception.

Prévoir :

- Identifiants internes indépendants des identifiants externes.
- Relations cohérentes.
- Contraintes d'unicité.
- Index de recherche.
- Transactions.
- Archivage logique lorsque nécessaire.
- Gestion des dates et fuseaux horaires.
- Stockage des montants financiers en unités monétaires exactes, jamais en nombres flottants.

Conserver l'historique des changements importants.

---

# 20. INTERFACE UTILISATEUR

Créer une interface moderne, professionnelle, épurée et responsive.

## 20.1 Navigation principale

1. Tableau de bord.
2. Étudiants.
3. Formations.
4. Sessions.
5. Inscriptions.
6. Financements.
7. Commandes et paiements.
8. Questionnaires.
9. Documents.
10. Communications.
11. Automatisations.
12. Paramètres.

## 20.2 Expérience utilisateur

Privilégier :

- Navigation latérale.
- Recherche globale.
- Tableaux filtrables.
- Tri.
- Pagination.
- Fiches détaillées.
- Historique chronologique.
- Actions rapides.
- Notifications.
- Indicateurs visuels.
- Formulaires simples.

Chaque fiche étudiant doit être accessible en quelques clics.

## 20.3 Fiche étudiant

Organiser la fiche avec des onglets :

- Vue générale.
- Inscriptions.
- Formations.
- Financements.
- Paiements.
- Documents.
- Questionnaires.
- Communications.
- Historique.

Afficher un résumé visuel des tâches administratives restant à effectuer.

---

# 21. PHASAGE DU DÉVELOPPEMENT

Ne pas développer toutes les fonctionnalités simultanément.

Procéder par phases indépendantes.

## PHASE 0 — CONCEPTION

Avant toute implémentation :

- Analyser le cahier des charges.
- Proposer l'architecture.
- Définir le modèle Prisma.
- Définir les API.
- Étudier les intégrations externes.
- Vérifier les possibilités de ThriveCart.
- Préparer les maquettes.
- Établir un plan de développement.

Livrables :
- Architecture technique.
- Schéma de données.
- Documentation des intégrations.
- Maquettes principales.
- Plan de développement.

Attendre validation avant de commencer l'implémentation.

## PHASE 1 — SOCLE TECHNIQUE

Développer :

- Projet Next.js.
- Backend.
- PostgreSQL.
- Prisma.
- Docker.
- Authentik.
- Authentification locale.
- Gestion des rôles.
- Interface principale.
- Tableau de bord initial.

## PHASE 2 — GESTION MÉTIER

Développer :

- CRM étudiants.
- Catalogue de formations.
- Sessions.
- Inscriptions.
- Historique.
- Recherche globale.

Cette phase doit produire une application déjà utilisable quotidiennement.

## PHASE 3 — GESTION FINANCIÈRE

Développer :

- Financements.
- Dossiers OPCO.
- Commandes ThriveCart.
- Paiements.
- Encaissements.
- Suivi des commandes non rapprochées.
- Tableau de bord financier.

## PHASE 4 — DOCUMENTS ET COMMUNICATION

Développer :

- Gestion documentaire.
- Modèles.
- Génération PDF.
- Documenso.
- Resend.
- Historique des emails.
- Module Communications léger.
- Références Mattermost.

## PHASE 5 — QUESTIONNAIRES ET QUALITÉ

Développer :

- Créateur de questionnaires.
- Modèles.
- Envoi.
- Relances.
- Réponses.
- Statistiques.
- Satisfaction.
- Actions d'amélioration continue.
- Indicateurs de suivi Qualiopi.

## PHASE 6 — INTÉGRATIONS ET AUTOMATISATIONS

Développer :

- ThriveCart : webhook (form-encoded catch-all + événements JSON granulaires journalisés), synchronisation manuelle des transactions, rapprochement des commandes avec les fiches étudiants.
- Worker interne : traitement asynchrone des événements (synchronisation des commandes et remboursements).
- Gestion des événements (`ExternalEvent`, idempotence).
- Journal de synchronisation.
- Import de facture PDF comme Document lié à une commande.
- Notifications.

## PHASE 7 — STABILISATION

Effectuer :

- Tests fonctionnels.
- Tests unitaires.
- Tests d'intégration.
- Tests de sécurité.
- Tests de permissions.
- Vérification des sauvegardes.
- Tests de restauration.
- Optimisation.
- Documentation.
- Préparation de la production.

---

# 22. EXIGENCES DE QUALITÉ

L'application doit être réellement utilisable en production.

Ne pas livrer une simple maquette visuelle.

Chaque fonctionnalité déclarée terminée doit être opérationnelle.

Exigences :

- Base de données persistante.
- Formulaires fonctionnels.
- Validation côté serveur.
- Gestion des erreurs.
- Gestion des permissions.
- Tests automatisés.
- Documentation.
- Sauvegardes.
- Gestion des migrations.
- Journalisation.
- Interface responsive.

Ne pas utiliser de données fictives en production.

Ne pas laisser de boutons sans action.

Ne pas créer de fausses intégrations.

Ne pas inventer les possibilités des API tierces.

Si une fonctionnalité n'est pas techniquement réalisable, documenter précisément la limitation et proposer une solution alternative.

---

# 23. RÈGLES DE TRAVAIL POUR L'AGENT DE DÉVELOPPEMENT

Tu dois agir comme un architecte logiciel senior et un développeur full-stack expérimenté.

Respecter impérativement les règles suivantes :

1. Commencer par analyser l'environnement existant.
2. Ne jamais modifier les services déjà installés sur mon VPS sans validation préalable.
3. Ne jamais supprimer ou écraser des données existantes.
4. Ne pas commencer à coder avant d'avoir validé l'architecture et le modèle de données.
5. Développer par modules indépendants.
6. Respecter les conventions de nommage.
7. Documenter les choix techniques.
8. Écrire des tests.
9. Ne jamais considérer une fonctionnalité comme terminée sans l'avoir testée.
10. Préserver la compatibilité des migrations de base de données.

À la fin de chaque phase :

- Présenter les fonctionnalités réalisées.
- Présenter les modifications techniques.
- Indiquer les tests effectués.
- Signaler les problèmes rencontrés.
- Documenter les éventuelles limitations.
- Présenter les prochaines étapes.

Attendre ma validation avant de passer à une nouvelle phase majeure.

---

# 24. OBJECTIF FINAL

Je souhaite obtenir un ERP léger, fiable, moderne et agréable à utiliser quotidiennement.

Cette application doit me permettre de centraliser toute la gestion de mon organisme de formation sans devoir jongler entre plusieurs outils.

Elle doit devenir le point central de mon activité :

- Gestion des étudiants.
- Gestion des formations.
- Gestion des sessions.
- Gestion des inscriptions.
- Gestion des financements.
- Suivi des paiements.
- Gestion administrative.
- Gestion documentaire.
- Questionnaires et évaluations.
- Suivi Qualiopi.
- Automatisations.

Les services existants doivent continuer à remplir leur rôle spécialisé :

- ThriveCart pour la vente et les vidéos.
- Mattermost pour les échanges.
- Worker interne pour les automatisations.
- Resend pour les emails.
- Documenso pour les signatures.
- Authentik pour l'authentification centralisée.

L'ERP doit centraliser les informations et les processus métier sans chercher à remplacer inutilement ces outils.

**Priorité absolue : simplicité, fiabilité, centralisation et gain de temps au quotidien.**