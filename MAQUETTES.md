# MAQUETTES.md — Wireframes des écrans clés

> Livrable complémentaire de la Phase 0 du cahier des charges.
> Projet : ERP de gestion d'un organisme de formation en éco-conception.
>
> Wireframes **fonctionnels** (structure et hiérarchie), non-design final.
> Chaque écran correspond à un module de ARCHITECTURE.md et aux contrats de
> API.md. Les écrans marqués 🔑 sont ceux à prototyper en priorité.

---

## 0. Navigation principale (layout commun)

```
┌──────────────────────────────────────────────────────────────────────────┐
│ ☰  ECO-FORMATION ERP                    🔍 Recherche globale   👤 Admin ▼│
├───────────────┬──────────────────────────────────────────────────────────┤
│  ▸ Tableau de │                                                            │
│    bord       │                                                            │
│  ▸ Étudiants  │                 CONTENU DU MODULE ACTIF                    │
│  ▸ Formations │                                                            │
│  ▸ Sessions   │                                                            │
│  ▸ Inscriptions│                                                           │
│  ▸ Financements│                                                           │
│  ▸ Facturation │                                                            │
│  ▸ Questionnaires│                                                         │
│  ▸ Documents  │                                                            │
│  ▸ Communications│                                                         │
│  ▸ Automatisations│                                                        │
│  ▸ Qualité    │                                                            │
│  ▸ Paramètres │                                                            │
└───────────────┴──────────────────────────────────────────────────────────┘
```

Navigation latérale : 12 sections, conforme ARCHITECTURE.md §3.2. Recherche
globale dans le bandeau supérieur.

---

## 1. 🔑 Tableau de bord

```
┌──────────────────────────────────────────────────────────────────────────┐
│  Tableau de bord                      Période: [2026 ▼]  [Appliquer]      │
├──────────────────────────────────────────────────────────────────────────┤
│ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐        │
│ │ Étudiants │ │ Formations│ │ Sessions │ │ CA facturé│ │CA encaissé│      │
│ │  1 240    │ │    12    │ │   18     │ │  €89 000  │ │  €64 000  │       │
│ │  +3,2% ▲ │ │  4 actives│ │ 6 ouvertes│ │ +12% ▲   │ │ +9% ▲    │        │
│ └──────────┘ └──────────┘ └──────────┘ └──────────┘ └──────────┘        │
│                                                                           │
│ ┌───────────────────────────────┐ ┌────────────────────────────────────┐ │
│ │  Actions à effectuer          │ │  Financements                      │ │
│ │  ☐ 3 dossiers incomplets      │ │  OPCO acceptés      12  €38 000    │ │
│ │  ☐ 5 factures impayées        │ │  OPCO en attente     7  €21 000    │ │
│ │  ☐ 2 questionnaires à envoyer │ │  CPF en cours        3  €  9 000   │ │
│ │  ☐ 1 document à signer        │ └────────────────────────────────────┘ │
│ │  [Tout voir →]                │                                        │
│ └───────────────────────────────┘ ┌────────────────────────────────────┐ │
│                                    │  Sessions à venir                  │ │
│ ┌───────────────────────────────┐  │  Éco-conception #18  · 14/12       │ │
│ │  CA mensuel (graphique)       │  │  Analyse cycle de vie · 05/01      │ │
│ │  [barres / courbe]            │  └────────────────────────────────────┘ │
│ └───────────────────────────────┘                                        │
└──────────────────────────────────────────────────────────────────────────┘
```

KPI cliquables → listes filtrées. Zone d'actions = notifications à traiter.

---

## 2. 🔑 Étudiants — Liste & recherche

