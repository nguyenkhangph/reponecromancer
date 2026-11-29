---
name: resurrect-repo
description: Use when the user wants to revive, modernise or audit an abandoned Node.js repo (dead or deprecated packages, Bower/Grunt, callback-era APIs, Node 0.x engines). Drives the necro MCP tools in order and reports evidence, not opinions.
---

# Resurrect a dead repo with the necro MCP

The `necro` server runs the RepoNecromancer engine from a self-contained
bundle inside this Power (`server/necro.mjs`, Node 22+). Kiro starts it in
the Power's own folder, so **always pass absolute paths** for local targets
and for `out` (e.g. the workspace path + `/presets/ghost-todo-api`).
GitHub targets (`owner/name`) work from anywhere.

## Workflow

1. **Exhume** — call `exhume_repo` with `target` = a local directory
   given as an absolute path, or a GitHub repo (`owner/name`).
   Report the pulse, every dead dependency with its verdict, config fossils
   and the breaking call sites. Do not invent findings the tool did not return.
2. **Plan** — call `plan_transplant` with the same `target`. Present the five
   phases and each dependency decision (remove / replace / upgrade / keep) with
   the engine's reason. "Outdated, not dead" packages are kept on purpose.
3. **Ask before writing.** `apply_suture_and_verify` writes files. Confirm
   the output directory with the user first, and pass it as an absolute path.
4. **Suture and verify** — call `apply_suture_and_verify` with `verify: true`
   when the user wants proof. It runs `npm install` and the generated
   characterization suite on both trees. Report the result as
   `before X/Y → after X/Y`; a repo only counts as risen when *after* is green
   and strictly better than *before*.
5. Point the user to the generated `NECROPSY.md` in the output directory.

## Rules

- Never push to, fork or open PRs on the target's upstream repo.
- Never hand-edit `data/presets/*.json` or `data/risen/*.json`; they are
  produced by `npm run necro:verify` and the Resurrect workflow.
- If a codemod looks wrong, say which rule fired and stop; fixes belong in
  `engine/codemods.ts` with a fixture in `engine/fixtures.ts`.
