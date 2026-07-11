# Agent Skills

Personal Agent Skills repository for reusable Codex, Claude Code, and other agent-host compatible skills.

## Skills

- `trace-backend-flow`: Analyze backend business flows, entry coverage, transactions, persistence, events, external dependencies, and cross-service interactions.
- `trace-frontend-flow`: Analyze frontend routes, pages, user interactions, component/state flow, API calls, cache behavior, permissions, and UI states.
- `plantuml-check`: Validate PlantUML `.puml` files with local renderers when available and safe static fallback otherwise.
- `engineering-journal`: Maintain compact engineering journal entries when explicitly invoked.
- `work-item-continuity`: Maintain recoverable Work Items for explicitly selected complex, long-lived, or multi-repository work.

## Repository Layout

Skills follow the GitHub CLI / Agent Skills discovery convention:

```text
skills/
  <skill-name>/
    SKILL.md
    references/
    agents/
```

## Install Examples

Install a skill into Codex from the versioned source repository:

```bash
gh skill install xylvvv/agent-skills trace-backend-flow --agent codex --scope user
gh skill install xylvvv/agent-skills trace-frontend-flow --agent codex --scope user
gh skill install xylvvv/agent-skills plantuml-check --agent codex --scope user
gh skill install xylvvv/agent-skills work-item-continuity --agent codex --scope user
```

Install a skill into Claude Code:

```bash
gh skill install xylvvv/agent-skills trace-backend-flow --agent claude-code --scope user
gh skill install xylvvv/agent-skills trace-frontend-flow --agent claude-code --scope user
gh skill install xylvvv/agent-skills plantuml-check --agent claude-code --scope user
```

## Source of Truth and Recovery

- `~/Projects/agent-skills/skills/<skill-name>` is the versioned source of truth. Make durable edits, tests, validation and commits here.
- `~/.agents/skills/<skill-name>` is an installed runtime copy. Do not treat it as the only maintained copy or edit it without syncing the source repository.
- After an install or local sync, run `node scripts/verify-installed-skill.mjs <skill-name>`; any missing, extra or content-mismatched file is a failure.
- To recover on another machine, clone `xylvvv/agent-skills`, install the required skills, then run the same parity check. A different home directory does not change the source/install contract.

Validate the current `work-item-continuity` installation:

```bash
node scripts/verify-installed-skill.mjs work-item-continuity
```

## Validate and Publish

Validate before publishing:

```bash
gh skill publish --dry-run
```

Publish the latest version:

```bash
gh skill publish --tag v0.2.2
```

Version history:

- `v0.1.0`: initial backend and frontend flow tracing skills.
- `v0.2.0`: add `plantuml-check`.
- `v0.2.1`: align PlantUML validation wording and use `docs/trace-code-flow/` as the shared default output directory.
- `v0.2.2`: isolate flow analysis artifacts by business flow, layer, and project.
