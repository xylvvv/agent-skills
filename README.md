# Agent Skills

Personal Agent Skills repository for reusable Codex, Claude Code, and other agent-host compatible skills.

## Skills

- `trace-backend-flow`: Analyze backend business flows, entry coverage, transactions, persistence, events, external dependencies, and cross-service interactions.
- `trace-frontend-flow`: Analyze frontend routes, pages, user interactions, component/state flow, API calls, cache behavior, permissions, and UI states.
- `plantuml-check`: Validate PlantUML `.puml` files with local renderers when available and safe static fallback otherwise.
- `engineering-journal`: Maintain compact engineering journal entries when explicitly invoked.
- `work-item-continuity`: Maintain recoverable Work Items for explicitly selected complex, long-lived, or multi-repository work.
- `lowcode-ai-real-chain-runner`: Execute explicitly authorized bounded real-chain runs with provider/DB hard gates.
- `lowcode-ai-run-review`: Review saved real-chain evidence and route one next action without executing effects.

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
- `managed-skills.json` is the versioned source/install manifest. `~/.agents/skills` and `~/.codex/skills` are runtime copies, never maintenance sources.
- Install or recover a managed Skill with `node scripts/install-managed-skill.mjs <skill-name>`. The command replaces the installed directory from source and immediately verifies every non-`.DS_Store` file by SHA-256 content parity.
- Verify one or all manifest entries with `node scripts/verify-managed-skills.mjs [skill-name ...]`; missing, extra, or content-mismatched files fail.
- To recover on another machine, clone `xylvvv/agent-skills`, run the managed installer for the required Skill, then run aggregate parity. A different home directory does not change the contract.

Validate the current `work-item-continuity` installation:

```bash
node scripts/verify-installed-skill.mjs work-item-continuity
node scripts/verify-managed-skills.mjs
node scripts/install-managed-skill.mjs lowcode-ai-real-chain-runner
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
