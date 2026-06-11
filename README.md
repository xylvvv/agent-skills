# Agent Skills

Personal Agent Skills repository for reusable Codex, Claude Code, and other agent-host compatible skills.

## Skills

- `trace-backend-flow`: Analyze backend business flows, entry coverage, transactions, persistence, events, external dependencies, and cross-service interactions.
- `trace-frontend-flow`: Analyze frontend routes, pages, user interactions, component/state flow, API calls, cache behavior, permissions, and UI states.
- `plantuml-check`: Validate PlantUML `.puml` files with local renderers when available and safe static fallback otherwise.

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

After this repository is published to GitHub, install a skill into Codex:

```bash
gh skill install OWNER/agent-skills trace-backend-flow --agent codex --scope user
gh skill install OWNER/agent-skills trace-frontend-flow --agent codex --scope user
gh skill install OWNER/agent-skills plantuml-check --agent codex --scope user
```

Install a skill into Claude Code:

```bash
gh skill install OWNER/agent-skills trace-backend-flow --agent claude-code --scope user
gh skill install OWNER/agent-skills trace-frontend-flow --agent claude-code --scope user
gh skill install OWNER/agent-skills plantuml-check --agent claude-code --scope user
```

Replace `OWNER` with the GitHub owner after creating the remote repository.

## Validate and Publish

Validate before publishing:

```bash
gh skill publish --dry-run
```

Publish the next version:

```bash
gh skill publish --tag v0.2.0
```

This repository starts at local tag `v0.1.0`; `v0.2.0` adds `plantuml-check`.