```
┌──────────────────────────────────────────────────────────────────────────┐
│  Étudiants                    [🔍 Rechercher]   [+ Nouvel étudiant]      │
│  [Tous] [Archivés]  Filtres: [Formation ▼] [Statut ▼]  [Exporter CSV]    │
├──────────────────────────────────────────────────────────────────────────┤
│ ☐ │ Nom            │ Email           │ Entreprise │ Formation   │ Statut │
│ ☐ │ Dupont, Marie  │ marie@x.fr      │ EcoDesign  │ Éco-concep. │ Validé │
│ ☐ │ Martin, Paul   │ paul@x.fr       │ —          │ Analyse LC  │ Reçu   │
│ ☐ │ Bernard, Léa   │ lea@x.fr        │ GreenCo    │ Éco-concep. │ En att.│
│  ... pagination ...                                                        │
├──────────────────────────────────────────────────────────────────────────┤
│  Sélection: 2   [Fusionner] [Archiver]                                     │
└──────────────────────────────────────────────────────────────────────────┘
```

Recherche multicritère, tri, pagination. Détection de doublons : à la saisie
d'un email existant → modale « Étudiant existant détecté : [Fusionner] [Annuler] ».

---

## 3. 🔑 Étudiant — Fiche (onglets)

```
┌──────────────────────────────────────────────────────────────────────────┐
│  ← Retour   Marie DUPONT            [Modifier]  [Archiver]  [Export]     │
│  marie.dupont@example.com · 06 00 00 00 00 · EcoDesign · Designer        │
│  ┌──────┬─────────┬──────────┬────────────┬─────────────┬──────────────┐ │
│  │Vue   │Inscrip- │Formations│Financements│  Paiements  │ Documents    │ │
│  │gén.  │tions    │          │            │             │              │ │
│  │      ├─────────┴──────────┴────────────┴─────────────┴──────────────┤ │
│  │      │ Questionnaires  │  Communications   │  Historique             │ │
│  └──────┴──────────────────────────────────────────────────────────────┘ │
│                                                                           │
│  [Onglet Vue générale]                                                     │
│  Coordonnées │ Entreprise │ Notes internes │ Dates clés                   │
│  Nom: ...    │ EcoDesign  │ (texte libre)  │ Créé le: ...                │
│  Email: ...  │ SIRET: ... │                │ Dernière modif: ...         │
│  ...         │ ...        │                │                              │
└──────────────────────────────────────────────────────────────────────────┘
```

Fiche à onglets : Vue générale, Inscriptions, Formations, Financements,
Paiements, Documents, Questionnaires, Communications, Historique (conforme
ARCHITECTURE.md §5 CRM).

---

## 4. Inscriptions — Détail

```
┌──────────────────────────────────────────────────────────────────────────┐
│  Inscription #INS-0042                    [Modifier] [Annuler]           │
│  Étudiant : Marie DUPONT          Formation : Éco-conception              │
│  Session  : #18 · 14-18/12/2026   Financement : OPCO (AFDAS)              │
├──────────────────────────────────────────────────────────────────────────┤
│  Statuts                                                                  │
│  Administratif  ▓▓▓▓▓▓▓░░░  VALIDÉ       [▲] [▼]                          │
│  Pédagogique    ▓▓▓░░░░░░░  NON COMMENCÉ [▲] [▼]                          │
│  Financier      ▓▓░░░░░░░░  IMPAYÉ       [▲] [▼]                          │
│                                                                           │
│  ┌──────────┬────────────────────────────┬─────────────────────────────┐  │
│  │ Financement │ Documents               │ Actions                      │  │
│  │ OPCO #D-12   │ Convention.pdf ✓       │ [Envoyer convocation]         │
│  │ €2 400 accepté│ Attestation (à générer)│ [Générer facture]             │
│  └──────────┴────────────────────────────┴─────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────────┘
```

3 statuts distincts (admin/pédagogique/financier) avec transitions contrôlées
(`422` si illégale, cf. API.md §5).

---

## 5. Financements — Liste dossiers OPCO

