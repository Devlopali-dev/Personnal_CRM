<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Versioning (manuel, local — géré par l'agent)

Pas d'automatisation (ni semantic-release, ni GitHub Action, ni hook). L'agent
décide du numéro de version avant chaque commit de changement livrable :

- `feat` → minor, `fix`/`perf` → patch, breaking change → major ; pas de bump
  sur `chore`/`docs`/`test`/`refactor`.
- La version vit dans `package.json` + `package-lock.json` (synchronisés) et est
  incluse dans le commit du changement livrable.
- À chaque bump, créer un tag git annoté `vX.Y.Z`, poussé avec `dev`.

Workflow avant chaque commit : `git fetch origin` puis merge `origin/main` dans
`dev` (conflits traités manuellement), commit du livrable avec bump, tag si bump.
Ne jamais pousser `dev` sans demande explicite de l'utilisateur. Ne jamais pousser
`main`, ne jamais créer de release GitHub.
