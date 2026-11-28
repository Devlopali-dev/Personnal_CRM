<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Versioning (semantic-release, en local)

Avant CHAQUE push vers `main`, vérifier si un release est dû :

```
npm run release:check
```

- Si la sortie contient `The next release version is X.Y.Z` → un release est dû :
  1. `npm run release` (nécessite `GITHUB_TOKEN`, PAT scope `repo` ; sinon `gh auth token`)
  2. `git push --follow-tags`
- Si la sortie indique `no new version is released` → push normal.

Le hook `pre-push` (`.githooks/`, activé par `core.hooksPath`) bloque aussi le push vers `main` si un release est dû. Ne jamais push un commit `feat`/`fix`/breaking sans avoir publié la version correspondante. Les commits `chore`/`build`/`docs`/`test`/`refactor` ne déclenchent pas de release.