```
┌──────────────────────────────────────────────────────────────────────────┐
│  Dossiers OPCO                        [+ Nouveau dossier]               │
│  [Tous] [En préparation] [Envoyés] [En attente] [Acceptés] [Refusés]     │
├──────────────────────────────────────────────────────────────────────────┤
│ Réf    │ Étudiant   │ OPCO   │ Demandé │ Accepté │ Statut   │ Encaissé  │
│ D-12   │ Dupont M.  │ AFDAS  │ €2 400  │ €2 400  │ Accepté  │ €2 400 ✓  │
│ D-13   │ Martin P.  │ OPCO2  │ €1 800  │ —       │ En att.  │ —         │
│ D-14   │ Bernard L. │ AFDAS  │ €2 400  │ —       │ En prép. │ —         │
└──────────────────────────────────────────────────────────────────────────┘
```

Suivi du cycle complet : constitué → envoyé → en attente → accepté/refusé,
jusqu'à l'encaissement (montants en centimes, affichés en €).

---

## 6. 🔑 Facturation — Détail facture

```
┌──────────────────────────────────────────────────────────────────────────┐
│  Facture 2026-0042                 Statut: PARTIELLEMENT PAYÉ  [Actions]│
│  Émetteur: (organisme)   Client: Marie DUPONT / EcoDesign                 │
│  Émise: 20/11/2026   Échéance: 20/12/2026                                 │
├──────────────────────────────────────────────────────────────────────────┤
│  Description                 Qté   Prix unit.   Total                    │
│  Formation Éco-conception    1     €1 500,00   €1 500,00                 │
│  Support pédagogique         1     €   50,00   €   50,00                 │
│  ───────────────────────────────────────────────────────                 │
│  TOTAL                                        €1 550,00                  │
├──────────────────────────────────────────────────────────────────────────┤
│  Paiements                                                                 │
│  Date       │ Montant │ Mode        │ Réf       │                         │
│  22/11/2026 │ €900    │ Virement    │ VIR-123   │                         │
│  [Enregistrer un paiement]  Reste à payer: €650,00                        │
└──────────────────────────────────────────────────────────────────────────┘
```

Montants en centimes calculés côté serveur ; statut recalculé après chaque
paiement (API.md §7).

---

## 7. 🔑 Questionnaires — Créateur

```
┌──────────────────────────────────────────────────────────────────────────┐
│  Créateur de questionnaire   « Satisfaction à chaud »  v3   [Publier]    │
├──────────────────────────────────────────────────────────────────────────┤
│  Questions                                                    [+ Ajouter]│
│  ┌──────────────────────────────────────────────────────────────┐        │
│  │ 1. Comment évaluez-vous la formation ?        Type: [Note ★] │        │
│  │    ☑ obligatoire          [↑] [↓] [Modifier] [Suppr.]        │        │
│  ├──────────────────────────────────────────────────────────────┤        │
│  │ 2. Le contenu répondait-il à vos besoins ?    Type: [Oui/Non]│        │
│  │    ☐ obligatoire          [↑] [↓] [Modifier] [Suppr.]        │        │
│  ├──────────────────────────────────────────────────────────────┤        │
│  │ 3. Vos remarques :                           Type: [Texte]   │        │
│  │    ☐ obligatoire          [↑] [↓] [Modifier] [Suppr.]        │        │
│  └──────────────────────────────────────────────────────────────┘        │
│  Associations formation: [Éco-conception ▾]  Déclencheur: [Satisf. chaud]│
└──────────────────────────────────────────────────────────────────────────┘
```

8 types de questions, réorganisation, versionnage, association formation +
déclencheur (API.md §8).

---

## 8. Questionnaires — Analyse

```
┌──────────────────────────────────────────────────────────────────────────┐
│  Analyse — Satisfaction à chaud              [Exporter CSV] [Exporter PDF]│
│  Taux de réponse: 78% (14/18)   Note moyenne: 4,6/5                      │
├──────────────────────────────────────────────────────────────────────────┤
│  Par question                                     Évolution                │
│  Q1 Note globale         ▓▓▓▓▓▓▓▓░░░  4,6        [courbe trimestrielle]   │
│  Q2 Réponse aux besoins  ▓▓▓▓▓▓▓▓░░░  4,4                                  │
│  Q3 ...                                                                   │
│  Filtrer: [Formation ▼] [Session ▼] [Période ▼]                           │
└──────────────────────────────────────────────────────────────────────────┘
```

