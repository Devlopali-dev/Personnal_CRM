# Security Policy

## Supported Versions

Seule la version la plus récente publiée reçoit les correctifs de sécurité.
Les correctifs sont backportés si la version concernée est encore déployée.

| Version | Supported          |
| ------- | ------------------ |
| 0.14.x  | :white_check_mark: |
| < 0.14  | :x:                |

## Reporting a Vulnerability

Les vulnérabilités sont rapportées en privé, jamais via une issue publique.

- **Préféré** : GitHub → _Security_ → _Report a vulnerability_ (rapport privé
  directement sur ce dépôt).
- **Alternative** : ouvrir une issue avec le label `security` en indiquant
  uniquement « vulnérabilité de sécurité à rapporter » sans détail technique,
  puis fournir les détails par le canal de signalement privé.

### Délais

- Accusé de réception : sous 48 h.
- Évaluation (impact, sévérité) : sous 5 jours ouvrés.
- Correctif publié : dépend de la sévérité (urgent : sous 10 jours ouvrés).

### Pendant le triage

- Le rapporteur reçoit une mise à jour à chaque étape (tri, correctif, release).
- Le rapport n'est rendu public qu'après la publication du correctif.
- Crédit au rapporteur dans le release note si souhaité.

### Champs de sécurité applicables

- Auth : sessions (`iron-session`), flux OIDC Authentik, reset de mot de passe.
- Données : chiffrement des secrets applicatifs (`SECRETS_MASTER_KEY`).
- Dépendances : surveillées par Dependabot + `npm audit` en CI.
- Analyse statique : CodeQL sur les branches `main` et `dev`.