Taux de réponse, moyennes, résultats par question/formation/session, évolution,
exports (API.md §8.4).

---

## 9. Documents — Génération & signature

```
┌──────────────────────────────────────────────────────────────────────────┐
│  Documents  Marie DUPONT                  [+ Générer]  [+ Modèle]        │
├──────────────────────────────────────────────────────────────────────────┤
│ Nom              │ Type        │ Statut          │ Actions              │
│ Convention.pdf   │ Convention  │ ✓ SIGNÉ         │ [Tél.] [Voir]        │
│ Convocation.pdf  │ Convocation │ ✓ GÉNÉRÉ        │ [Tél.]               │
│ Attestation.pdf  │ Attestation │ ⏳ À SIGNER      │ [Envoyer à signer]   │
└──────────────────────────────────────────────────────────────────────────┘
```

Génération depuis modèle à variables, envoi à signature Documenso, suivi du
statut, téléchargement (API.md §9).

---

## 10. Automatisations — Journal intégrations

```
┌──────────────────────────────────────────────────────────────────────────┐
│  Intégrations & Automatisations                  [Sync ThriveCart]       │
├──────────────────────────────────────────────────────────────────────────┤
│  Connecteur   │ Statut    │ Dernière sync │ Config                       │
│  ThriveCart   │ ● Actif   │ 12:04         │ [Gérer]                     │
│  Resend       │ ● Actif   │ —             │ [Gérer]                     │
│  Documenso    │ ● Actif   │ —             │ [Gérer]                     │
│  n8n          │ ○ Inactif │ —             │ [Activer]                   │
├──────────────────────────────────────────────────────────────────────────┤
│  Événements récents                    [Rejouer en échec]               │
│  Heure   │ Type           │ Source      │ Statut    │                    │
│  12:04   │ order_created  │ ThriveCart  │ ✓ Traité  │                    │
│  12:05   │ email.bounced  │ Resend      │ ✓ Traité  │                    │
│  12:06   │ document.signed│ Documenso   │ ⚠ Échec   │ [Rejouer]         │
└──────────────────────────────────────────────────────────────────────────┘
```

État des connecteurs, journal des événements, rejeu des échecs, sync manuelle
(API.md §12).

---

## 11. Qualité — Amélioration continue

```
┌──────────────────────────────────────────────────────────────────────────┐
│  Amélioration continue (Qualiopi)            [+ Nouvelle action]        │
│  [Difficultés] [Réclamations] [Actions correctives]                      │
├──────────────────────────────────────────────────────────────────────────┤
│  Titre               │ Catégorie │ Lié à      │ Échéance │ Statut        │
│  Retours sur session │ Difficulté│ Form. #18  │ 20/12    │ 🔄 En cours   │
│  #18                 │           │            │          │               │
│  Salle trop petite   │ Réclamation│ Session #17│ 15/12    │ ⏳ À traiter  │
│  MàJ support peda    │ Corrective │ Formation  │ 10/01    │ ☐ Ouvert     │
└──────────────────────────────────────────────────────────────────────────┘
```

Traçabilité des preuves pour Qualiopi, vue par formation/session.

---

## 12. Priorité de prototypage

| Ordre | Écran | Justification |
|---|---|---|
| 1 | Tableau de bord (§1) | Porte d'entrée, zone d'actions |
| 2 | Étudiants liste + fiche (§2-3) | Cœur CRM, utilisé quotidiennement |
| 3 | Facturation détail (§6) | Priorité financière (Phase 3) |
| 4 | Questionnaires créateur (§7) | Module complexe (8 types) |
| 5 | Inscriptions (§4) | Liant étudiants/formations/financement |
| 6 | Financements (§5) | Suivi OPCO |
| 7 | Documents (§9) | Génération + signature |
| 8 | Automatisations (§10) | Journal intégrations |

> Le prototypage est fait **après validation de l'architecture et du modèle de
> données** (règle n°4). Format final au choix de l'utilisateur (wireframe
> statique, prototype HTML interactif, ou directement l'UI Phase 1).
